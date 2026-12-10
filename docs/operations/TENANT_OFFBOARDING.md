# Tenant offboarding and erasure runbook (WF12)

The steps run in this order. Steps 1–4 happen in the app and are governed (maker ≠ checker). Step 5 is done by a platform operator.

1. **Request.** A tenant administrator requests deletion (Settings → offboarding), giving a reason.
2. **Independent approval.** A different administrator approves it. The request becomes `SCHEDULED`, with a waiting period of at least 30 days. Either administrator can cancel during the wait.
3. **Export.** An administrator creates a portable export (gzip archive with dataset and file checksums) and hands it to the customer. If the customer declines the export, record that in writing.
4. **Handoff readiness.** After the waiting period, an administrator who did not request the deletion records:
   - the access review;
   - the retention review (any legal hold or records that must be kept stop the process here);
   - the handoff owner.
   
   The request becomes `READY_FOR_HANDOFF`.
5. **Erasure (platform operator).** On a host with database access, run as the application database role:
   ```
   node apps/api/dist/tenant-erasure-cli.js --org <organizationId> --request <requestId> --operator "<your name>"
   ```
   - **Dry run.** Without `--execute` the command prints the plan: rows per table and stored-file count. Check it.
   - **Erase.** Run the command again with `--execute`. Add `--export-acknowledged` only when the customer declined the export in step 3.
   - **How it erases:**
     - In one transaction under the tenant's row-level-security context, it removes every row in every table with an `organizationId` column, then the organization itself.
     - It then deletes the tenant's encrypted files from `MARKETING_DOC_STORAGE_DIR`.
     - It also removes agency grants and acceptances in both directions (the tenant as client or as agency).
     - With `MARKETING_MEDIA_S3_BUCKET` set, it purges every stored media version under `tenants/<org>/` in S3. Versions still under COMPLIANCE object lock cannot be deleted early; the output lists them (`media.retained`). Re-run `node dist/tenant-erasure-cli.js --org <id> --media-only` after the retention date, and keep a bucket lifecycle rule that expires old versions as a backstop.
     - It refuses unless the request is `READY_FOR_HANDOFF`, independently approved and past its waiting period.
     - Other tenants cannot be touched.
   - **Records.** Keep the printed certificate (tables, row counts, file count, operator, time and SHA-256 digest) in the operator's records. The tenant's own audit log is erased with it.
6. **Backups.** Backups taken before erasure still contain the tenant until they expire under the PITR retention window (`HA_PITR_AND_RELEASE.md`). Tell the customer the retention period. Do not restore a pre-erasure backup into production without re-running the erasure.

Revoking the identity-provider application or keys for the tenant is done in the customer's IdP. Record it in the handoff readiness evidence.
