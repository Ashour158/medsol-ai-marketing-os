# Codex follow-up C1-FIX — make C1 green before PR (validated by Claude, 28 Nov)

Copy everything below the line into Codex.

---

Claude validated `origin/codex/c1-access-control` at `5d6a5045` against a fresh PostgreSQL (all migrations apply, no schema drift, typecheck clean), but **`pnpm -r test` has 15 real failures caused by C1** (the 16th, `postgres-r3x-cross-engine-staging`, only runs under CI settings and is not a regression). Fix all of them before opening the PR. Never weaken a test to pass; change an assertion only where the new behaviour is intended and equally strict, and say so in the PR.

## Failures and root causes
1. **Guard hydration breaks existing auth tests.** `src/auth-identity.test.ts` (2) and `src/marketing-authz.integration.test.ts` (2) fail with `OIDC user permissions changed or disabled`, and `src/auth-session.service.test.ts` fails with `Cannot read properties of undefined (reading 'findFirst')` at `auth-session.service.ts:17`. Their mocked Prisma clients have no `user` model or user row.
   - Update the mocks to provide the user row the new hydration requires; do not bypass hydration in production code.
   - Keep the rejection of forged headers and body tenant ids.
2. **Approval behaviour changes break canonical approval flows.** Real-PostgreSQL suites fail:
   - `postgres-campaign` (expects `cannot approve`, gets `Independent approval reviewer required`);
   - `postgres-creative-assets`;
   - `postgres-r2-publication`;
   - `postgres-synthetic-audience-email`;
   - `postgres-synthetic-conversion`;
   - `postgres-t4a-offline-creative-iteration`;
   - `postgres-tenant-role-rls`;
   - `tenant-role-policy.test.ts` (3).

   Requirements:
   - With **no approval rules defined**, every existing approval flow must behave exactly as before, including the self-approval error text `cannot approve`. The platform floor yields one step that the existing single-decision path satisfies.
   - Multi-step counting applies only when tenant rules produce more than one step, or more than one approval in a step.
   - Existing `TenantRoleDefinition` rows with coarse permissions must keep working, as `tenant-role-policy.test.ts` and `postgres-tenant-role-rls` require.
3. **Fail-closed `holdsFine` for non-hydrated identities breaks K2/K3 direct callers.** `postgres-notifications-reports` and Claude's new `postgres-content-drafting` (K3, now on `claude/stoic-hawking-uj6x8o`) call services with identities that did not pass through the HTTP guard, and now get `Marketing permission denied`.
   - Keep production fail-closed.
   - Add an exported helper `hydrateIdentityForTest(db, identity)` (or similar) that runs `resolveEffectivePermissions` inside a tenant transaction.
   - Use it in those two integration tests, in a minimal edit, so they still assert the same permissions (viewer denied, manager allowed).
   - Background workers that act without an HTTP request (the notification sweep) must load the role relation, as you already did.

## Merge with K3 (do this first)
Merge the latest `origin/claude/stoic-hawking-uj6x8o` (K3: drafting, daily brief, moment plans) into your branch. Expected conflicts and their correct resolution:
- `prisma/schema.prisma`: keep **both** complete models, `ApprovalRuleDefinition` (yours) and `ContentDraft` (K3), plus both Organization back-relations. Do not interleave fields. Verify with `pnpm exec prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma --exit-code` after applying all migrations to a fresh database.
- BFF `routes` set: union of both sides (`admin` plus `ai`, `brief`, `drafts`).
- Route inventories: **API 227**, **BFF 223** (206/202 base + 13 C1 + 8 K3). Keep both sides' explicit assertions.

## Done when
- `pnpm -r typecheck` and `pnpm -r test` pass with `MARKETING_DB_INTEGRATION=1` against a fresh local PostgreSQL. Only `postgres-r3x-cross-engine-staging` may fail locally, because it requires CI settings.
- Push, open PR `C1: users, roles, permissions and approval rules` against `main`, and list each fixed failure with its cause in the PR body.
