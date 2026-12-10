-- Part XV C9c WF75: user-authored report templates with maker/checker approval.
CREATE TABLE "MarketingReportTemplate" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "sourceReportId" TEXT NOT NULL,
  "columns" JSONB NOT NULL,
  "kpiIds" JSONB NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "createdBy" TEXT NOT NULL,
  "submittedBy" TEXT,
  "reviewedBy" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "reviewNote" TEXT,
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MarketingReportTemplate_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "MarketingReportTemplate_valid_check" CHECK ("status" IN ('DRAFT','IN_REVIEW','APPROVED','RETIRED') AND "version">0
     AND ("status" <>'APPROVED' OR ("reviewedBy" IS NOT NULL AND "submittedBy" IS NOT NULL))
     AND ("reviewedBy" IS NULL OR "submittedBy" IS NULL OR "reviewedBy"<>"submittedBy"))
);
CREATE UNIQUE INDEX "MarketingReportTemplate_organizationId_id_key" ON "MarketingReportTemplate"("organizationId","id");
CREATE INDEX "MarketingReportTemplate_organizationId_status_idx" ON "MarketingReportTemplate"("organizationId","status");
ALTER TABLE "MarketingReportTemplate" ADD CONSTRAINT "MarketingReportTemplate_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "MarketingReportTemplate" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingReportTemplate" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketingReportTemplate_select" ON "MarketingReportTemplate" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingReportTemplate_insert" ON "MarketingReportTemplate" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingReportTemplate_update" ON "MarketingReportTemplate" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
