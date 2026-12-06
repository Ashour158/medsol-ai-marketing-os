# Explorer 2 Handoff — Exhaustive `/api/marketing/*` Endpoint & JSON Response Shape Catalog

**Explorer:** `iter1_explorer_api_inventory`  
**Track:** `e2e_orch_1`  
**Target Consumer:** `apps/web/e2e/fixtures/sanctuary-workspace-upstream.mjs` & `apps/web/playwright.sanctuary.config.ts`

---

## 0. Critical Architecture & Harness Gotchas (Read First!)

1. **Exact Next.js Upstream Env Var Name:**
   - `apps/web/src/app/api/marketing/[...path]/route.ts:399` and `apps/web/src/app/api/auth/onboarding/route.ts:18` and `apps/web/src/app/api/auth/logout/route.ts:9` read **`MARKETING_API_INTERNAL_URL`** (default `"http://localhost:3001"`), **NOT** `MARKETING_API_BASE_URL`!
   - `playwright.sanctuary.config.ts` MUST pass `MARKETING_API_INTERNAL_URL: "http://127.0.0.1:3219"`.
2. **BFF Path Forwarding & Headers (`apps/web/src/app/api/marketing/[...path]/route.ts:638-668`):**
   - Browser calls `GET|POST /api/marketing/<rest>?<query>`.
   - BFF unseals `__Host-medsol_session` (`{ accessToken, organizationId, expiresAt, sessionId }` JWE `dir` + `A256GCM` with 32-byte base64url `MARKETING_SESSION_SECRET`).
   - On `POST`, BFF enforces `sameOrigin(request)` (`origin === process.env.MARKETING_PUBLIC_ORIGIN`, e.g. `"https://127.0.0.1:3453"`).
   - BFF forwards to **`<MARKETING_API_INTERNAL_URL>/marketing/<rest>?<query>`** (prefix `/marketing/`, NOT `/api/marketing/`).
   - Forwarded headers:
     - `authorization: "Bearer " + session.accessToken`
     - `x-organization-id: session.organizationId`
     - `x-marketing-session-id: session.sessionId`
     - `content-type: "application/json"` (on `POST`)
   - Forwarded status & headers: `content-type`, `cache-control: no-store`, `retry-after`, and `x-medsol-step-up: 1` when `isStepUpDenial(status, body)`.
   - BFF rate limiter (`apps/web/src/lib/bff-rate-limit.ts:17`) is a no-op unless `MARKETING_TRUSTED_CLIENT_IP_HEADER` is set (so rapid 52-tab navigation will NOT trip 429).
3. **CRITICAL: `local-https-proxy.mjs` Hardcodes Ports `:3100` & `:3443`!**
   - `apps/web/e2e/fixtures/local-https-proxy.mjs:23-24,35` hardcodes `port: 3100`, `host: '127.0.0.1:3443'`, and `server.listen(3443, '127.0.0.1')` — and `SCOPE.md` forbids modifying `local-https-proxy.mjs`.
   - **Recommended solution:** Have `apps/web/e2e/fixtures/sanctuary-workspace-upstream.mjs` support a `--https-proxy` CLI flag (or second server mode in the same owned file) that binds HTTPS `:3453` -> HTTP `:3110` with `MARKETING_K5_PILOT_CSP=1` reading `infra/pilot/Caddyfile`, reusing the exact same ephemeral `openssl` cert pattern as `local-https-proxy.mjs`. That keeps 100% port isolation (`:3219` / `:3110` / `:3453`) without touching forbidden files!
4. **No `POST /api/marketing/workspace/preferences` Route in BFF!**
   - `apps/web/src/app/api/marketing/[...path]/route.ts:497-500` allows ONLY:
     - `GET|POST /api/marketing/workspace/layout`
     - `GET|POST /api/marketing/workspace/usage`
     - `GET /api/marketing/workspace/preferences` (**GET only!**)
   - Language (`locale: "en" | "ar"`) is mutated via **`POST /api/marketing/admin/settings/update`** (`scope: "USER"` with `patch: { "user.locale": "ar" }`, or `scope: "ORGANIZATION"` with `patch: { "org.locale": "ar" }`). `SettingsCenter.tsx:24` dispatches `window.dispatchEvent(new Event("workspace-preferences-changed"))`, which triggers `WorkspaceShell` to re-fetch `GET /api/marketing/workspace/preferences`!
   - Therefore, `sanctuary-workspace-upstream.mjs` MUST derive `GET /marketing/workspace/preferences` (`locale`, `helpEnabled`, `usageEnabled`) directly from its mutable `settings` state (USER `user.locale` overrides ORGANIZATION `org.locale`; `features.contextualHelpEnabled` -> `helpEnabled`; `features.usageAnalyticsEnabled` -> `usageEnabled`).
   - Theme (`light` | `dark`) is client-side only (`localStorage["medsol-theme"]` + `document.documentElement.dataset.theme`).

---

## 1. Canonical Contracts (`workspace-tabs.ts` & `access-catalog.ts`)

### 1.1 All 52 Canonical Workspace Tabs (`packages/contracts/src/workspace-tabs.ts:25-78`)

- **Total tabs:** `52` (51 `defaultEnabled: true`, 1 `defaultEnabled: false` (`acceptance`)).
- **Locked tabs (cannot be disabled in Tab Management):** `home`, `inbox`, `users`, `settings`, `tab-management` (5 tabs).
- **`BRAND_SCOPED_TAB_IDS` (`workspace-tabs.ts:112`):** `["campaigns", "content", "approvals", "inbox"]` (4 tabs). Note: when `brandScoped === true`, `WorkspaceShell` (`workspace-shell.tsx:87`) skips `GET workspace/layout` and redirects any non-allowed tab to `firstTab(...)` (`inbox`, order 30).

| # | Tab ID | Required Permission | Maturity | Default Enabled | Locked | Contract Group | Sanctuary Journey (Current / M1 Target) |
|---:|---|---|---|---:|---:|---|---|
| 1 | `home` | `dashboard:view` | `LIVE` | true | **true** | Home | `01 today` |
| 2 | `dashboards` | `dashboard:view` | `LIVE` | true | false | Home | `01 today` |
| 3 | `inbox` | `notifications:view` | `LIVE` | true | **true** | Home | `01 today` *(brand-scoped)* |
| 4 | `tasks` | `tasks:view` | `BETA` | true | false | Home | `01 today` |
| 5 | `support` | `support:view` | `BETA` | true | false | Home | `01 today` |
| 6 | `company` | `company:view` | `BETA` | true | false | Plan | `02 plan` |
| 7 | `calendar` | `calendar:view` | `LIVE` | true | false | Plan | `02 plan` |
| 8 | `campaigns` | `campaign:view` | `LIVE` | true | false | Plan | `02 plan` *(brand-scoped)* |
| 9 | `strategy` | `campaign:edit` | `LIVE` | true | false | Plan | `02 plan` |
| 10 | `budget` | `budget:view` | `BETA` | true | false | Plan | `02 plan` |
| 11 | `goals` | `budget:view` | `BETA` | true | false | Plan | `02 plan` |
| 12 | `events` | `events:view` | `BETA` | true | false | Plan | `02 plan` |
| 13 | `field` | `field:view` | `BETA` | true | false | Plan | `02 plan` |
| 14 | `engagements` | `engagements:view` | `BETA` | true | false | Plan | `02 plan` |
| 15 | `brand` | `brand:view` | `BETA` | true | false | Create | `03 create` |
| 16 | `journey` | `campaign:view` | `SIMULATION` | true | false | Create | `03 create` → M1 `02 plan` |
| 17 | `content` | `agents:view` | `LIVE` | true | false | Create | `03 create` *(brand-scoped)* |
| 18 | `creative` | `creative:view` | `LIVE` | true | false | Create | `03 create` |
| 19 | `collateral` | `collateral:view` | `BETA` | true | false | Create | `03 create` |
| 20 | `media` | `creative:view` | `BETA` | true | false | Create | `03 create` |
| 21 | `motion` | `creative:view` | `BETA` | true | false | Create | `03 create` |
| 22 | `ugc` | `ugc:view` | `BETA` | true | false | Create | `03 create` |
| 23 | `localization` | `creative:view` | `BETA` | true | false | Create | `03 create` |
| 24 | `templates` | `creative:view` | `BETA` | true | false | Create | `03 create` |
| 25 | `approvals` | `approvals:view` | `LIVE` | true | false | Create | `04 ship` *(brand-scoped)* |
| 26 | `compliance` | `compliance:view` | `BETA` | true | false | Create | `03 create` |
| 27 | `social` | `social:view` | `SIMULATION` | true | false | Publish | `04 ship` |
| 28 | `community` | `social:view` | `SIMULATION` | true | false | Publish | `04 ship` |
| 29 | `email` | `email:view` | `SIMULATION` | true | false | Publish | `04 ship` |
| 30 | `ads` | `ads:view` | `SIMULATION` | true | false | Publish | `04 ship` |
| 31 | `web` | `web:view` | `SIMULATION` | true | false | Publish | `04 ship` |
| 32 | `leads` | `leads:view` | `SIMULATION` | true | false | Publish | `04 ship` |
| 33 | `performance` | `analytics:view` | `INTERNAL` | true | false | Measure | `05 measure` |
| 34 | `reports` | `reports:view` | `INTERNAL` | true | false | Measure | `05 measure` |
| 35 | `readiness` | `campaign:view` | `LIVE` | true | false | Measure | `05 measure` → M1 `04 ship` |
| 36 | `agents` | `agents:view` | `LIVE` | true | false | Intelligence | `06 govern` |
| 37 | `trends` | `trends:view` | `BETA` | true | false | Intelligence | `03 create` → M1 `05 measure` |
| 38 | `market-intelligence` | `knowledge:view` | `LIVE` | true | false | Intelligence | `05 measure` |
| 39 | `knowledge` | `knowledge:view` | `LIVE` | true | false | Intelligence | `06 govern` → M1 `05 measure` |
| 40 | `workflows` | `workflow:view` | `SIMULATION` | true | false | Intelligence | `06 govern` |
| 41 | `blueprints` | `workflow:view` | `SIMULATION` | true | false | Intelligence | `06 govern` |
| 42 | `workforce` | `workforce:view` | `BETA` | true | false | Intelligence | `06 govern` |
| 43 | `users` | `users:view` | `LIVE` | true | **true** | Admin | `06 govern` |
| 44 | `rules` | `rules:manage` | `LIVE` | true | false | Admin | `06 govern` |
| 45 | `settings` | `settings:view` | `LIVE` | true | **true** | Admin | `06 govern` |
| 46 | `integrations` | `integrations:view` | `SIMULATION` | true | false | Admin | `06 govern` |
| 47 | `tab-management` | `tabs:manage` | `LIVE` | true | **true** | Admin | `06 govern` |
| 48 | `audit` | `audit:view` | `LIVE` | true | false | Admin | `06 govern` |
| 49 | `configuration` | `config:view` | `BETA` | true | false | Admin | `06 govern` |
| 50 | `operations` | `operations:view` | `LIVE` | true | false | Operate | `06 govern` |
| 51 | `quality` | `quality:view` | `BETA` | true | false | Operate | `06 govern` |
| 52 | `acceptance` | `operations:view` | `LIVE` | **false** | false | Operate | `06 govern` |

### 1.2 Full `PERMISSION_CATALOG` (79 Permissions) & Role Templates (`packages/contracts/src/access-catalog.ts:24-141`)

- **`org-admin` (`baseRole: "ADMIN"`):** ALL 79 permissions from `PERMISSION_CATALOG`:
  ```json
  [
    "dashboard:view","dashboard:manage","calendar:view","calendar:manage",
    "campaign:view","campaign:edit","campaign:approve","creative:view","creative:edit","creative:approve",
    "claims:review","social:view","social:schedule","email:view","email:manage","email:release",
    "analytics:view","reports:view","reports:manage","notifications:view","notifications:manage",
    "agents:view","agents:run","agents:manage","workflow:view","workflow:manage",
    "tasks:view","tasks:manage","knowledge:view","knowledge:manage","budget:view","budget:manage",
    "approvals:view","approvals:decide","integrations:view","integrations:manage",
    "users:view","users:manage","roles:manage","rules:manage","settings:view","settings:manage",
    "tabs:manage","audit:view","operations:view","operations:manage",
    "company:view","company:manage","brand:view","brand:manage","compliance:view","compliance:manage",
    "trends:view","trends:manage","events:view","events:manage","field:view","field:manage",
    "engagements:view","engagements:manage","collateral:view","collateral:edit","media:edit",
    "ugc:view","ugc:manage","quality:view","quality:manage","support:view","support:manage",
    "config:view","config:manage","workforce:view","workforce:manage",
    "leads:view","leads:manage","ads:view","ads:manage","web:view","web:manage"
  ]
  ```
- **`viewer` (`baseRole: "VIEWER"`):** Exact 25 `VIEW` permissions (`access-catalog.ts:118-120`):
  ```json
  [
    "dashboard:view","calendar:view","campaign:view","creative:view","social:view","email:view",
    "analytics:view","reports:view","notifications:view","agents:view","workflow:view","tasks:view",
    "knowledge:view","approvals:view","company:view","brand:view","trends:view","events:view",
    "field:view","collateral:view","ugc:view","support:view","workforce:view","ads:view","web:view"
  ]
  ```
  - **Denied for `viewer` (triggers `FORBIDDEN` K5-3 `"You don't have access"`):** `settings` (`settings:view`), `users` (`users:view`), `rules` (`rules:manage`), `integrations` (`integrations:view`), `tab-management` (`tabs:manage`), `audit` (`audit:view`), `configuration` (`config:view`), `operations` (`operations:view`), `quality` (`quality:view`), `acceptance` (`operations:view`), `budget` (`budget:view`), `goals` (`budget:view`), `strategy` (`campaign:edit`), `compliance` (`compliance:view`), `engagements` (`engagements:view`), `leads` (`leads:view`).
- **`brand-scoped` actor (for Tier 2 brand-scope restriction test):**
  - Return `brandScope: ["brand-sanctuary-1"]` (an array!) on `GET /marketing/me/permissions`.
  - `apps/web/src/lib/workspace-shell.ts:20` sets `brandScoped: true` whenever `Array.isArray(server.brandScope)`.
  - Permissions should include at least `["campaign:view","agents:view","approvals:view","notifications:view","dashboard:view"]` so all 4 `BRAND_SCOPED_TAB_IDS` (`campaigns`, `content`, `approvals`, `inbox`) are visible and all other 48 tabs are hidden/redirected.
- **Recommended Mock Actor Tokens (all `organizationId: "tenant-sanctuary"`, `sessionId: "11111111-1111-4111-8111-111111111111"`):**
  - `sanc-admin-token` → `userId: "user-admin"`, `email: "admin@sanctuary.invalid"`, `role: "ADMIN"`, `roleKey: "org-admin"`, all 79 perms, `brandScope: null` (non-array).
  - `sanc-reviewer-token` → `userId: "user-reviewer"`, `email: "reviewer@sanctuary.invalid"`, `role: "ADMIN"`, `roleKey: "org-admin"`, all 79 perms (needed for maker ≠ checker approvals like Company Setup `Approve version N`!).
  - `sanc-viewer-token` → `userId: "user-viewer"`, `email: "viewer@sanctuary.invalid"`, `role: "VIEWER"`, `roleKey: "viewer"`, exact 25 `VIEW` perms.
  - `sanc-brand-token` → `userId: "user-brand-scoped"`, `email: "agency@sanctuary.invalid"`, `role: "MARKETING_SPECIALIST"`, `roleKey: "agency-collaborator"`, `brandScope: ["brand-1"]`, agency-collaborator perms.

---

## 2. Shell Bootstrap, Session & `/onboarding` Endpoints

Every `/app/<tab>` page calls these on mount (`workspace-shell.tsx:74-131`):

| Method & Upstream Path | Strict Client Checks | Exact Expected JSON Response Shape |
|---|---|---|
| `GET /marketing/me` | `isMe(v)`: non-empty `userId`, `organizationId`, `email`, `role` (`workspace-shell.ts:11-14`) | `{ userId, organizationId, email, role }` |
| `GET /marketing/me/permissions` | `userId === me.userId && organizationId === me.organizationId && Array.isArray(permissions)`; `Array.isArray(brandScope)` sets `brandScoped: true` (`workspace-shell.ts:18-20`) | `{ userId, organizationId, roleKey, permissions: string[], brandScope?: string[] }` *(omit `brandScope` or set `null` for non-scoped users!)* |
| `GET /marketing/workspace/preferences` | `locale === "ar" ? "ar" : "en"`, `helpEnabled !== false`, `usageEnabled === true` (`workspace-language.ts:3-6`) | `{ locale: "en" \| "ar", helpEnabled: true, usageEnabled: false }` |
| `GET /marketing/workspace/layout` | **`organizationId === me.organizationId && grantsPermissions === false && Number.isInteger(version)`** (`workspace-shell.ts:79-84`), plus `validateTabLayout(layout).ok` | `{ organizationId, grantsPermissions: false, version: state.layoutVersion, layout: { version: 1, entries: [/* 52 TabLayoutEntry */], rolePins: {} } }` |
| `POST /marketing/workspace/layout` | Body: `{ layout: TabLayout, expectedVersion: number }`. Validates `expectedVersion === state.layoutVersion`, increments `version`, persists `state.layout`! Needed by Tier 1/2/3 (`acceptance` toggle, rename, reorder, reload persistence). | `{ organizationId, grantsPermissions: false, version: state.layoutVersion, layout: state.layout }` |
| `GET /marketing/notifications/unread-count` | **`organizationId === session.organizationId && Number.isInteger(unreadCount)`** (`workspace-shell.tsx:125`) | `{ organizationId, unreadCount: number }` |
| `POST /marketing/workspace/usage` | Body: `{ tabId }`. Called when `usageEnabled === true`. | `{ recorded: true }` |
| `POST /marketing/sessions` | Called by `/api/auth/onboarding` (`onboarding/route.ts:24-29`). | `{ sessionId: "11111111-1111-4111-8111-111111111111" }` |
| `POST /marketing/sessions/revoke` | Called by `/api/auth/logout` (`logout/route.ts:10`). | `{ revoked: true }` |
| `POST /marketing/tenancy/onboarding` | Called by `/api/auth/onboarding` (`onboarding/route.ts:20`). Body: `{ companyName }`. | `{ organizationId, companyName, created: true }` |
| **Control Routes** | `GET /__health`, `POST /__reset`, `GET /__state`, `POST /__prefs` (optional shortcut to switch locale/layout in state if needed, in addition to real UI POSTs) | Standard JSON `200` |

> **Note on `/onboarding`:** `apps/web/src/app/onboarding/page.tsx` is a Server Component that reads `__Host-medsol_onboarding` cookie directly via `unseal<PendingOnboarding>`. When no cookie is present, it renders `"Create your workspace"` + `"Sign in"` link without calling any upstream API. When a sealed `PendingOnboarding` cookie is present and `MARKETING_SELF_SERVE_ONBOARDING_ENABLED="true"`, submitting the form hits `POST /api/auth/onboarding` → `POST /marketing/tenancy/onboarding` + `POST /marketing/sessions` → redirects `303` to `/app/company`.

---

## 3. Exhaustive Endpoint & JSON Shape Catalog (Grouped by All 6 Journeys / 52 Tabs)

### Journey 01 — Today (`home`, `dashboards`, `inbox`, `tasks`, `support`)

#### Tab 01: `home` (`apps/web/src/app/app/home-tab.tsx`)
- **`GET /marketing/brief/daily`** *(Mount)*
  - **Strict check:** `v.organizationId === session.organizationId` (`home-tab.tsx:20`).
  - **Shape:**
    ```json
    {
      "organizationId": "tenant-sanctuary",
      "headline": "2 approvals waiting and 3 upcoming marketing moments this month.",
      "date": "2026-12-06",
      "sections": [
        {
          "id": "approvals", "title": "Approvals waiting", "count": 2,
          "items": [
            { "label": "Q1 Respiratory Awareness", "detail": "Pending director sign-off", "link": "/app/approvals", "severity": "ACTION" },
            { "label": "HCP Symposium Deck", "detail": "Claims review ready", "link": "/app/compliance", "severity": "WARNING" }
          ]
        }
      ]
    }
    ```
- **`GET /marketing/calendar/observances`** *(Mount; query `from`, `to`, `excludeSomber`, etc.)*
  - **Strict check (`home-tab.tsx:29` & `observance-calendar-studio.tsx:47`):** `v.organizationId === organizationId && v.schedulesCreated === false && v.externalEffectsAuthorized === false && Array.isArray(v.occurrences)`.
  - **Shape:**
    ```json
    {
      "organizationId": "tenant-sanctuary",
      "from": "2026-12-06", "to": "2027-03-06",
      "schedulesCreated": false, "externalEffectsAuthorized": false,
      "totalMatched": 2, "truncated": false, "catalogSize": 120, "undated": [],
      "occurrences": [
        {
          "observanceId": "world-health-day", "name": "World Health Day", "category": "AWARENESS",
          "startDate": "2026-12-18", "endDate": "2026-12-18", "durationDays": 1,
          "countries": "GLOBAL", "industries": ["HEALTHCARE_MEDICAL"],
          "sensitivity": "AWARENESS", "authority": "WHO",
          "dateCertainty": "EXACT", "certaintyNote": null,
          "prepStartDate": "2026-11-27", "leadDays": 21, "relevance": 95,
          "matchedBecause": ["industry:HEALTHCARE_MEDICAL"], "note": null,
          "guidance": "Lead with education; back clinical claims with references.",
          "source": "PLATFORM_CATALOG"
        }
      ]
    }
    ```

#### Tab 02: `dashboards` (`apps/web/src/features/dashboards/DashboardsHome.tsx`)
- **`GET /marketing/dashboards/layouts`** *(Mount)*
  - **Shape:** `{ catalog: Array<{ type: "kpi"|"bar"|"line"|"table"|"list", source: string, field: string, title: string }>, layouts: Array<{ dashboardId: string, title: string|null, shared: boolean, version: number, widgets: Widget[] }>, brands: [{ id: "brand-1", name: "MedSol Clinical" }] }`
  - Include catalog items for sources `"executive"`, `"campaigns"`, `"approvals"`, `"workload"`, `"ai-usage"`, `"custom-kpis"`.
- **`POST /marketing/dashboards/layouts`** and **`POST /marketing/dashboards/layouts/shared`** *(Save layout)*
  - Updates `state.dashboardLayouts`, returns `{ dashboardId, version, widgets, shared }`.
- **`GET /marketing/dashboards/:source`** where `:source` ∈ `executive | campaigns | approvals | workload | ai-usage | custom-kpis` *(Mount + view switch)*
  - **Shape:**
    ```json
    {
      "organizationId": "tenant-sanctuary",
      "asOf": "2026-12-06T12:00:00.000Z",
      "widgets": {
        "campaigns": { "source": "executive", "value": [{ "status": "LIVE", "count": 2 }, { "status": "APPROVAL_PENDING", "count": 1 }] },
        "approvals": { "source": "executive", "value": { "pending": 2, "overdue": 0 } },
        "incidents": { "source": "executive", "value": { "open": 0 } },
        "notifications": { "source": "executive", "value": { "unread": 2 } },
        "publications": { "source": "executive", "simulated": true, "value": [{ "channel": "LINKEDIN", "count": 4 }] },
        "tasks": { "source": "workload", "value": [{ "status": "IN_PROGRESS", "count": 3 }, { "status": "TODO", "count": 2 }] },
        "cost": { "source": "ai-usage", "value": { "estimatedUsd": 42.5, "runs": 18 } },
        "kpis": { "source": "custom-kpis", "value": [{ "name": "HCP Reach", "value": 84 }] }
      }
    }
    ```
- **`GET /marketing/campaigns/portfolio`** *(Mount on `executive`, `campaigns`, `budget`, also used by `CampaignsBoard`, `StrategyWorkspace`, `ApprovalsInbox`!)*
  - **IMPORTANT:** This single payload serves 4 consumers — include ALL fields unioned cleanly:
    ```json
    {
      "brandRestricted": false,
      "brandOptions": [{ "id": "brand-1", "name": "MedSol Clinical" }],
      "objectiveOptions": [{ "id": "obj-1", "name": "Q1 HCP Education", "status": "ACTIVE" }],
      "campaigns": [
        {
          "id": "camp-1", "campaignId": "camp-1", "name": "Q1 Respiratory Awareness", "status": "APPROVAL_PENDING", "version": 2,
          "strategyApproved": true,
          "next": { "text": "Review campaign approval", "tab": "approvals" },
          "moves": [{ "to": "LIVE", "ready": true, "gates": [] }],
          "money": { "currency": "USD", "plannedMinor": 5000000, "committedMinor": 2500000, "actualMinor": 1200000 },
          "budget": { "currency": "USD", "plannedMinor": 5000000, "committedMinor": 2500000, "actualMinor": 1200000 },
          "results": { "leads": "48", "spendMicros": "12000000000", "revenueMicros": "38000000000", "currency": "USD", "returnOnSpend": 3.17, "spendMicrosPerLead": "250000000", "status": "REPORTED" },
          "budgetsByCurrency": [{ "currency": "USD", "plannedMinor": 5000000, "committedMinor": 2500000, "actualMinor": 1200000 }],
          "resultsByCurrency": [{ "currency": "USD", "spendMicros": "12000000000", "revenueMicros": "38000000000", "returnOnSpend": 3.17 }]
        }
      ],
      "budgetsByCurrency": [{ "currency": "USD", "plannedMinor": 5000000, "committedMinor": 2500000, "actualMinor": 1200000 }],
      "resultsByCurrency": [{ "currency": "USD", "spendMicros": "12000000000", "revenueMicros": "38000000000", "returnOnSpend": 3.17 }],
      "totals": { "currency": "USD", "plannedMinor": 5000000, "committedMinor": 2500000, "actualMinor": 1200000 },
      "mixedBudgetCurrencies": false,
      "lessons": [{ "closeoutId": "close-1", "lessonIndex": 0, "campaignId": "camp-1", "text": "Lead with peer-reviewed charts", "tags": ["hcp"] }]
    }
    ```
- **`GET /marketing/integrations/live-connectors`** *(Mount on `channels` dashboard & `integrations` tab)*
  - **Shape:** `{ externalEffectsAuthorized: false, connectors: [{ id: "meta-ads-read", name: "Meta Ads Insights", family: "ADS", effect: "READ", serves: ["performance"], allowed: false, credentialConfigured: false, blocks: [{ code: "DEPLOYMENT_EFFECTS_OFF", text: "Deployment external effects are off" }] }] }`
- **`GET /marketing/agents/sla`** *(Query `?days=30`; Mount on `ai-usage` dashboard & `agents` tab)*
  - **Shape:** `{ currency: "USD", organizationCurrency: "USD", rateDate: "2026-12-06", days: 30, targetMinutes: 15, sampled: false, agents: [{ agentId: "MKT-SCI-001", name: "Scientific Content Specialist", runs: 12, completed: 11, failed: 1, open: 0, stuck: 0, withinTarget: 11, missedTarget: 1, onTimeRate: 0.92, p50Ms: 240000, p95Ms: 620000, spend: { settledRuns: 11, estimatedMicros: "4200000" } }], budget: { limitMicros: "50000000", reservedMicros: "1000000", spentMicros: "4200000" } }`

#### Tab 03: `inbox` (`NotificationsInbox.tsx` + `MySessions.tsx`)
- **`GET /marketing/notifications`** *(Mount; optional `?unread=1&cursor=...`)*
  - **Strict check (`NotificationsInbox.tsx:26`):** `v.organizationId === session.organizationId && v.userId === session.userId && v.authorizesActions === false`!
  - **Shape:** `{ organizationId, userId, unreadCount: 2, nextCursor: null, authorizesActions: false, items: [{ id: "notif-1", type: "approval.requested", severity: "ACTION", title: "Approval requested", body: "Q1 Respiratory Awareness awaits review.", link: "/app/approvals", readAt: null, createdAt: "2026-12-06T09:00:00.000Z" }] }`
- **`POST /marketing/notifications/read`** → marks read in state, updates `unreadCount`, returns `{ updated: true }`.
- **`GET /marketing/notifications/preferences`** → `{ version: 1, briefHourUtc: 8, preferences: { "approval.requested": ["IN_APP"] }, events: [{ type: "approval.requested", label: "Approval requested from you", severity: "ACTION", mutable: true, defaultChannels: ["IN_APP"] }, { type: "incident.opened", label: "Incident opened", severity: "CRITICAL", mutable: false, defaultChannels: ["IN_APP"] }, { type: "brief.daily", label: "Daily operating brief", severity: "INFO", mutable: true, defaultChannels: ["IN_APP"] }] }`
- **`POST /marketing/notifications/preferences`** → increments `version`, returns `{ version, preferences, briefHourUtc }`.
- **`GET /marketing/me/sessions`** *(Mount)* → `[{ id: "11111111-1111-4111-8111-111111111111", createdAt: "2026-12-06T08:00:00.000Z", expiresAt: "2026-12-06T23:00:00.000Z", current: true }]`
- **`POST /marketing/me/sessions/:id/revoke`** → `{ revoked: true }`.

#### Tab 04: `tasks` (`WorkHome.tsx` + `BriefIntake.tsx` + `WorkDepth.tsx` + `WorkRollover.tsx`)
- **`GET /marketing/work`** *(Mount)*
  - **Shape (`WorkHomeData`):** `{ tasks: [{ id: "task-1", version: 1, title: "Draft Q1 clinical brief", description: "Prepare evidence-backed key messages", type: "STANDARD", status: "IN_PROGRESS", priority: "HIGH", assignee: "user-admin", estimateMinutes: 120, dependencies: [], watchers: [], checklist: [{ label: "Check claims", done: true }], dueAt: "2026-12-10T12:00:00.000Z", sla: "RUNNING", agency: null }], catalog: [{ id: "svc-1", name: "Campaign Brief", version: 1, requiredFields: ["audience"], defaultAssigneeRole: "MARKETING_MANAGER", enabled: true, policy: { targetMinutes: 1440, warningMinutes: 240 } }], requests: [{ id: "req-1", version: 1, title: "HCP brochure update", serviceId: "svc-1", status: "NEW", requestedBy: "user-admin" }], users: [{ id: "user-admin", name: "Admin User", role: "ADMIN" }, { id: "user-reviewer", name: "Reviewer User", role: "MARKETING_DIRECTOR" }], capacity: [{ assignee: "user-admin", estimateMinutes: 120, weeklyMinutes: 2400, overAllocated: false }], workflowGates: [] }`
- **`GET /marketing/work/weekly-plan`** *(Mount)* → `{ proposals: [{ id: "prop-1", title: "Finalize Q1 clinical brief", reason: "Due within 4 days" }] }`
- **`GET /marketing/work/recurrence`** *(Mount)* → `{ rules: [], requests: [], users: [{ id: "user-admin", name: "Admin User" }, { id: "user-reviewer", name: "Reviewer User" }], gates: [] }`
- **Interactive POSTs:** `POST /marketing/work/tasks` (appends task!), `POST /marketing/work/requests`, `POST /marketing/work/requests/intake`, `POST /marketing/work/requests/:id/triage`, `POST /marketing/work/requests/:id/delivery`, `POST /marketing/work/catalog`, `POST /marketing/work/capacity`, `POST /marketing/work/tasks/:id/edit`, `POST /marketing/work/tasks/:id/transition`, `POST /marketing/work/tasks/:id/decide`, `POST /marketing/work/recurrence`, `POST /marketing/work/recurrence/:id/action`, `POST /marketing/work/gates/:id/reassign`.

#### Tab 05: `support` (`SupportDesk.tsx` + `SupportDepth.tsx`)
- **`GET /marketing/support`** *(Mount)*
  - **Shape:** `{ tickets: [{ id: "tkt-1", version: 1, title: "Clarify Arabic export font", category: "DATA", priority: "NORMAL", description: "Check PDF font rendering", status: "OPEN", dueAt: "2026-12-12T12:00:00.000Z", overdue: false, requestedBy: "user-admin", assignedTo: null, resolution: null, pausedAt: null }], users: [{ id: "user-admin", name: "Admin User" }] }`
- **`GET /marketing/support/:id/diagnostics`** → `{ ticketId, safeDiagnostics: true, appVersion: "2.6.0", tab: "support" }`
- **Interactive POSTs:** `POST /marketing/support` (appends ticket), `POST /marketing/support/:id/action`, `POST /marketing/support/:id/sla-exception`.

---

### Journey 02 — Strategy & Plan (`company`, `goals`, `budget`, `campaigns`, `strategy`, `journey`, `calendar`, `events`, `field`, `engagements`)

#### Tab 06: `company` (`CompanySetup.tsx` + `ContextImportPanel.tsx` + `AgencyClients.tsx`)
- **`GET /marketing/company/context`** *(Mount — CRITICAL for K5-pilot & Tier 4!)*
  - **Shape:**
    ```json
    {
      "approved": null,
      "working": {
        "id": "ctx-1", "version": 1, "status": "DRAFT",
        "submittedBy": "user-admin", "decidedBy": null,
        "content": {
          "companyName": "MedSol Sanctuary Labs",
          "description": "Evidence-led healthcare diagnostics and clinical education.",
          "industries": ["HEALTHCARE_MEDICAL"], "countries": ["EG", "SA", "AE"], "languages": ["en", "ar"],
          "products": [{ "name": "RespiCare Dx", "category": "Diagnostics", "lifecycle": "GROWTH", "markets": ["EG", "SA"] }],
          "audiences": [{ "name": "Pulmonologists", "type": "HCP", "needs": "Validated clinical evidence" }],
          "competitors": [{ "name": "BioMetric Corp", "notes": "Regional lab chain" }],
          "goals": [{ "text": "Expand HCP education reach", "metric": "Reached HCPs", "target": "2500", "by": "2027-06-30" }],
          "annualBudget": { "amountMinor": 25000000, "currency": "USD" },
          "channels": ["LINKEDIN", "EMAIL"], "regulatoryRegimes": ["HIPAA"],
          "team": { "size": 12, "agencies": ["Studio North"] },
          "brandSummary": "Calm, scientifically grounded medical communications."
        }
      },
      "history": [{ "version": 1, "status": "DRAFT", "decidedBy": null }],
      "canEdit": true, "canDecide": true,
      "completeness": { "percent": 85, "sections": [{ "id": "company", "label": "Company", "complete": true }], "warnings": [] },
      "agentBrief": "MedSol Sanctuary Labs — Healthcare diagnostics (EG, SA, AE).",
      "setupRequired": false
    }
    ```
  - **Stateful mutations (CRITICAL for Tier 3/4 & K5-pilot):**
    - `POST /marketing/company/context` (`{ context, expectedVersion }`) → saves new `working` with `status: "DRAFT"`, `version: expectedVersion + 1`, `submittedBy: actor.userId`.
    - `POST /marketing/company/context/:id/submit` → transitions `working.status = "IN_REVIEW"`, `submittedBy = actor.userId`.
    - `POST /marketing/company/context/:id/decide` (`{ decision: "APPROVED" | "REJECTED", rationale? }`) → enforces maker ≠ checker (`working.submittedBy === actor.userId` -> `403`); if `APPROVED`, promotes `working` to `approved` (`status: "APPROVED"`, `decidedBy: actor.userId`) and clears `working: null`.
- **`GET /marketing/company/context/review-dates`** *(Mount via `ContextImportPanel`)* → `{ sections: [{ section: "Company", lastReviewedAt: "2026-12-01T00:00:00.000Z", nextReviewAt: "2027-03-01T00:00:00.000Z", stale: false }], historyTruncated: false }`
- **`POST /marketing/company/context/import/preview`** & **`/save`** → `{ fields: [], rejected: [], sourceDigest: "sha256:mock" }`
- **`GET /marketing/tenancy/agency-clients`** *(Mount via `AgencyClients`)* → `[]` (array of `Client`)
- **`POST /marketing/tenancy/agency-clients/:id/accept`** → `{ accepted: true }`

#### Tab 07: `goals` (`GoalsAndKpis.tsx` + `KpiDepth.tsx` + `QuarterlyPlanning.tsx` + `CustomKpis.tsx`)
- **`GET /marketing/goals`** *(Mount)* → `{ goals: [{ id: "obj-1", name: "Q1 HCP Education" }], kpis: [{ id: "kpi-1", version: 1, objectiveId: "obj-1", name: "Verified HCP Registrations", unit: "registrations", direction: "INCREASE", baseline: 400, target: 1200, actual: 680, period: "2026-Q4", state: "ON_TRACK", source: "MANUAL", corrective: null, correctiveTaskId: null }] }`
- **`GET /marketing/plans`** *(Mount — also Tab 08 `budget`)* → `{ currency: "USD", lines: [{ id: "line-1", version: 1, year: 2026, quarter: 4, program: "HCP Education", tactic: "Medical Webinars", market: "EG", channel: "EMAIL", currency: "USD", plannedMinor: 5000000, committedMinor: 2500000, actualMinor: 1200000, varianceMinor: 3800000, forecastMinor: 4200000, availableMinor: 2500000, status: "APPROVED" }], purchases: [{ id: "po-1", version: 1, planLineId: "line-1", title: "Symposium Production", status: "PO_RECORDED", committedMinor: 1500000, actualMinor: 900000, quotes: [{ supplier: "MedEvents Ltd", minor: 1500000, scope: "AV + Venue", attachments: [] }], selectedQuote: 0, poRef: "PO-2026-001", currency: "USD" }], campaigns: [{ id: "camp-1", name: "Q1 Respiratory Awareness" }], brands: [{ id: "brand-1", name: "MedSol Clinical" }], products: [{ id: "prod-1", name: "RespiCare Dx" }], users: [{ id: "user-admin", name: "Admin User" }], launches: [{ id: "launch-1", version: 1, productId: "prod-1", markets: ["EG", "SA"], launchDate: "2027-02-01", status: "DRAFT", checklist: [] }], closeouts: [{ id: "close-1", version: 1, campaignId: "camp-1", status: "DRAFT", lessons: [], obligations: "Archive approved materials" }], allocations: [{ currency: "USD", quarter: 4, channel: "EMAIL", productId: "prod-1", plannedMinor: 5000000, committedMinor: 2500000, actualMinor: 1200000 }] }`
- **`GET /marketing/goals/history`** *(Mount via `KpiDepth`)* → `{ targets: [{ id: "kpi-1", objectiveId: "obj-1", name: "Verified HCP Registrations", unit: "registrations", period: "2026-Q4", actual: 680 }], history: [], reviews: [] }`
- **`GET /marketing/objectives/quarterly`** *(Mount via `QuarterlyPlanning`; `?period=...`)* → `{ users: [{ id: "user-admin", name: "Admin User" }], objectives: [{ id: "obj-1", name: "Q1 HCP Education", status: "ACTIVE", period: "2026-Q4", ownerUserId: "user-admin", version: 1, keyResults: [] }] }`
- **`GET /marketing/kpis/custom`** *(Mount via `CustomKpis`)* → `{ kpis: [], catalog: [{ key: "campaigns.live", label: "Live campaigns" }], recipients: [{ id: "user-admin", name: "Admin User" }] }`
- **`GET /marketing/kpis/custom/:id/history`** → `{ history: [] }`
- **Interactive POSTs:** `goals/kpis`, `goals/kpis/:id/observe`, `goals/kpis/:id/corrective`, `goals/rollup`, `goals/monthly-review`, `objectives`, `objectives/quarterly/rollover`, `objectives/:id/review`, `kpis/custom`, `kpis/custom/:id/:action`.

#### Tab 08: `budget` (`PlansAndBudget.tsx` + `PlanDepth` + `ProcurementDesk` + `ProductPortfolio` + `LaunchReadiness` + `PurchaseOrderAmendments` + `CampaignSettlementEvidence`)
- **`GET /marketing/plans`** *(see Tab 07)*
- **`GET /marketing/plans/finance-depth`** *(Mount via `PlanDepth` & `ProcurementDesk`)* → `{ lines: [...], amendments: [], scenarios: [], purchases: [{ id: "po-1", version: 1, title: "Symposium Production", status: "PO_RECORDED", committedMinor: 1500000, actualMinor: 900000, currency: "USD", poRef: "PO-2026-001", createdBy: "user-admin" }] }`
- **`GET /marketing/plans/exchange-rates`** *(Mount via `PlanDepth`)* → `{ rates: [{ id: "fx-1", version: 1, status: "APPROVED", fromCurrency: "EUR", toCurrency: "USD", rate: "1.08", effectiveOn: "2026-12-01", sourceReference: "ECB", createdBy: "user-admin" }] }`
- **`GET /marketing/plans/portfolio`** *(Mount via `ProductPortfolio`)* → `{ products: [{ id: "prod-1", name: "RespiCare Dx", lifecycle: "GROWTH" }], portfolio: [], entitlements: [] }`
- **`GET /marketing/launches/readiness`** *(Mount via `LaunchReadiness`)* → `{ launches: [{ id: "launch-1", version: 1, status: "DRAFT", markets: ["EG", "SA"], launchDate: "2027-02-01", evidence: [] }] }`
- **`GET /marketing/plans/purchases/:id/order-amendments`** *(Mount when `purchase.poRef` truthy)* → `{ purchaseVersion: 1, amendments: [] }`
- **`GET /marketing/plans/closeouts/:id/settlement-evidence`** *(Mount per closeout)* → `{ closeoutVersion: 1, closeoutStatus: "DRAFT", purchases: [{ id: "po-1", title: "Symposium Production", actualMinor: 900000, currency: "USD" }], evidence: [] }`
- **Interactive POSTs:** `plans/lines`, `plans/lines/:id/submit|decide`, `plans/purchases`, `plans/purchases/:id/quotes|submit|decide|po|delivery|invoice|reconcile|order-amendments`, `plans/amendments`, `plans/scenarios`, `plans/fx-preview`, `plans/exchange-rates`, `plans/portfolio/:id/revision|review|entitlements|entitlement-review`, `plans/closeouts`, `plans/closeouts/:id/submit|decide|lessons|archive|settlement-evidence`, `launches`, `launches/:id/submit|decide|source-sync|territory-action`.

#### Tab 09: `campaigns` (`CampaignsBoard.tsx`)
- **`GET /marketing/campaigns`** *(Mount — also used by `StrategyWorkspace`, `JourneyWorkspace`, `SocialPublishing`, `PerformanceConsole`, `CampaignReadinessBoard`, `AdvertisingMonitor`, `SyntheticEmailStudio`)*
  - **Strict check (`campaign-readiness-board.tsx:75`):** MUST be a JSON array (`length <= 100`) where every item satisfies `isCampaignSummary`: `{ id, code, name, status, riskLevel, version, objectiveId, brandId, updatedAt }`.
  - **Shape:** `[{ id: "camp-1", code: "RESP-Q1", name: "Q1 Respiratory Awareness", status: "APPROVAL_PENDING", riskLevel: "R1", version: 2, objectiveId: "obj-1", brandId: "brand-1", updatedAt: "2026-12-06T10:00:00.000Z" }]`
- **`GET /marketing/campaigns/:id`** *(Individual campaign lookup — EXCEPT `portfolio`, which returns `Portfolio` above!)*
- **`GET /marketing/objectives`** *(Mount)* → `[{ id: "obj-1", name: "Q1 HCP Education", status: "ACTIVE" }]`
- **`GET /marketing/campaigns/portfolio`** *(Mount — see Tab 02)*
- **`POST /marketing/campaigns`** *(Interactive create — Tier 3/4!)* → appends new campaign to `state.campaigns` & `state.portfolio.campaigns`, returns created campaign `{ id, code, name, status: "DRAFT", riskLevel, version: 1, objectiveId, brandId, updatedAt }`.
- **`POST /marketing/campaigns/transition`** → updates campaign `status` & increments `version`.

#### Tab 10: `strategy` (`StrategyWorkspace.tsx` + `CampaignStrategy.tsx`)
- **`GET /marketing/campaigns`** + **`GET /marketing/campaigns/portfolio`** *(Mount)*
- **`GET /marketing/campaigns/:id/strategy`** *(On campaign select)* → `{ approved: null, working: null, approvedSummary: null, workingSummary: null, canEdit: true, canDecide: true, campaign: { id, name, status }, history: [] }`
- **`POST /marketing/campaigns/:id/strategy`** + **`/:wid/submit|decide`** → saves/submits/decides strategy.
- **`GET /marketing/custom-fields/:objectType`** *(Called by `OwnerRecordFields` on `CAMPAIGN`, `TASK`, etc.)* → `{ definitions: [], objects: [], canEdit: true, label: objectType }`
- **`POST /marketing/learning/knowledge`** *(Send closeout lesson to Knowledge)* → `{ id: "doc-new", status: "PENDING_REVIEW" }`

#### Tab 11: `journey` (`JourneyWorkspace.tsx` + `OfflineCampaignJourneyStudio` + `PersistentLayeredDesignStudio` + `SyntheticChannelPlanStudio`)
- **`GET /marketing/campaigns`** + **`GET /marketing/products`** *(Mount)*
  - `GET /marketing/products` → `[{ id: "prod-1", code: "RESPI-01", name: "RespiCare Dx", lifecycle: "ACTIVE" }]`
- **`GET /marketing/objectives`** + **`GET /marketing/tenancy/brands`** *(Mount via `OfflineCampaignJourneyStudio`)*
  - `GET /marketing/tenancy/brands` → `[{ id: "brand-1", name: "MedSol Clinical", status: "ACTIVE" }]`
- **`GET /marketing/journeys/:campaignId`** *(On campaign select & `CampaignReadinessBoard`)* → full journey object (same shape as `simulated-upstream.mjs:35-62` with `offlineSimulationOnly: true, externalEffectsAuthorized: false`).
- **`GET /marketing/campaigns/:id/channel-plans`** → `[]` (or `{ plans: [] }` — check `synthetic-channel-plan-studio.tsx`: returns array of `Plan`).
- **`GET /marketing/assets`** + **`GET /marketing/assets/:id`** → see Tab 19.

#### Tab 12: `calendar` (`CalendarWorkspace.tsx` + `ObservanceCalendarStudio` + `EditorialCalendarStudio`)
- **`GET /marketing/calendar/industry-packs`** *(Mount)* → `{ packs: [{ id: "HEALTHCARE_MEDICAL", label: "Healthcare & Medical", regulated: true }] }`
- **`GET /marketing/calendar/observances`** *(Mount / Search — see Tab 01)*
- **`GET /marketing/calendar/observances/ics`** → `{ organizationId, filename: "moments.ics", ics: "BEGIN:VCALENDAR\nEND:VCALENDAR" }`
- **`GET /marketing/publications/editorial-calendar/brands`** *(Mount on Schedule sub-view)* → `{ brands: [{ id: "brand-1", name: "MedSol Clinical" }] }`
- **`GET /marketing/publications/editorial-calendar`** *(Query `brandId`, `start`, `end`, `spacingMinutes`)*
  - **Strict check (`editorial-calendar-studio.tsx:40-42`):** `v.organizationId === organizationId && v.brandId === brand && v.scheduleChanged === false && v.externalEffectsAuthorized === false && v.engagementOptimizationVerified === false && v.providerOptimizationVerified === false && Array.isArray(v.entries) && Array.isArray(v.conflicts) && Array.isArray(v.suggestions)`.
  - **Shape:** `{ organizationId, brandId, start, end, asOf, spacingMinutes: 60, scheduleChanged: false, externalEffectsAuthorized: false, engagementOptimizationVerified: false, providerOptimizationVerified: false, entries: [], conflicts: [], suggestions: [], pendingMoves: [] }`

#### Tab 13: `events` (`EventsHome.tsx` + `HandoffPanel.tsx`)
- **`GET /marketing/events`** *(Mount)* → `{ currency: "USD", events: [{ id: "evt-1", version: 1, status: "PLANNED", title: "MENA Pulmonology Webinar", eventType: "WEBINAR", purpose: "HCP CME session", audience: "Pulmonologists", venue: "Virtual", virtual: true, startsAt: "2027-01-15T14:00:00.000Z", endsAt: "2027-01-15T16:00:00.000Z", timeZone: "Africa/Cairo", capacity: 200, currency: "USD", goals: { leads: 80, meetings: 12, attendance: 120, pipelineMinor: 0 }, budget: [], checklist: [], runOfShow: [], registered: 45, waitlisted: 0, checkedIn: 0, consentedLeadCount: 38, roi: null }], vendors: [], registrations: [], creators: [], communications: [], users: [{ id: "user-admin", name: "Admin User" }] }`
- **`GET /marketing/events/handoffs`** *(Mount via `HandoffPanel`)* → `{ handoffs: [], templates: [{ id: "tpl-evt", kind: "EVENT", tasks: [["Follow-up email", 2]] }], regulated: true, registrations: [], users: [{ id: "user-admin", name: "Admin User" }], allocations: [{ id: "line-1", name: "HCP Education" }] }`
- **Interactive POSTs:** `events`, `events/:id/schedule|transition|vendors|registrations|outcomes`, `events/handoffs`, `creators`, `internal-comms`.

#### Tab 14: `field` (`FieldMarketing.tsx` + `SupplierInvoiceLinks.tsx` + `HandoffPanel.tsx`)
- **`GET /marketing/field`** *(Mount)* → `{ currency: "USD", stocks: [], recalls: [], placements: [], claims: [], trade: [], products: [{ id: "prod-1", name: "RespiCare Dx" }] }`
- **`GET /marketing/field/handoffs`** *(Mount)* → `{ handoffs: [], templates: [], regulated: true, users: [{ id: "user-admin", name: "Admin User" }], allocations: [{ id: "line-1", name: "HCP Education" }] }`
- **`GET /marketing/field/cofund/:claimId/invoices`** *(Mount per co-fund claim)* → `{ claimVersion: 1, status: "DRAFT", createdBy: "user-admin", claimMinor: 50000, currency: "USD", allocations: [], candidates: [] }`

#### Tab 15: `engagements` (`ProfessionalEngagement.tsx` + `HandoffPanel.tsx`)
- **`GET /marketing/engagements`** *(Mount)* → `{ currency: "USD", engagements: [{ id: "eng-1", version: 1, status: "DRAFT", engagementType: "ADVISORY_BOARD", professional: { name: "Dr. Layla Mansour", specialty: "Pulmonology", institution: "Cairo Medical Center", country: "EG" }, purpose: "Clinical guidelines review", deliverables: "Advisory summary", fmvRef: "FMV-2026-EG", compensationMinor: 150000, currency: "USD", plannedDate: "2027-01-20", deliveryEvidence: null }] }`
- **`GET /marketing/engagements/handoffs`** *(Mount)* → `{ handoffs: [], templates: [], regulated: true, users: [{ id: "user-admin", name: "Admin User" }], allocations: [{ id: "line-1", name: "HCP Education" }] }`
- **`GET /marketing/engagements/transparency-summary`** *(Inspect button)* → `{ count: 1, totalMinor: 150000, currency: "USD" }`
- **`POST /marketing/engagements/disclosure`** → `{ filename: "disclosure.csv", csv: "id,professional\neng-1,Dr. Layla Mansour\n" }`

---

### Journey 03 — Create & Review (`brand`, `templates`, `content`, `creative`, `collateral`, `media`, `motion`, `localization`, `ugc`, `compliance`)

#### Tab 16: `brand` (`BrandVoice.tsx` + `VoiceEvidencePanel.tsx` + `BrandClaimPolicy.tsx`)
- **`GET /marketing/brand-voice`** *(Mount)* → `{ approved: { id: "bv-1", version: 1, status: "APPROVED", submittedBy: "user-reviewer", content: { personality: "Calm clinical authority", traits: { warmth: 70, formality: 65 }, preferredWords: ["evidence-backed", "clinical"], bannedWords: ["miracle", "guaranteed"], examples: [] } }, working: null, history: [{ version: 1 }], canEdit: true, canDecide: true }`
- **`GET /marketing/brand-voice/guidelines`** *(Mount via `VoiceEvidencePanel` `useWorkspaceOptions(..., "brands")`)* → `{ brands: [{ id: "brand-1", name: "MedSol Clinical" }], voice: { version: 1, scopeKey: "org" }, export: { html: "<p>Brand voice guidelines</p>", markdown: "# Brand voice guidelines" } }`
- **`GET /marketing/brand-voice/guidelines/:brandId`** → same shape.
- **`GET /marketing/brand-voice/examples`** *(Mount via `VoiceEvidencePanel`)* → `{ examples: [] }`
- **`GET /marketing/brand/policies`** *(Mount via `BrandClaimPolicy`; optional `?brandId=...`)* → `{ brands: [{ id: "brand-1", name: "MedSol Clinical" }], claims: [], sources: [{ id: "doc-1", title: "Clinical Evidence Summary" }], profile: { approved: null, working: null, history: [] } }`
- **Interactive POSTs:** `brand-voice`, `brand-voice/score`, `brand-voice/foundation`, `brand-voice/:id/submit|decide`, `brand-voice/term-proposal`, `brand/policies/:brandId`.

#### Tab 17: `templates` (`TemplateLibrary.tsx`)
- **`GET /marketing/templates`** *(Mount)* → `{ items: [{ id: "tpl-1", version: 1, title: "Clinical Social Card", status: "APPROVED", createdBy: "user-admin", slots: [{ layer: "headline", type: "TEXT", maxLength: 80 }], formats: ["SQUARE", "PORTRAIT"], locales: ["en", "ar"] }], revisions: [], rights: [] }`

#### Tab 18: `content` (`ContentStudio.tsx` + `CopyVariants.tsx`)
- **`GET /marketing/drafts`** *(Mount)*
  - **Strict check (`ContentStudio.tsx:41`):** `v.organizationId === session.organizationId`!
  - **Shape:** `{ organizationId, drafts: [{ id: "draft-1", kind: "SOCIAL_POST", channel: "LINKEDIN", language: "en", title: "Respiratory Screening Guide", status: "DRAFT", source: "TEMPLATE", brandId: "brand-1", brandPolicyPin: null, content: { headline: "Early screening improves outcomes", body: "Review the latest peer-reviewed diagnostic protocol.", cta: "Read clinical brief", hashtags: ["#Pulmonology"] }, qualityFlags: [], blockers: 0, brief: "HCP LinkedIn awareness post", version: 1, updatedAt: "2026-12-06T09:00:00.000Z", requiresHumanReview: true, published: false }] }`
- **`GET /marketing/ai/status`** *(Mount)* → `{ brandRestricted: false, mode: "SIMULATED", realModel: false, label: "Simulated template mode", brands: [{ id: "brand-1", name: "MedSol Clinical" }], budget: { limitUsd: 500, estimatedSpentUsd: 42.5 } }`
- **`GET /marketing/copy-variants`** *(Mount via `CopyVariants`)* → `{ campaigns: [{ id: "camp-1", name: "Q1 Respiratory Awareness" }], items: [] }`
- **Interactive POSTs:** `drafts/generate`, `drafts/:id/revise|archive`, `calendar/plan-proposals`, `copy-variants`.

#### Tab 19: `creative` (`CreativeGovernanceStudio` + `RepurposingBoard` + `ContentSeriesPlans`)
- **`GET /marketing/assets`** *(Mount)* → `[{ id: "asset-1", brandId: "brand-1", title: "Q1 Clinical Infographic", version: 1, status: "DRAFT" }]`
- **`GET /marketing/assets/:id`** → `{ id: "asset-1", brandId: "brand-1", title: "Q1 Clinical Infographic", version: 1, status: "DRAFT", revisions: [{ id: "rev-1", version: 1, sourceKind: "LAYERED", renditionDigest: "sha256:mock", offlinePreviewAvailable: true, layeredPreviewAvailable: true, rightsReviewedAt: null }] }`
- **`GET /marketing/tenancy/brands`** *(Mount)* → `[{ id: "brand-1", name: "MedSol Clinical", status: "ACTIVE" }]`
- **`GET /marketing/me/permissions`** *(Mount inside `CreativeGovernanceStudio`)* → see Section 2.
- **`GET /marketing/repurposing`** *(Mount via `RepurposingBoard` — ALSO used by `useWorkspaceOptions("repurposing", ..., "claims")`!)*
  - **Shape:** `{ items: [], revisions: [], rights: [], claims: [{ id: "claim-1", name: "Clinically validated specificity" }] }`
- **`GET /marketing/repurposing/series`** *(Mount via `ContentSeriesPlans`)* → `{ plans: [] }`
- **`GET /marketing/products`** *(Mount via `ContentLifecyclePanel`)* → `[{ id: "prod-1", code: "RESPI-01", name: "RespiCare Dx", lifecycle: "ACTIVE" }]`

#### Tab 20: `collateral` (`CollateralStudio.tsx` + `RegulatedCollateralCheck.tsx` + `CollateralExports.tsx`)
- **`GET /marketing/collateral`** *(Mount)* → `{ formats: [{ id: "A4_BROCHURE", width: 2480, height: 3508 }, { id: "DECK_16_9", width: 1920, height: 1080 }], brands: [{ id: "brand-1", name: "MedSol Clinical" }], documents: [{ id: "col-1", version: 1, brandId: "brand-1", title: "HCP Product Brochure", format: "A4_BROCHURE", locale: "en", market: "EG", audience: "HCP", status: "DRAFT", content: { headline: "Precision Diagnostics", body: "Validated protocol overview.", bullets: ["Peer-reviewed"], footer: "For healthcare professionals" } }] }`
- **`GET /marketing/renders`** *(Mount via `CollateralExports`)* → `{ renders: [] }`
- **`GET /marketing/collateral/:id/compliance`** & **`/preview`** → `{ ok: true, checks: [] }`

#### Tab 21: `media` (`MediaEditor.tsx` + `MediaRenders.tsx`)
- **`GET /marketing/media/edit-proposals`** *(Mount)* → `{ revisions: [{ id: "rev-1", version: 1, asset: { title: "Q1 Clinical Infographic" }, rightsExpiresAt: "2027-12-31T00:00:00.000Z" }], proposals: [] }`

#### Tab 22: `motion` (`MotionStudio.tsx`)
- **`GET /marketing/motion`** *(Mount)* → `{ projects: [], jobs: [], tracks: [], brands: [{ id: "brand-1", name: "MedSol Clinical" }], images: [{ id: "img-1", label: "Clinical Hero" }], rights: [{ id: "ugc-1", kind: "MUSIC", title: "Ambient Score License" }], templates: [{ id: "tpl-basic", label: "Clinical Explainer", slots: ["headline", "body"] }], formats: [{ id: "MP4_16_9", label: "16:9 HD", width: 1920, height: 1080 }] }`

#### Tab 23: `localization` (`LocalizationRelease.tsx` + `TranslationMemory.tsx`)
- **`GET /marketing/localization`** *(Mount — include `claims` for `useWorkspaceOptions`!)* → `{ items: [], revisions: [], rights: [], claims: [{ id: "claim-1", name: "Clinically validated specificity" }] }`
- **`GET /marketing/localization/memory`** *(Mount via `TranslationMemory`)* → `{ entries: [{ id: "tm-1", sourceLocale: "en", targetLocale: "ar", sourcePhrase: "Clinical evidence", targetPhrase: "الأدلة السريرية", market: "EG" }] }`
- **`GET /marketing/products`** *(Mount)* → see Tab 11.

#### Tab 24: `ugc` (`UgcRights.tsx` + `RightsAcquisition.tsx` + `AdvocacyProgrammes.tsx` + `RightsUsage.tsx`)
- **`GET /marketing/ugc`** *(Mount — `RightsUsage` ALSO calls `useWorkspaceOptions("ugc", ..., form.targetType)` where `targetType` can be `CAMPAIGN`, `ASSET`, etc., so include empty arrays or options for those keys!)*
  - **Shape:** `{ items: [{ id: "ugc-1", version: 1, kind: "PHOTO", title: "Conference Keynote Photo", creator: "Dr. Karim", status: "GRANTED", effectiveStatus: "GRANTED", expiresAt: "2027-06-30T00:00:00.000Z", rights: { channels: ["SOCIAL"], territories: ["EG", "SA"] } }], CAMPAIGN: [{ id: "camp-1", name: "Q1 Respiratory Awareness" }], ASSET: [{ id: "asset-1", name: "Q1 Clinical Infographic" }], COLLATERAL: [{ id: "col-1", name: "HCP Product Brochure" }] }`
- **`GET /marketing/ugc/acquisitions`** *(Mount)* → `{ rights: [{ id: "ugc-1", title: "Conference Keynote Photo", version: 1 }], acquisitions: [] }`
- **`GET /marketing/ugc/advocacy`** *(Mount)* → `{ programs: [], members: [{ id: "user-admin", name: "Admin User" }] }`
- **`GET /marketing/repurposing`** *(Mount via `AdvocacyProgrammes`)* → see Tab 19.
- **`GET /marketing/ugc/:id/where-used`** → `{ uses: [] }`

#### Tab 25: `compliance` (`RegulatedReview.tsx` + `MlrRounds.tsx`)
- **`GET /marketing/compliance/materials`** *(Mount)* → `{ materials: [{ id: "mat-1", title: "RespiCare Clinical Monograph", jurisdiction: "EG", productType: "MEDICAL_DEVICE", audience: "PROFESSIONAL", status: "READY_FOR_REVIEW", version: 1, approvalCode: null, expiresAt: null, submittedBy: "user-admin", content: { headline: "RespiCare Monograph", body: "Peer-reviewed sensitivity data.", claims: [], sections: {} }, checks: { results: [], verdict: "PASS", blockers: 0, needsHuman: 1 } }] }`
- **`GET /marketing/compliance/claims`** *(Mount)* → `{ references: [{ id: "ref-1", claimText: "98.2% clinical specificity", referenceType: "STUDY", citation: "J. Resp. Med. 2025;14(2):112", validUntil: "2027-12-31", status: "ACTIVE", expired: false }] }`
- **`GET /marketing/compliance/rulebooks`** *(Mount)* → `{ rulebooks: [{ id: "rb-1", scopeKey: "EG:MEDICAL_DEVICE:PROFESSIONAL", version: 1, status: "APPROVED", name: "Egypt Medical Device HCP Rules", validatedBy: "Regulatory Affairs", checks: 12 }] }`
- **`GET /marketing/compliance/rulebooks/starters`** *(Mount)* → `{ templates: [{ name: "GCC Healthcare Starter", jurisdiction: "SA", productType: "MEDICAL_DEVICE", audience: "PROFESSIONAL", scopeKey: "SA:MEDICAL_DEVICE:PROFESSIONAL", sourceNotes: "SFDA baseline" }] }`
- **`GET /marketing/compliance/submissions`** *(Mount via `MlrRounds`)* → `{ submissions: [] }`
- **`GET /marketing/compliance/materials/:id/annotations`** → `{ currentRound: 1, summary: { rounds: 1, open: 0, openMustFix: 0, approvable: true }, annotations: [] }`

---

### Journey 04 — Approve & Publish (`approvals`, `readiness`, `social`, `community`, `email`, `ads`, `web`, `leads`)

#### Tab 26: `approvals` (`ApprovalsInbox.tsx` + `ApprovalCover.tsx`)
- **`GET /marketing/approvals/pending`** *(Mount; query `?view=mine&...`)*
  - **Shape:** `{ items: [{ id: "appr-1", objectType: "CAMPAIGN", objectId: "camp-1", riskLevel: "R1", title: "Q1 Respiratory Awareness", brandId: "brand-1", brandName: "MedSol Clinical", campaignName: "Q1 Respiratory Awareness", requesterName: "Admin User", createdAt: "2026-12-05T10:00:00.000Z", scopeExpiresAt: "2026-12-15T10:00:00.000Z", requestedBy: "user-reviewer", expired: false, canVote: true, actingFor: null, openLevel: 1, steps: [{ name: "Director sign-off", level: 1, votes: 0, required: 1 }] }], brands: [{ id: "brand-1", name: "MedSol Clinical" }], objectTypes: ["CAMPAIGN", "CREATIVE", "PUBLICATION"], nextCursor: null }`
- **`GET /marketing/campaigns/portfolio`** *(Mount)* → see Tab 02.
- **`GET /marketing/approvals/delegations`** *(Mount via `ApprovalCover`)* → `[]`
- **`POST /marketing/approvals/decide`** → `{ decision: body.decision }`
- **`POST /marketing/approvals/delegations`** → `{ id: "del-1", ... }`

#### Tab 27: `readiness` (`CampaignReadinessBoard`)
- **`GET /marketing/campaigns`** + **`GET /marketing/journeys/:id`** *(On refresh or auto-load in M4)* → see Tabs 09 & 11.

#### Tab 28: `social` (`SocialPublishing.tsx` + embedded `EditorialCalendarStudio` + `SocialDiscussionTriageLab`)
- **`GET /marketing/campaigns`** *(Mount)* → see Tab 09.
- **`GET /marketing/publications`** *(Mount)* → `[{ id: "pub-1", campaignId: "camp-1", approvalId: "appr-1", status: "PLANNED", channel: "LINKEDIN", scheduledAt: "2026-12-20T10:00:00.000Z", version: 1 }]`
- **`GET /marketing/approvals/my-workflow-requests`** *(Mount via `WorkflowApprovalRecovery`)* → `[]`
- **`GET /marketing/publications/editorial-calendar/brands`** *(Mount via embedded `EditorialCalendarStudio`)* → see Tab 12.
- **`GET /marketing/social/cases`** *(Mount via embedded `SocialDiscussionTriageLab`)* → see Tab 29.
- **`GET /marketing/publications/creative-choices`** → `[{ id: "appr-creative-1", name: "Q1 Clinical Infographic (approved)" }]`
- **`GET /marketing/publications/:id`**, `/:id/reconciliation`, `/:id/release-readiness`, `/:id/dispatch-reservation`, `/:id/performance` → safe simulated detail objects (`externalReady: false`, `releaseBlocked: true`, `reservationPresent: false`).

#### Tab 29: `community` (`CommunityWorkspace.tsx` + `SocialDiscussionTriageLab`)
- **`GET /marketing/social/cases`** *(Mount)* → `{ summary: { asOf: "2026-12-06T12:00:00.000Z", activeCount: 1, overdueCount: 0, escalatedCount: 0, withoutDeadlineCount: 0, byPriority: [] }, cases: [{ caseId: "case-1", brandId: "brand-1", discussionId: "disc-1", disposition: "MONITOR", priority: "NORMAL", status: "OPEN", version: 1, summary: "Clinician asked about study sample size" }] }`
- **`GET /marketing/tenancy/brands`** → see Tab 11.

#### Tab 30: `email` (`SyntheticEmailStudio` + `EducationJourneys` + `LoyaltyLedger`)
- **`GET /marketing/tenancy/brands`** + **`GET /marketing/campaigns`** *(Mount)*
- **`GET /marketing/approvals/my-workflow-requests`** *(Mount via `WorkflowApprovalRecovery`)* → `[]`
- **`GET /marketing/audience/synthetic-contacts`** → `[{ contactId: "contact-1", syntheticRecipientRef: "sim-hcp-001@simulated.invalid", latestSimulatedConsent: "OPTED_IN" }]`
- **`GET /marketing/email/simulations`** → `[]`
- **`GET /marketing/audience/message-rehearsals`** → `[]`
- **`GET /marketing/loyalty/ledger`** *(Mount via `LoyaltyLedger`)* → `{ debits: 0, credits: 500, outstandingPoints: 500, rewards: [] }`
- **`POST /marketing/education/preview`** → `{ segment: body.segment, steps: [], sendAuthorized: false }`

#### Tab 31: `ads` (`AdvertisingMonitor.tsx`)
- **`GET /marketing/ads`** *(Mount)* → `{ currency: "USD", fixture: { totals: { spendMinor: 1200000, impressions: 45000, clicks: 1350, conversions: 64, qualifiedLeads: 28 }, plannedMinor: 2000000, ctr: 0.03, spendPacing: 0.6, creativeFatigue: false, overBudget: false, simulated: true }, proposals: [] }`
- **`GET /marketing/campaigns`** *(Mount)* → see Tab 09.

#### Tab 32: `web` (`WebsiteMaintenance.tsx`)
- **`GET /marketing/web`** *(Mount)* → `{ snapshots: [{ id: "snap-1", version: 1, url: "https://medsol.example/respicare", findings: { findings: ["MISSING_META_DESCRIPTION"] }, taskId: null, createdAt: "2026-12-05T14:00:00.000Z" }] }`

#### Tab 33: `leads` (`LeadsPipeline.tsx`)
- **`GET /marketing/leads`** *(Mount — include `registrations` for `useWorkspaceOptions("leads", ..., "registrations")`!)*
  - **Shape:** `{ leads: [{ id: "lead-1", version: 1, name: "Dr. Omar Hassan", email: "omar@clinic.invalid", company: "Nile Chest Clinic", source: "WEBINAR", stage: "MQL", dueAt: "2026-12-12T12:00:00.000Z", overdue: false, consentEvidence: "CONSENT-2026-01", handoff: null, feedback: null }], users: [{ id: "user-admin", name: "Admin User" }], registrations: [{ id: "reg-1", name: "Dr. Omar Hassan" }] }`

---

### Journey 05 — Measure & Learn (`performance`, `reports`, `trends`, `market-intelligence`, `knowledge`)

#### Tab 34: `performance` (`PerformanceConsole` + 4 sub-studios)
- **`GET /marketing/campaigns`** *(Mount / refresh)* → see Tab 09.
- **`GET /marketing/performance/observations`** *(Mount / refresh)* → `[{ id: "obs-1", campaignId: "camp-1", metricKey: "LEADS", value: "48", currency: null, status: "REVIEWED", sourceReference: "MANUAL_EXPORT", submittedBy: "user-admin" }]`
- **`GET /marketing/performance/campaigns/:id`** → `{ organizationId, status: "REPORTED", campaign: { id: "camp-1", name: "Q1 Respiratory Awareness", code: "RESP-Q1" }, observations: [], monetaryReconciliation: { status: "MATCHED", matchedGroups: 1, incompleteGroups: 0, currencyConflictGroups: 0, unknownCurrencyRows: 0, currencies: [] } }`
- **`GET /marketing/products`** + **`GET /marketing/products/synthetic-price-proposals`** *(Sub-studio `SyntheticPricingStudio`)* → `products` array + `{ proposals: [] }`
- **`GET /marketing/performance/forms`** *(Sub-studio `SyntheticConversionLab`)* → `{ forms: [], submissions: [], qualifications: [] }`

#### Tab 35: `reports` (`ReportsCenter.tsx` + `WorkspaceUsageReport.tsx`)
- **`GET /marketing/reports`** *(Mount)*
  - **Strict check (`ReportsCenter.tsx:34`):** `v.organizationId === session.organizationId`!
  - **Shape:** `{ organizationId, reports: [{ id: "campaign-summary", title: "Campaign summary", description: "Campaign status and reviewed metrics", permission: "reports:view", maxDays: 90, params: ["status"], simulated: false }, { id: "approval-sla", title: "Approval turnaround", description: "Pending and decided approvals", permission: "reports:view", maxDays: 90, params: [], simulated: false }] }`
- **`GET /marketing/reports/schedules`** *(Mount)* → `{ schedules: [] }`
- **`GET /marketing/reports/:reportId`** *(Run report)*
  - **Strict check (`ReportsCenter.tsx:28`):** `r.organizationId === session.organizationId && r.mutatesState === false`!
  - **Shape:** `{ reportId, title: "Campaign summary", organizationId, generatedAt: "2026-12-06T12:00:00.000Z", from: "2026-11-06", to: "2026-12-06", columns: [{ key: "name", label: "Campaign" }, { key: "status", label: "Status" }], rows: [{ name: "Q1 Respiratory Awareness", status: "APPROVAL_PENDING" }], summary: { total: 1 }, simulated: false, notes: [], truncated: false, mutatesState: false }`
- **`GET /marketing/reports/:reportId/csv`** → `{ organizationId, filename: "report.csv", csv: "Campaign,Status\nQ1 Respiratory Awareness,APPROVAL_PENDING\n" }`
- **`GET /marketing/workspace/usage`** *(Mount via `WorkspaceUsageReport`)* → `{ enabled: false, usage: [{ day: "2026-12-06", tabId: "home", opens: 5 }], funnel: [{ id: "company", reached: true, day: "2026-12-06" }] }`

#### Tab 36: `trends` (`TrendsCompetitors.tsx` + `TrendReviewQueue.tsx` + `TrendBaselines.tsx`)
- **`GET /marketing/trends`** *(Mount)* → `{ note: "Manual & reviewed observations only.", cards: [{ subject: "Point-of-care spirometry", velocityPct: 34, status: "RISING", relevance: 0.88, relevanceTerms: ["respiratory"], safetyFlags: [], actBy: "2026-12-28", sources: ["PubMed"], observations: 4 }] }`
- **`GET /marketing/competitors`** *(Mount)* → `{ own: { name: "MedSol Sanctuary Labs", metrics: { shareOfVoice: 28 } }, competitors: [{ competitor: "BioMetric Corp", observedAt: "2026-12-01", metrics: { shareOfVoice: 31 }, source: "Field audit", gaps: ["Arabic CME webinars"], responseIdeas: ["Publish bilingual clinical guide"] }], note: "Human-recorded benchmarks", knownCompetitors: ["BioMetric Corp"] }`
- **`GET /marketing/work/trend-reviews`** *(Mount via `TrendReviewQueue`)* → `{ reviewers: [{ id: "user-reviewer", name: "Reviewer User" }], reviews: [] }`
- **`GET /marketing/trends/baselines`** *(Mount via `TrendBaselines`)* → `{ baselines: [{ subject: "Point-of-care spirometry", metric: "mentions", source: "PubMed", sampleCount: 6, latest: 14, mean: 10.5, sd: 2.1, anomaly: false }] }`

#### Tab 37: `market-intelligence` (`MarketIntelligenceStudio`)
- **`GET /marketing/learning/trends`** *(Refresh / M4 auto-load)*
  - **Shape:** `{ organizationId, asOf: "2026-12-06T12:00:00.000Z", processed: 3, registryWindowCappedAt: 200, independentVerification: false, externalPublishingEnabled: false, topics: [{ topic: "MENA Diagnostic Guidelines", sector: "Healthcare", evidenceCount: 3, recentSignals90Days: 3, distinctSourceHosts: 2, lastObservedAt: "2026-12-04T00:00:00.000Z", ageDays: 2, freshness: "OBSERVED_WITHIN_90_DAYS", sourceCoverage: "MULTIPLE_SOURCE_HOSTS", priority: "RESEARCH_PRIORITY", evidence: [{ signalId: "sig-1", title: "Regional Pulmonology Update", url: "https://example.invalid/update", publishedAt: "2026-12-04" }], inferenceAuthorized: false, marketShareVerified: false, marketSizingVerified: false }] }`
- **`GET /marketing/learning/watches`** *(Load watches / M4 auto-load)*
  - **Strict check (`market-intelligence-studio.tsx:55-58`):** `typeof automaticExecutionEnabled === "boolean" && externalAcquisitionEnabled === false && Array.isArray(watches)` and each watch has `independentVerification: false, externalAcquisitionEnabled: false, automaticExecutionEnabled: false, automaticEvaluationAuthorized: false, workerConfigured: false`.
  - **Shape:** `{ watches: [], automaticExecutionEnabled: false, externalAcquisitionEnabled: false }`

#### Tab 38: `knowledge` (`KnowledgeDocuments` + `DocumentVault` + `KnowledgeConflicts` + `KnowledgeFabricStudio` + `MemoryGraphStudio` + M4 `KnowledgeStudio`)
- **`GET /marketing/knowledge/documents`** *(Mount)* → `{ documents: [{ id: "kdoc-1", title: "Clinical Evidence Summary 2026", status: "REVIEWED", createdBy: "user-admin", agentScope: ["MKT-SCI-001"], expiresAt: "2027-12-31T00:00:00.000Z" }] }`
- **`GET /marketing/knowledge/documents/vault`** *(Mount)* → `{ documents: [{ id: "vdoc-1", name: "respicare-spec.pdf", mime: "application/pdf", size: 245000, status: "REVIEWED", version: 1, review: { status: "APPROVED", expiresAt: "2027-12-31T00:00:00.000Z" } }] }`
- **`GET /marketing/knowledge/conflicts`** *(Mount)* → `{ facts: [], relations: [], sources: [{ id: "kdoc-1", title: "Clinical Evidence Summary 2026" }] }`
- **`GET /marketing/knowledge/studio`** *(M4 mount via `KnowledgeStudio`)* → `{ reviewQueue: 1, corpus: [{ id: "kdoc-1", title: "Clinical Evidence Summary 2026", agentScope: ["MKT-SCI-001"], expiresAt: "2027-12-31T00:00:00.000Z" }], teachingExamples: [], profiles: [], skills: [], conflictHolds: 0, windowCapped: false }`
- **`GET /marketing/learning/knowledge`** *(Mount via `KnowledgeFabricStudio` & `MemoryGraphStudio`)* → `[{ id: "lk-1", sourceKey: "clinical-brief", title: "Clinical Evidence Summary 2026", status: "REVIEWED", accessMode: "AGENTS_AND_REVIEWERS", agentScope: ["MKT-SCI-001"] }]`
- **`GET /marketing/learning/memories`** *(Mount via `MemoryGraphStudio`)* → `[]`
- **`GET /marketing/agents`** *(Mount via `DocumentVault` & `KnowledgeFabricStudio`)* → `[{ id: "MKT-SCI-001", name: "Scientific Content Specialist", capabilities: ["DRAFT_COPY", "EVIDENCE_REVIEW"] }]`
- **`GET /marketing/tenancy/brands`** *(Mount via `KnowledgeFabricStudio`)* → see Tab 11.

---

### Journey 06 — AI & Governance (`agents`, `workforce`, `workflows`, `blueprints`, `users`, `rules`, `settings`, `integrations`, `tab-management`, `configuration`, `audit`, `quality`, `operations`, `acceptance`)

#### Tab 39: `agents` (`BrainWiring` + `BrainRuns` + `TeamBuilder` + `AgentSla`)
- **`GET /marketing/brain/wiring`** *(Mount — ALSO used by `TeamBuilder` & `WorkflowStudio` which read `w.agents`!)*
  - **Shape:** `{ agents: [{ id: "MKT-SCI-001", name: "Scientific Content Specialist" }, { id: "MKT-OPS-001", name: "Operations Specialist" }], brains: [{ id: "brain-marketing", name: "Marketing Brain", canonicalAgentName: "MKT-BRAIN-001", hooks: [{ id: "hook-1", agentId: "MKT-SCI-001", trigger: "ON_REQUEST", blueprintIds: ["bp-campaign"], description: "Draft clinical brief" }] }], coverage: [{ id: "E06", name: "Campaign Strategy", state: "WIRED", wired: true, hooks: ["hook-1"] }], summary: { hooks: 1, targets: 1, wired: 1, partial: 0 } }`
- **`GET /marketing/brain/runs`** *(Mount via `BrainRuns`)* → `[{ id: "brun-1", status: "COMPLETED", createdAt: "2026-12-06T09:00:00.000Z", updatedAt: "2026-12-06T09:04:00.000Z" }]`
- **`GET /marketing/brain/runs/:id`** → `{ id: "brun-1", status: "COMPLETED", steps: [{ id: "st-1", name: "Research", status: "COMPLETED" }] }`
- **`GET /marketing/studio`** *(Mount via `TeamBuilder` → `StudioParts`, also `WorkflowStudio` & `BlueprintStudio`)* → `{ drafts: [], releases: [], releasesVisible: true, runtime: { offlineDagExecutionEnabled: true, trustedSignerConfigured: false, signerKeyId: null } }`
- **`GET /marketing/agents/sla`** *(Mount via `AgentSla`)* → see Tab 02.

#### Tab 40: `workforce` (`AiWorkforce` + `RuntimeStudio`)
- **`GET /marketing/workforce`** *(Mount)* → `{ profiles: [{ id: "prof-1", version: 1, status: "ACTIVE", agentId: "MKT-SCI-001", displayName: "Clinical Writer", instructions: "Cite peer-reviewed sources only.", createdBy: "user-admin" }], examples: [], threads: [], messages: [], runs: [] }`
- **`GET /marketing/workforce/performance`** *(Mount)* → `{ stats: [{ profileId: "prof-1", name: "Clinical Writer", prepared: 12, accepted: 11, costMicros: 4200000, source: "INTERNAL" }] }`
- **`GET /marketing/agents/workforce-runtime`** *(Mount; `?days=30`)* → `{ days: 30, canReadCost: true, agents: [{ agentId: "MKT-SCI-001", name: "Scientific Content Specialist", recorded: 12, completed: 11, blocked: 0, failed: 1, running: 0, other: 0, cost: { settledRequests: 11, estimatedMicros: "4200000", verifiedMicros: "4100000" } }] }`
- **`GET /marketing/agents/runtime-studio`** *(Mount via `RuntimeStudio`)* → `{ roster: [{ id: "MKT-SCI-001", name: "Scientific Content Specialist", capabilities: ["DRAFT_COPY"] }], policies: [], rollouts: [], evaluations: [], skills: [], teaching: [], profiles: [{ id: "prof-1", displayName: "Clinical Writer", agentId: "MKT-SCI-001" }] }`

#### Tab 41: `workflows` (`WorkflowStudio` + `StudioParts`)
- **`GET /marketing/studio`** *(Mount)* → see Tab 39.
- **`GET /marketing/brain/wiring`** *(Mount)* → see Tab 39.
- **`GET /marketing/studio/runs`** *(Mount)* → `{ runs: [] }`

#### Tab 42: `blueprints` (`BlueprintStudio` + `SignedKitPackages` + `StudioParts`)
- **`GET /marketing/studio`** *(Mount)* → see Tab 39.
- **`GET /marketing/studio/kit-packages`** *(Mount via `SignedKitPackages`)* → `{ packages: [], signerConfigured: false, signerKeyId: null }`

#### Tab 43: `users` (`UsersAdmin` + `OrgStructure` + `RolesAdmin`)
- **`GET /marketing/admin/users`** *(Mount)* → `[{ id: "user-admin", email: "admin@sanctuary.invalid", role: "ADMIN", roleKey: "org-admin", disabled: false, pending: false, lastSeen: "2026-12-06T11:00:00.000Z", brandScope: "ALL", brandNames: [], invitedAt: null, invitationExpired: false }, { id: "user-viewer", email: "viewer@sanctuary.invalid", role: "VIEWER", roleKey: "viewer", disabled: false, pending: false, lastSeen: "2026-12-05T15:00:00.000Z", brandScope: "ALL", brandNames: [], invitedAt: null, invitationExpired: false }]`
- **`GET /marketing/admin/roles`** *(Mount — also used by `RulesAdmin`)* → `{ customRoles: [] }`
- **`GET /marketing/tenancy/brands`** *(Mount)* → see Tab 11.
- **`GET /marketing/admin/org-structure`** *(Mount via `OrgStructure`)* → `{ units: [{ id: "unit-1", name: "Medical Marketing", kind: "DEPARTMENT", parentId: null, managerUserId: "user-admin", status: "ACTIVE", version: 1, members: 2 }], people: [{ id: "user-admin", email: "admin@sanctuary.invalid", name: "Admin User", role: "ADMIN", orgUnitId: "unit-1", managerUserId: null, disabled: false, lineManagerUserId: null }], delegations: [], unitKinds: ["DEPARTMENT", "TEAM", "REGION"] }`
- **Interactive POSTs:** `admin/users/invite` (appends pending user), `admin/users/:id/role|disable|enable|brands|reporting`, `admin/roles`, `admin/roles/:id/update|disable`, `admin/org-units`.

#### Tab 44: `rules` (`RulesAdmin`)
- **`GET /marketing/admin/rules`** *(Mount)* → `[{ id: "rule-1", ruleId: "rule-1", version: 1, name: "High-risk campaign director sign-off", objectType: "CAMPAIGN", enabled: true, when: { minRisk: "R2" }, require: { permission: "campaign:approve", approvals: 1, level: 1, approver: "PERMISSION" } }]`
- **`GET /marketing/admin/roles`** *(Mount)* → `{ customRoles: [] }`
- **`GET /marketing/admin/settings`** *(Mount via `useOrganizationCurrency`: `?scope=ORGANIZATION&ref=`)* → see Tab 45.
- **Interactive POSTs:** `admin/rules` (appends rule), `admin/rules/:id/update`.

#### Tab 45: `settings` (`SettingsCenter` + `BusinessCalendar` + `SubscriptionSeats` + `PortableTenantArchive`)
- **`GET /marketing/admin/settings/schema`** *(Mount)*
  - **Shape:** `{ schema: SETTINGS_SCHEMA }` (import `SETTINGS_SCHEMA` directly or mirror key entries including `org.displayName`, `org.locale`, `org.currency`, `org.timezone`, `features.contextualHelpEnabled`, `features.usageAnalyticsEnabled`, `features.killSwitchExternalEffects`, `user.locale`, `user.timezone`, `user.emailDigest`!).
- **`GET /marketing/admin/settings`** *(Mount; `?scope=ORGANIZATION|BRAND|USER&ref=...`)*
  - **Shape:** `{ values: state.settings[scopeKey], version: state.settingsVersions[scopeKey], updatedAt: "2026-12-06T09:00:00.000Z", updatedBy: "user-admin" }`
- **`POST /marketing/admin/settings/update`** *(Interactive — CRITICAL for Arabic RTL switching in Tier 2 & Tier 4!)*
  - Body: `{ scope, ref, patch, expectedVersion }`.
  - Merges `patch` into `state.settings[scopeKey]`, increments version, and updates derived `GET /marketing/workspace/preferences` (`locale = user.locale || org.locale || "en"`). Returns `{ values, version, updatedAt, updatedBy }`.
- **`GET /marketing/tenancy/brands`** *(Mount)* → see Tab 11.
- **`GET /marketing/admin/sla/calendar`** *(Mount via `BusinessCalendar`)* → `{ calendar: { version: 1, calendar: { timeZone: "Africa/Cairo", windows: [{ weekday: 1, startMinute: 540, endMinute: 1020 }], holidays: [], market: "EG", includeMarketObservances: true } } }`
- **`GET /marketing/admin/subscription`** *(Mount via `SubscriptionSeats`)* → `{ entitlement: { plan: "PILOT", seatLimit: 25, campaignLimit: 100, agentRunMonthlyLimit: 5000, version: 1, features: {} }, occupied: 2, campaignCount: 1 }`
- **`GET /marketing/admin/subscription/invoices`** *(Mount)* → `{ invoices: [] }`
- **`GET /marketing/admin/subscription/deletion`** *(Mount)* → `{ requests: [] }`
- **`GET /marketing/admin/subscription/portable-export`** *(Mount via `PortableTenantArchive`)* → `{ archives: [] }`

#### Tab 46: `integrations` (`IntegrationsOverview` + `ConnectionsCenter` + `IntegrationGovernanceStudio` + `LiveConnectorsCard`)
- **`GET /marketing/admin/integrations-overview`** *(Mount)* → `{ destinations: [{ id: "dest-1", provider: "SIMULATED_SOCIAL", status: "SIMULATION_ONLY", lastHealth: "OK", simulated: true }], tools: [] }`
- **`GET /marketing/connections`** *(Mount)* → `{ catalog: [{ key: "SIMULATED_SOCIAL", capability: "SOCIAL_PUBLISH", verified: false }], connections: [] }`
- **`GET /marketing/ai-providers`** *(Mount)* → `{ mode: "SIMULATION", budget: { limitUsd: 500, spentUsd: 42.5 } }`
- **`GET /marketing/integrations/live-connectors`** *(Mount via `LiveConnectorsCard`)* → see Tab 02.
- **`GET /marketing/integrations`** *(Mount via `IntegrationGovernanceStudio`)* → `[]`
- **`GET /marketing/integrations/catalog`** *(Mount via `IntegrationGovernanceStudio`)* → `[{ key: "SIMULATED_SOCIAL", label: "Simulated Social Sandbox", connectionLive: false }]`
- **`GET /marketing/media/evidence`** *(Mount via `IntegrationGovernanceStudio`)* → `[]`
- **`GET /marketing/tenancy/brands`** *(Mount)* → see Tab 11.

#### Tab 47: `tab-management` (`apps/web/src/app/app/tab-management.tsx`)
- Uses shell's `layout` & `version`; saves via **`POST /marketing/workspace/layout`** (see Section 2).

#### Tab 48: `configuration` (`ConfigurationCenter` + `KitLifecycle` + `ImportWizard` + `ConfigReleaseControls` + `CustomFieldValues`)
- **`GET /marketing/admin/kits`** *(Mount via `ConfigurationCenter` & `ConfigReleaseControls`)* → `{ kits: [{ id: "kit-pharma", name: "Healthcare Marketing Kit", kind: "INDUSTRY", version: 1, suggestedKpis: ["HCP Reach"], suggestedRequestTypes: ["Medical Review"] }], fields: [], packages: [], services: [], subscription: { activeSeats: 2, modelBudgetMicros: "50000000", spentMicros: "4200000", entitlementConfigured: true } }`
- **`GET /marketing/admin/kits/installations`** *(Mount via `KitLifecycle`)* → `{ catalog: [{ id: "kit-pharma", name: "Healthcare Marketing Kit", version: 1 }], installations: [] }`
- **`GET /marketing/admin/imports`** *(Mount via `ImportWizard`)* → `{ imports: [], fields: { CAMPAIGN: ["name", "code"], LEAD: ["name", "email"] } }`
- **`GET /marketing/custom-fields/:type`** *(Mount via `CustomFieldValues`, default `CAMPAIGN`)* → `{ definitions: [], objects: [{ id: "camp-1", label: "Q1 Respiratory Awareness", values: {}, version: 1 }], canEdit: true, label: "Campaigns" }`

#### Tab 49: `audit` (`AuditViewer.tsx`)
- **`GET /marketing/admin/audit`** *(Mount; optional query filters)* → `{ records: [{ id: "aud-1", actorId: "user-admin", actorType: "USER", action: "WORKSPACE_LAYOUT_UPDATED", objectType: "Organization", objectId: "tenant-sanctuary", occurredAt: "2026-12-06T10:30:00.000Z", correlationId: "corr-1" }], nextCursor: null }`
- **`GET /marketing/admin/audit/export`** → `{ csv: "id,action\naud-1,WORKSPACE_LAYOUT_UPDATED\n", filename: "audit.csv", truncated: false }`

#### Tab 50: `quality` (`QualitySafety` + `QualityDepth` + `ReconciliationSchedules`)
- **`GET /marketing/quality/cases`** *(Mount; optional `?kind=...`)* → `{ cases: [{ id: "qc-1", kind: "CAPA", title: "Verify bilingual disclaimer placement", severity: "MEDIUM", status: "OPEN", description: "Ensure Arabic footnote matches approved English version", dueAt: "2026-12-20T12:00:00.000Z", overdue: false, version: 1, createdBy: "user-admin", nextStatuses: ["IN_PROGRESS", "CLOSED"], sourceRef: "mat-1" }], summary: { open: 1, overdue: 0, safetyOpen: 0 }, escalations: [] }`
- **`GET /marketing/quality/operations`** *(Mount via `QualityDepth`)* → `{ cases: [{ id: "qc-1", version: 1, title: "Verify bilingual disclaimer placement", status: "OPEN", effectivenessDueAt: null, effectivenessReview: null }], procedure: [], campaigns: [{ id: "camp-1", name: "Q1 Respiratory Awareness" }], observedSources: ["MANUAL_EXPORT"] }`
- **`GET /marketing/work/reconciliation-schedules`** *(Mount via `ReconciliationSchedules`)* → `{ schedules: [], campaigns: [{ id: "camp-1", name: "Q1 Respiratory Awareness" }] }`

#### Tab 51: `operations` (`OperationsConsole`)
- **`GET /marketing/command-center`** *(On refresh or M5 auto-load)* → `{ asOf: "2026-12-06T12:00:00.000Z", health: "HEALTHY", totals: { campaigns: 1, openIncidents: 0, activeRuns: 0 }, incidentCoverage: { shown: 0, total: 0, truncated: false }, workerFleet: { health: "HEALTHY", active: 1, stale: 0, stopped: 0, lastHeartbeatAt: "2026-12-06T11:59:00.000Z", thresholdSeconds: 120 }, incidents: [], brainRuns: [{ id: "brun-1", status: "COMPLETED", currentAgentId: "MKT-SCI-001", updatedAt: "2026-12-06T09:04:00.000Z" }], modelBudget: { enabled: true, estimatedSpentMicros: "4200000", verifiedBilledMicros: "4100000", awaitingInvoiceCount: 0 }, brand: { approved: true, version: 1 }, learning: { topics: [] }, controls: { externalPublishingEnabled: false, autonomousSkillPromotionEnabled: false, modelProviderEnabled: false } }`
- **`GET /marketing/brand/active`** → `{ version: 1, status: "APPROVED" }`
- **`GET /marketing/brand/revisions`** → `[]`
- **`GET /marketing/learning/signals`** → `[]`
- **`GET /marketing/learning/proposals`** → `[]`
- **`GET /marketing/agents`** → see Tab 38.
- **`GET /marketing/command-center/incidents/:kind`** → `{ incidents: [], total: 0 }`

#### Tab 52: `acceptance` (`ReleaseAcceptanceView` in `tab-content.tsx:34-64`)
- **Pure contract view** (`goNoGo()`, `ACCEPTANCE_RECORDS`, `PILOT_CRITICAL`, `LAUNCH_DECISIONS` from `@medsol/contracts`) — makes **ZERO** tab-specific API calls beyond shell bootstrap!
- Remember: `defaultEnabled: false`, so Tier 1/2 MUST enable `acceptance` via `POST /api/marketing/workspace/layout` (or Tab Management UI) before visiting `/app/acceptance`, and Tier 2 verifies it shows `DISABLED` before enabling.

---

## 4. Interactive State Mutations Checklist (Required by Tiers 1–4)

`sanctuary-workspace-upstream.mjs` MUST maintain resettable in-memory state (`POST /__reset` restores clean baseline) for at least:
1. **`workspace/layout` (`GET` + `POST`):** Persist `entries` (enable/disable `acceptance`, custom `label`, `order`, `rolePins`), increment `version`, reject stale `expectedVersion` with `409`.
2. **`admin/settings` (`GET` + `POST /admin/settings/update`) ↔ `workspace/preferences` (`GET`):** Persist `user.locale` / `org.locale` (`"en"` ↔ `"ar"`), `features.contextualHelpEnabled`, `features.usageAnalyticsEnabled`, so toggling Arabic in Settings persists across reloads and flips `html[dir="rtl"][lang="ar"]`.
3. **`company/context` (`GET` + `POST` + `/:id/submit` + `/:id/decide`):** Full draft → submit → independent reviewer approve lifecycle (enforcing maker ≠ checker on `decide`).
4. **`campaigns` (`GET` + `POST` + `/transition`):** Appends created campaign to both `campaigns` and `campaigns/portfolio`.
5. **`work/tasks` (`POST`), `support` (`POST`), `admin/users/invite` (`POST`), `admin/rules` (`POST`), `approvals/decide` (`POST`), `notifications/read` (`POST`), `dashboards/layouts` (`POST`):** Persist created/mutated records in-memory so drawer/form creates immediately reflect on list refresh.
6. **Clean fallback policy:** NEVER silently return `{}` on an unknown `GET` route — return `404 { message: "Unsupported sanctuary fixture route: ..." }` so Tier 1's zero-404 assertion immediately catches any newly introduced M1–M5 endpoint!
