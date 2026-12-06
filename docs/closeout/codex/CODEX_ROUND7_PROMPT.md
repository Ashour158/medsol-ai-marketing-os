# Codex — Round 7: close the test-campaign findings

Read these first:
- `AGENTS.md`: every rule applies.
- `docs/launch/PILOT_RUNBOOK.md` and `docs/launch/LIVE_CONNECTORS.md`.

**Base:** `main`, once PR #238 is merged. Until then, branch `claude/stoic-hawking-uj6x8o`.

**Process:**
- One branch and one draft PR per tranche: `codex/r7a-*`, `codex/r7b-*` and so on.
- No new runtime dependencies and no real external effects.
- Register every new route in four places: the permission map, the BFF allowlist and both route-inventory tests.
- Update the item's registry `blocker`.

## Already done by Claude in R7-Claude (6 Dec 2026); do not redo it
The test campaign used a wiring audit, a blueprint audit, an adversarial security run, a deep bug hunt and a real-stack functional run. It produced these fixes, which are on #238.

**Pilot infrastructure**
- The document volume is writable by the API user.
- `setup.sh` re-runs are safe and keep passwords and keys.
- The detected tenant is confirmed, and the consumer tenant is rejected.
- The web container no longer receives API-only secrets.
- Caddy routes `/webhooks/email/*` to the API.
- The incident monitor is on.
- `backup.sh` also archives documents.

**Web**
- Caption download works through the BFF.
- The `acceptance` tab is mounted.
- New screens:
  - knowledge-conflict resolve and decide;
  - agency grants;
  - close-out archive and lessons;
  - measurement sync, using registered accounts only;
  - render job status.
- All literal `tr()` keys have Arabic, and a test enforces it.
- Dates are local.
- The cookie is always `Secure` except on localhost.

**API** (in progress when this was written; check #238)
- Email bounce suppression persists.
- Mailgun token replay is blocked.
- Live dispatch:
  - waits for `scheduledAt`;
  - is refused for creative scopes until media hosting exists.
- Meta readback asks for the right fields for each target.
- Provider API versions are configurable.
- Truncated or same-day measurement syncs are refused.
- Fixture run widgets are marked simulated.
- An empty media flight counts as 0.
- Measurement accounts are bound to the company (`integrations.measurementAccounts`).
- Step-up needs a real `auth_time`.
- Sessions are refused after a sign-out-everywhere.
- A global exception filter returns 400/409 instead of 500.
- Campaign names have length and control-character limits.
- Receipts are bound to their command type.
- Europe PMC respects the global stop.

Before pushing, run:
- the full unit suite (`rm -rf apps/api/dist` first);
- the Postgres suite on a fresh database with a drift check;
- the API build and `next build`;
- K5 and the pilot journey (`MARKETING_K5_PILOT=1`), after regenerating the one-day TLS certificate in `/tmp/medsol-r3y-jwks` as `ci.yml` does.

## R7a: integration tests must exercise row-level security
The test database role `marketing_test` is a superuser, so service-level integration tests bypass RLS. Only `SET ROLE` tests prove the policies.
1. In the Postgres integration harness, connect the services under test as a NOSUPERUSER, NOBYPASSRLS runtime role. The owner role keeps running migrations and fixtures.
2. Fix every test that relied on bypassing RLS. A failure that reveals a real missing `set_config` is a bug to fix in the service.
3. CI already runs the census. Add a check that fails if the integration suite runs as a superuser.

## R7b: remaining API features without screens (from the wiring audit)
For each, add the UI in the owning workspace, or record in the registry why it is ops-only:
- `compliance/rulebook` and `compliance/check` (`k6.controller.ts:25,32`);
- `tenancy/roles/assign` (`governance-http.controller.ts:125`): make sure Users & roles does not already cover it;
- `admin/settings/claims-review` (`governance-http.controller.ts:65`);
- `campaigns/:id/phase`, read (`planning-http.controller.ts:57`): show it on the campaign detail if it is not already shown;
- `workforce/threads/:id/participants` (`x5-workforce.controller.ts:23`);
- `collateral/:id/preview` (`x3-creative.controller.ts:10`);
- `publications/:id/preflight` (`channels-http.controller.ts:195`): show it on the publication detail;
- `operations/metrics`, `operations/delivery` and `operations/workers`: decide whether they are ops-only. If they are, remove them from the BFF allowlist and say so.

## R7c: connector follow-ups (all switched off; E06, E15, E17, E30, WF08, WF36)
1. **Published state.** Add `PUBLISHED_VERIFIED` to the publication status check, with a migration and trigger update. Verified readback moves `OUTCOME_UNKNOWN` to that state. The UI shows "Published (verified)".
2. **Media for live posts.** Use short-lived signed URLs, served by the API from the encrypted document store, for the approved creative only. With them:
   - Instagram becomes reachable;
   - creative scopes can be dispatched;
   - the media digest is checked on readback.
3. **Listening cases.** Let `SocialCommunityCase.create` accept provider discussion ids from `listening.meta` with a retention period. Add the setting `community.listeningRetentionDays` (default 30) and a purge sweep that uses the existing notification-sweep cadence.
4. **OAuth refresh.** Add an encrypted refresh-token store that uses the existing provider vault key, and refresh on 401. Credentials stay out of settings and logs.
5. **Live recipient source** (E30). Implement `LiveEmailSource` from consented contacts. Only contacts with purpose-bound, non-synthetic consent are eligible; synthetic contacts can never receive a live send.

## R7d: traceability
About 45 registry ids have no reference in code. Add a one-line `// Blueprint: E##/WF##` header to each owning service and component. Add a contracts test that every registry id appears in at least one source file.

## R7e: accessibility, Arabic and mobile pass
Using Playwright against the K5 stack:
1. Open every tab at 390 px and 1280 px, in English and Arabic, light and dark.
2. Run axe-core. It is already a dev dependency if present; otherwise use Playwright's accessibility snapshot. Do not add runtime dependencies.
3. Fix contrast, labels, focus order, RTL mirroring and overflow.
4. Attach screenshots to the PR.

## Done means (every tranche)
- typecheck, unit tests, API build, Postgres suite on a fresh database with no drift, and K5 all green;
- screenshots of the changed screens;
- a PR description with summary, files, tests run and results, and known limitations.
