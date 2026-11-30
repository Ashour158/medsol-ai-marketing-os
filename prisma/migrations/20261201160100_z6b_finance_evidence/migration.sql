CREATE TABLE "PurchaseOrderAmendment" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "purchaseId" TEXT NOT NULL,
 "purchaseVersion" INTEGER NOT NULL,
 "planVersion" INTEGER NOT NULL,
 "beforeRef" TEXT NOT NULL,
 "afterRef" TEXT NOT NULL,
 "beforeMinor" INTEGER NOT NULL,
 "afterMinor" INTEGER NOT NULL,
 "reason" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'IN_REVIEW',
 "approvalId" TEXT,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "PurchaseOrderAmendment_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "PurchaseOrderAmendment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "PurchaseOrderAmendment_organizationId_purchaseId_fkey" FOREIGN KEY ("organizationId","purchaseId") REFERENCES "MarketingPurchase"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "PurchaseOrderAmendment_organizationId_id_key" ON "PurchaseOrderAmendment"("organizationId","id");
CREATE INDEX "PurchaseOrderAmendment_organizationId_purchaseId_createdAt_idx" ON "PurchaseOrderAmendment"("organizationId","purchaseId","createdAt");
ALTER TABLE "PurchaseOrderAmendment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PurchaseOrderAmendment" FORCE ROW LEVEL SECURITY;
CREATE POLICY "PurchaseOrderAmendment_tenant_isolation" ON "PurchaseOrderAmendment"
 USING ("organizationId" = current_setting('app.marketing_tenant_id', true))
 WITH CHECK ("organizationId" = current_setting('app.marketing_tenant_id', true));

CREATE TABLE "CampaignSettlementEvidence" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "closeoutId" TEXT NOT NULL,
 "closeoutVersion" INTEGER NOT NULL,
 "purchaseId" TEXT NOT NULL,
 "purchaseVersion" INTEGER NOT NULL,
 "amountMinor" INTEGER NOT NULL,
 "currency" TEXT NOT NULL,
 "reference" TEXT NOT NULL,
 "recordedOn" TIMESTAMP(3) NOT NULL,
 "paymentEvidence" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'IN_REVIEW',
 "approvalId" TEXT,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "CampaignSettlementEvidence_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "CampaignSettlementEvidence_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "CampaignSettlementEvidence_organizationId_closeoutId_fkey" FOREIGN KEY ("organizationId","closeoutId") REFERENCES "MarketingCampaignCloseout"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "CampaignSettlementEvidence_organizationId_purchaseId_fkey" FOREIGN KEY ("organizationId","purchaseId") REFERENCES "MarketingPurchase"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CampaignSettlementEvidence_organizationId_id_key" ON "CampaignSettlementEvidence"("organizationId","id");
CREATE UNIQUE INDEX "CampaignSettlementEvidence_organizationId_reference_key" ON "CampaignSettlementEvidence"("organizationId","reference");
CREATE INDEX "CampaignSettlementEvidence_organizationId_closeoutId_create_idx" ON "CampaignSettlementEvidence"("organizationId","closeoutId","createdAt");
ALTER TABLE "CampaignSettlementEvidence" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CampaignSettlementEvidence" FORCE ROW LEVEL SECURITY;
CREATE POLICY "CampaignSettlementEvidence_tenant_isolation" ON "CampaignSettlementEvidence"
 USING ("organizationId" = current_setting('app.marketing_tenant_id', true))
 WITH CHECK ("organizationId" = current_setting('app.marketing_tenant_id', true));

CREATE TABLE "SupplierInvoiceLink" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "claimId" TEXT NOT NULL,
 "invoiceId" TEXT NOT NULL,
 "invoiceVersion" INTEGER NOT NULL,
 "allocatedMinor" INTEGER NOT NULL,
 "createdBy" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "SupplierInvoiceLink_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "SupplierInvoiceLink_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "SupplierInvoiceLink_organizationId_claimId_fkey" FOREIGN KEY ("organizationId","claimId") REFERENCES "MarketingCoopClaim"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "SupplierInvoiceLink_organizationId_invoiceId_fkey" FOREIGN KEY ("organizationId","invoiceId") REFERENCES "PurchaseReconciliationEntry"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "SupplierInvoiceLink_organizationId_id_key" ON "SupplierInvoiceLink"("organizationId","id");
CREATE UNIQUE INDEX "SupplierInvoiceLink_organizationId_invoiceId_key" ON "SupplierInvoiceLink"("organizationId","invoiceId");
CREATE INDEX "SupplierInvoiceLink_organizationId_claimId_idx" ON "SupplierInvoiceLink"("organizationId","claimId");
ALTER TABLE "SupplierInvoiceLink" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "SupplierInvoiceLink" FORCE ROW LEVEL SECURITY;
CREATE POLICY "SupplierInvoiceLink_tenant_isolation" ON "SupplierInvoiceLink"
 USING ("organizationId" = current_setting('app.marketing_tenant_id', true))
 WITH CHECK ("organizationId" = current_setting('app.marketing_tenant_id', true));
