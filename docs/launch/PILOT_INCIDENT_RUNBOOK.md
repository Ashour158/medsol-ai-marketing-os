# Pilot incident and support runbook

Use this runbook for the isolated pilot. Keep an incident record with UTC times, affected services, the incident owner, observations, decisions, and reconciliation. Use synthetic or redacted identifiers in the shared record.

## Severity and response

| Severity | Examples | Acknowledge | Update |
| --- | --- | --- | --- |
| SEV1 | Suspected tenant data exposure, loss of audit evidence, or complete pilot outage | 15 minutes | Every 30 minutes |
| SEV2 | Sustained readiness failures, stopped critical worker, widespread timeouts, or sustained rate limiting | 30 minutes | Hourly |
| SEV3 | Isolated failure with a workaround, single-user issue, or cosmetic defect | Next business day | Daily while open |

Targets start when on-call receives the alert. The incident commander triages impact, assigns an owner and records when the next update is due.

| Role | Pilot contact |
| --- | --- |
| Incident commander | [Primary on-call name and phone] |
| Deployment and database | [Platform on-call channel] |
| Application and workers | [Engineering on-call channel] |
| Security and privacy | [Security lead and phone] |
| Customer updates | [Customer success owner and approved channel] |

## First response

- **Readiness failing.** Check web health and the API readiness endpoint separately. Compare the last healthy timestamp with changes, database connectivity and worker status. Pause rollout. Use the verified previous image and rollback procedure if a release caused the fault. Capture the failing readiness reason and image digest.
- **Worker heartbeat stale.** Check the worker lease, queue depth, and most recent successful job. Capture timestamps and the active replica. Restart one unhealthy instance after checking lease ownership and idempotency. Verify the heartbeat returns and reconcile pending jobs before replay.
- **Rate limiting.** Check the response code, retry window, tenant and user request counts, and shared PostgreSQL limiter health. Stop automatic retries that disregard the retry window. Compare recent traffic and proxy behavior. Preserve tenant limits while diagnosing.
- **Suspected tenant leak.** Treat as SEV1. Stop access to the affected pilot paths, suspend implicated sessions or grants, and keep evidence intact. Preserve request IDs, timestamps, deployment digests and access logs in restricted storage. Notify security and the incident commander immediately. Use security-led restoration and notification.

## Customer message

> We are investigating incident [reference], which began at [UTC time]. The observed impact is [verified impact]. We have [containment or mitigation]. Your next update will be at [UTC time] through [channel]. Contact [support placeholder] with the incident reference and affected workspace. Please omit credentials and personal records.

## Backups and recovery

The database dump command is `infra/pilot/backup.sh`. Run it as the dedicated pilot operator with access to Docker and the restricted pilot env file. Schedule a daily logical backup at 02:15 UTC, with an absolute path and an operator-owned logfile.

```cron
CRON_TZ=UTC
15 2 * * * flock -n /var/lock/medsol-pilot-backup.lock /opt/medsol/infra/pilot/backup.sh >> /var/log/medsol-pilot-backup.log 2>&1
```

Schedule an off-host copy after each successful backup. Copy the dump and its checksum to approved storage using encrypted transport and encryption at rest. Keep decryption material in the approved secret store, restrict access to the recovery operators, and alert on missing uploads or checksum mismatches. Set a retention policy consistent with pilot data handling. Include the document volume and applicable secrets in the recovery plan. Database dumps omit document files.

Before pilot acceptance, retrieve one encrypted copy into an isolated staging database, validate the checksum and table counts, and run two-tenant isolation smoke reads. Record the backup time, restore completion time, as well as the observed recovery point and duration. Use `infra/pilot/restore-verify.sh` and retain the signed drill evidence.
