CREATE TABLE "SettingsDocument" (
 "id" TEXT NOT NULL PRIMARY KEY,"organizationId" TEXT NOT NULL,"scope" TEXT NOT NULL,"scopeRef" TEXT NOT NULL,
 "values" JSONB NOT NULL,"version" INTEGER NOT NULL DEFAULT 1,"updatedBy" TEXT NOT NULL,"updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "SettingsDocument_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "SettingsDocument_scope_check" CHECK (("scope"='ORGANIZATION' AND "scopeRef"='') OR ("scope" IN ('BRAND','USER') AND length("scopeRef")>0))
);
CREATE UNIQUE INDEX "SettingsDocument_organizationId_id_key" ON "SettingsDocument"("organizationId","id");
CREATE UNIQUE INDEX "SettingsDocument_organizationId_scope_scopeRef_key" ON "SettingsDocument"("organizationId","scope","scopeRef");
ALTER TABLE "SettingsDocument" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SettingsDocument" FORCE ROW LEVEL SECURITY;
CREATE POLICY "SettingsDocument_select" ON "SettingsDocument" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "SettingsDocument_insert" ON "SettingsDocument" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "SettingsDocument_update" ON "SettingsDocument" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'') ) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
