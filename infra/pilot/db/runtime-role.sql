-- K4 pilot: least-privilege runtime role. Idempotent; re-run after every migration.
-- NOSUPERUSER + NOBYPASSRLS so FORCE ROW LEVEL SECURITY applies to the app (readyz refuses otherwise).
SELECT 'CREATE ROLE marketing_runtime LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS'
 WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='marketing_runtime')\gexec
ALTER ROLE marketing_runtime WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS PASSWORD :'runtime_password';
GRANT CONNECT ON DATABASE marketing_os TO marketing_runtime;
GRANT USAGE ON SCHEMA public TO marketing_runtime;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO marketing_runtime;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO marketing_runtime;
REVOKE ALL ON TABLE "_prisma_migrations" FROM marketing_runtime;
ALTER DEFAULT PRIVILEGES FOR ROLE marketing_owner IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO marketing_runtime;
ALTER DEFAULT PRIVILEGES FOR ROLE marketing_owner IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO marketing_runtime;
SELECT rolname, rolsuper, rolbypassrls FROM pg_roles WHERE rolname='marketing_runtime';
