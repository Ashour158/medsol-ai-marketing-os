# Sanctuary 52-Tab UX Redesign & K5 Real-Stack E2E Test Infrastructure (`TEST_INFRA.md`)

> **Owner:** E2E Testing Track (`e2e_orch_1`)  
> **Scope:** Opaque-box, requirement-driven 4-tier Playwright E2E suite covering all **52 canonical workspace tabs** across the 6 Sanctuary journeys + repeatable real-stack K5 Docker PostgreSQL runner.  
> **References:** `PROJECT.md`, `.agents/teamwork/ORIGINAL_REQUEST.md`, `.agents/teamwork/expert_ux_designer_survey_2/ux_architecture_blueprint.md`, `.agents/teamwork/spec_miner_survey_3/constraints_and_tests.md`, `AGENTS.md`.

---

## 1. Feature Inventory (Mapped to Test Tiers)

All **52 / 52 canonical workspace tabs** (`packages/contracts/src/workspace-tabs.ts`), the Sanctuary workspace shell, RBAC/brand-scoping, Dark/Light/RTL/Mobile parity, CSP enforcement, and K5 real-stack acceptance are mapped below:

| Journey | Tone | Tabs Covered | Primary Tiers |
|---|---|---|---|
| **01 Today** | Emerald (`#1D6B59`) | `home`, `dashboards`, `inbox`, `tasks`, `support` (5) | Tier 1, 2, 3, 4 |
| **02 Strategy & Plan** | Warm Ochre (`#C2842A`) | `company`, `goals`, `budget`, `campaigns`, `strategy`, `journey`, `calendar`, `events`, `field`, `engagements` (10) | Tier 1, 2, 3, 4 |
| **03 Create & Review** | Sage Teal (`#2A8276`) | `brand`, `templates`, `content`, `creative`, `collateral`, `media`, `motion`, `localization`, `ugc`, `compliance` (10) | Tier 1, 2, 3, 4 |
| **04 Approve & Publish** | Terracotta Coral (`#C86548`) | `approvals`, `readiness`, `social`, `community`, `email`, `ads`, `web`, `leads` (8) | Tier 1, 2, 3, 4 |
| **05 Measure & Insights** | Dusty Slate (`#4C648B`) | `performance`, `reports`, `trends`, `market-intelligence`, `knowledge` (5) | Tier 1, 2, 3, 4 |
| **06 AI & Governance** | Botanical Plum (`#625484`) | `agents`, `workforce`, `workflows`, `blueprints`, `users`, `rules`, `settings`, `integrations`, `tab-management`, `configuration`, `audit`, `quality`, `operations`, `acceptance` (14) | Tier 1, 2, 3, 4 |
| **Shell, Security & IA** | Cross-cutting | 6-journey `<nav aria-label="Workspaces">`, `⌘K` search, Light/Dark (`data-theme="dark"`), Arabic RTL (`dir="rtl"`), Mobile 390×844, Viewer RBAC (`K5-3`), Brand-Scoped 4-tab allowlist, `acceptance` default-disabled toggle, strict CSP (`default-src 'self'`), Honest-Status badges, Sanctuary static TSX hygiene | Tier 1, 2, 3, 4 |
| **Real-Stack K5 Acceptance** | Full Nest + Postgres + OIDC | `k5-launch-acceptance.pw.ts` (K5-1 through K5-6) + `MARKETING_K5_PILOT=1 k5-pilot-onboarding.pw.ts` with non-BYPASSRLS `marketing_r3y_runtime` role & FORCE RLS proof | K5 Docker Harness |

---

## 2. Test Architecture

### 2.1 Zero-Collision Sanctuary Loopback Topology (`playwright.sanctuary.config.ts`)
Strictly disjoint from existing `test:browser` (`:3209 / :3100 / :3443`) and K5 real-stack (`:3210 / :3215 / :3216 / :3100 / :3443`):

| Component | Command | Port / URL | Purpose |
|---|---|---|---|
| **Mock Upstream** | `node e2e/fixtures/sanctuary-workspace-upstream.mjs` | `http://127.0.0.1:3219` (`/__health`, `/readyz`, `/__reset`, `/__state`) | Deterministic stateful JSON API covering all `/marketing/*` endpoints hit by all 52 tabs + `/onboarding`, supporting multi-persona bearer tokens (`admin`, `viewer`, `brand-scoped`, `reviewer`) and tracking any unmatched routes. |
| **Next.js App + BFF** | `pnpm exec next start --hostname 127.0.0.1 --port 3110` | `http://127.0.0.1:3110` | Real production Next.js server & BFF allowlist (`MARKETING_API_INTERNAL_URL=http://127.0.0.1:3219`, `MARKETING_PUBLIC_ORIGIN=https://127.0.0.1:3453`, `MARKETING_SESSION_SECRET` shared JWE key). |
| **HTTPS Loopback Proxy + Pilot CSP** | `node e2e/fixtures/sanctuary-workspace-upstream.mjs --https-proxy` | `https://127.0.0.1:3453` -> `http://127.0.0.1:3110` | Self-signed ephemeral TLS cert via `openssl` (cleaned up on exit) + `infra/pilot/Caddyfile` `Content-Security-Policy` (`MARKETING_K5_PILOT_CSP=1`). Required because read-only `local-https-proxy.mjs` hardcodes `:3443 -> :3100`. |

### 2.2 Zero-Modification Multi-Persona BFF Auth
Tests mint real encrypted `__Host-medsol_session` JWE cookies using `seal()` from `apps/web/src/lib/marketing-auth.ts` and inject them via `page.context().addCookies(...)` over `https://127.0.0.1:3453`:
- **Org Admin (`sanctuary-admin-token`):** Full `PERMISSION_CATALOG` (74 permissions), sees 51 default-enabled tabs (52 when `acceptance` enabled in layout).
- **Viewer (`sanctuary-viewer-token`):** Exact `viewer` role template (25 view permissions), denied `/app/settings`, `/app/users`, `/app/audit`, `/app/rules`, `/app/tab-management`.
- **Brand-Scoped (`sanctuary-brand-token`):** `brandScope: ["brand-sanctuary-1"]`, restricted to exact 4 `BRAND_SCOPED_TAB_IDS` (`approvals`, `campaigns`, `content`, `inbox`).
- **Reviewer (`sanctuary-reviewer-token`):** Distinct `userId` for maker ≠ checker verification.

### 2.3 Real-Stack K5 Docker PostgreSQL Runner (`scripts/e2e/run-k5-docker.mjs`)
Mirrors `.github/workflows/ci.yml` locally on a Docker-enabled host without requiring host `psql` or `pg_isready`:
1. Launches ephemeral `postgres:16` on `127.0.0.1:5432:5432` (`marketing_test` / `marketing_test_password` / `marketing_test`).
2. Polls readiness via `docker exec <cid> pg_isready`.
3. Generates ephemeral loopback JWKS certs at `/tmp/medsol-r3y-jwks/{key,cert}.pem`.
4. Runs `prisma generate`, `prisma migrate deploy`, creates non-BYPASSRLS `marketing_r3y_runtime` role with grants via `docker exec -i <cid> psql`, and seeds fixtures (`node apps/api/e2e/fixtures/r3y-seed.mjs`).
5. Verifies non-BYPASSRLS attributes (`marketing_r3y_runtime|false|false|false|false`) and FORCE RLS tenant counts (`0` unset / `3` tenant-a / `1` tenant-b).
6. Builds `@medsol/packages`, `@medsol/api`, and `@medsol/web` serialized with `flock /tmp/medsol-web-build.lock`.
7. Strips live provider secrets (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `MARKETING_ENTRA_CLIENT_SECRET`, `META_ACCESS_TOKEN`) and executes:
   - `playwright.k5-launch.config.ts` (`k5-launch-acceptance.pw.ts`)
   - `MARKETING_K5_PILOT=1` `playwright.k5-launch.config.ts` (`k5-pilot-onboarding.pw.ts`)
8. Guaranteed cleanup trap (`EXIT`, `SIGINT`, `SIGTERM`) removes container & `/tmp/medsol-r3y-jwks`.
9. Supports `--dry-run`, `--check-postgres`, `--skip-build`, and `--only=launch|pilot`.

---

## 3. Four-Tier Opaque-Box Test Suite Specification

| Tier | Spec File | Focus & Assertions |
|---|---|---|
| **Tier 1** | `apps/web/e2e/sanctuary-tier1-features.pw.ts` | **Feature Coverage (All 52 Tabs):** All 51 default-enabled tabs + `acceptance` (after layout toggle) load cleanly; `.alpha-content` visible; `.alpha-content :is(h2,h3)` visible within 8s; all **16 exact K5 heading regex contracts** satisfied; K5-1 admin nav links immediately visible; zero `/api/*` 5xx; zero unmatched mock 404s; zero `pageerror`; zero console errors; Sanctuary journey ribbon + contextual next-step chip rendered; honest-status indicators visible on all `SIMULATION` (10) and `INTERNAL` (2) tabs. |
| **Tier 2** | `apps/web/e2e/sanctuary-tier2-boundaries.pw.ts` | **Boundaries & Corner Cases:** Light & Dark (`data-theme="dark"`) computed-color audit across all 6 journeys catching hardcoded light/white surfaces (`rgb(255,255,255)` / `#f8fafc` / `#eef2f8`) in dark mode; Arabic RTL (`dir="rtl"`, `lang="ar"`) via settings locale switch + zero horizontal overflow + mirrored `.sanc-dir-icon` arrows; Mobile `390×844` `scrollWidth <= 392` across representative tabs in all 6 journeys; Viewer RBAC denial `K5-3` (`section[role=alert]` contains `"You don't have access"`); Brand-scoped 4-tab restriction (`approvals`, `campaigns`, `content`, `inbox`) + redirect from disallowed routes; `⌘K` search edge cases (empty quick-jumps, Arabic `"الموافقات"`, >80 chars returning empty, ArrowDown+Enter navigation); `acceptance` default-disabled toggle; strict CSP header (`default-src 'self'`) on `/api/health`. |
| **Tier 3** | `apps/web/e2e/sanctuary-tier3-interactions.pw.ts` | **Cross-Feature Pairwise Interactions:** Contextual journey handoff chains across all 6 journeys; `SubTabPills` switching across composite tabs (1+ per journey) + direct `/app/goals#quarterly-objectives` hash auto-selection; `ActionDrawer` open & close lifecycle; `TabManagement` 6-journey layout edit/save & reload persistence; sidebar filter auto-expand & Collapse all / Expand all toggle. |
| **Tier 4** | `apps/web/e2e/sanctuary-tier4-scenarios.pw.ts` | **Real-World End-User Scenarios & Static Hygiene:** 3 multi-tab end-to-end user journeys + automated Sanctuary static TSX hygiene audit across `apps/web/src/app/app/**`, `apps/web/src/features/**`, `apps/web/src/components/sanctuary/**`, and all 19 shared `apps/web/src/app/*-studio.tsx` files mounted in `/app/*`. |

---

## 4. Tier 4 Real-World End-User Scenarios

1. **Scenario A — Marketer Campaign Launch Flow (Journeys 01 → 02 → 03 → 04 → 05):**
   - Starts on `/app/home`, navigates via contextual next-step/nav to `/app/company` (verifies exact K5-pilot `<h2>Company setup</h2>`, edits/saves draft -> submits for approval -> approves version), moves to `/app/goals#quarterly-objectives`, reviews `/app/campaigns` and `/app/content`, checks `/app/approvals` and `/app/readiness`, inspects `/app/social` (honest-status simulation badge), and finishes on `/app/dashboards` (switches across dashboard views).
2. **Scenario B — Admin Governance & Workspace Navigation Config (Journey 06):**
   - Navigates `/app/tab-management` (verifies 6-journey grouping), enables default-disabled `acceptance` tab, saves layout, reloads page, verifies `/app/acceptance` renders with `PageHero` & checklist, visits `/app/users`, `/app/settings`, `/app/integrations`, and `/app/audit` cleanly with zero errors.
3. **Scenario C — Arabic Executive RTL & Dark-Mode Review:**
   - Switches workspace locale to Arabic (`ar`) and theme to Dark (`data-theme="dark"`), verifies `html[dir="rtl"][lang="ar"]`, traverses `/app/home`, `/app/dashboards`, `/app/approvals`, `/app/budget`, `/app/reports`, `/app/settings`, asserting mirrored arrows, zero horizontal overflow, dark computed surfaces, and Arabic localized labels (`الموافقات`, `اليوم`, `لوحات البيانات` / localized headings).
4. **Scenario D — Automated Sanctuary Static Hygiene Audit (All Mounted Workspace TSX):**
   - **H1:** 0 undefined `.ws-panel` class references across all 4 workspace TSX scopes.
   - **H2:** 0 hardcoded light-only hex colors in inline `style={{...}}` / UI SVG attributes (respecting documented allowlist: CSS token files, form default values, artwork canvas raster generator, dynamic variables).
   - **H3:** 0 physical RTL CSS properties (`marginLeft`, `marginRight`, `paddingLeft`, `paddingRight`, `borderLeft`, `borderRight`, `textAlign: "left"|"right"`, `align="left"|"right"`).
   - **H4:** 0 internal tranche codes (`R3-H`, `R3-I`, `R2 publication sandbox`) in visible `/app/[tab]` headings/summaries (while preserving `aria-label` attributes required by legacy `/` suites like `t1f`).
   - **H5:** Concise copy ceiling on redesigned hero subtitles (`<= 12` words) and zero boilerplate `"No live posting, email sending"` intro paragraphs.

---

## 5. Coverage Thresholds & Execution Commands

### Coverage Thresholds (Required for M6 Final Gate)
- **Workspace Tab Load Coverage:** **52 / 52 (100%)** canonical tabs render `.alpha-content` + visible `h2`/`h3` with `0` HTTP 5xx, `0` unmatched mock 404s, `0` `pageerror`, `0` console errors.
- **K5 Heading & RBAC Contracts:** **16 / 16 (100%)** K5 headings + K5-3 viewer alert + Brand-scoped 4-tab restriction + CSP `default-src 'self'`.
- **Dark Mode, Arabic RTL & Mobile 390px:** **6 / 6 (100%)** journeys covered with `0` hardcoded white surfaces in dark mode and `scrollWidth <= 392`.
- **Static Hygiene:** **0** `.ws-panel`, **0** disallowed light hex, **0** physical RTL properties, **0** visible heading tranche codes.
- **Real-Stack K5 Docker:** **100%** pass on both `k5-launch-acceptance.pw.ts` (6/6) and `k5-pilot-onboarding.pw.ts` (1/1) with verified non-BYPASSRLS FORCE RLS proof (`0 / 3 / 1`).

### Execution Commands
```bash
# Typecheck Sanctuary Playwright config & all 4 tiers (strict + exactOptionalPropertyTypes)
pnpm --filter @medsol/web exec tsc --noEmit --target ES2022 --module ESNext --moduleResolution Bundler --strict --noUncheckedIndexedAccess --exactOptionalPropertyTypes --esModuleInterop --skipLibCheck playwright.sanctuary.config.ts e2e/sanctuary-*.pw.ts

# Build Next.js production bundle (serialized with shared build lock)
flock /tmp/medsol-web-build.lock pnpm --filter @medsol/web build

# Run full 4-tier Sanctuary Playwright suite (disjoint ports :3219 / :3110 / :3453)
pnpm --filter @medsol/web exec playwright test --config playwright.sanctuary.config.ts

# Verify Docker Postgres + non-BYPASSRLS role + RLS proof only
node scripts/e2e/run-k5-docker.mjs --check-postgres

# Run full real-stack K5 Launch Acceptance + K5 Pilot Onboarding in ephemeral Docker Postgres
node scripts/e2e/run-k5-docker.mjs
```
