-- Provider credentials: a pasted customer key is not an OAuth token.
--
-- The row was shaped for a broker-issued token: a required expiry, a required scope list, a refresh token.
-- A customer bringing their own provider key has none of those, and filling them with a far-future date and
-- an empty scope list writes a lie into a column that something will enforce later.
--
-- Two additions make attestation real rather than assumed:
--
--   * attestedKeyDigest records the sha256 of the key material the last successful test call used. When the
--     stored key changes, the digest no longer matches and the credential is unattested again, so a rotated
--     key cannot inherit the old key's attestation.
--   * attestationError keeps the provider's own message from a failed test call, so the customer reads why
--     their key was refused instead of meeting a generic refusal.
--
-- Every existing row is an OAuth credential and keeps its expiry, so dropping NOT NULL is safe.

ALTER TABLE "ProviderCredential" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'OAUTH';
ALTER TABLE "ProviderCredential" ADD COLUMN "attestedKeyDigest" TEXT;
ALTER TABLE "ProviderCredential" ADD COLUMN "attestedAt" TIMESTAMP(3);
ALTER TABLE "ProviderCredential" ADD COLUMN "attestationError" TEXT;
ALTER TABLE "ProviderCredential" ALTER COLUMN "tokenExpiresAt" DROP NOT NULL;

-- A kind nobody defined is a row nobody can act on.
ALTER TABLE "ProviderCredential" ADD CONSTRAINT "ProviderCredential_kind_check" CHECK ("kind" IN ('OAUTH', 'API_KEY'));

-- An API_KEY has no expiry by construction; an OAUTH token without one is a token nothing can check.
ALTER TABLE "ProviderCredential" ADD CONSTRAINT "ProviderCredential_expiry_check"
  CHECK (("kind" = 'API_KEY' AND "tokenExpiresAt" IS NULL) OR ("kind" = 'OAUTH' AND "tokenExpiresAt" IS NOT NULL));

-- ATTESTED without a digest would be an attestation nobody can tie to a key.
ALTER TABLE "ProviderCredential" ADD CONSTRAINT "ProviderCredential_attested_digest_check"
  CHECK ("status" <> 'ATTESTED' OR "attestedKeyDigest" IS NOT NULL);
