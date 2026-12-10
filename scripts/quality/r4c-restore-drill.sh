#!/usr/bin/env bash
set -euo pipefail

source_db=${DATABASE_URL%\?schema=public}
case "$source_db" in
 postgresql://marketing_test:*@localhost:5432/marketing_test) ;;
 *) echo 'Restore drill requires the isolated marketing_test database on localhost' >&2; exit 1 ;;
esac

temporary_dir=$(mktemp -d)
restore="marketing_restore_drill_$$"
restore_url="${source_db%/*}/$restore"
database_created=false
cleanup(){
 if "$database_created"; then dropdb --maintenance-db="$source_db" "$restore"; fi
 rm -rf -- "$temporary_dir"
}
trap cleanup EXIT

counts(){
 psql -XqAt -v ON_ERROR_STOP=1 --dbname="$1" <<'SQL'
SELECT format('SELECT %L, count(*) FROM %I.%I', tablename, schemaname, tablename)
 FROM pg_tables WHERE schemaname='public' ORDER BY tablename
\gexec
SQL
}

counts "$source_db" > "$temporary_dir/source-counts"
pg_dump --format=custom --dbname="$source_db" --file="$temporary_dir/backup"
createdb --maintenance-db="$source_db" "$restore"
database_created=true
# A newer pg_dump client (for example 17) writes settings an older server (16 in CI) rejects, such as
# transaction_timeout. Restore through plain SQL, dropping only those lines, in one transaction that stops on error.
pg_restore --no-owner --file=- "$temporary_dir/backup" \
 | sed -e '/^SET transaction_timeout = /d' \
 | psql -Xq -v ON_ERROR_STOP=1 --single-transaction --dbname="$restore_url" >/dev/null
counts "$restore_url" > "$temporary_dir/restore-counts"
diff -u "$temporary_dir/source-counts" "$temporary_dir/restore-counts"

psql -XqAt -v ON_ERROR_STOP=1 --dbname="$restore_url" <<'SQL'
DO $$
DECLARE tenant_tables integer;
BEGIN
 SELECT count(*) INTO tenant_tables FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname='public' AND c.relkind='r' AND (c.relname='AgencyGrant' OR EXISTS(
   SELECT 1 FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attname='organizationId'
     AND a.attnum>0 AND NOT a.attisdropped));
 IF tenant_tables<50 THEN RAISE EXCEPTION 'Incomplete restore census'; END IF;
 IF EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname='public' AND c.relkind='r' AND (c.relname='AgencyGrant' OR EXISTS(
   SELECT 1 FROM pg_attribute a WHERE a.attrelid=c.oid AND a.attname='organizationId'
     AND a.attnum>0 AND NOT a.attisdropped))
 AND (NOT c.relrowsecurity OR NOT c.relforcerowsecurity OR NOT EXISTS (
  SELECT 1 FROM pg_policies p WHERE p.schemaname=n.nspname AND p.tablename=c.relname)))
 THEN RAISE EXCEPTION 'Tenant table without FORCE RLS and a policy'; END IF;
 RAISE NOTICE 'FORCE RLS census verified on % tenant tables', tenant_tables;
END $$;
SELECT 'Restored organizations: '||count(*) FROM "Organization";
-- R8: self-contained tenant smoke read. Pick the restored tenant with the most users, read as the
-- non-bypass runtime role inside that tenant, and require its users visible and no other tenant's.
SELECT "organizationId" AS smoke_tenant, count(*) AS smoke_users FROM "User"
 GROUP BY "organizationId" ORDER BY count(*) DESC, "organizationId" LIMIT 1 \gset
SELECT count(*) AS total_users FROM "User" \gset
BEGIN;
SET LOCAL ROLE marketing_r3y_runtime;
SELECT set_config('app.marketing_tenant_id',:'smoke_tenant',true) IS NOT NULL AS tenant_set \gset
SELECT count(*) AS seen_users, count(*) FILTER (WHERE "organizationId"<>:'smoke_tenant') AS foreign_users FROM "User" \gset
\if :foreign_users
 DO $$BEGIN RAISE EXCEPTION 'Restored tenant role smoke read failed: another tenant''s users are visible'; END$$;
\endif
SELECT (:seen_users=:smoke_users AND :seen_users>0) AS smoke_ok \gset
\if :smoke_ok
 \echo 'Tenant smoke read: ' :seen_users ' of ' :total_users ' restored users visible to one tenant through the runtime role'
\else
 DO $$BEGIN RAISE EXCEPTION 'Restored tenant role smoke read failed: tenant users missing'; END$$;
\endif
ROLLBACK;
SQL
printf 'Restore drill passed with matching table counts and tenant smoke reads.\n'
