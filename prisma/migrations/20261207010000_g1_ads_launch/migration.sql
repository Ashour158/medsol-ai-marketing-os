-- v2.7 Part XIII WF92: paid ads launch and budget rules (G1). Tenant-owned, FORCE RLS.
-- CreateTable
CREATE TABLE "AdLaunch" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "accountRef" TEXT NOT NULL,
    "identityRef" TEXT,
    "campaignId" TEXT NOT NULL,
    "proposalId" TEXT,
    "headline" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "cta" TEXT NOT NULL,
    "creativeRef" TEXT NOT NULL,
    "audience" JSONB NOT NULL,
    "dailyBudgetMinor" INTEGER NOT NULL,
    "currentDailyBudgetMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "destinationUrl" TEXT NOT NULL,
    "contentDigest" TEXT NOT NULL,
    "approvalId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'IN_REVIEW',
    "mode" TEXT,
    "requestKey" TEXT,
    "providerCampaignRef" TEXT,
    "providerBudgetRef" TEXT,
    "providerAdRef" TEXT,
    "providerRequestIds" JSONB,
    "readback" JSONB,
    "failure" TEXT,
    "launchedBy" TEXT,
    "launchedAt" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdLaunch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdBudgetRule" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "accountRef" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "metric" TEXT NOT NULL,
    "windowHours" INTEGER NOT NULL,
    "minSpendMinor" INTEGER NOT NULL,
    "minImpressions" INTEGER NOT NULL,
    "maxShareBps" INTEGER NOT NULL,
    "spendCapMinor" INTEGER NOT NULL,
    "periodDays" INTEGER NOT NULL,
    "minDailyBudgetMinor" INTEGER NOT NULL,
    "launchIds" JSONB NOT NULL,
    "ruleDigest" TEXT NOT NULL,
    "approvalId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'IN_REVIEW',
    "createdBy" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdBudgetRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdBudgetEvaluation" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "ruleId" TEXT NOT NULL,
    "ruleVersion" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "inputs" JSONB NOT NULL,
    "result" JSONB NOT NULL,
    "evaluatedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdBudgetEvaluation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdBudgetMove" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "ruleId" TEXT NOT NULL,
    "evaluationId" TEXT,
    "kind" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "budgets" JSONB NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "mode" TEXT,
    "approvalId" TEXT,
    "moveDigest" TEXT NOT NULL,
    "reversesMoveId" TEXT,
    "reversedByMoveId" TEXT,
    "providerRequestIds" JSONB,
    "failure" TEXT,
    "proposedBy" TEXT NOT NULL,
    "appliedBy" TEXT,
    "appliedAt" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdBudgetMove_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AdLaunch_organizationId_status_updatedAt_idx" ON "AdLaunch"("organizationId", "status", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "AdLaunch_organizationId_id_key" ON "AdLaunch"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "AdLaunch_organizationId_requestKey_key" ON "AdLaunch"("organizationId", "requestKey");

-- CreateIndex
CREATE INDEX "AdBudgetRule_organizationId_status_updatedAt_idx" ON "AdBudgetRule"("organizationId", "status", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "AdBudgetRule_organizationId_id_key" ON "AdBudgetRule"("organizationId", "id");

-- CreateIndex
CREATE INDEX "AdBudgetEvaluation_organizationId_ruleId_createdAt_idx" ON "AdBudgetEvaluation"("organizationId", "ruleId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AdBudgetEvaluation_organizationId_id_key" ON "AdBudgetEvaluation"("organizationId", "id");

-- CreateIndex
CREATE INDEX "AdBudgetMove_organizationId_ruleId_createdAt_idx" ON "AdBudgetMove"("organizationId", "ruleId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AdBudgetMove_organizationId_id_key" ON "AdBudgetMove"("organizationId", "id");

-- AddForeignKey
ALTER TABLE "AdLaunch" ADD CONSTRAINT "AdLaunch_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdBudgetRule" ADD CONSTRAINT "AdBudgetRule_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdBudgetEvaluation" ADD CONSTRAINT "AdBudgetEvaluation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdBudgetEvaluation" ADD CONSTRAINT "AdBudgetEvaluation_organizationId_ruleId_fkey" FOREIGN KEY ("organizationId", "ruleId") REFERENCES "AdBudgetRule"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdBudgetMove" ADD CONSTRAINT "AdBudgetMove_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdBudgetMove" ADD CONSTRAINT "AdBudgetMove_organizationId_ruleId_fkey" FOREIGN KEY ("organizationId", "ruleId") REFERENCES "AdBudgetRule"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "AdLaunch" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AdLaunch" FORCE ROW LEVEL SECURITY;
CREATE POLICY "AdLaunch_select" ON "AdLaunch" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "AdLaunch_insert" ON "AdLaunch" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "AdLaunch_update" ON "AdLaunch" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "AdLaunch_delete" ON "AdLaunch" FOR DELETE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
ALTER TABLE "AdBudgetRule" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AdBudgetRule" FORCE ROW LEVEL SECURITY;
CREATE POLICY "AdBudgetRule_select" ON "AdBudgetRule" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "AdBudgetRule_insert" ON "AdBudgetRule" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "AdBudgetRule_update" ON "AdBudgetRule" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "AdBudgetRule_delete" ON "AdBudgetRule" FOR DELETE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
ALTER TABLE "AdBudgetEvaluation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AdBudgetEvaluation" FORCE ROW LEVEL SECURITY;
CREATE POLICY "AdBudgetEvaluation_select" ON "AdBudgetEvaluation" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "AdBudgetEvaluation_insert" ON "AdBudgetEvaluation" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "AdBudgetEvaluation_update" ON "AdBudgetEvaluation" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "AdBudgetEvaluation_delete" ON "AdBudgetEvaluation" FOR DELETE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
ALTER TABLE "AdBudgetMove" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AdBudgetMove" FORCE ROW LEVEL SECURITY;
CREATE POLICY "AdBudgetMove_select" ON "AdBudgetMove" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "AdBudgetMove_insert" ON "AdBudgetMove" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "AdBudgetMove_update" ON "AdBudgetMove" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "AdBudgetMove_delete" ON "AdBudgetMove" FOR DELETE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
