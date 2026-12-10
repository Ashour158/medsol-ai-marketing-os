ALTER TABLE "CustomKpiDefinition" ADD COLUMN "recipientIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "DashboardLayout" ADD COLUMN "title" TEXT;
CREATE TABLE "CustomKpiSnapshot" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "kpiId" TEXT NOT NULL,
 "definitionVersion" INTEGER NOT NULL,
 "day" TEXT NOT NULL,
 "result" JSONB NOT NULL,
 "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "CustomKpiSnapshot_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "CustomKpiSnapshot_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "CustomKpiSnapshot_organizationId_kpiId_fkey"
  FOREIGN KEY ("organizationId","kpiId") REFERENCES "CustomKpiDefinition"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CustomKpiSnapshot_organizationId_id_key" ON "CustomKpiSnapshot"("organizationId","id");
CREATE UNIQUE INDEX "CustomKpiSnapshot_organizationId_kpiId_definitionVersion_day_key"
 ON "CustomKpiSnapshot"("organizationId","kpiId","definitionVersion","day");
CREATE INDEX "CustomKpiSnapshot_organizationId_kpiId_day_idx" ON "CustomKpiSnapshot"("organizationId","kpiId","day");
ALTER TABLE "CustomKpiSnapshot" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CustomKpiSnapshot" FORCE ROW LEVEL SECURITY;
CREATE POLICY "CustomKpiSnapshot_tenant_isolation" ON "CustomKpiSnapshot"
 USING ("organizationId" = current_setting('app.marketing_tenant_id', true))
 WITH CHECK ("organizationId" = current_setting('app.marketing_tenant_id', true));
