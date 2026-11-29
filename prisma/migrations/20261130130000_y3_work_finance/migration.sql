-- Close-out Y3: bounded native-owner extensions.
CREATE TABLE "RecurringWorkRule" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "title" TEXT NOT NULL,
 "frequency" TEXT NOT NULL,
 "firstAt" TIMESTAMP(3) NOT NULL,
 "endAt" TIMESTAMP(3) NOT NULL,
 "task" JSONB NOT NULL,
 "enabled" BOOLEAN NOT NULL DEFAULT true,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "RecurringWorkRule_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "RecurringWorkRule_organizationId_id_key" ON "RecurringWorkRule"("organizationId","id");
CREATE INDEX "RecurringWorkRule_organizationId_updatedAt_idx" ON "RecurringWorkRule"("organizationId","updatedAt");
ALTER TABLE "RecurringWorkRule" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RecurringWorkRule" FORCE ROW LEVEL SECURITY;
CREATE POLICY "RecurringWorkRule_select" ON "RecurringWorkRule" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "RecurringWorkRule_insert" ON "RecurringWorkRule" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "RecurringWorkRule_update" ON "RecurringWorkRule" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "PlanAmendment" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "planLineId" TEXT NOT NULL,
 "planVersion" INTEGER NOT NULL,
 "beforeMinor" INTEGER NOT NULL,
 "afterMinor" INTEGER NOT NULL,
 "reason" TEXT NOT NULL,
 "approvalId" TEXT,
 "status" TEXT NOT NULL,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "PlanAmendment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "PlanAmendment_organizationId_id_key" ON "PlanAmendment"("organizationId","id");
CREATE INDEX "PlanAmendment_organizationId_updatedAt_idx" ON "PlanAmendment"("organizationId","updatedAt");
ALTER TABLE "PlanAmendment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PlanAmendment" FORCE ROW LEVEL SECURITY;
CREATE POLICY "PlanAmendment_select" ON "PlanAmendment" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "PlanAmendment_insert" ON "PlanAmendment" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "PlanAmendment_update" ON "PlanAmendment" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "PlanScenario" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "title" TEXT NOT NULL,
 "allocations" JSONB NOT NULL,
 "status" TEXT NOT NULL,
 "approvalId" TEXT,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "PlanScenario_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "PlanScenario_organizationId_id_key" ON "PlanScenario"("organizationId","id");
CREATE INDEX "PlanScenario_organizationId_updatedAt_idx" ON "PlanScenario"("organizationId","updatedAt");
ALTER TABLE "PlanScenario" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PlanScenario" FORCE ROW LEVEL SECURITY;
CREATE POLICY "PlanScenario_select" ON "PlanScenario" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "PlanScenario_insert" ON "PlanScenario" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "PlanScenario_update" ON "PlanScenario" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "PurchaseReconciliationEntry" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "purchaseId" TEXT NOT NULL,
 "kind" TEXT NOT NULL,
 "reference" TEXT NOT NULL,
 "amountMinor" INTEGER NOT NULL,
 "evidence" TEXT NOT NULL,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "PurchaseReconciliationEntry_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "PurchaseReconciliationEntry_organizationId_id_key" ON "PurchaseReconciliationEntry"("organizationId","id");
CREATE UNIQUE INDEX "PurchaseReconciliationEntry_organizationId_kind_reference_key" ON "PurchaseReconciliationEntry"("organizationId","kind","reference");
CREATE INDEX "PurchaseReconciliationEntry_organizationId_updatedAt_idx" ON "PurchaseReconciliationEntry"("organizationId","updatedAt");
ALTER TABLE "PurchaseReconciliationEntry" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PurchaseReconciliationEntry" FORCE ROW LEVEL SECURITY;
CREATE POLICY "PurchaseReconciliationEntry_select" ON "PurchaseReconciliationEntry" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "PurchaseReconciliationEntry_insert" ON "PurchaseReconciliationEntry" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "PurchaseReconciliationEntry_update" ON "PurchaseReconciliationEntry" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "KpiObservationHistory" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "kpiId" TEXT NOT NULL,
 "targetVersion" INTEGER NOT NULL,
 "value" DOUBLE PRECISION,
 "period" TEXT NOT NULL,
 "evidence" TEXT NOT NULL,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "KpiObservationHistory_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "KpiObservationHistory_organizationId_id_key" ON "KpiObservationHistory"("organizationId","id");
CREATE UNIQUE INDEX "KpiObservationHistory_organizationId_kpiId_targetVersion_key" ON "KpiObservationHistory"("organizationId","kpiId","targetVersion");
CREATE INDEX "KpiObservationHistory_organizationId_updatedAt_idx" ON "KpiObservationHistory"("organizationId","updatedAt");
ALTER TABLE "KpiObservationHistory" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "KpiObservationHistory" FORCE ROW LEVEL SECURITY;
CREATE POLICY "KpiObservationHistory_select" ON "KpiObservationHistory" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "KpiObservationHistory_insert" ON "KpiObservationHistory" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "KpiObservationHistory_update" ON "KpiObservationHistory" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "KpiMonthlyReview" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "objectiveId" TEXT NOT NULL,
 "period" TEXT NOT NULL,
 "snapshot" JSONB NOT NULL,
 "notes" TEXT NOT NULL,
 "taskIds" JSONB NOT NULL,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "KpiMonthlyReview_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "KpiMonthlyReview_organizationId_id_key" ON "KpiMonthlyReview"("organizationId","id");
CREATE INDEX "KpiMonthlyReview_organizationId_updatedAt_idx" ON "KpiMonthlyReview"("organizationId","updatedAt");
ALTER TABLE "KpiMonthlyReview" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "KpiMonthlyReview" FORCE ROW LEVEL SECURITY;
CREATE POLICY "KpiMonthlyReview_select" ON "KpiMonthlyReview" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "KpiMonthlyReview_insert" ON "KpiMonthlyReview" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "KpiMonthlyReview_update" ON "KpiMonthlyReview" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "LaunchTerritoryEvidence" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "launchId" TEXT NOT NULL,
 "launchVersion" INTEGER NOT NULL,
 "market" TEXT NOT NULL,
 "stockEvidence" TEXT NOT NULL,
 "priceEvidence" TEXT NOT NULL,
 "verifiedAt" TIMESTAMP(3) NOT NULL,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "LaunchTerritoryEvidence_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "LaunchTerritoryEvidence_organizationId_id_key" ON "LaunchTerritoryEvidence"("organizationId","id");
CREATE UNIQUE INDEX "LaunchTerritoryEvidence_organizationId_launchId_market_key" ON "LaunchTerritoryEvidence"("organizationId","launchId","market");
CREATE INDEX "LaunchTerritoryEvidence_organizationId_updatedAt_idx" ON "LaunchTerritoryEvidence"("organizationId","updatedAt");
ALTER TABLE "LaunchTerritoryEvidence" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "LaunchTerritoryEvidence" FORCE ROW LEVEL SECURITY;
CREATE POLICY "LaunchTerritoryEvidence_select" ON "LaunchTerritoryEvidence" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "LaunchTerritoryEvidence_insert" ON "LaunchTerritoryEvidence" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "LaunchTerritoryEvidence_update" ON "LaunchTerritoryEvidence" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));

ALTER TABLE "MarketingLaunchReadiness" ADD COLUMN "territoryEvidenceDigest" TEXT;
