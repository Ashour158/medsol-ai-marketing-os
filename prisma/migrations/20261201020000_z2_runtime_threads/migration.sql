-- Close-out Z2: group agent conversations (WF79). Participants are members (may post) or viewers (read only).
CREATE TABLE "AgentConversationParticipant" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "threadId" TEXT NOT NULL,
 "userId" TEXT NOT NULL,
 "role" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'ACTIVE',
 "addedBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "AgentConversationParticipant_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "AgentConversationParticipant_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "AgentConversationParticipant_role_check" CHECK ("role" IN ('MEMBER','VIEWER')),
 CONSTRAINT "AgentConversationParticipant_status_check" CHECK ("status" IN ('ACTIVE','REMOVED'))
);
CREATE UNIQUE INDEX "AgentConversationParticipant_organizationId_id_key" ON "AgentConversationParticipant"("organizationId","id");
CREATE UNIQUE INDEX "AgentConversationParticipant_organizationId_threadId_userId_key" ON "AgentConversationParticipant"("organizationId","threadId","userId");
CREATE INDEX "AgentConversationParticipant_organizationId_userId_status_idx" ON "AgentConversationParticipant"("organizationId","userId","status");
ALTER TABLE "AgentConversationParticipant" ADD CONSTRAINT "AgentConversationParticipant_thread_fkey" FOREIGN KEY ("organizationId","threadId") REFERENCES "AgentConversation"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AgentConversationParticipant" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AgentConversationParticipant" FORCE ROW LEVEL SECURITY;
CREATE POLICY "AgentConversationParticipant_select" ON "AgentConversationParticipant" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "AgentConversationParticipant_insert" ON "AgentConversationParticipant" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "AgentConversationParticipant_update" ON "AgentConversationParticipant" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
