# Codex prompt C2 — Dashboards (Day 2)

Copy everything below the line into Codex.

---

You are working in `Ashour158/medsol-ai-marketing-os`. Read `AGENTS.md` and `docs/launch/LAUNCH_PLAN.md` first and follow them strictly. You own tranche **C2: dashboards**. Claude has already built the workspace shell (K1), notifications and reports (K2), and mounts your component into the **Dashboards** tab. Stay inside the files and routes listed here.

## Branch
Create `codex/c2-dashboards` from `origin/claude/stoic-hawking-uj6x8o` (or from `main` if PR #202 has been merged). If your C1 branch is merged or pushed, merge it in; if not, do not depend on C1 code.

## Reuse (read before coding)
- Permissions in the API: `holdsFine(identity, '<permission>')` from `apps/api/src/effective-permissions.ts`.
- Tenant transactions: `withMarketingTenant(db, organizationId, tx => ...)` from `apps/api/src/prisma.service.ts`.
- Reporting already aggregates some data in `apps/api/src/reporting.service.ts` (approvals, AI usage, campaigns). Reuse its queries or extract shared helpers; do not duplicate business logic or create a parallel analytics store.
- Upcoming moments: `searchObservances` from `@medsol/contracts`.
- Web: `apiJson`, `can` and `WorkspaceSession` from `apps/web/src/lib/workspace-session.ts`; shell styles `alpha-card`, `alpha-grid`, `alpha-stat`, `alpha-pill`, `alpha-status-list`, `alpha-notice` in `apps/web/src/app/globals.css`.

## Build
### 1. API: `apps/api/src/dashboard.service.ts` + routes
All read-only. Every route checks `dashboard:view` with `holdsFine` (coarse route permission `READ_PORTFOLIO`) unless stated.

| Route | Returns |
|---|---|
| `GET /marketing/dashboards/executive` | KPI cards (see below) |
| `GET /marketing/dashboards/campaigns` | Per-campaign rows: code, name, status, risk, brand, channel-plan count, creative revision count, latest approval decision, readiness gates passed/total (reuse existing readiness logic used by `CampaignReadinessBoard`'s API) |
| `GET /marketing/dashboards/approvals` | Pending by object type, age buckets (<24h, 1–3d, >3d), average hours to decision over the last 30 days, rejection ratio, oldest 10 pending |
| `GET /marketing/dashboards/workload` | Items per owner/requester: pending approvals requested, campaigns created, overdue approvals (>72h). Include `tasksSource:'NOT_AVAILABLE_UNTIL_E37'` |
| `GET /marketing/dashboards/ai-usage` | Runs by agent and status, daily estimated cost for 30 days, verified billed total, unverified count. Requires `budget:view` (coarse `READ_AUDIT`) |

The executive KPI cards are:
- campaigns by status;
- approvals pending/overdue;
- publication intents by status (`simulated:true`);
- AI runs succeeded/failed/needs-intervention in the last 7 days;
- AI estimated vs verified billed cost for the month;
- open incidents;
- unread notifications for the caller;
- upcoming moments in the next 30 days (query `countries`, `industries` optional).

Rules for every response:
- Each response carries `organizationId`, `asOf`, and `source` per widget naming the owning service.
- Simulated data carries `simulated:true`.
- Validate query parameters: `from`/`to` YYYY-MM-DD, at most 366 days; `brandId` `/^[A-Za-z0-9_-]{1,128}$/`; countries ISO-2; industries known.
- No cross-tenant caching.

### 2. Saved layouts
- Tenant table `DashboardLayout` (organizationId, userId, dashboardId, widgets Json, shared Boolean, version, timestamps):
  - `@@unique([organizationId,userId,dashboardId])`;
  - migration with ENABLE + FORCE RLS and tenant policies.
- Routes:
  - `GET /marketing/dashboards/layouts` returns my layouts plus the shared defaults;
  - `POST /marketing/dashboards/layouts` saves my own (`dashboard:view`, coarse `READ_PORTFOLIO`);
  - `POST /marketing/dashboards/layouts/shared` saves the tenant default (`dashboard:manage`, coarse `MANAGE_CAMPAIGN`).
- Optimistic `expectedVersion`; audit every save.
- Widgets: `{id, type:'kpi'|'bar'|'line'|'table'|'list', source:'executive'|'campaigns'|'approvals'|'workload'|'ai-usage', field, title}`, validated against a fixed catalog in `apps/api/src/dashboard-widgets.ts`. Maximum 24 widgets.

### 3. Web: `apps/web/src/features/dashboards/`
- `DashboardsHome.tsx` (default export `({session})`): tabs Executive · Campaigns · Approvals · Workload · AI usage (hide AI usage without `budget:view`).
  - KPI cards, bar and line charts, sortable tables, a date-range picker and a brand filter.
  - "Simulated" badges where flagged.
  - Empty and error states.
  - Customize mode: add/remove/reorder widgets, then save to my layout (or the shared default with `dashboard:manage`).
- `charts.tsx`: inline SVG bar and line charts written by you (no dependency), each with `<title>`, `aria-label` and a visually hidden data table fallback.
- Pure logic (formatting, bucketing, scaling, layout validation and reordering) in `apps/web/src/lib/dashboards.ts` with vitest tests.
- Do NOT edit `apps/web/src/app/page.tsx` or anything under `apps/web/src/app/app/` (Claude registers the tab).

### 4. Inventories
Add every route to `permissionForMarketingRoute`, the BFF allowlist (`dashboards` resource with exact paths and methods) and both route-inventory tests. Increase the counts by exactly your route count and add explicit `toContainEqual` lines. The current totals on the base branch are API 206 and BFF 202.

## Tests (required)
- Service unit tests with mocked Prisma: empty tenant, mixed data, `simulated` labelling, estimated ≠ billed, permission denial (viewer has no `budget:view`).
- Layout validation and optimistic-concurrency tests.
- PostgreSQL integration test (`*.integration.test.ts`, same style as `apps/api/src/postgres-notifications-reports.integration.test.ts`): tenant B never sees tenant A aggregates or layouts; a viewer cannot save a shared layout.

## Done when
- `pnpm -r typecheck` and `pnpm -r test` pass locally (with a local Postgres if available: `MARKETING_DB_INTEGRATION=1`).
- **You commit, push the branch to GitHub, and open PR `C2: dashboards` against `main`**, listing routes, the migration, tests run and known limits. Work that is not pushed cannot be reviewed or merged.
