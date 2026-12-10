-- R5a (WF12): tenant erasure must remove agency grants where the erased tenant is the client or the agency;
-- otherwise their Restrict foreign keys block the final Organization delete. Ordinary revocation stays the only
-- lifecycle change: a DELETE is allowed only inside the erasure transaction, which sets
-- app.marketing_tenant_erasure to the tenant being erased (there is no HTTP route for erasure).
CREATE POLICY "AgencyGrant_tenant_erasure_delete" ON "AgencyGrant" FOR DELETE
 USING (
  nullif(current_setting('app.marketing_tenant_erasure',true),'') IS NOT NULL
  AND nullif(current_setting('app.marketing_tenant_erasure',true),'')=nullif(current_setting('app.marketing_tenant_id',true),'')
  AND ("clientOrganizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')
   OR "agencyOrganizationId"=nullif(current_setting('app.marketing_tenant_id',true),''))
 );
CREATE OR REPLACE FUNCTION r3l_agency_grant_lifecycle_guard() RETURNS trigger AS $$
BEGIN
 IF TG_OP='DELETE' THEN
  IF nullif(current_setting('app.marketing_tenant_erasure',true),'') IN (OLD."clientOrganizationId",OLD."agencyOrganizationId") THEN
   RETURN OLD;
  END IF;
  RAISE EXCEPTION 'Agency grant history cannot be deleted' USING ERRCODE='23514';
 END IF;
 IF TG_OP='INSERT' THEN
  IF NEW."status"<>'ACTIVE' OR NEW."version"<>1 OR NEW."revokedAt" IS NOT NULL THEN
   RAISE EXCEPTION 'Agency grants must begin ACTIVE at revision one' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
 END IF;
 IF OLD."id" IS DISTINCT FROM NEW."id" OR
    OLD."clientOrganizationId" IS DISTINCT FROM NEW."clientOrganizationId" OR
    OLD."agencyOrganizationId" IS DISTINCT FROM NEW."agencyOrganizationId" OR
    OLD."brandId" IS DISTINCT FROM NEW."brandId" OR
    OLD."actions" IS DISTINCT FROM NEW."actions" OR
    OLD."expiresAt" IS DISTINCT FROM NEW."expiresAt" OR
    OLD."createdBy" IS DISTINCT FROM NEW."createdBy" OR
    OLD."createdAt" IS DISTINCT FROM NEW."createdAt" OR
    OLD."status"='REVOKED' OR
    OLD."status"<>'ACTIVE' OR NEW."status"<>'REVOKED' OR
    NEW."version"<>OLD."version"+1 OR
    NEW."revokedBy" IS NULL OR
    NEW."revokedAt" IS NULL THEN
  RAISE EXCEPTION 'Agency grants only permit terminal audited revocation' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$ LANGUAGE plpgsql;
