-- K2 launch: in-app notifications, preferences and report schedules. Tenant FORCE RLS.
CREATE TABLE "Notification" (
 "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "userId" TEXT NOT NULL, "type" TEXT NOT NULL,
 "severity" TEXT NOT NULL, "title" TEXT NOT NULL, "body" TEXT NOT NULL, "link" TEXT,
 "sourceType" TEXT NOT NULL, "sourceId" TEXT NOT NULL, "dedupeKey" TEXT NOT NULL, "readAt" TIMESTAMP(3),
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "Notification_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "Notification_bounds" CHECK ("severity" IN ('INFO','ACTION','WARNING','CRITICAL') AND length("title") BETWEEN 1 AND 160
  AND length("body") <= 1000 AND ("link" IS NULL OR "link" ~ '^/app/[a-z0-9/?=&_.:-]*$') AND length("dedupeKey") BETWEEN 1 AND 300)
);
CREATE UNIQUE INDEX "Notification_organizationId_id_key" ON "Notification"("organizationId","id");
CREATE UNIQUE INDEX "Notification_organizationId_userId_dedupeKey_key" ON "Notification"("organizationId","userId","dedupeKey");
CREATE INDEX "Notification_organizationId_userId_readAt_createdAt_idx" ON "Notification"("organizationId","userId","readAt","createdAt");
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "NotificationPreference" (
 "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "userId" TEXT NOT NULL, "preferences" JSONB NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "NotificationPreference_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "NotificationPreference_bounds" CHECK ("version">0 AND jsonb_typeof("preferences")='object')
);
CREATE UNIQUE INDEX "NotificationPreference_organizationId_id_key" ON "NotificationPreference"("organizationId","id");
CREATE UNIQUE INDEX "NotificationPreference_organizationId_userId_key" ON "NotificationPreference"("organizationId","userId");
ALTER TABLE "NotificationPreference" ADD CONSTRAINT "NotificationPreference_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "ReportSchedule" (
 "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "reportId" TEXT NOT NULL, "cadence" TEXT NOT NULL,
 "params" JSONB NOT NULL, "recipients" JSONB NOT NULL, "enabled" BOOLEAN NOT NULL DEFAULT true,
 "nextRunAt" TIMESTAMP(3) NOT NULL, "lastRunAt" TIMESTAMP(3), "version" INTEGER NOT NULL DEFAULT 1,
 "createdBy" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "ReportSchedule_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "ReportSchedule_bounds" CHECK ("cadence" IN ('DAILY','WEEKLY','MONTHLY') AND "reportId" ~ '^[a-z0-9-]{3,64}$'
  AND jsonb_typeof("recipients")='array' AND jsonb_array_length("recipients") BETWEEN 1 AND 50 AND "version">0)
);
CREATE UNIQUE INDEX "ReportSchedule_organizationId_id_key" ON "ReportSchedule"("organizationId","id");
CREATE INDEX "ReportSchedule_organizationId_enabled_nextRunAt_idx" ON "ReportSchedule"("organizationId","enabled","nextRunAt");
ALTER TABLE "ReportSchedule" ADD CONSTRAINT "ReportSchedule_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Notification" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Notification" FORCE ROW LEVEL SECURITY;
ALTER TABLE "NotificationPreference" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "NotificationPreference" FORCE ROW LEVEL SECURITY;
ALTER TABLE "ReportSchedule" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ReportSchedule" FORCE ROW LEVEL SECURITY;
CREATE POLICY "Notification_tenant" ON "Notification" FOR ALL USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "NotificationPreference_tenant" ON "NotificationPreference" FOR ALL USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "ReportSchedule_tenant" ON "ReportSchedule" FOR ALL USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
