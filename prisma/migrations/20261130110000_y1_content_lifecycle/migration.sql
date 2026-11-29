-- Close-out Y1: versioned content lifecycle records, no external effects.
CREATE TABLE "ContentDerivative" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL,
  "sourceRevisionId" TEXT NOT NULL,
  "sourceVersion" INTEGER NOT NULL,
  "sourceDigest" TEXT NOT NULL,
  "rightsRecordId" TEXT NOT NULL,
  "rightsVersion" INTEGER NOT NULL,
  "brandRevisionId" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "market" TEXT NOT NULL,
  "channel" TEXT NOT NULL,
  "locale" TEXT NOT NULL,
  "format" TEXT NOT NULL,
  "content" JSONB NOT NULL,
  "checks" JSONB NOT NULL,
  "reviewDueAt" TIMESTAMP(3) NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "approvalId" TEXT,
  "createdBy" TEXT NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ContentDerivative_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ContentDerivative_organizationId_id_key" ON "ContentDerivative"("organizationId","id");
CREATE INDEX "ContentDerivative_organizationId_updatedAt_idx" ON "ContentDerivative"("organizationId","updatedAt");
CREATE INDEX "ContentDerivative_organizationId_sourceRevisionId_idx" ON "ContentDerivative"("organizationId","sourceRevisionId");
ALTER TABLE "ContentDerivative" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ContentDerivative" FORCE ROW LEVEL SECURITY;
CREATE POLICY "ContentDerivative_select" ON "ContentDerivative" FOR SELECT USING ("organizationId" = nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "ContentDerivative_insert" ON "ContentDerivative" FOR INSERT WITH CHECK ("organizationId" = nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "ContentDerivative_update" ON "ContentDerivative" FOR UPDATE USING ("organizationId" = nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId" = nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "CreativeTemplate" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL,
  "sourceRevisionId" TEXT NOT NULL,
  "sourceVersion" INTEGER NOT NULL,
  "sourceDigest" TEXT NOT NULL,
  "rightsRecordId" TEXT NOT NULL,
  "rightsVersion" INTEGER NOT NULL,
  "brandRevisionId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "market" TEXT NOT NULL,
  "channel" TEXT NOT NULL,
  "slots" JSONB NOT NULL,
  "formats" JSONB NOT NULL,
  "locales" JSONB NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "approvalId" TEXT,
  "createdBy" TEXT NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CreativeTemplate_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CreativeTemplate_organizationId_id_key" ON "CreativeTemplate"("organizationId","id");
CREATE INDEX "CreativeTemplate_organizationId_updatedAt_idx" ON "CreativeTemplate"("organizationId","updatedAt");
CREATE INDEX "CreativeTemplate_organizationId_sourceRevisionId_idx" ON "CreativeTemplate"("organizationId","sourceRevisionId");
ALTER TABLE "CreativeTemplate" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CreativeTemplate" FORCE ROW LEVEL SECURITY;
CREATE POLICY "CreativeTemplate_select" ON "CreativeTemplate" FOR SELECT USING ("organizationId" = nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "CreativeTemplate_insert" ON "CreativeTemplate" FOR INSERT WITH CHECK ("organizationId" = nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "CreativeTemplate_update" ON "CreativeTemplate" FOR UPDATE USING ("organizationId" = nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId" = nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "CopyVariant" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "channel" TEXT NOT NULL,
  "experimentRef" TEXT,
  "content" JSONB NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "approvalId" TEXT,
  "createdBy" TEXT NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CopyVariant_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CopyVariant_organizationId_id_key" ON "CopyVariant"("organizationId","id");
CREATE INDEX "CopyVariant_organizationId_updatedAt_idx" ON "CopyVariant"("organizationId","updatedAt");
CREATE INDEX "CopyVariant_organizationId_campaignId_idx" ON "CopyVariant"("organizationId","campaignId");
ALTER TABLE "CopyVariant" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CopyVariant" FORCE ROW LEVEL SECURITY;
CREATE POLICY "CopyVariant_select" ON "CopyVariant" FOR SELECT USING ("organizationId" = nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "CopyVariant_insert" ON "CopyVariant" FOR INSERT WITH CHECK ("organizationId" = nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "CopyVariant_update" ON "CopyVariant" FOR UPDATE USING ("organizationId" = nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId" = nullif(current_setting('app.marketing_tenant_id',true),''));
