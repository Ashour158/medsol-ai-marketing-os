# Codex: launch week round 2, close the UI findings (Lane B)

Read first: `AGENTS.md` (every rule applies), `docs/closeout/launch/ROUND2_SPLIT.md`, `docs/closeout/reviews/CONSOLIDATED_FINDINGS.md`, `docs/closeout/reviews/team3-uiux.md`, `docs/closeout/reviews/team4-security.md` (F-09).

## Boundaries
Same as round 1: edit `apps/web/src/app/**`, `apps/web/src/features/**`, `apps/web/src/components/**`, `apps/web/src/lib/*.ts`, CSS and `apps/web/next.config.ts` / `apps/web/src/middleware.ts` for B5 only. Do not edit `apps/api/**`, `prisma/**`, `infra/**`, `packages/contracts/src/**` (except your Arabic lane JSON) or the registry. A screen that needs an API that does not exist goes under "Needs from Lane A" in the PR body.

## Tranches (one branch, one draft PR each; merge `main` first)
**B5: CSP without script `unsafe-inline`.** Generate a nonce per request in Next middleware, send it in the `Content-Security-Policy` header and let Next apply it to its own scripts. Keep every other directive in `next.config.ts` unchanged. Prove it in a real Chromium run (the pre-installed Playwright): the app loads, hydrates and navigates with no CSP violation in the console. If hydration breaks, stop and report; do not put `unsafe-inline` back without saying so.
**B6: accessibility and layout.** The loop screens work at 320 px width and at 200% zoom, with a logical focus order, a visible focus ring, labelled controls and meaningful names for icon buttons. Add a vitest for each pure helper and a short manual checklist in the PR.
**B7: permission-aware empty states.** When the signed-in role cannot act on a screen, show what that role can do and who can act, in plain words, in English and Arabic. Hiding a control is not authorization: the API still decides.
**B8 (starts after the A6 PR merges to main): objective and language.** Inline objective creation inside the campaign stepper using the route A6 adds, with the plain-language errors it returns. A language preference control that reads and writes the user locale the same route exposes.
**B9 (starts after the A7 PR merges): roles in plain words.** The role and permission admin screens show the new role templates and what each one can do, from `packages/contracts/src/access-catalog.ts`. Do not add a parallel list.

## Rules that matter most
Same as round 1. Every new string has Arabic in `apps/web/src/lib/arabic-keys/launch-ui.json`, then `node packages/contracts/scripts/fold-arabic-keys.mjs`, then update `CATALOGUE_SIZE` and `CATALOGUE_FINGERPRINT` from the failing test. On a merge conflict in `pilot-messages.ts` or its test, take main's version, re-fold and update the size and fingerprint. Keep every "simulated" label. No new runtime dependencies. Never edit `pnpm-lock.yaml` by hand.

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
