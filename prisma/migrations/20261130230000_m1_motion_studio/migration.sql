-- Close-out M1: in-house Motion Studio. Storyboards are data (no code); renders run offline on the server.
CREATE TABLE "MotionProject" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "brandId" TEXT NOT NULL,
 "title" TEXT NOT NULL,
 "storyboard" JSONB NOT NULL,
 "storyboardDigest" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'DRAFT',
 "approvalId" TEXT,
 "assetId" TEXT,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MotionProject_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MotionProject_organizationId_id_key" ON "MotionProject"("organizationId","id");
CREATE INDEX "MotionProject_organizationId_updatedAt_idx" ON "MotionProject"("organizationId","updatedAt");
ALTER TABLE "MotionProject" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MotionProject" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MotionProject_select" ON "MotionProject" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MotionProject_insert" ON "MotionProject" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MotionProject_update" ON "MotionProject" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MotionProject_delete" ON "MotionProject" FOR DELETE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));

CREATE TABLE "MotionRenderJob" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "projectId" TEXT NOT NULL,
 "projectVersion" INTEGER NOT NULL,
 "storyboardDigest" TEXT NOT NULL,
 "format" TEXT NOT NULL,
 "proof" BOOLEAN NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'QUEUED',
 "error" TEXT,
 "artifactId" TEXT,
 "revisionId" TEXT,
 "qa" JSONB,
 "requestedBy" TEXT NOT NULL,
 "leaseExpiresAt" TIMESTAMP(3),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MotionRenderJob_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MotionRenderJob_organizationId_id_key" ON "MotionRenderJob"("organizationId","id");
CREATE INDEX "MotionRenderJob_organizationId_projectId_createdAt_idx" ON "MotionRenderJob"("organizationId","projectId","createdAt");
ALTER TABLE "MotionRenderJob" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MotionRenderJob" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MotionRenderJob_select" ON "MotionRenderJob" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MotionRenderJob_insert" ON "MotionRenderJob" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MotionRenderJob_update" ON "MotionRenderJob" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));

CREATE TABLE "MotionAudioTrack" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "rightsRecordId" TEXT NOT NULL,
 "name" TEXT NOT NULL,
 "mime" TEXT NOT NULL,
 "size" INTEGER NOT NULL,
 "digest" TEXT NOT NULL,
 "storageKey" TEXT NOT NULL,
 "durationSeconds" DOUBLE PRECISION NOT NULL,
 "createdBy" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "MotionAudioTrack_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MotionAudioTrack_organizationId_id_key" ON "MotionAudioTrack"("organizationId","id");
-- Uploaded tracks are immutable: read and insert only.
ALTER TABLE "MotionAudioTrack" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MotionAudioTrack" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MotionAudioTrack_select" ON "MotionAudioTrack" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MotionAudioTrack_insert" ON "MotionAudioTrack" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));

-- Video renders become DAM revisions too (bytes stay in the encrypted rendered-file store, never inline).
ALTER TABLE "CreativeAssetRevision" DROP CONSTRAINT "CreativeAssetRevision_sourceKind_check";
ALTER TABLE "CreativeAssetRevision" ADD CONSTRAINT "CreativeAssetRevision_sourceKind_check"
 CHECK ("sourceKind" IN ('EDITABLE_SOURCE','FLATTENED_EXPORT','VIDEO_RENDER'));
ALTER TABLE "CreativeAssetRevision" ADD CONSTRAINT "CreativeRevision_video_render_shape" CHECK (
 "sourceKind"<>'VIDEO_RENDER' OR ("offlineRasterBase64" IS NULL AND "offlineLayeredSpec" IS NULL
  AND "sourceRef" ~ '^internal:motion-render/[A-Za-z0-9_-]{12,128}$' AND "renditionDigest" ~ '^sha256:[a-f0-9]{64}$'));
