# E2E Testing Track Scope & Ownership (`e2e_orch_1`)

## Strictly Owned Files (Create / Edit ONLY These)
1. `/home/antigravity/Ashour158/medsol-ai-marketing-os/TEST_INFRA.md`
2. `/home/antigravity/Ashour158/medsol-ai-marketing-os/TEST_READY.md` *(publish ONLY after E2E Track gate PASSES)*
3. `apps/web/e2e/fixtures/sanctuary-workspace-upstream.mjs`
4. `apps/web/playwright.sanctuary.config.ts`
5. `apps/web/e2e/sanctuary-tier1-features.pw.ts`
6. `apps/web/e2e/sanctuary-tier2-boundaries.pw.ts`
7. `apps/web/e2e/sanctuary-tier3-interactions.pw.ts`
8. `apps/web/e2e/sanctuary-tier4-scenarios.pw.ts`
9. `scripts/e2e/run-k5-docker.mjs`

## Strictly Forbidden Paths (NEVER Modify)
- `apps/web/src/**` (owned by M1–M5)
- `apps/api/**`
- `packages/**`
- `prisma/**`
- Existing Playwright specs & configs (`apps/web/e2e/k5-*.pw.ts`, `apps/web/e2e/marketing-journey.pw.ts`, `apps/web/e2e/fixtures/simulated-upstream.mjs`, `apps/web/e2e/fixtures/local-https-proxy.mjs`, `apps/web/playwright.config.ts`, `apps/web/playwright.k5-launch.config.ts`, etc.)
- `package.json` / `pnpm-lock.yaml` (ZERO new runtime or dev npm packages!)

## Deliverable Acceptance Criteria
1. **`sanctuary-workspace-upstream.mjs`**: Deterministic localhost HTTP mock on `:3219` supporting `/__health`, `/__reset`, `/__state`, session switching (admin, viewer, brand-scoped via test header/cookie/route), and realistic JSON payloads for ALL `/api/marketing/*` endpoints hit by all 52 `/app/*` tabs + `/onboarding` so zero mock-caused 404s or 500s occur.
2. **`playwright.sanctuary.config.ts`**: Launches `sanctuary-workspace-upstream.mjs` (`:3219`), `next start -H 127.0.0.1 -p 3110` (configured with `MARKETING_API_BASE_URL=http://127.0.0.1:3219` and auth session secret matching existing BFF cookie minting), and `local-https-proxy.mjs` on `:3453` (`MARKETING_K5_PILOT_CSP=1`). Disjoint ports, zero collision with `test:browser` (`:3209/:3100/:3443`).
3. **4-Tier Opaque-Box Playwright Suite**:
   - **Tier 1 (`sanctuary-tier1-features.pw.ts`)**: All 52 canonical workspace tabs load cleanly (51 default-enabled + `acceptance` after enabling in layout) with `.alpha-content`, visible `h2`/`h3`, exact K5 heading contracts on all 16 K5 tabs, zero `/api/*` 5xx, zero mock 404s, zero `pageerror`, zero console errors, Sanctuary journey ribbon + contextual next-step chip, honest-status badges on simulated/internal tabs.
   - **Tier 2 (`sanctuary-tier2-boundaries.pw.ts`)**: Light & Dark (`data-theme="dark"`) computed-color audit catching hardcoded light/white backgrounds in dark mode; Arabic RTL (`dir="rtl"`) layout + zero horizontal overflow + mirrored directional arrows (`.sanc-dir-icon`); Mobile 390×844 `scrollWidth <= 392` across representative tabs in all 6 journeys; Viewer RBAC denial `K5-3` (`"You don't have access"`); Brand-scoped 4-tab restriction (`approvals`, `campaigns`, `content`, `inbox`); `⌘K` search edge cases (empty, Arabic `"الموافقات"`, >80 chars, keyboard ArrowDown+Enter); `acceptance` default-disabled toggle; strict CSP `default-src 'self'` header check.
   - **Tier 3 (`sanctuary-tier3-interactions.pw.ts`)**: Journey handoff chains across all 6 journeys; `SubTabPills` switching across composite tabs + `#quarterly-objectives` hash navigation; `ActionDrawer` open/close; `TabManagement` 6-journey layout edit/save & reload persistence; sidebar filter auto-expand & collapse/expand toggle.
   - **Tier 4 (`sanctuary-tier4-scenarios.pw.ts`)**: Real-world end-user multi-tab journeys (Marketer Campaign Launch, Admin Governance & Navigation Config, Arabic Executive Review) + automated Sanctuary static hygiene verification test scanning mounted `/app` & `features/**` TSX files asserting 0 undefined `.ws-panel`, 0 hardcoded light-only hex in workspace components, 0 physical `marginLeft`/`paddingLeft`/`borderLeft`/`align="left"`, and concise copy ceiling checks.
4. **`scripts/e2e/run-k5-docker.mjs`**: Ephemeral Docker PostgreSQL runner matching `.github/workflows/ci.yml` (non-BYPASSRLS `marketing_r3y_runtime` role, Prisma migrate deploy, seed fixtures, `flock /tmp/medsol-web-build.lock` around builds, runs `playwright.k5-launch.config.ts` for BOTH `k5-launch-acceptance.pw.ts` and `MARKETING_K5_PILOT=1 k5-pilot-onboarding.pw.ts`, clean container teardown on exit/error/signal, `--dry-run` / `--check-postgres` support for safe verification).
5. **Independent Verification Gate**:
   - TypeScript typecheck (`tsc --noEmit` covering new `.pw.ts` & config) passes cleanly.
   - Live smoke/execution of Sanctuary harness (`sanctuary-workspace-upstream.mjs` + `next start :3110` + `local-https-proxy.mjs :3453`) proves zero mock 404/500 bugs, valid JWE BFF auth, and that every failure (if any on in-progress M1–M5 baseline) is a genuine unimplemented Sanctuary/K5 requirement.
   - Docker Postgres boot & non-BYPASSRLS role setup verified via `scripts/e2e/run-k5-docker.mjs`.
   - 2 Reviewers (`APPROVE`), 2 Challengers (`APPROVE`), 1 Forensic Auditor (`CLEAN`).
