# Database availability, recovery and release operations

## PostgreSQL availability and point-in-time restore

- Use managed PostgreSQL with a synchronous standby in a second failure zone, encrypted snapshots and continuous WAL archival. Record the configured retention, restore region, failover endpoint, measured recovery time and data-loss window before production sign-off.
- Keep separate migration, application and recovery principals. Recheck the application role and FORCE RLS after failover. The application role needs no superuser, role creation or bypass privileges.
- Before restore, record the incident and desired UTC recovery point. Pause API writes and worker processes. Restore into a new isolated database. Verify replay reached the requested time and collect the actual restore duration.
- Run native migrations and schema diff on a separate copy before an upgrade. On a restored candidate, check tenant isolation, row counts and the newest expected audit records. Reconcile leased work with the existing recovery tools. Quarantine uncertain runs for operator review.
- Have another operator review evidence before switching database endpoints. Start a worker of each required kind and confirm the readiness endpoint. Keep the previous endpoint available for a reviewed fallback. Rehearse the sequence with fixtures and track recovery objectives against measured results.

## API and workers

Build with `pnpm --filter @medsol/api build`. Run HTTP via `node apps/api/dist/main.js`. Run workers via `pnpm --filter @medsol/api start:workers`. Set `MARKETING_BRAIN_WORKER_ENABLED=true` for the Brain process or `MARKETING_MOTION_WORKER_ENABLED=true` for the motion process. Give each process the same non-bypass database role. Enable only the intended worker flags on each deployment.

A production API (`MARKETING_DEPLOYMENT_ENV=production`) that runs no worker itself refuses to start until `MARKETING_REQUIRED_WORKERS` is set (empty means none). On the API, set `MARKETING_REQUIRED_WORKERS=BRAIN_DISPATCH,MOTION_RENDER` for both workers, or list the applicable kinds. The readiness probe is `GET /health/ready`. It fails if PostgreSQL is unreachable, its production role is unsafe, or a required worker lacks a recent heartbeat. The existing liveness endpoint is `/health`. The authenticated operation status is `/api/marketing/operations/readiness`.

Request logs consist of allowlisted fields and an internally generated `X-Request-Id`. A tenant identifier is attached after identity verification. The event sink is the extension point for an approved telemetry exporter. Set the shared API bucket rates through `MARKETING_RATE_LIMIT_TENANT_PER_MINUTE` and `MARKETING_RATE_LIMIT_USER_PER_MINUTE`.

## Continuous delivery outline

1. Use frozen lockfile checks, generated Prisma types, build, typecheck, workspace tests, clean PostgreSQL migrations, schema drift checking and the FORCE RLS census.
2. Review the existing dependency-audit artifact from `pnpm audit` and the tracked-file private-key scan. Run the existing stage preflight with disposable identities and no provider access.
3. Build one immutable artifact. Exercise it in staging against a recent restored database, with workers running separately and staged feature access limited to fixtures.
4. Require a human deployment decision and a rollback point. Run reviewed migrations once, roll out the workers and API, and verify readiness, audit continuity and error rates.
5. Roll back the artifact if the accepted thresholds fail. A schema rollback requires a reviewed recovery plan.

The tenant-scoped request metrics endpoint is `GET /health/metrics` and is available to authenticated audit operators. The authenticated web proxy is `/api/marketing/operations/metrics`. It reports counts and average and maximum latency by router template. Series are bounded and expire after an hour of inactivity. Metrics are local to each API replica.

## Replica operations

The shared API buckets debit the tenant and verified user together in one PostgreSQL update. FORCE row-level security scope comes from the verified tenant. The API uses its in-memory buckets only for database reachability or connection-pool failures. The unauthenticated provisioning bucket remains capped per process. Bucket rows are transient operational state and can be pruned after a full refill interval while preserving the tenant fence.

The BFF rate limit is per replica. Configure `MARKETING_TRUSTED_CLIENT_IP_HEADER=x-real-ip` only behind an ingress that strips caller-supplied values and writes one verified address. Restrict direct access to the BFF to that ingress. Without the setting, the per-address limit is off (the API's per-tenant and per-user limits still apply), so callers are never pooled into one bucket. With the setting but no valid header, requests use one bounded unknown-address bucket. The pilot package (`infra/pilot`) sets it, and its Caddy proxy writes `X-Real-IP`. The request limit is set by `MARKETING_BFF_RATE_LIMIT_IP_PER_MINUTE`.

Scrape each API replica separately. Group samples by `replicaId`, method, route and the authenticated tenant scope. Calculate request rates from counter deltas, then sum across replica IDs. Divide the sum of latency deltas by the sum of request-count deltas for weighted mean latency. Handle process restarts and expired measurement series as resets.

Readiness reports a late worker at 30 seconds and returns 503 when a required worker is missing or its last healthy heartbeat is at least 45 seconds old. Three consecutive scheduler failures stop a separate worker with exit status 1. Job failures remain owned by their existing durable recovery paths.

CI exercises a backup and fresh restore after the disposable R3-Y seed. It compares row counts and checks the tenant census and tenant-scoped smoke reads. The audit allowlist requires an exact advisory ID, review reason and expiry date. CodeQL, SARIF export and tracing transport remain owner decisions.
