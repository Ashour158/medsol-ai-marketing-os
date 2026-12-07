# Explorer 1 Handoff — Playwright Harness, BFF Auth, HTTPS Proxy & TypeScript Blueprint

**Agent:** `iter1_explorer_harness` (Read-Only Explorer)  
**Track:** `e2e_orch_1`  
**Target Deliverables Covered:** `apps/web/playwright.sanctuary.config.ts`, `apps/web/e2e/fixtures/sanctuary-workspace-upstream.mjs`, and auth/config mechanics for `apps/web/e2e/sanctuary-tier{1,2,3,4}-*.pw.ts`.

---

## 1. Executive Summary & Critical Discoveries

Four high-impact codebase findings that directly prevent silent test-harness bugs:

1. **`local-https-proxy.mjs` hardcodes `:3443 -> :3100` (NO port env vars).**
   - `apps/web/e2e/fixtures/local-https-proxy.mjs:23,24,35` hardcodes target port `3100`, host header `127.0.0.1:3443`, and listen port `3443`. The ONLY env var it reads is `MARKETING_K5_PILOT_CSP` (line 12).
   - Because `local-https-proxy.mjs` is strictly read-only (`SCOPE.md`), **`sanctuary-workspace-upstream.mjs` should support a `--https-proxy` CLI mode** (same owned file!) to run the ephemeral self-signed HTTPS proxy on `https://127.0.0.1:3453` -> `http://127.0.0.1:3110` with `MARKETING_K5_PILOT_CSP=1` reading `infra/pilot/Caddyfile`. Zero unowned files, zero port collisions.
2. **The BFF upstream env var is `MARKETING_API_INTERNAL_URL`, NOT `MARKETING_API_BASE_URL`.**
   - `apps/web/src/app/api/marketing/[...path]/route.ts:399`, `apps/web/src/app/api/health/route.ts:6`, `apps/web/src/app/api/auth/onboarding/route.ts:18`, and `apps/web/src/app/api/auth/logout/route.ts:9` all read `process.env.MARKETING_API_INTERNAL_URL ?? "http://localhost:3001"`.
3. **Every `POST /api/marketing/*` runs `sameOrigin()` -> `authConfig()`, which throws unless 6 OIDC/origin env vars are set on `next start`.**
   - `route.ts:642` calls `sameOrigin(request)` (`marketing-auth.ts:80-84`), which calls `authConfig()` (`marketing-auth.ts:36-57`). Setting `MARKETING_PUBLIC_ORIGIN='https://127.0.0.1:3453'` plus the Entra/OIDC/bootstrap env vars listed in §4 is mandatory so `POST` mutations (`workspace/layout`, `admin/settings/update`, etc.) do not fail with `500` or `403 Origin validation failed`.
4. **`apps/web/tsconfig.json` excludes `e2e/` and `playwright.*.config.ts`.**
   - `apps/web/tsconfig.json:1` only includes `src/**/*.ts`, `src/**/*.tsx`, `next-env.d.ts`, `.next/types/**/*.ts`. We must run an explicit `tsc --noEmit` invocation (§6) to verify strict TypeScript (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`) on `playwright.sanctuary.config.ts` and `e2e/sanctuary-*.pw.ts`.

---

## 2. How BFF Session Auth Works (Zero `apps/web/src/**` Changes Required)

### 2.1 Cookie Encryption (`apps/web/src/lib/marketing-auth.ts`)
- **Cookie names:**
  - `SESSION_COOKIE = "__Host-medsol_session"` (`marketing-auth.ts:7`)
  - `TENANT_ONBOARDING_COOKIE = "__Host-medsol_onboarding"` (`marketing-auth.ts:8`)
- **Session payload type (`marketing-auth.ts:12`):**
  ```ts
  export type Session = {
    accessToken: string;
    organizationId: string;
    expiresAt: number; // ms epoch, must be > Date.now()
    sessionId: string;
  };
  ```
- **Key derivation (`marketing-auth.ts:14-23`):**
  - Reads `process.env.MARKETING_SESSION_SECRET` (must be **exact 32 bytes** encoded as `base64url` with canonical roundtrip).
  - Standard pattern from `playwright.config.ts:6-9` and `playwright.staging.config.ts:8-11`:
    ```ts
    const browserOnlyKey = createHash('sha256')
      .update('Medsol Sanctuary E2E simulation only; never a production secret')
      .digest('base64url');
    process.env.MARKETING_SESSION_SECRET = browserOnlyKey;
    ```
  - `seal(payload, ttlSeconds)` (`marketing-auth.ts:68-70`) encrypts a JWE (`alg: "dir"`, `enc: "A256GCM"`) via `jose.EncryptJWT`.
  - `unseal<Session>(token)` (`marketing-auth.ts:71-78`) decrypts using `MARKETING_SESSION_SECRET`.
- **`__Host-` cookie enforcement in Chromium:**
  - Because `SESSION_COOKIE` starts with `__Host-`, Chromium **requires** `secure: true` over `https://` and no `Domain` attribute.
  - Injecting via Playwright (proven in `marketing-journey.pw.ts:15-23` and `k5-launch-acceptance.pw.ts:30-32`):
    ```ts
    import { seal, SESSION_COOKIE } from '../src/lib/marketing-auth';

    const cookie = await seal(
      {
        accessToken: TOKENS[persona],
        organizationId: 'sanctuary-org',
        sessionId: '22222222-2222-4222-8222-222222222222',
        expiresAt: Date.now() + 3600_000,
      },
      3600,
    );
    await page.context().clearCookies();
    await page.context().addCookies([
      {
        name: SESSION_COOKIE,
        value: cookie,
        url: 'https://127.0.0.1:3453',
        httpOnly: true,
        secure: true,
        sameSite: 'Lax',
      },
    ]);
    ```
  - **Worker env safety:** In `playwright.sanctuary.config.ts`, set `process.env.MARKETING_SESSION_SECRET = browserOnlyKey` at module top-level (inherited by Playwright workers) AND pass `MARKETING_SESSION_SECRET: browserOnlyKey` to `next start`'s `env`. In each test's auth helper, also set `process.env.MARKETING_SESSION_SECRET ||= browserOnlyKey` before calling `seal()` in case a spec is ever invoked directly.

### 2.2 BFF Verification & Upstream Header Forwarding (`apps/web/src/app/api/marketing/[...path]/route.ts`)
- **Lines 402-404:** `takeBffRate(request.headers)` (`apps/web/src/lib/bff-rate-limit.ts:12-19`). Skipped automatically when `MARKETING_TRUSTED_CLIENT_IP_HEADER` is unset; still pass `MARKETING_BFF_RATE_LIMIT_IP_PER_MINUTE: '6000'` for safety.
- **Lines 409-637:** Path segment regex `/^[A-Za-z0-9_-]{1,128}$/` + 634-route BFF allowlist. Unlisted routes return `404 { error: "Route not supported" }`.
- **Lines 638-641:** `unseal<Session>(request.cookies.get(SESSION_COOKIE)?.value)`. Checks `session && session.accessToken && session.organizationId && session.sessionId && session.expiresAt > Date.now()`, else returns `401`. **Note: The BFF does NOT verify any JWT signature on `session.accessToken`!** It treats `accessToken` as an opaque bearer string forwarded to upstream.
- **Line 642:** For `POST` requests, checks `sameOrigin(request)` (`Origin === authConfig().origin`, i.e., `https://127.0.0.1:3453`), else returns `403`.
- **Lines 654-660:** Forwards to `${MARKETING_API_INTERNAL_URL}/marketing/${path.join('/')}${query}` with exact headers:
  ```http
  Authorization: Bearer <session.accessToken>
  x-organization-id: <session.organizationId>
  x-marketing-session-id: <session.sessionId>
  content-type: application/json   # on POST only
  ```
- **Lines 661-665:** Proxies upstream status, body, `content-type`, `retry-after`, and sets `x-medsol-step-up: 1` if step-up denial detected.

---

## 3. Multi-Persona Authentication Without Modifying `apps/web/src/**`

`WorkspaceShell` (`apps/web/src/app/app/workspace-shell.tsx:74-95`) resolves the user session exclusively from upstream responses through the BFF:
1. `GET /api/marketing/me` -> validated by `isMe(me)` (`apps/web/src/lib/workspace-shell.ts:10-14`): requires non-empty strings `userId`, `organizationId`, `email`, `role` (`userId` and `organizationId` matching `/^[A-Za-z0-9_@.:-]{1,320}$/`).
2. `GET /api/marketing/me/permissions` -> parsed by `buildSession(me, perms)` (`workspace-shell.ts:16-24`):
   - **CRITICAL:** `perms.userId === me.userId` AND `perms.organizationId === me.organizationId` AND `Array.isArray(perms.permissions)` MUST hold, otherwise `buildSession` silently falls back to `legacyRoleTemplate(me.role)` and ignores `brandScope`!
   - **CRITICAL FOR BRAND-SCOPED USER (`workspace-shell.ts:20`):**
     ```ts
     ...(Array.isArray(server.brandScope) ? { brandScoped: true } : {})
     ```
     `brandScoped: true` is activated **if and only if `server.brandScope` is an Array** (e.g. `["brand-sanctuary-1"]`). For non-brand-scoped users (admin, viewer, reviewer), omit `brandScope` (or set it to `null`).
   - When `session.brandScoped === true`:
     - `WorkspaceShell` skips `GET /api/marketing/workspace/layout` (`workspace-shell.tsx:87`).
     - `visibleTabs(permissions, layout, roleKey, true)` returns ONLY `BRAND_SCOPED_TAB_IDS` = `['approvals', 'campaigns', 'content', 'inbox']` (4 tabs).
     - Direct navigation to any disallowed tab triggers `window.location.replace("/app/" + firstTab(...))` (`workspace-shell.tsx:116-119`).
3. `GET /api/marketing/workspace/preferences` -> parsed by `shellPreferences()` (`apps/web/src/lib/workspace-language.ts:2-6`):
   - Returns `{ locale: "en" | "ar", helpEnabled: true, usageEnabled: false }`.
   - Sets `document.documentElement.lang` (`"en"`/`"ar"`) and `document.documentElement.dir` (`"ltr"`/`"rtl"`).
4. `GET /api/marketing/workspace/layout` -> parsed by `parseLayoutResponse(v, me.organizationId)` (`workspace-shell.ts:79-84`):
   - **CRITICAL:** Must return:
     ```json
     {
       "organizationId": "sanctuary-org",
       "version": 1,
       "grantsPermissions": false,
       "layout": { "version": 2, "entries": [...], "rolePins": {} }
     }
     ```
   - `grantsPermissions: false`, exact matching `organizationId`, and integer `version` are ALL strictly validated; omitting any of them causes `parseLayoutResponse` to silently discard the saved layout and reset to `defaultTabLayout()` with `version: 0`!
5. `GET /api/marketing/notifications/unread-count` (`workspace-shell.tsx:124-126`):
   - Must return `{ organizationId: "sanctuary-org", unreadCount: 3 }` (`organizationId` is checked strictly on line 125).
6. `GET /readyz` (called by `apps/web/src/app/api/health/route.ts:6`):
   - **CRITICAL:** `/api/health` fetches `${MARKETING_API_INTERNAL_URL}/readyz` with a 3s timeout. `sanctuary-workspace-upstream.mjs` MUST respond `200 { "status": "ready" }` to `GET /readyz` so `GET https://127.0.0.1:3453/api/health` returns `200` (with the pilot CSP header!).

### Exact Persona Table for `sanctuary-workspace-upstream.mjs`
Using `PERMISSION_CATALOG` & `ROLE_TEMPLATES` from `packages/contracts/src/access-catalog.ts:24-141`:

| Persona | Bearer `accessToken` | `/marketing/me` | `/marketing/me/permissions` | Expected Shell Behavior |
|---|---|---|---|---|
| **Org Admin** | `sanctuary-admin-token` | `{ userId: "sanctuary-admin", organizationId: "sanctuary-org", email: "admin@sanctuary.invalid", role: "ADMIN" }` | `roleKey: "org-admin"`, `permissions: ALL_74_PERMISSION_IDS` (every `id` in `PERMISSION_CATALOG`), no `brandScope` | 51 default-enabled tabs (52 when `acceptance` enabled in layout); full write access. |
| **Viewer** | `sanctuary-viewer-token` | `{ userId: "sanctuary-viewer", organizationId: "sanctuary-org", email: "viewer@sanctuary.invalid", role: "VIEWER" }` | `roleKey: "viewer"`, `permissions: VIEW_25_PERMISSION_IDS` (`ROLE_TEMPLATES[7].permissions`, `access-catalog.ts:118-120`), no `brandScope` | Admin tabs (`settings`, `users`, `audit`, `rules`, `tab-management`) hidden in nav; direct `/app/settings` hits `FORBIDDEN` (`<section role="alert">`); server denies org writes with `403` (except own `scope: "USER"` settings update). |
| **Brand-Scoped** | `sanctuary-brand-token` | `{ userId: "sanctuary-brand", organizationId: "sanctuary-org", email: "brand@sanctuary.invalid", role: "MARKETING_MANAGER" }` | `roleKey: "marketing-manager"`, `permissions: MANAGER_PERMISSION_IDS` (`access-catalog.ts:129-131`), **`brandScope: ["brand-sanctuary-1"]`** | `session.brandScoped === true`; nav shows ONLY 4 tabs (`approvals`, `campaigns`, `content`, `inbox`); direct `/app/settings` or `/app/dashboards` redirects to first allowed tab. |
| **Reviewer** (optional maker≠checker) | `sanctuary-reviewer-token` | `{ userId: "sanctuary-reviewer", organizationId: "sanctuary-org", email: "reviewer@sanctuary.invalid", role: "CMO" }` | `roleKey: "org-admin"`, `permissions: ALL_74_PERMISSION_IDS`, no `brandScope` | Distinct `userId` for independent approvals. |

*(Tip: `sanctuary-workspace-upstream.mjs` can either inline the exact 74/25/manager permission arrays from `packages/contracts/src/access-catalog.ts` or import them from `../../../../packages/contracts/dist/access-catalog.js` — note that importing from `packages/contracts/dist` stays 100% in sync with `PERMISSION_CATALOG` & `ROLE_TEMPLATES` automatically since packages are built before web! Verify ESM compatibility: `packages/contracts/package.json` uses ESM or CJS; inlining or reading via dynamic import with fallback is safest.)*

### Control & Onboarding Endpoints in `sanctuary-workspace-upstream.mjs`
- `GET /__health` -> `200 { status: "sanctuary_mock_ready" }` (Playwright `webServer` health check)
- `GET /readyz` -> `200 { status: "ready" }` (Next.js `/api/health` readiness probe)
- `POST /__reset` -> resets in-memory state (layout, version, settings, locale, user edits, request log, 404 log); optional JSON body `{ locale?: "en"|"ar", layout?: TabLayout, usageEnabled?: boolean }` to seed initial state cleanly per test!
- `GET /__state` -> returns current state including `unmatchedRoutes` (list of any route that hit fallback/404!) so tests can assert zero unexpected mock misses.
- `POST /__locale` (or `POST /marketing/admin/settings/update` with `scope: "USER"`, `patch: { "user.locale": "ar" | "en" }`) -> switches `GET /marketing/workspace/preferences` `locale` statefully for Arabic RTL tests.
- `POST /marketing/tenancy/onboarding` & `POST /marketing/sessions` -> enables testing `/onboarding` form submission with `TENANT_ONBOARDING_COOKIE` if desired (`apps/web/src/app/api/auth/onboarding/route.ts:20-28`).
- `POST /marketing/sessions/revoke` -> `200 { revoked: true }` (called by `/api/auth/logout`).

---

## 4. Exact Port Allocation & `playwright.sanctuary.config.ts` Blueprint

### Port Map (100% Disjoint from `test:browser` & K5 Real Stack)
| Service | Existing Suites | Sanctuary E2E Suite |
|---|---|---|
| Mock / API Upstream | `:3209` / `:3210` | **`http://127.0.0.1:3219`** |
| Next.js `next start` | `:3100` | **`http://127.0.0.1:3110`** |
| Local HTTPS Proxy (with Pilot CSP) | `:3443` | **`https://127.0.0.1:3453`** |

### Why `local-https-proxy.mjs` Cannot Be Reused Directly
- `apps/web/e2e/fixtures/local-https-proxy.mjs`:
  - Line 12: `process.env.MARKETING_K5_PILOT_CSP === '1'` reads `infra/pilot/Caddyfile` (`Content-Security-Policy` directive).
  - Line 23: `port: 3100` (HARDCODED).
  - Line 24: `host: '127.0.0.1:3443'` (HARDCODED).
  - Line 35: `server.listen(3443, '127.0.0.1', ...)` (HARDCODED).
- **Solution (inside owned `sanctuary-workspace-upstream.mjs`):**
  Support `process.argv.includes('--https-proxy')`:
  - Generates ephemeral RSA-2048 self-signed cert in `mkdtempSync(join(tmpdir(), 'medsol-sanctuary-https-'))` via `openssl` (verified installed in VM: `/usr/bin/openssl`, OpenSSL 3.0.13).
  - Reads `Content-Security-Policy` from `infra/pilot/Caddyfile` (exact regex from `local-https-proxy.mjs:13`: `/^\s*Content-Security-Policy "([^"\r\n]+)"\s*$/m`) when `MARKETING_K5_PILOT_CSP === '1'`.
  - Proxies `https://127.0.0.1:3453` (`SANCTUARY_HTTPS_PORT ?? 3453`) -> `http://127.0.0.1:3110` (`SANCTUARY_NEXT_PORT ?? 3110`), injecting `host: '127.0.0.1:3453'`, `'x-forwarded-proto': 'https'`, and the pilot `content-security-policy` header on responses.
  - Cleans up temp cert directory on `SIGTERM`/`SIGINT`/`exit`.

### Exact `playwright.sanctuary.config.ts` Specification
```ts
import { defineConfig, devices } from '@playwright/test';
import { createHash } from 'node:crypto';

const browserOnlyKey = createHash('sha256')
  .update('Medsol Sanctuary E2E simulation only; never a production secret')
  .digest('base64url');
process.env.MARKETING_SESSION_SECRET = browserOnlyKey;

const tenantGuid = '11111111-1111-4111-8111-111111111111';
const upstreamUrl = 'http://127.0.0.1:3219';
const nextUrl = 'http://127.0.0.1:3110';
const origin = 'https://127.0.0.1:3453';

export default defineConfig({
  testDir: './e2e',
  testMatch: ['**/sanctuary-tier*.pw.ts'],
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 10_000 },
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: 'sanctuary-playwright-report' }],
    ['json', { outputFile: 'sanctuary-playwright-report/sanctuary-results.json' }],
  ],
  outputDir: 'sanctuary-test-results',
  use: {
    ...devices['Desktop Chrome'],
    browserName: 'chromium',
    baseURL: origin,
    ignoreHTTPSErrors: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    ...(process.env.PW_CHROMIUM_PATH
      ? { launchOptions: { executablePath: process.env.PW_CHROMIUM_PATH } }
      : {}),
  },
  webServer: [
    {
      command: 'node e2e/fixtures/sanctuary-workspace-upstream.mjs',
      url: `${upstreamUrl}/__health`,
      timeout: 30_000,
      reuseExistingServer: false,
      env: { ...process.env, SANCTUARY_UPSTREAM_PORT: '3219' },
    },
    {
      command: 'pnpm exec next start --hostname 127.0.0.1 --port 3110',
      url: nextUrl,
      timeout: 120_000,
      reuseExistingServer: false,
      env: {
        ...process.env,
        NODE_ENV: 'production',
        MARKETING_SESSION_SECRET: browserOnlyKey,
        MARKETING_API_INTERNAL_URL: upstreamUrl,
        MARKETING_PUBLIC_ORIGIN: origin,
        MARKETING_BOOTSTRAP_ORGANIZATION_ID: 'sanctuary-org',
        MARKETING_ENTRA_TENANT_ID: tenantGuid,
        MARKETING_OIDC_ISSUER: `https://login.microsoftonline.com/${tenantGuid}/v2.0`,
        MARKETING_OIDC_CLIENT_ID: 'sanctuary-e2e-ui',
        MARKETING_ENTRA_API_SCOPE: 'api://medsol-sanctuary/marketing',
        MARKETING_AUTH_MODE: 'oidc',
        MARKETING_ENTRA_CLIENT_SECRET: '',
        MARKETING_BFF_RATE_LIMIT_IP_PER_MINUTE: '6000',
        MARKETING_SELF_SERVE_ONBOARDING_ENABLED: 'true',
      },
    },
    {
      command: 'node e2e/fixtures/sanctuary-workspace-upstream.mjs --https-proxy',
      url: `${origin}/api/health`,
      ignoreHTTPSErrors: true,
      timeout: 40_000,
      reuseExistingServer: false,
      env: {
        ...process.env,
        MARKETING_K5_PILOT_CSP: '1',
        SANCTUARY_HTTPS_PORT: '3453',
        SANCTUARY_NEXT_PORT: '3110',
      },
    },
  ],
});
```

---

## 5. Strict CSP Alignment Verification
- `apps/web/next.config.ts:10` ships:
  `default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; img-src 'self' data:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; upgrade-insecure-requests`
- `infra/pilot/Caddyfile:7` (injected when `MARKETING_K5_PILOT_CSP=1`) overrides with:
  `default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; media-src 'self' blob:; form-action 'self'; worker-src 'self' blob:`
- With `MARKETING_K5_PILOT_CSP=1` on the `:3453` HTTPS proxy, `GET https://127.0.0.1:3453/api/health` returns HTTP `200` and `content-security-policy` containing `default-src 'self'`, `font-src 'self' data:`, `frame-ancestors 'none'` — matching `k5-launch-acceptance.pw.ts:12-15`!

---

## 6. TypeScript Checking (`tsc --noEmit`) for Playwright Files

- **`tsconfig.base.json:2`:** `"strict": true`, `"noUncheckedIndexedAccess": true`, `"exactOptionalPropertyTypes": true`, `"esModuleInterop": true`, `"skipLibCheck": true`.
- **`apps/web/tsconfig.json:1`:** extends `../../tsconfig.base.json`, sets `"module": "ESNext"`, `"moduleResolution": "Bundler"`, `"noEmit": true`, and `"include": ["next-env.d.ts","src/**/*.ts","src/**/*.tsx",".next/types/**/*.ts"]`.
- **Consequence:** `pnpm --filter @medsol/web typecheck` does **NOT** check `playwright.sanctuary.config.ts` or `e2e/sanctuary-*.pw.ts`.
- **Verified exact strict typecheck command for Playwright files** (tested and passed with exit code `0` on `playwright.config.ts` & `e2e/k5-launch-acceptance.pw.ts`):
  ```bash
  pnpm --filter @medsol/web exec tsc --noEmit --target ES2022 --module ESNext --moduleResolution Bundler --strict --noUncheckedIndexedAccess --exactOptionalPropertyTypes --esModuleInterop --skipLibCheck playwright.sanctuary.config.ts e2e/sanctuary-*.pw.ts
  ```
- **Coding rules to satisfy strict flags in `sanctuary-*.pw.ts` & config:**
  - `exactOptionalPropertyTypes`: Never pass `{ foo: undefined }` where `foo?: T` is expected; use conditional spreads `...(x ? { foo: x } : {})`.
  - `noUncheckedIndexedAccess`: Guard array lookups (`const item = arr[0]; if (!item) ...` or `expect(item).toBeDefined()`).
  - Avoid `any` where possible; type BFF responses cleanly.
  - Note: `@playwright/test` (`^1.56.1` in `apps/web/package.json:25`, installed `1.65.1`) and `@types/node` (`^24.10.1`) are already in `apps/web/package.json` `devDependencies`. Zero new packages needed.
