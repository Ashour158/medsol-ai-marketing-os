ALTER TABLE "TenantEntitlement" ADD COLUMN "campaignLimit" INTEGER;
CREATE TABLE "TenantManualInvoice" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "reference" TEXT NOT NULL,
 "plan" TEXT NOT NULL,
 "amountMinor" INTEGER NOT NULL,
 "currency" TEXT NOT NULL,
 "issuedOn" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "TenantManualInvoice_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "TenantManualInvoice_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "TenantManualInvoice_organizationId_id_key" ON "TenantManualInvoice"("organizationId","id");
CREATE UNIQUE INDEX "TenantManualInvoice_organizationId_reference_key" ON "TenantManualInvoice"("organizationId","reference");
ALTER TABLE "TenantManualInvoice" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TenantManualInvoice" FORCE ROW LEVEL SECURITY;
CREATE POLICY "TenantManualInvoice_tenant_isolation" ON "TenantManualInvoice"
 USING ("organizationId"=current_setting('app.marketing_tenant_id',true))
 WITH CHECK ("organizationId"=current_setting('app.marketing_tenant_id',true));
