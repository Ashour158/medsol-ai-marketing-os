-- Close-out Z4: resume legacy rules through their existing occurrence receipts.
ALTER TABLE "RecurringWorkRule" ADD COLUMN "nextRunAt" TIMESTAMP(3);
UPDATE "RecurringWorkRule" SET "nextRunAt" = "firstAt" WHERE "enabled";
CREATE INDEX "RecurringWorkRule_organizationId_enabled_nextRunAt_idx"
  ON "RecurringWorkRule"("organizationId","enabled","nextRunAt");
