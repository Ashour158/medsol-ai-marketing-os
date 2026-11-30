# Codex final prompt — Z4–Z7 (paste everything below the line into Codex)
This one prompt covers all your remaining tranches. Read the files it names; no other prompt file is needed.

---
You are working in `Ashour158/medsol-ai-marketing-os`.

**Goal:** finish every buildable item in your four tranches, so that afterwards each of your registry IDs' `Remaining:` text names only:
- external or decision-gated work (bucket B), or
- independent acceptance (bucket C).

Claude works in parallel on Z1 (media finish), Z2 (runtime orchestration) and Z3 (rights and content integrity). Claude also validates and merges your PRs, then runs Z8 (integration and acceptance pack).

## Read first (mandatory)
1. `AGENTS.md`.
2. `docs/closeout/FINAL-CODE-PLAN.md`: scope, buckets, ownership, namespaces and migration prefixes. **Build only bucket A.** If an item turns out to need a key, a provider, a new package or real customers, stop and list it as a limitation.
3. `docs/build24/COMMON.md`.
4. `docs/blueprint-v2/MASTER_BLUEPRINT.md` (v2.5): the Parts that cover your IDs.
5. The registry entries for your IDs in `packages/contracts/src/blueprint-v2.ts`.
6. Reference patterns:
   - `x1-work-planning-domain.ts` (`authorize`, `exact`, `assertVersion`);
   - `approval.service.ts` (`createGovernedApproval` / `decideGovernedApproval`);
   - `cadence-operations.ts` (K8 cadence worker: reuse it, do not build a second scheduler);
   - `notification.service.ts` (the only notification queue);
   - `motion-studio.service.ts` (a recent end-to-end owner);
   - `postgres-m1-motion.integration.test.ts`.

## Work order
| # | Tranche | Branch | Migration prefix | IDs |
|---|---|---|---|---|
| 1 | Z4 work cadence & SLA | `codex/z4-work-cadence-sla` | `2026120104xxxx` | E37, WF42, WF54, WF63, WF69, WF76, WF66, WF47, WF64 |
| 2 | Z5 configuration & data depth | `codex/z5-config-data` | `2026120105xxxx` | WF70, WF72, WF73, WF74, WF75, WF44, WF71, S10, S11 |
| 3 | Z6 brand, regulated & planning depth | `codex/z6-brand-regulated-planning` | `2026120106xxxx` | E02, WF23, WF50, E40, E38, WF56, WF61, WF65, WF12, WF55, WF25 |
| 4 | Z7 agent learning & workforce | `codex/z7-agent-learning` | `2026120107xxxx` | E23, WF31, WF78, WF85, WF27, WF30, S08 |

**For each tranche:**
1. Run `git fetch origin claude/stoic-hawking-uj6x8o`.
2. Branch from it.
3. Implement the scope listed for that tranche in FINAL-CODE-PLAN.md.
4. Run the full check list.
5. Open a draft PR with base `claude/stoic-hawking-uj6x8o`, titled `Z<n>: <name>`.
6. Start the next tranche.

**Specific notes:**
- **Z4:**
  - every scheduled behaviour runs through the existing K8 cadence worker and the existing notification queue;
  - digest email delivery is out of scope (in-app only).
- **Z5:**
  - expression rules use a small, bounded evaluator you write (an AST over literals, field refs, comparisons and `and`/`or`/`not`, with a depth and size cap);
  - never use `eval` or `Function`;
  - OCR is out of scope.
- **Z6:**
  - exchange rates are a manual, maker-checker-approved table, not a feed;
  - tenant export produces a portable archive in the encrypted render store (reuse `store()`/`load()` from `y6-rendering.service.ts`);
  - actual deletion stays disabled.
- **Z7:**
  - rollout and rollback are staged per tenant with automatic rollback when safety tests fail;
  - cost accounting reads the existing model-budget ledger;
  - nothing calls a model.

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
  - counts start from **526 API / 522 BFF** (after M1); add only your own routes. If Claude has merged more routes when you branch, start from the counts in your base.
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
  - put them in `apps/api/src/<area>-agent-hooks.ts`, as `export const Z<n>_AGENT_HOOKS`;
  - validate them with `validateAgentHooks`;
  - cover every ID you deliver;
  - append one import and one spread in `agent-wiring.ts`.
- **Registry:**
  - update only your IDs: NOT_IMPLEMENTED or PARTIAL becomes PARTIAL, with the blocker `… Close-out Z<n> (<date>): delivered …. Remaining: ….`;
  - in `blueprint-v2.test.ts`, append one line to `DELIVERED_PARTIAL`, and update the `NOT_IMPLEMENTED` expectation list if you delivered one of those IDs.
- **Evidence:** write `docs/closeout/evidence/Z<n>.md`.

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
   - Each shared-file block gets a header comment `// Close-out Z<n>`.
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

## How to run
Follow the check list in `AGENTS.md`. Run PostgreSQL tests with `MARKETING_DB_INTEGRATION=1` on a fresh database, and set `MARKETING_R3X_LOCAL_TEST=1` when running locally.
