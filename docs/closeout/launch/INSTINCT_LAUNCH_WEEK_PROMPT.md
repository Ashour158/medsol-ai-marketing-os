# Instinct — Launch week: connected workflows, journeys, seed and help (Lane C)

Read first: `AGENTS.md` (every rule applies), `docs/closeout/launch/ONE_WEEK_LAUNCH_PLAN.md`, `docs/release/RELEASE_PLAN.md`, `docs/closeout/reviews/FULL_REVIEW_AND_GAP_ANALYSIS_2026-12-12.md`.

## Goal
Make the existing parts behave as one product. The loop: **today's brief → plan or campaign → draft content → review and approval → schedule (simulated) → report**. Today each stage works; the hand-offs between them are where a user gets lost. You own the hand-offs, the seeded demo tenant, the browser journeys and the help content.

## Boundaries
You may edit: a **new** `apps/api/src/launch-spine/**` (glue that calls existing services; it must not duplicate an approval engine, workflow engine, role system, audit log or notification queue), `apps/web/e2e/**`, `scripts/seed/**`, `docs/help/**`, `docs/closeout/launch/**`. Do **not** edit the internals of existing services, security or auth code, `prisma/**` unless a migration is unavoidable (then it follows the AGENTS.md RLS pattern and Lane A reviews it first), `apps/web/src/app/**` (Lane B), or the registry.

## Tranches (one branch, one draft PR each; merge `main` first)
**C1: seed one realistic pilot tenant** (`scripts/seed/pilot-tenant.mjs`, idempotent, refuses a non-disposable database like `apps/api/e2e/fixtures/r3y-seed.mjs`). A company in a regulated healthcare-adjacent market, one brand with approved rules, four personas (manager, creator, reviewer, admin: reviewer ≠ creator), and campaigns sitting in **every** loop stage, including one returned for changes and one stuck. Synthetic names, no personal data. Seeded sources that metric ingest needs must be independently decided authority records (see `apps/api/e2e/fixtures/r3y-seed.mjs` and `apps/api/src/source-authority.ts`: object type `SourceAuthority`).
**C2: the hand-offs.** For each stage boundary, one server call that moves the item to the next stage using the existing service, writes the audit event in the same transaction, and returns the next action as data the UI can render (label key, route). Maker ≠ checker stays enforced by the existing approval service: your glue never approves anything. Every new route is registered in `permissionForMarketingRoute`, the BFF allowlist and both route-count tests (add your routes to the counts; merge `main` first). Anything that would send, post or spend stays simulated and labelled.
**C3: browser journeys.** Playwright journeys in `apps/web/e2e/**` for each persona over the seeded tenant, English and Arabic: manager sees today's priorities and starts a campaign; creator drafts and submits; reviewer approves a different person's draft and **cannot** approve their own; admin sees the audit trail; report shows the result. Use roles and visible labels, not CSS selectors. Coordinate label changes with Lane B through the PR bodies.
**C4: help and demo.** `docs/help/<slug>.md` for each loop screen (what it is, the one next action, what "simulated" means, who can do what), English plus Arabic (`docs/help/ar/<slug>.md`), and `docs/closeout/launch/DEMO_SCRIPT.md`: a 15-minute walk through the loop for the pilot customer.
**C5 (days 5–6): bug-bash.** Run every persona through the loop on the deployed build, file each finding into a lane in `docs/closeout/launch/BUGBASH.md` with steps, expected, actual and severity. Fix only what is in your lane.

## Rules that matter most
Tenant id from `req.identity.organizationId` only. Every mutation audited in the same transaction. No external effects; simulated stays labelled. No new runtime dependencies. Never edit `pnpm-lock.yaml`. Arabic copy for any UI string goes to your own lane file `apps/web/src/lib/arabic-keys/launch-spine.json` and `node packages/contracts/scripts/fold-arabic-keys.mjs` (then update the catalogue size and fingerprint from the failing test); never hand-edit `pilot-messages.ts`.

## Checks before every push
```
pnpm install --frozen-lockfile
pnpm exec prisma generate --schema prisma/schema.prisma
pnpm --filter './packages/**' build
pnpm -r typecheck
pnpm -r test
```
Postgres integration cases need `MARKETING_DB_INTEGRATION=1` with the restricted runtime role (see AGENTS.md). PR body: summary, files, commands and results, known limitations.

## Stop and report instead of building
A capability not in the registry; a need to change an existing service's behaviour; any approval, tenant-isolation or audit gap you find (report to Lane A with file and line).
