# Z4b cadence and routing

## Delivered

- E37 uses the existing task edit and cadence worker for operator-controlled and automatic weekly rollover. The open task, its audit trail and its original SLA deadline carry forward together.
- WF47 routes a version-pinned trend draft to a named creative reviewer. The deadline is four hours or the end of the trend window, whichever comes first. Decisions use the governed approval owner. The Trends workflow prepares a local template for this review.
- WF64 routes quality reports, synthetic form fixtures, community discussions, support requests and field observations to the existing safety case owner. Specialist access and alerts are restricted. Eligible backups can take over overdue acknowledgments without seeing the restricted evidence beforehand. Synthetic safety submissions cannot enter lead qualification.
- WF66 compares reviewed internal observations daily for the previous UTC day. The existing reconciliation logic preserves missing and zero separately, opens or reuses a discrepancy case, and records the scheduled result and audit atomically.
- WF69 pins the support calendar by explicit market or the single approved company market. Operators can opt into exact national observances for that calendar. Work, support and lead breaches escalate through the existing notification owner and respect the responsible queue's permission.

## Entry points

| Method and route | Fine permission | Workspace |
|---|---|---|
| `GET /marketing/work/reconciliation-schedules` | `quality:manage` | Quality and Safety |
| `POST /marketing/work/reconciliation-schedules` | `quality:manage` | Quality and Safety |
| `GET /marketing/work/trend-reviews` | `trends:view` | Trends |
| `POST /marketing/work/trend-reviews` | `trends:view` and `agents:run` | Trends |
| `POST /marketing/work/trend-reviews/decide` | `creative:approve` and `approvals:decide` | Trends |

Rollover uses the existing task edit route and `tasks:manage` from Work. Market configuration uses the existing Business SLA Calendar in Settings and `settings:manage`. The existing Support and Quality and Safety surfaces handle requests and specialist acknowledgment.

The migration creates `MetricReconciliationSchedule` with FORCE RLS and a tenant policy. Work rollover and trend routing use the canonical task, content draft and approval records.

The advisory hooks are `z4b-work-week-rollover`, `z4b-expedited-trend-review`, `z4b-specialist-safety-routing`, `z4b-daily-metric-reconciliation` and `z4b-market-sla-escalation`.

## Checks

- Frozen-lockfile install, package build and all workspace typechecks passed.
- The full workspace test run passed 1,535 tests, with 295 database-gated tests skipped. A fresh PostgreSQL run enabled the database gate and passed 26 tests across five suites, including Z4b and the existing cadence, safety and synthetic-conversion suites.
- All 100 migrations applied to a fresh PostgreSQL database. The RLS census confirmed enabled and forced RLS on all 133 tenant tables.
- Native Prisma generation and migration diff were attempted. Both received HTTP 403 while fetching the pinned Prisma engine checksum, so native schema drift remains unverified. The successful local typecheck and PostgreSQL runs used the pinned Prisma JavaScript client and PostgreSQL adapter.

## Remaining

Independent acceptance remains for all five IDs. WF66 still requires authorization and mappings for external data sources. Qualified operators own the safety protocol and all real external handoffs.
