# Build-24 common rules for every Codex tranche (X1–X6)

Read this file completely before you start. Also read `AGENTS.md`, `docs/build24/PLAN.md`, the blueprint Parts named in your prompt (`docs/blueprint-v2/MASTER_BLUEPRINT.md`), and the registry entries for your IDs (`packages/contracts/src/blueprint-v2.ts`).

## Branch and PR
1. Run `git fetch origin claude/stoic-hawking-uj6x8o`.
2. Branch `codex/b24-<tranche>` (e.g. `codex/b24-x1-work-planning`) from `origin/claude/stoic-hawking-uj6x8o`.
3. Open a **draft PR with base `claude/stoic-hawking-uj6x8o`** titled `<Tranche>: <name>`.
4. Push one coherent branch. Do not stack on other Codex branches, and do not create alternative versions of the same tranche.

## Before every push (mandatory; CI rejects anything else)
```
pnpm install --frozen-lockfile
pnpm exec prisma generate --schema prisma/schema.prisma
pnpm --filter './packages/**' build
pnpm -r typecheck
pnpm -r test
MARKETING_DB_INTEGRATION=1 DATABASE_URL=postgresql://marketing_test:...@localhost:5432/marketing_test pnpm --filter @medsol/api exec vitest run src/postgres-<your-prefix>*.integration.test.ts
```
- Apply every migration to a fresh database and run `prisma migrate diff --exit-code` (no drift).
- Run the **whole** suite, not only your files. The route-inventory tests count every route.
- Paste the result lines into the PR.

### If your environment cannot run the checks
Some Codex environments have no network, pnpm or PostgreSQL. **Do not stop and do not push nothing.** Instead:
1. Implement the tranche fully.
2. Run whatever does work locally (e.g. `tsc` if available).
3. Push the branch, and open the draft PR with the title prefixed `[UNVALIDATED]`.
4. List exactly which checks could not run and why.

Claude validates every PR on a real PostgreSQL before merging and reports failures back. Never claim a check passed that you did not run.

To run the checks yourself, the Codex environment needs:
- internet access to `registry.npmjs.org` and `github.com`;
- a setup script: `corepack enable && pnpm install --frozen-lockfile`;
- a PostgreSQL 16 service.

## Architecture rules (non-negotiable)
1. **Extend owners, never duplicate them.** Approvals go through `ApprovalService`. Workflows and human tasks go through `MarketingWorkflowService`. Notifications use the K2 `NotificationService` and `OutboxEvent`. Audit uses `AuditEvent`. Assets use the existing creative/DAM services. Never create a second approval engine, workflow engine, role system, audit log or notification queue.
2. **Tenancy.**
   - Every new table gets `organizationId`, `@@unique([organizationId,id])`, an `Organization` back-relation, and a migration with `ENABLE` + `FORCE ROW LEVEL SECURITY` plus policies on `current_setting('app.marketing_tenant_id',true)`. Copy the pattern of `prisma/migrations/20261128230000_c2_dashboard_layout/migration.sql`.
   - Use your tranche's migration timestamp prefix from `PLAN.md`.
   - Services open tenant transactions with `withMarketingTenant(this.db, org, tx => …)`.
   - Use `withSerializableRetry` from `apps/api/src/prisma.service.ts` if it exists in your base. C4 is adding it; if it isn't there yet, Claude will adopt it during merge.
   - The tenant id comes only from `req.identity.organizationId`. Any body or query field named `organizationId` must be rejected with 400.
3. **Authorization.**
   - Check fine permissions in the service with `holdsFine(identity,'<module>:<action>')` from `apps/api/src/effective-permissions.ts`, and throw `ForbiddenException('Marketing permission denied: <perm>')`.
   - Use only the permissions already in `packages/contracts/src/access-catalog.ts`. Claude added every build-24 permission. If one is missing, stop and report it; do not edit that file.
   - Add every route to `permissionForMarketingRoute` (one block per tranche, with a comment header), to the BFF allowlist in `apps/web/src/app/api/marketing/[...path]/route.ts`, and to both route-inventory tests with explicit `toContainEqual` lines and the new counts.
4. **Routes live in your own controller:** `apps/api/src/controllers/<tranche>.controller.ts`.
   - Use `@Controller()` with **no prefix**, and only `@Get` / `@Post` with full paths such as `@Get('marketing/events')`.
   - Register it in the `@Module` `controllers` list in `main.ts`. Append your controller and services at the end of the lists.
   - Use only the route namespace assigned to your tranche in `PLAN.md`.
5. **Mutations.** Every state change writes an `AuditEvent` in the same transaction (`actorType:'HUMAN'`, `actorId`, `action` in UPPER_SNAKE prefixed by your module, `objectType`, `objectId`, `before`/`after` without secrets).
   - Use optimistic concurrency on edits (`expectedVersion` → 409 on mismatch).
   - Validate input strictly: reject unknown keys, bound lengths and array sizes, and throw `BadRequestException` with a clear message.
6. **Maker ≠ checker.** Anything that needs approval creates an `Approval` through `ApprovalService`. The requester can never decide it.
7. **No external effects.**
   - No network calls, emails to customers, posting, ad spend or file uploads to third parties.
   - Provider adapters exist behind an interface. Their only implementation is `SIMULATION`, returning deterministic fixtures labelled `simulated:true`, and every response carries `externalEffectsAuthorized:false`.
   - Secrets never go in settings, the database in plain text, logs or the repo.
8. **Honest status.** The UI labels simulated or estimated data as such. Nothing claims compliance, certification or real provider results.
9. **Dependencies.** Add none unless your prompt names the package. Never edit `pnpm-lock.yaml` by hand; let `pnpm add` do it.

## Shared files you must NOT edit (Claude owns them)
- `packages/contracts/src/access-catalog.ts`
- `packages/contracts/src/workspace-tabs.ts`
- `packages/contracts/src/agent-hooks.ts`
- `apps/web/src/app/app/feature-tabs.tsx` and `tab-content.tsx`
- the shell files
- `packages/agent-runtime/src/marketing-brain.ts` and `domain-engines.ts`

Claude mounts your screens and wires your hooks.

## What each tranche delivers
1. **Prisma models + migration** (FORCE RLS) appended at the end of `schema.prisma` under `// Build-24 <tranche> — <name>`.
2. **Pure domain logic** in `apps/api/src/<area>-*.ts`, with unit tests: validation, calculations, state machines, scoring.
3. **Services + controller**, with a real-PostgreSQL integration test `apps/api/src/postgres-b24-<tranche>*.integration.test.ts` that covers, using `hydrateIdentityForTest`:
   - the happy path;
   - permission denial;
   - cross-tenant denial (tenant B cannot read or change tenant A rows);
   - version conflict;
   - audit rows;
   - approval with maker ≠ checker where relevant.
4. **Web feature:**
   - `apps/web/src/features/<area>/` exports **one default component per tab**, each taking `{session}:{session:WorkspaceSession}`, calling the API with `apiJson()`, and using the `.ws-form` and `.alpha-card` / `.alpha-stat` styles.
   - Testable logic goes in `apps/web/src/lib/<area>.ts`, with vitest tests.
   - Show human labels, never raw ids or enum codes.
   - Include an empty state with a next step, a loading state, and a 403 message that names the missing permission.
   - List in the PR which component goes to which tab id. The tab ids are already registered in `workspace-tabs.ts`.
5. **Agent hooks:** `apps/api/src/<area>-agent-hooks.ts` exports `export const <TRANCHE>_AGENT_HOOKS:AgentHook[]` (type from `@medsol/contracts`).
   - Declare which canonical agent and brains use each engine and workflow, and when: on request, daily, weekly or on an event.
   - Each hook must be backed by a pure function that produces its advisory output, e.g. `proposeWeeklyPlan(input)`, exported from your domain logic.
   - Add a test that `validateAgentHooks(<TRANCHE>_AGENT_HOOKS,isPermissionId)` passes and that every registry ID you deliver has at least one hook.
6. **Notification event types** your workflows raise:
   - They use the existing **lowercase dotted** format in `NOTIFICATION_EVENT_TYPES` (`packages/contracts/src/launch-settings.ts`), e.g. `task.overdue`.
   - Reuse existing types first (`task.assigned`, `task.overdue`, `approval.requested`, `approval.decided`, `budget.threshold`, `incident.opened`). Append new ones only when none fits, and keep `CRITICAL` events unmutable.
   - Do not build delivery yourself: record the domain state, and Claude's K7 extends the K2 notification sweep to raise them.
   - Agent-hook `eventType` values are separate **UPPER_SNAKE domain event names** (e.g. `CAMPAIGN_CLOSED`), validated by `validateAgentHooks`.
7. **Registry update** in `packages/contracts/src/blueprint-v2.ts`, for **your IDs only**:
   - set `state: "PARTIAL"`;
   - set the blocker to `"Build-24 <tranche> (29 Nov 2026): delivered <what>. Remaining: <what is not done>."`;
   - **append** your IDs as one line to `DELIVERED_PARTIAL` at the top of `packages/contracts/src/blueprint-v2.test.ts`, keeping the `Delivered … Remaining:` wording the test checks.
8. **Evidence note** `docs/build24/evidence/<tranche>.md`: what was built, routes, tables, hooks, test commands and results, known limitations.

## Done when
- Every item above exists.
- The full check list passes, including Postgres integration and the RLS census.
- The draft PR lists: delivered IDs, routes (method + path + permission), tables, tab → component mapping, hooks, test results and limitations.
