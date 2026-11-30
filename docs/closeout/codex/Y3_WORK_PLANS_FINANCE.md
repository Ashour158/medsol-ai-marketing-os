# Y3 — Work, plans and finance depth (Codex)

Follow `docs/closeout/codex/CODEX_MASTER.md` and `docs/build24/COMMON.md`.

| Field | Value |
|---|---|
| Branch | `codex/co-y3-work-plans-finance` |
| Base | `claude/stoic-hawking-uj6x8o` |
| Migration prefix | `2026113013xxxx` |
| Route namespace | `/marketing/work*`, `/marketing/plans*`, `/marketing/goals*`, `/marketing/launches*` |
| Blueprint | Part IX §3 (daily operating model), §4.1–§4.2 (WF55, WF56), §5; Part VIII §5.7 |

## IDs (all stay PARTIAL, deepened)
E37, E38, WF51, WF54, WF55, WF56, WF65.

## Owners to extend
- Your X1 code: `x1-work-*`, plans, goals, launches.
- `MarketingWorkflowService` for HUMAN_TASK and DAG gates.
- `ApprovalService` governed helpers.
- Existing budget and procurement records.

Do not add a second task or budget owner.

## Scope
1. **E37 work depth**
   - **Gate reassignment:** reassign a signed DAG human gate to another eligible user. This is audited, keeps the gate's exact scope, and the new assignee must hold the permission.
   - **Recurring standalone work:** RRULE-style daily, weekly or monthly rules with an end date. Generation is idempotent per occurrence key.
   - **Service delivery acceptance:** the requester accepts or rejects delivered work, with a reason.
2. **WF54 request lineage**
   - An internal request links to the tasks it created (request → task ids).
   - Duplicate detection on the same requester, title and window.
   - Restart of a rejected request keeps its history.
3. **E38 planning depth**
   - **Amendments:** allocation amendments with before/after and a governed approval when the amount increases.
   - **Scenarios:** plan scenarios (copy, compare, promote one to current).
   - **Multi-currency:** amounts store currency plus a rate source and date. Totals convert only with a recorded rate and show "unconverted" otherwise. Never invent rates.
   - **Finance role separation:** the budget approver ≠ the requester, using `budget:manage` plus `approvals:decide`.
4. **WF51 KPI depth**
   - **History:** observation history per period, with no overwrite.
   - **Roll-ups:** hierarchical roll-ups (campaign → plan → goal).
   - **KPI definitions:** unit, direction, aggregation, and missing-vs-zero kept distinct.
   - **Monthly review:** a review record with a reviewer, notes and actions as X1 tasks.
5. **WF55 launch depth**
   - Per-territory stock/price "verified by + evidence" fields, entered manually and labelled as such.
   - Launch withdrawal, which flags dependent plans and tasks.
   - Evidence refresh when older than N days.
6. **WF56 procurement depth**
   - Partial deliveries against a purchase.
   - Multiple invoices and credits per purchase.
   - Amendments.
   - Three-way match (order, delivery, invoice) with a variance report.
   - Supplier and finance roles kept separate.
   - **No ERP calls:** "ERP readback" is a manual entry field marked unverified.
7. **WF65 closeout depth**
   - Reconcile receipts and obligations: open purchases, unpaid invoices, open tasks, unexpired rights.
   - An archive/handover package (JSON).
   - Governed learning ingestion: lessons are submitted to the existing learning review, never auto-applied.

## Web
Extend your existing `WorkHome`, `PlansAndBudget` and `GoalsAndKpis` components, keeping each file readable. Add `ProcurementDesk` (target tab `budget`) and `LaunchReadiness` (target tab `campaigns`, as a section).

## Permissions to use
- `tasks:view`, `tasks:manage`;
- `budget:view`, `budget:manage`;
- `approvals:decide`;
- `campaign:view`, `campaign:edit`.

## Hooks
Append them to `work-planning-agent-hooks.ts` with new ids:

| Hook | Trigger | IDs |
|---|---|---|
| Recurring work generator | daily | E37 |
| Budget variance explainer | weekly | E38, WF56 |
| KPI monthly review prep | monthly; use a weekly trigger and check the date inside | WF51 |
| Closeout checklist | on `CAMPAIGN_CLOSED` | WF65 |

## Notification types
Reuse these existing types:
- `task.assigned`;
- `task.overdue`;
- `budget.threshold`;
- `approval.requested`.

## PostgreSQL test
`postgres-co-y3.integration.test.ts`, with the six separate cases. Also cover:
- recurring generation is idempotent;
- an increase amendment needs an independent approver;
- no total is produced without a rate;
- a three-way-match variance is reported;
- closeout lists open obligations.
