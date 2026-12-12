/**
 * Whether a provider credential's token has expired.
 *
 * A credential with no expiry is a key the customer pasted. It cannot expire, and it is proved by a live
 * call instead: attestation asks the provider, so a revoked key is caught by the provider's answer rather
 * than by a date we made up. Every reader that compares an expiry against now has to say that out loud,
 * because the alternative is a far-future date written into the row to keep the comparison happy.
 */
export function credentialExpiredAt(expiresAt: Date | null, at: Date, skewMs = 0): boolean {
  if (expiresAt === null) return false;
  return expiresAt.getTime() <= at.getTime() + skewMs;
}
