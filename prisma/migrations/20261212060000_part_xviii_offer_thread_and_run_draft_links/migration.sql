-- Part XVIII: three link repairs found in the blueprint audit.
--
-- (1) AgentConversationMessage."threadId" was a bare string. A message could name a thread that does not exist, and
--     deleting a thread left its messages behind, while AgentConversationParticipant already carried the composite
--     thread reference. The message now carries the same reference, ON DELETE CASCADE, so a thread delete reaches its
--     messages.
-- (2) WorkflowExecution."workflowType" is a run-family string, so no run named the Workflow Studio draft that produced
--     it and acceptance evidence could not name the accepted draft version. draftId/draftVersion are added; the
--     nullable pair keeps every existing run valid (no draft produced it) and ON DELETE RESTRICT keeps a draft that a
--     run already cites.
-- (3) A price proposal existed only as Approval."scope" JSON. Offer gives the proposal a row of its own, with the
--     amount, the priced scope digest and the Approval that decides it.
--
-- The foreign key in (1) cannot be created over orphan rows. The pre-flight block below refuses the migration with the
-- orphan count and an example threadId instead of a bare constraint violation, and it deletes nothing.

-- Pre-flight: refuse rather than fail obscurely when AgentConversationMessage names threads that do not exist.
DO $$
DECLARE
  orphans bigint;
  example text;
BEGIN
  SELECT count(*), min(m."threadId") INTO orphans, example
    FROM "AgentConversationMessage" m
    LEFT JOIN "AgentConversation" t
      ON t."organizationId"=m."organizationId" AND t."id"=m."threadId"
   WHERE t."id" IS NULL;
  IF orphans > 0 THEN
    RAISE EXCEPTION 'AgentConversationMessage thread foreign key refused: % message row(s) name no AgentConversation in the same tenant (example threadId=%). Repair or delete those rows, then re-run this migration.', orphans, coalesce(example, '(none)');
  END IF;
END $$;

-- (1) AgentConversationMessage -> AgentConversation
CREATE INDEX "AgentConversationMessage_organizationId_threadId_createdAt_idx" ON "AgentConversationMessage"("organizationId", "threadId", "createdAt");

ALTER TABLE "AgentConversationMessage" ADD CONSTRAINT "AgentConversationMessage_organizationId_threadId_fkey" FOREIGN KEY ("organizationId", "threadId") REFERENCES "AgentConversation"("organizationId", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- (2) WorkflowExecution -> WorkflowStudioDraft
ALTER TABLE "WorkflowExecution" ADD COLUMN     "draftId" TEXT,
ADD COLUMN     "draftVersion" INTEGER;

ALTER TABLE "WorkflowExecution" ADD CONSTRAINT "WorkflowExecution_organizationId_draftId_fkey" FOREIGN KEY ("organizationId", "draftId") REFERENCES "WorkflowStudioDraft"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "WorkflowExecution_organizationId_draftId_idx" ON "WorkflowExecution"("organizationId", "draftId");

-- (3) Offer
CREATE TABLE "Offer" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "productId" TEXT,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "currency" TEXT NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "billingPeriod" TEXT NOT NULL DEFAULT 'ONE_TIME',
    "segment" TEXT,
    "terms" JSONB,
    "scopeDigest" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "approvalId" TEXT,
    "validFrom" TIMESTAMP(3),
    "validUntil" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Offer_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Offer_amountMinor_check" CHECK ("amountMinor" >= 0),
    CONSTRAINT "Offer_currency_check" CHECK ("currency" ~ '^[A-Z]{3}$'),
    CONSTRAINT "Offer_billingPeriod_check" CHECK ("billingPeriod" IN ('ONE_TIME','MONTHLY','QUARTERLY','ANNUAL')),
    CONSTRAINT "Offer_status_check" CHECK ("status" IN ('DRAFT','PROPOSED','APPROVED','DECLINED','EXPIRED','WITHDRAWN')),
    CONSTRAINT "Offer_validity_check" CHECK ("validFrom" IS NULL OR "validUntil" IS NULL OR "validUntil" > "validFrom")
);

CREATE INDEX "Offer_organizationId_status_idx" ON "Offer"("organizationId", "status");
CREATE INDEX "Offer_organizationId_productId_status_idx" ON "Offer"("organizationId", "productId", "status");
CREATE INDEX "Offer_organizationId_validUntil_idx" ON "Offer"("organizationId", "validUntil");
CREATE UNIQUE INDEX "Offer_organizationId_id_key" ON "Offer"("organizationId", "id");
CREATE UNIQUE INDEX "Offer_organizationId_code_key" ON "Offer"("organizationId", "code");

ALTER TABLE "Offer" ADD CONSTRAINT "Offer_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Offer" ADD CONSTRAINT "Offer_organizationId_productId_fkey" FOREIGN KEY ("organizationId", "productId") REFERENCES "MarketingProduct"("organizationId", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Offer" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Offer" FORCE ROW LEVEL SECURITY;
CREATE POLICY "Offer_select" ON "Offer" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "Offer_insert" ON "Offer" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "Offer_update" ON "Offer" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
