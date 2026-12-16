# Gap to the blueprint and to release — 2026-12-12

Companion to `FULL_REVIEW_AND_GAP_ANALYSIS_2026-12-12.md`. That document reviews the code; this one answers "what stands between today and the release the plan defines".

## 1. What "released" means (RELEASE_PLAN.md)
- **Blueprint complete:** every registry row is VERIFIED_IMPLEMENTED (independent evidence from someone other than the builder, signed in `acceptance-records.ts`) **or** deferred by a named owner decision and outside release scope.
- **Pilot release:** `node scripts/release/go-no-go.mjs` passes plus five manual checks.

## 2. Where it stands today
`go-no-go` result: **NOT READY**. Four of five automated checks pass (registry matches records; no in-house work open; owner decisions recorded; customer-action evidence). The one open check:

| Check | State |
|---|---|
| pilot-critical-verified | **OPEN**: WF86, WF44, E06, WF65, E25, E07, E08, WF59 are not independently verified |

Signed acceptance records: **0**. Registry: 129 PARTIAL, 25 BUILT_AWAITING_ACCEPTANCE, 0 VERIFIED_IMPLEMENTED across 154 rows.

Owner decisions: Parts XII–XV decided. Billing, SSO/SCIM, infrastructure, external effects, Chromium and legal are all **DEFERRED** for the pilot.

Manual checks still to evidence: CI green on main at the deployed sha; restore drill in staging; no open high-severity review findings; simulated features labelled.

## 3. The critical path to a pilot release (in order)
1. **Land the open PRs** (#294, #297, #315; #281, #298, #274 already merged) so `main` is the release candidate. Any open high finding from the review (RLS/DI/audit defects in attestation, generation and the resolver; see the review document) is closed first: the checklist forbids open high-severity findings.
2. **Deploy the candidate** to the Hetzner host (still on build 4db85637; #274 now makes the running commit visible in `/api/health`, so the deployed sha can be proven against the green run).
3. **Run K5 browser verification and the pilot onboarding end to end** on that deployment (WF86, WF89).
4. **Restore drill** in staging, recorded (E26 runbooks exist; evidence does not).
5. **Independent acceptance of the eight pilot-critical items** following `docs/release/ACCEPTANCE_GUIDE.md`, by a person who did not build them. This is the single gating item and it is not code.
6. Re-run `go-no-go`; owner go/no-go.

Steps 1–2 are within my reach once the server host is allowed through the sandbox proxy. Steps 3–5 need people and a live deployment.

## 4. Gap to the full blueprint (beyond the pilot)
Of 154 rows, the remaining text on each splits roughly:

| Kind of gap | Rows (approx.) | Closable in-house? |
|---|---|---|
| Independent acceptance only | ~18 | No: needs an independent reviewer |
| Real-world dependency (provider accounts and app review, consent/legal authority, real email/WhatsApp/SMS recipients and domain auth, billing, SSO/SCIM, accounting, licensed data, physical inventory) | ~70 | No: owner decisions and external accounts; stay simulated and labelled |
| Genuine remaining build work, plus acceptance | ~66 | Partly |

Build work still open, grouped (all also need independent acceptance):
- **Acquisition and ingestion:** governed website extraction wired in (E01/E33; the governed fetch library exists but has no callers, and two existing fetch sites bypass it, D09); OCR and richer formats (WF71/E32); general permissioned acquisition (WF20, WF77, E03).
- **Execution surfaces:** MCP/A2A live server execution (E24, WF14); persistent video readback and hosted intake (E14, WF32: merged today in #298, need acceptance); production-release and external hand-off paths (E11, WF06, WF19).
- **Measurement and finance:** source authority (E09/E20: #297); attribution model (E21); CRM-synced customers and booking status (WF95, WF92); 100k-profile load measurement and snapshot-hash binding (WF101); finance disclosure and compliance (WF52, E46).
- **Governance seams:** E51/E53 consent linkage, export and object-store erasure paths, managed key service (E53/WF106); the agency two-sided handshake follow-ups (WF01); named professional sign-off for market rulebooks (E40).
- **Operations:** on-call rota and monitoring integration (E26); general scheduling and end-to-end service coverage (WF54).
- **Unwired libraries:** generation, provider attestation, tenant credential resolver and governed fetch are tested in isolation but mounted nowhere; until they are behind permissioned, BFF-listed, route-tested endpoints they deliver no capability.

## 5. Risks to the schedule
1. **Zero independent acceptance** is the long pole. Nothing in code shortens it; start it as soon as step 2 yields a stable deployment.
2. **Server drift:** production runs a build seven-plus Parts behind main; every acceptance run must be against the new build.
3. **Defects found at acceptance** will reopen rows; budget a fix cycle.
4. **Defer discipline:** the ~70 externally dependent rows must be formally recorded as deferred (named owner decision) or they keep the blueprint from "complete".
5. **CI scheduling faults** (documented in RELEASE_PLAN): verify a run object exists for the exact sha before trusting green or red.

## 6. Recommended next actions
1. Finish merging #294/#297/#315 (in progress).
2. Fix the review findings on attestation, generation (audit events, tenant transactions, DI imports) before anything is wired.
3. Allow the Hetzner host through the sandbox proxy so the candidate can be deployed and K5 run.
4. Nominate the independent acceptance reviewer and schedule the eight pilot-critical items.
5. Decide, per externally dependent row, whether it is in release scope or formally deferred.
