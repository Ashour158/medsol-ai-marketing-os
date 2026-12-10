# Build-24: deliver blueprint v2.3–v2.5 in 24 hours (deployment postponed)

**Decision (product owner, 29 Nov 2026):** the pilot deployment waits. In the next 24 hours we build every unbuilt capability in the blueprint (`docs/blueprint-v2/MASTER_BLUEPRINT.md`, registry `packages/contracts/src/blueprint-v2.ts`):
- the new engines (E37–E46);
- the workflows (WF03–WF85 that are NOT_IMPLEMENTED);
- the studios (S08–S10, S12);
- the wiring of every new engine into the 10 brains and 13 canonical agents;
- integrations, in simulation mode.

## What "built" means in 24 hours
Every item ships as a **working vertical slice**:
- a tenant-isolated data model (FORCE RLS);
- API routes in the permission registry and BFF allowlist;
- audited mutations;
- a usable screen in its workspace tab;
- agent/brain wiring;
- unit and real-PostgreSQL tests.

Its registry state moves from NOT_IMPLEMENTED to **PARTIAL**, with an honest `blocker` listing what remains. Nothing becomes VERIFIED_IMPLEMENTED in 24 hours.

**External integrations are built behind adapters in SIMULATION mode.** No real posting, sending, ad spend or third-party calls happen (AGENTS rule 7). Turning on a real provider later needs, per provider, your explicit go-ahead plus credentials stored in the vault.

## Ownership and schedule
| Round (hours) | Codex (paste each prompt as a separate task; they run in parallel) | Claude |
|---|---|---|
| **R1 (0–8)** | **C4** pilot hardening (`docs/launch/codex/C4_HARDENING.md`) · **X1** work, planning & commercial operations · **X2** events, field & professional engagement · **X3** creative production & rights | **K0** shared catalog (done: permissions, tabs, controller inventory) · **K6** company context, brand voice, regulated review, trends & competitors, quality & safety |
| **R2 (8–16)**; start earlier if Codex has free capacity: these tranches use separate namespaces | **X4** administration & configuration · **X5** AI workforce & studios · **X6** integrations & channels (simulation) | Merge and validate R1 · **K7** brain and agent wiring for all new engines, notifications, dashboards, tabs, daily/weekly cadence |
| **R3 (16–24)** | Fixes from Claude's findings | Merge and validate R2 · **K8** end-to-end acceptance journeys, registry states, blueprint update, release notes |

## Registry coverage
| Tranche | Engines / workflows / studios |
|---|---|
| X1 | E37, E38 · WF42 (weekly plan), WF51, WF55, WF56, WF65 |
| X2 | E39, E45, E46 · WF43, WF49, WF52, WF53, WF61, WF62 |
| X3 | E41, E42, E43 · WF46, WF48, WF60, WF67, WF81, WF82 |
| K6 (Claude) | E40, E44 · WF44, WF45, WF47, WF50, WF63, WF64, WF66, WF77 |
| X4 | WF12, WF70, WF72, WF73, WF74, WF75, WF76 · S12 |
| X5 | WF27, WF28, WF71, WF78, WF79, WF83, WF85 · S08, S09, S10 |
| X6 | WF03, WF13, WF15, WF57, WF58, WF59, WF68 · AG-ADS persona wiring |
| K7 (Claude) | Brain wiring B01–B10 for all of the above; WF42 daily/weekly cadence integration |

## Collision rules (so parallel tranches merge cleanly)
**API routes and controllers.** Each tranche puts its routes in its own controller file, `apps/api/src/controllers/<tranche>.controller.ts` (e.g. `x1-work.controller.ts`).
- Use `@Controller()` without a prefix, and only `@Get` / `@Post` with full `marketing/...` paths. The route-inventory tests read these files automatically and reject prefixes and other verbs.
- Register the controller and services in the `@Module` lists in `main.ts`. Add one line each, and append at the end of the lists.

| Tranche | Route namespace | Migration timestamp prefix |
|---|---|---|
| X1 | `/marketing/work*`, `/marketing/plans*`, `/marketing/goals*`, `/marketing/launches*` | `20261129110000`–`20261129119999` |
| X2 | `/marketing/events*`, `/marketing/field*`, `/marketing/engagements*`, `/marketing/creators*`, `/marketing/internal-comms*` | `2026112912xxxx` |
| X3 | `/marketing/collateral*`, `/marketing/media*`, `/marketing/ugc*`, `/marketing/templates*`, `/marketing/localization*` | `2026112913xxxx` |
| K6 | `/marketing/company*`, `/marketing/brand-voice*`, `/marketing/compliance*`, `/marketing/trends*`, `/marketing/competitors*`, `/marketing/quality*` | `2026112914xxxx` |
| X4 | `/marketing/admin/kits*`, `/marketing/admin/fields*`, `/marketing/admin/forms*`, `/marketing/admin/releases*`, `/marketing/admin/imports*`, `/marketing/admin/kpis*`, `/marketing/admin/subscription*`, `/marketing/support*` | `2026112915xxxx` |
| X5 | `/marketing/workforce*`, `/marketing/knowledge/documents*`, `/marketing/studio*` | `2026112916xxxx` |
| X6 | `/marketing/connections*`, `/marketing/leads*`, `/marketing/web*`, `/marketing/ads*`, `/marketing/education*`, `/marketing/ai-providers*` | `2026112917xxxx` |

**Shared files that only Claude edits.**
- `packages/contracts/src/access-catalog.ts` and `workspace-tabs.ts`: K0 already added every permission and tab that build-24 needs.
- `apps/web/src/app/app/feature-tabs.tsx` and `tab-content.tsx`: Claude mounts each tranche's components.
- `packages/agent-runtime/src/marketing-brain.ts` and `domain-engines.ts`: brain wiring happens in K7. Tranches expose `apps/api/src/<area>-agent-hooks.ts` with pure functions that K7 calls.

**Shared files that tranches append to.** On conflict, keep both sides:
- `prisma/schema.prisma`: models at the end, under the tranche header, plus `Organization` back-relations;
- `apps/api/src/marketing-permissions.ts`: one block per tranche, with a comment header;
- the BFF allowlist and both route-count tests;
- `packages/contracts/src/blueprint-v2.ts`: update only your own IDs' `state` and `blocker`;
- `NOTIFICATION_EVENT_TYPES` in `launch-settings.ts`.

## Merge order
Claude merges in this order: C4, then X1, X2 and X3 in the order they finish, then K6. Then X4–X6, then K7. Each tranche is validated on a fresh PostgreSQL:
- migrations and drift;
- FORCE RLS census;
- typecheck and all tests;
- the real-stack browser journeys.
