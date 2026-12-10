-- R5c (WF01): an agency grant is usable only after the agency accepts it. The acceptance belongs to the agency tenant; the
-- client can see it. It is immutable, and it is removed with its grant (cascade) or by the agency tenant's erasure.
CREATE TABLE "AgencyGrantAcceptance" (
 "id" TEXT NOT NULL,
 "organizationId" TEXT NOT NULL,
 "clientOrganizationId" TEXT NOT NULL,
 "grantId" TEXT NOT NULL,
 "acceptedBy" TEXT NOT NULL,
 "acceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "AgencyGrantAcceptance_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "AgencyGrantAcceptance_grantId_fkey" FOREIGN KEY ("grantId") REFERENCES "AgencyGrant"("id") ON DELETE CASCADE ON UPDATE CASCADE,
 CONSTRAINT "AgencyGrantAcceptance_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "AgencyGrantAcceptance_grantId_key" ON "AgencyGrantAcceptance"("grantId");
CREATE UNIQUE INDEX "AgencyGrantAcceptance_organizationId_id_key" ON "AgencyGrantAcceptance"("organizationId","id");
CREATE INDEX "AgencyGrantAcceptance_clientOrganizationId_idx" ON "AgencyGrantAcceptance"("clientOrganizationId");
ALTER TABLE "AgencyGrantAcceptance" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AgencyGrantAcceptance" FORCE ROW LEVEL SECURITY;
CREATE POLICY "AgencyGrantAcceptance_visible_to_agency_or_client" ON "AgencyGrantAcceptance" FOR SELECT
 USING ("organizationId"=current_setting('app.marketing_tenant_id',true) OR "clientOrganizationId"=current_setting('app.marketing_tenant_id',true));
CREATE POLICY "AgencyGrantAcceptance_agency_insert" ON "AgencyGrantAcceptance" FOR INSERT
 WITH CHECK ("organizationId"=current_setting('app.marketing_tenant_id',true));
CREATE POLICY "AgencyGrantAcceptance_tenant_erasure_delete" ON "AgencyGrantAcceptance" FOR DELETE
 USING ("organizationId"=current_setting('app.marketing_tenant_id',true)
  AND nullif(current_setting('app.marketing_tenant_erasure',true),'')="organizationId");
