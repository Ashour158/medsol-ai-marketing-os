-- Close-out Y5: existing QualityCase owner extensions.
ALTER TABLE "QualityCase" ADD COLUMN "rootCauseEvidence" JSONB, ADD COLUMN "incidentRef" TEXT,
 ADD COLUMN "effectivenessDueAt" TIMESTAMP(3), ADD COLUMN "effectivenessReview" JSONB;
CREATE TABLE "VoiceEditEvidence" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "draftId" TEXT NOT NULL,
 "draftVersion" INTEGER NOT NULL,
 "brandId" TEXT,
 "beforeContent" JSONB NOT NULL,
 "afterContent" JSONB NOT NULL,
 "createdBy" TEXT NOT NULL,
 "approvalId" TEXT,
 "status" TEXT NOT NULL DEFAULT 'PENDING',
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "VoiceEditEvidence_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "VoiceEditEvidence_organizationId_id_key" ON "VoiceEditEvidence"("organizationId","id");
CREATE UNIQUE INDEX "VoiceEditEvidence_organizationId_draftId_draftVersion_key" ON "VoiceEditEvidence"("organizationId","draftId","draftVersion");
CREATE INDEX "VoiceEditEvidence_organizationId_status_idx" ON "VoiceEditEvidence"("organizationId","status");
ALTER TABLE "VoiceEditEvidence" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "VoiceEditEvidence" FORCE ROW LEVEL SECURITY;
CREATE POLICY "VoiceEditEvidence_select" ON "VoiceEditEvidence" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "VoiceEditEvidence_insert" ON "VoiceEditEvidence" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "VoiceEditEvidence_update" ON "VoiceEditEvidence" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "SafetyProcedure" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "intakeFields" JSONB NOT NULL,
 "routingRole" TEXT NOT NULL,
 "maxForwardMinutes" INTEGER NOT NULL,
 "createdBy" TEXT NOT NULL,
 "approvalId" TEXT,
 "status" TEXT NOT NULL DEFAULT 'DRAFT',
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "SafetyProcedure_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "SafetyProcedure_organizationId_id_key" ON "SafetyProcedure"("organizationId","id");
CREATE INDEX "SafetyProcedure_organizationId_status_idx" ON "SafetyProcedure"("organizationId","status");
ALTER TABLE "SafetyProcedure" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SafetyProcedure" FORCE ROW LEVEL SECURITY;
CREATE POLICY "SafetyProcedure_select" ON "SafetyProcedure" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "SafetyProcedure_insert" ON "SafetyProcedure" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "SafetyProcedure_update" ON "SafetyProcedure" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "SyntheticRewardDefinition" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "name" TEXT NOT NULL,
 "points" INTEGER NOT NULL,
 "description" TEXT NOT NULL,
 "createdBy" TEXT NOT NULL,
 "approvalId" TEXT,
 "status" TEXT NOT NULL DEFAULT 'IN_REVIEW',
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "SyntheticRewardDefinition_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "SyntheticRewardDefinition_organizationId_id_key" ON "SyntheticRewardDefinition"("organizationId","id");
CREATE INDEX "SyntheticRewardDefinition_organizationId_status_idx" ON "SyntheticRewardDefinition"("organizationId","status");
ALTER TABLE "SyntheticRewardDefinition" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SyntheticRewardDefinition" FORCE ROW LEVEL SECURITY;
CREATE POLICY "SyntheticRewardDefinition_select" ON "SyntheticRewardDefinition" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "SyntheticRewardDefinition_insert" ON "SyntheticRewardDefinition" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "SyntheticRewardDefinition_update" ON "SyntheticRewardDefinition" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
