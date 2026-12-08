-- Part XV E36: earned-media coverage recorded by people from permitted sources, reviewed by a second person (no scraping, no outreach)
CREATE TABLE "MarketingEarnedCoverage" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "competitorName" TEXT,
    "outlet" TEXT NOT NULL,
    "headline" TEXT NOT NULL,
    "url" TEXT,
    "publishedAt" TIMESTAMP(3) NOT NULL,
    "tone" TEXT NOT NULL,
    "reach" INTEGER,
    "campaignId" TEXT,
    "sourceReference" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SUBMITTED',
    "submittedBy" TEXT NOT NULL,
    "reviewedBy" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewNote" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "MarketingEarnedCoverage_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "MarketingEarnedCoverage_bounds" CHECK ("subject" IN ('OWN','COMPETITOR') AND ("subject"='OWN')=("competitorName" IS NULL)
     AND "tone" IN ('POSITIVE','NEUTRAL','NEGATIVE') AND "status" IN ('SUBMITTED','REVIEWED','REJECTED')
     AND ("reach" IS NULL OR "reach">=0) AND "version">0
     AND ("status"='SUBMITTED')=("reviewedBy" IS NULL) AND ("reviewedBy" IS NULL OR "reviewedBy"<>"submittedBy"))
);
CREATE UNIQUE INDEX "MarketingEarnedCoverage_organizationId_id_key" ON "MarketingEarnedCoverage"("organizationId","id");
CREATE INDEX "MarketingEarnedCoverage_organizationId_publishedAt_idx" ON "MarketingEarnedCoverage"("organizationId","publishedAt");
ALTER TABLE "MarketingEarnedCoverage" ADD CONSTRAINT "MarketingEarnedCoverage_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "MarketingEarnedCoverage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingEarnedCoverage" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketingEarnedCoverage_select" ON "MarketingEarnedCoverage" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingEarnedCoverage_insert" ON "MarketingEarnedCoverage" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingEarnedCoverage_update" ON "MarketingEarnedCoverage" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
