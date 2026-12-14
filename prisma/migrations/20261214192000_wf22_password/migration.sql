ALTER TABLE "AuthSession" ADD COLUMN "passwordTokenDigest" TEXT;
CREATE TABLE "PasswordCredential" (
 "id" TEXT PRIMARY KEY,
 "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 "binding" TEXT NOT NULL,
 "passwordHash" TEXT,
 "enrollmentDigest" TEXT,
 "enrollmentExpiresAt" TIMESTAMP(3),
 FOREIGN KEY ("organizationId","id") REFERENCES "User"("organizationId","id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "PasswordCredential_organizationId_id_key" ON "PasswordCredential"("organizationId","id");
ALTER TABLE "PasswordCredential" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PasswordCredential" FORCE ROW LEVEL SECURITY;
CREATE POLICY password_member_isolation ON "PasswordCredential"
 USING ("organizationId" = current_setting('app.marketing_tenant_id', true))
 WITH CHECK ("organizationId" = current_setting('app.marketing_tenant_id', true));
