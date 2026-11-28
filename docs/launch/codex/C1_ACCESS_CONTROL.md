# Codex prompt C1 — Users, roles, permissions and approval rules (Day 1)

Copy everything below the line into Codex.

---

You are working in the repository `Ashour158/medsol-ai-marketing-os`. Read `AGENTS.md` first and follow it strictly. Then read `docs/launch/LAUNCH_PLAN.md` for context: we are launching a pilot in 5 days, and you own tranche **C1: users, roles, permissions and approval rules**. Another agent (Claude) is building the app shell, tabs, notifications and reports in parallel, so stay inside the files and routes listed here.

## Branch
Use branch `codex/c1-access-control`. If it has no commits of yours yet, reset it to the latest `origin/claude/stoic-hawking-uj6x8o` (or `main` if PR #202 is merged). Note that Claude added `apps/api/src/effective-permissions.ts` (`fallbackFinePermissions`, `holdsFine`). Implement your DB-backed resolver and make those two functions delegate to it, keeping their signatures so K2 call sites work unchanged. Current route totals on the base branch are API 206 and BFF 202.

## Read before coding
- `packages/contracts/src/access-catalog.ts` — `PERMISSION_CATALOG` (fine permissions `module:action`, each with a `legacy` coarse permission), `ROLE_TEMPLATES`, `validateRolePermissions`, `legacyRoleTemplate`, `LOCKOUT_GUARD_PERMISSIONS`.
- `packages/contracts/src/launch-settings.ts` — `ApprovalRule`, `ApprovalContext`, `requiredApprovalSteps()` (platform floors: at least one approver for R2+, claims review when regulated claims).
- `apps/api/src/tenant-role-policy.service.ts` and the `TenantRoleDefinition` / `User` models in `prisma/schema.prisma` — the **existing** custom-role owner. Extend it; do not create another role table.
- `apps/api/src/marketing-permissions.ts`, `apps/api/src/bootstrap-auth.guard.ts` — current coarse enforcement.
- `apps/api/src/approval.service.ts` — the only approval engine.
- `apps/web/src/lib/workspace-session.ts` — `WorkspaceSession`, `can()`, `apiJson()`.

## Build
### 1. Fine-grained permissions on existing roles (API)
- Allow `TenantRoleDefinition.permissions` to hold **fine permission ids** from `PERMISSION_CATALOG`. Keep existing rows readable: a legacy array of coarse permissions still works, and new roles must use fine ids validated with `validateRolePermissions`. Add a migration only if a column is needed (e.g. `templateKey String?`, `brandIds Json?`). Keep FORCE RLS intact.
- Implement `resolveEffectivePermissions(tx, identity)`:
  - custom active role → its fine permissions;
  - otherwise `legacyRoleTemplate(identity.role).permissions`;
  - always intersect with what the identity's legacy coarse permissions allow (each fine permission's `legacy` must be held according to `hasMarketingPermission`), so nothing becomes looser than today.
- `GET /marketing/me/permissions` → `{userId, organizationId, role, roleKey|null, permissions:string[], brandScope:'ALL'|string[]}`. Permission: none beyond authentication. Add it next to `/marketing/me` in `permissionForMarketingRoute` (returns `null` like `/marketing/me`).

### 2. User administration (API)
All routes require the fine permission shown, checked via `resolveEffectivePermissions` and audited. Map each to the appropriate coarse permission in `permissionForMarketingRoute` (`READ_TENANCY` for reads, `MANAGE_TENANT` for writes).

| Route | Fine permission | Behaviour |
|---|---|---|
| `GET /marketing/admin/users` | `users:view` | id, email, role, roleKey, disabled, lastSeen |
| `POST /marketing/admin/users/invite` | `users:manage` | Body `{email, roleKey, brandIds?}`. Creates a pending `User` bound to this tenant; the OIDC subject binds on first login (reuse the existing sign-in binding logic; if none exists, store an invitation and bind on first `/marketing/sessions` for the same verified email and tenant) |
| `POST /marketing/admin/users/:id/role` | `users:manage` | Assigns a template or custom role |
| `POST /marketing/admin/users/:id/disable` and `/enable` | `users:manage` | Disabling revokes active sessions (reuse `AuthSessionService` revocation) |

Guards:
- **Lockout guard:** reject any change that would leave the tenant with zero active users holding every permission in `LOCKOUT_GUARD_PERMISSIONS`.
- **Self-protection:** an admin cannot disable themselves or remove their own `users:manage`.
- Emit an outbox event `security.role_changed` for the affected user (Claude's notification tranche consumes it; you only write the `OutboxEvent`).

### 3. Roles (API)
| Route | Fine permission | Behaviour |
|---|---|---|
| `GET /marketing/admin/roles` | `users:view` | Templates and custom roles |
| `POST /marketing/admin/roles` | `roles:manage` | Create a custom role from `{key,name,permissions}` |
| `POST /marketing/admin/roles/:id/update` | `roles:manage` | Optimistic `expectedVersion` |
| `POST /marketing/admin/roles/:id/disable` | `roles:manage` | |

Rules:
- Permissions that `validateRolePermissions` flags as `requiresReauth` need a fresh session: require the session to be younger than 15 minutes, otherwise return 403 `Re-authentication required`.

### 4. Approval rules (API + wiring)
- New tenant table `ApprovalRuleDefinition` (organizationId, ruleId, name, objectType, enabled, when Json, require Json, version, createdBy, timestamps) with FORCE RLS.
- Routes:
  - `GET /marketing/admin/rules` (`rules:manage`, or `approvals:view` for read);
  - `POST /marketing/admin/rules` and `POST /marketing/admin/rules/:id/update` (`rules:manage`).
- Validate each rule: permission ids from the catalog, `approvals` 1–5, known object type.
- Wire into `ApprovalService`: when an approval is requested for a campaign or creative, compute `requiredApprovalSteps(activeRules, ctx)` and persist the required steps on the approval scope. A decision counts only when the decider holds the step's permission, is not the requester, and has not already approved this approval. An approval is APPROVED only when every step has its required count. Existing single-step behaviour must keep working when no rules exist (the platform floor yields one step). Do not change the hash/exact-scope logic.

### 5. Admin UI (web)
Create `apps/web/src/features/admin-access/`:
- `UsersAdmin.tsx`: list, invite, assign role, disable/enable, with clear errors.
- `RolesAdmin.tsx`: template list, custom role editor with permissions grouped by module and risk badges.
- `RulesAdmin.tsx`: rule list and form (object type, conditions, required permission, approval count) with a live preview using `requiredApprovalSteps`.
- `index.ts` exporting the three.

Each default-exports a component `({session}:{session:WorkspaceSession})` using `apiJson()` and `can()`. Put testable logic (form → payload builders, grouping) in `apps/web/src/lib/admin-access.ts` with vitest tests. **Do not edit** `apps/web/src/app/page.tsx` or shell/navigation files; Claude mounts these into the Users & roles and Approval rules tabs.

### 6. BFF and inventories
- Allow `GET /marketing/me/permissions` and the `admin` resource routes above (exact paths, exact methods) in `apps/web/src/app/api/marketing/[...path]/route.ts`.
- Update both route-inventory tests with the new count and explicit `toContainEqual` lines.

## Tests (required)
- Unit tests:
  - effective-permission resolution (custom role, template fallback, never looser than legacy);
  - lockout guard and self-protection;
  - re-auth requirement;
  - rule validation;
  - multi-step approval counting, including maker ≠ checker and duplicate approver rejection.
- Postgres integration test (`*.integration.test.ts`, same style as `postgres-tenant-role-rls.integration.test.ts`):
  - two tenants: tenant B cannot see or modify tenant A users, roles or rules;
  - a disabled user loses access immediately.

## Done when
- `pnpm -r typecheck` and `pnpm -r test` pass locally.
- CI is green on your PR (migrations, schema drift, FORCE RLS census).
- **You commit, push `codex/c1-access-control` to GitHub, and open PR `C1: users, roles, permissions and approval rules` against `main`**, describing routes, migrations, tests run and known limits. Work that is not pushed cannot be reviewed or merged.
