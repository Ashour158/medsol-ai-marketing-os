# Codex round-2 prompt — finishing Z4–Z7 (paste everything below the line into Codex)

---
You are working in `Ashour158/medsol-ai-marketing-os`. Your Z4–Z7 PRs are merged into `claude/stoic-hawking-uj6x8o`. Their own evidence files mark them **partial**.

This round finishes the in-house items those tranches left. The authoritative list is `packages/contracts/src/closeout-remaining.ts`: every entry with a non-null `internal` that is assigned to you below.

When an item is done:
1. Set its `internal` to `null` in that file.
2. Update the pinned totals in `closeout-remaining.test.ts`.
3. Append `Close-out Z<n>b (<date>): delivered …. Remaining: ….` to its registry blocker.

Do not touch items assigned to Claude.

## Read first
1. `AGENTS.md`.
2. `docs/closeout/FINAL-CODE-PLAN.md` (bucket rules).
3. `docs/closeout/acceptance/SUMMARY.md` (the current honest state).
4. Your previous Z4–Z7 evidence files.

## Work order
| # | Tranche | Branch | Migration prefix | Items (`internal` text in closeout-remaining.ts) |
|---|---|---|---|---|
| 1 | Z4b cadence & routing | `codex/z4b-cadence-routing` | `2026120114xxxx` | E37 work rollover · WF47 expedited trend reviewer routing · WF64 restricted specialist routing on every intake surface · WF66 scheduled reconciliation of internal sources · WF69 market observance selection and cross-owner escalation |
| 2 | Z5b configuration & data | `codex/z5b-config-data` | `2026120115xxxx` | WF70 kit version upgrade and uninstall reconciliation · WF72 owner-native form layouts · WF73 cross-owner configuration packages with staged/canary application · WF74 approved master-data updates and load rehearsal (≥10k rows) · WF75 user-defined dashboards, KPI recipient ACL and KPI history · WF44 stale-section reminders · S11 Knowledge Studio integration · S12 subscription and offboarding administration (internal records only; billing stays bucket B) |
| 3 | Z6b brand, regulated, planning & content | `codex/z6b-brand-planning` | `2026120116xxxx` | E02/WF23 claim lineage and brand-specific policy beyond drafting · WF12 portable encrypted tenant export (reuse `store()`/`load()` in `y6-rendering.service.ts`; deletion stays disabled) · WF25 full portfolio lifecycle · WF55 launch source synchronization · WF56 governed purchase-order amendments · WF61 detailed invoice linkage · WF65 settlement evidence records · E12 translation memory · WF60 content-series scheduling (internal plans only) · WF67 market product entitlement registry · E43/WF48 advocacy programme records (internal records; sending stays human) · WF81 creative resource acquisition records (no provider calls) |
| 4 | Z7b agent learning & studio | `codex/z7b-agent-learning` | `2026120117xxxx` | E23/WF31 skill runtime rollout with safety-triggered rollback · WF78 runtime evaluation and retention of teaching evidence · WF27 runtime tool/model policy enforcement at dispatch · WF30/S10 signed kit dependency compilation, kit packaging, signed package import and a tenant sandbox · S08 Agent Studio runtime surface · WF85 runtime evaluation scoring |

**Assigned to Claude, do not build:** E06, E07, E08, E24, E32, E40, E41, WF28, WF80, WF83, S09.

**For each tranche:**
1. Run `git fetch origin claude/stoic-hawking-uj6x8o`.
2. Branch from it.
3. Implement.
4. Run the full check list.
5. Open a draft PR against that branch, titled `Z<n>b: <name>`.
6. Start the next tranche.

## Definition of done for each item
- The behaviour exists end to end: API, owner service, web screen where a user acts, and audit.
- It has a PostgreSQL test covering:
  - (a) happy path;
  - (b) a permission refusal that names the permission;
  - (c) cross-tenant refusal;
  - (d) a stale `expectedVersion` returning 409;
  - (e) the audit row;
  - (f) maker ≠ checker, where an approval applies.
- If an item turns out to need a package, a key, a provider or real customers, stop. Leave its `internal` text, add the needed decision to its `external` list, and say why in the PR.
- **Your evidence file must not say "partial".** Either an item is done, or it is listed with the specific reason it could not be done.

## Non-negotiables (any violation means the PR is rejected)
- **Checks before every push:**
  - `pnpm install --frozen-lockfile`;
  - `prisma generate`;
  - the package build;
  - `pnpm -r typecheck`;
  - the **full** `pnpm -r test`;
  - your PostgreSQL tests with `MARKETING_DB_INTEGRATION=1` on a fresh database;
  - every migration applied to a fresh database, then `prisma migrate diff --exit-code`.

  Paste the result lines into the PR. If you have no toolchain, follow the `[UNVALIDATED]` rule in COMMON.md, and never claim a check you did not run.
- **Tenancy:**
  - every new table gets FORCE RLS plus policies, `@@unique([organizationId,id])` and your migration prefix;
  - the tenant id comes only from `req.identity.organizationId`;
  - reject `organizationId` in a body or query with 400 (use `exact`).
- **Routes:**
  - put them in your own `apps/api/src/controllers/<tranche>.controller.ts`, with `@Controller()` and no prefix, `@Get`/`@Post` only;
  - use only your tranche's namespace;
  - add every route to `permissionForMarketingRoute`, the BFF allowlist and **both** route-inventory tests, with explicit `toContainEqual` lines;
  - counts start from **537 API / 533 BFF** (after Z4–Z7); add only your own routes. If Claude has merged more routes when you branch, start from the counts in your base.
- **Permissions:**
  - check fine permissions with `authorize(tx, identity, '<perm>')`;
  - use only permissions already in `access-catalog.ts`;
  - if you need a new permission or tab, list it in the PR and Claude adds it. Do not edit the catalog or tab files.
- **Mutations:**
  - every mutation writes an `AuditEvent` in the same transaction;
  - edits use `expectedVersion` and return 409 on a mismatch;
  - approvals go only through the governed helpers, so the maker is never the checker.
- **No external effects:**
  - no network calls, sending, posting, ad spend or third-party uploads;
  - every response carries `externalEffectsAuthorized:false`;
  - add **no dependencies**; no exceptions in Z4–Z7.
- **Web:**
  - one default component per screen in `apps/web/src/features/<area>/`, taking `{session}:{session:WorkspaceSession}` and calling `apiJson()`;
  - human labels, plus empty, loading and 403 states;
  - logic goes in `apps/web/src/lib/<area>.ts`, with tests;
  - say in the PR which tab each component belongs to. Claude mounts it.
- **Hooks:**
  - put them in `apps/api/src/<area>-agent-hooks.ts`, as `export const Z<n>B_AGENT_HOOKS`;
  - validate them with `validateAgentHooks`;
  - cover every ID you deliver;
  - append one import and one spread in `agent-wiring.ts`.
- **Registry:**
  - update only your IDs: NOT_IMPLEMENTED or PARTIAL becomes PARTIAL, with the blocker `… Close-out Z<n>b (<date>): delivered …. Remaining: ….`;
  - in `blueprint-v2.test.ts`, append one line to `DELIVERED_PARTIAL`, and update the `NOT_IMPLEMENTED` expectation list if you delivered one of those IDs.
- **Evidence:** write `docs/closeout/evidence/Z<n>b.md`.

## Lessons from X3–X6 and Y1–Y6 (do not repeat)
1. **Readable code.** Keep lines at most 160 characters and one statement per line. Do not put whole functions or controllers on one line.
2. **No `import.meta` in API code or tests.** The API compiles to CommonJS. Use `resolve(process.cwd(),'src/…')`.
3. **Separate PostgreSQL test cases.** Each tranche needs separate cases, using `hydrateIdentityForTest` from `apps/api/src/test-helpers/hydrate-identity.ts`, for:
   - (a) happy path;
   - (b) permission denial, which returns 403 and names the permission;
   - (c) tenant B cannot read or change tenant A's rows;
   - (d) a stale `expectedVersion` returns 409;
   - (e) audit rows are written with the right action;
   - (f) the requester cannot decide their own approval, where approvals apply.

   One combined test is not enough.
4. **Shared blocks.**
   - Each shared-file block gets a header comment `// Close-out Z<n>b`.
   - Each allowlist function ends with `);}` on its own line.
   - Do not reformat neighbouring blocks.
5. **Extend existing owners** (X1–X6, K6 and older services). Never create a second task, approval, budget, asset, notification or audit owner. If an owner's service must change, keep the change minimal and covered by a test.
6. **Dates.** Test data must not be dated in the future relative to the real clock.
7. **Generated files.** Do not commit `apps/web/next-env.d.ts` or `dist`.
8. **Honest status.** The UI and API label simulated or estimated data as such. Nothing claims compliance, certification, real provider results or `VERIFIED_IMPLEMENTED`.

## Done when
Every tranche PR is open and green, and lists:
- delivered IDs;
- routes (method, path, permission);
- tables;
- component → tab;
- requested new permissions or tabs, if any;
- hooks;
- test results;
- limitations.

9. **Serializable transactions.** Keep them short. `withSerializableRetry` now gives six attempts, but long multi-row transactions still conflict under CI load. Do the slow work (parsing, rendering, hashing) outside the transaction.
10. **Merging Claude's work.** If Claude merges Z1–Z3 while you work, run `git merge origin/claude/stoic-hawking-uj6x8o` (never rebase). Keep both sides' routes, sum the route counts, and keep every schema relation line.

11. **The honest-status label.** Never weaken a simulated or template label. In Z6 the "not AI-written" statement was dropped and had to be restored.
12. **Native Prisma checks.** If `prisma migrate diff` cannot run in your environment, say so plainly and list exactly which checks you ran instead. Claude reruns them before merging.

## How to run
Follow the check list in `AGENTS.md`. Run PostgreSQL tests with `MARKETING_DB_INTEGRATION=1` on a fresh database, and set `MARKETING_R3X_LOCAL_TEST=1` locally.
