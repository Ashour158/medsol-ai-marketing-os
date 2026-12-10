ALTER TABLE "MarketingWorkRequest"
  ADD COLUMN "notBefore" DATE,
  ADD COLUMN "dueBy" DATE,
  ADD CONSTRAINT "MarketingWorkRequest_valid_window"
    CHECK ("notBefore" IS NULL OR "dueBy" IS NULL OR "notBefore" <= "dueBy");

ALTER TABLE "MarketingWorkRequest" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingWorkRequest" FORCE ROW LEVEL SECURITY;

CREATE INDEX "MarketingWorkRequest_organizationId_status_dueBy_idx"
  ON "MarketingWorkRequest"("organizationId", "status", "dueBy");
