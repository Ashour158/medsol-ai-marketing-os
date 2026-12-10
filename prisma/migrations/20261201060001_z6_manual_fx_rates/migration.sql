-- Close-out Z6. Finance rates are tenant-scoped, dated proposals and accepted revisions.
CREATE TABLE "PlanExchangeRate" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "organizationId" TEXT NOT NULL,
  "fromCurrency" TEXT NOT NULL,
  "toCurrency" TEXT NOT NULL,
  "effectiveOn" DATE NOT NULL,
  "rateNumerator" BIGINT NOT NULL,
  "sourceReference" TEXT NOT NULL,
  "approvalId" TEXT,
  "status" TEXT NOT NULL,
  "createdBy" TEXT NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PlanExchangeRate_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "PlanExchangeRate_currencies" CHECK ("fromCurrency" ~ '^[A-Z]{3}$' AND "toCurrency" ~ '^[A-Z]{3}$' AND "fromCurrency" <> "toCurrency"),
  CONSTRAINT "PlanExchangeRate_numerator" CHECK ("rateNumerator" BETWEEN 1 AND 100000000000000),
  CONSTRAINT "PlanExchangeRate_status" CHECK ("status" IN ('IN_REVIEW', 'APPROVED', 'REJECTED', 'SUPERSEDED'))
);
CREATE UNIQUE INDEX "PlanExchangeRate_organizationId_id_key" ON "PlanExchangeRate"("organizationId","id");
CREATE INDEX "PlanExchangeRate_lookup_idx"
  ON "PlanExchangeRate"("organizationId","toCurrency","status","fromCurrency","effectiveOn" DESC);
CREATE UNIQUE INDEX "PlanExchangeRate_one_revision_per_status"
  ON "PlanExchangeRate"("organizationId","fromCurrency","toCurrency","effectiveOn","status")
  WHERE "status" IN ('IN_REVIEW','APPROVED');
ALTER TABLE "PlanExchangeRate" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PlanExchangeRate" FORCE ROW LEVEL SECURITY;
CREATE POLICY "PlanExchangeRate_tenant" ON "PlanExchangeRate"
  USING ("organizationId" = current_setting('app.marketing_tenant_id', true))
  WITH CHECK ("organizationId" = current_setting('app.marketing_tenant_id', true));
