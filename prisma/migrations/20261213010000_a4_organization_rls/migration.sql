-- A4 (review C1/F-02): the Organization table was the one tenant root without row level security, so the
-- runtime role could list and rename every tenant. A tenant now sees only its own row. Cross-tenant
-- workers (outbox, brain dispatch, notifications, motion render, incident sweep) and the agency client
-- directory use the three narrow SECURITY DEFINER functions below, which run as the table owner
-- (current_user differs from session_user) and expose ids or names only.
ALTER TABLE "Organization" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Organization" FORCE ROW LEVEL SECURITY;
CREATE POLICY "Organization_select" ON "Organization" FOR SELECT
 USING (id=nullif(current_setting('app.marketing_tenant_id',true),'') OR current_user<>session_user);
CREATE POLICY "Organization_insert" ON "Organization" FOR INSERT
 WITH CHECK (id=nullif(current_setting('app.marketing_tenant_id',true),''));
CREATE POLICY "Organization_update" ON "Organization" FOR UPDATE
 USING (id=nullif(current_setting('app.marketing_tenant_id',true),''))
 WITH CHECK (id=nullif(current_setting('app.marketing_tenant_id',true),''));

CREATE FUNCTION marketing_list_tenant_ids(after_id text, page_size integer) RETURNS SETOF text
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT id FROM "Organization" WHERE after_id IS NULL OR id>after_id ORDER BY id LIMIT least(greatest(page_size,1),1000)
$$;
CREATE FUNCTION marketing_organization_exists(org_id text) RETURNS boolean
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT EXISTS(SELECT 1 FROM "Organization" WHERE id=org_id)
$$;
-- Names are returned only for clients that currently grant the calling (agency) tenant access.
CREATE FUNCTION marketing_agency_client_names(client_ids text[]) RETURNS TABLE(id text, name text)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT o.id,o.name FROM "Organization" o WHERE o.id=ANY(client_ids) AND EXISTS(
  SELECT 1 FROM "AgencyGrant" g WHERE g."clientOrganizationId"=o.id
   AND g."agencyOrganizationId"=nullif(current_setting('app.marketing_tenant_id',true),'')
   AND g.status='ACTIVE' AND g."expiresAt">now())
$$;
REVOKE ALL ON FUNCTION marketing_list_tenant_ids(text,integer),marketing_organization_exists(text),marketing_agency_client_names(text[]) FROM PUBLIC;
DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='marketing_runtime') THEN
 GRANT EXECUTE ON FUNCTION marketing_list_tenant_ids(text,integer),marketing_organization_exists(text),marketing_agency_client_names(text[]) TO marketing_runtime;
END IF; END $$;
