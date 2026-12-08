# Codex — Round 9: close the last in-code gaps

Read these first:
- `AGENTS.md`: every rule applies.
- `docs/blueprint-v2/MASTER_BLUEPRINT.md` Part XV (v2.9) and the registry `packages/contracts/src/blueprint-v2.ts`.

Round 9 finishes the registry items whose remaining gap is code we can write ourselves. Everything else left in the registry needs a provider account, a licence, an owner decision or independent acceptance, and is **out of scope**. Every item is under an existing registry ID: there are no new engines or workflows. Every tranche keeps its items at `PARTIAL` and appends a dated note to the end of the item's `blocker` string.

Do **not** build anything in the "Claude owns" list.

## Start point
`main` after PR #249 merges. That PR adds:
- E36 earned media.
- WF28 typed parallel handovers.
- WF21 market-watch report.
- WF75 ratio KPIs.
- WF68 persisted education journeys (API only).
- E01 current profile revision.

Route counts after #249: **693 API routes and 678 BFF routes** (including Claude C9c report templates). When resolving route-count conflicts, **add** both sides' routes.

## Ownership and merge order
| Wave | Owner | Work |
|---|---|---|
| 1 | Codex | **R9a** WF68 journey screen; **R9b** WF71 plain-text formats |
| 1 | Claude | **C9a** WF28 concurrent branch execution |
| 2 | Codex | **R9c** WF54 request scheduling; **R9d** WF75 dashboard widget authoring |
| 2 | Claude | **C9b** E23 quality benchmark harness; **C9c** WF75 report templates |
| 3 | Codex | **R9e** accessibility, Arabic and mobile sweep over the new screens |

Run waves 1 and 2 in parallel with Claude. Start R9e only after waves 1 and 2 have merged.

### Claude owns (do not build)
- The workflow runtime (`marketing-workflow.service.ts`, `workflow-studio-compiler.ts`, `r3g-offline-dag.ts`).
- E23 promotion and benchmark gates (`skill-*`, `learning-*`).
- Report catalog and report templates:
  - `report-catalog.ts`
  - `reporting.service.ts`
  - `custom-kpi.ts`
  - `config-reporting.service.ts` report-template parts

## Codex tranches

### R9a — WF68 education journey screen
- API exists:
  - `GET /api/marketing/education/journeys`
  - `POST /api/marketing/education/journeys`
  - `POST /api/marketing/education/journeys/:id/action`, with actions `SUBMIT`, `APPROVE`, `REJECT`, `PAUSE` and `RETIRE`
  - Logic lives in `apps/api/src/wf68-education-journeys.ts`.
- Extend the existing `apps/web/src/features/education/EducationJourneys.tsx` (today it only calls the preview route), with testable logic in `apps/web/src/lib/education-journeys.ts`. Keep the preview, and add saved journeys under it. Do not add a new tab.
- **Create form:** name, segment, start date and an ordered step list (content reference and delay in days).
- **List:**
  - status, and the calendar schedule with due steps marked
  - a **Simulated: nothing is sent** label wherever simulated delivery is shown
  - the reviewer, and the action buttons the user may press
- Approve and Reject show only when the viewer did not submit the journey and holds `email:release`. The server re-checks this.
- Every new `tr()` key needs Arabic text in `packages/contracts/src/pilot-messages.ts`.
- Tests: the lib tests, plus a K5 Playwright step that creates, submits and (as a second user) approves a journey.

### R9b — WF71 plain-text document formats
- Extend the existing knowledge intake (`marketing-learning.service.ts` `ingestKnowledge` and its document parser) to accept Markdown, CSV and HTML.
- Use deterministic text extraction with **no new dependencies**:
  - HTML: strip tags, scripts and styles; decode entities.
  - CSV: keep a header row, cap the number of rows, refuse ragged rows.
- Keep the quarantine → independent review flow and `safeForAgentEvidence` exactly as they are.
- Leave OCR and binary formats out.
- Unit tests for each extractor, and an integration test showing that a CSV and an HTML source pass through quarantine and review.

### R9c — WF54 request scheduling
- Internal marketing requests (the existing WF54 owner, `wf54-work-control.ts`) gain an optional requested date window, `notBefore` and `dueBy`.
- Assignment warns when the assignee's existing workload (WF85/X1 capacity) is over the limit in that window.
- Overdue requests notify through the existing cadence and `NotificationService`. **Do not add a second queue.**
- Migration with FORCE RLS if you add columns to a tenant table, plus the audit in the same transaction.
- Tests: unit tests for the window validation, and an integration test for overdue notification and the capacity warning.

### R9d — WF75 dashboard widget authoring
- Users with `dashboard:manage` build a named dashboard from:
  - the existing widget catalog (`dashboard-widgets.ts`)
  - approved custom KPIs, including ratio KPIs
- They set order and size, and save through the existing dashboard layout owner. **Do not add a second layout store.**
- Viewers see only widgets their permissions allow. A hidden widget shows "You lack access to this source", never a zero.
- Tests: lib tests, and an integration test proving permission filtering.

### R9e — accessibility, Arabic and mobile sweep
Extend `r7-workspace-accessibility.pw.ts` to cover:
- Events → Earned media
- the education journeys section
- the dashboard builder
- the report template screen (Claude, C9c)
- the knowledge screen's current and superseded revision labels

Run each in English and Arabic at 390 px and desktop widths, with no horizontal overflow.

## Every tranche
- Run every check in `AGENTS.md` before each commit.
- Register each new route in the 4 places AGENTS.md names, with explicit `toContainEqual` lines.
- Append the registry note to the item's `blocker` string, then run the registry tests.
- Open one branch and one draft PR per tranche. The PR description lists files, commands and results, and known limitations.
