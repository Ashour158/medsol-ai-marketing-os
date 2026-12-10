# Z5b configuration and data

## Delivered

- WF70 upgrades v1 management kits to v2 in the native service catalog. It changes owned, unchanged entries in place, adds the v2 review service and reports tenant edits it preserved. Uninstall disables entries that still match the installation manifest. Restrictive industry settings are retained for safety.
- WF72 adds labelled, ordered form sections to Configuration Center and renders them on campaign, task, event, creative asset, lead and engagement records. The existing custom field owner validates typed values and conditional requirements, rejects concurrent changes and writes the audit.
- WF73 binds organization settings and exact service catalog changes into one independently reviewed package. One service can be applied as a canary. Promotion verifies its current state, applies the remaining changes and records verification. Rollback restores pinned values while refusing to overwrite subsequent tenant edits.
- WF74 adds staged preview, approved version-pinned updates and audited native commits for products, editable events and explicitly synthetic contact consent. The PostgreSQL rehearsal commits 10,000 rows through 100 bounded batches and replays the last batch.
- WF75 adds named personal and shared dashboards over the existing bounded widget catalogue, per-KPI recipient access with source permissions rechecked at read and report time, and daily snapshots with lineage and missing data preserved.
- WF44 uses each section's latest approved change to create and audit in-app reminders after 180 days. It deduplicates reminders by section and UTC week and routes them to company managers.
- S11 integrates encrypted vault intake with the reviewed corpus, existing independent review and conflict workflow, approved teaching examples and the native prompt and skill library. Vault intake can request canonical agent scope with an expiry. Agents receive eligible material only after independent review.
- S12 records the independent offboarding readiness check, evidence references, handoff owner and cancellation in the existing subscription and offboarding workspace. Billing and deletion remain disabled.

## Entry points

| Method and route | Fine permission | Workspace |
|---|---|---|
| `GET /marketing/admin/imports/:id/preview` | `config:manage` | Configuration |
| `GET /marketing/kpis/custom/:id/history` | `reports:view`, source permission and recipient access | Goals and KPIs |
| `GET /marketing/knowledge/studio` | `knowledge:view`; prompt, teaching and conflict subsets have their own permissions | Knowledge |

Existing routes handle Kit Lifecycle, Configuration Center, release review, import commits, Dashboard Layouts, KPI approvals, Document Vault, company readiness and Subscription Seats. `OwnerRecordFields` is embedded in the six owner screens. The work uses the existing permission and tab catalogues.

Migrations extend `TenantDeletionRequest`, `MarketingProduct`, `MarketingFieldDefinition`, `CustomKpiDefinition` and `DashboardLayout`. The new `CustomKpiSnapshot` table has a composite tenant identity, composite foreign key and FORCE RLS.

The advisory hooks are `z5b-company-section-review`, `z5b-kit-reconciliation`, `z5b-owner-field-layouts`, `z5b-catalog-release`, `z5b-import-reconciliation`, `z5b-kpi-history`, `z5b-knowledge-library` and `z5b-offboarding-readiness`.

## Checks

- Frozen-lockfile install, workspace library builds and workspace typechecks passed.
- The full workspace test run passed 1,538 tests with 297 database-gated cases skipped.
- The database-gated check and the focused regression rerun passed all 31 targeted cases between them, including the 10,000-row rehearsal. The focused rerun confirmed the preserved error messages for organization-only releases.
- All 103 migrations applied to a fresh PostgreSQL database. The public tenant table census showed FORCE RLS on 132 of 132 tables.
- Native Prisma generation and migration diff both received HTTP 403 on the pinned Prisma engine checksum. Local verification used the pinned Prisma JavaScript client and PostgreSQL adapter. Native schema drift still needs verification.

## Remaining

The cross-owner canary uses organization context settings and the native work service catalog. Provider billing, legal deletion, OCR, live imports and external sources remain outside the internal implementation. Independent acceptance remains for all eight IDs.
