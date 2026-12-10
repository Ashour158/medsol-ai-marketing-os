-- Close-out round 2 (E07/E08): moving an approved calendar slot. The new time is a new exact approval; once an independent
-- reviewer approves it, the old slot is superseded (its prepared publication cancelled). Nothing is sent from this system.
CREATE TABLE "CalendarReschedule" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "fromApprovalId" TEXT NOT NULL,
 "toApprovalId" TEXT NOT NULL,
 "fromScheduledAt" TIMESTAMP(3) NOT NULL,
 "toScheduledAt" TIMESTAMP(3) NOT NULL,
 "source" TEXT NOT NULL,
 "reason" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'PENDING',
 "requestedBy" TEXT NOT NULL,
 "decidedAt" TIMESTAMP(3),
 "cancelledPublicationId" TEXT,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "CalendarReschedule_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "CalendarReschedule_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "CalendarReschedule_source_check" CHECK ("source" IN ('MANUAL','CONFLICT_SUGGESTION')),
 CONSTRAINT "CalendarReschedule_status_check" CHECK ("status" IN ('PENDING','APPLIED','REJECTED','WITHDRAWN'))
);
CREATE UNIQUE INDEX "CalendarReschedule_organizationId_id_key" ON "CalendarReschedule"("organizationId","id");
CREATE UNIQUE INDEX "CalendarReschedule_organizationId_toApprovalId_key" ON "CalendarReschedule"("organizationId","toApprovalId");
CREATE INDEX "CalendarReschedule_organizationId_fromApprovalId_status_idx" ON "CalendarReschedule"("organizationId","fromApprovalId","status");
ALTER TABLE "CalendarReschedule" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CalendarReschedule" FORCE ROW LEVEL SECURITY;
CREATE POLICY "CalendarReschedule_select" ON "CalendarReschedule" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "CalendarReschedule_insert" ON "CalendarReschedule" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "CalendarReschedule_update" ON "CalendarReschedule" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
