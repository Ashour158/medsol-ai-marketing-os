# Codex — Round 4: usability completion, operations for multiple replicas, pilot readiness

Read these first:
- `AGENTS.md`: every rule applies.
- `docs/release/RELEASE_PLAN.md`: the release train and the meaning of "final blueprint".

Base your work on branch `claude/stoic-hawking-uj6x8o` (PR #227) once it is merged to `main`. If it is not merged yet, base it on the branch.

Process rules:
- **Branches:** one branch per tranche (`codex/r4b-*`, `codex/r4c-*`, `codex/r4d-*`). Open a draft PR for each one. Round 3 left branches without PRs, which made integration harder.
- **No new runtime dependencies.** No real external effects.
- **Every new route** goes in `permissionForMarketingRoute`, the BFF allowlist and both route tests.
- **Registry:** record each item's `state` and `blocker` in `packages/contracts/src/blueprint-v2.ts`. Update `CLOSEOUT_REMAINING` and its totals test.

Claude has already done R4a in PR #227. Build on it and do not redo it:
- **ISO 4217 currency exponents:** `currencyMinorDigits` and `minorToMajorString` in `packages/contracts/src/currency.ts`. `currencyPrecision` in `apps/web/src/lib/ui-format.ts` uses them. Never scale money with `Intl` or `/100`.
- **Onboarding session lifetime:** `PendingOnboarding.sessionExpiresAt`.
- **Busy handling:**
  - the BFF passes `Retry-After` through;
  - the shell retries busy answers for every startup call (`lib/busy-retry.ts`).
- **Rate limits:** applied right after identity verification, plus a capped onboarding bucket.
- **Logging:** `SafeJsonLogger` keeps redacted messages and stacks (`redactLogText`).
- **Production readiness:** requires `MARKETING_REQUIRED_WORKERS` when no worker runs in the process.
- **CMO panel:** budget and results on the Dashboards executive tab (`portfolioReturn`).
- **Strategy gate:** the `approvals.requireApprovedStrategy` setting makes it blocking.
- **Registry and guard:** E49, WF89, E50 and WF90 are reconciled. `main-entry.test.ts` guards the API entry point.

Before you push any merge, run the API build (`pnpm --filter ./apps/api build`). Also run the K5 real-stack Playwright suite: `playwright.k5-launch.config.ts`, with `MARKETING_DB_INTEGRATION=1` and the R3Y seed. An empty or broken `main.ts` passes typecheck and unit tests but never starts.

## R4b: usability completion (E49, WF89)
The marketing team's third review lists these, in priority order:
1. **Remove hops to the old console.** `apps/web/src/app/app/tab-content.tsx:56-57` (`/#journey`, `/#agent-brain`) and `apps/web/src/features/wiring/BrainWiring.tsx:17` send people there. Mount native screens instead.
2. **Pickers instead of typed IDs:**
   - registration ID in `features/leads/LeadsPipeline.tsx:14`;
   - allocation ID in `features/events/HandoffPanel.tsx:29`;
   - claim reference in `features/repurposing/ContentLifecyclePanel.tsx:51`;
   - rights record in `features/rendering/RightsUsage.tsx:35`.
   
   Use `lib/workspace-options.ts`. Add list endpoints where they are missing.
3. **Guided email journey** to replace the raw JSON in `apps/web/src/app/synthetic-email-studio.tsx:240`. Use the `StructuredJson` form pattern and keep JSON as an advanced fallback.
4. **One accessible in-page dialog** (`features/shared/ConfirmDialog.tsx`) to replace the 10 `window.prompt` and `window.confirm` reject/decide reasons. They are in RegulatedReview, CampaignStrategy, BrandVoice and others.
5. **Rebuild the Social publishing tab** in `features/` on the shared field kit, replacing `app/campaign-publication-studio.tsx`. Keep the simulation label and `externalEffectsAuthorized:false`.
6. **Remove user-facing jargon:**
   - "canonical" agent IDs in `features/knowledge/DocumentVault.tsx:38`, `app/market-intelligence-studio.tsx:176` and `app/knowledge-fabric-studio.tsx:136`;
   - "DAG" in `app/offline-dag-studio.tsx`.
   
   Show names and plain language instead. Keep e2e locators in sync: grep `apps/web/e2e` for every visible string you change.
7. **Remove the "Several currencies" dead end.** Where several currencies appear on the campaigns board and in the CMO panel, list a total per currency. Never convert between currencies.
8. **Add the missing CSS** for `ui-select` and `ui-table-wrap`.

Exit criteria:
- no raw JSON or typed IDs outside an "Advanced" toggle;
- Playwright screenshots of each changed tab;
- K5 green.

## R4c: operations for multiple replicas (E50, WF90; no new infrastructure)
1. **Shared rate limits.** Add a Postgres-backed token bucket: a table with FORCE RLS, or a non-tenant ops table with an explicit RLS exemption that is documented and covered by the census. Use one atomic `UPDATE … RETURNING` per request, keyed by tenant and by user. Keep the in-process limiter as a fallback, used only when the database is unavailable.
2. **Per-address limits at the web edge.** Add a per-IP limit in the Next BFF, which sees the client address. The API sees only the BFF. Use the same token-bucket logic, in memory per web replica, and document that this is per replica.
3. **Metrics across replicas.** Persist per-minute request counters to Postgres, or expose per-replica metrics with a replica id so an external scraper can sum them. Document the choice.
4. **Worker supervision.** Make `main.ts workers` exit non-zero after a fatal worker error so the orchestrator restarts it. Add a heartbeat-age alert to readiness.
5. **Restore drill.** Script the backup, restore into a fresh database and verify (row counts, FORCE RLS on every tenant table, smoke reads) in CI's disposable Postgres. Record the evidence under `docs/closeout/evidence/R4c.md`.
6. **Dependency audit.** Make CI fail on high or critical `pnpm audit` findings, with an allowlist file for accepted advisories. Code scanning (CodeQL/SARIF) is an owner decision: leave a documented seam only.

Exit criteria: E50 and WF90 blockers list evidence, and the restore drill runs in CI.

## R4d: pilot readiness (E47, E48, WF86–WF88; registry amendment first if needed)
1. **Full Arabic** for the pilot tabs: Home, Company setup, Campaigns, Strategy, Approvals, Calendar, Dashboards and Inbox. Use a message catalog in `packages/contracts` with RTL-safe CSS logical properties. Fall back to English when a string is missing.
2. **In-app help centre:** short task guides per pilot tab, linked from the existing `helpHref`.
3. **Product-analytics funnels** within the WF88 limits: internal only, tenant-scoped and opt-in. Cover onboarding → first campaign → first approval → first scheduled post.
4. **Plans, seats and quota entitlements** on top of `y2-seat-entitlement.ts`, with manual invoicing records. Do not integrate a payment provider; that is an owner decision. Register an ID first.

Exit criteria:
- a pilot tenant is onboarded end to end in the K5 staging stack;
- K5 has a new journey covering onboarding to the first scheduled post.

## Done means (every tranche)
- `pnpm -r typecheck`, `pnpm -r test` and the API build pass.
- The Postgres suite passes on a fresh database, with no migration drift and FORCE RLS on every tenant table.
- K5 is green.
- Each PR description has a summary, files, the tests run and their results, and known limitations.
