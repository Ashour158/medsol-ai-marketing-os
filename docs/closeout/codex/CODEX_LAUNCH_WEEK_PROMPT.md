# Codex — Launch week: make the daily marketing loop usable (Lane B)

Read first: `AGENTS.md` (every rule applies), `docs/closeout/launch/ONE_WEEK_LAUNCH_PLAN.md` (the three lanes and the day plan), `docs/closeout/reviews/CONSOLIDATED_FINDINGS.md`, `docs/closeout/reviews/team3-uiux.md`.

## Goal
In seven days a marketing department must be able to use the product every day without help. The one loop that matters: **today's brief → plan or campaign → draft content → review and approval → schedule (simulated) → report**. You own the screens on that loop. Anything not on the loop waits.

## Boundaries
You may edit `apps/web/src/app/**`, `apps/web/src/features/**`, `apps/web/src/components/**`, `apps/web/src/lib/*.ts` and CSS. Do **not** edit `apps/api/**`, `prisma/**`, `infra/**`, `packages/contracts/src/**` (except your Arabic lane JSON) or the registry. If a screen needs an API that does not exist, write it down in your PR under "Needs from Lane A" and build against the existing route; do not invent one. Another lane (Instinct, Lane C) writes browser journeys in `apps/web/e2e/**`: keep visible labels and roles stable, and tell them in the PR when you rename one.

## Tranches (one branch, one draft PR each; merge `main` first; order matters)
**B1: the connected loop and the manager desk.** One persistent loop indicator (brief, plan, content, review, schedule, report) on every loop screen showing where this item is and the single next action. The manager desk answers "what do I do first today": items waiting for me, deadlines, anything stuck, with a real next action on each card. Remove widgets the role cannot act on.
**B2: creator and reviewer desks and the states.** Creator: my drafts, what was returned and why, create-from-brief. Reviewer: queue by deadline with SLA chips, approve/return with a rationale, maker ≠ checker explained in plain words when blocked. Every loop screen gets a loading, an empty (says what to do next) and an error state (says what happened and what to try, never a raw policy code or JSON).
**B3: Arabic, RTL, dark mode and phone.** Every string on the loop in Arabic (lane file `apps/web/src/lib/arabic-keys/launch-ui.json`, then `node packages/contracts/scripts/fold-arabic-keys.mjs`, then update `CATALOGUE_SIZE` and `CATALOGUE_FINGERPRINT` from the failing test). Logical CSS properties, no hand-flipped layouts. Dark mode contrast test for both themes. Usable at 375 px.
**B4: first run and help.** A first-run checklist that matches the real setup steps, and a help link on each loop screen opening the matching page from `docs/help/**` (Lane C writes the content; link by slug).

## Rules that matter most
UI never replaces server authorization; hiding a control is not a permission. Keep every "simulated" / offline label. Every new string has Arabic. Testable logic lives in `apps/web/src/lib/*.ts` with vitest tests (vitest cannot parse JSX); components stay thin. Do not glue a translated fragment to the next element (`jsx-text-adjacency.test.ts` enforces it). Use the shared money helper correctly: it takes **minor** units. No new runtime dependencies. Never edit `pnpm-lock.yaml` by hand.

## Checks before every push
```
pnpm install --frozen-lockfile
pnpm exec prisma generate --schema prisma/schema.prisma
pnpm --filter './packages/**' build
pnpm -r typecheck
pnpm --filter @medsol/web test
node packages/contracts/scripts/fold-arabic-keys.mjs --check
```
PR body: summary, files, commands run and results, "Needs from Lane A", known limitations.

## Stop and report instead of building
A capability not in the registry; any change that weakens approval, tenant isolation or an offline label; any need to edit a file outside your lane.
