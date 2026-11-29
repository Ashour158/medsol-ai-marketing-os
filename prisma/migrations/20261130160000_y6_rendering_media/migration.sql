-- Close-out Y6: rendered internal files (bytes in encrypted storage, never in the database) and rights attachments (where-used index).
CREATE TABLE "RenderedArtifact" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "kind" TEXT NOT NULL,
 "sourceType" TEXT NOT NULL,
 "sourceId" TEXT NOT NULL,
 "sourceVersion" INTEGER NOT NULL,
 "sourceDigest" TEXT NOT NULL,
 "outputRevisionId" TEXT,
 "name" TEXT NOT NULL,
 "mime" TEXT NOT NULL,
 "size" INTEGER NOT NULL,
 "digest" TEXT NOT NULL,
 "storageKey" TEXT NOT NULL,
 "proof" BOOLEAN NOT NULL,
 "qa" JSONB NOT NULL,
 "createdBy" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "RenderedArtifact_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "RenderedArtifact_organizationId_id_key" ON "RenderedArtifact"("organizationId","id");
CREATE INDEX "RenderedArtifact_organizationId_sourceType_sourceId_idx" ON "RenderedArtifact"("organizationId","sourceType","sourceId");
-- Rendered files are immutable records: read and insert only.
ALTER TABLE "RenderedArtifact" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RenderedArtifact" FORCE ROW LEVEL SECURITY;
CREATE POLICY "RenderedArtifact_select" ON "RenderedArtifact" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "RenderedArtifact_insert" ON "RenderedArtifact" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));

CREATE TABLE "RightsAttachment" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "rightsRecordId" TEXT NOT NULL,
 "targetType" TEXT NOT NULL,
 "targetId" TEXT NOT NULL,
 "channel" TEXT NOT NULL,
 "territory" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'ACTIVE',
 "attachedBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "RightsAttachment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "RightsAttachment_organizationId_id_key" ON "RightsAttachment"("organizationId","id");
CREATE UNIQUE INDEX "RightsAttachment_organizationId_rightsRecordId_targetType_t_key" ON "RightsAttachment"("organizationId","rightsRecordId","targetType","targetId","channel","territory");
CREATE INDEX "RightsAttachment_organizationId_targetType_targetId_idx" ON "RightsAttachment"("organizationId","targetType","targetId");
ALTER TABLE "RightsAttachment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RightsAttachment" FORCE ROW LEVEL SECURITY;
CREATE POLICY "RightsAttachment_select" ON "RightsAttachment" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "RightsAttachment_insert" ON "RightsAttachment" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "RightsAttachment_update" ON "RightsAttachment" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "RightsAttachment_delete" ON "RightsAttachment" FOR DELETE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
