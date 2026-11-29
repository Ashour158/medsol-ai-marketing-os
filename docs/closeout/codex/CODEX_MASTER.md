# Codex master prompt — blueprint close-out (Y1–Y5, then Y6)

**Fastest:** paste each tranche file below into its **own parallel Codex task**. Those files are `docs/closeout/codex/Y1_CONTENT_LOCALIZATION.md` … `Y5_INTELLIGENCE_BRAND_QUALITY.md`.

The tranches use separate namespaces and migration prefixes, so they can run at the same time. **Y6 waits** until the product owner approves its dependencies.

To run everything in one Codex task instead, copy everything below the line.

---

You are working in `Ashour158/medsol-ai-marketing-os`.

**Goal:** close the internal gaps between the code and the v2.5 blueprint, so that:
- every registry ID is at least PARTIAL;
- every `Remaining:` item that needs no external party, no new dependency and no model key is built.

Claude works in parallel on K8 (cadence and notifications) and K9 (Workflow/Blueprint Studios). Claude also validates and merges your PRs.

## Read first (mandatory)
1. `AGENTS.md`.
2. `docs/closeout/PLAN.md`: scope, ownership, namespaces, migration prefixes and collision rules.
3. `docs/build24/COMMON.md`: the rules every tranche follows. They still apply in full.
4. `docs/blueprint-v2/MASTER_BLUEPRINT.md` (v2.5): the Parts named in your tranche file.
5. The registry entries for your IDs in `packages/contracts/src/blueprint-v2.ts`. Each `Remaining:` text is your scope.
6. Reference patterns:
   - your own X1/X2 code: `x1-work-planning-domain.ts` (`authorize`, `exact`, `assertVersion`), `x1-work-operations.ts` (`createStandaloneTask`);
   - `apps/api/src/approval.service.ts` (`createGovernedApproval` / `decideGovernedApproval`);
   - `apps/api/src/controllers/k6.controller.ts`;
   - `postgres-b24-k6.integration.test.ts`.

## Work order
| # | Tranche | Prompt file | Branch | Migration prefix |
|---|---|---|---|---|
| 1 | Y1 content lifecycle & localization | `Y1_CONTENT_LOCALIZATION.md` | `codex/co-y1-content-localization` | `2026113011xxxx` |
| 2 | Y2 administration & data depth | `Y2_ADMIN_DATA.md` | `codex/co-y2-admin-data` | `2026113012xxxx` |
| 3 | Y3 work, plans & finance depth | `Y3_WORK_PLANS_FINANCE.md` | `codex/co-y3-work-plans-finance` | `2026113013xxxx` |
| 4 | Y4 events, field & engagement handoffs | `Y4_EVENTS_FIELD_HANDOFFS.md` | `codex/co-y4-events-field-handoffs` | `2026113014xxxx` |
| 5 | Y5 intelligence, brand & quality depth | `Y5_INTELLIGENCE_BRAND_QUALITY.md` | `codex/co-y5-intelligence-brand-quality` | `2026113015xxxx` |
| 6 | Y6 rendering & media (**wait for dependency approval**) | `Y6_RENDERING_MEDIA.md` | `codex/co-y6-rendering-media` | `2026113016xxxx` |

**For each tranche:**
1. Run `git fetch origin claude/stoic-hawking-uj6x8o`.
2. Branch from it.
3. Implement the tranche.
4. Run the full check list.
5. Open a draft PR with base `claude/stoic-hawking-uj6x8o`, titled `Y<n>: <name>`.
6. Start the next tranche.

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
  - counts start from **411 API / 407 BFF** (after Claude K8 and K9); add only your own routes. If Claude has merged more routes when you branch, start from the counts in your base.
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
  - add **no dependencies**; Y6 adds only the packages its prompt names, after approval.
- **Web:**
  - one default component per screen in `apps/web/src/features/<area>/`, taking `{session}:{session:WorkspaceSession}` and calling `apiJson()`;
  - human labels, plus empty, loading and 403 states;
  - logic goes in `apps/web/src/lib/<area>.ts`, with tests;
  - say in the PR which tab each component belongs to. Claude mounts it.
- **Hooks:**
  - put them in `apps/api/src/<area>-agent-hooks.ts`, as `export const Y<n>_AGENT_HOOKS`;
  - validate them with `validateAgentHooks`;
  - cover every ID you deliver;
  - append one import and one spread in `agent-wiring.ts`.
- **Registry:**
  - update only your IDs: NOT_IMPLEMENTED or PARTIAL becomes PARTIAL, with the blocker `… Close-out Y<n> (30 Nov 2026): delivered …. Remaining: ….`;
  - in `blueprint-v2.test.ts`, append one line to `DELIVERED_PARTIAL`, and update the `NOT_IMPLEMENTED` expectation list if you delivered one of those IDs.
- **Evidence:** write `docs/closeout/evidence/Y<n>.md`.

## Lessons from X3–X6 (do not repeat)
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
   - Each shared-file block gets a header comment `// Close-out Y<n>`.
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
