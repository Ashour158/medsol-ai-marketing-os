-- Close-out Y2: tenant-owned administration records.
CREATE TABLE "ManagementKitInstallation" ("id" TEXT NOT NULL PRIMARY KEY, "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE, "kitId" TEXT NOT NULL, "kitVersion" INTEGER NOT NULL, "state" TEXT NOT NULL, "manifest" JSONB NOT NULL, "proposal" JSONB, "approvalId" TEXT, "requestedBy" TEXT NOT NULL, "version" INTEGER NOT NULL DEFAULT 1, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL);
CREATE UNIQUE INDEX "ManagementKitInstallation_organizationId_id_key" ON "ManagementKitInstallation"("organizationId","id");
CREATE UNIQUE INDEX "ManagementKitInstallation_organizationId_kitId_key" ON "ManagementKitInstallation"("organizationId","kitId");
ALTER TABLE "ManagementKitInstallation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ManagementKitInstallation" FORCE ROW LEVEL SECURITY;
CREATE POLICY "ManagementKitInstallation_tenant" ON "ManagementKitInstallation" USING ("organizationId" = current_setting('app.marketing_tenant_id', true)) WITH CHECK ("organizationId" = current_setting('app.marketing_tenant_id', true));
CREATE TABLE "MasterDataImport" ("id" TEXT NOT NULL PRIMARY KEY, "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE, "kind" TEXT NOT NULL, "rows" JSONB NOT NULL, "status" TEXT NOT NULL, "approvalId" TEXT, "createdBy" TEXT NOT NULL, "version" INTEGER NOT NULL DEFAULT 1, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL);
CREATE UNIQUE INDEX "MasterDataImport_organizationId_id_key" ON "MasterDataImport"("organizationId","id");

ALTER TABLE "MasterDataImport" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MasterDataImport" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MasterDataImport_tenant" ON "MasterDataImport" USING ("organizationId" = current_setting('app.marketing_tenant_id', true)) WITH CHECK ("organizationId" = current_setting('app.marketing_tenant_id', true));
CREATE TABLE "TenantEntitlement" ("id" TEXT NOT NULL PRIMARY KEY, "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE, "plan" TEXT NOT NULL, "seatLimit" INTEGER NOT NULL, "features" JSONB NOT NULL, "version" INTEGER NOT NULL DEFAULT 1, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL);
CREATE UNIQUE INDEX "TenantEntitlement_organizationId_id_key" ON "TenantEntitlement"("organizationId","id");
CREATE UNIQUE INDEX "TenantEntitlement_organizationId_key" ON "TenantEntitlement"("organizationId");
ALTER TABLE "TenantEntitlement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TenantEntitlement" FORCE ROW LEVEL SECURITY;
CREATE POLICY "TenantEntitlement_tenant" ON "TenantEntitlement" USING ("organizationId" = current_setting('app.marketing_tenant_id', true)) WITH CHECK ("organizationId" = current_setting('app.marketing_tenant_id', true));
CREATE TABLE "TenantDeletionRequest" ("id" TEXT NOT NULL PRIMARY KEY, "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE, "status" TEXT NOT NULL, "reason" TEXT NOT NULL, "requestedBy" TEXT NOT NULL, "approvalId" TEXT, "notBefore" TIMESTAMP(3) NOT NULL, "version" INTEGER NOT NULL DEFAULT 1, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL);
CREATE UNIQUE INDEX "TenantDeletionRequest_organizationId_id_key" ON "TenantDeletionRequest"("organizationId","id");

ALTER TABLE "TenantDeletionRequest" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TenantDeletionRequest" FORCE ROW LEVEL SECURITY;
CREATE POLICY "TenantDeletionRequest_tenant" ON "TenantDeletionRequest" USING ("organizationId" = current_setting('app.marketing_tenant_id', true)) WITH CHECK ("organizationId" = current_setting('app.marketing_tenant_id', true));
CREATE TABLE "SlaCalendarRevision" ("id" TEXT NOT NULL PRIMARY KEY, "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE, "calendar" JSONB NOT NULL, "version" INTEGER NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL);
CREATE UNIQUE INDEX "SlaCalendarRevision_organizationId_id_key" ON "SlaCalendarRevision"("organizationId","id");
CREATE UNIQUE INDEX "SlaCalendarRevision_organizationId_version_key" ON "SlaCalendarRevision"("organizationId","version");
ALTER TABLE "SlaCalendarRevision" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SlaCalendarRevision" FORCE ROW LEVEL SECURITY;
CREATE POLICY "SlaCalendarRevision_tenant" ON "SlaCalendarRevision" USING ("organizationId" = current_setting('app.marketing_tenant_id', true)) WITH CHECK ("organizationId" = current_setting('app.marketing_tenant_id', true));
CREATE TABLE "KnowledgeVaultFile" ("id" TEXT NOT NULL PRIMARY KEY, "organizationId" TEXT NOT NULL REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE, "name" TEXT NOT NULL, "mime" TEXT NOT NULL, "size" INTEGER NOT NULL, "digest" TEXT NOT NULL, "storageKey" TEXT NOT NULL, "createdBy" TEXT NOT NULL, "knowledgeDocumentId" TEXT, "status" TEXT NOT NULL, "version" INTEGER NOT NULL DEFAULT 1, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL);
CREATE UNIQUE INDEX "KnowledgeVaultFile_organizationId_id_key" ON "KnowledgeVaultFile"("organizationId","id");

ALTER TABLE "KnowledgeVaultFile" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "KnowledgeVaultFile" FORCE ROW LEVEL SECURITY;
CREATE POLICY "KnowledgeVaultFile_tenant" ON "KnowledgeVaultFile" USING ("organizationId" = current_setting('app.marketing_tenant_id', true)) WITH CHECK ("organizationId" = current_setting('app.marketing_tenant_id', true));
ALTER TABLE "MarketingSupportTicket" ADD COLUMN "slaPolicy" JSONB, ADD COLUMN "slaEvents" JSONB, ADD COLUMN "slaStartAt" TIMESTAMP(3), ADD COLUMN "originalDueAt" TIMESTAMP(3), ADD COLUMN "pausedAt" TIMESTAMP(3);
