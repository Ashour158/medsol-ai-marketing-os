-- v2.7 Part XIII WF94-WF95: first-party tracking links, visit counters (counts only, no PII) and real lead captures.
CREATE TABLE "MarketingTrackingLink" (
 "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "code" TEXT NOT NULL, "campaignId" TEXT NOT NULL,
 "channel" TEXT NOT NULL, "publicationId" TEXT, "adRef" TEXT, "variant" TEXT, "destinationUrl" TEXT NOT NULL,
 "utm" JSONB NOT NULL, "status" TEXT NOT NULL DEFAULT 'ACTIVE', "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MarketingTrackingLink_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "TrackingLink_bounds" CHECK ("code" ~ '^[A-Za-z0-9]{12,32}$' AND "destinationUrl" ~ '^https://' AND "status" IN ('ACTIVE','DISABLED'))
);
CREATE UNIQUE INDEX "MarketingTrackingLink_code_key" ON "MarketingTrackingLink"("code");
CREATE UNIQUE INDEX "MarketingTrackingLink_organizationId_id_key" ON "MarketingTrackingLink"("organizationId","id");
CREATE INDEX "MarketingTrackingLink_organizationId_campaignId_idx" ON "MarketingTrackingLink"("organizationId","campaignId");
ALTER TABLE "MarketingTrackingLink" ADD CONSTRAINT "MarketingTrackingLink_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "MarketingTrackingLinkVisitDay" (
 "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "linkId" TEXT NOT NULL, "day" TEXT NOT NULL,
 "visits" INTEGER NOT NULL DEFAULT 0, "botVisits" INTEGER NOT NULL DEFAULT 0, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MarketingTrackingLinkVisitDay_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "TrackingLinkVisitDay_bounds" CHECK ("day" ~ '^\d{4}-\d{2}-\d{2}$' AND "visits">=0 AND "botVisits">=0)
);
CREATE UNIQUE INDEX "MarketingTrackingLinkVisitDay_organizationId_id_key" ON "MarketingTrackingLinkVisitDay"("organizationId","id");
CREATE UNIQUE INDEX "MarketingTrackingLinkVisitDay_organizationId_linkId_day_key" ON "MarketingTrackingLinkVisitDay"("organizationId","linkId","day");
ALTER TABLE "MarketingTrackingLinkVisitDay" ADD CONSTRAINT "MarketingTrackingLinkVisitDay_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "MarketingTrackingLinkVisitDay" ADD CONSTRAINT "MarketingTrackingLinkVisitDay_organizationId_linkId_fkey" FOREIGN KEY ("organizationId","linkId") REFERENCES "MarketingTrackingLink"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "MarketingLeadCapture" (
 "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "linkId" TEXT NOT NULL, "leadRecordId" TEXT NOT NULL,
 "dedupeKey" TEXT NOT NULL, "name" TEXT, "phone" TEXT, "email" TEXT, "consentPurpose" TEXT NOT NULL,
 "consentText" TEXT, "consentTextDigest" TEXT NOT NULL, "consentAt" TIMESTAMP(3) NOT NULL,
 "campaignId" TEXT NOT NULL, "channel" TEXT NOT NULL, "publicationId" TEXT, "adRef" TEXT, "variant" TEXT,
 "origin" TEXT NOT NULL DEFAULT 'REAL', "erasedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "MarketingLeadCapture_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "LeadCapture_bounds" CHECK ("origin" IN ('REAL','SIMULATED') AND "dedupeKey" ~ '^sha256:[a-f0-9]{64}$'
  AND "consentTextDigest" ~ '^sha256:[a-f0-9]{64}$' AND ("erasedAt" IS NOT NULL OR "name" IS NOT NULL))
);
CREATE UNIQUE INDEX "MarketingLeadCapture_organizationId_id_key" ON "MarketingLeadCapture"("organizationId","id");
CREATE UNIQUE INDEX "MarketingLeadCapture_organizationId_dedupeKey_key" ON "MarketingLeadCapture"("organizationId","dedupeKey");
CREATE INDEX "MarketingLeadCapture_organizationId_linkId_createdAt_idx" ON "MarketingLeadCapture"("organizationId","linkId","createdAt");
CREATE INDEX "MarketingLeadCapture_organizationId_campaignId_idx" ON "MarketingLeadCapture"("organizationId","campaignId");
ALTER TABLE "MarketingLeadCapture" ADD CONSTRAINT "MarketingLeadCapture_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "MarketingLeadCapture" ADD CONSTRAINT "MarketingLeadCapture_organizationId_linkId_fkey" FOREIGN KEY ("organizationId","linkId") REFERENCES "MarketingTrackingLink"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "MarketingTrackingLink" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingTrackingLink" FORCE ROW LEVEL SECURITY;
ALTER TABLE "MarketingTrackingLinkVisitDay" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingTrackingLinkVisitDay" FORCE ROW LEVEL SECURITY;
ALTER TABLE "MarketingLeadCapture" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingLeadCapture" FORCE ROW LEVEL SECURITY;
-- Public resolution: a session-less request may read ONLY the single link whose unguessable code it presents
-- (app.marketing_link_code); the service then scopes every further statement to that link's tenant.
CREATE POLICY "TrackingLink_select" ON "MarketingTrackingLink" FOR SELECT USING (
 "organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')
 OR "code"=nullif(current_setting('app.marketing_link_code',true),''));
CREATE POLICY "TrackingLink_insert" ON "MarketingTrackingLink" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "TrackingLink_update" ON "MarketingTrackingLink" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "TrackingLinkVisitDay_select" ON "MarketingTrackingLinkVisitDay" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "TrackingLinkVisitDay_insert" ON "MarketingTrackingLinkVisitDay" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "TrackingLinkVisitDay_update" ON "MarketingTrackingLinkVisitDay" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "LeadCapture_select" ON "MarketingLeadCapture" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "LeadCapture_insert" ON "MarketingLeadCapture" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "LeadCapture_update" ON "MarketingLeadCapture" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
