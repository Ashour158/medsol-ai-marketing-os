# Codex — Round 3: usability completion, hardening and SaaS basics

Read `AGENTS.md` first; every rule there applies. One branch and one PR per tranche (R3a…R3h). For each new route, add it to `permissionForMarketingRoute`, the BFF allowlist and both route-inventory tests. Do not add runtime dependencies unless a tranche names one as owner-approved (none are approved yet). If you need an observability, rate-limit or SSO library, stop and propose it in the PR. No external effects.

Context: the round-3 team review (CMO, marketing team, CTO, engineering, PM) found that the governance core is strong, but many screens still expose JSON, minor units and jargon. It also found that SaaS/operations basics are missing. Claude has already shipped the following (branch `claude/stoic-hawking-uj6x8o`):
- `apps/web/src/app/design-system.css`: the `ui-*` component classes.
- `apps/web/src/lib/ui-format.ts`: `formatMoney`, `humanize`, `relativeTime`, `initials`, campaign stages, `approvalKind`.
- Native Campaigns board, Approvals inbox, Strategy form, Calendar and Community tabs.
- The jargon pass and the INTERNAL tab maturity.

Build on these, and do not create parallel helpers.

## R3a — Money inputs everywhere
- Add `apps/web/src/features/shared/MoneyInput.tsx`. It takes major-unit input plus a currency, and emits minor units; the pure logic goes in `lib/ui-format.ts` (`parseMoneyToMinor`), with tests.
- Replace every "minor units" / "millionths" input and raw amount display with MoneyInput or `formatMoney`, in:
  - SupplierInvoiceLinks, FieldMarketing, ProfessionalEngagement, CampaignSettlementEvidence;
  - ProcurementDesk, PlanDepth, PlansAndBudget, PurchaseOrderAmendments;
  - ProductPortfolio, EventsHome;
  - the Performance price scenarios.
- API contracts stay in minor units.

## R3b — No raw JSON for normal users
- ConfigurationCenter and every other `<textarea>` that takes JSON get a structured form. Keep an "Advanced: edit as JSON" toggle, following the pattern in `features/planning/CampaignStrategy.tsx` and `StrategyForm.tsx`.
- Users type labels; IDs (brand, campaign, source) become pickers, not text fields. Example: the Calendar "Calendar brand ID" field.

## R3c — One field kit
- Unify the X1Fields/X2Fields/StudioParts field components onto the `ui-*` classes: `ui-form-grid`, `ui-fieldset`, `ui-btn`, `ui-badge`, `ui-empty`.
- Every list gets an empty state and a loading skeleton.
- Remove the inline colour styles.

## R3d — Code health
- Split `apps/api/src/main.ts` route wiring into Nest modules per domain. Routes and permissions must not change, and the route tests must stay green.
- Dedupe the validator helpers into one `apps/api/src/validation.ts`.
- Cut `any` in the API by at least half.
- Add a formatter config (Prettier is already a dev tool only if it is in the lockfile; otherwise skip and report).

## R3e — Operations hardening (in-house)
- Structured JSON logs with a request id and tenant id, and no secrets.
- `/health/ready` checks the DB and the workers.
- Per-tenant and per-user rate limiting in an in-house token bucket in Postgres or memory, with tests.
- Worker entrypoints runnable as separate processes.
- Docs: HA DB / PITR runbook, CD pipeline outline, dependency/secret scanning in CI using the tools already present.
- OpenTelemetry stays an owner decision; leave a seam.

## R3f — SaaS basics (registry amendment first)
Propose a blueprint amendment (new E/WF IDs) in `MASTER_BLUEPRINT.md` and `blueprint-v2.ts`, then build:
- self-serve tenant onboarding (create org → first admin → company setup wizard);
- an Arabic UI shell (`lang`/`dir` per user preference, RTL-safe CSS logical properties);
- in-app help links per tab (from `workspace-tabs.ts`);
- tenant feature flags in launch-settings;
- product-usage analytics, kept internal and stored in the tenant DB.

SSO/SCIM and billing are design docs only (owner decisions).

## R3g — Media buying depth
- Within the existing campaign/plan services, add a plan → flight → placement breakdown, pacing against the planned budget, and a cost per KPI view.
- All of it is planned and simulated: `externalEffectsAuthorized:false`.

## R3h — Honest claims
- Re-check the WF54, WF75 and E23 registry claims the PM flagged. Downgrade the `state`/`blocker` wording where the code does not deliver.
- Regenerate the acceptance pack: `node scripts/closeout/acceptance-pack.mjs`.

## Done means
- `pnpm -r typecheck` and `pnpm -r test` pass, and the Postgres integration tests pass in CI.
- Each PR description has a summary, files, the tests run and limitations.
- Each PR has screenshots for UI tranches.
