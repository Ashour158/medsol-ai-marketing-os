# Milestone M1 Briefing — Sanctuary Foundation, Shell & Journey IA

- **Sub-Orchestrator:** `sub_orch_m1`
- **Project Root:** `/home/antigravity/Ashour158/medsol-ai-marketing-os`
- **State Folder:** `/home/antigravity/Ashour158/medsol-ai-marketing-os/.agents/teamwork/sub_orch_m1`
- **Original Request:** `/home/antigravity/Ashour158/medsol-ai-marketing-os/.agents/teamwork/ORIGINAL_REQUEST.md`
- **Global Plan:** `/home/antigravity/Ashour158/medsol-ai-marketing-os/PROJECT.md`
- **UX Blueprint:** `/home/antigravity/Ashour158/medsol-ai-marketing-os/.agents/teamwork/expert_ux_designer_survey_2/ux_architecture_blueprint.md`
- **52-Tab Inventory:** `/home/antigravity/Ashour158/medsol-ai-marketing-os/.agents/teamwork/explorer_survey_1/tab_inventory.md`
- **Constraints & Tests:** `/home/antigravity/Ashour158/medsol-ai-marketing-os/.agents/teamwork/spec_miner_survey_3/constraints_and_tests.md`

## Objective
Deliver the complete, verified Sanctuary Shared Foundation so Milestones M2–M5 can run in parallel with zero file overlap and 100% visual, RTL, Dark Mode, K5 Playwright, and TypeScript (`exactOptionalPropertyTypes`) consistency.

## Critical Invariants & Constraints
1. **Live K5-3 Bug Fix:** Restore `"You don't have access"` inside the `FORBIDDEN` `<section className="alpha-card" role="alert">` in `workspace-shell.tsx`.
2. **K5-1 Sidebar Contract:** Keep `<details class="sanc-journey" open>` OPEN by default so `Dashboards`, `Settings`, `Audit trail`, `Users & roles`, `Approval rules`, `Integrations` are immediately visible in `<nav aria-label="Workspaces">`. Provide a manual `"Collapse all / Expand all"` toggle pill in the sidebar header + auto-expand matching journeys when filtering.
3. **K5-6 Heading Contract:** `PageHero` MUST render `<h2>{title}</h2>` inside `.alpha-content`.
4. **Zero regressions on existing tests & `/` Command Center:** Preserve all 178+ contract tests, 247+ web tests, 51 Chromium `test:browser` tests, `WORKSPACE_TABS` 52-tab canonical IDs/paths/`TabGroup`/`groupTabs()`, `pilot-messages.test.ts` 8 guides, and `dashboards.test.ts`.
5. **No new runtime packages, no external CDN fonts/assets (strict CSP `default-src 'self'`), no API/BFF route changes.**
6. **Concurrency Hygiene:** Wrap `pnpm --filter './packages/**' build` and `pnpm --filter @medsol/web build` in `flock /tmp/medsol-web-build.lock ...`. Rebuild `packages/**` after editing `packages/contracts/src/pilot-messages.ts`.
