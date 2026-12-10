-- Close-out Claude round 2 (E40): formal MLR annotation rounds bound to a content digest, and regulator submission tracking.
-- Submissions are records of what a person filed with an authority; nothing is sent from this system.
CREATE TABLE "MaterialAnnotation" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "materialId" TEXT NOT NULL,
 "round" INTEGER NOT NULL,
 "contentDigest" TEXT NOT NULL,
 "anchor" TEXT NOT NULL,
 "comment" TEXT NOT NULL,
 "reviewRole" TEXT NOT NULL,
 "severity" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'OPEN',
 "createdBy" TEXT NOT NULL,
 "resolvedBy" TEXT,
 "resolution" TEXT,
 "resolvedAt" TIMESTAMP(3),
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MaterialAnnotation_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "MaterialAnnotation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "MaterialAnnotation_reviewRole_check" CHECK ("reviewRole" IN ('MEDICAL','LEGAL','REGULATORY')),
 CONSTRAINT "MaterialAnnotation_severity_check" CHECK ("severity" IN ('MUST_FIX','SUGGESTION')),
 CONSTRAINT "MaterialAnnotation_status_check" CHECK ("status" IN ('OPEN','RESOLVED','WONT_FIX'))
);
CREATE UNIQUE INDEX "MaterialAnnotation_organizationId_id_key" ON "MaterialAnnotation"("organizationId","id");
CREATE INDEX "MaterialAnnotation_organizationId_materialId_status_idx" ON "MaterialAnnotation"("organizationId","materialId","status");
ALTER TABLE "MaterialAnnotation" ADD CONSTRAINT "MaterialAnnotation_material_fkey" FOREIGN KEY ("organizationId","materialId") REFERENCES "RegulatedMaterial"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "MaterialAnnotation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MaterialAnnotation" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MaterialAnnotation_select" ON "MaterialAnnotation" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MaterialAnnotation_insert" ON "MaterialAnnotation" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MaterialAnnotation_update" ON "MaterialAnnotation" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));

CREATE TABLE "RegulatorSubmission" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "materialId" TEXT NOT NULL,
 "contentDigest" TEXT NOT NULL,
 "approvalCode" TEXT NOT NULL,
 "authority" TEXT NOT NULL,
 "submissionType" TEXT NOT NULL,
 "reference" TEXT,
 "status" TEXT NOT NULL DEFAULT 'SUBMITTED',
 "submittedAt" TIMESTAMP(3) NOT NULL,
 "dueAt" TIMESTAMP(3),
 "history" JSONB NOT NULL,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "RegulatorSubmission_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "RegulatorSubmission_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "RegulatorSubmission_status_check" CHECK ("status" IN ('SUBMITTED','ACKNOWLEDGED','QUERIED','CLEARED','REJECTED','WITHDRAWN'))
);
CREATE UNIQUE INDEX "RegulatorSubmission_organizationId_id_key" ON "RegulatorSubmission"("organizationId","id");
CREATE INDEX "RegulatorSubmission_organizationId_status_dueAt_idx" ON "RegulatorSubmission"("organizationId","status","dueAt");
ALTER TABLE "RegulatorSubmission" ADD CONSTRAINT "RegulatorSubmission_material_fkey" FOREIGN KEY ("organizationId","materialId") REFERENCES "RegulatedMaterial"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "RegulatorSubmission" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RegulatorSubmission" FORCE ROW LEVEL SECURITY;
CREATE POLICY "RegulatorSubmission_select" ON "RegulatorSubmission" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "RegulatorSubmission_insert" ON "RegulatorSubmission" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "RegulatorSubmission_update" ON "RegulatorSubmission" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));

