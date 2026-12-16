# One-week pilot launch plan (13–19 Dec 2026)

## What "launch" means in one week
A **pilot launch**: one real tenant, real people, non-personal data, every external effect still simulated and labelled (`externalEffectsAuthorized:false`). That is the release the plan already defines (`docs/release/RELEASE_PLAN.md`, owner decisions 2–6 deferred). It is **not** "all 154 registry rows verified": that needs independent acceptance, real provider accounts and owner decisions that no code change can supply in a week. Treat any promise beyond the pilot as out of scope.

Launch gate = `node scripts/release/go-no-go.mjs` passes, with the manual checks recorded. Today it fails only on one item: the eight pilot-critical items (WF86, WF44, E06, WF65, E25, E07, E08, WF59) have **no independent acceptance**. That is the long pole; everything below exists to hand the independent reviewer a stable, usable build by Day 4.

## The product goal for the week
A marketing manager can open the app each morning and, without help, run one connected loop: **today's brief → plan or campaign → draft content → review and approval (maker ≠ checker) → schedule (simulated) → report**. Every step is reachable from the previous one, in English and Arabic, on desktop and phone. Features that are not on that loop wait.

## Three lanes (disjoint files, so merges do not collide)

| Lane | Owner | Owns (may edit) | Does not touch |
|---|---|---|---|
| **A: Platform, security, release** | Claude | `apps/api/src/**` (services, guards, permissions), `prisma/**`, `infra/**`, `scripts/**`, `.github/**`, `docs/release/**`, `docs/closeout/acceptance/**`, registry `packages/contracts/src/blueprint-v2.ts`, access catalogue | `apps/web/src/**` |
| **B: Daily-use UI** | Codex | `apps/web/src/app/**`, `apps/web/src/features/**`, `apps/web/src/components/**`, `apps/web/src/lib/*.ts` (UI logic), CSS | `apps/api/**`, `infra/**`, `packages/contracts/src/**` except Arabic lane JSON |
| **C: Connected workflows, journeys, content** | "Instinct" | new `apps/api/src/launch-spine/**` (glue only, using existing services), `apps/web/e2e/**`, `scripts/seed/**`, `docs/help/**`, `docs/closeout/launch/**` | existing services' internals, `apps/web/src/app/**`, security code |

Shared files and the rule for each:
- **Route inventory** (`marketing-permissions.ts`, BFF allowlist, both route-count tests): every PR merges `main` first and *adds* its routes to the count. Lane C proposes routes; Lane A reviews them for permission and tenant rules before merge.
- **Arabic copy**: each lane writes its own `apps/web/src/lib/arabic-keys/<lane>.json` and runs `node packages/contracts/scripts/fold-arabic-keys.mjs`, then updates `CATALOGUE_SIZE` and `CATALOGUE_FINGERPRINT` from the failing test. Never hand-edit `pilot-messages.ts`.
- **Registry**: only Lane A edits `blueprint-v2.ts`; lanes B and C report the IDs they advanced in their PR body and Lane A applies the state changes.
- One branch and one PR per tranche, draft first, `verify` green before merge, no force-push.

## Day-by-day

| Day | Lane A (Claude) | Lane B (Codex) | Lane C (Instinct) |
|---|---|---|---|
| **1 Sun 13** | Land #297; fix launch-blocking review findings C1, C2, C3, C5; stop-list audit of unwired libraries | B1 manager desk + the connected-loop navigation (brief→campaign→content→review→schedule→report) | C1 seed: one realistic pilot tenant (company, brand, 3 personas, campaigns in every stage), `scripts/seed/**` |
| **2 Mon 14** | C10/C11/C12/C15 (roles match marketing functions, governance routes, objective dead-end, default language); audit events on generation and attestation | B2 creator and reviewer desks; empty/error/loading states on the loop screens | C2 the loop's glue: single "continue" hand-offs between stages using existing services; contracts for each hand-off |
| **3 Tue 15** | C6, C7 hardening; deploy candidate to the staging host (needs host allowed); restore drill | B3 Arabic/RTL/dark-mode pass on the loop screens; mobile widths | C3 browser journeys per persona (manager, creator, reviewer, admin) in `apps/web/e2e/**`, Arabic variant of each |
| **4 Wed 16** | **Freeze candidate.** K5 verification on the deployment; assemble acceptance pack; hand to the independent reviewer | B4 first-run onboarding and in-app help links | C4 help centre content and the demo script (`docs/help/**`) |
| **5 Thu 17** | Fix what the reviewer finds in the API | Fix what the reviewer finds in the UI | Bug-bash all four personas; triage every finding into a lane |
| **6 Fri 18** | Re-deploy; re-run K5 and restore drill; re-run `go-no-go` | Final polish only | Regression run; update the demo and help |
| **7 Sat 19** | Go/no-go with the owner; record decisions; tag release | Standby | Standby |

If the independent reviewer cannot start by Day 4, launch moves; nothing in code compensates.

## Definition of done per lane
- **A:** `go-no-go` automated checks green; restore drill evidence; no open high-severity review finding; deployed sha equals the green CI sha; acceptance pack handed over.
- **B:** every screen on the connected loop works for all four personas in English and Arabic, with loading, empty and error states; no raw JSON, typed IDs or policy codes in front of a user.
- **C:** the seeded tenant walks the full loop in the browser suite, in both languages, with maker ≠ checker enforced; help and demo cover the same loop.

## Non-negotiables for every lane
All rules in `AGENTS.md` apply. In particular: tenant from the verified identity only; FORCE RLS on every new tenant table; every mutation writes an `AuditEvent` in the same transaction; routes registered in permissions, BFF allowlist and both route tests; no external effects; no new runtime dependencies; simulated features stay labelled.

## Prompts
- Codex (Lane B): `docs/closeout/codex/CODEX_LAUNCH_WEEK_PROMPT.md`
- Instinct (Lane C): `docs/closeout/launch/INSTINCT_LAUNCH_WEEK_PROMPT.md`
