-- Part XV WF68: persisted education journeys (simulated delivery only).
CREATE TABLE "MarketingEducationJourney" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "segment" TEXT NOT NULL,
  "steps" JSONB NOT NULL,
  "startsOn" TIMESTAMP(3) NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "createdBy" TEXT NOT NULL,
  "submittedBy" TEXT,
  "reviewedBy" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "reviewNote" TEXT,
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MarketingEducationJourney_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "MarketingEducationJourney_valid_check" CHECK ("status" IN ('DRAFT','IN_REVIEW','ACTIVE','PAUSED','RETIRED') AND "version">0
     AND ("status" NOT IN ('ACTIVE','PAUSED') OR ("reviewedBy" IS NOT NULL AND "submittedBy" IS NOT NULL))
     AND ("reviewedBy" IS NULL OR "submittedBy" IS NULL OR "reviewedBy"<>"submittedBy"))
);
CREATE UNIQUE INDEX "MarketingEducationJourney_organizationId_id_key" ON "MarketingEducationJourney"("organizationId","id");
CREATE INDEX "MarketingEducationJourney_organizationId_status_idx" ON "MarketingEducationJourney"("organizationId","status");
ALTER TABLE "MarketingEducationJourney" ADD CONSTRAINT "MarketingEducationJourney_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "MarketingEducationJourney" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingEducationJourney" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketingEducationJourney_select" ON "MarketingEducationJourney" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingEducationJourney_insert" ON "MarketingEducationJourney" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingEducationJourney_update" ON "MarketingEducationJourney" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
