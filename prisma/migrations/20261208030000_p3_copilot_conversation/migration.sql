-- v2.8 Part XIV WF96: marketing co-pilot conversations and messages (tenant + user scoped, drafts only)
CREATE TABLE "CopilotConversation" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "skill" TEXT,
    "campaignId" TEXT,
    "objectType" TEXT,
    "objectId" TEXT,
    "state" JSONB NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CopilotConversation_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CopilotConversation_bounds" CHECK (length("title") BETWEEN 1 AND 160 AND "version">0
     AND ("skill" IS NULL OR "skill" IN ('STRATEGY','BRIEF','STORYBOARD','COPY','REVIEW'))
     AND ("objectType" IS NULL OR "objectType" IN ('STRATEGY','BRIEF','STORYBOARD','COPY','CAMPAIGN','AD_LAUNCH')))
);
CREATE TABLE "CopilotMessage" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "skill" TEXT,
    "content" TEXT NOT NULL,
    "payload" JSONB,
    "source" TEXT NOT NULL,
    "modelRequestId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CopilotMessage_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CopilotMessage_bounds" CHECK ("role" IN ('USER','ASSISTANT','SYSTEM') AND length("content") BETWEEN 1 AND 8000
     AND "source" IN ('USER','AI_MODEL','SIMULATED_MODEL','GUIDED','RULES','SYSTEM'))
);
CREATE UNIQUE INDEX "CopilotConversation_organizationId_id_key" ON "CopilotConversation"("organizationId","id");
CREATE INDEX "CopilotConversation_organizationId_userId_updatedAt_idx" ON "CopilotConversation"("organizationId","userId","updatedAt");
CREATE UNIQUE INDEX "CopilotMessage_organizationId_id_key" ON "CopilotMessage"("organizationId","id");
CREATE INDEX "CopilotMessage_organizationId_conversationId_createdAt_idx" ON "CopilotMessage"("organizationId","conversationId","createdAt");
CREATE INDEX "CopilotMessage_organizationId_userId_createdAt_idx" ON "CopilotMessage"("organizationId","userId","createdAt");
ALTER TABLE "CopilotConversation" ADD CONSTRAINT "CopilotConversation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CopilotMessage" ADD CONSTRAINT "CopilotMessage_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CopilotMessage" ADD CONSTRAINT "CopilotMessage_organizationId_conversationId_fkey" FOREIGN KEY ("organizationId","conversationId") REFERENCES "CopilotConversation"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CopilotConversation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CopilotConversation" FORCE ROW LEVEL SECURITY;
CREATE POLICY "CopilotConversation_select" ON "CopilotConversation" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "CopilotConversation_insert" ON "CopilotConversation" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "CopilotConversation_update" ON "CopilotConversation" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
ALTER TABLE "CopilotMessage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CopilotMessage" FORCE ROW LEVEL SECURITY;
CREATE POLICY "CopilotMessage_select" ON "CopilotMessage" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "CopilotMessage_insert" ON "CopilotMessage" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
-- Transcript is append-only evidence.
CREATE FUNCTION medsol_copilot_message_immutable() RETURNS trigger LANGUAGE plpgsql AS $copilot_msg$
BEGIN
 RAISE EXCEPTION 'Co-pilot messages are append-only';
END;
$copilot_msg$;
CREATE TRIGGER "CopilotMessage_immutable" BEFORE UPDATE OR DELETE ON "CopilotMessage" FOR EACH ROW EXECUTE FUNCTION medsol_copilot_message_immutable();
