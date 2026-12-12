import { createHash } from 'node:crypto';
import {
  assertProviderCapability,
  credentialUsability,
  type CredentialRefusalCode,
  type ProviderCapability,
} from '@medsol/contracts';
import { ProviderSecretEnvelope } from './provider-secret-envelope.js';
import { withMarketingTenant, type PrismaService } from './prisma.service.js';

/**
 * Turn a tenant's stored provider key into something a generation call can use, or refuse with the reason.
 *
 * The order matters and is the whole design:
 *
 * 1. The provider must serve the capability. A tenant who chose Anthropic for images is refused here, at the
 *    point of use, with the matrix's own words, not three layers down in a provider error.
 * 2. The credential must be usable: verified, still the same key that was verified, not revoked, not rejected.
 *    That decision belongs to `credentialUsability`, so this resolver never invents a fourth state. A revoked,
 *    rejected or unverified credential is refused from its stored status alone, without decrypting anything.
 * 3. Only a credential marked verified is decrypted, under the organization and connection bound into the
 *    envelope, and only for the caller that is about to make the call. Decrypting is unavoidable for that last
 *    case: "still the same key that was verified" is a comparison of digests of the key itself.
 *
 * The lookup runs in a tenant transaction (`app.marketing_tenant_id`), because ProviderCredential is FORCE ROW
 * LEVEL SECURITY and a bare read under the runtime role sees nothing. Resolving is a read, so it writes no audit
 * event; the status changes that decide usability are audited where they happen.
 *
 * The refusal carries a code and a sentence the customer can act on, because "generation unavailable" for a
 * key nobody has verified yet is a product that looks broken while it is working exactly as designed.
 */
export interface ResolvedTenantProvider {
  readonly providerKey: string;
  readonly credentialId: string;
  readonly integrationConnectionId: string;
  /** Decrypted for the length of one call. Never logged, never returned to a client. */
  readonly apiKey: string;
}

export class ProviderCredentialUnusable extends Error {
  constructor(readonly code: CredentialRefusalCode, message: string) {
    super(message);
    this.name = 'ProviderCredentialUnusable';
  }
}

export const RESOLVER_KEY_PURPOSE = 'provider-api-key';

export class TenantProviderCredentialResolver {
  constructor(
    private readonly db: PrismaService,
    private readonly envelope: ProviderSecretEnvelope,
  ) {}

  async resolve(input: {
    readonly organizationId: string;
    readonly providerKey: string;
    readonly capability: ProviderCapability;
  }): Promise<ResolvedTenantProvider> {
    assertProviderCapability(input.providerKey, input.capability);

    const row = await withMarketingTenant(this.db, input.organizationId, tx =>
      tx.providerCredential.findFirst({
        where: { organizationId: input.organizationId, providerKey: input.providerKey, revokedAt: null },
        orderBy: { createdAt: 'desc' },
        select: { id: true, integrationConnectionId: true, status: true, encryptedAccessToken: true, attestedKeyDigest: true, attestationError: true },
      }),
    );
    if (!row) {
      throw new ProviderCredentialUnusable(
        'PROVIDER_KEY_NOT_VERIFIED',
        `No ${input.providerKey} key is stored for this workspace. Add one at Settings, Integrations, ${input.providerKey} and run verification.`,
      );
    }

    if (row.status !== 'ATTESTED') {
      const early = credentialUsability({
        providerKey: input.providerKey, status: row.status, keyDigest: '',
        attestedKeyDigest: row.attestedKeyDigest, attestationError: row.attestationError,
      });
      if (!early.usable) throw new ProviderCredentialUnusable(early.code, early.message);
    }

    const apiKey = this.envelope.decrypt(row.encryptedAccessToken, input.organizationId, row.integrationConnectionId, RESOLVER_KEY_PURPOSE);
    const keyDigest = createHash('sha256').update(apiKey, 'utf8').digest('hex');

    const usability = credentialUsability({
      providerKey: input.providerKey,
      status: row.status,
      keyDigest,
      attestedKeyDigest: row.attestedKeyDigest,
      attestationError: row.attestationError,
    });
    if (!usability.usable) throw new ProviderCredentialUnusable(usability.code, usability.message);

    return { providerKey: input.providerKey, credentialId: row.id, integrationConnectionId: row.integrationConnectionId, apiKey };
  }
}
