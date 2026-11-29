# Close-out Z4–Z7 — integration of Codex tranches (evidence)

Merged into `claude/stoic-hawking-uj6x8o`, in order: `codex/z4-work-cadence-sla`, `codex/z5-config-data`, `codex/z6-brand-regulated-planning`, `codex/z7-agent-learning`. Each branch was already based on the Z3 head.

## Conflicts resolved
All conflicts were two sides adding to the same line; both sides were kept:
- `y5-intelligence-operations.ts` imports (Z4 quality cadence and Z5 context review history);
- the `DELIVERED_PARTIAL` list in `blueprint-v2.test.ts` (Z4, Z5, Z6 and Z7 IDs);
- `main.ts` module (both `Z6PlanningController` and `Z7WorkforceRuntimeController`);
- route inventories: API 536 + 1 = **537**, BFF 532 + 1 = **533**.

## Fix after merge
Z6 reworded the template-draft label in `content-drafting.service.ts` and dropped the explicit "not AI-written" statement. That breaks the honest-status rule (AGENTS.md §8), and `postgres-content-drafting` failed on it. The statement is restored for all three cases, and Z6's brand-specific wording is kept.

## Validation (29 Nov 2026)
| Check | Result |
|---|---|
| `pnpm install --frozen-lockfile` (no dependency changes), prisma generate, packages build, `pnpm -r typecheck` | clean |
| Fresh database: all migrations applied (Z4 ×2, Z5, Z6 ×2, Z7) + drift check | no drift |
| RLS census | 128/128 FORCE RLS, 0 uncovered |
| API (Postgres integration on) | 238 files, 1,383 tests passed |
| Web / contracts / policy / domain | 172 / 144 / 46 / 9 passed |
| K5 browser journeys (real stack, non-BYPASSRLS role, every tab) | 6/6 passed |
| `pnpm audit --audit-level high` | no known vulnerabilities |
