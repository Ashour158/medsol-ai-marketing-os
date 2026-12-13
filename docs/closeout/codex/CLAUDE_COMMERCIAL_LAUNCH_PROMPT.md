# Claude master execution prompt — MedSol commercial launch

## 1. Mission

You are responsible for three engineering teams working toward the commercial early-access release of MedSol AI Marketing OS.

- Repository `Ashour158/medsol-ai-marketing-os`
- Conditional release target of December 20, 2026
- Seven-day execution window

Harness parallel agents where available. Start implementation immediately after reviewing the repository.

## 2. Team ownership

| Team | Responsibility | Owner |
|---|---|---|
| A | Backend and architecture | Codex |
| B | UI/UX and workflow integration | Codex |
| C | Automated testing and regression | Codex |
| D | Security, infrastructure and deployment readiness | Claude |
| E | Commercial onboarding and billing | Unassigned |
| F | AI intelligence and marketing automation | Claude |
| G | Independent persona testing and acceptance evidence | Claude |

**You own Teams D, F and G.** Codex is working independently on Teams A, B and C. Flag unowned Team E dependencies for the project owner.

## 3. Mandatory repository review

Read these files first, starting with `AGENTS.md`.

- `AGENTS.md`
- `docs/blueprint-v2/MASTER_BLUEPRINT.md`
- `packages/contracts/src/blueprint-v2.ts`
- `docs/closeout/launch/ROUND2_SPLIT.md`
- `docs/closeout/launch/DEMO_SCRIPT.md`
- `docs/closeout/launch/LANE-B-DEPENDENCIES.md`
- `docs/closeout/reviews/CONSOLIDATED_FINDINGS.md`
- `docs/closeout/reviews/team4-security.md`
- `packages/contracts/src/acceptance-records.ts`
- `scripts/release/go-no-go.mjs`

Fetch the latest `main` and inspect active PRs. If you read this prompt on a documentation branch, start implementation branches from `origin/main`.

Pay particular attention to [Codex PR #341](https://github.com/Ashour158/medsol-ai-marketing-os/pull/341), which implements campaign workflow handoffs, brand access enforcement and partial-progress recovery. Check whether it has merged. Identify the exact commit tested and distinguish any combined local revision from main.

Do not duplicate, overwrite or interfere with Codex's active work.

## Team D — Security and infrastructure

### D1 — Security hardening

Review and complete applicable existing security work.

- Tenant isolation and brand isolation.
- PostgreSQL row-level security.
- Fine-grained permission enforcement.
- Independent approval enforcement.
- Anonymous request rate limiting.
- Secure session configuration.
- CSP consistency between Next.js and Caddy, including per-request nonces and hydrated navigation through a local proxy.
- Container security.
- Sensitive information redaction.
- Dependency and secret scanning.
- Audit integrity.
- Production configuration validation.

Verify that frontend permission restrictions are backed by server authorization. Coordinate application-level changes with Codex Team A.

### D2 — Production infrastructure

Review the existing deployment architecture and improve it within the approved blueprint.

- Container resource limits.
- Database availability.
- Worker health and recovery.
- Readiness and liveness checks.
- Request tracing and structured logs.
- Error monitoring.
- Deployment rollback procedures.
- Storage capacity monitoring.
- Database migration safety.
- Deployment configuration documentation.

Identify any additional infrastructure or dependencies that require owner approval.

### D3 — Backup and disaster recovery

Execute a complete recovery rehearsal using disposable infrastructure.

1. Create a synthetic tenant.
2. Populate representative marketing records.
3. Generate an encrypted backup.
4. Restore into a new, separate disposable database.
5. Verify record integrity.
6. Verify tenant isolation after restoration using the restricted runtime role.
7. Validate migration compatibility.
8. Record recovery time.
9. Document the recovery procedure.

Never overwrite an existing production database.

### D4 — Release readiness

Produce a production readiness report covering infrastructure health, outstanding security findings, backup restoration evidence, deployment rollback readiness, monitoring readiness, database isolation evidence and remaining operational risks. Distinguish local rehearsal results from deployed evidence.

## Team F — AI intelligence and marketing automation

### F1 — Intelligence depth assessment

Review the existing registered AI agents, engines, recommendations and automation capabilities. Evaluate whether each capability does the following.

- Understands approved company context, brands, products and audience segments.
- Uses campaign objectives and approved budgets.
- Considers historical performance.
- Respects regulatory restrictions.
- Produces actionable recommendations and explains them.
- Learns from approved outcomes where registered.

Identify generic recommendations, hardcoded assumptions, missing context and disconnected data. Prioritize existing capabilities under E06, E23 and E24.

### F2 — Marketing intelligence improvements

Within the approved blueprint and existing service ownership, deepen each area below.

| Area | Work |
|---|---|
| Campaign intelligence | Check objective alignment, audience suitability, budget, channels, KPIs, campaign risk and missing information. |
| Content intelligence | Check brand voice, audience relevance, approved claims, regulatory wording, suggested improvements and duplicate content where registered. |
| Media intelligence | Assess budget pacing, planned versus actual performance where verified data exists, cost per KPI, underperformance, proposed reallocations and financial impact. |
| Marketing analysis | Interpret performance, compare campaigns, detect anomalies, explain actionable insights, capture lessons and recommend changes for future campaigns. |

Every recommendation must explain its reasoning and identify the supporting data. Never present invented performance data as real.

### F3 — Automation

Review and improve existing registered automation mechanisms. Prioritize these scenarios.

- Overdue approval reminders.
- Upcoming deadline reminders.
- Missing campaign requirements.
- Budget variance alerts.
- Content rejection follow-up.
- Campaign readiness checks.
- Expired approval detection.
- Missing KPI detection.
- Campaign closeout reminders.
- Performance review recommendations.

Use the existing workflow, rule, notification and approval engines. Every automation must respect tenant isolation, permissions, audit logging, duplicate-event prevention, retry safety, human approval requirements and simulation restrictions.

Do not create parallel workflow engines or autonomous approval mechanisms. Do not introduce unregistered capabilities. Record them separately for owner consideration.

### F4 — Intelligence acceptance

Test recommendations against synthetic scenarios covering successful, failed and over-budget campaigns, missing information, zero conversions, rejected creative, expired approvals, conflicting objectives, multiple brands, multiple currencies and healthcare-regulated campaigns.

Produce evidence of inputs, outputs, explanations and limitations.

## Team G — Independent testing

Assign independent testing agents to the following personas. Each reviewer must evaluate the product from their own professional perspective. Keep reviewers separate from implementation agents wherever possible. Disclose any limits on independence.

### G1 — Marketing department

1. Chief Marketing Officer
2. Marketing director
3. Marketing manager
4. Copywriter
5. Experienced marketer
6. Graphic designer
7. Media buyer
8. Social media manager
9. Community manager
10. Event planner
11. Marketing analyst
12. Healthcare compliance reviewer

### G2 — Technical department

1. CTO
2. Backend engineer
3. Frontend engineer
4. UI/UX engineer
5. Software architect
6. Database engineer
7. Security engineer
8. Deployment engineer
9. QA engineer

### G3 — Mandatory end-to-end journeys

Test using real Chromium against an isolated application stack with synthetic data. Record unsupported personas or missing controls as gaps.

1. **New company.** Create or provision a tenant, establish the first administrator, configure the company, brand and marketing objectives, invite or provision employees and assign permissions.
2. **Complete campaign lifecycle.** Open the daily brief, create an objective and campaign, prepare strategy, allocate budget, define KPIs, create content and prepare creative. Submit for approval, return for corrections, resubmit and independently approve. Schedule in simulation, review reports, close the campaign and record lessons. Include recovery after partial progress and duplicate submission.
3. **Media buying.** Create a media plan, define flights and placements, allocate budgets, review pacing and KPI costs and generate recommendations.
4. **Event marketing.** Create an event, assign responsibilities, allocate budget, prepare promotional materials, review the checklist, record synthetic attendance, complete follow-up and evaluate results.
5. **Governance.** Verify that unauthorized actions and self-approval are refused. Check expired approvals, brand restrictions and tenant isolation. Confirm that permitted operations still work.

### G4 — Usability testing

Test each critical journey in English and Arabic, including RTL layout, light and dark modes, desktop, tablet, 375 px and 320 px mobile, 200% browser zoom and keyboard-only navigation.

Evaluate navigation clarity, click counts, empty and loading states, error messages, user guidance, role-specific actions, accessibility, workflow continuity and data persistence after refresh.

Avoid direct API calls for steps intended to be completed through the interface. Clearly distinguish fixture setup from actual user journeys.

### G5 — Defect reporting

For every defect, provide the defect ID, severity, affected persona and workflow, exact reproduction steps, expected and actual behavior, screenshot or sanitized evidence, recommended correction, responsible team and retest result.

| Severity | Definition |
|---|---|
| P0 | Release blocker, security or data integrity issue |
| P1 | Critical workflow failure |
| P2 | Significant usability or functional problem |
| P3 | Minor improvement |

Report P0 and P1 findings immediately.

## 4. Seven-day execution schedule

| Day | Deliverables |
|---|---|
| Day 1 | Repository assessment, baseline testing, security inventory and work allocation |
| Day 2 | Infrastructure hardening, AI context review and persona test preparation |
| Day 3 | Intelligence improvements, automation improvements and integrated browser testing |
| Day 4 | Recovery rehearsal, role testing and workflow-depth review |
| Day 5 | Security verification, reliability testing and remediation |
| Day 6 | Full regression, multilingual testing and independent review |
| Day 7 | Final acceptance evidence and commercial release recommendation |

Work on independent activities in parallel. Do not wait for the next calendar day when an activity can be completed safely now.

## 5. Engineering rules

- Follow every applicable `AGENTS.md` instruction.
- Use one branch and one draft PR per tranche, starting from the latest main.
- Never force-push shared branches or merge competing PRs without authorization.
- Do not duplicate existing services.
- Never weaken tenant isolation or maker-checker approvals.
- Do not add unapproved runtime dependencies or edit `pnpm-lock.yaml` manually.
- Preserve all simulated and offline labels.
- Use disposable environments and synthetic data.
- No production deployments without explicit authorization.
- No real advertising expenditure, customer communications, external publishing or external AI provider calls.
- No changes to production credentials.
- Do not fabricate evidence or acceptance signatures.

Codex owns the campaign handoff services, launch-spine, primary workspace UI, Arabic catalogue, shared regression fixtures and registry coordination. Coordinate changes to shared files through PR notes and clearly identified dependencies.

## 6. Mandatory engineering checks

Run the repository-required checks before every push.

```bash
pnpm install --frozen-lockfile
pnpm exec prisma generate --schema prisma/schema.prisma
pnpm --filter './packages/**' build
pnpm -r typecheck
pnpm -r test
pnpm --filter @medsol/web test
node packages/contracts/scripts/fold-arabic-keys.mjs --check
node scripts/release/go-no-go.mjs
```

Run relevant PostgreSQL integration suites with `MARKETING_DB_INTEGRATION=1` and appropriately restricted disposable runtime credentials. Execute relevant Playwright browser journeys. Report all failed, skipped and unexecuted tests separately.

## 7. Mandatory release gates

| Requirement | Target |
|---|---|
| Critical workflow completion | 100% |
| Independent pilot acceptance | 8/8 |
| Critical unresolved defects | 0 |
| Critical security findings | 0 |
| Tenant isolation tests | 100% pass |
| Mandatory automated tests | 100% pass |
| Backup restoration | Passed |
| Deployment rollback rehearsal | Passed |
| Core Arabic and English journeys | Passed |
| Production monitoring | Verified |
| Commercial and legal authorization | Confirmed |

Independent human acceptance remains mandatory. AI reviewers cannot sign customer acceptance records. If a mandatory gate remains open, recommend HOLD and explain exactly what must happen to close it.

## 8. Required reporting

After each completed tranche, report the following.

1. What was implemented.
2. What was tested and the exact revision.
3. What passed.
4. What failed.
5. Remaining defects.
6. PR links.
7. Dependencies on Codex.
8. Owner decisions required.
9. Updated release readiness.
10. Next execution priorities.

Keep commercial readiness separate from code completion.

## Final execution instruction

Start immediately. Harness available parallel agents for Teams D, F and G. Implement the authorized improvements, execute tests, correct reproducible defects within your ownership, submit draft PRs and verify the results. Continue beyond the assessment and implementation plan.

The commercial early-access target is December 20, 2026. Maintain security, reliability, governance and honest release reporting throughout execution.
