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

Request logs consist of allowlisted fields and an internally generated `X-Request-Id`. A tenant identifier is attached after identity verification. The event sink is the extension point for an approved telemetry exporter. The token buckets are local to each replica. Set the per-minute rates through `MARKETING_RATE_LIMIT_TENANT_PER_MINUTE` and `MARKETING_RATE_LIMIT_USER_PER_MINUTE`.

## Continuous delivery outline

1. Use frozen lockfile checks, generated Prisma types, build, typecheck, workspace tests, clean PostgreSQL migrations, schema drift checking and the FORCE RLS census.
2. Review the existing dependency-audit artifact from `pnpm audit` and the tracked-file private-key scan. Run the existing stage preflight with disposable identities and no provider access.
3. Build one immutable artifact. Exercise it in staging against a recent restored database, with workers running separately and staged feature access limited to fixtures.
4. Require a human deployment decision and a rollback point. Run reviewed migrations once, roll out the workers and API, and verify readiness, audit continuity and error rates.
5. Roll back the artifact if the accepted thresholds fail. A schema rollback requires a reviewed recovery plan.

The tenant-scoped request metrics endpoint is `GET /health/metrics` and is available to authenticated audit operators. The authenticated web proxy is `/api/marketing/operations/metrics`. It reports counts and average and maximum latency by router template. Series are bounded and expire after an hour of inactivity. Metrics are local to each API replica.
