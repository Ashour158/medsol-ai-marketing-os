-- Build-24 x6-integrations: tenant-scoped domain records.
CREATE TABLE "MarketingLeadRecord" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "name" TEXT NOT NULL,
 "email" TEXT NOT NULL,
 "company" TEXT NOT NULL,
 "source" TEXT NOT NULL,
 "consentEvidence" TEXT,
 "stage" TEXT NOT NULL DEFAULT 'INQUIRY',
 "ownerId" TEXT NOT NULL,
 "dueAt" TIMESTAMP(3) NOT NULL,
 "handoff" JSONB,
 "feedback" TEXT,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MarketingLeadRecord_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarketingLeadRecord_organizationId_id_key" ON "MarketingLeadRecord"("organizationId","id");
CREATE UNIQUE INDEX "MarketingLeadRecord_organizationId_email_key" ON "MarketingLeadRecord"("organizationId","email");
CREATE INDEX "MarketingLeadRecord_organizationId_updatedAt_idx" ON "MarketingLeadRecord"("organizationId","updatedAt");
ALTER TABLE "MarketingLeadRecord" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingLeadRecord" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketingLeadRecord_select" ON "MarketingLeadRecord" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingLeadRecord_insert" ON "MarketingLeadRecord" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingLeadRecord_update" ON "MarketingLeadRecord" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "MarketingWebSnapshot" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "url" TEXT NOT NULL,
 "html" TEXT NOT NULL,
 "findings" JSONB NOT NULL,
 "taskId" TEXT,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MarketingWebSnapshot_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarketingWebSnapshot_organizationId_id_key" ON "MarketingWebSnapshot"("organizationId","id");
CREATE INDEX "MarketingWebSnapshot_organizationId_updatedAt_idx" ON "MarketingWebSnapshot"("organizationId","updatedAt");
ALTER TABLE "MarketingWebSnapshot" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingWebSnapshot" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketingWebSnapshot_select" ON "MarketingWebSnapshot" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingWebSnapshot_insert" ON "MarketingWebSnapshot" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingWebSnapshot_update" ON "MarketingWebSnapshot" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "MarketingAdProposal" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "accountRef" TEXT NOT NULL,
 "campaignRef" TEXT NOT NULL,
 "observation" JSONB NOT NULL,
 "proposal" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'IN_REVIEW',
 "approvalId" TEXT,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MarketingAdProposal_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarketingAdProposal_organizationId_id_key" ON "MarketingAdProposal"("organizationId","id");
CREATE INDEX "MarketingAdProposal_organizationId_updatedAt_idx" ON "MarketingAdProposal"("organizationId","updatedAt");
ALTER TABLE "MarketingAdProposal" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingAdProposal" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketingAdProposal_select" ON "MarketingAdProposal" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingAdProposal_insert" ON "MarketingAdProposal" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingAdProposal_update" ON "MarketingAdProposal" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
