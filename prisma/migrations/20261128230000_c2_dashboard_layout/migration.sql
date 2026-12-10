CREATE TABLE "DashboardLayout" (
 "id" TEXT NOT NULL PRIMARY KEY,"organizationId" TEXT NOT NULL,"userId" TEXT NOT NULL,"dashboardId" TEXT NOT NULL,
 "widgets" JSONB NOT NULL,"shared" BOOLEAN NOT NULL DEFAULT false,"version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "DashboardLayout_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "DashboardLayout_organizationId_id_key" ON "DashboardLayout"("organizationId","id");
CREATE UNIQUE INDEX "DashboardLayout_organizationId_userId_dashboardId_key" ON "DashboardLayout"("organizationId","userId","dashboardId");
ALTER TABLE "DashboardLayout" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DashboardLayout" FORCE ROW LEVEL SECURITY;
CREATE POLICY "DashboardLayout_select" ON "DashboardLayout" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "DashboardLayout_insert" ON "DashboardLayout" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "DashboardLayout_update" ON "DashboardLayout" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
