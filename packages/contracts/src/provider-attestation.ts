/**
 * Attestation: whether a stored provider credential actually works, decided by calling the provider.
 *
 * The reason this exists at all is that the status and the check were both already there and nothing ever
 * performed the transition. `ProviderCredential.status` defaults to PENDING_ATTESTATION and the only other
 * value any writer sets is REVOKED, so a reader that trusts the field trusts a word nobody earned. That is
 * the third time this week a state existed with nothing to move it, after the approval step and the
 * consumer binding, so the transition is built rather than assumed.
 *
 * Three rules, each one a way the thing could be defeated:
 *
 * 1. The check is a real request to the provider. A format check on the string proves the key looks like a
 *    key, which is exactly what a revoked or mistyped key also looks like.
 * 2. A key that changes is unattested again. The digest of the key material is recorded when attestation
 *    succeeds, so rotating the key cannot inherit the old key's attestation.
 * 3. A failed call leaves ATTESTED and keeps the provider's own message. A customer who reads "invalid
 *    api key" knows what to do; a customer who reads "generation unavailable" does not.
 */
export const PROVIDER_CREDENTIAL_KINDS = ['OAUTH', 'API_KEY'] as const;
export type ProviderCredentialKind = (typeof PROVIDER_CREDENTIAL_KINDS)[number];

export const PROVIDER_CREDENTIAL_STATUSES = ['PENDING_ATTESTATION', 'ATTESTED', 'REJECTED', 'REVOKED'] as const;
export type ProviderCredentialStatus = (typeof PROVIDER_CREDENTIAL_STATUSES)[number];

export interface ProviderAttestationRequest {
  readonly method: 'GET';
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
}

/**
 * The cheapest call that proves a key works, per provider: list the models the key can see.
 *
 * It is a read with no side effect and no bill, which matters because attestation runs on save and again
 * whenever the key changes.
 */
export function providerAttestationRequest(providerKey: string, apiKey: string): ProviderAttestationRequest {
  if (!apiKey.trim()) throw new Error('An attestation request needs a key');
  switch (providerKey) {
    case 'OPENAI':
      return { method: 'GET', url: 'https://api.openai.com/v1/models', headers: { authorization: `Bearer ${apiKey}` } };
    case 'GEMINI':
      return { method: 'GET', url: 'https://generativelanguage.googleapis.com/v1beta/models', headers: { 'x-goog-api-key': apiKey } };
    case 'ANTHROPIC':
      return { method: 'GET', url: 'https://api.anthropic.com/v1/models', headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' } };
    default:
      throw new Error(`${providerKey} has no attestation endpoint; known providers are OPENAI, GEMINI, ANTHROPIC`);
  }
}

export interface CredentialAttestationState {
  readonly status: string;
  /** sha256 hex of the key material currently stored. */
  readonly keyDigest: string;
  /** sha256 hex of the key material the last successful attestation ran against, if any. */
  readonly attestedKeyDigest: string | null;
}

/**
 * Whether this credential must be attested before it may be used.
 *
 * True when it is not ATTESTED, and true when the key has changed since the last attestation even if the
 * status still says ATTESTED, because a rotation that forgets to reset the status would otherwise keep the
 * old key's verdict.
 */
export function credentialNeedsAttestation(state: CredentialAttestationState): boolean {
  if (state.status !== 'ATTESTED') return true;
  return state.attestedKeyDigest === null || state.attestedKeyDigest !== state.keyDigest;
}

export type AttestationVerdict =
  | { readonly status: 'ATTESTED'; readonly attestedAt: null }
  | { readonly status: 'REJECTED'; readonly error: string };

/**
 * What a test call means. 2xx is the only success; anything else leaves the credential rejected and carries
 * the provider's own words, never a sentence of ours that hides them.
 */
export function attestationVerdict(input: { readonly httpStatus: number; readonly providerError: string | null }): AttestationVerdict {
  if (Number.isInteger(input.httpStatus) && input.httpStatus >= 200 && input.httpStatus < 300) return { status: 'ATTESTED', attestedAt: null };
  const providerSaid = (input.providerError ?? '').trim();
  const detail = providerSaid === '' ? `the provider answered ${input.httpStatus} with no message` : providerSaid.slice(0, 500);
  return { status: 'REJECTED', error: detail };
}
