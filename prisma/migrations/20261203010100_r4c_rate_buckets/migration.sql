CREATE TABLE "RequestRateBucket" (
 "organizationId" TEXT NOT NULL,
 "id" TEXT NOT NULL,
 "credits" DOUBLE PRECISION NOT NULL,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "RequestRateBucket_pkey" PRIMARY KEY ("organizationId","id")
);
CREATE INDEX "RequestRateBucket_organizationId_updatedAt_idx" ON "RequestRateBucket"("organizationId","updatedAt");
ALTER TABLE "RequestRateBucket" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RequestRateBucket" FORCE ROW LEVEL SECURITY;
CREATE POLICY "RequestRateBucket_tenant_isolation" ON "RequestRateBucket"
 USING ("organizationId"=current_setting('app.marketing_tenant_id',true))
 WITH CHECK ("organizationId"=current_setting('app.marketing_tenant_id',true));
