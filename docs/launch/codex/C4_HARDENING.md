# Codex prompt C4: pilot hardening and end-to-end tests (Day 4)

Copy everything below the line into Codex.

---

You are working in `Ashour158/medsol-ai-marketing-os`. Before starting, read:
- `AGENTS.md`, especially "Blueprint is the reference";
- `docs/blueprint-v2/README.md`;
- `docs/launch/LAUNCH_PLAN.md`.

You own tranche **C4: pilot hardening**. Every launch tranche is already merged into `claude/stoic-hawking-uj6x8o` (PR #202): K1–K5, C1 access control, C2 dashboards and C3 settings, plus the approved blueprint v2.4/v2.5 and the WF54/WF69/WF80/WF84 tranches (PRs #208–#214). Claude integrated and validated them and mounted C2/C3 in the workspace. PR #202 is not yet merged into `main`, so **work from that branch, not `main`**.

## Branch
1. Run `git fetch origin claude/stoic-hawking-uj6x8o`.
2. Create `codex/c4-hardening` from `origin/claude/stoic-hawking-uj6x8o`.
3. Open a draft PR titled **"C4: pilot hardening"** with base `claude/stoic-hawking-uj6x8o`.

## Before every push (mandatory)
Run the full AGENTS.md check list:
```
pnpm install --frozen-lockfile
pnpm exec prisma generate --schema prisma/schema.prisma
pnpm --filter './packages/**' build
pnpm -r typecheck
pnpm -r test
```
Then run the Postgres integration tests against a disposable local database named `marketing_test`, with `MARKETING_DB_INTEGRATION=1`. Paste the result lines into the PR.

**Do not push code that fails `pnpm -r typecheck`.** C3 was pushed with error TS2352 in `app-management.service.ts` and `settings.service.test.ts`, and Claude had to fix it during integration.

## Build

### 1. Accessibility pass
Cover every workspace tab rendered by `apps/web/src/app/app/[tab]`, including the newly mounted Dashboards, Settings, Audit trail, Integrations, Users & roles and Approval rules tabs:
- labels for every input;
- keyboard reachability and visible focus;
- colour contrast of at least WCAG AA for text, badges and chart colours (C2 SVG charts must have text alternatives);
- `aria-live` for async errors;
- headings in order;
- an RTL check with `dir="rtl"` for Arabic users: no overflow, and mirrored alignment where needed.

### 2. Empty, loading and error states
Cover every tab:
- no blank panels;
- no raw stack traces or JSON dumps;
- actionable messages, for example "You need settings:manage — ask your administrator";
- a 403 from the API must render the permission message, never a crash.

### 3. Playwright E2E
Extend the existing setup: `@playwright/test` is already in `apps/web/package.json`, and `apps/web/playwright.config.ts` and `apps/web/e2e/` exist. Follow the pattern of `apps/web/e2e/marketing-journey.pw.ts`. Intercept `/api/marketing/**` with fixtures built from the real contract functions in `packages/contracts`. Never use hand-typed shapes that can drift. Add a new file `apps/web/e2e/c4-launch-journeys.pw.ts` with these journeys:
1. **Admin:** Users & roles → create custom role → assign it to a user → Approval rules → change a setting in Settings (with version-conflict handling) → reorder tabs in Tab management.
2. **Viewer:** cannot see admin tabs in navigation, and going directly to `/app/settings` or `/app/users` shows the permission message.
3. **Manager:** Dashboards (edit and save a personal layout) → Calendar search → export `.ics` → Content studio draft shows the "Template draft / AI not connected" label when AI is disabled.
4. **Notifications:** header unread count → Inbox → mark read → count decreases.
5. **Audit:** filter by date window → next page → CSV export is formula-safe.

### 4. Security checks
- **Secrets:** add a test that scans the built web bundle (`apps/web/.next/static`) and representative API responses for token, secret and password fields, and for `sk-`, `ghp_` and `Bearer` patterns.
- **Route registry:** confirm that every `/marketing/*` decorator in `apps/api/src/main.ts` is in the permission registry and the BFF allowlist. The inventory tests enforce this, and the counts are currently **244 API / 240 BFF**; keep them passing.

### 5. Fix every acceptance finding below, each with a regression test

## Acceptance findings

### 1. Serializable transaction conflicts are not retried — **DONE by Claude on 29 Nov; do not redo**
`withSerializableRetry` and `isSerializationFailure` now live in `apps/api/src/prisma.service.ts`, with unit tests in `serializable-retry.test.ts`. They are applied as follows:
- inside `withMarketingTenant`;
- through a `PrismaService.$transaction` override, so every service using the app client is covered;
- explicitly in creative-asset, the DAG transactions in marketing-workflow, and 10 other services' tenant transactions.

Brand Master's nested loop was removed (3 attempts in total, still fail-closed). The full API suite passed 3/3 consecutive runs with no P2034. **Remaining for you:** services that map P2034 to a 409 themselves (campaign, campaign-publication, tenant-brand, marketing-learning, provider-contract-trial, platform-integration-hub, integration-oauth-lifecycle). Decide per service whether to retry first or keep the 409, and add a test for the choice. The original finding follows for reference.

Many services run `Prisma.TransactionIsolationLevel.Serializable` transactions. Under concurrent load, PostgreSQL raises `could not serialize access` (Prisma `P2034`, SQLSTATE `40001`), and the request fails instead of retrying. This shows up as random integration-test failures when the suite runs in parallel against one database: R3-J, R3-P and T4A each failed once in local full-suite runs and passed in isolation.

Fix:
- Add one shared helper, `withSerializableRetry` in `apps/api/src/prisma.service.ts`. It retries the whole transaction callback up to 3 times, with jittered backoff, on `P2034` and `40001` only.
- Adopt it in the tenant `transaction()` helpers (find them with grep): `withMarketingTenant`, tenant-role-policy, tenant-brand, campaign, workspace-layout, settings, dashboards and others.
- Add a unit test that simulates a `P2034` on the first attempt.
- Add a Postgres test that runs 10 concurrent settings updates and 10 concurrent dashboard-layout saves, expecting every one to either succeed or return a clean 409 version conflict, never a 500.
- Never retry non-serialization errors, and never retry after an external effect.

### 2. Coarse route permission for settings writes
`POST /marketing/admin/settings/update` maps to the coarse `READ_PORTFOLIO`. This is intended, so a viewer can save their own notification preferences. The fine per-key check in `validateSettingsPatch` is the real gate.

Add a regression test proving that:
- a VIEWER changing any ORGANIZATION or BRAND key gets 403;
- a VIEWER changing their own USER keys succeeds;
- a VIEWER targeting another user's `ref` gets 403.

Document the reason in a comment next to the mapping.

### 3. Kill switch defaults
`externalEffectsDenied` treats every value except an explicit `false` as denied (fail closed). Add a test that:
- an organization with no settings row is denied;
- a malformed persisted value is denied;
- turning the switch off never sets `externalEffectsAuthorized:true` or `externalReady:true` anywhere, because the other release barriers stay.

### 4. Day-4 acceptance run: what passed
Claude ran `apps/web/e2e/k5-launch-acceptance.pw.ts` (config `playwright.k5-launch.config.ts`, now in CI). The stack was the production Next build, the compiled Nest API and NON-BYPASSRLS PostgreSQL, with signed disposable identities. All 4 journeys pass, with no 5xx responses or page crashes:
- admin navigation, dashboards, settings (version conflict → 409; secret-like value → 400), audit trail and CSV export, users and integrations;
- manager: calendar ICS, template draft labelled honestly, daily brief, inbox and reports;
- viewer: admin tabs hidden; settings, audit, users and drafting refused server-side; own profile settings allowed; another user's settings refused;
- cross-tenant: a validly signed user from another company gets no session; spoofed tenant ids in query and body are refused.

Keep these journeys green. Add your own C4 journeys alongside them; do not weaken them.

### 5. UI findings from the acceptance screenshots
Fix each finding, with a test where logic is involved. Put display helpers in `apps/web/src/lib/*.ts` with vitest tests.

**5a. Dashboards (`features/dashboards`)**
- View buttons show raw ids (`executive`, `ai-usage`). Use labels: "Executive", "Campaigns", "Approvals", "Workload", "AI usage".
- Metric names are raw keys (`estimatedUsd`, `verifiedBilledUsd`, `unverified`, `pending`, `open`). Use plain labels and formatted values (currency with the org currency, integers with separators).
- Numbers render inside input-like boxes. Render them as stat tiles using the existing `.alpha-stat` style.
- "Source: ReportingService:campaign-portfolio" and similar developer names are shown to users. Replace them with plain wording (for example "Data: campaigns"), or move them into a small "About this data" disclosure.
- Empty widgets ("Campaigns by status", "AI run status") show nothing. Show an empty state with a next step (for example "No campaigns yet — create one in Campaigns & objectives").
- In the "Upcoming marketing moments" table, the date column is cut off (shows "2 0"). Show name, date and countries, and make the table scroll horizontally inside the card instead of truncating.
- "Brand ID" is a free-text input. Make it a dropdown of the tenant's brands, with "All brands" first.

**5b. Settings (`features/settings/SettingsCenter.tsx`)**
- Scope buttons show `ORGANIZATION`, `BRAND` and `USER`. Use "Organization", "Brand" and "My preferences".
- The Industries multi-select shows raw ids (`HEALTHCARE`, `LIFE_SCIENCES`). Use the labels from `INDUSTRY_PACKS` in `packages/contracts`.
- "Operating countries" is free text. Make it a searchable multi-select of ISO 3166-1 alpha-2 countries, stored as codes (the setting type `country[]` already validates codes). Contracts has no country list yet: add one small exported helper in `packages/contracts` (codes from the observance catalog plus a reviewed ISO list, display names via `Intl.DisplayNames`), with a test.
- Labels touch their inputs, and help text sits inline beside fields. Use a two-column label/field grid (the `.ws-form` styles exist), with help text under the field.
- After Save, show a success message with the new version. On a 409, show "Someone else changed these settings — reload to see their changes" with a Reload button.

**5c. Audit trail (`features/settings/AuditViewer.tsx`)**
- Filter labels are lowercase raw keys (`from`, `to`, `actor`, `type`). Use "From", "To", "Person" and "Action".
- Actor and object columns show internal ids. Show the user's name or email where the actor is a user in the tenant (resolve on the server in the same tenant transaction), and keep the id in a `title` attribute.
- Action codes show raw (`SETTINGS_UPDATED`, `CONTENT_DRAFT_GENERATED`). Show readable labels ("Settings changed", "Draft generated"), keeping the code visible on hover, and keep the CSV export raw.

**5d. Navigation**
- For admins the sidebar is taller than the viewport. The Admin group (Settings, Users & roles, Audit trail, Integrations) sits below the fold of a sticky, scrollable nav with no visible cue. Add a visible scroll affordance (fade or shadow), or let the page scroll the nav instead of using a fixed max-height. Check this at 1280×720 and on mobile.

### 6. Findings from integrating v2.5 (WF54, WF69, WF80, WF84) on 29 Nov
Claude merged PRs #208–#214 into `claude/stoic-hawking-uj6x8o` and fixed the problems below during integration. Do not reintroduce them.

**6a. The API route inventory was not updated.** The WF54 branch added two routes (`GET /marketing/architecture/series/:id` and `POST .../cancel`) but left `r3u-route-authorization-matrix.test.ts` at 227, so the full suite failed on that branch. Claude set it to 244 API / 240 BFF. Always run the whole `pnpm -r test`, not only the files you touched.

**6b. A test expected `null` for an unknown route.** `postgres-wf54-recurring.integration.test.ts` expected `permissionForMarketingRoute(... '/execute')` to be `null`. The registry throws for unknown routes (AGENTS rule 3), and that behaviour is required. Claude fixed the test to expect the throw.

**6c. Finding 1 is now more urgent.** Run together, `postgres-wf54-recurring` and `postgres-wf54-work-control` fail with Prisma `P2034` ("write conflict or a deadlock") in 2 of 3 runs; alone, they pass 3/3. Adopt `withSerializableRetry` in `MarketingWorkflowService` (including the WF54 paths), `ApprovalService` and `MarketingLearningService` too. Add a regression test that runs the three WF54/WF84 Postgres files concurrently 5 times without failure.

**6d. The WF54 reviewer check hard-codes legacy roles.** `assertAssignedReviewer` in `apps/api/src/wf54-assignment.ts` requires the role to be one of `ADMIN`, `SUPER_ADMIN`, `MARKETING_DIRECTOR` or `CMO` before checking `DECIDE_APPROVAL`. A C1 custom role that holds the approval permission is wrongly refused. Remove the role list and rely on the fine permission **`approvals:decide`** (added to `access-catalog.ts` by Claude on 29 Nov: HIGH, legacy `DECIDE_APPROVAL`, held by org-admin, marketing-director and claims-reviewer templates), resolved for that reviewer user with the C1 resolver in the same tenant transaction, keeping:
- the active-user check;
- the OIDC-bound check;
- requester ≠ reviewer.

Add a test with a custom role that holds the permission (allowed) and one without it (refused).

**6e. Registry states.** AGENTS.md requires a tranche to update its registry `state` and `blocker`. The v2.5 tranches left WF54/WF69/WF80/WF84 as NOT_IMPLEMENTED. Claude set them to PARTIAL, with "Delivered … Remaining: …" blockers. Do the same for every future tranche, in the same PR.

**6f. Blueprint numbering.** Only the v2.5 numbering from `codex/blueprint-v2.5-app-ai-governance` (WF54–WF85, AG-ADS) is valid. The alternative drafts on `codex/blueprint-v2.4-marketing-operations` (PR #207) and `codex/blueprint-v2.5-application-workforce` use different WF numbers from WF69 on and are superseded. Never cite their IDs.

### 7. More findings
Claude will append any further findings to this file and tell the product owner. Re-read this file before finishing.

## Done when
- Typecheck, unit, integration and E2E tests pass.
- CI is green on the PR.
- PR "C4: pilot hardening" lists each fixed finding with the test that proves it, and has no unrelated changes.
