CREATE TABLE "ProductPortfolioRevision" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "productId" TEXT NOT NULL,
 "stage" TEXT NOT NULL,
 "investmentTier" TEXT NOT NULL,
 "markets" JSONB NOT NULL,
 "rationale" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'IN_REVIEW',
 "approvalId" TEXT,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "ProductPortfolioRevision_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "ProductPortfolioRevision_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "ProductPortfolioRevision_organizationId_productId_fkey" FOREIGN KEY ("organizationId","productId") REFERENCES "MarketingProduct"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ProductPortfolioRevision_organizationId_id_key" ON "ProductPortfolioRevision"("organizationId","id");
CREATE INDEX "ProductPortfolioRevision_organizationId_productId_status_idx" ON "ProductPortfolioRevision"("organizationId","productId","status");
ALTER TABLE "ProductPortfolioRevision" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ProductPortfolioRevision" FORCE ROW LEVEL SECURITY;
CREATE POLICY "ProductPortfolioRevision_tenant_isolation" ON "ProductPortfolioRevision"
 USING ("organizationId" = current_setting('app.marketing_tenant_id', true))
 WITH CHECK ("organizationId" = current_setting('app.marketing_tenant_id', true));

CREATE TABLE "MarketProductEntitlement" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "productId" TEXT NOT NULL,
 "market" TEXT NOT NULL,
 "availability" TEXT NOT NULL,
 "currency" TEXT NOT NULL,
 "stockUnits" INTEGER NOT NULL,
 "priceMinor" INTEGER NOT NULL,
 "stockSource" TEXT NOT NULL,
 "priceSource" TEXT NOT NULL,
 "commercialEvidence" TEXT NOT NULL,
 "observedAt" TIMESTAMP(3) NOT NULL,
 "validUntil" TIMESTAMP(3) NOT NULL,
 "locale" TEXT NOT NULL,
 "status" TEXT NOT NULL DEFAULT 'IN_REVIEW',
 "approvalId" TEXT,
 "createdBy" TEXT NOT NULL,
 "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "MarketProductEntitlement_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "MarketProductEntitlement_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
 CONSTRAINT "MarketProductEntitlement_organizationId_productId_fkey" FOREIGN KEY ("organizationId","productId") REFERENCES "MarketingProduct"("organizationId","id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "MarketProductEntitlement_organizationId_id_key" ON "MarketProductEntitlement"("organizationId","id");
CREATE INDEX "MarketProductEntitlement_organizationId_productId_market_st_idx" ON "MarketProductEntitlement"("organizationId","productId","market","status");
ALTER TABLE "MarketProductEntitlement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MarketProductEntitlement" FORCE ROW LEVEL SECURITY;
CREATE POLICY "MarketProductEntitlement_tenant_isolation" ON "MarketProductEntitlement"
 USING ("organizationId" = current_setting('app.marketing_tenant_id', true))
 WITH CHECK ("organizationId" = current_setting('app.marketing_tenant_id', true));

ALTER TABLE "LaunchTerritoryEvidence" ADD COLUMN "sourcePin" JSONB;
