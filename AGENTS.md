# Agent working rules for this repository (Codex, Claude and other coding agents)

Monorepo: pnpm workspaces. `apps/api` (NestJS + Prisma/PostgreSQL), `apps/web` (Next.js App Router, BFF proxy), `packages/contracts` (pure shared contracts, no I/O), `packages/agent-runtime`, `packages/policy`, `packages/domain`.

## Setup and checks (run before every commit)
```
pnpm install --frozen-lockfile
pnpm exec prisma generate --schema prisma/schema.prisma
pnpm --filter './packages/**' build
pnpm -r typecheck
pnpm -r test
```
- PostgreSQL integration cases run with `MARKETING_DB_INTEGRATION=1`. Set `DATABASE_URL` to the disposable migration and fixture-owner connection and `MARKETING_INTEGRATION_RUNTIME_DATABASE_URL` to a restricted login on that same database. The service tests reject superusers, `BYPASSRLS` and `CREATEROLE`. CI creates both connections, applies every migration, and checks schema drift and FORCE RLS.
- Do not add runtime dependencies unless the task prompt explicitly allows a named package. Never edit `pnpm-lock.yaml` by hand.

## Blueprint is the reference
- Scope comes only from the blueprint. The blueprint is one document, `docs/blueprint-v2/MASTER_BLUEPRINT.md` (currently v2.6; later Parts govern earlier ones), plus the registry `packages/contracts/src/blueprint-v2.ts`. Do not create new versioned blueprint files: update that document in place.
- Every tranche cites the engine and workflow IDs it delivers (e.g. `E41`, `WF46`). When it finishes, it updates their `state` and `blocker` in the registry, and the registry tests.
- If a task needs a capability that is not in the registry, stop and propose an amendment. Do not build it unregistered.

## Non-negotiable product rules
1. **One business concept, one owner.** Extend existing services; never create a second approval engine, workflow engine, role system, audit log or notification queue.
2. **Tenant isolation.** The tenant id comes only from the verified identity (`req.identity.organizationId`), never from the request body or query. Every tenant-owned table gets `organizationId`, a composite `@@unique([organizationId,id])`, and a migration that does `ENABLE` + `FORCE ROW LEVEL SECURITY` with policies on `current_setting('app.marketing_tenant_id',true)` (pattern: `prisma/migrations/20261126005000_t1_durable_conversion/migration.sql`). Services open tenant transactions with `SELECT set_config('app.marketing_tenant_id', $org, true)` (pattern: `apps/api/src/tenant-role-policy.service.ts`). CI fails if any tenant table lacks FORCE RLS.
3. **Authorization is server-side.** Every new API route must be added to `permissionForMarketingRoute` in `apps/api/src/marketing-permissions.ts` (unknown routes throw), to the BFF allowlist in `apps/web/src/app/api/marketing/[...path]/route.ts`, and to the route-inventory tests `apps/api/src/r3u-route-authorization-matrix.test.ts` and `apps/web/src/app/api/marketing/[...path]/route.test.ts` (update the route count and add explicit `toContainEqual` lines). Hiding UI is never authorization.
4. **Fine-grained permissions** come from `packages/contracts/src/access-catalog.ts` (`PERMISSION_CATALOG`, `ROLE_TEMPLATES`, `legacyRoleTemplate`). Workspace tabs come from `packages/contracts/src/workspace-tabs.ts`. Settings, notification event types and approval rules come from `packages/contracts/src/launch-settings.ts`. Do not invent parallel lists: extend these files (with tests) if something is missing. In the API, use `fallbackFinePermissions(identity)` / `holdsFine(identity, permission)` from `apps/api/src/effective-permissions.ts` until C1's DB-backed resolver replaces their body (call sites stay the same).
4a. **RLS census:** CI requires every tenant table to be FORCE RLS; the count may grow from the 50-table floor (`scripts/quality/rls-census-baseline.mjs`). Never weaken that helper.
5. **Mutations are audited.** Every state change writes an `AuditEvent` in the same transaction; cross-domain notification uses the existing `OutboxEvent` pattern.
6. **Maker ≠ checker.** No user approves their own submission. No configuration may remove this.
7. **No external effects.** No real posting, email sending to customers, ad spend, or third-party calls unless the task prompt explicitly says so. Secrets never go in settings, logs, the database in plain text, or the repo.
8. **Honest status.** Simulated or synthetic features stay labelled as such in UI and API (`externalEffectsAuthorized:false` style flags).

## Code conventions
- TypeScript strict with `exactOptionalPropertyTypes`. Match the surrounding compact style; keep functions small and pure where possible.
- Testable web logic lives in `apps/web/src/lib/*.ts` (vitest cannot parse JSX in tests). Components live in `apps/web/src/app/**` or `apps/web/src/features/<feature>/**` (tsx).
- Workspace feature components are mounted by Claude in `apps/web/src/app/app/feature-tabs.tsx` (one line per tab). They export a default component taking `{session}:{session:WorkspaceSession}` from `apps/web/src/lib/workspace-session.ts`, and call the API with `apiJson()` from the same file.
- API input validation throws `BadRequestException` with a clear message; permission failures throw `ForbiddenException`.
- New Prisma models are appended at the end of `prisma/schema.prisma` under a comment header naming the tranche. Adding a back-relation line to `model Organization` is expected; on merge conflicts keep every side's lines. Migration folders use a unique timestamp prefix `YYYYMMDDHHMMSS_<tranche>_<name>`.

## Branches and PRs
- One branch and one PR per tranche. Never force-push shared branches. When merging `main` into your branch, resolve route-count conflicts by **adding** both sides' new routes.
- PR description: summary, files, how it was tested (commands and results), known limitations.
