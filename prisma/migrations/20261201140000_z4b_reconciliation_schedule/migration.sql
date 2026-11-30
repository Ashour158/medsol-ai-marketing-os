CREATE TABLE "MetricReconciliationSchedule" (
  "id" TEXT PRIMARY KEY,
  "organizationId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "criteria" JSONB NOT NULL,
  "createdBy" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT TRUE,
  "nextRunAt" TIMESTAMP(3) NOT NULL,
  "lastResult" JSONB,
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MetricReconciliationSchedule_organizationId_fkey"
    FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MetricReconciliationSchedule_organizationId_id_key"
  ON "MetricReconciliationSchedule" ("organizationId","id");
CREATE INDEX "MetricReconciliationSchedule_organizationId_enabled_nextRunAt_idx"
  ON "MetricReconciliationSchedule" ("organizationId","enabled","nextRunAt");
ALTER TABLE "MetricReconciliationSchedule" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MetricReconciliationSchedule" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MetricReconciliationSchedule_tenant" ON "MetricReconciliationSchedule"
  USING ("organizationId"=current_setting('app.marketing_tenant_id',true))
  WITH CHECK ("organizationId"=current_setting('app.marketing_tenant_id',true));
