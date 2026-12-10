-- Part XVI C11b WF99: automation rules with maker/checker approval and an idempotent firing log.
CREATE TABLE "AutomationRule" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "definition" JSONB NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "createdBy" TEXT NOT NULL,
  "submittedBy" TEXT,
  "reviewedBy" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "reviewNote" TEXT,
  "version" INTEGER NOT NULL DEFAULT 1,
  "lastFiredAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "AutomationRule_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AutomationRule_valid_check" CHECK ("status" IN ('DRAFT','IN_REVIEW','ACTIVE','PAUSED','RETIRED') AND "version">0
     AND ("status" NOT IN ('ACTIVE','PAUSED') OR ("reviewedBy" IS NOT NULL AND "submittedBy" IS NOT NULL))
     AND ("reviewedBy" IS NULL OR "submittedBy" IS NULL OR "reviewedBy"<>"submittedBy"))
);
CREATE UNIQUE INDEX "AutomationRule_organizationId_id_key" ON "AutomationRule"("organizationId","id");
CREATE INDEX "AutomationRule_organizationId_status_idx" ON "AutomationRule"("organizationId","status");
ALTER TABLE "AutomationRule" ADD CONSTRAINT "AutomationRule_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "AutomationRuleFiring" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "ruleId" TEXT NOT NULL,
  "ruleVersion" INTEGER NOT NULL,
  "firingKey" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "sourceType" TEXT NOT NULL,
  "sourceId" TEXT NOT NULL,
  "recipients" INTEGER NOT NULL,
  "firedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AutomationRuleFiring_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "AutomationRuleFiring_organizationId_id_key" ON "AutomationRuleFiring"("organizationId","id");
CREATE UNIQUE INDEX "AutomationRuleFiring_organizationId_firingKey_key" ON "AutomationRuleFiring"("organizationId","firingKey");
CREATE INDEX "AutomationRuleFiring_organizationId_ruleId_firedAt_idx" ON "AutomationRuleFiring"("organizationId","ruleId","firedAt");
ALTER TABLE "AutomationRuleFiring" ADD CONSTRAINT "AutomationRuleFiring_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AutomationRule" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AutomationRule" FORCE ROW LEVEL SECURITY;
CREATE POLICY "AutomationRule_select" ON "AutomationRule" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "AutomationRule_insert" ON "AutomationRule" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "AutomationRule_update" ON "AutomationRule" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
ALTER TABLE "AutomationRuleFiring" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AutomationRuleFiring" FORCE ROW LEVEL SECURITY;
CREATE POLICY "AutomationRuleFiring_select" ON "AutomationRuleFiring" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "AutomationRuleFiring_insert" ON "AutomationRuleFiring" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "AutomationRuleFiring_update" ON "AutomationRuleFiring" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
