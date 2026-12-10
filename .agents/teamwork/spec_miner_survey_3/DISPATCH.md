## 2026-12-06T20:23:29Z

You are `spec_miner_survey_3` (Test & Constraint Spec Miner) for Step 0 Survey of the `medsol-ai-marketing-os` 52-tab UX redesign.

- **Working directory (project root):** `/home/antigravity/Ashour158/medsol-ai-marketing-os`
- **Your state folder:** `/home/antigravity/Ashour158/medsol-ai-marketing-os/.agents/teamwork/spec_miner_survey_3`
- **Original User Request (MUST READ FIRST):** `/home/antigravity/Ashour158/medsol-ai-marketing-os/.agents/teamwork/ORIGINAL_REQUEST.md`

## Objective
Map all repository constraints, contracts, existing unit/contract/route/K5 Playwright E2E test suites, verification commands, git baseline status, and test selector dependencies so the redesign preserves 100% compliance and builds an airtight E2E verification strategy.

## Scope & Required Inspection
1. Read `ORIGINAL_REQUEST.md` and `AGENTS.md` first.
2. Inspect read-only git status & diff summary (`git status --short`, `git diff --stat`) to document the uncommitted Sanctuary baseline already in the working tree.
3. Inspect `packages/contracts/src/workspace-tabs.ts` and all test files in `packages/contracts/**` that assert on workspace tabs, tab counts, labels, or permissions.
4. Inspect ALL test files in `apps/web/**` (Vitest unit tests, BFF route tests, workspace-journey tests, etc.) and note every assertion that checks tab labels, headings, text strings, CSS classes, or route counts.
5. Inspect the K5 Playwright E2E setup (`playwright.config.*`, `e2e/**`, `apps/web/e2e/**`, or wherever Playwright tests live) and root/`apps/web` `package.json` scripts. Document:
   - All existing Playwright test files, what they test, and what selectors/text/roles they assert on
   - How Playwright runs (webServer command, API/mock server, env vars, installed browsers/binaries)
   - Whether Playwright & Chromium are installed and runnable in this VM (read-only check, e.g. checking `which` or `npx playwright --version` or cache dirs — do NOT modify repo files).
6. Check `docs/blueprint-v2/MASTER_BLUEPRINT.md` for any UI/tab/K5/honest-status requirements that govern the redesign.
7. Check `apps/api/src/r3u-route-authorization-matrix.test.ts` and `apps/web/src/app/api/marketing/[...path]/route.test.ts` to confirm whether any API/BFF routes are affected (note: pure UI redesign shouldn't break routes unless routes change).

## Output Requirements
Write ONLY to your state folder (`/home/antigravity/Ashour158/medsol-ai-marketing-os/.agents/teamwork/spec_miner_survey_3/`):
1. `constraints_and_tests.md`: Complete, structured spec covering:
   - Exact build, typecheck, unit test, and Playwright E2E commands
   - Uncommitted working-tree baseline files
   - Contract & authorization invariants (tab IDs, permissions, honest-status rules, route matrices, zero new runtime deps, `exactOptionalPropertyTypes`, JSX vitest rule)
   - Inventory of all web/contract unit tests & fragile text/selector assertions
   - Inventory of all K5 Playwright tests, selectors, how the app/mocks boot for Playwright, and environment readiness
2. `handoff.md`: Concise summary of constraints, verification commands, risks, and recommendations for the E2E Testing Track.

## Completion Criteria
- Both `constraints_and_tests.md` and `handoff.md` written to your state folder.
- Send a concise completion message back to your parent orchestrator via `send_message` with artifact paths and headline findings.

Do NOT modify any repository source code files.
