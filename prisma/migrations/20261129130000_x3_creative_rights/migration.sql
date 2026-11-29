-- Build-24 x3-creative-rights: tenant-scoped domain records.
CREATE TABLE "CollateralDocument" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "brandId" TEXT NOT NULL,
 "title" TEXT NOT NULL,
 "format" TEXT NOT NULL,
 "locale" TEXT NOT NULL,
 "market" TEXT NOT NULL,
 "audience" TEXT NOT NULL,
 "content" JSONB NOT NULL,
 "brandRevisionId" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'DRAFT',
 "approvalId" TEXT,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "CollateralDocument_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CollateralDocument_organizationId_id_key" ON "CollateralDocument"("organizationId","id");
CREATE INDEX "CollateralDocument_organizationId_updatedAt_idx" ON "CollateralDocument"("organizationId","updatedAt");
ALTER TABLE "CollateralDocument" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CollateralDocument" FORCE ROW LEVEL SECURITY;
CREATE POLICY "CollateralDocument_select" ON "CollateralDocument" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "CollateralDocument_insert" ON "CollateralDocument" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "CollateralDocument_update" ON "CollateralDocument" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "CreativeRightsRecord" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "kind" TEXT NOT NULL,
 "title" TEXT NOT NULL,
 "sourceRef" TEXT NOT NULL,
 "creator" TEXT NOT NULL,
 "rights" JSONB,
 "status" TEXT NOT NULL DEFAULT 'DISCOVERED',
 "approvalId" TEXT,
 "expiresAt" TIMESTAMP(3),
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "CreativeRightsRecord_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CreativeRightsRecord_organizationId_id_key" ON "CreativeRightsRecord"("organizationId","id");
CREATE INDEX "CreativeRightsRecord_organizationId_updatedAt_idx" ON "CreativeRightsRecord"("organizationId","updatedAt");
ALTER TABLE "CreativeRightsRecord" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CreativeRightsRecord" FORCE ROW LEVEL SECURITY;
CREATE POLICY "CreativeRightsRecord_select" ON "CreativeRightsRecord" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "CreativeRightsRecord_insert" ON "CreativeRightsRecord" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "CreativeRightsRecord_update" ON "CreativeRightsRecord" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "CreativeEditProposal" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "revisionId" TEXT NOT NULL,
 "sourceDigest" TEXT NOT NULL,
 "recipe" JSONB NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'RENDER_PENDING_NO_ENGINE',
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "CreativeEditProposal_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CreativeEditProposal_organizationId_id_key" ON "CreativeEditProposal"("organizationId","id");
CREATE INDEX "CreativeEditProposal_organizationId_updatedAt_idx" ON "CreativeEditProposal"("organizationId","updatedAt");
ALTER TABLE "CreativeEditProposal" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CreativeEditProposal" FORCE ROW LEVEL SECURITY;
CREATE POLICY "CreativeEditProposal_select" ON "CreativeEditProposal" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "CreativeEditProposal_insert" ON "CreativeEditProposal" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "CreativeEditProposal_update" ON "CreativeEditProposal" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
