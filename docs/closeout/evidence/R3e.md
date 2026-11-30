# R3e operations hardening

## Summary

The API emits structured, allowlisted request records with an internally assigned request ID and the tenant established by authentication. It limits verified tenant and user requests with an in-memory token bucket. Readiness checks PostgreSQL and an observed heartbeat for each configured worker kind. Brain and motion workers can start in separate processes. Audit-authorized operators can read request counts and latency for their tenant through the API and the BFF.

## Files

- Request telemetry, rate limiting and the readiness and request metrics controller in `apps/api/src`
- Worker heartbeat updates and the `start:workers` entrypoint
- The existing CI workflow and [operations runbook](../../operations/HA_PITR_AND_RELEASE.md)

## Verification

Frozen-lockfile install, package build, typechecks and the full test suite passed. Eleven PostgreSQL guard and recovery tests passed, with one environment-gated scenario skipped. A compiled API process returned 503 while the required motion worker was absent, then returned 200 after a separate worker published its heartbeat. The smoke check verified that authorization and query values were excluded from logs.

## Limits

Rate limits and request metrics apply per replica. Metrics expire after one hour of inactivity. The readiness endpoint checks observed heartbeats and database access. The runbook describes the recovery and release requirements for a production deployment. OpenTelemetry and production recovery sign-off remain owner decisions. Native Prisma generation returned HTTP 403.
