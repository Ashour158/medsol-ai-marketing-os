ALTER TABLE "MarketingObjective" ADD COLUMN "period" TEXT,
 ADD COLUMN "ownerUserId" TEXT, ADD COLUMN "target" TEXT,
 ADD COLUMN "createdBy" TEXT, ADD COLUMN "approvalId" TEXT,
 ADD COLUMN "rolledFromObjectiveId" TEXT;
ALTER TABLE "MarketingObjective" ADD CONSTRAINT "MarketingObjective_period_check"
 CHECK ("period" IS NULL OR "period" ~ '^[0-9]{4}-Q[1-4]$');
CREATE INDEX "MarketingObjective_organizationId_period_idx" ON "MarketingObjective"("organizationId","period");
CREATE UNIQUE INDEX "MarketingObjective_org_period_rollover_key"
 ON "MarketingObjective"("organizationId","period","rolledFromObjectiveId");

ALTER TABLE "MarketingPlanLine" ADD COLUMN "objectiveId" TEXT, ADD COLUMN "rolledFromPlanLineId" TEXT;
CREATE INDEX "MarketingPlanLine_organizationId_objectiveId_idx" ON "MarketingPlanLine"("organizationId","objectiveId");
CREATE UNIQUE INDEX "MarketingPlanLine_org_quarter_rollover_key"
 ON "MarketingPlanLine"("organizationId","year","quarter","rolledFromPlanLineId");
-- These additive changes preserve the existing ENABLE/FORCE RLS policies.
