# Codex prompt C3 — Settings & app management center (Day 3)

Copy everything below the line into Codex.

---

You are working in `Ashour158/medsol-ai-marketing-os`. Read `AGENTS.md` and `docs/launch/LAUNCH_PLAN.md`. You own tranche **C3: settings and app management**. Claude owns the shell, tabs layout, notifications, reports and AI drafting; stay inside your files and routes.

## Branch
`codex/c3-settings` from the latest `main` (after C1/C2 merges if available).

## Contracts
`packages/contracts/src/launch-settings.ts`: `SETTINGS_SCHEMA`, `validateSetting`, `defaultSettings`. If a setting you need is missing, add it there with a test. **Never** store secrets in settings (keys, tokens, webhook URLs); those go through the existing credential vault/integration owner.

## Build
### 1. Settings persistence (API)
- Tenant table `SettingsDocument`:
  - fields: organizationId, scope (`ORGANIZATION`|`BRAND`|`USER`), scopeRef (brandId/userId or `''`), values Json, version Int, updatedBy, updatedAt;
  - `@@unique([organizationId,scope,scopeRef])`;
  - FORCE RLS;
  - every change also writes an `AuditEvent` with before/after of **changed keys only**.
- `apps/api/src/settings.service.ts`:
  - `get(scope, ref)` merges stored values over `defaultSettings(scope)`;
  - `update(scope, ref, patch, expectedVersion)` validates each key with `validateSetting` and checks that the actor holds each key's `editPermission` (resolve fine permissions with C1's resolver if merged, else `legacyRoleTemplate`);
  - USER scope only for the actor themselves;
  - optimistic concurrency.
- Routes:

  | Route | Fine permission (coarse) |
  |---|---|
  | `GET /marketing/admin/settings?scope=&ref=` | `settings:view` (`READ_TENANCY`); USER scope `notifications:view` (`READ_PORTFOLIO`) |
  | `POST /marketing/admin/settings/update` | per-key permission check (coarse `READ_PORTFOLIO` at the route; real check in the service) |
  | `GET /marketing/admin/settings/schema` | Returns `SETTINGS_SCHEMA` |

- Expose `effectiveSettings(organizationId)` for other services. Use it to:
  - default the calendar API country/industry filters (`org.countries`, `org.industryPacks`) when the query omits them (edit `apps/api/src/observance-calendar-api.ts` minimally);
  - feed `features.killSwitchExternalEffects` into the existing publication preflight as an additional deny. It may only ever add a denial.

### 2. Industry packs persisted
`org.industryPacks` drives:
- `requiredClaimsReview()` from `industry-packs.ts`, exposed at `GET /marketing/admin/settings/claims-review` (`settings:view`);
- the calendar default industries.

Add a test proving REGULATED packs add `claims:review` to approval steps (through `requiredApprovalSteps` with `regulatedClaims:true`).

### 3. App management
- `GET /marketing/admin/integrations-overview` (`integrations:view`, coarse `READ_TENANCY`): read-only summary from the existing `PlatformIntegrationHubService` / `GovernedToolRegistryService` (status, provider, last health, simulated flag). No connect/revoke here; those routes already exist.
- `GET /marketing/admin/audit?from=&to=&actor=&type=&cursor=` (`audit:view`, coarse `READ_AUDIT`):
  - paginated `AuditEvent` viewer, maximum 100 per page, maximum 92-day window;
  - CSV export via `GET /marketing/admin/audit/export` with the same filters, capped at 10,000 rows;
  - formula-injection-safe CSV (prefix `'` to cells starting with `= + - @`).

### 4. Web: `apps/web/src/features/settings/`
- `SettingsCenter.tsx`: sections from the schema `section` field (Organization, Brand, AI, Approvals, Notifications, Safety, Data, Profile).
  - Render inputs by `type`: industry multi-select from `INDUSTRY_PACKS`, country chips with ISO validation, time-zone select from `Intl.supportedValuesOf('timeZone')` when available.
  - Read-only for users without the key's `editPermission`; show who last changed it and when.
  - Brand selector for BRAND scope.
  - Confirmation dialog for Safety settings.
- `IntegrationsOverview.tsx` and `AuditViewer.tsx` (filters, paging, CSV download).
- Pure logic in `apps/web/src/lib/settings-center.ts` with vitest tests.
- Default exports take `({session})`. Do not edit `page.tsx` or shell files.

### 5. Inventories
Permission registry, BFF allowlist (`admin` resource sub-paths for settings/audit/integrations-overview; coordinate with existing C1 `admin` entries by extending them), and both route-inventory tests.

## Tests
- Settings validation per type.
- Permission per key (an analyst cannot change `ai.provider`).
- USER scope isolation.
- Optimistic concurrency conflict.
- Kill switch only adds denial.
- Audit paging/window bounds.
- CSV injection.
- Postgres integration for tenant isolation of `SettingsDocument`.

## Done when
Typecheck and tests pass, CI is green, and PR `C3: settings and app management center` is opened against `main`.
