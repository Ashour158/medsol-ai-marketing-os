CREATE TABLE "TenantWorkspaceUsage" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "day" TEXT NOT NULL,
 "tabId" TEXT NOT NULL,
 "opens" INTEGER NOT NULL DEFAULT 0,
 CONSTRAINT "TenantWorkspaceUsage_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "TenantWorkspaceUsage_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
 ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "TenantWorkspaceUsage_organizationId_id_key" ON "TenantWorkspaceUsage"("organizationId","id");
CREATE UNIQUE INDEX "TenantWorkspaceUsage_organizationId_day_tabId_key" ON "TenantWorkspaceUsage"("organizationId","day","tabId");
ALTER TABLE "TenantWorkspaceUsage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TenantWorkspaceUsage" FORCE ROW LEVEL SECURITY;
CREATE POLICY "TenantWorkspaceUsage_tenant_isolation" ON "TenantWorkspaceUsage"
 USING ("organizationId" = current_setting('app.marketing_tenant_id',true))
 WITH CHECK ("organizationId" = current_setting('app.marketing_tenant_id',true));
