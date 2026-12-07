# Explorer 3 Handoff — K5 CI / Docker Runner, Sanctuary Static Hygiene Rules & Tier 1–4 Mapping

**Explorer:** `iter1_explorer_k5_ci_and_hygiene`  
**Track:** `e2e_orch_1`  
**Repository:** `/home/antigravity/Ashour158/medsol-ai-marketing-os`  
**Mode:** Strictly read-only repository inspection + VM environment probe.

---

## 1. Exact K5 Real-Stack CI Blueprint & `scripts/e2e/run-k5-docker.mjs` Specification

### 1.1 Exact PostgreSQL & Non-BYPASSRLS Runtime Role Setup (from `.github/workflows/ci.yml`)
- **Docker Image:** `postgres:16` (`.github/workflows/ci.yml:40`)
- **Admin/Migration Credentials:** (`.github/workflows/ci.yml:42-44, 53`)
  - `POSTGRES_USER=marketing_test`
  - `POSTGRES_PASSWORD=marketing_test_password`
  - `POSTGRES_DB=marketing_test`
  - Admin `DATABASE_URL`: `postgresql://marketing_test:marketing_test_password@localhost:5432/marketing_test?schema=public`
- **CRITICAL PORT CONSTRAINT — Host Port MUST Be `5432`:**
  - `apps/web/playwright.staging.config.ts:53` (inherited by `playwright.k5-launch.config.ts:2-8`) hardcodes:
    `DATABASE_URL: 'postgresql://marketing_r3y_runtime:r3y_disposable_password@localhost:5432/marketing_test?schema=public'`
  - `apps/api/e2e/fixtures/r3y-seed.mjs:13-14` and `apps/api/e2e/fixtures/r3y-local-oidc.mjs:19` validate `url.hostname === 'localhost' && url.pathname === '/marketing_test' && url.username === 'marketing_test'`.
  - Because `playwright.staging.config.ts`, `playwright.k5-launch.config.ts`, `r3y-seed.mjs`, and `r3y-local-oidc.mjs` are **strictly read-only**, `scripts/e2e/run-k5-docker.mjs` MUST map `-p 127.0.0.1:5432:5432` (default `5432`, failing fast with a clear diagnostic if `5432` is already bound unless `--pg-port` is explicitly overridden for `--check-postgres` mode).
- **Exact Non-BYPASSRLS Runtime Role SQL** (`.github/workflows/ci.yml:178-182`):
  ```sql
  CREATE ROLE marketing_r3y_runtime LOGIN PASSWORD 'r3y_disposable_password' NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
  GRANT CONNECT ON DATABASE marketing_test TO marketing_r3y_runtime;
  GRANT USAGE ON SCHEMA public TO marketing_r3y_runtime;
  GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO marketing_r3y_runtime;
  GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO marketing_r3y_runtime;
  ```
- **Runtime Role & RLS Verification Query** (mirrors `scripts/quality/r3y-runtime-role-proof.mjs:30-44`):
  1. Connect as `marketing_r3y_runtime`:
     `SELECT current_user || '|' || rolsuper::text || '|' || rolbypassrls::text || '|' || rolcreaterole::text || '|' || rolcreatedb::text FROM pg_roles WHERE rolname=current_user;`
     → MUST equal `marketing_r3y_runtime|false|false|false|false`.
  2. No tenant context: `SELECT COUNT(*) FROM public."User";` → MUST equal `0`.
  3. With `set_config('app.marketing_tenant_id','r3y-tenant-a',true)` → `User` count MUST equal `3` (`r3y-stage-admin`, `r3y-stage-reviewer`, `r3y-stage-viewer`).
  4. With `set_config('app.marketing_tenant_id','r3y-tenant-b',true)` → `User` count MUST equal `1` (`r3y-stage-foreign`).

### 1.2 Exact TLS Cert, Migration, Seed, Build & Playwright Sequence
1. **TLS Loopback JWKS Certs** (`.github/workflows/ci.yml:173-175`, required by `apps/api/e2e/fixtures/r3y-local-oidc.mjs:48,80` & `playwright.staging.config.ts:51,60`):
   ```bash
   mkdir -p /tmp/medsol-r3y-jwks
   openssl req -x509 -newkey rsa:2048 -nodes \
     -keyout /tmp/medsol-r3y-jwks/key.pem \
     -out /tmp/medsol-r3y-jwks/cert.pem \
     -days 1 -subj '/CN=localhost' \
     -addext 'subjectAltName=DNS:localhost,IP:127.0.0.1'
   chmod 600 /tmp/medsol-r3y-jwks/key.pem
   ```
2. **Prisma Generate & Workspace Packages Build** (wrapped in `flock`):
   ```bash
   pnpm exec prisma generate --schema prisma/schema.prisma
   flock /tmp/medsol-web-build.lock pnpm --filter './packages/**' build
   ```
3. **Apply Migrations** (`.github/workflows/ci.yml:93`):
   ```bash
   DATABASE_URL="postgresql://marketing_test:marketing_test_password@localhost:5432/marketing_test?schema=public" \
     pnpm exec prisma migrate deploy --schema prisma/schema.prisma
   ```
4. **Create `marketing_r3y_runtime` Role** (run AFTER `prisma migrate deploy` so `GRANT ... ON ALL TABLES IN SCHEMA public` covers every migrated table — critical ordering!).
   - **VM GOTCHA:** `psql` and `pg_isready` are **NOT installed on the host VM**. Therefore `run-k5-docker.mjs` MUST execute both readiness polling (`docker exec <cid> pg_isready -U marketing_test -d marketing_test`) and SQL (`docker exec -i <cid> psql -X -v ON_ERROR_STOP=1 -U marketing_test -d marketing_test` with SQL piped via stdin) **inside the Docker container**.
5. **Seed Disposable R3-Y Fixtures** (`.github/workflows/ci.yml:184`, `apps/api/e2e/fixtures/r3y-seed.mjs:8-15`):
   - Command: `node apps/api/e2e/fixtures/r3y-seed.mjs`
   - Required env vars (strictly guarded at `r3y-seed.mjs:8-15`):
     - `CI=true`
     - `GITHUB_ACTIONS=true`
     - `MARKETING_R3Y_STAGING_CI_ONLY=1`
     - `MARKETING_DB_INTEGRATION=1`
     - `DATABASE_URL=postgresql://marketing_test:marketing_test_password@localhost:5432/marketing_test?schema=public`
   - Seeds: `r3y-tenant-a` (3 users: `r3y-stage-admin`, `r3y-stage-reviewer`, `r3y-stage-viewer`; brand `r3y-stage-brand`; product `r3y-alpha-product`; approved BrandMasterRevision v1) + `r3y-tenant-b` (1 user: `r3y-stage-foreign`).
6. **Build Nest API & Next Web** (`.github/workflows/ci.yml:147, 167`, wrapped in `flock` per `BRIEFING.md:27-28`):
   ```bash
   flock /tmp/medsol-web-build.lock pnpm --filter @medsol/api build
   flock /tmp/medsol-web-build.lock pnpm --filter @medsol/web build
   ```
7. **Run K5 Playwright Suites Sequentially** (`.github/workflows/ci.yml:205-210`, `apps/web/playwright.k5-launch.config.ts:5-23`):
   - **Mandatory Env Vars for BOTH runs** (required by `r3y-local-oidc.mjs:13-29`):
     - `CI=true`
     - `GITHUB_ACTIONS=true`
     - `MARKETING_R3Y_STAGING_CI_ONLY=1`
     - `MARKETING_DISPOSABLE_OIDC_CI_ONLY=1`
     - `MARKETING_DB_INTEGRATION=1`
     - `DATABASE_URL=postgresql://marketing_test:marketing_test_password@localhost:5432/marketing_test?schema=public`
     - `PLAYWRIGHT_BROWSERS_PATH=/opt/ms-playwright` (preserve if set, default `/opt/ms-playwright`)
   - **Mandatory Env Strip** (`r3y-local-oidc.mjs:21-24` throws `R3Y_FIXTURE_BLOCKED` if ANY of these are truthy):
     - Delete `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `MARKETING_ENTRA_CLIENT_SECRET`, `META_ACCESS_TOKEN`.
   - **Run (a) — K5 Launch Acceptance (`k5-launch-acceptance.pw.ts` — 6 serial tests):**
     - `MARKETING_K5_PILOT` unset/deleted.
     - `pnpm --filter @medsol/web exec playwright test --config playwright.k5-launch.config.ts`
     - Output: `apps/web/k5-playwright-report/k5-results.json`, `apps/web/k5-test-results/`.
   - **Run (b) — K5 Pilot Onboarding (`k5-pilot-onboarding.pw.ts` — 1 full-stack onboarding-to-post test):**
     - Same env + `MARKETING_K5_PILOT=1` (`playwright.k5-launch.config.ts:12-17` automatically injects `MARKETING_TENANT_RESOLUTION_MODE='SIGNED_OIDC_CLAIM'`, `MARKETING_BOOTSTRAP_ORGANIZATION_ID=''`, `MARKETING_SELF_SERVE_ONBOARDING_ENABLED='true'`, and `MARKETING_K5_PILOT_CSP='1'`).
     - `pnpm --filter @medsol/web exec playwright test --config playwright.k5-launch.config.ts`
     - Output: `apps/web/k5-pilot-report/k5-results.json`, `apps/web/k5-pilot-test-results/`.
   - *Note on sequential ordering:* Running (a) then (b) on the same freshly seeded container matches CI exactly (`k5-pilot-onboarding.pw.ts` creates a brand-new tenant `k5-pilot-company` with `pilotOwner` + `pilotReviewer`, disjoint from `r3y-tenant-a`).

### 1.3 Verified VM Docker & Environment Probe Results
- **Docker Engine:** `Docker version 29.10.0, build fdd4b8e` — daemon running and accessible.
- **Cached Images:** Empty (`docker images` lists 0 images — first run will pull `postgres:16`, or use cached image on subsequent runs; `run-k5-docker.mjs` should check `docker image inspect postgres:16` and log clearly if pulling).
- **Running/Stopped Containers:** Empty (`docker ps -a` lists 0 containers).
- **Port 5432 Status:** Completely FREE (`ss -ltnp` shows only `127.0.0.53:53` & `127.0.0.54:53`).
- **Host CLI Tools:** `/usr/bin/openssl`, `/usr/bin/flock`, `/opt/nvm/current/bin/node`, `/opt/nvm/current/bin/pnpm` present. `psql` and `pg_isready` are **absent** (must run via `docker exec`).
- **Recommended `run-k5-docker.mjs` CLI Flags & Teardown Design:**
  - Unique container name: `medsol-k5-pg-${process.pid}` (avoid collisions with stale containers).
  - Pre-flight check: verify ports `5432`, `3100`, `3210`, `3215`, `3216`, `3443` are free before booting.
  - Flags: `--dry-run` (prints full plan & verifies prerequisites without launching Docker/Playwright), `--check-postgres` (boots container, runs `migrate deploy`, creates `marketing_r3y_runtime`, runs `r3y-seed.mjs`, verifies non-BYPASSRLS + tenant RLS counts `0 / 3 / 1`, tears down cleanly), `--skip-build` (skip API/Web builds when already built), `--only=launch|pilot`.
  - Trap teardown on `EXIT`, `SIGINT`, `SIGTERM`, and uncaught exceptions: `docker rm -f <container>` + `rm -rf /tmp/medsol-r3y-jwks` (idempotent, synchronous cleanup on `exit`).

### 1.4 ⚠️ CRITICAL HARNESS FINDING FOR `playwright.sanctuary.config.ts` (`local-https-proxy.mjs`)
- **`apps/web/e2e/fixtures/local-https-proxy.mjs` lines 22–35 HARDCODE port `3100` (upstream) and port `3443` (listen)** — it does NOT read port env vars!
- Because `apps/web/e2e/fixtures/local-https-proxy.mjs` is strictly **read-only** (`SCOPE.md:19`), `playwright.sanctuary.config.ts` **CANNOT** spawn `local-https-proxy.mjs` directly to proxy `:3453 -> :3110`!
- **Clean Solution within Strict Ownership (`SCOPE.md:3-12`):** Add a `--https-proxy` mode (or dual-server startup flag) inside our owned `apps/web/e2e/fixtures/sanctuary-workspace-upstream.mjs` that generates an ephemeral self-signed TLS cert in `os.tmpdir()` via `openssl`, reads `Content-Security-Policy` from `infra/pilot/Caddyfile` when `MARKETING_K5_PILOT_CSP=1`, listens on `https://127.0.0.1:3453`, and forwards to `http://127.0.0.1:3110` (with `host: '127.0.0.1:3453'`, `x-forwarded-proto: 'https'`). Then `playwright.sanctuary.config.ts` launches:
  1. `node e2e/fixtures/sanctuary-workspace-upstream.mjs` (`http://127.0.0.1:3219/__health`)
  2. `pnpm exec next start --hostname 127.0.0.1 --port 3110` (`http://127.0.0.1:3110`, with `MARKETING_API_INTERNAL_URL=http://127.0.0.1:3219`)
  3. `node e2e/fixtures/sanctuary-workspace-upstream.mjs --https-proxy` (`https://127.0.0.1:3453`, with `MARKETING_K5_PILOT_CSP=1`)
  - Also note the env var name used by `apps/web`: `playwright.staging.config.ts:59` uses **`MARKETING_API_INTERNAL_URL`** (NOT `MARKETING_API_BASE_URL` — double-check with Explorer 1's BFF trace!).

---

## 2. Tier-4 Sanctuary Static Hygiene Verification Specification (`sanctuary-tier4-scenarios.pw.ts`)

### 2.1 Exact Scoped TSX File Inventory for All 52 Workspace Tabs
Static hygiene scans MUST cover **all 4 directory/file scopes** belonging to `/app/[tab]` (and NEVER scan unrelated legacy-only `/` files like `alpha-brain-map.tsx` or `offline-dag-graph-editor.tsx` that aren't mounted in `/app/*`):

1. **Workspace Shell & Routing (`apps/web/src/app/app/**/*.tsx` — 7 files):**
   - `feature-tabs.tsx`, `home-tab.tsx`, `page.tsx`, `tab-content.tsx`, `tab-management.tsx`, `[tab]/page.tsx`, `workspace-shell.tsx`
2. **All Feature Modules (`apps/web/src/features/**/*.tsx` — 118 files across 36 feature directories):**
   - Mounted via `FEATURE_TABS` (`feature-tabs.tsx:121-174`, 41 tabs) and `TabContent` (`tab-content.tsx:18-24, 70-82`, 11 unique tabs + `calendar` overlap).
   - Note: `features/knowledge/KnowledgeStudio.tsx` IS mounted (imported by `DocumentVault.tsx:10`), so every single file under `apps/web/src/features/**/*.tsx` is in scope.
3. **Shared Sanctuary Primitives (`apps/web/src/components/sanctuary/**/*.tsx`):**
   - Dynamically globbed if directory exists (created by M1 Wave 1).
4. **Exact 19 Shared `apps/web/src/app/*.tsx` Studios Mounted Inside `/app/*`:**
   - Directly imported by `apps/web/src/app/app/tab-content.tsx:5-14`:
     1. `observance-calendar-studio.tsx` (`calendar`)
     2. `creative-governance-studio.tsx` (`creative`)
     3. `synthetic-email-studio.tsx` (`email`)
     4. `integration-governance-studio.tsx` (`integrations`)
     5. `campaign-readiness-board.tsx` (`readiness`)
     6. `operations-console.tsx` (`operations`)
     7. `market-intelligence-studio.tsx` (`market-intelligence`)
     8. `knowledge-fabric-studio.tsx` (`knowledge`)
     9. `memory-graph-studio.tsx` (`knowledge`)
     10. `performance-console.tsx` (`performance` + imported by `operations-console.tsx:3`)
   - Transitively imported by `features/campaigns/*`, `features/social/*`, `performance-console.tsx`, `offline-campaign-journey-studio.tsx`:
     11. `editorial-calendar-studio.tsx` (`CalendarWorkspace.tsx:6`, `SocialPublishing.tsx:13`)
     12. `social-discussion-triage-lab.tsx` (`CommunityWorkspace.tsx:3`, `SocialPublishing.tsx:12`)
     13. `offline-campaign-journey-studio.tsx` (`JourneyWorkspace.tsx:4`)
     14. `persistent-layered-design-studio.tsx` (`offline-campaign-journey-studio.tsx:3`)
     15. `synthetic-channel-plan-studio.tsx` (`offline-campaign-journey-studio.tsx:4`)
     16. `offline-revenue-scenario-studio.tsx` (`performance-console.tsx:7`)
     17. `synthetic-conversion-lab.tsx` (`performance-console.tsx:8`)
     18. `synthetic-experiment-studio.tsx` (`performance-console.tsx:9`)
     19. `synthetic-pricing-studio.tsx` (`performance-console.tsx:10`)

### 2.2 Exact Static Hygiene Rules, False-Positive Exceptions & Current Baseline Counts

| Rule ID | Check Description | Exact Pattern / AST-Safe Regex | Legitimate Exceptions (ZERO False Positives) | Current Unredesigned Baseline Count |
|---|---|---|---|---|
| **H1** | Zero undefined `.ws-panel` class references (`.ws-panel` is NOT defined anywhere in `globals.css` or `design-system.css`) | `/\bws-panel\b/` across all 4 TSX scopes | None | **6 files** (`AiWorkforce.tsx:22`, `WebsiteMaintenance.tsx:9`, `AdvertisingMonitor.tsx:17`, `KnowledgeDocuments.tsx:10`, `EducationJourneys.tsx:11`, `LeadsPipeline.tsx:14`) |
| **H2** | Zero hardcoded light-only hex colors in inline `style={{...}}`, module-level CSS style constants, or UI SVG `fill`/`stroke` attributes | Scan lines matching inline style/SVG UI contexts: `(?:style=\{\{[^}]*|(?:background|color|border|borderTop|borderBottom|borderInlineStart|borderBlockStart|accentColor|fill|stroke)\s*[:=]\s*["'\`][^"'\`]*)#(?:fff(?:fff)?|f8fafc|eef2f8|eef2f7|fafcff|f1f5f9|fef3c7|e2e8f0|dbe4ed|d1d5db|cbd5e1|ccd|fca5a5|124d83|145287|172b40|0f172a|334155|475569|64748b|075985|b91c1c|9b1c1c|a11b30|b3261e|7f1d1d|166534|15803d|047857|087c83|92400e|b45309|8a4b00|1d4ed8|2563eb|7c3aed|52667b)\b/i` | **Allowlist (never flag):**<br>1. `design-system.css` & `globals.css` (CSS token definitions)<br>2. Form default `value="#..."` / `??'#...'` props (`BrandClaimPolicy.tsx:51`, `ContentLifecyclePanel.tsx:54-55`)<br>3. User-editable artwork color state defaults (`useState("#124d83")` in `offline-campaign-journey-studio.tsx:121`, `accent:"#124d83"` in `persistent-layered-design-studio.tsx:18`)<br>4. HTML5 offscreen `<canvas>` artwork generator (`context.fillStyle = ...` in `offline-campaign-journey-studio.tsx:71-86`)<br>5. Dynamic data swatches (`background: c.hex`, `background: c` — NOT literal hex)<br>*(Note: `charts.tsx` already uses 100% `var(--tone-*)` / `var(--surface)` / `var(--ink)` and needs NO exception!)* | **~240 lines** across 10 `features/**` files (`BrandVoice.tsx:67`, `BriefIntake.tsx:38,42`, `TrendsCompetitors.tsx:27,47`, `WorkflowCanvas.tsx:32,43,49,52,61,62`, `QualitySafety.tsx:11,40`, `ReportsCenter.tsx:76,82`, `MlrRounds.tsx:26,64,78`, `RegulatedReview.tsx:44`, `BrainWiring.tsx:19`) + 18 of 19 shared `app/*-studio.tsx` files |
| **H3** | Zero physical RTL properties in workspace TSX (must use logical `marginInlineStart`/`marginInlineEnd`/`paddingInlineStart`/`paddingInlineEnd`/`borderInlineStart`/`borderInlineEnd`/`textAlign:"start"|"end"`) | `/\b(marginLeft|marginRight|paddingLeft|paddingRight|borderLeft|borderRight)\b\|textAlign\s*:\s*["'](left\|right)["']\|align=["'](left\|right)["']/` | None in TSX (CSS `design-system.css` handles RTL mirroring via `html[dir="rtl"]` rules) | **35 lines**: 7 in `app/app` + `features/**` (`tab-management.tsx:31,36,44`, `BriefIntake.tsx:42`, `ReportsCenter.tsx:89`, `MlrRounds.tsx:29`, `RegulatedReview.tsx:68,74`) + 28 across 10 shared `app/*-studio.tsx` files |
| **H4** | Zero internal tranche-code leakage in visible `/app/[tab]` headings & summaries (`R3-H`, `R3-I`, `R2 publication sandbox`) | Check **visible heading/summary elements** (`/<(h[1-4]|summary)\b[^>]*>[^<]*(R3-H\|R3-I\|R2 publication sandbox)/i`) + runtime DOM check on `/app/knowledge` and `/app/social` headings (`h2`, `h3`, `summary`) | **DO NOT flag `aria-label` attributes** on shared studios (`knowledge-fabric-studio.tsx:75` `aria-label="R3-H knowledge and learning fabric"` is asserted by legacy `/` test `t1f-signed-operator-journey.pw.ts`!). Only forbid tranche codes in visible heading/summary text! | **3 current occurrences** (`knowledge-fabric-studio.tsx:78` `<h3>R3-H · ...</h3>`, `memory-graph-studio.tsx:78` `<h3>R3-I · ...</h3>`, `SocialPublishing.tsx:114` `aria-label="R2 publication sandbox..."` — heading/summary text check keeps T1F safe) |
| **H5** | Concise copy ceiling (no verbose 25+ word intro paragraphs directly under page headings) | Runtime Playwright assertion on representative redesigned tabs: `.sanc-page-hero-sub` (and `.ui-lead` in `.ui-page-head`) word count `<= 12` words (UX Blueprint target: ≤ 8–10 words), and no introductory `<p>` immediately following top `<h2>` containing `"No live posting, email sending"` or exceeding 25 words | Excludes `<p role="alert">`, `<p role="status">`, tooltips (`title` / `aria-label`), and user-entered record descriptions | Currently fails on unredesigned tabs (`tab-management.tsx:28` = 44 words, `BrandVoice.tsx:38` = 28 words, `WorkflowStudio.tsx:55` = 31 words, etc.) |

---

## 3. Exact Tier 1–4 Requirement Mapping

### 3.1 Exact 52-Tab Maturity Breakdown (`packages/contracts/src/workspace-tabs.ts:25-78`)
- **`LIVE` (20 tabs — no simulation/beta pill required):**
  `home`, `dashboards`, `inbox`, `calendar`, `campaigns`, `strategy`, `content`, `creative`, `approvals`, `readiness`, `agents`, `market-intelligence`, `knowledge`, `users`, `rules`, `settings`, `tab-management`, `audit`, `operations`, `acceptance` *(note: `acceptance` has `defaultEnabled: false`)*.
- **`BETA` (20 tabs — displays `Beta` / `تجريبي` pill in shell):**
  `tasks`, `support`, `budget`, `company`, `goals`, `events`, `field`, `engagements`, `brand`, `collateral`, `media`, `motion`, `ugc`, `localization`, `templates`, `compliance`, `trends`, `workforce`, `configuration`, `quality`.
- **`SIMULATION` (10 tabs — displays `Simulation` / `Simulated — no external send` / `محاكاة` honest-status indicator):**
  `journey`, `social`, `email`, `ads`, `web`, `leads`, `community`, `workflows`, `blueprints`, `integrations`.
- **`INTERNAL` (2 tabs — displays `Internal` / `Internal records only` / `سجلات داخلية فقط` honest-status indicator):**
  `performance`, `reports`.
- **Total:** `20 + 20 + 10 + 2 = 52` tabs.
- **Locked tabs (5, cannot be disabled):** `home`, `inbox`, `users`, `settings`, `tab-management`.
- **Default-disabled tab (1):** `acceptance` (51 tabs visible by default for org-admin; 52 once enabled in `tab-management`).
- **Brand-scoped allowlist (`BRAND_SCOPED_TAB_IDS`, 4 tabs):** `approvals`, `campaigns`, `content`, `inbox`.

### 3.2 Exact 16 K5 Heading Contracts (`k5-launch-acceptance.pw.ts` & `k5-pilot-onboarding.pw.ts`)
Tier 1 (`sanctuary-tier1-features.pw.ts`) MUST verify EVERY ONE of these 16 exact heading contracts (in addition to `.alpha-content :is(h2,h3)` visible on all 52 tabs):

| # | Tab ID | Exact K5 Heading Selector | Source Line |
| :-: | :--- | :--- | :--- |
| 1 | `home` | `getByRole('heading', { name: /Home/ }).first()` | `k5-launch-acceptance.pw.ts:62` |
| 2 | `dashboards` | `getByRole('heading', { name: /^Dashboards$/ }).first()` | `k5-launch-acceptance.pw.ts:66` |
| 3 | `settings` | `getByRole('heading', { name: /Settings center/ }).first()` | `k5-launch-acceptance.pw.ts:72` |
| 4 | `audit` | `getByRole('heading', { name: /Audit activity/ }).first()` | `k5-launch-acceptance.pw.ts:83` |
| 5 | `users` | `getByRole('heading', { name: /Users\|users/ }).first()` | `k5-launch-acceptance.pw.ts:90` |
| 6 | `integrations` | `getByRole('heading', { name: /Integrations\|integration/i }).first()` | `k5-launch-acceptance.pw.ts:93` |
| 7 | `calendar` | `getByRole('heading', { name: /Marketing moments\|Calendar\|calendar/i }).first()` | `k5-launch-acceptance.pw.ts:103` |
| 8 | `content` | `getByRole('heading', { name: /Content/ }).first()` | `k5-launch-acceptance.pw.ts:114` |
| 9 | `inbox` | `getByRole('heading', { name: /Inbox\|Notifications/ }).first()` | `k5-launch-acceptance.pw.ts:115` |
| 10 | `reports` | `getByRole('heading', { name: /Reports/ }).first()` | `k5-launch-acceptance.pw.ts:119` |
| 11 | `company` | `getByRole('heading', { name: /Company setup/ }).first()` AND exact `level: 2, name: "Company setup", exact: true` | `k5-launch-acceptance.pw.ts:173`, `k5-pilot-onboarding.pw.ts:46,60` |
| 12 | `brand` | `getByRole('heading', { name: /Brand & voice/ }).first()` | `k5-launch-acceptance.pw.ts:176` |
| 13 | `compliance` | `getByRole('heading', { name: /Regulated review/ }).first()` | `k5-launch-acceptance.pw.ts:177` |
| 14 | `trends` | `getByRole('heading', { name: /Trends & competitors/ }).first()` | `k5-launch-acceptance.pw.ts:181` |
| 15 | `quality` | `getByRole('heading', { name: /Quality & safety/ }).first()` | `k5-launch-acceptance.pw.ts:182` |
| 16 | `agents` | `getByRole('heading', { name: /AI agents and brains/ }).first()` | `k5-launch-acceptance.pw.ts:183` |

*(Plus K5-1 nav link visibility check on `/app/home`: `Dashboards`, `Settings`, `Audit trail`, `Users & roles`, `Approval rules`, `Integrations` inside `getByRole('navigation', { name: 'Workspaces' })` — `k5-launch-acceptance.pw.ts:63-65`. Note: M1 smart auto-collapse MUST keep K5-1 compatibility in mind; Tier 1/3 should check that either the links are visible or test sidebar filter/expand cleanly.)*

### 3.3 Exact `#quarterly-objectives`, `SubTabPills` & `ActionDrawer` Targets (Tier 3)
- **`#quarterly-objectives` Hash Navigation:**
  - Anchor target: `apps/web/src/features/planning/QuarterlyPlanning.tsx:36` (`<section className="ui-page" id="quarterly-objectives">`), linked from `CampaignsBoard.tsx:90` (`/app/goals#quarterly-objectives`) and `GoalsAndKpis.tsx:14` (`#quarterly-objectives`).
  - **Tier 3 assertion:** Navigating directly to `/app/goals#quarterly-objectives` MUST auto-select the **Quarterly Objectives** sub-tab (when `goals` uses `SubTabPills`) so `#quarterly-objectives` is present and visible in the DOM!
- **`SubTabPills` Composite Tabs (25 tabs in UX Blueprint Section 5):**
  - Journey 01 (`today`): `inbox` (Notifications · My Sessions), `tasks` (Board · Requests · Capacity & Rollover · Service Catalog · Weekly Plan), `support` (Guides · My Requests / Queue · Diagnostics)
  - Journey 02 (`plan`): `company` (Profile · Products & Audiences · Competitors & Channels · Import Context · Agency Clients), `goals` (Quarterly Objectives · Goals & KPIs · Custom KPIs · KPI Depth), `budget` (Allocations · Procurement & POs · Launches & Portfolio · Closeout & Settlement), `calendar` (Editorial Schedule · Moments & Observances), `events` (Events · Creators · Internal Comms · Handoffs), `field` (Placements · Inventory & Recall · Trade Observations · Co-funding & Invoices · Handoffs)
  - Journey 03 (`create`): `brand` (Voice & Character · Claim Policy · Voice Evidence · Try Scorer), `content` (AI & Template Drafts · Copy Variants), `creative` (Assets & Revisions · Repurposing · Series & Translation), `collateral` (Drafts & Decks · Regulated Check · Exports), `media` (Edit Proposals · Render Queue), `motion` (Storyboards · Renders · Licensed Music), `ugc` (Rights Library · Acquisition · Advocacy · Rights Usage), `compliance` (Materials & MLR · Claim References · Rulebooks)
  - Journey 04 (`ship`): `approvals` (Pending Queue · Approval Cover), `social` (Publication Queue · Editorial Calendar · Discussion Triage), `email` (Email Lab · Education Journeys · Loyalty Ledger)
  - Journey 05 (`measure`): `performance` (Measured KPIs · Revenue Scenarios · Conversion Lab · Experiments · Pricing), `reports` (Run & Export · Scheduled · Workspace Usage), `trends` (Trend Radar · Competitor Benchmark · Review Queue · Baselines), `market-intelligence` (Evidence Briefs · Topic Watches), `knowledge` (Documents · Encrypted Vault · Conflicts · Knowledge Fabric · Memory Graph)
  - Journey 06 (`govern`): `agents` (Brain Wiring & Runs · Agent Teams · Service Levels), `workforce` (Profiles & Teaching · Conversations · Run Supervision · Recorded Runtime · Runtime Studio), `blueprints` (Lineage & Versions · Compare · Signed Packages & Import), `users` (Users · Roles & Permissions · Org Structure), `settings` (Company / Brand / Personal · Business Calendar · Subscription & Seats), `integrations` (Live Connectors · Destinations & Governance · Capability Catalog), `configuration` (Starter Kits · Custom Fields · Releases & Canary · Import Wizard · Field Values), `quality` (Safety Signals & Cases · CAPA & Depth · Reconciliation), `operations` (Fleet & Incidents · Brand & Skills · Performance)
  - **Best Tier 3 representative composite tabs (1 per journey):** `inbox` (or `tasks`), `budget` + `goals`, `content` (or `creative`), `email` (or `approvals`), `knowledge` + `performance`, `configuration` + `settings`.
- **`ActionDrawer` Create/Edit Surfaces (UX Blueprint Section 5):**
  - Key tabs with collapsible `+ New` `ActionDrawer`: `dashboards` (Customize), `inbox` (Preferences), `tasks` (`+ New task` / `+ New request`), `support` (`+ New ticket`), `goals`, `budget` (`+ New allocation`), `campaigns` (`+ New campaign`), `events`, `engagements`, `templates`, `content` (`+ New draft`), `ugc`, `social`, `ads`, `web`, `leads`, `trends`, `workforce`, `workflows`, `users` (`+ Invite user`), `rules` (`+ New rule`), `quality` (`+ Report signal`).
  - **Best Tier 3 `ActionDrawer` checks:** open drawer via primary `+ New` / action button → verify `.sanc-drawer` (or drawer form heading/controls) visible → close via drawer Close/Cancel button → verify drawer hidden.

### 3.4 Exact 6 Journey Handoff Chains (UX Blueprint Section 1.1 & Section 5)
Target Sanctuary 6-journey tab organization (after the 4 surgical moves: `journey → plan`, `readiness → ship`, `trends → measure`, `knowledge → measure`) and their exact contextual next-step handoff chains (`.sanc-next-link` powered by `nextContextualStep(tabId, visible)`):

1. **Journey 01 — Today (`today` · Emerald · 5 tabs):**
   `home` → `dashboards` → `campaigns` (crosses to Journey 02); `inbox` → `approvals`; `tasks` → `campaigns`; `support` → `home`.
2. **Journey 02 — Strategy & Plan (`plan` · Warm Ochre · 10 tabs):**
   `company` → `goals` → `budget` → `campaigns` → `strategy` → `journey` → `calendar` → `content` (crosses to Journey 03); plus Live & Field sub-chain `events` → `field` → `engagements` → `brand`.
3. **Journey 03 — Create & Review (`create` · Sage Teal · 10 tabs):**
   `brand` → `templates` → `content` → `creative` → `collateral` → `media` → `motion` → `localization` → `ugc` → `compliance` → `approvals` (crosses to Journey 04).
4. **Journey 04 — Approve & Publish (`ship` · Terracotta Coral · 8 tabs):**
   `approvals` → `readiness` → `social` → `community` → `email` → `ads` → `web` → `leads` → `performance` (crosses to Journey 05).
5. **Journey 05 — Measure & Insights (`measure` · Dusty Slate · 5 tabs):**
   `performance` → `reports` → `dashboards`; Intelligence sub-chain `trends` → `market-intelligence` → `knowledge` → `agents` (crosses to Journey 06).
6. **Journey 06 — AI & Governance (`govern` · Botanical Plum · 14 tabs):**
   `agents` → `workforce` → `workflows` → `blueprints` → `users` → `rules` → `settings` → `integrations` → `tab-management` → `configuration` → `audit` → `quality` → `operations` → `acceptance` → `home`.
- **Canonical 6-Step Lifecycle Stepper (`LIFECYCLE_STEPS` in `workspace-journey.ts:55-62`):**
  `company` (Setup) → `campaigns` (Plan) → `content` (Create) → `approvals` (Approve) → `social` (Publish) → `dashboards` (Measure).

---

## 4. Actionable Checklist for E2E Track Implementation

1. **`scripts/e2e/run-k5-docker.mjs`**:
   - Use `postgres:16`, bind `127.0.0.1:5432:5432`, execute `pg_isready` and `psql` via `docker exec` (host lacks `psql`).
   - Run `prisma migrate deploy` BEFORE `CREATE ROLE marketing_r3y_runtime ... GRANT ... ON ALL TABLES`.
   - Generate `/tmp/medsol-r3y-jwks/{key,cert}.pem` with `openssl` (`chmod 600 key.pem`).
   - Strip all 5 provider env vars (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `MARKETING_ENTRA_CLIENT_SECRET`, `META_ACCESS_TOKEN`).
   - Wrap every build command in `flock /tmp/medsol-web-build.lock ...`.
   - Support `--dry-run`, `--check-postgres`, `--skip-build`, `--only=launch|pilot`, and deterministic teardown on `EXIT`/`SIGINT`/`SIGTERM`.
2. **`playwright.sanctuary.config.ts` & `sanctuary-workspace-upstream.mjs`**:
   - Do NOT reuse `local-https-proxy.mjs` directly (ports `3100`/`3443` are hardcoded). Add a `--https-proxy` flag to `sanctuary-workspace-upstream.mjs` to serve `https://127.0.0.1:3453 -> http://127.0.0.1:3110` with pilot CSP from `infra/pilot/Caddyfile`.
3. **`sanctuary-tier4-scenarios.pw.ts` Static Hygiene Rules**:
   - Scan `apps/web/src/app/app/**/*.tsx`, `apps/web/src/features/**/*.tsx`, `apps/web/src/components/sanctuary/**/*.tsx`, and the exact 19 shared `apps/web/src/app/*.tsx` studios.
   - Apply H1 (`.ws-panel`), H2 (hardcoded light-only hex with the 5 documented false-positive exclusions), H3 (physical RTL properties), H4 (visible heading/summary tranche-code leakage — preserving `aria-label` on shared `/` studios), and H5 (concise copy ceiling).
4. **Live Baseline Bug Already Confirmed for Tier 2 (`K5-3`)**:
   - `apps/web/src/app/app/workspace-shell.tsx:233-234` currently renders `"Requires settings:view."` WITHOUT `"You don't have access"`. Tier 2 viewer RBAC test MUST assert `section[role=alert]` contains `"You don't have access"` so this regression is caught immediately until M1 fixes it.
