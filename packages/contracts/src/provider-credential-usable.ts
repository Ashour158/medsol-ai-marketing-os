/**
 * Why a tenant's provider credential cannot be used, as three named reasons rather than one failure.
 *
 * These are not the same event and a tenant cannot act on them the same way:
 *
 *   NOT_VERIFIED   the key is stored and nobody has checked it yet. In the window between storing a key
 *                  and running verification this is the normal state of every credential, and the person
 *                  reading it needs to know the product is working as designed and what to press.
 *   REJECTED       verification ran and the provider refused the key. The provider's own words are carried,
 *                  because "invalid api key" tells someone what to do and "generation unavailable" does not.
 *   REVOKED        someone revoked this credential on purpose. It is not a mistake to fix, it is a decision
 *                  to reverse, and it names where to reverse it.
 *
 * A single "generation unavailable" for all three would send a customer to support for a state the product
 * chose, and would send us looking for a bug in a window we designed.
 */
export type CredentialRefusalCode = 'PROVIDER_KEY_NOT_VERIFIED' | 'PROVIDER_KEY_REJECTED' | 'PROVIDER_KEY_REVOKED';

export interface CredentialUsabilityInput {
  readonly providerKey: string;
  /** The stored status: ATTESTED, PENDING_ATTESTATION, REJECTED or REVOKED. */
  readonly status: string;
  /** sha256 hex of the key material stored now. */
  readonly keyDigest: string;
  /** sha256 hex of the key material the last successful verification ran against. */
  readonly attestedKeyDigest: string | null;
  /** The provider's own message from a failed verification, when there is one. */
  readonly attestationError: string | null;
  /** Where a tenant goes to act on this, named so the sentence ends in something they can press. */
  readonly settingsPath?: string;
}

export type CredentialUsability =
  | { readonly usable: true }
  | { readonly usable: false; readonly code: CredentialRefusalCode; readonly message: string };

const DEFAULT_SETTINGS_PATH = 'Settings, Integrations';

export function credentialUsability(input: CredentialUsabilityInput): CredentialUsability {
  const path = input.settingsPath ?? DEFAULT_SETTINGS_PATH;
  const where = `${path}, ${input.providerKey}`;

  if (input.status === 'REVOKED') {
    return {
      usable: false,
      code: 'PROVIDER_KEY_REVOKED',
      message: `The ${input.providerKey} key for this workspace was revoked. Reconnect it at ${where} if this work should run again.`,
    };
  }

  if (input.status === 'REJECTED') {
    const providerSaid = (input.attestationError ?? '').trim();
    const detail = providerSaid === '' ? 'the provider refused it without saying why' : providerSaid;
    return {
      usable: false,
      code: 'PROVIDER_KEY_REJECTED',
      message: `The ${input.providerKey} key was refused when we checked it: ${detail}. Replace it at ${where} and run verification again.`,
    };
  }

  if (input.status !== 'ATTESTED') {
    return {
      usable: false,
      code: 'PROVIDER_KEY_NOT_VERIFIED',
      message: `The ${input.providerKey} key for this workspace has not been verified yet. Run verification at ${where} to check it with the provider.`,
    };
  }

  if (input.attestedKeyDigest === null || input.attestedKeyDigest !== input.keyDigest) {
    return {
      usable: false,
      code: 'PROVIDER_KEY_NOT_VERIFIED',
      message: `The ${input.providerKey} key has changed since it was last verified. Run verification at ${where} to check the new key with the provider.`,
    };
  }

  return { usable: true };
}
