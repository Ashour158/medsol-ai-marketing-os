# Codex master prompt — Build-24 (one paste runs every Codex tranche)

Copy everything below the line into Codex. To run tranches in parallel, paste the individual prompt files instead, one task each (`docs/launch/codex/C4_HARDENING.md`, `docs/build24/codex/X1…X6_*.md`).

---

You are working in `Ashour158/medsol-ai-marketing-os`. The product owner postponed deployment, and in the next 24 hours we build every remaining blueprint capability. Claude works in parallel on its own tranches (K6 done, K7 and K8 next) and merges your PRs.

## Read first (mandatory)
1. `AGENTS.md`.
2. `docs/build24/PLAN.md`: ownership, route namespaces, migration timestamp prefixes, collision rules.
3. `docs/build24/COMMON.md`: the rules every tranche must follow.
4. `docs/blueprint-v2/MASTER_BLUEPRINT.md`: the single blueprint, v2.5. Later Parts govern earlier ones.
5. `docs/build24/evidence/K6.md` and Claude's K6 code, as **reference patterns** for everything new:
   - `apps/api/src/controllers/k6.controller.ts`, `k6.service.ts` and `k6-profiles.service.ts`;
   - the governed-approval helpers `createGovernedApproval` / `decideGovernedApproval` at the end of `apps/api/src/approval.service.ts`. Use these for any approval: they enforce maker ≠ checker and keep one approval owner;
   - `k6-agent-hooks.ts`;
   - `postgres-b24-k6.integration.test.ts`;
   - `apps/web/src/features/compliance/RegulatedReview.tsx` and `apps/web/src/lib/k6.ts`.

## Work order
Do these tranches **one after another**, each as its own branch and draft PR (base `claude/stoic-hawking-uj6x8o`).

**Before each tranche:**
1. Run `git fetch origin claude/stoic-hawking-uj6x8o` and create the tranche branch from it, so you include Claude's latest merges.
2. Re-read the tranche prompt file.

| # | Tranche | Prompt file | Branch |
|---|---|---|---|
| 1 | C4 pilot hardening (serializable retry helper first: other tranches depend on it) | `docs/launch/codex/C4_HARDENING.md` | `codex/c4-hardening` |
| 2 | X1 work, planning & commercial operations | `docs/build24/codex/X1_WORK_PLANNING.md` | `codex/b24-x1-work-planning` |
| 3 | X2 events, field & professional engagement | `docs/build24/codex/X2_EVENTS_FIELD.md` | `codex/b24-x2-events-field` |
| 4 | X3 creative production & rights | `docs/build24/codex/X3_CREATIVE_RIGHTS.md` | `codex/b24-x3-creative-rights` |
| 5 | X4 administration & configuration | `docs/build24/codex/X4_ADMIN_CONFIG.md` | `codex/b24-x4-admin-config` |
| 6 | X5 AI workforce & studios | `docs/build24/codex/X5_AI_WORKFORCE.md` | `codex/b24-x5-ai-workforce` |
| 7 | X6 integrations & channels (simulation only) | `docs/build24/codex/X6_INTEGRATIONS.md` | `codex/b24-x6-integrations` |

**Push each tranche as soon as it passes the full check list**, open its PR, and start the next one. Claude validates and merges each PR while you continue. If Claude has merged an earlier tranche of yours by then, the fetch picks it up. If not, still branch from `claude/stoic-hawking-uj6x8o`, not from your previous branch.

## Non-negotiables (from COMMON.md; any violation means the PR is rejected)
**Checks:** before every push, run:
- `pnpm install --frozen-lockfile`
- `prisma generate`
- the package build
- `pnpm -r typecheck`
- the **full** `pnpm -r test`
- your Postgres integration tests with `MARKETING_DB_INTEGRATION=1` on a fresh `marketing_test` database

Also apply every migration to a fresh database and run `prisma migrate diff --exit-code`. Paste the results into the PR.

**Data, API and authorization:**
- Every tenant table needs FORCE RLS plus policies, `@@unique([organizationId,id])` and your migration prefix.
- The tenant id comes only from the verified identity. Reject `organizationId` in a body or query with 400.
- Routes go in `apps/api/src/controllers/<tranche>.controller.ts`, with `@Controller()` without a prefix and only `@Get`/`@Post`.
- Every route goes in the permission registry, the BFF allowlist and both inventory tests (current counts: **279 API / 275 BFF**; add yours). Check fine permissions with `holdsFine`. Do not edit `access-catalog.ts` or `workspace-tabs.ts`.
- Every mutation is audited in the same transaction. Edits use `expectedVersion` (409 on mismatch). Approvals go through the governed helpers (maker ≠ checker).

**No external effects:** no network calls, sending, posting, ad spend or third-party uploads. Adapters are `SIMULATION` only, and every response carries `externalEffectsAuthorized:false`. No secrets in the DB, logs or repo.

**Web:** one default component per tab in `apps/web/src/features/<area>/`, with human labels, plus empty, loading and 403 states; logic goes in `apps/web/src/lib/*.ts` with tests. Claude mounts the tabs; do not edit `feature-tabs.tsx` or `tab-content.tsx`.

**Wiring and registry:**
- Agent hooks go in `apps/api/src/<area>-agent-hooks.ts`, validated by `validateAgentHooks` and covering every ID you deliver.
- Notification types are lowercase dotted, e.g. `task.overdue`; reuse existing ones first.
- Registry: set your IDs to PARTIAL with `Build-24 <tranche> (29 Nov 2026): delivered …. Remaining: …`, and **append one line** with your IDs to `DELIVERED_PARTIAL` in `packages/contracts/src/blueprint-v2.test.ts`.
- Write the evidence note `docs/build24/evidence/<tranche>.md`.

**No working toolchain?** If your environment has no network, pnpm or PostgreSQL, still implement and push each tranche with a draft PR titled `[UNVALIDATED] …` that lists the checks you could not run (see COMMON.md). Claude validates on real PostgreSQL before merging. Never stop with nothing pushed.

**Honesty:** if a check fails and you cannot fix it, say so in the PR. Do not skip or weaken tests. Do not create alternative versions of a tranche or of the blueprint.

## Known pitfalls (found while merging earlier Codex work; do not repeat)
- **Route counts:** updating only one of the two route-count tests, or forgetting the count, fails CI. Update both.
- **Unknown routes:** a test expecting `null` for an unknown route is wrong. The registry throws; assert the throw.
- **Coarse roles:**
  - `MARKETING_MANAGER` is an *operator* in the legacy coarse model: it has no `MANAGE_CAMPAIGN`, `READ_APPROVALS` or `READ_AUDIT`. Directors and admins do.
  - Choose route floors from the `legacy` field of the fine permission you check, and test with the right role.
  - Never hard-code role lists for authorization. Use fine permissions.
- **Async errors:** service methods that validate input must be `async`, so errors reject the promise instead of throwing synchronously.
- **Dates:** test data must not be dated in the future relative to the real clock (today is 29 Nov 2026).
- **Generated files:** do not commit the regenerated `apps/web/next-env.d.ts` or `apps/api/dist`.

## Done when
All seven PRs are open, each green, each listing:
- delivered IDs;
- routes (method, path, permission);
- tables;
- tab → component mapping;
- hooks;
- test results;
- limitations.
