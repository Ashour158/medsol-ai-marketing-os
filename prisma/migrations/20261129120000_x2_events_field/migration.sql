-- Build-24 X2: tenant event, offline evidence and professional engagement records.
CREATE TABLE "MarketingEvent" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "title" TEXT NOT NULL,
 "eventType" TEXT NOT NULL,
 "purpose" TEXT NOT NULL,
 "audience" TEXT NOT NULL,
 "venue" TEXT NOT NULL,
 "virtual" BOOLEAN NOT NULL,
 "startsAt" TIMESTAMP(3) NOT NULL,
 "endsAt" TIMESTAMP(3) NOT NULL,
 "timeZone" TEXT NOT NULL,
 "capacity" INTEGER NOT NULL,
 "goals" JSONB NOT NULL,
 "budget" JSONB NOT NULL,
 "checklist" JSONB NOT NULL,
 "runOfShow" JSONB NOT NULL,
 "currency" TEXT NOT NULL,
 "outcome" JSONB,
 "status" TEXT NOT NULL DEFAULT 'IDEA',
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MarketingEvent_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarketingEvent_organizationId_id_key" ON "MarketingEvent"("organizationId","id");
CREATE INDEX "MarketingEvent_organizationId_updatedAt_idx" ON "MarketingEvent"("organizationId","updatedAt");
ALTER TABLE "MarketingEvent" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingEvent" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketingEvent_select" ON "MarketingEvent" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingEvent_insert" ON "MarketingEvent" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingEvent_update" ON "MarketingEvent" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "MarketingEventVendor" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "eventId" TEXT NOT NULL,
 "category" TEXT NOT NULL,
 "supplier" TEXT NOT NULL,
 "quoteMinor" INTEGER NOT NULL,
 "criteria" JSONB NOT NULL,
 "selectionReason" TEXT,
 "status" TEXT NOT NULL DEFAULT 'CANDIDATE',
 "approvalId" TEXT,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MarketingEventVendor_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarketingEventVendor_organizationId_id_key" ON "MarketingEventVendor"("organizationId","id");
CREATE INDEX "MarketingEventVendor_organizationId_updatedAt_idx" ON "MarketingEventVendor"("organizationId","updatedAt");
ALTER TABLE "MarketingEventVendor" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingEventVendor" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketingEventVendor_select" ON "MarketingEventVendor" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingEventVendor_insert" ON "MarketingEventVendor" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingEventVendor_update" ON "MarketingEventVendor" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "MarketingEventRegistration" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "eventId" TEXT NOT NULL,
 "name" TEXT NOT NULL,
 "email" TEXT NOT NULL,
 "company" TEXT NOT NULL,
 "consent" BOOLEAN NOT NULL,
 "consentAt" TIMESTAMP(3),
 "status" TEXT NOT NULL,
 "checkedInAt" TIMESTAMP(3),
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MarketingEventRegistration_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarketingEventRegistration_organizationId_id_key" ON "MarketingEventRegistration"("organizationId","id");
CREATE UNIQUE INDEX "MarketingEventRegistration_organizationId_eventId_email_key" ON "MarketingEventRegistration"("organizationId","eventId","email");
CREATE INDEX "MarketingEventRegistration_organizationId_updatedAt_idx" ON "MarketingEventRegistration"("organizationId","updatedAt");
ALTER TABLE "MarketingEventRegistration" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingEventRegistration" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketingEventRegistration_select" ON "MarketingEventRegistration" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingEventRegistration_insert" ON "MarketingEventRegistration" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingEventRegistration_update" ON "MarketingEventRegistration" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "MarketingOfflinePlacement" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "channel" TEXT NOT NULL,
 "market" TEXT NOT NULL,
 "startsAt" TIMESTAMP(3) NOT NULL,
 "endsAt" TIMESTAMP(3) NOT NULL,
 "costMinor" INTEGER NOT NULL,
 "currency" TEXT NOT NULL,
 "planLineId" TEXT,
 "proofRef" TEXT,
 "results" JSONB,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MarketingOfflinePlacement_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarketingOfflinePlacement_organizationId_id_key" ON "MarketingOfflinePlacement"("organizationId","id");
CREATE INDEX "MarketingOfflinePlacement_organizationId_updatedAt_idx" ON "MarketingOfflinePlacement"("organizationId","updatedAt");
ALTER TABLE "MarketingOfflinePlacement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingOfflinePlacement" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketingOfflinePlacement_select" ON "MarketingOfflinePlacement" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingOfflinePlacement_insert" ON "MarketingOfflinePlacement" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingOfflinePlacement_update" ON "MarketingOfflinePlacement" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "MarketingMaterialStock" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "name" TEXT NOT NULL,
 "materialKind" TEXT NOT NULL,
 "regulatedMaterialId" TEXT NOT NULL,
 "approvalCode" TEXT NOT NULL,
 "expiresAt" TIMESTAMP(3) NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'ACTIVE',
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MarketingMaterialStock_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarketingMaterialStock_organizationId_id_key" ON "MarketingMaterialStock"("organizationId","id");
CREATE INDEX "MarketingMaterialStock_organizationId_updatedAt_idx" ON "MarketingMaterialStock"("organizationId","updatedAt");
ALTER TABLE "MarketingMaterialStock" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingMaterialStock" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketingMaterialStock_select" ON "MarketingMaterialStock" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingMaterialStock_insert" ON "MarketingMaterialStock" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingMaterialStock_update" ON "MarketingMaterialStock" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "MarketingMaterialMovement" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "stockId" TEXT NOT NULL,
 "kind" TEXT NOT NULL,
 "holder" TEXT NOT NULL,
 "quantity" INTEGER NOT NULL,
 "sequence" INTEGER NOT NULL,
 "receiptRef" TEXT NOT NULL,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MarketingMaterialMovement_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarketingMaterialMovement_organizationId_id_key" ON "MarketingMaterialMovement"("organizationId","id");
CREATE UNIQUE INDEX "MarketingMaterialMovement_organizationId_stockId_receiptRef_key" ON "MarketingMaterialMovement"("organizationId","stockId","receiptRef");
CREATE INDEX "MarketingMaterialMovement_organizationId_updatedAt_idx" ON "MarketingMaterialMovement"("organizationId","updatedAt");
CREATE UNIQUE INDEX "MarketingMaterialMovement_organizationId_stockId_sequence_key" ON "MarketingMaterialMovement"("organizationId","stockId","sequence");
ALTER TABLE "MarketingMaterialMovement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingMaterialMovement" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketingMaterialMovement_select" ON "MarketingMaterialMovement" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingMaterialMovement_insert" ON "MarketingMaterialMovement" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingMaterialMovement_update" ON "MarketingMaterialMovement" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "MarketingMaterialRecall" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "stockId" TEXT NOT NULL,
 "holder" TEXT NOT NULL,
 "quantity" INTEGER NOT NULL,
 "reason" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'PENDING',
 "acknowledgedBy" TEXT,
 "acknowledgedAt" TIMESTAMP(3),
 "evidence" TEXT,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MarketingMaterialRecall_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarketingMaterialRecall_organizationId_id_key" ON "MarketingMaterialRecall"("organizationId","id");
CREATE UNIQUE INDEX "MarketingMaterialRecall_organizationId_stockId_holder_key" ON "MarketingMaterialRecall"("organizationId","stockId","holder");
CREATE INDEX "MarketingMaterialRecall_organizationId_updatedAt_idx" ON "MarketingMaterialRecall"("organizationId","updatedAt");
ALTER TABLE "MarketingMaterialRecall" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingMaterialRecall" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketingMaterialRecall_select" ON "MarketingMaterialRecall" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingMaterialRecall_insert" ON "MarketingMaterialRecall" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingMaterialRecall_update" ON "MarketingMaterialRecall" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "MarketingTradeActivity" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "retailer" TEXT NOT NULL,
 "activity" TEXT NOT NULL,
 "market" TEXT NOT NULL,
 "displayRef" TEXT NOT NULL,
 "photoAuditRef" TEXT NOT NULL,
 "outcome" TEXT NOT NULL,
 "observedAt" TIMESTAMP(3) NOT NULL,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MarketingTradeActivity_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarketingTradeActivity_organizationId_id_key" ON "MarketingTradeActivity"("organizationId","id");
CREATE INDEX "MarketingTradeActivity_organizationId_updatedAt_idx" ON "MarketingTradeActivity"("organizationId","updatedAt");
ALTER TABLE "MarketingTradeActivity" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingTradeActivity" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketingTradeActivity_select" ON "MarketingTradeActivity" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingTradeActivity_insert" ON "MarketingTradeActivity" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingTradeActivity_update" ON "MarketingTradeActivity" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "ProfessionalEngagement" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "engagementType" TEXT NOT NULL,
 "professional" JSONB NOT NULL,
 "purpose" TEXT NOT NULL,
 "deliverables" TEXT NOT NULL,
 "fmvRef" TEXT NOT NULL,
 "compensationMinor" INTEGER NOT NULL,
 "currency" TEXT NOT NULL,
 "plannedDate" TIMESTAMP(3) NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'DRAFT',
 "approvalId" TEXT,
 "deliveryEvidence" TEXT,
 "deliveredAt" TIMESTAMP(3),
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "ProfessionalEngagement_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ProfessionalEngagement_organizationId_id_key" ON "ProfessionalEngagement"("organizationId","id");
CREATE INDEX "ProfessionalEngagement_organizationId_updatedAt_idx" ON "ProfessionalEngagement"("organizationId","updatedAt");
ALTER TABLE "ProfessionalEngagement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ProfessionalEngagement" FORCE ROW LEVEL SECURITY;
CREATE POLICY "ProfessionalEngagement_select" ON "ProfessionalEngagement" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "ProfessionalEngagement_insert" ON "ProfessionalEngagement" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "ProfessionalEngagement_update" ON "ProfessionalEngagement" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "MarketingCreatorAgreement" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "handle" TEXT NOT NULL,
 "platform" TEXT NOT NULL,
 "audience" TEXT NOT NULL,
 "safetyNotes" TEXT NOT NULL,
 "deliverables" TEXT NOT NULL,
 "disclosure" TEXT NOT NULL,
 "rights" JSONB NOT NULL,
 "expiresAt" TIMESTAMP(3) NOT NULL,
 "contentRef" TEXT,
 "status" TEXT NOT NULL DEFAULT 'DRAFT',
 "approvalId" TEXT,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MarketingCreatorAgreement_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarketingCreatorAgreement_organizationId_id_key" ON "MarketingCreatorAgreement"("organizationId","id");
CREATE INDEX "MarketingCreatorAgreement_organizationId_updatedAt_idx" ON "MarketingCreatorAgreement"("organizationId","updatedAt");
ALTER TABLE "MarketingCreatorAgreement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingCreatorAgreement" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketingCreatorAgreement_select" ON "MarketingCreatorAgreement" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingCreatorAgreement_insert" ON "MarketingCreatorAgreement" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingCreatorAgreement_update" ON "MarketingCreatorAgreement" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "MarketingCoopClaim" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "productId" TEXT NOT NULL,
 "partner" TEXT NOT NULL,
 "jointPlan" TEXT NOT NULL,
 "eligibilityRef" TEXT NOT NULL,
 "fundMinor" INTEGER NOT NULL,
 "claimMinor" INTEGER NOT NULL,
 "currency" TEXT NOT NULL,
 "deliveryEvidence" TEXT NOT NULL,
 "expenseRef" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'DRAFT',
 "approvalId" TEXT,
 "settlementRef" TEXT,
 "disputeReason" TEXT,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MarketingCoopClaim_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarketingCoopClaim_organizationId_id_key" ON "MarketingCoopClaim"("organizationId","id");
CREATE UNIQUE INDEX "MarketingCoopClaim_organizationId_expenseRef_key" ON "MarketingCoopClaim"("organizationId","expenseRef");
CREATE INDEX "MarketingCoopClaim_organizationId_updatedAt_idx" ON "MarketingCoopClaim"("organizationId","updatedAt");
ALTER TABLE "MarketingCoopClaim" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingCoopClaim" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketingCoopClaim_select" ON "MarketingCoopClaim" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingCoopClaim_insert" ON "MarketingCoopClaim" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingCoopClaim_update" ON "MarketingCoopClaim" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE TABLE "MarketingInternalCommunication" (
 "id" TEXT NOT NULL PRIMARY KEY,
 "organizationId" TEXT NOT NULL,
 "title" TEXT NOT NULL,
 "brief" TEXT NOT NULL,
 "audienceClass" TEXT NOT NULL,
 "draftRef" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'DRAFT',
 "approvalId" TEXT,
 "feedback" TEXT,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MarketingInternalCommunication_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarketingInternalCommunication_organizationId_id_key" ON "MarketingInternalCommunication"("organizationId","id");
CREATE INDEX "MarketingInternalCommunication_organizationId_updatedAt_idx" ON "MarketingInternalCommunication"("organizationId","updatedAt");
ALTER TABLE "MarketingInternalCommunication" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketingInternalCommunication" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketingInternalCommunication_select" ON "MarketingInternalCommunication" FOR SELECT USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingInternalCommunication_insert" ON "MarketingInternalCommunication" FOR INSERT WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "MarketingInternalCommunication_update" ON "MarketingInternalCommunication" FOR UPDATE USING ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')) WITH CHECK ("organizationId"=nullif(current_setting('app.marketing_tenant_id',true),''));
