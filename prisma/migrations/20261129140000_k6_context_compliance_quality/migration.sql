-- Build-24 K6: company context, brand voice, regulated review, trends/competitors, quality & safety. FORCE RLS on every table.
CREATE TABLE "GovernedProfile" (
 "id" TEXT NOT NULL PRIMARY KEY,"organizationId" TEXT NOT NULL,"kind" TEXT NOT NULL,"scopeKey" TEXT NOT NULL,"version" INTEGER NOT NULL,"status" TEXT NOT NULL,"content" JSONB NOT NULL,"digest" TEXT NOT NULL,"submittedBy" TEXT NOT NULL,"approvalId" TEXT,"decidedBy" TEXT,"decidedAt" TIMESTAMP(3),"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "GovernedProfile_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "GovernedProfile_organizationId_id_key" ON "GovernedProfile"("organizationId","id");
CREATE UNIQUE INDEX "GovernedProfile_organizationId_kind_scopeKey_version_key" ON "GovernedProfile"("organizationId","kind","scopeKey","version");
CREATE INDEX "GovernedProfile_organizationId_kind_scopeKey_status_idx" ON "GovernedProfile"("organizationId","kind","scopeKey","status");
ALTER TABLE "GovernedProfile" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "GovernedProfile" FORCE ROW LEVEL SECURITY;
CREATE POLICY "GovernedProfile_select" ON "GovernedProfile" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "GovernedProfile_insert" ON "GovernedProfile" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "GovernedProfile_update" ON "GovernedProfile" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "ClaimReference" (
 "id" TEXT NOT NULL PRIMARY KEY,"organizationId" TEXT NOT NULL,"claimText" TEXT NOT NULL,"referenceType" TEXT NOT NULL,"citation" TEXT NOT NULL,"documentRef" TEXT,"productRef" TEXT,"validUntil" TIMESTAMP(3),"status" TEXT NOT NULL DEFAULT 'ACTIVE',"version" INTEGER NOT NULL DEFAULT 1,"createdBy" TEXT NOT NULL,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "ClaimReference_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ClaimReference_organizationId_id_key" ON "ClaimReference"("organizationId","id");
CREATE INDEX "ClaimReference_organizationId_status_idx" ON "ClaimReference"("organizationId","status");
ALTER TABLE "ClaimReference" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ClaimReference" FORCE ROW LEVEL SECURITY;
CREATE POLICY "ClaimReference_select" ON "ClaimReference" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "ClaimReference_insert" ON "ClaimReference" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "ClaimReference_update" ON "ClaimReference" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "RegulatedMaterial" (
 "id" TEXT NOT NULL PRIMARY KEY,"organizationId" TEXT NOT NULL,"title" TEXT NOT NULL,"materialType" TEXT NOT NULL,"objectRef" TEXT,"contentDigest" TEXT NOT NULL,"content" JSONB NOT NULL,"jurisdiction" TEXT NOT NULL,"productType" TEXT NOT NULL,"audience" TEXT NOT NULL,"rulebookProfileId" TEXT,"checks" JSONB NOT NULL,"claimRefIds" JSONB NOT NULL,"status" TEXT NOT NULL,"approvalId" TEXT,"approvalCode" TEXT,"validFrom" TIMESTAMP(3),"expiresAt" TIMESTAMP(3),"reviewDueAt" TIMESTAMP(3),"withdrawnReason" TEXT,"version" INTEGER NOT NULL DEFAULT 1,"createdBy" TEXT NOT NULL,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "RegulatedMaterial_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "RegulatedMaterial_organizationId_id_key" ON "RegulatedMaterial"("organizationId","id");
CREATE UNIQUE INDEX "RegulatedMaterial_organizationId_approvalCode_key" ON "RegulatedMaterial"("organizationId","approvalCode");
CREATE INDEX "RegulatedMaterial_organizationId_status_idx" ON "RegulatedMaterial"("organizationId","status");
ALTER TABLE "RegulatedMaterial" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RegulatedMaterial" FORCE ROW LEVEL SECURITY;
CREATE POLICY "RegulatedMaterial_select" ON "RegulatedMaterial" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "RegulatedMaterial_insert" ON "RegulatedMaterial" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "RegulatedMaterial_update" ON "RegulatedMaterial" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "MarketObservation" (
 "id" TEXT NOT NULL PRIMARY KEY,"organizationId" TEXT NOT NULL,"kind" TEXT NOT NULL,"subject" TEXT NOT NULL,"sourceLabel" TEXT NOT NULL,"sourceRef" TEXT,"observedAt" TIMESTAMP(3) NOT NULL,"metrics" JSONB NOT NULL,"notes" TEXT,"createdBy" TEXT NOT NULL,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "MarketObservation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarketObservation_organizationId_id_key" ON "MarketObservation"("organizationId","id");
CREATE INDEX "MarketObservation_organizationId_kind_subject_observedAt_idx" ON "MarketObservation"("organizationId","kind","subject","observedAt");
ALTER TABLE "MarketObservation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketObservation" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketObservation_select" ON "MarketObservation" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketObservation_insert" ON "MarketObservation" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketObservation_update" ON "MarketObservation" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "QualityCase" (
 "id" TEXT NOT NULL PRIMARY KEY,"organizationId" TEXT NOT NULL,"kind" TEXT NOT NULL,"title" TEXT NOT NULL,"severity" TEXT NOT NULL,"status" TEXT NOT NULL,"description" TEXT NOT NULL,"sourceRef" TEXT,"ownerUserId" TEXT,"dueAt" TIMESTAMP(3),"escalatedAt" TIMESTAMP(3),"rootCause" TEXT,"actions" JSONB NOT NULL,"closure" TEXT,"closedBy" TEXT,"version" INTEGER NOT NULL DEFAULT 1,"createdBy" TEXT NOT NULL,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "QualityCase_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "QualityCase_organizationId_id_key" ON "QualityCase"("organizationId","id");
CREATE INDEX "QualityCase_organizationId_kind_status_idx" ON "QualityCase"("organizationId","kind","status");
ALTER TABLE "QualityCase" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "QualityCase" FORCE ROW LEVEL SECURITY;
CREATE POLICY "QualityCase_select" ON "QualityCase" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "QualityCase_insert" ON "QualityCase" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "QualityCase_update" ON "QualityCase" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
