# Handoff Report — `spec_miner_survey_3` (Test & Constraint Spec Miner)

**Handoff Type:** Hard (Step 0 Survey complete)  
**Primary Specification Artifact:** `/home/antigravity/Ashour158/medsol-ai-marketing-os/.agents/teamwork/spec_miner_survey_3/constraints_and_tests.md`

---

## 1. Observation

1. **Git Working Tree Baseline (`git status --short`, `git diff --stat`, `git log -n 3`):**
   - Branch `main`, HEAD `70a212c` (`Merge pull request #237`).
   - 15 tracked files modified (+1,238 / -220 lines) + 2 untracked web files (`apps/web/src/lib/workspace-journey.ts`, `apps/web/src/lib/workspace-journey.test.ts`): Sanctuary design tokens/CSS (`apps/web/src/app/design-system.css`), 6-journey shell (`workspace-shell.tsx`), `home-tab.tsx`, `tab-content.tsx` (`ReleaseAcceptanceView`), `onboarding/page.tsx`, `DashboardsHome.tsx` + `charts.tsx` + `lib/dashboards.ts`, `CompanySetup.tsx`, and `packages/contracts/src/pilot-messages.ts`.
2. **Baseline Unit & Route Tests Executed (`pnpm --filter @medsol/contracts test && pnpm --filter @medsol/web test`):**
   - `@medsol/contracts`: **32 test files passed, 178 tests passed** (16 `src/*.test.ts` + 16 compiled `dist/*.test.js`).
   - `@medsol/web`: **65 test files passed, 247 tests passed** (pure `.ts` Vitest tests; zero JSX tests).
   - Route inventory locks verified in `apps/api/src/r3u-route-authorization-matrix.test.ts:34` (**643** API routes) and `apps/web/src/app/api/marketing/[...path]/route.test.ts:78` (**634** BFF-forwarded routes).
3. **52-Tab Contract & Mounting Audit (`packages/contracts/src/workspace-tabs.ts`, `feature-tabs.tsx`, `tab-content.tsx`):**
   - Exactly **52** tabs in `WORKSPACE_TABS`; 41 in `FEATURE_TABS`, 12 cases in `tab-content.tsx` (1 overlap: `calendar` in `FEATURE_TABS` shadows `case "calendar"` in `tab-content.tsx`), **0 uncovered tabs**.
   - 5 locked tabs (`home`, `inbox`, `users`, `settings`, `tab-management`); 1 default-disabled tab (`acceptance`, `defaultEnabled: false`, so 51 tabs appear in default admin nav); 4 `BRAND_SCOPED_TAB_IDS` (`campaigns`, `content`, `approvals`, `inbox`).
4. **LIVE K5-3 REGRESSION Found in Uncommitted Baseline:**
   - `apps/web/e2e/k5-launch-acceptance.pw.ts:133` asserts:
     `await expect(page.locator('section[role=alert]')).toContainText("You don't have access");`
   - Uncommitted `apps/web/src/app/app/workspace-shell.tsx:233–234` changed the `FORBIDDEN` alert body to `<p className="alpha-subtle">Requires <code>{access.permission}</code>.</p>`, removing `"You don't have access"`.
5. **Playwright E2E Suite & VM Readiness Audit:**
   - **11 Playwright specs** across **9 configs** in `apps/web/`:
     - 2 `/app/*` + `/onboarding` specs: `k5-launch-acceptance.pw.ts` (6 serial tests including `K5-6` full-tab crawl asserting `.alpha-content` and `.alpha-content :is(h2,h3)`) and `k5-pilot-onboarding.pw.ts` (exact labels/buttons/status messages on `/onboarding` and `/app/company`).
     - 9 `/` Legacy Command Center specs (`marketing-journey.pw.ts`, `r3w-chaos-recovery.pw.ts`, `r3y-real-stack.pw.ts`, `t1d-oidc-login.pw.ts`, `t1e-operator-staging.pw.ts`, `t1f-signed-operator-journey.pw.ts`, `t3c-offline-dag-operator.pw.ts`, `t3d-signed-knowledge-dag.pw.ts`, `t4a-offline-creative-iteration.pw.ts`).
   - VM readiness observed:
     - `pnpm --filter @medsol/web exec playwright --version` → `Version 1.65.1`
     - `PLAYWRIGHT_BROWSERS_PATH=/opt/ms-playwright` with `/opt/ms-playwright/chromium-1255/chrome-linux64/chrome` installed
     - `/usr/bin/google-chrome` (`CHROME_EXECUTABLE`) installed
     - `docker info --format '{{.ServerVersion}}'` → `29.10.0` running; native PostgreSQL not installed.
6. **CSP & Blueprint v2.6 Constraints Observed:**
   - `apps/web/next.config.ts` and `infra/pilot/Caddyfile` enforce `default-src 'self'`, `font-src 'self' data:`, `img-src 'self' data: blob:`, `connect-src 'self'`.
   - `tsconfig.base.json` enforces `"strict": true`, `"exactOptionalPropertyTypes": true`, `"noUncheckedIndexedAccess": true`.
   - `docs/blueprint-v2/MASTER_BLUEPRINT.md` Part XII (v2.6) governs workspace language (`lang`/`dir`), tab-owned help links, honest status/maturity labeling, and bounded usage counts.

---

## 2. Logic Chain

1. **Why `K5-3` will fail immediately if unfixed:** Observation 4 shows `k5-launch-acceptance.pw.ts:133` checks `section[role=alert]` for `"You don't have access"`, which was stripped in uncommitted `workspace-shell.tsx:233–234`. Restoring that phrase in `workspace-shell.tsx` restores K5-3 compliance with zero UX regression.
2. **Why `*-studio.tsx` edits carry dual-surface risk:** Observation 5 shows 9 Playwright suites exercise `/` Command Center, which shares ~10 `apps/web/src/app/*-studio.tsx` components plus `CampaignPublicationStudio` (`features/social/SocialPublishing.tsx`) with `/app/[tab]`. Styling them via CSS classes or additive wrappers is safe, whereas renaming button text, ARIA labels, `<summary>` headings, or `role="status"`/`role="alert"` copy will break legacy Playwright suites.
3. **Why K5-1 / K5-5 / K5-6 dictate exact shell & heading invariants:** Observation 5 shows K5 requires `<nav aria-label="Workspaces">`, open default sidebar groups exposing exact link names (`Dashboards`, `Settings`, `Audit trail`, `Users & roles`, `Approval rules`, `Integrations`), `.alpha-content` wrapper class, specific heading regexes on 16 tabs, exact level-2 heading/labels/statuses on `/app/company`, and at least one visible `<h2>` or `<h3>` inside `.alpha-content` on every single enabled tab.
4. **Why zero external fonts/CDNs and pure-`.ts` unit tests are hard constraints:** Observation 6 shows strict CSP (`default-src 'self'`) is enforced in both Next headers and K5 Caddyfile proxy, and Vitest runs without JSX transform (`AGENTS.md`).
5. **Why both mock and real-stack Playwright E2E verification are feasible in this VM:** Observation 5 shows Playwright 1.65.1 + Chromium 1255 + Docker 29.10.0 are all ready. R3-V/R3-W (`pnpm --filter @medsol/web test:browser`) runs out-of-the-box without Postgres, and K5 real-stack (`playwright.k5-launch.config.ts`) can be booted locally using an ephemeral Docker Postgres container (mirroring `.github/workflows/ci.yml` lines 167–210) or supplemented with a fast `/app/*` UX/visual regression suite covering all 52 tabs in Light, Dark, Arabic RTL, and 390px mobile viewports.

---

## 3. Caveats

- **Read-only survey:** No builds (`pnpm --filter @medsol/web build`), `pnpm -r typecheck`, API tests (`apps/api`), or Playwright runs were executed beyond verifying `@medsol/contracts` and `@medsol/web` Vitest suites.
- **API tests & Prisma:** Did not run `apps/api` tests because this redesign is UI/UX-scoped and touches no Prisma schemas or API routes.
- **`TabManagement` vs Sanctuary ordering mismatch:** Noted in `constraints_and_tests.md` Edge Case #4 — `groupTabsByJourney()` in `workspace-journey.ts:96` sorts by hardcoded `TAB_ORDER` instead of `t.order`, overriding admin custom tab order saved in `TabManagement`. The UX/frontend team should decide whether to honor `t.order` within each journey and align `TabManagement` grouping with the 6 journeys (while keeping `groupTabs()` in `workspace-shell.ts` intact for `workspace-shell.test.ts`).

---

## 4. Conclusion & Recommendations for the Redesign + E2E Testing Track

### Mandatory Guardrails for UX & Frontend Tracks
1. **Fix the K5-3 regression immediately** in `apps/web/src/app/app/workspace-shell.tsx:233–234` by restoring `"You don't have access"` inside `<section className="alpha-card" role="alert">`.
2. **Preserve all K5 selector contracts** (see `constraints_and_tests.md` §5.2): `<nav aria-label="Workspaces">`, `<details open>` sidebar groups, `.alpha-content` container, visible `<h2>`/`<h3>` on all 52 tabs, exact K5-1/K5-2/K5-5 headings, and exact K5-pilot labels/buttons/status texts on `/onboarding` and `/app/company`.
3. **Do NOT mutate `WORKSPACE_TABS` IDs, `TabGroup` union, `BRAND_SCOPED_TAB_IDS`, locked tabs, `labelAr`, `helpHref`, or API/BFF routes.** Keep the 6 Sanctuary journeys in `workspace-journey.ts`.
4. **Do NOT break shared `*-studio.tsx` accessible names/labels/status strings** used by `/` Command Center Playwright suites; apply Sanctuary styling via `design-system.css` and non-breaking wrappers.
5. **Respect CSP, RTL, Dark Mode, and `exactOptionalPropertyTypes`:** Zero external CDN/font URLs, zero new runtime deps, logical CSS properties for Arabic RTL, full dark-mode token coverage, and pure `.ts` helpers in `apps/web/src/lib/` for Vitest coverage.

### Recommendations for the E2E Testing Track
1. **Run `pnpm --filter @medsol/web test:browser` (R3-V/R3-W, 51 tests)** after every major batch touching shared studios or global CSS — requires zero Postgres setup and catches any `/` Command Center or `*-studio.tsx` regressions immediately.
2. **Run full K5 real-stack (`playwright.k5-launch.config.ts` + `MARKETING_K5_PILOT=1`) via ephemeral Docker Postgres** (Docker 29.10.0 + Chromium 1255 are ready in VM; follow `.github/workflows/ci.yml` lines 167–210 to seed `marketing_r3y_runtime` non-BYPASSRLS role and run `r3y-local-oidc.mjs`). Use `K5_SCREENSHOT_DIR` to capture full-page screenshots for visual review!
3. **Add a dedicated 52-tab Sanctuary UX E2E verification spec** (or extend K5-6 verification) that asserts across all 51+1 tabs:
   - Zero `/api/*` 5xx and zero `pageerror` / console errors
   - Visible `h2`/`h3` inside `.alpha-content`
   - Zero horizontal overflow (`scrollWidth <= innerWidth + 2`) at desktop (1440px) AND mobile (390×844)
   - Light mode, Dark mode (`data-theme="dark"`), and Arabic RTL (`dir="rtl"`) layout integrity
   - Honest status badges (`Beta` / `Simulation` / `Internal data`) intact on non-LIVE tabs
   - Command palette (`⌘K`) navigation, journey ribbon, and viewer RBAC denial (`K5-3`).

---

## 5. Verification Method

Independently verify every finding in this handoff with:
```bash
cd /home/antigravity/Ashour158/medsol-ai-marketing-os
git status --short && git diff --stat
pnpm --filter './packages/**' build
pnpm --filter @medsol/contracts test
pnpm --filter @medsol/web test
pnpm --filter @medsol/web typecheck
pnpm --filter @medsol/web build
pnpm --filter @medsol/web test:browser
```
And inspect directly:
- K5-3 regression: `apps/web/e2e/k5-launch-acceptance.pw.ts:133` vs `apps/web/src/app/app/workspace-shell.tsx:233-234`
- 52-tab registry & tests: `packages/contracts/src/workspace-tabs.ts`, `launch-contracts.test.ts`, `build24-catalog.test.ts`, `apps/web/src/lib/workspace-journey.test.ts`
- Route matrices: `apps/api/src/r3u-route-authorization-matrix.test.ts:34` (643) and `apps/web/src/app/api/marketing/[...path]/route.test.ts:78` (634)
- CSP policy: `apps/web/next.config.ts` and `infra/pilot/Caddyfile`
- Full spec: `/home/antigravity/Ashour158/medsol-ai-marketing-os/.agents/teamwork/spec_miner_survey_3/constraints_and_tests.md`
