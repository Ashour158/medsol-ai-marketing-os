-- v2.7 Part XIII WF93 (G2): unified social inbox. Tenant-scoped, FORCE RLS, retention via retainUntil (default 90 days).
-- CreateTable
CREATE TABLE "SocialInboxThread" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "providerThreadId" TEXT NOT NULL,
    "authorHandle" TEXT NOT NULL,
    "lastMessageAt" TIMESTAMP(3) NOT NULL,
    "buyerTag" TEXT NOT NULL DEFAULT 'GENERAL',
    "buyerTagSource" TEXT NOT NULL DEFAULT 'CLASSIFIER',
    "buyerSignals" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "leadCandidate" BOOLEAN NOT NULL DEFAULT false,
    "simulated" BOOLEAN NOT NULL DEFAULT false,
    "retainUntil" TIMESTAMP(3) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SocialInboxThread_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SocialInboxMessage" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "threadId" TEXT NOT NULL,
    "providerMessageId" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "authorHandle" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL,
    "sendMode" TEXT,
    "sendOutcome" TEXT,
    "templateId" TEXT,
    "createdBy" TEXT,
    "retainUntil" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SocialInboxMessage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SocialReplyTemplate" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "intent" TEXT NOT NULL,
    "autoSend" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "approvalId" TEXT,
    "createdBy" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SocialReplyTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SocialInboxThread_organizationId_lastMessageAt_idx" ON "SocialInboxThread"("organizationId", "lastMessageAt");

-- CreateIndex
CREATE INDEX "SocialInboxThread_organizationId_retainUntil_idx" ON "SocialInboxThread"("organizationId", "retainUntil");

-- CreateIndex
CREATE UNIQUE INDEX "SocialInboxThread_organizationId_id_key" ON "SocialInboxThread"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "SocialInboxThread_organizationId_channel_providerThreadId_key" ON "SocialInboxThread"("organizationId", "channel", "providerThreadId");

-- CreateIndex
CREATE INDEX "SocialInboxMessage_organizationId_threadId_sentAt_idx" ON "SocialInboxMessage"("organizationId", "threadId", "sentAt");

-- CreateIndex
CREATE UNIQUE INDEX "SocialInboxMessage_organizationId_id_key" ON "SocialInboxMessage"("organizationId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "SocialInboxMessage_organizationId_threadId_providerMessageI_key" ON "SocialInboxMessage"("organizationId", "threadId", "providerMessageId");

-- CreateIndex
CREATE INDEX "SocialReplyTemplate_organizationId_status_idx" ON "SocialReplyTemplate"("organizationId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "SocialReplyTemplate_organizationId_id_key" ON "SocialReplyTemplate"("organizationId", "id");

-- AddForeignKey
ALTER TABLE "SocialInboxThread" ADD CONSTRAINT "SocialInboxThread_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SocialInboxMessage" ADD CONSTRAINT "SocialInboxMessage_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SocialInboxMessage" ADD CONSTRAINT "SocialInboxMessage_organizationId_threadId_fkey" FOREIGN KEY ("organizationId", "threadId") REFERENCES "SocialInboxThread"("organizationId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SocialReplyTemplate" ADD CONSTRAINT "SocialReplyTemplate_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


ALTER TABLE "SocialInboxThread" ADD CONSTRAINT "SocialInboxThread_bounds" CHECK ("channel" IN ('INSTAGRAM','FACEBOOK','TIKTOK') AND "kind" IN ('COMMENT','DM') AND "buyerTag" IN ('BUYER_INTENT','GENERAL') AND "buyerTagSource" IN ('CLASSIFIER','HUMAN'));
ALTER TABLE "SocialInboxMessage" ADD CONSTRAINT "SocialInboxMessage_bounds" CHECK ("direction" IN ('INBOUND','OUTBOUND') AND length("text") BETWEEN 1 AND 4000);
ALTER TABLE "SocialReplyTemplate" ADD CONSTRAINT "SocialReplyTemplate_bounds" CHECK ("intent" IN ('BUYER_INTENT','GENERAL') AND "status" IN ('DRAFT','IN_REVIEW','APPROVED','RETIRED') AND length("body") BETWEEN 1 AND 1000);
ALTER TABLE "SocialInboxThread" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SocialInboxThread" FORCE ROW LEVEL SECURITY;
CREATE POLICY "SocialInboxThread_select" ON "SocialInboxThread" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "SocialInboxThread_insert" ON "SocialInboxThread" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "SocialInboxThread_update" ON "SocialInboxThread" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "SocialInboxThread_delete" ON "SocialInboxThread" FOR DELETE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
ALTER TABLE "SocialInboxMessage" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SocialInboxMessage" FORCE ROW LEVEL SECURITY;
CREATE POLICY "SocialInboxMessage_select" ON "SocialInboxMessage" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "SocialInboxMessage_insert" ON "SocialInboxMessage" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "SocialInboxMessage_update" ON "SocialInboxMessage" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "SocialInboxMessage_delete" ON "SocialInboxMessage" FOR DELETE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
ALTER TABLE "SocialReplyTemplate" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SocialReplyTemplate" FORCE ROW LEVEL SECURITY;
CREATE POLICY "SocialReplyTemplate_select" ON "SocialReplyTemplate" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "SocialReplyTemplate_insert" ON "SocialReplyTemplate" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "SocialReplyTemplate_update" ON "SocialReplyTemplate" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "SocialReplyTemplate_delete" ON "SocialReplyTemplate" FOR DELETE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
