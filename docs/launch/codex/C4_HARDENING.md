# Codex prompt C4 — Pilot hardening and end-to-end tests (Day 4)

Copy everything below the line into Codex. Claude will append the acceptance findings list at the end of this file on Day 4. Include that list if present.

---

You are working in `Ashour158/medsol-ai-marketing-os`. Read `AGENTS.md` and `docs/launch/LAUNCH_PLAN.md`. You own tranche **C4: pilot hardening**. All C1–C3 and K1–K3 work is merged into `main`.

## Branch
`codex/c4-hardening` from the latest `main`.

## Build
1. **Accessibility pass** on every workspace tab rendered by `apps/web/src/app/app/[tab]`:
   - labels for every input;
   - keyboard reachability and visible focus;
   - colour contrast at least WCAG AA for text and badges;
   - `aria-live` for async errors;
   - headings in order;
   - RTL layout check with `dir="rtl"` for Arabic users (no overflow, mirrored alignment where needed).
2. **Empty, loading and error states** everywhere: no blank panels, no raw stack traces, actionable messages (for example "You need campaign:edit — ask your administrator").
3. **Playwright E2E** in `apps/web/e2e/` (use the preinstalled `playwright` package; do not add `@playwright/test` unless already present, and use a small runner script if needed). Intercept `/api/marketing/**` with fixtures generated from the real contract functions, as in `docs/launch/e2e-fixture-notes.md` if Claude added it. Journeys:
   1. admin: users → create custom role → assign → rules → settings change → tab reorder;
   2. viewer: cannot see admin tabs; direct URL to `/app/settings` shows the permission message;
   3. manager: dashboards → calendar search → export `.ics`;
   4. notifications: inbox unread count, mark read.
4. **Security checks:**
   - grep the web bundle and API responses in tests for accidental secrets/token fields;
   - confirm every `/marketing/*` decorator in `apps/api/src/main.ts` is in the permission registry and the BFF allowlist (the inventory tests already enforce this; make sure they still pass).
5. **Fix** every item in the "Acceptance findings" section below, each with a regression test.

## Done when
Typecheck, unit and E2E tests pass, CI is green, and PR `C4: pilot hardening` lists each fixed finding with its test.

## Acceptance findings (appended by Claude on Day 4)
1. **Serializable transaction conflicts are not retried (launch risk).** Many services run `Prisma.TransactionIsolationLevel.Serializable` transactions. Under concurrent load PostgreSQL raises `could not serialize access` (Prisma `P2034`), and the request fails instead of retrying. This shows up today as random integration-test failures when the suite runs in parallel against one database: R3-J, R3-P and T4A each failed once in local full-suite runs and passed in isolation; the baseline without new code shows the same behaviour. Fix: add one shared helper (for example `withSerializableRetry` in `apps/api/src/prisma.service.ts`) that retries the whole transaction callback up to 3 times with jittered backoff on `P2034`/`40001` only. Adopt it in the tenant `transaction()` helpers (tenant-role-policy, tenant-brand, campaign, workspace-layout and others found by grep). Add a test that simulates a P2034 on the first attempt, plus a Postgres test that runs 10 concurrent writes successfully. Do not retry non-serialization errors, and never retry after an external effect.
2. _Further findings are added by Claude after the Day-4 acceptance run._
