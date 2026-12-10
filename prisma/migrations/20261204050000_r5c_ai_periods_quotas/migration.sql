-- R5c (E27, WF91): monthly AI spend period and an optional per-plan monthly allowance of agent model calls.
ALTER TABLE "ModelBudget" ADD COLUMN "periodStart" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "TenantEntitlement" ADD COLUMN "agentRunMonthlyLimit" INTEGER;
