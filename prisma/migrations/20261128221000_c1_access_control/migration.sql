ALTER TABLE "User" ADD COLUMN "templateKey" TEXT, ADD COLUMN "brandIds" JSONB, ADD COLUMN "invitedAt" TIMESTAMP(3);
ALTER TABLE "Approval" ADD COLUMN "requiredSteps" JSONB, ADD COLUMN "stepVotes" JSONB;
CREATE TABLE "ApprovalRuleDefinition" (
 "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "ruleId" TEXT NOT NULL, "name" TEXT NOT NULL,
 "objectType" TEXT NOT NULL, "enabled" BOOLEAN NOT NULL DEFAULT true, "when" JSONB NOT NULL, "require" JSONB NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1, "createdBy" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "ApprovalRuleDefinition_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ApprovalRuleDefinition_organizationId_id_key" ON "ApprovalRuleDefinition"("organizationId","id");
CREATE UNIQUE INDEX "ApprovalRuleDefinition_organizationId_ruleId_key" ON "ApprovalRuleDefinition"("organizationId","ruleId");
CREATE INDEX "ApprovalRuleDefinition_organizationId_objectType_enabled_idx" ON "ApprovalRuleDefinition"("organizationId","objectType","enabled");
ALTER TABLE "ApprovalRuleDefinition" ADD CONSTRAINT "ApprovalRuleDefinition_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ApprovalRuleDefinition" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ApprovalRuleDefinition" FORCE ROW LEVEL SECURITY;
CREATE POLICY "ApprovalRuleDefinition_read" ON "ApprovalRuleDefinition" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "ApprovalRuleDefinition_insert" ON "ApprovalRuleDefinition" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "ApprovalRuleDefinition_update" ON "ApprovalRuleDefinition" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
-- Exact content scopes and their existing hashes remain untouched.
CREATE FUNCTION medsol_c1_approval_steps_immutable() RETURNS trigger LANGUAGE plpgsql AS $c1$
BEGIN
 IF NEW."requiredSteps" IS DISTINCT FROM OLD."requiredSteps" THEN RAISE EXCEPTION 'Approval required steps are immutable'; END IF;
 RETURN NEW;
END;
$c1$;
CREATE TRIGGER "Approval_c1_steps_immutable" BEFORE UPDATE ON "Approval" FOR EACH ROW EXECUTE FUNCTION medsol_c1_approval_steps_immutable();
