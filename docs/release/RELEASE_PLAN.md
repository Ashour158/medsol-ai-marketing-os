# MedSol AI Marketing OS: release plan to the final blueprint

Status 1 Dec 2026. Baseline: PR #228 (R5a–R5h integrated).
- **Blueprint:** v2.6 (Part XII ratified on 30 Nov 2026).
- **Registry:** 154 items.
  - All 154 are PARTIAL: 51 need independent acceptance only; 103 also wait on a deferred owner decision.
  - None are VERIFIED_IMPLEMENTED.
- **Inputs:** the fifth five-role review (deployment readiness), which found the system ready for a pilot after acceptance, not for production. The R6a fixes address its confirmed findings.

## What "final blueprint" means
The release is reached when every registry item is in one of two end states:
1. **VERIFIED_IMPLEMENTED**: independent acceptance evidence exists, from someone other than the builder, and is recorded in the acceptance pack; or
2. **Deferred by owner decision**: the blocker names the owner decision and the item is outside the release scope (for example real providers, billing provider or SSO).

No item stays PARTIAL without a named next step. `TARGET_BLUEPRINT_VERSION` moves with each approved Part, in the same commit as the document's version line.

## Release train

| Stage | Owner | Content | Exit criteria |
|---|---|---|---|
| **R4a Correctness and integrity** | Claude (now) | Engineering findings 1–7; registry reconciliation (E49/WF89/E50/WF90); CMO money on the executive dashboard; approval threshold MoneyInput | All tests, Postgres suite, K5 real-stack and CI green |
| **R4b Usability completion** | Codex | Marketing-team top 8 (legacy `/#` hops, ID pickers, guided email journey, in-page dialogs instead of `window.prompt`, Social tab rebuild, jargon) | No raw JSON or typed IDs outside "Advanced"; screenshots |
| **R4c Operations for multiple replicas** | Codex + Claude | Postgres-backed shared rate limit; per-IP limit before auth; metrics aggregated across replicas; worker supervision; tracing seam; HA/PITR and restore runbook with a drill; CI fails on high/critical audit | Restore drill evidence; E50/WF90 move to PARTIAL with evidence |
| **R4d Pilot readiness** | Codex | Full Arabic for the pilot tabs; help centre; product-analytics funnels within the WF88 limits; plans/seats/quota entitlements (no payment provider) | Pilot tenant onboarded end to end in staging |
| **R4e Independent acceptance** | Independent reviewer (not the builder) | Follow `docs/release/ACCEPTANCE_GUIDE.md`: signed records in `packages/contracts/src/acceptance-records.ts` (CI keeps registry and records in agreement), then flip items to VERIFIED_IMPLEMENTED | Release R0–R2 items verified for the pilot; R3–R5 verified or deferred |
| **R5a–R5c Operations cycle, organization and security** | Claude (done, PR #228) | Fourth review fixes; hierarchy and approval levels, cover, invitations, MFA, sessions, step-up, agency handshake, agent SLA, AI periods and quotas, S3 erasure | All tests, Postgres suite, K5 and CI green |
| **R5d–R5h Daily-use completion** | Codex (`docs/closeout/codex/CODEX_ROUND5_PROMPT.md`) | Approvals inbox "waiting for me", brand-restricted users, quarterly loop, rules for every approval type, Arabic and step-up UX | Same exit criteria |
| **R5 Release** | Owner | Go/no-go on the pilot | Checklist below all true |

## Before you trust a red, and before you trust a silence

A failed run and a run that was never created look the same from a pull request page and need
opposite responses, so check which one you have before investigating anything.

1. Look for a run object with your commit's sha in the Actions tab. **No run object at all** means
   the scheduler never started it. **A run object with status queued** means it is waiting for
   capacity. **A run object with a conclusion** means it ran; now read the job.
2. If there is no run object within ten minutes of a push, treat it as a scheduling fault, not as a
   failure, and do not re-push hoping for a different result: on 12 Dec 2026 a commit received no run
   from a push, a close-and-reopen of its pull request, or a fresh pull request from the same branch,
   while a new pull request elsewhere in the same repository triggered in 35 seconds.
3. Start the run by hand. `gh workflow run ci.yml --ref <branch>` is a different event path from a
   push, and it was verified on 12 Dec 2026 during exactly that incident: the dispatch created a run
   immediately while the commit in question still had none.
4. Record what you saw: "no run created" and "run failed" are different facts, and the next person
   will otherwise assume the second.

A green run on a commit that is not the commit you are deploying proves nothing. Match the sha.
## Owner decisions (gates)

**30 Nov 2026:** decisions 2–6 and every external dependency are **deferred for the pilot**. Each feature they unlock stays simulated, the pilot uses non-personal data, and the legal drafts stay unpublished (notes in `LAUNCH_DECISIONS`). Decision 1, ratify Part XII, was approved on 30 Nov 2026, and the blueprint is now v2.6.

1. **Ratify Part XII** (E47–E50, WF86–WF90) and bump the blueprint version.
2. **Billing:** plans and pricing; whether a payment provider is used, and which.
3. **SSO/SCIM provider and rollout.**
4. **Production infrastructure:** hosting, managed Postgres with HA/PITR, secrets manager, OpenTelemetry backend, code-scanning (CodeQL/SARIF) in CI.
5. **Real external effects:** ad accounts, social publishing, email sending, CRM, model provider. Each needs a named approval; until then they stay `externalEffectsAuthorized:false`.
6. **Legal:** DPA, medical-marketing review, data residency.

## Go/no-go checklist for the pilot release
Run `node scripts/release/go-no-go.mjs` for the automated part. It checks the pilot path is verified, the registry matches the records, no in-house work is open, and owner decisions are recorded.

- [ ] CI green on main: typecheck, unit tests, Postgres suite on a fresh database, migrations plus drift, FORCE RLS census, K5 real-stack, container rehearsal.
- [ ] No high-severity open findings from the latest five-role review.
- [x] Part XII ratified (v2.6, 30 Nov 2026); registry reconciled with no stale blockers.
- [ ] Pilot-critical path VERIFIED_IMPLEMENTED: onboarding (WF86), company setup (WF44), campaigns and phases (E06/WF65), approvals (E25), calendar (E07/E08), reporting (WF59).
- [ ] Restore drill done in staging; runbooks for incident, rollback and restore.
- [ ] Simulated or synthetic features are labelled in the UI and API.
- [x] Owner decisions 2–6 recorded, as "deferred" or as a choice (all deferred for the pilot, 30 Nov 2026).
