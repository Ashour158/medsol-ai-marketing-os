import { createHash } from 'node:crypto';
import { attestationVerdict, credentialNeedsAttestation, providerAttestationRequest } from '@medsol/contracts';
import { ProviderSecretEnvelope } from './provider-secret-envelope.js';
import { withMarketingTenant, type PrismaService } from './prisma.service.js';

/**
 * Verify a tenant's stored provider key by calling the provider.
 *
 * The status column has said PENDING_ATTESTATION since it was created and nothing ever moved it, so this is
 * the transition rather than a second opinion about it. Three things it does that a format check cannot:
 *
 *  - it asks the provider, so a revoked or mistyped key fails here rather than on the first real render;
 *  - it records the digest of the key it proved, so a rotated key is unattested again instead of inheriting
 *    the previous key's verdict;
 *  - it keeps the provider's own words when the call fails, because "invalid api key" tells a customer what
 *    to do and "verification failed" does not.
 *
 * Both database steps run in a tenant transaction (ProviderCredential is FORCE ROW LEVEL SECURITY), the network call
 * runs between them and never inside one, and every status change writes its AuditEvent in the same transaction.
 * What is stored and audited is the provider's explanation with the key itself, and anything shaped like a key,
 * removed: a provider that echoes the credential back must not leave it in the table.
 *
 * The key is decrypted with the tenant and connection bound into the envelope's associated data, so a
 * ciphertext lifted from one connection cannot be replayed against another.
 */
export type AttestationFetch = (
  url: string,
  init: { readonly method: string; readonly headers: Readonly<Record<string, string>>; readonly signal: AbortSignal },
) => Promise<{ readonly ok: boolean; readonly status: number; text(): Promise<string> }>;

export interface AttestationResult {
  readonly credentialId: string;
  readonly status: 'ATTESTED' | 'REJECTED';
  readonly message: string;
  readonly attestationError: string | null;
}

export const ATTESTATION_KEY_PURPOSE = 'provider-api-key';

const KEY_SHAPED = /\b(?:sk|pk|rk)-[-_A-Za-z0-9]{10,}|\bAIza[-_A-Za-z0-9]{20,}|\bxox[abp]-[-A-Za-z0-9]{10,}|\b[A-Za-z0-9_-]{32,}\b/g;
/** The provider's words with the credential (and anything key-shaped) replaced; capped so a long body cannot fill the column. */
export function redactProviderText(text: string, apiKey: string): string {
  let out = apiKey === '' ? text : text.split(apiKey).join('[redacted]');
  out = out.replace(KEY_SHAPED, '[redacted]');
  return out.length > 300 ? `${out.slice(0, 300)}…` : out;
}

export class ProviderAttestationService {
  constructor(
    private readonly db: PrismaService,
    private readonly envelope: ProviderSecretEnvelope,
    private readonly fetchImpl: AttestationFetch,
    private readonly now: () => Date = () => new Date(),
    private readonly timeoutMs = 10_000,
  ) {}

  /** The provider's own explanation, from its JSON error body when there is one. */
  static providerMessage(status: number, body: string): string {
    const text = body.trim();
    if (text === '') return `the provider answered ${status} with no message`;
    try {
      const parsed: unknown = JSON.parse(text);
      const error = (parsed as { error?: { message?: unknown } } | null)?.error;
      if (error && typeof error.message === 'string' && error.message.trim() !== '') return error.message.trim();
      const message = (parsed as { message?: unknown } | null)?.message;
      if (typeof message === 'string' && message.trim() !== '') return message.trim();
    } catch {
      // Not JSON: the provider's plain text is still the best explanation available.
    }
    return text.slice(0, 500);
  }

  async attest(input: { readonly organizationId: string; readonly integrationConnectionId: string; readonly actorId: string }): Promise<AttestationResult> {
    const row = await withMarketingTenant(this.db, input.organizationId, tx =>
      tx.providerCredential.findUnique({
        where: {
          organizationId_integrationConnectionId: {
            organizationId: input.organizationId,
            integrationConnectionId: input.integrationConnectionId,
          },
        },
        select: { id: true, providerKey: true, status: true, encryptedAccessToken: true, attestedKeyDigest: true },
      }),
    );
    if (!row) throw new Error('No provider credential is stored for that connection');
    if (row.status === 'REVOKED') throw new Error(`The ${row.providerKey} key was revoked and cannot be verified; reconnect it instead`);

    const apiKey = this.envelope.decrypt(row.encryptedAccessToken, input.organizationId, input.integrationConnectionId, ATTESTATION_KEY_PURPOSE);
    const keyDigest = createHash('sha256').update(apiKey, 'utf8').digest('hex');

    if (!credentialNeedsAttestation({ status: row.status, keyDigest, attestedKeyDigest: row.attestedKeyDigest })) {
      return { credentialId: row.id, status: 'ATTESTED', message: `The ${row.providerKey} key is already verified for this exact key.`, attestationError: null };
    }

    const request = providerAttestationRequest(row.providerKey, apiKey);
    let httpStatus = 0;
    let providerError: string | null = null;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchImpl(request.url, { method: request.method, headers: request.headers, signal: controller.signal });
      httpStatus = response.status;
      if (!response.ok) providerError = ProviderAttestationService.providerMessage(response.status, await response.text());
    } catch (error) {
      httpStatus = 0;
      providerError = error instanceof Error ? `the provider could not be reached: ${error.message}` : 'the provider could not be reached';
    } finally {
      clearTimeout(timer);
    }

    const verdict = attestationVerdict({ httpStatus, providerError });
    const record = (data: Record<string, unknown>, status: 'ATTESTED' | 'REJECTED', error: string | null) =>
      withMarketingTenant(this.db, input.organizationId, async tx => {
        await tx.providerCredential.update({
          where: { organizationId_id: { organizationId: input.organizationId, id: row.id } },
          data: { ...data, version: { increment: 1 } },
        });
        await tx.auditEvent.create({
          data: {
            organizationId: input.organizationId,
            actorType: 'HUMAN',
            actorId: input.actorId,
            action: status === 'ATTESTED' ? 'provider.credential.attested' : 'provider.credential.rejected',
            objectType: 'ProviderCredential',
            objectId: row.id,
            correlationId: row.id,
            after: { providerKey: row.providerKey, status, keyDigest, attestationError: error, externalEffectsAuthorized: false },
          },
        });
      });
    if (verdict.status === 'ATTESTED') {
      await record({ status: 'ATTESTED', attestedAt: this.now(), attestedKeyDigest: keyDigest, attestationError: null }, 'ATTESTED', null);
      return { credentialId: row.id, status: 'ATTESTED', message: `The ${row.providerKey} key works: the provider accepted it and listed its models.`, attestationError: null };
    }

    const safeError = redactProviderText(verdict.error, apiKey);
    await record({ status: 'REJECTED', attestedAt: null, attestedKeyDigest: null, attestationError: safeError }, 'REJECTED', safeError);
    return { credentialId: row.id, status: 'REJECTED', message: `The ${row.providerKey} key was refused: ${safeError}`, attestationError: safeError };
  }
}
