-- Part XVIII (v3.2) T18-2: E54 annual operating cycle. One plan per organization per year; targets are per-role volume commitments.
-- CreateTable
CREATE TABLE "AnnualPlan" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "goals" JSONB NOT NULL,
    "strategies" JSONB NOT NULL,
    "budgetMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "draftSource" TEXT NOT NULL DEFAULT 'TEMPLATE',
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdBy" TEXT NOT NULL,
    "approvalId" TEXT,
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AnnualPlan_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AnnualPlan_bounds" CHECK ("year" BETWEEN 2020 AND 2100 AND "budgetMinor" >= 0 AND "currency" ~ '^[A-Z]{3}$'
      AND "status" IN ('DRAFT','IN_REVIEW','APPROVED','CLOSED') AND "draftSource" IN ('TEMPLATE','MANUAL') AND "version" > 0)
);

-- CreateTable
CREATE TABLE "AnnualPlanTarget" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "annualPlanId" TEXT NOT NULL,
    "roleKey" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "deliverable" TEXT NOT NULL,
    "cadence" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "budgetMinor" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnnualPlanTarget_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "AnnualPlanTarget_bounds" CHECK ("count" BETWEEN 1 AND 1000 AND "budgetMinor" >= 0
      AND "cadence" IN ('DAY','WEEK','MONTH','QUARTER','YEAR'))
);

-- CreateIndex
CREATE UNIQUE INDEX "AnnualPlan_organizationId_id_key" ON "AnnualPlan"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "AnnualPlan_organizationId_year_key" ON "AnnualPlan"("organizationId", "year");

-- CreateIndex
CREATE INDEX "AnnualPlanTarget_organizationId_annualPlanId_idx" ON "AnnualPlanTarget"("organizationId", "annualPlanId");

-- CreateIndex
CREATE UNIQUE INDEX "AnnualPlanTarget_organizationId_id_key" ON "AnnualPlanTarget"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "AnnualPlanTarget_organizationId_annualPlanId_roleKey_channe_key" ON "AnnualPlanTarget"("organizationId", "annualPlanId", "roleKey", "channel", "deliverable");

-- AddForeignKey
ALTER TABLE "AnnualPlan" ADD CONSTRAINT "AnnualPlan_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnnualPlanTarget" ADD CONSTRAINT "AnnualPlanTarget_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnnualPlanTarget" ADD CONSTRAINT "AnnualPlanTarget_organizationId_annualPlanId_fkey" FOREIGN KEY ("organizationId", "annualPlanId") REFERENCES "AnnualPlan"("organizationId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Tenant isolation: ENABLE + FORCE row level security on the tenant id set by the API for each transaction.
ALTER TABLE "AnnualPlan" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AnnualPlan" FORCE ROW LEVEL SECURITY;
ALTER TABLE "AnnualPlanTarget" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AnnualPlanTarget" FORCE ROW LEVEL SECURITY;
CREATE POLICY "AnnualPlan_tenant" ON "AnnualPlan" FOR ALL USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "AnnualPlanTarget_tenant" ON "AnnualPlanTarget" FOR ALL USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
