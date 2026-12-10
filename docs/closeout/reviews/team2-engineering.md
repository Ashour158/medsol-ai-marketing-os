# Team 2 Engineering Review: Medsol AI Marketing OS (branch main, c952e8c6)

Reviewers (cast): CTO, Principal Backend, Staff Frontend, Database/Postgres, SRE/Platform, QA Automation, Performance, Integrations/Contracts, i18n/Accessibility, Data Integrity/Concurrency.
Scope: AGENTS.md rules and blueprint; full checks from AGENTS.md; PostgreSQL integration run; targeted code review; probe tests.
No product source was modified. Probe tests live only in this worktree (listed as evidence). No personal data or secrets are included.

## 1. What was run

| Check | Result |
|---|---|
| `pnpm install --frozen-lockfile`, `prisma generate`, `pnpm --filter './packages/**' build` | pass |
| `prisma migrate deploy` on a fresh DB (`eng_team2`, ~150 migrations) then `prisma migrate diff --exit-code` | applied; **no drift** |
| `pnpm -r typecheck` | pass (all 6 packages) |
| `pnpm -r test` with `MARKETING_DB_INTEGRATION=1`, owner login plus restricted `marketing_integration_runtime` role (NOSUPERUSER NOBYPASSRLS, same grants as CI) | domain 9, policy 46, contracts 199, web 339 pass. API 1792 pass, 37 skipped, **1 file failed: R3-X (known, local-only)** |
| `node --test scripts/quality/*.test.mjs` and nodecheck files (18 files) | all pass |
| Live-DB RLS census (own SQL) | 174 FORCE RLS tables; 0 org-scoped tables without FORCE RLS; 0 FORCE tables without policy; AuditEvent has insert and select policies only (append-only for the runtime role); no write policy lacks WITH CHECK/deny |
| Route inventory probe (all 698 `@Get/@Post` decorators through `permissionForMarketingRoute`) | no unregistered route: only the intended public/session/webhook routes return `null`; the 4 "throws" are probe placeholder artifacts (`/health`, `/readyz` are guard-exempt; `incidents/:kind` needs a real kind) |
| i18n probe: every literal `tr("...")` in apps/web against the Arabic dictionary | 1970 uses, 2170 keys, **0 missing** |
| Observance calendar probe (2241 rule/year evaluations, 2024-2032) | 0 empty or duplicated results; Islamic dates verified for 2025-2027 |

Overall: the code base is unusually disciplined (RLS everywhere, per-type maker-checker, exact-scope approvals, exhaustive route tests). The confirmed defects below are therefore mostly in the seams: erasure vs dedupe, crash recovery, idempotency under concurrency, background scheduling, and operational scripts.

## 2. Findings

Severity: High / Medium / Low. Status: CONFIRMED (reproduced by a probe test or by a deterministic script/logic check) or SUSPECTED (code reading only).

### F1 (Medium, CONFIRMED) Lead erasure leaves a brute-forceable phone hash and silently drops a re-consenting lead
- File: `apps/api/src/lead-capture.ts:38` (`leadDedupeKey`), `apps/api/src/lead-capture.service.ts:34-35` (dedupe check) and `:70` (erase).
- `erase()` nulls name, phone, email and consent text but keeps `dedupeKey = sha256('lead:'+org+':'+phone)`. The key is unsalted and the phone space is tiny, so the "erased" phone number is recoverable by hashing candidates. The probe recomputed the hash for the known phone and it matched.
- The dedupe lookup does not exclude `erasedAt IS NOT NULL` rows, so the same person who submits the form again after erasure gets `{accepted:true}` and **nothing is stored**: a lost lead, plus the person's fresh consent is never recorded.
- Repro: `apps/api/src/probe/lead-erasure.probe.integration.test.ts` (prints `dedupeKey recoverable by guessing phone: true` and `live leads after resubmit post-erasure: 0`; the final expect fails).
- Fix: on erase set `dedupeKey` to a random per-row value (or null it; make the column nullable or unique-per-row), and ignore erased rows in the dedupe lookup. If a dedupe key must be kept, use an HMAC with a per-tenant secret.

### F2 (Medium, CONFIRMED) Outbox event whose final claim crashes is stranded forever
- File: `apps/api/src/outbox-publisher.service.ts:73-76` (`attempts:{lt:MAX_DELIVERY_ATTEMPTS}` in `eligible`) with `:52` (dead-letter only decided in the `catch`).
- `claimOne` increments `attempts` at claim time. If the worker dies after the 8th claim (OOM, deploy, SIGKILL), the lease expires with `attempts=8`, `publishedAt=null`, `deadLetteredAt=null`. It is no longer eligible, never dead-lettered, never replayable (replay and the OUTBOX_DEAD_LETTER incident key off `deadLetteredAt`), and still counted as "pending" in `delivery-operations.service.ts:10`.
- Repro: `apps/api/src/probe/outbox-stuck.probe.integration.test.ts` (row stays `attempts=8, publishedAt=null, deadLetteredAt=null, delivered=0` after 3 batches).
- Impact: silent loss of a cross-domain notification or handoff, with a permanently growing "pending" backlog that no runbook can clear.
- Fix: in `claimOne`, dead-letter (set `deadLetteredAt`, `lastError='lease expired at max attempts'`) any row with `attempts>=MAX` and an expired lease before selecting eligible rows; or drop the `attempts<MAX` predicate and decide in the claim transaction.

### F3 (Medium, CONFIRMED) Approval decide is not idempotent under concurrent double-submit
- File: `apps/api/src/approval.service.ts:127-138` (receipt lookup happens only in the first, separate transaction) and `:146` (`Approval is already decided`).
- Two simultaneous requests with the same `commandId` (double-click, client retry on timeout): one wins, the other waits on `FOR UPDATE`, then fails with 400 "already decided" instead of replaying the stored receipt. Sequential replay works (existing test), concurrent replay does not.
- Repro: `apps/api/src/probe/approve-double-submit.probe.integration.test.ts` prints `[{"ok":{...APPROVED}},{"err":"Approval is already decided"}]`.
- Impact: the user sees an error although the decision was recorded. Clients may then retry with a new commandId, which again returns "already decided".
- Fix: after taking the row lock, re-read `commandReceipt` for `(organizationId, commandId)` and return its response; also compare the replayed `decision` with `cmd.decision` (the code comment says it "replays only the same decision" but only `approvalId` and type are compared, `:134`). The same pattern probably exists in other receipt-based commands (SUSPECTED).

### F4 (Medium, CONFIRMED by code) Notification sweeper has no re-entrancy guard and no leader election
- File: `apps/api/src/notification.service.ts:55`.
- `setInterval(()=>void this.sweepAll()...)` starts a new full pass over all tenants every interval (pilot: 300000 ms). Each pass runs about ten heavy per-tenant jobs serially. If a pass outlasts the interval (more tenants, slow DB), passes overlap and pile up. Every other worker uses `workerLoop` (`worker-supervision.ts:6`) with an `active` flag; this one does not. With more than one API replica every replica sweeps every tenant (idempotent, but N times the load).
- Fix: wrap in `workerLoop`, or an `active` flag; use an advisory lock (`pg_try_advisory_lock`) per sweep or per tenant for multi-replica safety.

### F5 (Medium, CONFIRMED by logic) Restore verification passes an empty or data-less backup
- File: `infra/pilot/restore-verify.sh:20` (`elif restored -lt live -> status="OK (live has N newer rows)"`), `:25` (FORCE RLS count only echoed).
- Only `_prisma_migrations` must match exactly. For every data table, fewer restored rows than live is reported OK. A schema-only or truncated dump therefore prints "RESTORE VERIFIED". The FORCE RLS table count is printed but never asserted, so a dump that lost RLS flags also verifies.
- Fix: require restored count to be at least a stored lower bound (for example the live count captured at backup time and written next to the `.sha256`), fail when `Organization`/`User` are 0 while live is non-zero, and assert `rls >= expected` (current census is 174; expose it from a file generated at backup time).

### F6 (Low-Medium, CONFIRMED by reading) Failed backups leave partial files that evict good backups
- File: `infra/pilot/backup.sh:9-11, 13` (`pg_dump ... >"$file"` then retention by `ls -1t | tail`).
- If `pg_dump` fails midway, the partial `.dump` stays in `backups/` with no checksum, and retention counts it as one of `PILOT_BACKUP_KEEP` (14). Repeated failures rotate out the last good backups. `restore-verify.sh` picks the newest file by default, so it then fails on the missing `.sha256` (loud, good), but no good backup is chosen automatically.
- Also: the database dump and the documents tarball are taken at different times; roles are not dumped (the restore needs `db-roles` re-run); the doc-storage key and `pilot.env` are not part of the backup (message says so, but no automated reminder).
- Fix: write to `$file.partial`, `mv` only after `pg_dump` exit 0 and `pg_restore --list` succeeds; apply retention only on success; pick the newest file that has a checksum.

### F7 (Low-Medium, CONFIRMED by code) Per-client lead rate limit key is client-spoofable
- File: `apps/web/src/lib/tracking-links.ts:27` (`clientKey` takes the leftmost `x-forwarded-for` entry) used at `apps/web/src/app/api/lead/[code]/route.ts:17`.
- The leftmost entry is client-controlled unless every hop overwrites it. The BFF's own limiter uses the trusted `MARKETING_TRUSTED_CLIENT_IP_HEADER` (`bff-rate-limit.ts`); the lead route does not. An attacker rotating the header bypasses the 3-per-minute per-client bucket. The per-link caps (30 per minute, 60 per 10 minutes) still hold, and they are an easy DoS lever: anyone who knows the code can exhaust the form for real visitors.
- If neither header exists, the key is `''`, so all such clients share one bucket (`'unknown'`).
- Fix: reuse `clientAddress(headers, MARKETING_TRUSTED_CLIENT_IP_HEADER)`; add a CAPTCHA or proof-of-work or per-IP escalation to protect the per-link cap.

### F8 (Low-Medium, CONFIRMED by code) "Start run" in the workflow studio creates a new idempotency key on every click
- File: `apps/web/src/features/studio/WorkflowStudio.tsx:153-161`.
- `requestKey:"studio-"+Date.now()...+Math.random()...` is generated per click and the button is not disabled while the request is in flight (the section has no `busy` state). A double-click starts two runs. Compare the offline DAG studio which keeps a stable `runKey` in state.
- Fix: generate the key once per form intent (state reset on field change or success), disable the button while pending.

### F9 (Low, CONFIRMED) Logout cannot clear the cookie when server revocation fails
- File: `apps/web/src/app/api/auth/logout/route.ts:15-19`.
- On a non-401 failure or timeout the route returns 503 and does not clear the browser cookie, so the user cannot sign out locally during an API incident, and the server session stays valid. Better: always clear the cookie, report revocation failure in the body, and let the session TTL (at most 1 h) or the revoke retry handle the server side.

### F10 (Low, CONFIRMED) Inconsistent date defaults (UTC vs local) in web forms
- Files: `apps/web/src/features/reports/ReportsCenter.tsx:14`, `app/app/home-tab.tsx:12`, `app/observance-calendar-studio.tsx:17`, `features/trends/TrendsCompetitors.tsx:17`, `app/offline-subscription-studio.tsx:27`.
- These use `toISOString().slice(0,10)` for "today", while the repo has `lib/local-date.ts` (`localIsoDate`) built to avoid this. For users at UTC+2/+3 (the Arabic-speaking market) the default "to" date is yesterday from 00:00 to about 03:00 local; west of UTC it is tomorrow in the evening (a trend observation dated "tomorrow" is flagged by the K6 data check as a future observation).
- Also several tables call `toLocaleDateString()` with no locale (`AgencyGrants.tsx:33`, `ContentLifecyclePanel.tsx:81`, `memory-graph-studio.tsx:179`, `ApprovalCover.tsx`), so the browser locale, not the Arabic app setting, decides the format.
- Fix: use `localIsoDate()` everywhere and `formatDate(locale)` from `lib/ui-format.ts`.

### F11 (Medium, CONFIRMED by static scan) Arabic/RTL gaps in about 45 workspace components; no RTL stylesheet rules
- Components never importing `usePilotMessages`: for example `app/operations-console.tsx`, `performance-console.tsx`, `app/app/tab-management.tsx`, `offline-dag-studio.tsx`, `memory-graph-studio.tsx`, `integration-governance-studio.tsx`, `features/quality/*` (QualitySafety, QualityDepth, OperationsWorkspace, Reconciliation*), `features/collateral/*`, `features/planning/CampaignSettlementEvidence.tsx`, `GoalsWorkspace.tsx`, `features/repurposing/*`, `features/studio/WorkflowStudio.tsx`. They render English in Arabic mode (the dictionary is complete for the 1970 `tr()` calls that exist; the gap is un-wrapped text).
- `apps/web/src/app/globals.css` has no `[dir=rtl]` rules; physical properties are used (`.ws-form th,td{text-align:left}`, `marginLeft` in `offline-dag-graph-editor.tsx:117,144`, `tab-management.tsx:36`, `textAlign:"right"` in `offline-revenue-scenario-studio.tsx:93-99`). `document.documentElement.dir` is set (`workspace-shell.tsx:88`), so tables and spacing mirror incorrectly.
- Several hard-coded English `aria-label`s: `"Remove "+n.id` (`offline-dag-graph-editor.tsx:117`), and `<input>`s in `offline-dag-studio.tsx` and `memory-graph-studio.tsx` rely on wrapping labels with English text.
- Fix: CSS logical properties (`margin-inline-start`, `text-align:start`); add an ESLint/test rule that fails when a component under `app/**` or `features/**` renders JSX text without `tr()`.

### F12 (Low, CONFIRMED) Dead, latent-buggy `InboxService`
- File: `apps/api/src/inbox.service.ts:15`. Provided in `modules/marketing-providers.module.ts:118` but never called outside tests. `begin()` returns `duplicate:true` for any existing row, including `FAILED` or `RECEIVED` (crashed). A consumer wired to it would treat a failed event as handled and never retry. Either delete it (rule 1: one owner per concept) or make `begin` return `duplicate:false` and re-claim rows in `FAILED` or stale `RECEIVED`.

### F13 (Low, CONFIRMED) Input validation: invalid `days` silently becomes 7; truncation is silent
- File: `apps/api/src/agent-sla.service.ts:16-17`: `?days=1000` or `?days=abc` returns 7-day data with HTTP 200 instead of 400 (AGENTS.md: input validation throws `BadRequestException`). `take:10_000` on runs (`:24`) truncates SLA statistics with no `truncated` flag.

### F14 (Low, CONFIRMED) Conventions drift against AGENTS.md
- 13 tenant tables lack the composite unique `(organizationId,id)` required by rule 2: `OutboxEvent, AuditEvent, InboxEvent, AuthSession, IncidentResponse, MarketingMetricObservation, BrainRunStep, WorkflowStepExecution, PublicationAttempt, ModelBudget, BrandMasterRevision, ModelUsage, CommandReceipt` (live-DB query). Composite FKs from child tables cannot enforce same-tenant references to these.
- `MarketingWorkerHeartbeat` has neither `organizationId` nor RLS (global ops table; acceptable but undocumented in the census).
- The RLS census floor is still 50 (`scripts/quality/rls-census-baseline.mjs`) while the real count is 174: a regression from 174 down to 50 tables would pass the gate. Ratchet the floor (or pin from a committed list of table names).
- Generic approval path hard-codes roles `ADMIN, SUPER_ADMIN, MARKETING_DIRECTOR, CMO` (`approval.service.ts:150`) instead of the fine permission `DECIDE_APPROVAL`/catalog, so a custom tenant role with `approvals:decide` cannot decide generic approvals (SUSPECTED mismatch; per-type branches do re-check `DECIDE_APPROVAL`).

### F15 (Low, SUSPECTED) Other items from reading
- `workflow-lease.service.ts:12-24`: lease expiry compares app-server `Date.now()` with the stored `leaseExpiresAt`; clock skew between replicas can double-claim. Prefer DB `now()`. `assertActive` then act is a check-then-act; fencing must be conditional inside the same write.
- `outbox-publisher.service.ts:84-110`: `claimOne` walks tenants one transaction at a time; with thousands of idle tenants each claim costs O(tenants) round trips. Also no per-aggregate ordering: an event with a future `nextAttemptAt` is skipped and later events for the same aggregate publish first.
- `api/auth/login/route.ts`: unauthenticated GET performs an outbound OIDC discovery fetch (8 s timeout) per hit; add a short in-memory cache and the BFF rate limit.
- `bootstrap-auth.guard.ts` defaults `MARKETING_AUTH_MODE` to `bootstrap` when unset; production relies on readyz or compose to set `oidc`. A fail-closed default (refuse to start without an explicit mode) is safer.
- `pg_advisory_xact_lock(hashtext(...))` uses a 32-bit hash: cross-tenant lock collisions only cost throughput, but use `hashtextextended` to avoid them.
- `lead-capture.service.ts:42`: an existing `MarketingLeadRecord` found by email is reused, so a second person with a shared email address merges into the first record (name dropped).

## 3. Verified-good areas (no defect found)
- Route registration: all 698 API routes covered by `permissionForMarketingRoute`; unknown paths throw (fail closed incl. case/percent-encoding variants); BFF test drives every controller route; guard exemptions are exact-match.
- Tenant context: `set_config(..., true)` is transaction-local everywhere reviewed; `withMarketingTenant` validates the tenant id format; body and header tenant mismatch is rejected.
- Settings service: advisory lock plus version check, audit row in the same transaction, secret/URL rejection.
- Maker-checker: per-object-type independence checks, plus a generic `requestedBy===approver` fallback and campaign creator check.
- Open-redirect: `workspaceReturnPath` allow-list is strict. Session cookie and OIDC code flow (PKCE, state, nonce, audience, tenant pinning) are sound.
- Pilot compose: read-only roots, cap_drop ALL, pinned image digests, blanked unused secrets per service, internal network, restricted DB runtime role.

## 4. CTO assessment

Architecture risks
1. Authorization is spread over four registries plus per-service fine-permission checks. The exhaustive tests keep this safe today, but the BFF allowlist is an OR of ~40 per-tranche functions with a permissive default for resources without a specific rule; a new resource name added to `routes` with no matcher would pass any path up to five segments. Move to one declarative route table (method, pattern, permission, BFF flag) generated into all four places.
2. At-least-once machinery (outbox, leases, receipts, inbox) has several independent implementations with subtly different crash semantics (F2, F3, F12, lease clock). A single tested "claim, process, settle" primitive with a crash-injection test would remove a class of bugs.
3. Single-process assumptions: in-memory rate limiters, `lastSweep`/`lastDataCheck` maps, the unguarded sweeper, per-process lead limiter. Fine for the one-company pilot (FIXED tenant mode), not for horizontal scale.
4. DR is the weakest operational link: verification that can pass on empty data (F5), partial backups counting toward retention (F6), no off-host copy or key escrow automation.

Tech debt
- ~700 routes with hand-written regex permission matching (`marketing-permissions.ts`, 692 lines) and a 600-line BFF route file; heavy one-line code style makes review hard. Roughly 45 UI components bypass i18n; no RTL CSS strategy. Census floor and AGENTS.md invariants (composite unique) have drifted from reality. Dead code (`InboxService`).

Release readiness
- Pilot (single tenant, external effects off, OIDC): **ready with conditions**. Build, typecheck, 1792 API tests, migrations (no drift) and RLS census are green. Before a pilot with real personal data fix F1 (erasure promise), F2 (outbox strand) and F5/F6 (backup trustworthiness). F3, F4, F8 are user-visible or load issues but not data-loss.
- Multi-tenant SaaS: **not yet**: F4, F7, F15 items, and the single-process limiters must be addressed first.

## 5. Top 10 fixes (priority order)
1. F1: make erasure remove or randomize `dedupeKey`; ignore erased rows in dedupe; HMAC with a tenant secret if a stable key is needed.
2. F2: dead-letter or re-eligible outbox rows with `attempts>=MAX` and an expired lease (add a crash-injection test).
3. F5: make `restore-verify.sh` assert row-count lower bounds and the FORCE RLS count.
4. F6: atomic backup writes (`.partial` then `mv`), retention only after success, restore picks newest checksummed file.
5. F3: re-check `CommandReceipt` after the row lock and compare the replayed decision; add the concurrent probe as a permanent test.
6. F4: guard `sweepAll` with `workerLoop` plus an advisory lock for multi-replica.
7. F7: use the trusted ingress header for the lead limiter; protect the per-link cap from single-source exhaustion.
8. F11: logical CSS properties and `[dir=rtl]` rules; wrap untranslated components; add a lint/test that rejects bare JSX text.
9. F8 plus F10: stable idempotency key and disabled button for "Start run"; use `localIsoDate` and locale-aware date formatting everywhere.
10. F14: raise the RLS census floor to the current count (174) or pin names; add composite uniques on the 13 tables; delete or fix `InboxService` (F12).

## 6. Evidence files (worktree only, not for merge)
- `apps/api/src/probe/routes.probe.test.ts` (route inventory through the permission registry)
- `apps/api/src/probe/lead-erasure.probe.integration.test.ts` (F1)
- `apps/api/src/probe/approve-double-submit.probe.integration.test.ts` (F3)
- `apps/api/src/probe/outbox-stuck.probe.integration.test.ts` (F2)
- Run with `MARKETING_DB_INTEGRATION=1`, `DATABASE_URL` (owner) and `MARKETING_INTEGRATION_RUNTIME_DATABASE_URL` (restricted role) as in CI. The three integration probes fail on current main by design (they assert the correct behavior).
