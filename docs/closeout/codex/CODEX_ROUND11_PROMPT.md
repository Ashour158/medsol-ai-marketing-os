# Codex — Round 11: workspace experience rebuild

Read these first:
- `AGENTS.md`: every rule applies.
- `docs/blueprint-v2/MASTER_BLUEPRINT.md` **Part XVI** (the scope of this round).
- `packages/contracts/src/workspace-tabs.ts`, `access-catalog.ts`, `apps/web/src/lib/workspace-journey.ts`, and your PR #256 (`apps/web/src/lib/workspace-experience.ts`, `settings-hub.tsx`).

## Why this round
The owner reviewed the live pilot and asked for a full UI/UX rebuild. The six problems:
1. too many pages, not combined;
2. not organised;
3. no role-specific pages;
4. setup and platform control not in role-based Settings;
5. no clear user journey;
6. no automated rules.

PR #256 is phase 1 (role desks and the Settings hub). Merge it first, then build Round 11 on top of it.

## Start point
`main` after #255 and #256 merge. Route counts: API **693**, BFF **678** (Claude's C11b adds routes; on conflict, **add** both sides).

## Ownership and merge order
| Wave | Owner | Tranche |
|---|---|---|
| 0 | Codex | Get #256 green (verify job) and ready for merge |
| 1 | Codex | **R11a** hub contract and hub shell (XVI.1) |
| 1 | Claude | **C11a** root redirect, `/lab`, first-run setup checklist (WF98, XVI.3) |
| 1 | Claude | **C11b** automation rules API, tables and evaluator (WF99, XVI.4) |
| 2 | Codex | **R11b** role workspaces and home queues (XVI.2) |
| 2 | Codex | **R11c** campaign journey bar and empty states (WF98 UI, XVI.3) |
| 2 | Codex | **R11d** Settings → Automation rule builder UI on C11b's API (WF99) |
| 3 | Codex | **R11e** full sweep: accessibility, Arabic, mobile, and the browser suites moved to the hub URLs |

### Claude owns (do not edit)
- `apps/web/src/app/page.tsx`, `apps/web/src/app/lab/**`, `apps/web/src/app/onboarding/**`
- `apps/api/src/automation-*.ts` and its migration, plus the C11a/C11b routes
- `scripts/closeout/**`, `docs/closeout/acceptance/*.md`, `packages/contracts/src/closeout-remaining.ts`

## Codex tranches

### R11a — hub contract and shell
- Add `WORKSPACE_HUBS` to `packages/contracts/src/workspace-tabs.ts`. It lists the eight hubs in XVI.1, each with id, English and Arabic labels, icon, and ordered section tab ids. Tests:
  - every one of the 56 tabs is in exactly one hub;
  - no unknown ids;
  - Settings holds exactly the sections listed in XVI.1.
- New route `/app/[hub]` renders the hub with an accessible tab list of the sections the session can see, kept in `?section=`. `/app/<old-tab-id>` redirects to `/app/<hub>?section=<tab-id>` so existing links and bookmarks keep working.
- The sidebar shows **only the eight hubs**, never the 56 tabs. Hubs with no visible section are hidden.
- Reuse the existing feature components as section bodies: mount them, do not rewrite them. Remove duplicate directory lists from Home.
- Web logic goes in `apps/web/src/lib/workspace-hubs.ts` (+ test); components go in `apps/web/src/app/app/**`.

### R11b — role workspaces
- Add to each role template in `access-catalog.ts` a default hub order and up to four home-queue cards (XVI.2), with tests.
- Home shows the role's queue cards with live counts from existing list endpoints, for example "3 approvals waiting, oldest 2 days". No new API routes unless Claude agrees; if one is needed, ask in the PR.
- Let users pin sections, stored per user with the existing preference owner. Company default order goes in Settings; reuse the existing settings owner, and the change is audited.

### R11c — campaign journey and empty states
- On campaign pages and Home, show a progress bar: brief → strategy → content → review → schedule → report. Compute each stage from existing records in a pure function in `apps/web/src/lib/campaign-journey.ts`, tested for every stage and blocked state. Each stage links to its hub section and names who owns the next step.
- Every section's empty state explains what the section is for and shows **one** next action for the user's role. No blank panels, and no "Load authenticated workspace" text inside the signed-in app.

### R11d — automation rule builder UI
- Build this after C11b lands; it uses only C11b's routes.
- Settings → Automation has three parts:
  - a list of rules with status, version and last firing;
  - a builder with **When** (event picker), **If** (condition rows) and **Then** (action picker, internal actions only);
  - a dry-run preview, plus submit, approve, reject, pause and retire controls.
- Maker ≠ checker is shown, and the server enforces it.
- Simulated actions are labelled.

### R11e — sweep
- Point every Playwright suite (`k5`, `r7`, `r8`, `sanctuary-*`, `r10-pilot-critical`) at the hub URLs.
- Run English and Arabic, at 390 px and desktop, light and dark, with no horizontal overflow and no axe violations.
- Every new `tr()` key has Arabic text (the R10a gate).

## Every tranche
- Run every check in `AGENTS.md` before each commit.
- Append a dated note to the touched registry items. WF98 and WF99 are created by Claude's C11a and C11b; add your notes after those merge.
- One branch and one draft PR per tranche. Each PR lists files, commands and results, known limitations, and a desktop and mobile screenshot.
- Do not change any item's `state`. Add no runtime dependencies. No external effects.
