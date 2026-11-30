-- Build-24 X1: business records only; tasks use the canonical workflow ledger.
CREATE TABLE "WorkServiceCatalog" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "name" TEXT NOT NULL,
 "policy" JSONB NOT NULL,
 "requiredFields" JSONB NOT NULL,
 "defaultAssigneeRole" TEXT NOT NULL,
 "enabled" BOOLEAN NOT NULL DEFAULT true,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "WorkServiceCatalog_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "WorkServiceCatalog_organizationId_id_key" ON "WorkServiceCatalog"("organizationId","id");
CREATE UNIQUE INDEX "WorkServiceCatalog_organizationId_name_key" ON "WorkServiceCatalog"("organizationId","name");
CREATE INDEX "WorkServiceCatalog_organizationId_updatedAt_idx" ON "WorkServiceCatalog"("organizationId","updatedAt");
ALTER TABLE "WorkServiceCatalog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WorkServiceCatalog" FORCE ROW LEVEL SECURITY;
CREATE POLICY "WorkServiceCatalog_select" ON "WorkServiceCatalog" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "WorkServiceCatalog_insert" ON "WorkServiceCatalog" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "WorkServiceCatalog_update" ON "WorkServiceCatalog" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "MarketingWorkRequest" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "serviceId" TEXT NOT NULL,
 "title" TEXT NOT NULL,
 "details" JSONB NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'NEW',
 "taskId" TEXT,
 "requestedBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MarketingWorkRequest_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarketingWorkRequest_organizationId_id_key" ON "MarketingWorkRequest"("organizationId","id");
CREATE INDEX "MarketingWorkRequest_organizationId_updatedAt_idx" ON "MarketingWorkRequest"("organizationId","updatedAt");
ALTER TABLE "MarketingWorkRequest" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingWorkRequest" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketingWorkRequest_select" ON "MarketingWorkRequest" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingWorkRequest_insert" ON "MarketingWorkRequest" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingWorkRequest_update" ON "MarketingWorkRequest" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "MarketingWorkCapacity" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "userId" TEXT NOT NULL,
 "weeklyMinutes" INTEGER NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MarketingWorkCapacity_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarketingWorkCapacity_organizationId_id_key" ON "MarketingWorkCapacity"("organizationId","id");
CREATE UNIQUE INDEX "MarketingWorkCapacity_organizationId_userId_key" ON "MarketingWorkCapacity"("organizationId","userId");
CREATE INDEX "MarketingWorkCapacity_organizationId_updatedAt_idx" ON "MarketingWorkCapacity"("organizationId","updatedAt");
ALTER TABLE "MarketingWorkCapacity" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingWorkCapacity" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketingWorkCapacity_select" ON "MarketingWorkCapacity" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingWorkCapacity_insert" ON "MarketingWorkCapacity" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingWorkCapacity_update" ON "MarketingWorkCapacity" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "MarketingPlanLine" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "year" INTEGER NOT NULL,
 "quarter" INTEGER NOT NULL,
 "program" TEXT NOT NULL,
 "tactic" TEXT NOT NULL,
 "campaignId" TEXT,
 "brandId" TEXT,
 "productId" TEXT,
 "market" TEXT NOT NULL,
 "channel" TEXT NOT NULL,
 "currency" TEXT NOT NULL,
 "plannedMinor" INTEGER NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'DRAFT',
 "approvalId" TEXT,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MarketingPlanLine_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarketingPlanLine_organizationId_id_key" ON "MarketingPlanLine"("organizationId","id");
CREATE INDEX "MarketingPlanLine_organizationId_updatedAt_idx" ON "MarketingPlanLine"("organizationId","updatedAt");
ALTER TABLE "MarketingPlanLine" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingPlanLine" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketingPlanLine_select" ON "MarketingPlanLine" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingPlanLine_insert" ON "MarketingPlanLine" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingPlanLine_update" ON "MarketingPlanLine" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "MarketingPurchase" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "planLineId" TEXT NOT NULL,
 "title" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'REQUESTED',
 "quotes" JSONB NOT NULL,
 "selectedQuote" INTEGER,
 "selectionReason" TEXT,
 "committedMinor" INTEGER NOT NULL DEFAULT 0,
 "actualMinor" INTEGER NOT NULL DEFAULT 0,
 "approvalId" TEXT,
 "poRef" TEXT,
 "deliveryEvidence" TEXT,
 "invoiceRef" TEXT,
 "requestedBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MarketingPurchase_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarketingPurchase_organizationId_id_key" ON "MarketingPurchase"("organizationId","id");
CREATE INDEX "MarketingPurchase_organizationId_updatedAt_idx" ON "MarketingPurchase"("organizationId","updatedAt");
ALTER TABLE "MarketingPurchase" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingPurchase" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketingPurchase_select" ON "MarketingPurchase" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingPurchase_insert" ON "MarketingPurchase" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingPurchase_update" ON "MarketingPurchase" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "MarketingKpiTarget" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "objectiveId" TEXT NOT NULL,
 "planLineId" TEXT,
 "campaignId" TEXT,
 "name" TEXT NOT NULL,
 "unit" TEXT NOT NULL,
 "direction" TEXT NOT NULL,
 "baseline" DOUBLE PRECISION NOT NULL,
 "target" DOUBLE PRECISION NOT NULL,
 "period" TEXT NOT NULL,
 "actual" DOUBLE PRECISION,
 "evidence" TEXT,
 "observedAt" TIMESTAMP(3),
 "correctiveTaskId" TEXT,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MarketingKpiTarget_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarketingKpiTarget_organizationId_id_key" ON "MarketingKpiTarget"("organizationId","id");
CREATE INDEX "MarketingKpiTarget_organizationId_updatedAt_idx" ON "MarketingKpiTarget"("organizationId","updatedAt");
ALTER TABLE "MarketingKpiTarget" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingKpiTarget" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketingKpiTarget_select" ON "MarketingKpiTarget" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingKpiTarget_insert" ON "MarketingKpiTarget" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingKpiTarget_update" ON "MarketingKpiTarget" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "MarketingLaunchReadiness" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "productId" TEXT NOT NULL,
 "markets" JSONB NOT NULL,
 "launchDate" TIMESTAMP(3) NOT NULL,
 "checklist" JSONB NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'DRAFT',
 "approvalId" TEXT,
 "decisionReason" TEXT,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MarketingLaunchReadiness_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarketingLaunchReadiness_organizationId_id_key" ON "MarketingLaunchReadiness"("organizationId","id");
CREATE INDEX "MarketingLaunchReadiness_organizationId_updatedAt_idx" ON "MarketingLaunchReadiness"("organizationId","updatedAt");
ALTER TABLE "MarketingLaunchReadiness" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingLaunchReadiness" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketingLaunchReadiness_select" ON "MarketingLaunchReadiness" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingLaunchReadiness_insert" ON "MarketingLaunchReadiness" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingLaunchReadiness_update" ON "MarketingLaunchReadiness" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "MarketingCampaignCloseout" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "campaignId" TEXT NOT NULL,
 "snapshot" JSONB NOT NULL,
 "lessons" JSONB NOT NULL,
 "obligations" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'DRAFT',
 "approvalId" TEXT,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MarketingCampaignCloseout_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarketingCampaignCloseout_organizationId_id_key" ON "MarketingCampaignCloseout"("organizationId","id");
CREATE UNIQUE INDEX "MarketingCampaignCloseout_organizationId_campaignId_key" ON "MarketingCampaignCloseout"("organizationId","campaignId");
CREATE INDEX "MarketingCampaignCloseout_organizationId_updatedAt_idx" ON "MarketingCampaignCloseout"("organizationId","updatedAt");
ALTER TABLE "MarketingCampaignCloseout" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingCampaignCloseout" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketingCampaignCloseout_select" ON "MarketingCampaignCloseout" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingCampaignCloseout_insert" ON "MarketingCampaignCloseout" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingCampaignCloseout_update" ON "MarketingCampaignCloseout" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
