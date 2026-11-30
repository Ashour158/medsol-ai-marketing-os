-- Build-24 x4-admin-config: tenant-scoped domain records.
CREATE TABLE "MarketingSupportTicket" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "title" TEXT NOT NULL,
 "category" TEXT NOT NULL,
 "priority" TEXT NOT NULL,
 "description" TEXT NOT NULL,
 "diagnostics" JSONB NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'OPEN',
 "requestedBy" TEXT NOT NULL,
 "assignedTo" TEXT,
 "dueAt" TIMESTAMP(3) NOT NULL,
 "resolution" TEXT,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MarketingSupportTicket_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarketingSupportTicket_organizationId_id_key" ON "MarketingSupportTicket"("organizationId","id");
CREATE INDEX "MarketingSupportTicket_organizationId_updatedAt_idx" ON "MarketingSupportTicket"("organizationId","updatedAt");
ALTER TABLE "MarketingSupportTicket" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingSupportTicket" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketingSupportTicket_select" ON "MarketingSupportTicket" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingSupportTicket_insert" ON "MarketingSupportTicket" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingSupportTicket_update" ON "MarketingSupportTicket" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "MarketingFieldDefinition" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "objectType" TEXT NOT NULL,
 "key" TEXT NOT NULL,
 "label" TEXT NOT NULL,
 "fieldType" TEXT NOT NULL,
 "required" BOOLEAN NOT NULL,
 "options" JSONB NOT NULL,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MarketingFieldDefinition_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarketingFieldDefinition_organizationId_id_key" ON "MarketingFieldDefinition"("organizationId","id");
CREATE UNIQUE INDEX "MarketingFieldDefinition_organizationId_objectType_key_key" ON "MarketingFieldDefinition"("organizationId","objectType","key");
CREATE INDEX "MarketingFieldDefinition_organizationId_updatedAt_idx" ON "MarketingFieldDefinition"("organizationId","updatedAt");
ALTER TABLE "MarketingFieldDefinition" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingFieldDefinition" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketingFieldDefinition_select" ON "MarketingFieldDefinition" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingFieldDefinition_insert" ON "MarketingFieldDefinition" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingFieldDefinition_update" ON "MarketingFieldDefinition" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "MarketingConfigPackage" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "title" TEXT NOT NULL,
 "changes" JSONB NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'DRAFT',
 "approvalId" TEXT,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MarketingConfigPackage_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarketingConfigPackage_organizationId_id_key" ON "MarketingConfigPackage"("organizationId","id");
CREATE INDEX "MarketingConfigPackage_organizationId_updatedAt_idx" ON "MarketingConfigPackage"("organizationId","updatedAt");
ALTER TABLE "MarketingConfigPackage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingConfigPackage" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketingConfigPackage_select" ON "MarketingConfigPackage" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingConfigPackage_insert" ON "MarketingConfigPackage" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingConfigPackage_update" ON "MarketingConfigPackage" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
