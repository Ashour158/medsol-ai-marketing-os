# Codex — Round 10: acceptance readiness

Read these first:
- `AGENTS.md`: every rule applies.
- `docs/blueprint-v2/MASTER_BLUEPRINT.md` Part XV (v2.9) and the registry `packages/contracts/src/blueprint-v2.ts`.
- `packages/contracts/src/acceptance-records.ts` and `docs/closeout/acceptance/`.

## Why this round
Rounds 8 and 9 closed the in-code gaps. Every registry item left is `PARTIAL` because it waits on one of two things:
- an owner decision on an external effect, such as a provider account, licence, billing, SSO, infrastructure or legal review;
- **independent acceptance**, meaning a named person who did not build the item signs it off (`ACCEPTANCE_RECORDS`).

Round 10 builds **no new features**. It makes the product ready for that independent sign-off:
- the checklists list what was actually delivered;
- every pilot-critical item has a green browser rehearsal;
- the Arabic interface has no untranslated text.

Do not add routes, tables or registry items. Do not change any item's `state`.

## Start point
`main` at or after `4db85637` (Round 9 merged). Route counts: API **693**, BFF **678**.

## Ownership and merge order
| Wave | Owner | Work |
|---|---|---|
| 1 | Codex | **R9e** accessibility, Arabic and mobile sweep (unchanged from Round 9) |
| 1 | Claude | **C10a** acceptance pack regeneration; **C10b** pilot scripts refresh |
| 2 | Codex | **R10a** Arabic coverage gate; **R10b** pilot-critical browser rehearsals |

### Claude owns (do not edit)
- `scripts/closeout/acceptance-pack.mjs`
- `docs/closeout/acceptance/*.md`
- `packages/contracts/src/closeout-remaining.ts`

## Codex tranches

### R9e — accessibility, Arabic and mobile sweep
This is the Round 9 tranche, unchanged. Extend `r7-workspace-accessibility.pw.ts` to cover:
- Events → Earned media
- education journeys
- the dashboard builder
- Reports → Report templates
- the knowledge screen's current and superseded revision labels
- the request date window on Work

Run each in English and Arabic at 390 px and at desktop width, with no horizontal overflow. Also fix the overdue request alert text: it reads "Requested by <date>"; make it "Due <date>" and add its Arabic text.

### R10a — Arabic coverage gate (WF87)
- Add a test in `packages/contracts` (or `apps/web/src/lib`) that collects every string-literal `tr("…")` key in `apps/web/src/**/*.tsx`. It fails when a key has no Arabic text in `pilot-messages.ts`.
- Exempt only dynamic keys (template literals and variables), and list each exemption in the test with a reason.
- Add the missing Arabic text so the gate passes. Keep terms consistent with the existing catalog, and do not machine-translate product or regulatory terms without a note.
- Tests: the gate itself, plus a fixture proving it catches a missing key.

### R10b — pilot-critical browser rehearsals
`PILOT_CRITICAL` in `acceptance-records.ts` lists the eight items that must be independently verified before the paid pilot: WF86, WF44, E06, WF65, E25, E07, E08 and WF59.
- For each item, add a Playwright rehearsal in a new `apps/web/e2e/r10-pilot-critical.pw.ts`. Follow the matching steps in `docs/closeout/acceptance/PILOT-SCRIPTS.md` (after C10b lands) and the standard checks in the item's checklist:
  - permitted user succeeds;
  - user without the permission is refused by the server;
  - a user from another company cannot see the record;
  - a stale version is refused;
  - maker ≠ checker where an approval applies;
  - the audit row exists;
  - simulated features are labelled.
- Reuse the fixtures and stack setup of `k5-launch-acceptance.pw.ts`, and run in CI the same way.
- These rehearsals are evidence for the human reviewer. They are **not** acceptance records: never add an `ACCEPTANCE_RECORDS` entry.

## Every tranche
- Run every check in `AGENTS.md` before each commit.
- Append a dated note to the end of each touched item's `blocker` string, then run the registry tests.
- Open one branch and one draft PR per tranche. The PR description lists files, commands and results, and known limitations.
