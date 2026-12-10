-- K1 launch: one versioned tenant workspace tab layout. Tenant FORCE RLS.
CREATE TABLE "WorkspaceLayout" (
 "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "layout" JSONB NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1, "updatedBy" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "WorkspaceLayout_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "WorkspaceLayout_bounds" CHECK ("version">0 AND jsonb_typeof("layout")='object')
);
CREATE UNIQUE INDEX "WorkspaceLayout_organizationId_key" ON "WorkspaceLayout"("organizationId");
CREATE UNIQUE INDEX "WorkspaceLayout_organizationId_id_key" ON "WorkspaceLayout"("organizationId","id");
ALTER TABLE "WorkspaceLayout" ADD CONSTRAINT "WorkspaceLayout_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "WorkspaceLayout" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "WorkspaceLayout" FORCE ROW LEVEL SECURITY;
CREATE POLICY "WorkspaceLayout_select" ON "WorkspaceLayout" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "WorkspaceLayout_insert" ON "WorkspaceLayout" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "WorkspaceLayout_update" ON "WorkspaceLayout" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
