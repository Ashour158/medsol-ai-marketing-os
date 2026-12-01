# Codex — Round 6: pilot polish from the deployment-readiness review

Read `AGENTS.md`, `docs/release/RELEASE_PLAN.md` and `docs/release/ACCEPTANCE_GUIDE.md` first.

**Base:** branch `claude/stoic-hawking-uj6x8o` (PR #228); use `main` once it is merged.

**Process:**
- One branch and draft PR per tranche: `codex/r6b-*`, `codex/r6c-*` and so on.
- No new runtime dependencies and no real external effects.
- Register every new route in four places: the permission map, the BFF allowlist and both route-inventory tests.
- Update registry blockers.

## Already done by Claude in R6a; do not redo it

**Approvals and brand scope**
- Line-manager steps go to the nearest manager who can actually approve (`approvingManagerOf`, `managerFor(…, permission)`).
- Brand-scoped users can use the copy routes (`authorizeBranded`).
- Brand-scoped users see only `BRAND_SCOPED_TAB_IDS` (campaigns, content, approvals, inbox) and are sent to the first one.

**Screens**
- Approval cover lives on the Approvals tab for every approver.
- "Your sessions" lives on the Inbox tab.

**Security**
- Step-up also covers `admin/settings/update` and `approvals/delegations`.
- An administrator cannot name themselves as someone else's cover.
- The S3 purge separates object-locked versions from real failures.

**Pilot package**
- The pilot compose blanks unused secrets per container.
- It adds a document-storage volume and `MARKETING_DOC_STORAGE_KEY`.

**Release records**
- E25 is pilot-critical.
- The CHROMIUM decision is recorded as deferred.
- New acceptance scripts A–C and the round 5 journeys.

Before pushing, run:
- the API build;
- the Postgres suite on a fresh database;
- K5 and the pilot journey (`MARKETING_K5_PILOT=1`), after regenerating the one-day TLS certificate in `/tmp/medsol-r3y-jwks` as `ci.yml` does.

## R6b: approvers can decide with context (E25)
`ApprovalsInbox.tsx` and the inbox API:
1. **Item detail.** Show the requester's name, what is being approved (campaign name, brand, amount and currency), the level and step names, and votes so far.
2. **Links.** Add an "Open" link to the owning workspace for every object type. Creative revisions currently map to no tab.
3. **Bulk confirmation.** A bulk decision first shows the list it will act on.
4. **Arabic.** Use the locale in `relativeTime`.

## R6c: planning permissions and empty states (E38, WF51)
1. **Objectives.** Show "New quarterly objective" only to users the API allows (`marketing-catalog.service.ts:60`, MANAGE_OBJECTIVE). Others see who can create one.
2. **Empty states.** Stop the circular Goals ↔ Campaigns empty states (`GoalsAndKpis.tsx`, `CampaignsBoard.tsx`): link to the one place where the first objective is created.
3. **First campaign for brand-scoped users.** Objective choices currently list only objectives already linked to the user's brands (`campaign.service.ts`). Let them choose any active objective of the company: objectives are not brand-owned. Add a brand-scope test.

## R6d: agency workspace (WF01)
After accepting a grant, an agency user needs somewhere to work.
1. In Company setup → Clients you work for, add "Open client campaigns". It lists the client's campaigns for that brand through the existing `tenancy/clients/:client/brands/:brand/campaigns` route, read-only.
2. Show the brand name, not the raw id. Return it from the API via the grant, read under the client tenant inside the same transaction.
3. Show the client name, never the raw organization id.
4. Add a test that the agency sees nothing before acceptance or after revocation.

## R6e: brand restriction is visible and editable (WF22)
1. In Users & roles, show each user's brands.
2. Let administrators change them (`POST admin/users/:id/brands`, MANAGE_TENANT). The change is audited and revokes the user's sessions.
3. A brand-scoped user's tab layout must not fail silently: either make `workspace/layout` brand-aware (read-only for them) or skip it on the client.

## R6f: Arabic and plain language (WF87, E49)
1. **Arabic.** Add the message catalog to `QuarterlyPlanning`, `RulesAdmin`, `RolesAdmin`, `ContentStudio`, `CopyVariants`, `SocialPublishing`, `EventsHome`, `AdvertisingMonitor` and `GoalsAndKpis`.
2. **Plain language.**
   - Rules: show permission names from `PERMISSION_CATALOG`, not `campaign:approve`. Pick role keys from a list. Remove the stale note "other object types are definitions only".
   - Users: show role names, not the role key, and error messages, not `String(e)`.
   - Agent service levels: show agent names from the roster and the company currency, not hard-coded USD.

## R6g: publishing integrity (E06, E15)
1. **Copy in publications.** Bind approved copy into the publication scope. A publication carries the approved copy variant id, and preflight refuses copy that is not APPROVED for that campaign. The READY gate (approved copy) and what is "published" then refer to the same copy.
2. **Close-out snapshot.** A close-out submitted before a phase change must stay decidable. Its snapshot should pin the campaign's results and spend, not its status and version (`x1-commercial-operations.ts:259`). Add a test.

## R6h: pilot operations documents (no code)
1. **Pilot incident and support runbook** (`docs/launch/PILOT_INCIDENT_RUNBOOK.md`):
   - severity levels and response times;
   - contacts as placeholders;
   - first steps per alert: readiness failing, worker heartbeat stale, rate limiting, suspected tenant leak (stop, preserve evidence, notify);
   - the customer communication template.
2. **Proxy and images:** a CSP for the Caddyfile, compatible with the Next app (test it in K5), and `postgres`/`caddy` images pinned by digest in `infra/pilot/compose.yml`.
3. **Backups:** document an off-host encrypted copy and a cron schedule for `infra/pilot/backup.sh`.

## R6i: findings from the Codex release-readiness review (1 Dec 2026)

**Already fixed by Claude in R6b:**
- Marketing managers pass the campaign and objective gates (MANAGE_CAMPAIGN and MANAGE_OBJECTIVE), never DECIDE_APPROVAL.
- Brand-scoped users can choose any active objective for their first campaign.
- Campaign codes are collision-safe (`campaignCode`), and the form keeps its input after a failed save.
- Event times are converted in the event's zone (`zonedLocalToUtc`, `formatInZone`).
- The executive return uses only matched campaigns, and amounts are never added across currencies.
- Simulated CSV exports carry a "Data source" column.

Still for Codex:

1. **Content creators (MARKETING_SPECIALIST) per route.**
   - **Problem:** the `content-creator` template grants `creative:edit`, `collateral:edit` and `media:edit`, but those fine permissions map to MANAGE_CAMPAIGN, which specialists do not hold. Do not simply widen MANAGE_CAMPAIGN: about 120 routes share it, including publication scheduling.
   - **Fix:** give each creator route its own fine permission and check exactly that permission. These routes are Motion project create, track, compile and submit; collateral create and submit; media edit proposals; copy variants; drafts; and creative asset drafts. For example, add a `routeFinePermission(method, path)` map that the guard checks with `holdsFine`. Then stop the projection ceiling from dropping those fine permissions for specialists.
   - **Tests:** allowed and denied actions for every standard template, through the authenticated API.
2. **Approval recovery for email and publication.**
   - **Problem:** `synthetic-email-studio.tsx` loses the idempotency key after navigation. `SocialPublishing.tsx` re-sends the same key after a rejection.
   - **Fix:** keep a durable "resume pending request" action (load the pending request from the API, not from component state) and an explicit "start a new request" action after a rejection, an expiry or a changed scope.
   - **Tests:** two users, navigating away, reloading, rejection, expiry, and exactly one resulting plan or simulation.
3. **Calendar conflicts:** show campaign and asset names, not raw approval or asset ids.
4. **Pacing:** treat a missing simulated cost as "no model", not zero, so new placements do not show negative variance.
5. **Arabic and keyboard:**
   - request age and expiry in the inbox use the locale;
   - the step-up alert moves keyboard focus to the "Sign in again" link.

## Done means
- typecheck, unit tests, API build, Postgres suite on a fresh database with no drift, and K5 all green;
- screenshots of the changed screens;
- a PR description with summary, files, tests and results, and limitations.
