# Constraints, Contracts, Unit Tests & K5 Playwright E2E Specification

**Surveyor:** `spec_miner_survey_3` (Test & Constraint Spec Miner)  
**Repository:** `/home/antigravity/Ashour158/medsol-ai-marketing-os`  
**Git HEAD:** `70a212c` (`main` — Merge pull request #237)  
**Blueprint Authority:** `docs/blueprint-v2/MASTER_BLUEPRINT.md` (v2.6, Part XII governs earlier parts) + `AGENTS.md`

---

## 1. Exact Build, Typecheck, Unit Test & Playwright E2E Commands

### Mandatory Pre-Commit Checks (`AGENTS.md`)
```bash
pnpm install --frozen-lockfile
pnpm exec prisma generate --schema prisma/schema.prisma
pnpm --filter './packages/**' build
pnpm -r typecheck
pnpm -r test
```

> **CRITICAL MONOREPO GOTCHA:** `packages/contracts` compiles test files into `packages/contracts/dist/*.test.js`, and Vitest executes **both** `src/*.test.ts` and `dist/*.test.js` (32 files = 16 src + 16 dist = 178 tests). Always run `pnpm --filter './packages/**' build` after editing `packages/contracts/src/**` before running `pnpm -r test` or `pnpm --filter @medsol/web typecheck`.

### Fast Targeted Verification Commands
| Purpose | Command | Verified Baseline |
|---|---|---|
| Build shared packages (`@medsol/contracts`, etc.) | `pnpm --filter './packages/**' build` | Required before web build/test if contracts change |
| Contracts unit tests | `pnpm --filter @medsol/contracts test` | **32 test files, 178 tests passed** (12.99s) |
| Web Vitest unit & BFF route tests | `pnpm --filter @medsol/web test` | **65 test files, 247 tests passed** (30.20s) |
| Web TypeScript typecheck | `pnpm --filter @medsol/web typecheck` | `tsc --noEmit` (`strict`, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`) |
| Production Next.js web build | `pnpm --filter @medsol/web build` | Required before ANY Playwright browser run (`next start`) |
| API route authorization matrix test | `pnpm --filter @medsol/api exec vitest run src/r3u-route-authorization-matrix.test.ts` | Asserts 643 API routes |
| BFF allowlist & route inventory test | `pnpm --filter @medsol/web exec vitest run src/app/api/marketing/\[...path\]/route.test.ts` | Asserts 634 BFF-forwarded routes |
| R3-V / R3-W browser suite (51 Chromium tests, localhost mock API, NO Postgres required) | `pnpm --filter @medsol/web test:browser` | Runs `playwright.config.ts` (`marketing-journey.pw.ts` + `r3w-chaos-recovery.pw.ts`) |
| K5 Launch Acceptance (6 serial Chromium tests on `/app/*`, requires Nest + non-BYPASSRLS Postgres + loopback JWKS) | `pnpm --filter @medsol/web exec playwright test --config playwright.k5-launch.config.ts` | Runs `e2e/k5-launch-acceptance.pw.ts` |
| K5 Pilot Onboarding (signed-tenant onboarding → `/app/company` → first simulated post) | `MARKETING_K5_PILOT=1 pnpm --filter @medsol/web exec playwright test --config playwright.k5-launch.config.ts` | Runs `e2e/k5-pilot-onboarding.pw.ts` |
| R3-Y Real Stack (19 Chromium tests on `/` Command Center) | `pnpm --filter @medsol/web exec playwright test --config playwright.staging.config.ts` | Runs `e2e/r3y-real-stack.pw.ts` |
| T1D / T1E / T1F / T3C / T3D / T4A (real stack + CI-only gated suites) | `playwright.{disposable-oidc,operator-staging,operator-full-journey,offline-dag-operator,t3d-knowledge,t4a-creative}.config.ts` | T3C, T3D, T4A throw if `CI!=='true'` or `GITHUB_ACTIONS!=='true'` |

---

## 2. Uncommitted Sanctuary Working-Tree Baseline

Git status on `main` (`70a212c`): **15 modified tracked files** (+1,238 / -220 lines) + **2 untracked web source/test files** (+ `.agents/`):

| Status | File | Role in Baseline |
|---|---|---|
| `M` | `apps/web/src/app/design-system.css` (+350/-) | Sanctuary Warm Botanical Editorial tokens (6 tones: emerald/ochre/teal/coral/slate/plum), Light/Dark toggle (`html[data-theme]`), Arabic RTL, `.sanc-*` classes |
| `M` | `apps/web/src/app/app/workspace-shell.tsx` (+196/-) | Collapsible 6-journey sidebar (`<details class="sanc-journey">`), `⌘K` command palette, light/dark toggle, journey breadcrumb & next-step ribbon. **⚠️ CONTAINS LIVE K5-3 REGRESSION (line 233–234)!** |
| `M` | `apps/web/src/app/app/home-tab.tsx` (+151/-) | Sanctuary hero, 3 KPI tiles, 6-step horizontal lifecycle stepper, priorities + upcoming moments split |
| `M` | `apps/web/src/app/app/tab-content.tsx` (+50/-) | Mounts `ReleaseAcceptanceView` for `acceptance` tab; keeps `FEATURE_TABS` + switch dispatch |
| `M` | `apps/web/src/app/app/tab-management.tsx` (+6/-) | Button styling updates (`ui-btn ui-btn-primary`); still renders legacy 8 `GROUP_ORDER` groups |
| `M` | `apps/web/src/app/onboarding/page.tsx` (+14/-) | Sanctuary display heading & tightened copy; preserves `Company name` label & `Create workspace` button |
| `M` | `apps/web/src/features/dashboards/DashboardsHome.tsx` (+406/-) | All 8 required dashboards (`executive`, `campaigns`, `approvals`, `budget`, `workload`, `ai-usage`, `channels`, `custom-kpis`) |
| `M` | `apps/web/src/features/dashboards/charts.tsx` (+107/-) | SVG `BarChart`, `LineChart`, `RingGauge`, `Sparkline`, `StackedBudgetBar` |
| `M` | `apps/web/src/lib/dashboards.ts` (+67) & `dashboards.test.ts` (+47) | `DASHBOARD_VIEWS`, `phaseFunnel`, `approvalHealthPercent`, `utilizationBands`, `smoothLinePath` |
| `M` | `apps/web/src/features/company/CompanySetup.tsx` (+7/-) | Tightened intro copy; preserves `<h2>Company setup</h2>`, exact labels & status messages |
| `M` | `apps/web/src/features/approvals/ApprovalsInbox.tsx` (+2/-) | Minor Sanctuary polish |
| `M` | `apps/web/src/features/campaigns/CampaignsBoard.tsx` (+2/-) | Minor Sanctuary polish |
| `M` | `apps/web/src/features/social/SocialPublishing.tsx` (+2/-) | Minor Sanctuary polish |
| `M` | `packages/contracts/src/pilot-messages.ts` (+51) | Added EN→AR translations for Sanctuary shell/home/dashboard labels |
| `??` | `apps/web/src/lib/workspace-journey.ts` | 6-journey mapping (`JOURNEY_STAGES`), 6-step `LIFECYCLE_STEPS`, `groupTabsByJourney`, `nextLifecycleStep`, `searchWorkspaces`, `resolveThemeMode`, `unmappedWorkspaceTabIds` |
| `??` | `apps/web/src/lib/workspace-journey.test.ts` | 4 tests verifying 100% 52-tab bijection, pinned-first grouping, lifecycle step RBAC safety, bilingual search |

### 🚨 CRITICAL LIVE REGRESSION DISCOVERED IN UNCOMMITTED BASELINE
- **Location:** `apps/web/src/app/app/workspace-shell.tsx:233–234`
- **What broke:** Uncommitted copy-tightening changed the `FORBIDDEN` alert from:
  - Old: `<p>You don't have access to this workspace. It needs the <code>{access.permission}</code> permission. Ask your organization administrator if you need it.</p>`
  - New: `<p className="alpha-subtle">Requires <code>{access.permission}</code>.</p>`
- **Failing E2E Test:** `apps/web/e2e/k5-launch-acceptance.pw.ts:133` (`K5-3`):
  ```ts
  await page.goto('/app/settings');
  await expect(page.locator('section[role=alert]')).toContainText("You don't have access");
  ```
- **Required Fix:** Restore `"You don't have access"` in the `FORBIDDEN` alert `<section role="alert">` (e.g., `"You don't have access. Requires <code>{access.permission}</code>."`).

---

## 3. Contract, Security, CSP & Architectural Invariants

### 3.1 Workspace Tab Registry (`packages/contracts/src/workspace-tabs.ts`)
- **Exact Tab Count:** **52 tabs** in `WORKSPACE_TABS`.
- **Mounting Coverage (verified):** 41 tabs in `apps/web/src/app/app/feature-tabs.tsx` (`FEATURE_TABS`) + 12 cases in `apps/web/src/app/app/tab-content.tsx` (`switch`) with 1 overlap (`calendar` is in `FEATURE_TABS` as `CalendarWorkspace`, shadowing `case "calendar": ObservanceCalendarStudio` in `tab-content.tsx` — `CalendarWorkspace` renders both `EditorialCalendarStudio` and `ObservanceCalendarStudio`). **0 uncovered tabs.**
- **Default-disabled tab:** `acceptance` (`defaultEnabled: false`). Default org-admin layout exposes **51 tabs** in the nav; `acceptance` appears only when enabled in `tab-management`.
- **5 Locked Tabs (`locked: true`, cannot be disabled by `validateTabLayout`):** `home`, `inbox`, `users`, `settings`, `tab-management`.
- **22 Build-24/Close-out Tabs asserted unlocked (`locked: undefined`) in `build24-catalog.test.ts`:** `support`, `company`, `goals`, `events`, `field`, `engagements`, `brand`, `collateral`, `media`, `ugc`, `compliance`, `ads`, `web`, `leads`, `trends`, `workforce`, `configuration`, `quality`, `localization`, `templates`, `blueprints`, `motion`.
- **Brand-Scoped Tab Allowlist (`BRAND_SCOPED_TAB_IDS`):** `['campaigns', 'content', 'approvals', 'inbox']`. Brand-restricted users see ONLY these 4 tabs (`organization.test.ts` & `workspace-journey.test.ts` assert this exact sorted 4-element array).
- **8 Contract Groups (`TabGroup`):** `'Home'|'Plan'|'Create'|'Publish'|'Measure'|'Intelligence'|'Admin'|'Operate'`. `workspace-shell.test.ts:32` asserts `groupTabs()` produces `['Home','Plan']` after `'Pinned'`. Therefore **DO NOT rename or remove `TabGroup` or `groupTabs()`** in contracts or `workspace-shell.ts` — keep the 6 Sanctuary journeys purely in the presentation layer (`workspace-journey.ts`) or preserve backward compatibility with `groupTabs()`.
- **4 Maturity Values (`TabMaturity`):** `'LIVE' | 'BETA' | 'SIMULATION' | 'INTERNAL'`. Honest status is non-negotiable (`AGENTS.md` #8 + Blueprint Part XII).
- **Every tab MUST have:** unique `id` matching `/^[a-z][a-z0-9-]{0,40}$/` (enforced by `[tab]/page.tsx:4`), non-empty `label`, non-empty `labelAr` (asserted in `workspace-language.test.ts:11`), `helpHref` ending with `from=<id>`, valid `requiredPermission` in `PERMISSION_CATALOG`.
- **DO NOT change existing tab `id`s or `path`s (`/app/<id>`):** API `workspace-usage.service.ts`, `workspace-layout.service.ts`, Postgres stored `TabLayout` documents, `safeAppLink()`, and K5 tests all key on exact `tab.id`.

### 3.2 Authorization, Route Matrices & RLS
- **Pure UI redesign must NOT add/remove/rename API or BFF routes** unless explicitly authorized.
- **Route Inventory Counts (locked by tests):**
  - API controller matrix (`apps/api/src/r3u-route-authorization-matrix.test.ts:34`): **643 routes** (`permissionForMarketingRoute` throws on unknown routes; tranche controllers must use `@Controller()` with no prefix and only `@Get`/`@Post`).
  - Web BFF allowlist (`apps/web/src/app/api/marketing/[...path]/route.test.ts:78`): **634 forwarded routes** (excludes `/health*`, `/readyz`, `/marketing/sessions*`, `/marketing/tenancy/onboarding`, `/webhooks/*`).
- **RLS Census Floor (`scripts/quality/rls-census-baseline.mjs`):** Minimum 50 tenant tables, 100% `FORCE ROW LEVEL SECURITY`, 0 uncovered.
- **Server-Side Authorization & Maker ≠ Checker (`AGENTS.md` #3, #6):** Hiding UI is never authorization; UI must disable or hide unauthorized actions cleanly while relying on API 403 enforcement; never allow self-approval.
- **Honest Status & No External Effects (`AGENTS.md` #7, #8):** Simulated/internal workspaces MUST remain explicitly labeled (`Simulation` / `Internal data` / `Beta`, `externalEffectsAuthorized: false` indicators). Never fabricate real reach, ROI, live send counts, or certifications.

### 3.3 Strict Content-Security-Policy (CSP) — ZERO External Assets
Both `apps/web/next.config.ts` and `infra/pilot/Caddyfile` (enforced live in K5 via `local-https-proxy.mjs` with `MARKETING_K5_PILOT_CSP=1` and asserted in `k5-launch-acceptance.pw.ts:14` & `k5-pilot-onboarding.pw.ts:6`) ship:
```text
default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none';
script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self';
media-src 'self' blob:; form-action 'self'; worker-src 'self' blob:
```
- **Consequences for UI Redesign:**
  - **NO Google Fonts, NO external icon/CSS/JS CDNs, NO remote image URLs.**
  - Use system/self-hosted font stacks (`--font`, `--font-display`), inline SVGs, and `data:image/svg+xml` / CSS gradients only.
  - `apps/web/src/app/layout.tsx` loads `./globals.css` then `./design-system.css` (Sanctuary overrides sit at lines 373–720 of `design-system.css`).

### 3.4 TypeScript, Dependencies & Testing Constraints
- **Zero new runtime dependencies (`AGENTS.md`):** `apps/web/package.json` runtime deps are strictly `@medsol/contracts`, `next`, `react`, `react-dom`, `jose`. Never edit `pnpm-lock.yaml` by hand.
- **Strict TypeScript (`tsconfig.base.json`):** `"strict": true`, `"exactOptionalPropertyTypes": true`, `"noUncheckedIndexedAccess": true`.
  - Under `exactOptionalPropertyTypes`, optional props/fields cannot be assigned `undefined` explicitly unless typed `T | undefined`.
  - Under `noUncheckedIndexedAccess`, array indexing returns `T | undefined`.
- **Vitest Cannot Parse JSX (`AGENTS.md`):** All testable web logic MUST live in pure `apps/web/src/lib/*.ts` modules with sibling `*.test.ts` files. Do NOT put `.test.tsx` JSX tests under `apps/web/src/**` (no `@vitejs/plugin-react` / jsdom configured in Vitest).
- **Bilingual EN + Arabic RTL (`MASTER_BLUEPRINT.md` Part XII, lines 2401):** `document.documentElement.lang` and `dir="rtl"|"ltr"` follow user preference; CSS must use logical properties (`margin-inline-*`, `padding-inline-*`, `inset-inline-*`, `border-inline-*`) so RTL layouts never break. Keep `pilotMessage` keys in `packages/contracts/src/pilot-messages.ts` in sync (note `pilot-messages.test.ts` asserts specific EN→AR translations and 8 bilingual pilot guides with exactly 2 steps each).
- **Feature Tab Interface (`AGENTS.md`):** Components mounted in `apps/web/src/app/app/feature-tabs.tsx` export a default component taking `{session}: {session: WorkspaceSession}` and call APIs via `apiJson()` from `apps/web/src/lib/workspace-session.ts`.

---

## 4. Inventory of Contract & Web Unit Tests (Fragile Assertions)

### 4.1 `packages/contracts` (16 source test files → 32 executed suites, 178 tests)
| Test File | What It Tests | Fragile Assertions Relevant to Redesign |
|---|---|---|
| `launch-contracts.test.ts` | `PERMISSION_CATALOG`, `ROLE_TEMPLATES`, `WORKSPACE_TABS`, `validateTabLayout`, `visibleTabs`, `SETTINGS_SCHEMA`, `NOTIFICATION_EVENT_TYPES`, `requiredApprovalSteps` | Unique tab IDs; valid catalog permissions; viewer sees `calendar` & not `settings`/`users`; `settings` is locked (`validateTabLayout` rejects disabling it); `visibleTabs(admin, {version:2,entries:[]})` contains `settings` |
| `build24-catalog.test.ts` | Build-24 & Close-out tabs, role templates, `validateAgentHooks`, `approvals:decide` | Exact 22 tab IDs (`support`, `company`, `goals`, `events`, `field`, `engagements`, `brand`, `collateral`, `media`, `ugc`, `compliance`, `ads`, `web`, `leads`, `trends`, `workforce`, `configuration`, `quality`, `localization`, `templates`, `blueprints`, `motion`) exist in `WORKSPACE_TABS` with `locked === undefined` |
| `pilot-messages.test.ts` | `pilotMessage()` & `pilotHelpGuide()` | Exact Arabic strings for `"Company setup"`, `"Review due"`, `"Today"`, `"Simulated publications"`; exact 8 pilot tabs (`home`, `company`, `campaigns`, `strategy`, `approvals`, `calendar`, `dashboards`, `inbox`) each have `steps` of length **2** and Arabic `title` |
| Other 13 contract tests (`acceptance-records`, `blueprint-v2*`, `closeout-remaining`, `combined-commercial`, `currency`, `disposable-oidc`, `events`, `observance-calendar`, `oidc-tenant`, `staging-oidc`) | Domain/blueprint/OIDC/currency/observance invariants | No UI coupling; `acceptance-records.test.ts` governs `ACCEPTANCE_RECORDS` / `goNoGo()` displayed in `acceptance` tab |

### 4.2 `apps/web` (65 test files, 247 tests)
All 65 test files test pure `.ts` modules (zero JSX/DOM tests). **High-sensitivity files for the 52-tab UX redesign:**

| Test File | Fragile Assertions to Preserve |
|---|---|
| `src/lib/workspace-journey.test.ts` | Every tab in `WORKSPACE_TABS` (52) mapped to **exact 6 journeys** `["today","plan","create","ship","measure","govern"]`; `unmappedWorkspaceTabIds() === []`; `LIFECYCLE_STEPS` length === 6 (`company → campaigns → content → approvals → social → dashboards`); brand-scoped returns `["approvals","campaigns","content","inbox"]`; `searchWorkspaces` matches `"budget"`, `"الموافقات"`, `"governance"` (`audit`), returns `[]` for length > 80; `journeyForTab("acceptance").id === "govern"` |
| `src/lib/workspace-shell.test.ts` | `tabAccess("settings", viewer, defaultTabLayout())` equals `{state:"FORBIDDEN", permission:"settings:view", label:"Settings"}` (**exact label `"Settings"`**); `firstTab(viewer)` === `"home"`; `groupTabs()` puts `"Pinned"` first then `["Home","Plan"]`; `moveTab` / `setTabEnabled` / `renameTab` / `setRolePins` invariants |
| `src/lib/workspace-language.test.ts` | `SHELL_MESSAGES.ar.menu === "القائمة"`; **every** tab in `WORKSPACE_TABS` has `tab.labelAr.length > 0` and `tab.helpHref.endsWith("from=" + tab.id)` |
| `src/lib/workspace-navigation.test.ts` | Legacy `/` Command Center `WORKSPACE_LINKS` unique safe IDs containing `journey`, `agent-brain`, `agent-studio`, `acceptance`; `filterWorkspaceLinks('blueprint')` has length 1 (`blueprint-studio`) |
| `src/lib/dashboards.test.ts` | `DASHBOARD_VIEWS.map(v=>v.id)` equals `['executive','campaigns','approvals','budget','workload','ai-usage','channels','custom-kpis']` (all 8 dashboards); `phaseFunnel` labels `['Proposed','Production','In review','Live','Learned']`; `approvalHealthPercent`, `utilizationBands`, `smoothLinePath` |
| `src/lib/organization.test.ts` | Brand-scoped `visibleTabs()` returns exact 4 IDs `['approvals','campaigns','content','inbox']`; full admin has `> 10` tabs |
| `src/app/api/marketing/[...path]/route.test.ts` | **Exactly 634** API routes forwarded through BFF + explicit `toContainEqual` checks + CSRF/auth/rate-limit checks |
| `src/lib/publish-journey.test.ts`, `k6.test.ts`, `approvals-ui.test.ts`, `x1-work-planning.test.ts`, `x2-events-field.test.ts`, `y3-depth.test.ts`, `y6-rendering.test.ts`, `live-connectors.test.ts`, `ui-format.test.ts`, `notifications-reports.test.ts` | Pure label/status/formatting helpers (e.g. `riskLabel("R3") === "High risk"`, `label("READY_FOR_OWNER")` contains `"not sent"`, `label("IN_REVIEW") === "In review"`, `groupByDay` labels `["Today","Yesterday",...]`). Do not break exported helper return strings without updating both callers and tests. |

---

## 5. Complete Playwright E2E Inventory & Selector Contracts

### 5.1 Dual-Surface Architecture Warning
Playwright tests exercise **TWO distinct Next.js surfaces**:
1. **`/app/[tab]` & `/onboarding` (New 52-Tab Workspace Shell):** Tested by **K5** (`k5-launch-acceptance.pw.ts` & `k5-pilot-onboarding.pw.ts`).
2. **`/` (Legacy Command Center):** Tested by **9 suites** (`marketing-journey`, `r3w-chaos-recovery`, `r3y-real-stack`, `t1d-oidc-login`, `t1e-operator-staging`, `t1f-signed-operator-journey`, `t3c-offline-dag-operator`, `t3d-signed-knowledge-dag`, `t4a-offline-creative-iteration`).

> **⚠️ SHARED COMPONENT TRAP:** Several `apps/web/src/app/*-studio.tsx` components are mounted in **BOTH** `/` (Command Center) **AND** `/app/[tab]` (`tab-content.tsx` / `CalendarWorkspace.tsx`):
> `ObservanceCalendarStudio`, `CreativeGovernanceStudio`, `SyntheticEmailStudio`, `IntegrationGovernanceStudio`, `CampaignReadinessBoard`, `OperationsConsole`, `MarketIntelligenceStudio`, `KnowledgeFabricStudio`, `MemoryGraphStudio`, `PerformanceConsole`, plus `CampaignPublicationStudio` (exported from `features/social/SocialPublishing.tsx` and imported in `apps/web/src/app/page.tsx:10`!).
> **Any redesign edits to `*-studio.tsx` or `CampaignPublicationStudio` MUST preserve all ARIA roles, accessible labels, button names, `<summary>` texts, `role="status"` / `role="alert"` messages, and element IDs asserted by the 9 `/` suites!**

### 5.2 K5 Workspace Shell Selector Contract (`k5-launch-acceptance.pw.ts` & `k5-pilot-onboarding.pw.ts`)

| Test Case | Route | Exact Selector / Assertion (DO NOT BREAK) |
|---|---|---|
| `beforeEach` (both K5 suites) | `/api/health` | Response header `content-security-policy` contains `"default-src 'self'"` |
| `K5-1` | `/app/home` | `getByRole('heading', {name: /Home/}).first()` visible (matches `<h1>Home & daily brief</h1>`) |
| `K5-1`, `K5-3`, `K5-6` | `/app/*` | `getByRole('navigation', {name: 'Workspaces'})` (`<nav aria-label="Workspaces">`) |
| `K5-1` | `/app/home` nav | Visible `getByRole('link', {name: /^<label>/})` for exact labels: **`Dashboards`**, **`Settings`**, **`Audit trail`**, **`Users & roles`**, **`Approval rules`**, **`Integrations`** (all sidebar `<details>` groups MUST be `open` by default for admin so these links are visible!) |
| `K5-1` | `/app/dashboards` | `getByRole('heading', {name: /^Dashboards$/}).first()` visible |
| `K5-1` | `/app/settings` | `getByRole('heading', {name: /Settings center/}).first()` visible |
| `K5-1` | `/app/audit` | `getByRole('heading', {name: /Audit activity/}).first()` visible |
| `K5-1` | `/app/users` | `getByRole('heading', {name: /Users\|users/}).first()` visible |
| `K5-1` | `/app/integrations` | `getByRole('heading', {name: /Integrations\|integration/i}).first()` visible |
| `K5-2` | `/app/calendar` | `getByRole('heading', {name: /Marketing moments\|Calendar\|calendar/i}).first()` visible |
| `K5-2` | `/app/content` | `getByRole('heading', {name: /Content/}).first()` visible |
| `K5-2` | `/app/inbox` | `getByRole('heading', {name: /Inbox\|Notifications/}).first()` visible |
| `K5-2` | `/app/reports` | `getByRole('heading', {name: /Reports/}).first()` visible |
| `K5-3` | `/app/home` (viewer) | Nav links `/^Settings/`, `/^Users & roles/`, `/^Audit trail/`, `/^Approval rules/` must have count `0` |
| `K5-3` | `/app/settings` (viewer) | **`page.locator('section[role=alert]')` MUST contain `"You don't have access"`** *(CURRENTLY BROKEN IN UNCOMMITTED `workspace-shell.tsx:233`!)* |
| `K5-5` | `/app/company` | `getByRole('heading', {name: /Company setup/}).first()` visible |
| `K5-5` | `/app/brand` | `getByRole('heading', {name: /Brand & voice/}).first()` visible |
| `K5-5` | `/app/compliance` | `getByRole('heading', {name: /Regulated review/}).first()` visible |
| `K5-5` | `/app/trends` | `getByRole('heading', {name: /Trends & competitors/}).first()` visible |
| `K5-5` | `/app/quality` | `getByRole('heading', {name: /Quality & safety/}).first()` visible |
| `K5-5` | `/app/agents` | `getByRole('heading', {name: /AI agents and brains/}).first()` visible |
| `K5-6` | ALL visible `/app/*` tabs | 1. `nav.locator('a[href^="/app/"]')` count `> 30` (currently 51 for admin).<br>2. **`page.locator('.alpha-content')`** MUST exist and be visible!<br>3. **`page.locator('.alpha-content :is(h2,h3)').first()`** MUST be visible within 8s on **EVERY SINGLE TAB**!<br>4. Zero HTTP `>= 500` on `/api/*` and zero `pageerror` exceptions across all tabs. |
| `K5-pilot` | `/onboarding` | `getByLabel("Company name")`, `getByRole("button", {name: "Create workspace"})` → redirects to `/app/company` |
| `K5-pilot` | `/app/company` | `getByRole("heading", {name: "Company setup", exact: true, level: 2})`, `getByLabel("Company name", {exact: true})`, `getByLabel("What you do", {exact: true})`, `getByRole("button", {name: "Save draft", exact: true})`, `getByRole("status").filter({hasText: "Draft saved."})`, `getByRole("button", {name: "Submit for approval", exact: true})`, `getByRole("status").filter({hasText: "Sent for approval."})`, `getByRole("button", {name: /^Approve version \d+$/})`, `getByRole("status").filter({hasText: "Approved. Agents now use this version."})` |

### 5.3 Legacy `/` Command Center & Shared Studio Selectors (9 Suites)
| Suite / Config | Tests | Stack Required | Key Shared UI Selectors to Never Break |
|---|---|---|---|
| `marketing-journey.pw.ts` + `r3w-chaos-recovery.pw.ts` (`playwright.config.ts`) | 51 | `simulated-upstream.mjs` (:3209) + `next start` (:3100) + `local-https-proxy.mjs` (:3443) — **NO Postgres!** | `/` heading `'Marketing Command Center'`, `'Load authenticated workspace'`, `'Sign out'`, `'Signed in as ...'`, `#portfolio`, `#approvals`, `summary` `'Integrated Campaign Journey'`, `details[aria-label="Complete offline campaign journey workspace"]`, buttons in `offline-campaign-journey-studio.tsx` & `r3-release-acceptance-studio.tsx` (`'Inspect release gates'`, `'Inspect recovery ledger'`) |
| `r3y-real-stack.pw.ts` (`playwright.staging.config.ts`) | 19 | `r3y-local-oidc.mjs` (:3215/:3216) + compiled Nest `apps/api/dist/main.js` (:3210) + Postgres (:5432) + `next start` (:3100) + `local-https-proxy.mjs` (:3443) | Above + `#market-intelligence` (`'Refresh reviewed market intelligence'`, `'Filter research topic'`, `'Capture filtered watch baseline (1)'`, `'Compare refreshed reviewed evidence'`, `'Export reviewed watch CSV'`), `#conversion-lab`, `summary` `'Campaign-to-Publication Sandbox'`, region `'Human-governed social discussion and crisis triage'` |
| `t1d-oidc-login.pw.ts` (`playwright.disposable-oidc.config.ts`) | 4 | Same as R3-Y | `/api/auth/login` → `/`, `'Load authenticated workspace'`, `'Sign out'` |
| `t1e-operator-staging.pw.ts` (`playwright.operator-staging.config.ts`) | 6 | R3-Y + Staging OIDC env + T1E seed | Region `'Executive overview'`, nav `'Marketing workspaces'`, `#portfolio`, `#agent-brain`, `#identity`, `#workflow-studio`, `#provider-trials`, region `'Visual agent and nervous system map'` (13 `button[aria-pressed]`), region `'R3 Blueprint and Workflow virtual studio'`, region `'Signed offline workflow console'`, region `'Offline team assembly'`, mobile 390×844 `scrollWidth <= 392`! |
| `t1f-signed-operator-journey.pw.ts` (`playwright.operator-full-journey.config.ts`) | 5 | Same as T1E | Region `'R3-H knowledge and learning fabric'`, group `'Structured business discovery · manual source'`, `#readiness-board`, `'Refresh campaign readiness'`, `'Resume campaign'`, `#journey`, `progressbar` `'Evidenced offline campaign milestones'` |
| `t3c-offline-dag-operator.pw.ts` (`playwright.offline-dag-operator.config.ts`) | 4 | Same as T1E + ephemeral Ed25519 key (CI-only guard) | `section[aria-label='Signed offline workflow console']`, table `'Durable offline workflow steps'`, `'Blueprint ID'`, `'Approve step'`, `'Reject step'` |
| `t3d-signed-knowledge-dag.pw.ts` (`playwright.t3d-knowledge.config.ts`) | 3 | Same as T3C (CI-only guard) | Login on `/`, then API calls via BFF |
| `t4a-offline-creative-iteration.pw.ts` (`playwright.t4a-creative.config.ts`) | 2 | Same as T1E (CI-only guard) | `CreativeGovernanceStudio` / `OfflineCampaignJourneyStudio` + region `'Persistent editable design source'` (`persistent-layered-design-studio.tsx`), RTL `dir="rtl"` check for `ar-EG`, SVG/PNG/WebM downloads |

---

## 6. How Playwright Boots & VM Environment Readiness

### 6.1 Two Boot Topologies
1. **Localhost Mock Stack (`playwright.config.ts` — R3-V / R3-W):**
   - Server 1: `node e2e/fixtures/simulated-upstream.mjs` on `http://127.0.0.1:3209` (deterministic mock API; supports `/__health`, `/__reset`, `/__state`, `/__fault`; currently mocks `/` Command Center routes only — does NOT yet mock `/marketing/workspace/layout`, `/marketing/me/permissions`, `/marketing/brief/daily`, etc., needed by `/app/*`).
   - Server 2: `pnpm exec next start --hostname 127.0.0.1 --port 3100` (requires `pnpm --filter @medsol/web build` first).
   - Server 3: `node e2e/fixtures/local-https-proxy.mjs` on `https://127.0.0.1:3443` (generates self-signed cert via `openssl` in OS tmpdir; forwards to `:3100`; injects pilot CSP from `infra/pilot/Caddyfile` when `MARKETING_K5_PILOT_CSP=1`).
2. **Real Stack (`playwright.staging.config.ts` & `playwright.k5-launch.config.ts`):**
   - Server 1: `node ../api/e2e/fixtures/r3y-local-oidc.mjs` (`https://127.0.0.1:3215` JWKS + `http://127.0.0.1:3216` control plane; writes CA cert to `/tmp/medsol-r3y-jwks/cert.pem`).
   - Server 2: `node ../api/dist/main.js` on `http://127.0.0.1:3210` (requires `pnpm --filter @medsol/api build` + running PostgreSQL at `postgresql://marketing_r3y_runtime:r3y_disposable_password@localhost:5432/marketing_test?schema=public` seeded with non-BYPASSRLS role & fixtures).
   - Server 3: `pnpm exec next start --hostname 127.0.0.1 --port 3100`.
   - Server 4: `node e2e/fixtures/local-https-proxy.mjs` on `https://127.0.0.1:3443`.
   - Note: `playwright.k5-launch.config.ts` supports `PW_CHROMIUM_PATH` override if needed, and `K5_SCREENSHOT_DIR` to capture full-page screenshots of every K5 tab!

### 6.2 Verified VM Readiness (Read-Only Probe Results)
| Capability | Status | Observed Evidence |
|---|---|---|
| `@playwright/test` CLI | **READY** | `pnpm --filter @medsol/web exec playwright --version` → `Version 1.65.1` |
| Managed Playwright Chromium | **READY** | `PLAYWRIGHT_BROWSERS_PATH=/opt/ms-playwright`; `/opt/ms-playwright/chromium-1255/chrome-linux64/chrome` + `chromium_headless_shell-1255` installed |
| System Chrome | **READY** | `CHROME_EXECUTABLE=/usr/bin/google-chrome` (`/usr/bin/google-chrome`, `/usr/bin/google-chrome-stable`) |
| Docker Daemon | **READY** | `docker info --format '{{.ServerVersion}}'` → `29.10.0` (can spin up ephemeral Postgres container for real-stack K5 runs if desired!) |
| Native PostgreSQL | **NOT INSTALLED** | `psql`/`pg_isready`/`postgres` absent; port 5432 not listening |
| `openssl` (for `local-https-proxy.mjs`) | Expected present (standard Linux) | Used by `local-https-proxy.mjs` |

---

## 7. Specification Miner Tables

### Features Discovered
| # | Category | Feature | Description | Inputs | Outputs | Error Behavior | Discovered Via |
|---|---|---|---|---|---|---|---|
| 1 | Contracts | `WORKSPACE_TABS` 52-tab registry | Single source of truth for all 52 workspace tabs (`id`, `label`, `labelAr`, `helpHref`, `group`, `path`, `requiredPermission`, `maturity`, `defaultEnabled`, `defaultOrder`, `locked?`, `legacyPanelId?`) | `granted: PermissionId[]`, `layout: TabLayout`, `roleKey?`, `brandScoped?` | `VisibleTab[]` (permission-gated, layout-filtered, pinned first, ordered) | `validateTabLayout` returns `{ok:false, errors}` on unknown/duplicate tab, invalid order/label, or disabling locked tabs (`home`, `inbox`, `users`, `settings`, `tab-management`) | `packages/contracts/src/workspace-tabs.ts`, `launch-contracts.test.ts`, `build24-catalog.test.ts` |
| 2 | Contracts | Brand-scoped tab restriction | Brand-restricted users see strictly `BRAND_SCOPED_TAB_IDS` (`campaigns`, `content`, `approvals`, `inbox`) | `visibleTabs(..., brandScoped=true)` | Filtered `VisibleTab[]` (max 4 tabs); `WorkspaceShell` redirects disallowed `/app/<tab>` to `firstTab()` | Server API enforces brand scope independently | `workspace-tabs.ts:112`, `workspace-shell.tsx:116–119`, `organization.test.ts:29` |
| 3 | Contracts | Bilingual pilot dictionary & guides | `pilotMessage(lang, key)` and `pilotHelpGuide(tab, lang)` provide EN/AR labels and 2-step guides for 8 pilot tabs | `lang: 'en' \| 'ar'`, key / tabId | Localized string (falls back to input key); guide with 2 steps | Unknown key returns key unchanged (prototype-safe); unknown tab returns `undefined` | `packages/contracts/src/pilot-messages.ts`, `pilot-messages.test.ts` |
| 4 | Navigation | Sanctuary 6-journey presentation mapping | Maps all 52 tabs into 6 journeys (`today`, `plan`, `create`, `ship`, `measure`, `govern`) with 6 tones (`emerald`, `ochre`, `teal`, `coral`, `slate`, `plum`), 6-step `LIFECYCLE_STEPS`, `⌘K` search, and light/dark theme persistence | `VisibleTab[]`, `tabId`, search query, theme string | `JourneyGroup[]`, `LifecycleStep \| null`, matching `VisibleTab[]`, `ThemeMode` | Unmapped future tabs fall back to `govern`; queries > 80 chars return `[]`; invalid theme resolves to `'system'` | `apps/web/src/lib/workspace-journey.ts`, `workspace-journey.test.ts` |
| 5 | Shell | `WorkspaceShell` (`/app/[tab]`) | Authenticates via `/api/marketing/me`, `/me/permissions`, `/workspace/preferences`, `/workspace/layout`; renders header, `<nav aria-label="Workspaces">`, `.alpha-content`, journey ribbon, `⌘K` modal, step-up alert, and tab content | `tabId` (sanitized by `[tab]/page.tsx` regex `/^[a-z][a-z0-9-]{0,40}$/`) | Rendered workspace or `FORBIDDEN`/`DISABLED`/`UNKNOWN`/`signed-out`/`busy` state | 401/403 → sign-in card; 429/503 → retry card; `FORBIDDEN` → `<section role="alert">` (must contain `"You don't have access"`) | `apps/web/src/app/app/workspace-shell.tsx`, `k5-launch-acceptance.pw.ts` |
| 6 | Mounting | Dual tab registry (`FEATURE_TABS` + `TabContent` switch) | 41 tabs mounted via `FEATURE_TABS` (`{session}` prop); 11 unique tabs mounted via `TabContent` `switch` (including `home`, `tab-management`, `acceptance`, and legacy studios) | `tab`, `session`, `layout`, `layoutVersion`, `onLayoutSaved` | React subtree inside `.alpha-content` containing at least one visible `h2` or `h3` | Unknown tab renders fallback `<h2>{tab.label}</h2><p>Unavailable.</p>` | `apps/web/src/app/app/feature-tabs.tsx`, `tab-content.tsx` |
| 7 | Security | Strict CSP header policy | `next.config.ts` and `infra/pilot/Caddyfile` enforce `default-src 'self'`, `font-src 'self' data:`, `img-src 'self' data: blob:`, `connect-src 'self'` | All HTTP responses | Strict CSP header (verified in K5 `beforeEach`) | External fonts, scripts, styles, or images are blocked by Chromium CSP | `apps/web/next.config.ts`, `infra/pilot/Caddyfile`, `local-https-proxy.mjs` |
| 8 | Security | Exhaustive API + BFF route matrices | API `permissionForMarketingRoute` covers 643 routes; BFF allowlist forwards 634 routes with encrypted JWE cookie, same-origin CSRF check, and per-IP rate limiting | HTTP `GET`/`POST` to `/api/marketing/*` | Proxied response with server-derived `x-organization-id` | Unlisted route → 404; missing/tampered cookie → 401; bad Origin → 403; unknown API route throws | `apps/api/src/r3u-route-authorization-matrix.test.ts`, `apps/web/src/app/api/marketing/[...path]/route.test.ts` |
| 9 | Dashboards | 8-view Sanctuary Dashboards (`DashboardsHome`) | Renders `executive`, `campaigns`, `approvals`, `budget`, `workload`, `ai-usage`, `channels`, `custom-kpis` with SVG charts and custom widget layout editor | `WorkspaceSession`, filters (`from`, `to`, `brandId`) | KPI cards, funnel, budget bars, SLA table, E16 connector status cards (`OFF`/`READY`/`LIVE`), custom layout save | Permission-gated (`dashboard:view`, `budget:view`, `dashboard:manage`, etc.); missing data rendered as `Unavailable` / `—`, never fabricated as `0` | `apps/web/src/features/dashboards/DashboardsHome.tsx`, `charts.tsx`, `lib/dashboards.ts`, `lib/dashboards.test.ts` |
| 10 | E2E Testing | K5 Launch Acceptance & Pilot Onboarding | Full-stack Playwright verification of admin, manager, viewer, cross-tenant denial, Build-24 K6 screens, all visible tabs crawl (`K5-6`), and first-admin onboarding → simulated post | `playwright.k5-launch.config.ts` (`MARKETING_K5_PILOT=0\|1`) | `k5-playwright-report/k5-results.json` & `k5-pilot-report/k5-results.json` | Fails on any `/api/` 5xx, any `pageerror`, any missing `h2`/`h3` in `.alpha-content`, or any selector/permission mismatch | `apps/web/e2e/k5-launch-acceptance.pw.ts`, `k5-pilot-onboarding.pw.ts` |
| 11 | E2E Testing | R3-V/W & R3-Y/T1D–T4A Command Center Suites | 96+ Chromium tests across 9 specs verifying `/` Command Center, shared `*-studio.tsx` components, chaos recovery, OIDC PKCE, maker-checker, DAGs, knowledge revocation, and creative revisioning | `playwright.config.ts` (mock) + 7 real-stack configs | HTML/JSON Playwright reports + CI evidence manifests | CI evidence scripts reject forged, skipped, flaky, or retried cases (`retries: 0`) | `apps/web/e2e/*.pw.ts`, `.github/workflows/ci.yml` |
| 12 | Admin UX | Tabs & Navigation Management (`TabManagement`) | Org admins enable/disable non-locked tabs, rename labels (2–40 chars), reorder tabs, and pin up to 8 tabs per role | `TabLayout`, `expectedVersion` | `POST /api/marketing/workspace/layout` | Version conflict / invalid layout blocked; locked tabs disabled from toggling off | `apps/web/src/app/app/tab-management.tsx`, `lib/workspace-shell.ts` |

### Edge Cases
| # | Feature | Input | Observed Behavior |
|---|---|---|---|
| 1 | `K5-3` Forbidden Tab Alert (**LIVE BUG**) | Viewer visits `/app/settings` on uncommitted Sanctuary baseline | `workspace-shell.tsx:233–234` renders `Requires settings:view.` WITHOUT `"You don't have access"`. `k5-launch-acceptance.pw.ts:133` **WILL FAIL** until `"You don't have access"` is restored! |
| 2 | `K5-6` All-Tabs Crawl | Admin navigates to all 51 default-enabled tabs in `nav.locator('a[href^="/app/"]')` | Asserts `.alpha-content` is visible AND `.alpha-content :is(h2,h3)` first match is visible within 8s. Any tab that only renders `<h1>`, `<h4>`, or loads indefinitely without an `h2`/`h3` fails `K5-6`. |
| 3 | Sidebar Collapsible Journeys vs `K5-1` | Admin opens `/app/home` | `K5-1` checks `nav.getByRole('link', {name: /^Dashboards/})` etc. are **immediately visible** without clicking a `<summary>`. Therefore `<details class="sanc-journey" open>` MUST remain `open` by default (or at least for groups containing those 6 links). |
| 4 | Admin Custom Tab Order vs Sanctuary `groupTabsByJourney` | Admin reorders tabs in `TabManagement` (`moveTab`) | `groupTabsByJourney` (`workspace-journey.ts:96`) hard-sorts by `TAB_ORDER` instead of `t.order`, ignoring org-level admin ordering within a journey. Also `TabManagement` still displays the 8 legacy `GROUP_ORDER` headings instead of the 6 journeys. |
| 5 | Shadowed `calendar` switch case | `tab.id === 'calendar'` | `FEATURE_TABS.calendar` (`CalendarWorkspace`) runs before `tab-content.tsx:73` (`case "calendar": ObservanceCalendarStudio`), making line 73 dead code. (`CalendarWorkspace` already embeds `ObservanceCalendarStudio` under its second tab.) |
| 6 | Default-disabled `acceptance` tab | `defaultTabLayout()` | `acceptance` has `defaultEnabled: false`, so admin sees 51 tabs by default and 52 only when toggled on in `tab-management`. `workspace-journey.ts` still maps `acceptance` to `govern` (asserted in `workspace-journey.test.ts:48`). |
| 7 | `packages/contracts` Vitest double-run | Editing `packages/contracts/src/*.ts` without rebuilding | `pnpm --filter @medsol/contracts test` runs both `src/*.test.ts` and stale `dist/*.test.js` (32 suites). Always run `pnpm --filter './packages/**' build` first! |
| 8 | Mobile 390px horizontal overflow | Viewport `{width: 390, height: 844}` | `t1e-operator-staging.pw.ts:78` asserts `document.documentElement.scrollWidth <= 392`. All redesigned tabs should maintain zero horizontal page overflow at 390px (wrap tables in `.ui-table-wrap` with `overflow-x: auto`). |
| 9 | Shared `*-studio.tsx` & `CampaignPublicationStudio` edits | Redesigning `/app/creative`, `/app/email`, `/app/social`, `/app/integrations`, `/app/knowledge`, `/app/readiness`, `/app/operations`, `/app/market-intelligence`, `/app/performance` | These tabs render legacy studio components ALSO rendered on `/` and asserted by 9 Playwright suites (`r3w`, `r3y`, `t1e`, `t1f`, `t3c`, `t4a`). Changing button labels, `<summary>` texts, `aria-label`s, or status strings in those studio files can break legacy suites. |
| 10 | Arabic RTL & Dark Mode Contrast | `html[dir="rtl"]` and `html[data-theme="dark"]` | Hardcoded `margin-left` / `border-left` or light hex colors (`#fff`, `#f8fafc`, `#172b40`) inside legacy `*-studio.tsx` inline styles clash with Sanctuary dark theme and flip improperly in RTL. |
| 11 | Strict CSP vs External Fonts/Icons | Any `<link href="https://fonts.googleapis.com/...">` or remote `<img>` | Blocked by `default-src 'self'` / `font-src 'self' data:` in both `next.config.ts` and `infra/pilot/Caddyfile`. |
| 12 | `simulated-upstream.mjs` Coverage Gap for `/app/*` | Running Playwright against `simulated-upstream.mjs` for `/app/*` | `simulated-upstream.mjs` only stubs `/` Command Center routes (~30 endpoints), NOT `/marketing/me/permissions`, `/marketing/workspace/layout`, `/marketing/workspace/preferences`, `/marketing/dashboards/*`, etc. E2E testing of all 52 `/app/*` tabs locally requires either (a) Docker Postgres + compiled Nest (`playwright.k5-launch.config.ts`) or (b) a dedicated `/app/*` mock fixture for visual/UX Playwright regression tests. |
