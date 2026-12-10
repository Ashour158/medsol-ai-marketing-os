-- Close-out K10: custom KPI definitions, custom field values and the append-only configuration release log.
CREATE TABLE "CustomKpiDefinition" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "name" TEXT NOT NULL,
 "definition" JSONB NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'DRAFT',
 "approvalId" TEXT,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "CustomKpiDefinition_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CustomKpiDefinition_organizationId_id_key" ON "CustomKpiDefinition"("organizationId","id");
CREATE INDEX "CustomKpiDefinition_organizationId_status_idx" ON "CustomKpiDefinition"("organizationId","status");
ALTER TABLE "CustomKpiDefinition" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CustomKpiDefinition" FORCE ROW LEVEL SECURITY;
CREATE POLICY "CustomKpiDefinition_select" ON "CustomKpiDefinition" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "CustomKpiDefinition_insert" ON "CustomKpiDefinition" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "CustomKpiDefinition_update" ON "CustomKpiDefinition" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "CustomKpiDefinition_delete" ON "CustomKpiDefinition" FOR DELETE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));

CREATE TABLE "CustomFieldValue" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "objectType" TEXT NOT NULL,
 "objectId" TEXT NOT NULL,
 "values" JSONB NOT NULL,
 "updatedBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "CustomFieldValue_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CustomFieldValue_organizationId_id_key" ON "CustomFieldValue"("organizationId","id");
CREATE UNIQUE INDEX "CustomFieldValue_organizationId_objectType_objectId_key" ON "CustomFieldValue"("organizationId","objectType","objectId");
ALTER TABLE "CustomFieldValue" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CustomFieldValue" FORCE ROW LEVEL SECURITY;
CREATE POLICY "CustomFieldValue_select" ON "CustomFieldValue" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "CustomFieldValue_insert" ON "CustomFieldValue" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "CustomFieldValue_update" ON "CustomFieldValue" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "CustomFieldValue_delete" ON "CustomFieldValue" FOR DELETE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));

CREATE TABLE "ConfigReleaseApplication" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "packageId" TEXT NOT NULL,
 "action" TEXT NOT NULL,
 "settingsVersionBefore" INTEGER NOT NULL,
 "settingsVersionAfter" INTEGER NOT NULL,
 "before" JSONB NOT NULL,
 "after" JSONB NOT NULL,
 "verification" JSONB NOT NULL,
 "reason" TEXT NOT NULL,
 "actorId" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "ConfigReleaseApplication_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ConfigReleaseApplication_organizationId_id_key" ON "ConfigReleaseApplication"("organizationId","id");
CREATE INDEX "ConfigReleaseApplication_organizationId_packageId_createdAt_idx" ON "ConfigReleaseApplication"("organizationId","packageId","createdAt");
-- Append-only: read and insert policies only, plus a trigger for roles that bypass row-level security.
ALTER TABLE "ConfigReleaseApplication" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ConfigReleaseApplication" FORCE ROW LEVEL SECURITY;
CREATE POLICY "ConfigReleaseApplication_select" ON "ConfigReleaseApplication" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "ConfigReleaseApplication_insert" ON "ConfigReleaseApplication" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE FUNCTION "config_release_application_append_only"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'ConfigReleaseApplication is append-only';
END;
$$;
CREATE TRIGGER "ConfigReleaseApplication_append_only" BEFORE UPDATE OR DELETE ON "ConfigReleaseApplication"
  FOR EACH ROW EXECUTE FUNCTION "config_release_application_append_only"();
