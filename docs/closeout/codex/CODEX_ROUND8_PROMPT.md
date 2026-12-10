# Codex — Round 8: finish R7 inside the R8 release

Read these first:
- `AGENTS.md`: every rule applies.
- `docs/blueprint-v2/MASTER_BLUEPRINT.md` Parts XIV and XV (v2.9).

R8 is one release that combines Codex's R7 tranches with Claude's hardening work. Part XV puts every item under an existing registry ID, so there are no new engines or workflows. Do **not** build anything in the "Claude owns" list below.

## Merge order
| Wave | Owner | Work | PR |
|---|---|---|---|
| 0 | Claude | Part XIV (connected production, co-pilot, CMO dashboard) merged; old draft PRs triaged | #246 |
| 1 | Codex | **R7a** runtime-role RLS in integration tests, then **R7d** traceability | #243, #240 |
| 2 | Codex | **R7b** workspace wiring, **R7c** connector follow-ups (in parallel with Claude wave 2) | #241, #242 |
| 3 | Claude | Brain depth (coordinator, memory, feedback loop, grounding, quality) | new |
| 4 | Codex | **R7e** accessibility, Arabic and mobile pass over the final screens | #244 |

Start wave 2 only after wave 1 is merged. Start R7e only after Claude's wave 3 is merged.

## Changes to the R7 tranches
**Every R7 branch:** merge the latest `main` first. All five branches are currently 14+ commits behind. When resolving route-count conflicts, **add** both sides' routes. `main` now has 679 API routes and 667 BFF routes.

- **R7a:** also run these suites as the runtime role:
  - `copilot.integration.test.ts`
  - `postgres-cmo-dashboard.integration.test.ts`
  - `postgres-p14-production-pipeline.integration.test.ts`
  - the Part XIII growth suites (ads launch, social inbox, leads)

  `copilot.integration.test.ts` currently skips its cross-tenant count when the role bypasses RLS. Once the harness uses the runtime role, make that check unconditional.
- **R7b:** the following already have screens, so don't build them again:
  - the campaign production pipeline (on campaign tiles)
  - the CMO dashboard (`cmo` tab)
  - the co-pilot (`copilot` tab and header button)
  - growth (`growth`, `social-inbox`)
- **R7c:** WF92 ad launches must stay behind the five-condition live gate. Do not change `ads-launch*` budget conformance; Claude owns it (Part XIV).
- **R7d:** also add `// Blueprint:` headers for WF92–WF97 files:
  - `ads-launch*`, `social-inbox*`, `tracking-links*`, `lead-capture*`, `revenue-brief*`
  - `copilot*`, `cmo-dashboard*`, `production-pipeline*`, `campaign-context.ts`
- **R7e:** the tab sweep must include `cmo`, `copilot`, `growth`, `social-inbox` and the co-pilot slide-over, in both English and Arabic.

## Claude owns (do not build)
- E24 campaign run coordinator and shared campaign memory
- E23/WF11 results → strategy proposals
- E13/WF96 grounded citations and co-pilot depth
- E26/WF63 brain quality and health, stuck-outbox replay
- WF69 approval deadlines and escalation
- WF92 `ads:launch` permission
- WF66 daily figure checks
- E21 attribution settings
- WF75/WF97 scheduled CMO report
- the six-area browser journeys, load test and restore drill

## Done means (every tranche)
- All of these are green:
  - `pnpm -r typecheck` and the full unit suite (`rm -rf apps/api/dist` first)
  - the Postgres suite on a fresh database with no drift
  - the API build and `next build`
  - K5 and the pilot journey
- The registry `blocker` lines for your IDs are updated.
- The PR description has a summary, files, tests run with results, and known limitations.
