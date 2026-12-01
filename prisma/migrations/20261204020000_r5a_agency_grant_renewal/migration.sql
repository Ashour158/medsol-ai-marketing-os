-- R5a (WF01): a client can grant an agency access again after revoking it or after it expired. History stays: revoked
-- rows are never reactivated (the r3l trigger still forbids it); a renewal is a new audited ACTIVE row. At most one ACTIVE
-- grant per client, agency and brand.
DROP INDEX "AgencyGrant_scope_key";
CREATE INDEX "AgencyGrant_scope_idx" ON "AgencyGrant"("clientOrganizationId","agencyOrganizationId","brandId");
CREATE UNIQUE INDEX "AgencyGrant_active_scope_key" ON "AgencyGrant"("clientOrganizationId","agencyOrganizationId","brandId") WHERE "status"='ACTIVE';
