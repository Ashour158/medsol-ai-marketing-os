# E2E Testing Track Briefing (`e2e_orch_1`)

## Mission
Design, build, and independently verify an **opaque-box, requirement-driven 4-tier Playwright E2E test infrastructure & suite** covering the entire 52-tab Sanctuary UX redesign AND a repeatable real-stack K5 Docker PostgreSQL verification runner.

## Authoritative Reference Documents
- **Original User Request:** `/home/antigravity/Ashour158/medsol-ai-marketing-os/.agents/teamwork/ORIGINAL_REQUEST.md`
- **Global Project Plan:** `/home/antigravity/Ashour158/medsol-ai-marketing-os/PROJECT.md`
- **UX Architecture Blueprint:** `/home/antigravity/Ashour158/medsol-ai-marketing-os/.agents/teamwork/expert_ux_designer_survey_2/ux_architecture_blueprint.md`
- **Constraints & Playwright Spec:** `/home/antigravity/Ashour158/medsol-ai-marketing-os/.agents/teamwork/spec_miner_survey_3/constraints_and_tests.md`
- **Repository Rules:** `/home/antigravity/Ashour158/medsol-ai-marketing-os/AGENTS.md`

## Dual-Track Execution Context
This track runs **in parallel** with Implementation Milestones M1–M5.
- Implementation tabs are actively being redesigned concurrently by M1–M5.
- Therefore, our suite MUST be opaque-box and requirement-driven (asserting target UX/Sanctuary/K5/RTL/Dark/Mobile/RBAC/hygiene requirements), completely valid TypeScript, self-tested against a live `next start` + `sanctuary-workspace-upstream.mjs` server, and structured so failures reflect ONLY genuine unimplemented redesign gaps — NEVER mock-upstream 404/500 bugs, port collisions, or test-harness flaws.

## Port Allocation (Strictly Disjoint from Existing Suites)
- Existing `test:browser` / K5 suites use: `:3209` / `:3210` (upstream), `:3100` (Next.js), `:3443` (HTTPS proxy), `:3215/:3216` (OIDC).
- Sanctuary E2E suite uses:
  - Mock upstream (`sanctuary-workspace-upstream.mjs`): `http://127.0.0.1:3219`
  - Next.js server (`next start`): `http://127.0.0.1:3110`
  - Local HTTPS proxy (`local-https-proxy.mjs` with `MARKETING_K5_PILOT_CSP=1`): `https://127.0.0.1:3453`
- K5 Docker runner (`scripts/e2e/run-k5-docker.mjs`) manages an ephemeral PostgreSQL container (disjoint host port or standard `5432` when free, configurable via env) and cleans up container + resources on `EXIT`/`SIGINT`/`SIGTERM`.

## Build Concurrency Rule
Every `pnpm --filter './packages/**' build`, `pnpm --filter @medsol/api build`, or `pnpm --filter @medsol/web build` MUST be wrapped in:
`flock /tmp/medsol-web-build.lock <command>`
