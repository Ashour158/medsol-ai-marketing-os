# Independent acceptance guide (R4e)

An item moves to `VERIFIED_IMPLEMENTED` only through this guide. The reviewer must be a named person who did not build the item. Claude and Codex never sign.

## Pilot-critical path, verified first

| ID | What to verify | Script |
|---|---|---|
| WF86 | A new company signs in, its first administrator is provisioned, and the flow continues into company setup | Onboarding: sign in with a provisioning-enabled identity, complete `/onboarding` |
| WF44 | Company setup is completed by one administrator and approved by another | `PILOT-SCRIPTS.md` §1.1 |
| E06 | A campaign moves through every phase. Each gate blocks until its checklist is met, and the board shows budget against spend | `PILOT-SCRIPTS.md` §2 (manager) plus the campaign board |
| WF65 | The close-out is accepted by an independent reviewer, and its lessons appear when the next strategy is planned | `PILOT-SCRIPTS.md` §2 and §4 |
| E07, E08 | Calendar scheduling and reschedule approval; holidays and moments | `PILOT-SCRIPTS.md` §3 (creator) |
| WF59 | Reviewed results reach the campaign board and the CMO panel. NO_DATA is never shown as zero | Performance tab, then Dashboards → executive |

Run everything on the staging stack (`infra/staging`), with two companies to confirm isolation, as described in `PILOT-SCRIPTS.md`.

## Recording a result
1. **Gather evidence:** screenshots, the audit-trail export, and the run or build identifier.
2. **Add a record.** Append it to `ACCEPTANCE_RECORDS` in `packages/contracts/src/acceptance-records.ts`:
   ```ts
   {id:'WF44',verdict:'PASS',reviewer:'Full Name',reviewerRole:'Marketing operations lead',date:'2026-12-10',
    environment:'staging',evidence:['docs/closeout/evidence/acceptance/WF44/…png','audit export 2026-12-10']}
   ```
   A failure is recorded the same way, with `verdict:'FAIL'` and notes. Records are append-only, and the latest record decides.
3. **Update the registry.** In the same change, set that item's `state` to `VERIFIED_IMPLEMENTED` in `blueprint-v2.ts`. CI fails if the registry and the records disagree.
4. **Check the release.** Run `node scripts/release/go-no-go.mjs` after building the packages to see what is still open.

## Owner decisions
Record each owner decision in `LAUNCH_DECISIONS` in the same file, as `DECIDED` with a note on the choice, or `DEFERRED` with what stays simulated. The go/no-go check stays open while any decision is `PENDING`.
