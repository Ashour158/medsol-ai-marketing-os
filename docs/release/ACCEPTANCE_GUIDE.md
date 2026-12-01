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

## Organization, security and agent journeys (after the pilot path)
Run each journey with two companies and confirm the second company sees none of the first company's data.

| Item | Journey | Pass when |
|---|---|---|
| **WF01, E25** (hierarchy and levels) | Settings → Users & roles: add a Marketing department and a Social team under it, each with a head; place a writer in Social. Approval rules: level 1 "Line manager" (who approves: the requester's line manager), level 2 "Director". The writer sends a campaign for approval. | The director cannot approve before level 1. The Social head's approval opens level 2. The writer can never approve. Unit and reporting cycles are refused. |
| **WF22** (approval cover) | The Social head arranges cover for two days (Approval rules → Approval cover), naming a colleague by email. | The cover approves level 1 on the head's behalf. The head cannot vote again. Ending cover early takes effect immediately. Both actions are in the audit export. |
| **E47, WF86** (invitations) | Invite a user, wait or shorten the validity in Settings → Security, then renew and withdraw. | An expired invitation does not bind at first sign-in. Renewing restores it. Withdrawing frees the seat. The screen says no email was sent. |
| **WF22** (sign-in security) | Turn on "Require multi-factor sign-in". Sign in with and without a second factor. In Settings, sign out another session. As administrator, sign a user out everywhere. | Without multi-factor sign-in no session starts. Signed-out sessions stop working on the next request. |
| **WF01** (agency) | The client grants a brand to an agency, revokes it, then grants it again. The agency opens Company setup. | The agency sees the client under "Clients you work for" only while a grant is active. Renewal creates a new audited grant. |
| **WF22** (step-up) | Wait more than the re-confirmation window after signing in, then change a role or rule. | The change is refused with "sign in again". After a fresh sign-in it succeeds. |
| **WF01** (agency handshake) | The client grants a brand; before the agency accepts, try to read the client's campaigns. | Nothing is readable until the agency administrator accepts in Company setup. |
| **WF91, E27** (AI allowance) | Set "AI agent calls per month" on the plan to a small number and run agent tasks. | Calls beyond the allowance are refused with a clear message. A new month starts a new spend period, with an audit record. |
| **WF85** (agent service levels) | Run a few agent tasks and open AI agents → Agent service levels. | On-time rate, typical and slowest-5% durations and stuck runs match the run history. Spend is labelled an estimate. |
| **E06/WF65** (rework) | Reject a campaign, move it back to Proposed, change it and resubmit. Let a request lapse (Approval validity). | Rework is possible only after a rejection or lapse. A lapsed request cannot be decided and is closed by the system. |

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
