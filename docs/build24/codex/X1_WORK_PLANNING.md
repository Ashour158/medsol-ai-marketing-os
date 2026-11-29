# Codex prompt X1 — Work, planning & commercial operations (Build-24, round 1)

Copy everything below the line into Codex as its own task.

---

You are working in `Ashour158/medsol-ai-marketing-os`. You own Build-24 tranche **X1: work, planning & commercial operations**.

Read first:
- `docs/build24/COMMON.md` (mandatory rules: branch, checks, tenancy, authorization, controllers, hooks, registry, evidence);
- `docs/build24/PLAN.md`;
- `AGENTS.md`;
- blueprint `docs/blueprint-v2/MASTER_BLUEPRINT.md` Parts VIII (E37/E38, WF51) and IX (WF55, WF56, WF65; operating rhythms for WF42), plus Part X where it deepens E37/WF42 (work inbox, SLA, capacity).

Branch: `codex/b24-x1-work-planning`. Draft PR "X1: work, planning & commercial operations", base `claude/stoic-hawking-uj6x8o`. Controller: `apps/api/src/controllers/x1-work.controller.ts`. Route namespaces: `/marketing/work*`, `/marketing/plans*`, `/marketing/goals*`, `/marketing/launches*`. Migration prefix `2026112911xxxx`.

## Deliver (registry IDs E37, E38, WF42 weekly plan, WF51, WF55, WF56, WF65)

**E37 Marketing Work Management** (tab `tasks`; permissions `tasks:view` / `tasks:manage`)
- **Service catalog:** request types per org with default SLA hours, required fields and the default assignee role.
- **Request intake:** anyone with `tasks:view` can raise a request; `tasks:manage` triages it to tasks.
- **Tasks:** title, description, type, status, priority, assignee (a user in the tenant, or a canonical agent id for agent-prepared work that a human accepts), due date, estimate (hours), dependencies (no cycles), checklist items, linked campaign/event/brand ids, and watchers.
  - Status machine: `TODO → IN_PROGRESS → IN_REVIEW → DONE`, plus `BLOCKED` and `CANCELLED`, with reasons.
  - Reuse the canonical `WorkflowExecution` HUMAN_TASK owner where a task belongs to a workflow; do not build a second workflow engine.
- **SLA:** compute due and breach with the WF69 business-hours clock in `apps/api/src/wf69-sla-clock.ts`. Show warning and breach states, and raise notification types `task.assigned`, `task.due_soon` (new) and `task.overdue`.
- **Capacity:** per-assignee open estimate versus weekly capacity hours (a setting per user). Show over-allocation warnings.
- **Agency and freelancer briefs:** a task type `AGENCY_BRIEF` with supplier name, deliverables and rating (1–5) at completion.
- **UI:** "My work" (assigned to me), team board (Kanban by status), request form and request queue.

**E38 Marketing Planning & Budget** (tab `budget`; permissions `budget:view` / `budget:manage`)
- **Plans:** an annual plan with quarters, then programs, then campaigns/tactics. Each line has channel (online and offline in one list: social, search, email, events, print, OOH, broadcast, sponsorship, trade, field, PR, website, other), brand, product and market.
- **Budget lines:** planned amount in minor units with the org currency (from C3 settings `org.currency`). Committed comes from approved purchase commitments; actual comes from recorded invoices.
  - Variance and forecast are calculated (pure functions with tests).
  - Keep marketing spend separate from AI model spend (I10): never mix in `ModelUsage`.
- **Approval:** plan changes above a threshold create an `Approval` (maker ≠ checker) through `ApprovalService`.
- **Portfolio allocation view:** split by product, channel and quarter.

**WF56 Procurement and expenditure reconciliation** (inside `budget`)
- Purchase request, then 1–3 quotes (supplier, amount, scope text, attachments as references only), then a selection with reason, then finance approval through `ApprovalService`.
- After approval: external PO reference (text, never a real ERP call), delivery acceptance, then invoice recording with variance against the commitment.
- Status machine with audit.

**WF51 Goals, KPI targets and plan-vs-actual** (tab `goals`; permission `budget:view` to see, `budget:manage` to edit)
- A KPI tree: goal, then KPIs (name, unit, direction, baseline, target, period). Each KPI links to plan lines and campaigns.
- Actuals are entered manually, with an evidence note and source label ("manual entry"); they are never invented.
- Monthly plan-vs-actual review: on/off-track status per KPI, and a corrective-action proposal (pure function) that a human accepts, which creates E37 tasks.

**WF55 Product launch readiness** (tab `budget`, section "Launches"; namespace `/marketing/launches*`)
- A launch with product, markets and date, plus a readiness checklist: claims approved (link to approvals), price confirmed, stock confirmed, training done, channels ready and materials approved. Each item has an owner and evidence text.
- A go/hold decision needs an approval. Hold or withdrawal is recorded with a reason.

**WF65 Campaign closeout** (section of `budget`)
- Closeout record per campaign: tasks closed, assets archived, budget reconciled (planned/committed/actual), outcomes against KPIs, open obligations, and lessons learned (text, tagged).
- Approval to close. Lessons are stored for later planning (K7 will feed them to agents).

**WF42 weekly plan proposal** (the daily brief already exists; Claude integrates it): a pure function `proposeWeeklyPlan({tasks,deadlines,budgetLines,kpis,calendarMoments})` returning prioritized proposals with reasons. Expose it at `GET /marketing/work/weekly-plan` (advisory, `tasks:view`).

## Agent hooks (`apps/api/src/work-planning-agent-hooks.ts`, `X1_AGENT_HOOKS`)
At least:
- `x1-weekly-plan-proposal` (MKT-OPS-001; B01, B04; WEEKLY);
- `x1-budget-variance-watch` (MKT-ANA-001; B07, B10; DAILY);
- `x1-kpi-off-track` (MKT-ANA-001; EVENT `KPI_OFF_TRACK`);
- `x1-launch-readiness-check` (MKT-PM-001; B04, B10; ON_REQUEST);
- `x1-closeout-lessons` (MKT-CMO-001; B09; EVENT `CAMPAIGN_CLOSED`);
- `x1-request-triage-suggestion` (MKT-OPS-001; ON_REQUEST).

## Web (`apps/web/src/features/work/`, `features/planning/`)
- Default components: `WorkHome` (tab `tasks`), `PlansAndBudget` (tab `budget`, with sections Plans, Purchases, Launches, Closeout) and `GoalsAndKpis` (tab `goals`).
- Money: format with the org currency and never with floating-point arithmetic; use minor units.

## Tests (in addition to COMMON)
- Dependency cycle rejection.
- SLA breach computation.
- Capacity over-allocation.
- Variance and forecast maths.
- Procurement state machine, including that the requester cannot approve.
- KPI off-track rule.
- Weekly plan ordering.
- Cross-tenant denial on every resource.
