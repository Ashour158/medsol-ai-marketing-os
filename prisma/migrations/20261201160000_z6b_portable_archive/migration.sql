CREATE TABLE "TenantPortableArchive" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "name" TEXT NOT NULL,
 "mime" TEXT NOT NULL,
 "size" INTEGER NOT NULL,
 "digest" TEXT NOT NULL,
 "storageKey" TEXT NOT NULL,
 "manifest" JSONB NOT NULL,
 "createdBy" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "TenantPortableArchive_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "TenantPortableArchive_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "TenantPortableArchive_organizationId_id_key" ON "TenantPortableArchive"("organizationId","id");
CREATE INDEX "TenantPortableArchive_organizationId_createdAt_idx" ON "TenantPortableArchive"("organizationId","createdAt");
ALTER TABLE "TenantPortableArchive" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TenantPortableArchive" FORCE ROW LEVEL SECURITY;
CREATE POLICY "TenantPortableArchive_tenant_isolation" ON "TenantPortableArchive"
 USING ("organizationId" = current_setting('app.marketing_tenant_id', true))
 WITH CHECK ("organizationId" = current_setting('app.marketing_tenant_id', true));
