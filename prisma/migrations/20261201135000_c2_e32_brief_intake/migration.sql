-- Close-out round 2 (E32): files attached to a work request brief. Bytes live encrypted in the internal file store; this row keeps
-- the digest, the extracted text (documents) or image facts (size, palette), and the request it belongs to once submitted.
CREATE TABLE "WorkRequestAttachment" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "requestId" TEXT,
 "uploadedBy" TEXT NOT NULL,
 "name" TEXT NOT NULL,
 "mime" TEXT NOT NULL,
 "kind" TEXT NOT NULL,
 "size" INTEGER NOT NULL,
 "digest" TEXT NOT NULL,
 "storageKey" TEXT NOT NULL,
 "extractedText" TEXT,
 "imageMeta" JSONB,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "WorkRequestAttachment_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "WorkRequestAttachment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "WorkRequestAttachment_kind_check" CHECK ("kind" IN ('DOCUMENT','TEXT','IMAGE'))
);
CREATE UNIQUE INDEX "WorkRequestAttachment_organizationId_id_key" ON "WorkRequestAttachment"("organizationId","id");
CREATE INDEX "WorkRequestAttachment_organizationId_requestId_idx" ON "WorkRequestAttachment"("organizationId","requestId");
CREATE INDEX "WorkRequestAttachment_organizationId_uploadedBy_createdAt_idx" ON "WorkRequestAttachment"("organizationId","uploadedBy","createdAt");
ALTER TABLE "WorkRequestAttachment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WorkRequestAttachment" FORCE ROW LEVEL SECURITY;
CREATE POLICY "WorkRequestAttachment_select" ON "WorkRequestAttachment" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "WorkRequestAttachment_insert" ON "WorkRequestAttachment" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "WorkRequestAttachment_update" ON "WorkRequestAttachment" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
