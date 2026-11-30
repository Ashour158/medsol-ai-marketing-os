CREATE TABLE "OperationalHandoff" (
 "id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "sourceKind" TEXT NOT NULL,
 "sourceId" TEXT NOT NULL, "sourceVersion" INTEGER NOT NULL, "sourceDigest" TEXT NOT NULL,
 "templateId" TEXT NOT NULL, "planLineId" TEXT, "taskIds" JSONB NOT NULL, "leadIds" JSONB NOT NULL,
 "requestDigest" TEXT NOT NULL, "organizerId" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'OPEN',
 "acceptance" JSONB, "createdBy" TEXT NOT NULL, "version" INTEGER NOT NULL DEFAULT 1,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "OperationalHandoff_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "OperationalHandoff_organizationId_id_key" ON "OperationalHandoff"("organizationId","id");
CREATE UNIQUE INDEX "operational_handoff_source_version_key"
 ON "OperationalHandoff"("organizationId","sourceKind","sourceId","sourceVersion");
CREATE INDEX "OperationalHandoff_organizationId_updatedAt_idx" ON "OperationalHandoff"("organizationId","updatedAt");
ALTER TABLE "OperationalHandoff" ADD CONSTRAINT "OperationalHandoff_organizationId_fkey"
 FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OperationalHandoff" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OperationalHandoff" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON "OperationalHandoff"
 USING ("organizationId" = current_setting('app.marketing_tenant_id', true))
 WITH CHECK ("organizationId" = current_setting('app.marketing_tenant_id', true));
