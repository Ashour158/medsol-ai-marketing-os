# Recovery rehearsal, 13 Dec 2026 (Team D3)

**What this is:** a local rehearsal on disposable PostgreSQL in the build sandbox, at `origin/main` 286918f2. **It is not deployed evidence.** The Hetzner host was not reachable, Docker is not running in the sandbox, so `infra/pilot/backup.sh` and `restore-verify.sh` themselves were not executed. What ran is the same sequence they perform, with the same `pg_dump` and `openssl` flags, step by step. The release checklist item "restore drill in staging" stays OPEN until `setup-backups.sh` has run on the real host.

## Steps and results
| # | Step | Result |
|---|---|---|
| 1 | Fresh database `marketing_dr_test_source`, all 144 migrations applied | Passed |
| 2 | Synthetic tenant from `scripts/seed/pilot-tenant.mjs` (1 organization, 4 users, 9 campaigns, 7 approvals, 3 objectives) | Passed. The seed writes no audit rows, so `AuditEvent` is 0 in this rehearsal and its restore is untested. |
| 3 | `pg_dump --format=custom --no-owner`, piped through `openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt` with a key file outside the backup directory | 1.2 MB in 0.36 s. A search of the ciphertext for the tenant name found nothing. |
| 4 | SHA-256 of the encrypted file recorded and checked | Passed. A one-byte change makes the check fail. |
| 5 | Decrypt in a pipe and `pg_restore --exit-on-error` into a new database `marketing_dr_test_restore` | Passed in 1.4 s (the whole dump is small, so this is a floor, not a forecast for production data). |
| 6 | Wrong key | Refused with `bad decrypt`. |
| 7 | Record integrity | Row counts equal for `_prisma_migrations`, `Organization`, `User`, `Campaign`, `Approval`, `MarketingObjective` and the empty tables checked. Migration name and checksum digest identical. FORCE RLS tables: 188 in both. |
| 8 | Isolation after restore, as `marketing_integration_runtime` (not superuser, no BYPASSRLS) | No tenant set: 0 campaigns visible. Own tenant: 9. A different tenant id: 0 campaigns and 0 users, and an `UPDATE` touched 0 rows. |

## Not covered
- The uploaded-documents volume (`documents-*.tar.gz.enc`): needs the compose stack.
- Restore with real data volume, and timing against the 14-copy retention.
- Restoring `AuditEvent` rows: seed has none. Run again with audited activity.
- Key custody: the key must be held by someone other than the server, see the runbook.

## To close the checklist item
On the host: `sudo bash infra/pilot/setup-backups.sh`, keep the printed `RESTORE VERIFIED` line, and store the key off-server.
