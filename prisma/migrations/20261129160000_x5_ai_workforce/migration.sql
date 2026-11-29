-- Build-24 x5-ai-workforce: tenant-scoped domain records.
CREATE TABLE "TenantAgentProfile" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "agentId" TEXT NOT NULL,
 "displayName" TEXT NOT NULL,
 "instructions" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'DRAFT',
 "approvalId" TEXT,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "TenantAgentProfile_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "TenantAgentProfile_organizationId_id_key" ON "TenantAgentProfile"("organizationId","id");
CREATE INDEX "TenantAgentProfile_organizationId_updatedAt_idx" ON "TenantAgentProfile"("organizationId","updatedAt");
ALTER TABLE "TenantAgentProfile" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TenantAgentProfile" FORCE ROW LEVEL SECURITY;
CREATE POLICY "TenantAgentProfile_select" ON "TenantAgentProfile" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "TenantAgentProfile_insert" ON "TenantAgentProfile" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "TenantAgentProfile_update" ON "TenantAgentProfile" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "AgentTeachingExample" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "profileId" TEXT NOT NULL,
 "label" TEXT NOT NULL,
 "split" TEXT NOT NULL,
 "input" TEXT NOT NULL,
 "expected" TEXT NOT NULL,
 "rightsNote" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'IN_REVIEW',
 "approvalId" TEXT,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "AgentTeachingExample_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "AgentTeachingExample_organizationId_id_key" ON "AgentTeachingExample"("organizationId","id");
CREATE INDEX "AgentTeachingExample_organizationId_updatedAt_idx" ON "AgentTeachingExample"("organizationId","updatedAt");
ALTER TABLE "AgentTeachingExample" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AgentTeachingExample" FORCE ROW LEVEL SECURITY;
CREATE POLICY "AgentTeachingExample_select" ON "AgentTeachingExample" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "AgentTeachingExample_insert" ON "AgentTeachingExample" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "AgentTeachingExample_update" ON "AgentTeachingExample" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "AgentConversation" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "profileId" TEXT NOT NULL,
 "title" TEXT NOT NULL,
 "ownerId" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "AgentConversation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "AgentConversation_organizationId_id_key" ON "AgentConversation"("organizationId","id");
CREATE INDEX "AgentConversation_organizationId_updatedAt_idx" ON "AgentConversation"("organizationId","updatedAt");
ALTER TABLE "AgentConversation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AgentConversation" FORCE ROW LEVEL SECURITY;
CREATE POLICY "AgentConversation_select" ON "AgentConversation" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "AgentConversation_insert" ON "AgentConversation" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "AgentConversation_update" ON "AgentConversation" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "AgentConversationMessage" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "threadId" TEXT NOT NULL,
 "mode" TEXT NOT NULL,
 "message" TEXT NOT NULL,
 "response" JSONB NOT NULL,
 "taskId" TEXT,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "AgentConversationMessage_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "AgentConversationMessage_organizationId_id_key" ON "AgentConversationMessage"("organizationId","id");
CREATE INDEX "AgentConversationMessage_organizationId_updatedAt_idx" ON "AgentConversationMessage"("organizationId","updatedAt");
ALTER TABLE "AgentConversationMessage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AgentConversationMessage" FORCE ROW LEVEL SECURITY;
CREATE POLICY "AgentConversationMessage_select" ON "AgentConversationMessage" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "AgentConversationMessage_insert" ON "AgentConversationMessage" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "AgentConversationMessage_update" ON "AgentConversationMessage" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
