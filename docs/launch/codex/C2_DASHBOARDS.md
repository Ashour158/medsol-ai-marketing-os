# Codex prompt C2 — Dashboards (Day 2)

Copy everything below the line into Codex.

---

You are working in `Ashour158/medsol-ai-marketing-os`. Read `AGENTS.md` and `docs/launch/LAUNCH_PLAN.md`. You own tranche **C2: dashboards**. Claude owns the app shell and notifications/reports; stay inside your files and routes.

## Branch
`codex/c2-dashboards` from the latest `main` (merge C1 first if it is merged; otherwise branch from `main` and do not depend on C1 code; use `legacyRoleTemplate` for permission checks).

## Data sources (read-only; reuse existing services, do not duplicate state)
`MarketingReadService`, `CampaignService`, `MarketingCommandCenterService`, `MarketingPerformanceService`, `ApprovalService`, `BrainRunLedgerService`, `ModelBudgetService`/`ModelUsage`, `CampaignPublicationService` (simulation states), and `searchObservances` from `@medsol/contracts` for upcoming moments. All queries are tenant-scoped through the verified identity.

## Build
### 1. API: `apps/api/src/dashboard.service.ts` + routes
Fine permission `dashboard:view` (coarse `READ_PORTFOLIO`) unless stated.

| Route | Returns |
|---|---|
| `GET /marketing/dashboards/executive` | Active campaigns by status, objectives progress, approvals pending/overdue, publications by state (labelled SIMULATION), AI runs (succeeded/failed/quarantined) and AI spend estimate vs budget (estimated vs billed kept separate), upcoming moments next 30 days (country/industry from query or settings defaults), incidents open |
| `GET /marketing/dashboards/campaigns` | Per-campaign rows: status, owner, channel plan count, creative revisions, approval state, next scheduled item, readiness gates passed/total |
| `GET /marketing/dashboards/approvals` | Queue by approver permission, age buckets (<24h, 1–3d, >3d), average decision time over the last 30 days, rejected ratio |
| `GET /marketing/dashboards/workload` | Items per assignee/owner and overdue counts (use existing campaign owners and approvals; E37 tasks are not built yet, so mark `tasksSource:'NOT_AVAILABLE'`) |
| `GET /marketing/dashboards/ai-usage` | Runs by agent, success rate, estimated cost by day for 30 days, budget remaining. Fine permission `budget:view` (coarse `READ_AUDIT`) |

Rules:
- Every number carries `asOf`, and a `source` naming the owning service.
- Simulated or synthetic data carries `simulated:true`.
- No caching across tenants.
- Validate query params (`from`/`to` ≤ 366 days, `brandId` format).

### 2. Saved layouts
- Tenant table `DashboardLayout` (organizationId, userId, dashboardId, widgets Json, version, timestamps), FORCE RLS.
- `GET /marketing/dashboards/layouts` and `POST /marketing/dashboards/layouts` (save own layout; `dashboard:view`).
- `POST /marketing/dashboards/layouts/shared` saves the tenant default (`dashboard:manage`, coarse `MANAGE_CAMPAIGN`).
- A widget is `{id, type:'kpi'|'bar'|'line'|'table'|'list', source:<one of the endpoints above>, field, title}`. Validate against a fixed widget catalog in `apps/api/src/dashboard-widgets.ts`.

### 3. Web: `apps/web/src/features/dashboards/`
- `DashboardsHome.tsx` with tabs Executive · Campaigns · Approvals · Workload · AI usage.
- KPI cards, a simple bar/line chart, sortable tables, a date-range picker and a brand filter.
- Use **inline SVG charts written by you** (no chart dependency) in `apps/web/src/features/dashboards/charts.tsx`; keep them accessible (title, aria-label, table fallback).
- Show "Simulated" badges where `simulated:true`.
- Customize mode: add/remove/reorder widgets from the catalog, then save to my layout (or the shared layout if the user has `dashboard:manage`).
- Put pure logic (number formatting, bucketing, layout validation, chart scaling) in `apps/web/src/lib/dashboards.ts` with vitest tests.
- Default-export `({session}:{session:WorkspaceSession})`.
- Do not edit `page.tsx` or shell files.

### 4. Permissions and inventories
Register every route in `permissionForMarketingRoute`, the BFF allowlist (`dashboards` resource, exact paths/methods) and both route-inventory tests.

## Tests
- Service unit tests with mocked Prisma for every endpoint: empty tenant, mixed data, simulated labelling, estimated ≠ billed.
- Layout validation tests.
- Postgres integration: tenant B never sees tenant A aggregates or layouts.

## Done when
Typecheck and tests pass, CI is green, and PR `C2: dashboards` is opened against `main` with screenshots (or Playwright snapshots) of each dashboard tab.
