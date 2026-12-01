# Codex — Round 5: daily-use completion for release

Read these first:
- `AGENTS.md`: every rule applies.
- `docs/release/RELEASE_PLAN.md` and `docs/release/ACCEPTANCE_GUIDE.md`.

**Base:** branch `claude/stoic-hawking-uj6x8o` (PR #228) once it is merged to `main`; until then, the branch itself.

**Process:**
- One branch and one draft PR per tranche: `codex/r5d-*`, `codex/r5e-*` and so on.
- No new runtime dependencies and no real external effects.
- Register every new route in four places: the permission map, the BFF allowlist and both route-inventory tests.
- Update the item's registry `blocker` in `packages/contracts/src/blueprint-v2.ts`.

## Already done by Claude (R5a–R5c); build on it, do not redo it

**Organization and approvals**
- Organization structure: `OrgUnit`, `User.orgUnitId` and `User.managerUserId`.
- Approval engine (`apps/api/src/c1-approval-steps.ts`):
  - ordered approval levels;
  - line-manager steps;
  - approval cover (`ApprovalDelegation`);
  - when an approver is disabled, their pinned steps are counted against the requester's current line manager (`reroutedManagersFor`).
- Currency-aware budget thresholds.
- Campaign lifecycle:
  - rework after rejection;
  - approval validity via `approvals.expiryHours`;
  - drop or archive;
  - READY requires approved copy;
  - `CAMPAIGN_EXECUTABLE_STATUSES` in `@medsol/domain`.

**Security and access**
- Step-up re-authentication for every `MANAGE_TENANT` POST (`security.stepUpMinutes`).
- Multi-factor requirement (`security.requireMfa`).
- Session list and sign-out.
- Invitation lifecycle.

**Agency, AI spend and offboarding**
- Agency grant renewal, plus the two-sided acceptance (`AgencyGrantAcceptance`).
- Monthly AI spend period, the plan's `agentRunMonthlyLimit`, and the agent SLA view (`GET marketing/agents/sla`).
- Erasure removes agency grants and purges S3 media.

Before you push any merge, run:
- the API build;
- the Postgres suite on a fresh database;
- K5: `playwright.k5-launch.config.ts`, and the pilot journey with `MARKETING_K5_PILOT=1`.

Locally, the K5 TLS certificate in `/tmp/medsol-r3y-jwks` expires after one day. Regenerate it as `.github/workflows/ci.yml` does.

## R5d: approvals inbox for daily use (E25, WF22)

`apps/web/src/features/approvals/ApprovalsInbox.tsx` and `GET marketing/approvals/pending`.

1. **"Waiting for me" view.** List the approvals where the viewer can vote now:
   - the open level;
   - a line-manager step for them, or for someone they cover (`actingFor`);
   - a permission step they hold.
   
   Compute it on the server with the same rules as `countApprovalVote`, through a shared pure helper. Never duplicate the logic in the UI.
2. **Filters and paging.** Filter by object type, brand, risk and age; use cursor paging. Show each item's level, step names and votes so far.
3. **Bulk decisions.** Approve or reject several items with one rationale. Each item still goes through `ApprovalService` separately, maker ≠ checker included; report per-item results.
4. **Expiry.** Show the expiry countdown and the rework hint (move the campaign back to Proposed).

## R5e: brand-restricted users can work (WF01, WF22)

Today `bootstrap-auth.guard.ts` blocks brand-scoped users from every route except `me` and sessions.

1. Add brand enforcement, route by route, for the daily routes: campaigns list and detail, phase and portfolio, calendar, content and copy variants, approvals and notifications. Filter by `brandId` from `resolveEffectivePermissions(...).brandScope`.
2. Then add those routes to an explicit brand-aware allowlist in the guard.
3. Add integration tests with two brands proving a Brand-A user cannot read, change or approve Brand-B records.

## R5f: the quarterly planning loop (E38, WF51, WF65)

1. **Objectives.** Give `MarketingObjective` a period (`YYYY-Qn`), an owner and a target. Add a migration with FORCE RLS unchanged.
2. **Plan against actual per quarter.** Show approved plan lines, committed and actual spend, and reviewed results per objective. Use the same currency rules as `campaign-portfolio.ts`: never convert between currencies.
3. **Carry lessons forward.**
   - Lessons from accepted close-outs are offered in the strategy workspace (already shown) and in drafting context.
   - They become agent-readable only after an independent review. Use the existing knowledge review owner and do not widen `agentScope` automatically.
4. **Next-quarter draft.** "Start next quarter" copies unfinished objectives and plan lines as drafts, for approval.

## R5g: approval rules apply to every configured type (E25)

`launch-settings.ts` allows rules for PUBLICATION, BUDGET, EMAIL_SEND, PRICE_OFFER and CUSTOM_MOMENT, but only CAMPAIGN and CREATIVE call `snapshotApprovalSteps`.

1. Wire `snapshotApprovalSteps(tx,org,context,requesterId)` where those approvals are created. Find them with `createGovernedApproval` callers.
2. Pass an authoritative amount and currency, never values the requester typed into metadata.
3. Add tests for each type.

## R5h: Arabic and step-up UX (WF87, WF22)

1. Add Arabic strings for the R5 screens:
   - Organization structure, Approval cover, Your sessions and Agent service levels;
   - the invitation actions and Clients you work for;
   - the remaining pilot-tab gaps.
   
   Use the existing message catalog and RTL-safe CSS.
2. **Step-up.** When the BFF receives a 403 whose message starts with "Re-authentication required", the shell shows "Sign in again to continue". It returns to the same tab after sign-in.

## Done means (every tranche)
- typecheck, unit tests, API build, Postgres suite on a fresh database with no drift, and K5 all green;
- screenshots of the changed screens;
- a PR description with summary, files, tests run and results, and known limitations.
