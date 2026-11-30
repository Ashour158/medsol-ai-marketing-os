# Codex — Round 3: usability completion, hardening and SaaS basics

Read `AGENTS.md` first; every rule there applies. One branch and one PR per tranche (R3a…R3h). For each new route, add it to `permissionForMarketingRoute`, the BFF allowlist and both route-inventory tests. Do not add runtime dependencies unless a tranche names one as owner-approved (none are approved yet). If you need an observability, rate-limit or SSO library, stop and propose it in the PR. No external effects.

Context: the round-3 team review (CMO, marketing team, CTO, engineering, PM) found that the governance core is strong, but many screens still expose JSON, minor units and jargon. It also found that SaaS/operations basics are missing. Claude has already shipped the following (branch `claude/stoic-hawking-uj6x8o`):
- `apps/web/src/app/design-system.css`: the `ui-*` component classes.
- `apps/web/src/lib/ui-format.ts`: `formatMoney`, `humanize`, `relativeTime`, `initials`, campaign stages, `approvalKind`.
- Native Campaigns board, Approvals inbox, Strategy form, Calendar and Community tabs.
- The jargon pass and the INTERNAL tab maturity.

Build on these, and do not create parallel helpers.

## Order (re-review, 30 Nov 2026)
Do the tranches in this order:
1. R3h (honest claims).
2. R3f's amendment first, also registering IDs for the UI/design system (commit 55ebf3b2: design system, Campaigns board, Approvals inbox, Strategy form, Calendar/Community tabs) and for R3e operations hardening.
3. R3a–R3c.
4. R3i.
5. R3f build.
6. R3g.
7. R3e.

## R3i — Campaign portfolio depth (E06/WF65; CMO and engineering re-review)
- A batch `GET marketing/campaigns/phases`, or the phase embedded in the campaigns list. The board currently makes one phase request per tile (`CampaignPhase.tsx`); remove that. Register the route in all four places.
- Budget versus committed versus actual spend per campaign on the board, from the existing plan lines and finance records.
- Campaign return on spend from reviewed KPI observations and lead outcomes. Show NO_DATA as such, never as zero.
- Lessons from the accepted close-out shown as a suggestion when drafting the next strategy plan.
- A CMO summary page that replaces raw key/value widgets in `DashboardsHome.tsx`.
- Index `AuditEvent(organizationId, action, occurredAt)`, or drive the `campaign.status_changed` notifications from the outbox. The sweep currently scans the audit window per tenant.
- Lock the gate-source rows, or retry the transition under SERIALIZABLE isolation, so a deletion between the gate check and the commit cannot slip through.

## R3a — Money inputs everywhere
- Add `apps/web/src/features/shared/MoneyInput.tsx`. It takes major-unit input plus a currency, and emits minor units; the pure logic goes in `lib/ui-format.ts` (`parseMoneyToMinor`), with tests.
- Replace every "minor units" / "millionths" input and raw amount display with MoneyInput or `formatMoney`, in:
  - SupplierInvoiceLinks, FieldMarketing, ProfessionalEngagement, CampaignSettlementEvidence;
  - ProcurementDesk, PlanDepth, PlansAndBudget, PurchaseOrderAmendments;
  - ProductPortfolio, EventsHome;
  - the Performance price scenarios;
- `ads/AdvertisingMonitor.tsx`.
- API contracts stay in minor units.

## R3b — No raw JSON for normal users
- ConfigurationCenter and every other `<textarea>` that takes JSON get a structured form. Keep an "Advanced: edit as JSON" toggle, following the pattern in `features/planning/CampaignStrategy.tsx` and `StrategyForm.tsx`.
- Users type labels; IDs (brand, campaign, source) become pickers, not text fields. Examples: the Calendar "Calendar brand ID" field, the Dashboards brand filter, UsersAdmin brand IDs and the AdvertisingMonitor references.
- Replace these JSON inputs with forms:
  - ImportWizard column mapping → a mapping grid;
  - BusinessCalendar windows → a weekday/time editor;
  - SubscriptionSeats feature flags → toggles;
  - BrandVoice and RegulatedReview rules → structured forms.
- Show readable results instead of `JSON.stringify` output in ConnectionsCenter.

## R3c — One field kit
- Unify the X1Fields/X2Fields/StudioParts field components onto the `ui-*` classes: `ui-form-grid`, `ui-fieldset`, `ui-btn`, `ui-badge`, `ui-empty`.
- Every list gets an empty state and a loading skeleton.
- Remove the inline colour styles.

## R3d — Code health
- Split `apps/api/src/main.ts` route wiring into Nest modules per domain. Routes and permissions must not change, and the route tests must stay green.
- Dedupe the validator helpers into one `apps/api/src/validation.ts`.
- Cut `any` in the API by at least half. There are 414 today; start with the new `as any` in `campaign.service.ts` transition.
- Add a formatter config (Prettier is already a dev tool only if it is in the lockfile; otherwise skip and report).

## R3e — Operations hardening (in-house)
- Structured JSON logs with a request id and tenant id, and no secrets.
- `/health/ready` checks the DB and the workers.
- Per-tenant and per-user rate limiting in an in-house token bucket in Postgres or memory, with tests.
- Worker entrypoints runnable as separate processes.
- Docs: HA DB / PITR runbook, CD pipeline outline, dependency/secret scanning in CI using the tools already present.
- Add in-house request metrics: counts and latency per route and tenant, behind `/health/metrics`.
- OpenTelemetry tracing stays an owner decision; leave a seam.

## R3f — SaaS basics (registry amendment first)
Propose a blueprint amendment (new E/WF IDs) in `MASTER_BLUEPRINT.md` and `blueprint-v2.ts`, then build:
- self-serve tenant onboarding (create org → first admin → company setup wizard);
- an Arabic UI shell (`lang`/`dir` per user preference, RTL-safe CSS logical properties);
- in-app help links per tab (from `workspace-tabs.ts`);
- tenant feature flags in launch-settings;
- product-usage analytics, kept internal and stored in the tenant DB.

SSO/SCIM and billing are design docs only (owner decisions).

## R3g — Media buying depth
- Trace this work to AG-ADS and WF59.
- Within the existing campaign/plan services, add a plan → flight → placement breakdown, pacing against the planned budget, and a cost per KPI view.
- All of it is planned and simulated: `externalEffectsAuthorized:false`.

## R3h — Honest claims (do first)
- Re-check the WF54, WF75 and E23 registry claims the PM flagged:
  - **E23:** no runtime fallback to the predecessor exists in `agent-rollout.ts`, so downgrade the claim or add the fallback with a test.
  - **WF75:** the blocker still lists "recipient ACL" as remaining, although recipient checks exist. Reconcile the wording.
  - **WF54:** the series is finite and opt-in (2–7 runs). Say so in the claim. Downgrade the `state`/`blocker` wording where the code does not deliver.
- Regenerate the acceptance pack: `node scripts/closeout/acceptance-pack.mjs`.

## Done means
- `pnpm -r typecheck` and `pnpm -r test` pass, and the Postgres integration tests pass in CI.
- Each PR description has a summary, files, the tests run and limitations.
- Each PR has screenshots for UI tranches.
