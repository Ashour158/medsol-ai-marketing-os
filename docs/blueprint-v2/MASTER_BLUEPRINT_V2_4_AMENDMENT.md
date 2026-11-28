# Master Blueprint v2.4 — Marketing Department Operations & Commercial Excellence

**Date:** 28 November 2026  
**Status:** Product-owner-requested scope amendment; submitted for review and integration. This is a target-state specification, not implementation or release certification.  
**Baseline:** v2.1 consolidated + approved v2.2/v2.3; reviewed at `3dca79738a83449d5429088012ff77222408eda1`.  
**Registry:** 46 engines (unchanged), 68 workflows (WF01–WF68), 13 studios, 10 brains, 12 personas and the same 13 canonical executing agents. WF54–WF68 are NOT_IMPLEMENTED. Existing states are not promoted.  
**Delivery:** After the existing five-day pilot, subject to the pilot go/no-go, capacity, dependency and release gates. No real external effects, new provider credentials, expenditure, paid infrastructure or compliance certification are authorized by this amendment.

## 1. Product objective and review finding

A marketing operating system is not merely a content generator or campaign dashboard. It must accept business demand, decide priorities, marshal resources, produce and review work, coordinate channels, reconcile commercial results, handle exceptions and continuously improve. The v2.3 amendment provides the major specialist capabilities. This amendment closes the operational specification gaps discovered when reviewing what happens between those capabilities.

The review distinguishes missing *workflow depth* from missing *engine ownership*. Most gaps belong in E37/E38/E06, plus existing commercial, creative, channel, governance and intelligence owners. Do not create a second task/workflow engine, CRM, financial ledger, consent system, approval system, incident queue, DAM or CMS. A new workflow family is an orchestrated business outcome, not another database or executing agent. External authoritative records remain external.

## 2. Gap-to-owner register

This table is the implementation traceability map. A row naming an existing workflow adds acceptance depth, not a duplicate workflow.

| Gap | Required operational coverage | Reuse / new workflow |
|---|---|---|
| O01 Intake | Internal requests from sales, HR, finance, management, partners; standard service catalog, required fields, requester visibility and delivery acceptance | E37/E24; WF54 |
| O02 Capacity | Human/agent availability, estimates, skills, regional working calendars, dependency graph, WIP limits, escalation and cover | E37; WF42/WF54 |
| O03 Operating cadence | Daily actionable priorities, weekly commitments, monthly business reviews, quarterly/annual planning and close | E37/E38/E20; WF42/WF51 |
| O04 Plan hierarchy | Business objectives → marketing programs → campaigns → tactics/deliverables → tasks and measurement; budget and owner at appropriate levels | E06/E38; WF04/WF05/WF51 |
| O05 Launch operations | Preflight, release calendar, launch readiness, stock and territory eligibility, enablement, channel dependencies and hold/rollback | E06/WF25; WF55 |
| O06 Financial operations | Cost center, requests, quotes, commitments, receipt acceptance, invoices, cancellations and finance reconciliation | E38/E25; WF56 |
| O07 Revenue operations | Account/lead ownership, qualification, SLA, CRM acknowledgment, recycling, sales feedback and pipeline outcome | E09/E29/E20; WF57 |
| O08 Account-based marketing | Named-account plans, permitted firmographic insight, stakeholder maps, buying groups, sales coordination, contact pressure | E04/E09/E30; WF33/WF57 |
| O09 Web operations | Page inventory, CMS handoff, content refresh, link/form/consent QA, redirects, SEO/AEO and monitoring | E34/E22/E37; WF58 |
| O10 Paid operations | Budget pacing, anomaly and saturation signals, approved creative testing, search query/placement quality, recommendations and experiments | E20/E22; WF59; execution remains WF34/R5 |
| O11 Editorial operations | Content pillars, series, production queue, reuse, freshness, rights, version dependency and content retirement | E07/E10/E14; WF60 |
| O12 Supplier/partner operations | Joint plans, territory and rights, MDF/co-op funding, claim packs, reimbursement, proof and disputes | E38/WF40; WF61 |
| O13 Internal communications | Employee news, employer brand, HR campaigns, executive updates, internal launch communication | E36/E02; WF62 |
| O14 Operational quality | Defects, root causes, corrective/preventive action, assigned owners and effectiveness checks | E26/E23; WF63 |
| O15 Safety escalation | Potential safety reports, product-quality complaints, restricted escalation to authorized safety/quality owners | E18/E19/E40; WF64 |
| O16 Closeout | Reconcile intended vs actual work, receipts, budget, results, reusable assets and lessons; outstanding obligations | E06/E20/E23; WF65 |
| O17 Data governance | Tracking taxonomy, source/data contracts, freshness, identity and metric quality, discrepancy handling, consistent reports | E20/E21/E16; WF66 |
| O18 Localization | Translation requests, glossary and translation memory, local review, RTL/layout and approved language variants | E12/E13/E14/E40; WF67 |
| O19 Customer marketing | Post-sale education, adoption, value realization, service updates, expansion triggers and retention handoff | E29/E30/E09; WF68 and WF26 |
| O20 Events | Invitations, registration, staffing, vendors, sponsorship commitments, attendance, lead handoff, follow-up and ROI | E39/E37/E38; WF49/WF57/WF65 |
| O21 Channel QA | Link and audience tests, preview, accessibility, test data, deliverability, domain/provider health and consent | E13/E15/E29/E31; WF07/WF08/WF17/WF18 |
| O22 Asset operations | Source/edit/export distinctions, usage search, rights expiry, print proof, distributed-copy replacement and recall | E14/E40/E41/E42/E45; WF45/WF46/WF53/WF60 |
| O23 Brand/market context | Hierarchical company, brand, product and market settings; approvals, freshness, conflicts and affected plans | E01/E02; WF44/WF50 |
| O24 Communications | Media inquiries, spokesperson and embargo controls, response SLAs, issues/crises, public corrections and earned results | E17/E18/E19/E36; WF09/WF10/WF39 |
| O25 Customer insight | Surveys, interviews, win/loss and sales/support feedback, taxonomy, hypothesis-to-action and closing the feedback loop | E35/E03/E23; WF38/WF11 |
| O26 Martech continuity | Connector outage, expired credentials, schema change, data quality, suppression failures, unavailable agents or absent humans | E16/E26/E37; WF13/WF15/WF42/WF63/WF66 |
| O27 Resource/partner delivery | Freelancer and agency SOW, deliverables, milestones, time/cost, acceptance, offboarding and restricted access | E37/E38; WF54/WF56 |
| O28 Cross-channel orchestration | Contact fatigue, conflicting promotions, exclusions, shared campaign calendar, time zones, collision checks and priority | E07/E08/E29/E30; WF05/WF17/WF42/WF68 |

## 3. Daily operating model: E37 + E38 + WF42 + WF44 first

### 3.1 One department work system

Extend canonical HUMAN_TASK and WorkflowExecution. Requests, tasks, approvals, issues, deliveries and recurring missions are connected by stable references, not duplicated. A request is a business-intent record; a task is its unit of execution; an approval is the independent authority to release an exact scope. A request may be completed without approving external effects.

Required request fields: tenant, brand/product/market, requester, service type, business objective, requested output, audience, deadline/timezone, business justification, source references, budget if applicable, confidentiality, dependencies, risk/claims, owner, acceptance criteria and status. Missing inputs remain unknown; request clarification instead of inventing facts. A service catalog defines required inputs, expected effort, SLA, role routing and default approvals for common requests (design, social, campaign, event, market report, sales collateral, translation, HR announcement, web update).

Task contract: owner or eligible queue, human/agent assignment, due date, estimate, priority, dependencies, linked objective/campaign/asset, permitted tools/data, cost ceiling, expected output, evidence, review requirement, current version and audit. Statuses are projected onto existing workflow states: intake, clarification, accepted, planned, ready, in progress, blocked, review, revision, delivered, verified closed/cancelled. Blocked work names the reason, owner and next action. Changes to approved scope return to review. Only an authorized owner closes a task; a requester may confirm delivery, which is not a release approval.

Provide My Work, team board, request queue, calendar, workload/capacity and approval inbox views. Filter by brand, department, owner, priority, status and date. Support bulk *internal* assignment proposals, recurring templates, subtasks, checklists, dependencies, watchers, mentions and accessible list alternatives. Protect each resource with existing tenant/brand/market permission checks, including search, exports, summaries and notifications.

### 3.2 Human and AI department operations

Use S01 Executive Command Center as the operational home (no additional studio count). Project E37/E38/E20, current approvals, calendar, alerts and agent state. Extend S03 campaign and journey, S04 creative, S05 community, S06 email, S07 conversion/revenue, S02 intelligence and S13 reliability with their respective operational views. E37 owns work, not the dashboard. No duplicated task table, notification inbox or agent execution ledger.

Define one accountable business owner per objective and one current task owner; multiple collaborators are allowed. RACI per service template: requester, responsible maker, accountable owner, consulted specialists, independent reviewers and informed stakeholders. AI agents can propose, research, draft, analyze, hand off and monitor within manifest limits; humans retain accountable business decisions, exact approvals, financial commitments and sensitive actions. Assignments must check actual access, capacity, skills and current delegation. Human approval is not replaced by a simulated agent.

The Director (MKT-CMO-001) prioritizes by business impact, urgency, dependency, risk and capacity using declared weights; Operations (MKT-OPS-001) coordinates work; specialist agents remain on the canonical roster. Each mission has a bounded frequency, approved scope, pinned context, input freshness, expected deliverable, budget, time limit and owner. No autonomous self-expansion, hidden work or continuous uncontrolled calls. Persistent dispatch uses existing claim/lease/idempotency controls; revocation and expiry are checked before each step. Failed or uncertain external effects remain unresolved until reconciled, not automatically repeated.

### 3.3 Recurring rhythms and exception queue

| Cadence (tenant configurable) | Inputs | Expected output and decision owner |
|---|---|---|
| Start of working day | Active priorities, overdue work, approvals, channel/connector health, market alerts, upcoming deadlines | Director brief with source/time, blockers and proposed assignments; operations manager accepts |
| During day | Task changes, messages, incoming leads, monitored metrics, incidents | Routed exception with owner, deadline, evidence and escalation; no duplicate alert storm |
| End of day | Completed deliverables, blocked items, next-day commitments, decisions | Handover and unresolved obligations; owner confirms |
| Weekly | Goal progress, capacity, calendar, campaign performance, lead and budget status | Ranked plan and backlog; management confirms changes |
| Monthly | Finance actuals, CRM outcomes, KPI targets, spend forecast, asset/rights expiry, customer insight | Plan-vs-actual review, corrective proposals, next-month resource forecast |
| Quarterly / annual | Portfolio priorities, segmentation, competitor/market changes, results, seasonal calendar, risk and capacity | Scenario plan, approved programs, budgets and targets; management/finance decisions |

Schedules respect tenant timezone, locale, holidays and working hours. Critical safety/security signals are not suppressed by quiet hours. Recurring runs have stable occurrence IDs; DST, restart, overlapping schedules, missed runs, duplicate outbox deliveries and timezone changes are tested. SLA pauses require explicit reason and record; moving a deadline cannot erase prior lateness. Human leave/termination, unavailable agent/provider, vendor delay, stock change, approval expiry or data outage creates a replan/coverage proposal and transfers open obligations only after authorization.

### 3.4 Context and strategy foundations

WF44 versioned MarketingContext is an approved tenant-wide index of authoritative brand/product/market/audience, company goals and budget, regulatory policies, allowed channels, contacts, team capacities, territories, languages, competitors, suppliers and measurement definitions. Store source references and their revisions, not competing copies of ERP/PIM/CRM records. Brand/product/market overlays may tighten restrictions, never silently widen permissions or override a regulatory floor. A plan pins applicable revisions and effective date; changes create an impact review for dependent plans/assets, not automatic mutations. Include unknown, stale, disputed and not applicable statuses. No arbitrary personal data ingestion.

E38 owns marketing plan allocation. Model annual/quarterly plan → initiative/program → campaign → tactics → deliverables, plus a KPI tree with target, definition, denominator, attribution window, baseline, data owner and review schedule. One currency per budget line with explicit exchange-rate evidence; never silently combine currencies. Separate commercial marketing spend from AI FinOps. Budgets and resource capacity constrain plan proposals; finance remains authoritative for committed and actual accounting records.

## 4. Fifteen new workflow families and implementation contracts

Each row specifies the canonical orchestrator, cooperating engines, first permitted target release and observable acceptance. New IDs are registered as NOT_IMPLEMENTED. R1/R2 internal readiness does not permit external posting, sending, CMS changes, CRM write, purchasing or financial settlement. Higher existing gates remain binding for all external effects.

| ID / owner / release | Input → execution → terminal outcome | Reuse and essential acceptance |
|---|---|---|
| WF54 Internal marketing requests and service delivery / MarketingWorkflowService / R1 | Request → validate → triage → capacity/priority plan → accepted task graph → work/review → delivery acceptance or cancellation | E37/E24/E25. Duplicates, missing input, priority conflicts, overdue SLA, leave coverage, cross-brand denial and restart recovery; one request-to-task-to-approval lineage |
| WF55 Product launch and go-to-market readiness / CampaignService / R2 | Authorized portfolio change → readiness plan → market/stock/claims/training/budget gates → coordinated launch tasks → approved internal release plan or blocked/withdrawn | E06/E37/E38/WF25/WF40/E40. Stale stock or territory/label change invalidates affected launch; external PIM/ERP remains authority; no launch from missing evidence |
| WF56 Marketing procurement and expenditure reconciliation / CampaignService / R2 | Budgeted purchase request → scoped quotations/SOW → independent finance approval → external PO reference → delivery acceptance → invoice/credit reconciliation → variance and closure | E38/E25/E37; no purchasing or accounting duplicate. Prevent duplicate commitment, excess allocation, currency mismatch, unapproved supplier changes; cancellation/credit releases only verified residual commitment |
| WF57 Lead lifecycle and sales feedback / Conversion & Growth / R4 | Eligible inquiry → dedupe/account match → fit/intent qualification → approved owner routing → CRM ack → sales accept/reject/recycle → pipeline outcome | E09/E29/E20/WF33/WF40. Unowned/overdue leads escalated; consent/territory checked; signed receipts vs uncertain outcomes; marketing cannot fabricate CRM stage/revenue |
| WF58 Website maintenance and optimization / MarketingLearningService / R4 | Owned URL inventory → approved health/content observation → prioritized issue → versioned fix proposal → web owner QA and approval → release/readback/rollback → measured outcome | E34/E33/E22/E37/WF32; no general CMS. Verify domain/source eligibility; broken link, form failure, expired claims, redirect and indexing checks; actual CMS write gated independently |
| WF59 Paid-media performance optimization / MarketingPerformanceService / R3 | Authorized read-only evidence or fixture → spend/pacing/creative analysis → corrective proposal/experiment → finance/channel review → observed results | E20/E21/E22/E38/WF34. Campaign/account/currency/date scope, freshness, sample thresholds and uncertainty; no actual spend, targeting, pause or ad write outside WF34/R5 |
| WF60 Content repurposing and evergreen lifecycle / Creative & DAM / R2 | Approved source and rights → reuse/refresh opportunity → derivative brief → exact source/claim/locale check → approved variant → expiry/withdrawal | E07/E10/E12/E13/E14/E40/WF06/WF45/WF46. Preserve source/derivative lineage, per-channel rights, review on edit, expiry invalidation and where-used evidence |
| WF61 Supplier co-marketing and funding reconciliation / MarketingProduct / R4 | Supplier/partner grant and joint plan → eligible activity → approval/budget → evidence of delivery → reimbursement claim → finance reconciliation/dispute | WF40/E38/E25/E14. Approved territorial rights, no double-claimed spend, funding caps and deadline, vendor receipts and verified reimbursement only; external contract/accounting owner |
| WF62 Internal and employer-brand communications / CampaignService / R2 | Authorized HR/management brief → audience/classification → content and local review → internal approval → prepared distribution → feedback/closure | E36/E02/E29/E37/WF39. HR data remains external and minimized; restricted audience not public; employee consent and release rights; no send without channel gate |
| WF63 Marketing quality and corrective action / MarketingIncidentResponseService / R1 | Defect/incident → containment → root-cause review → corrective/preventive tasks → evidence of remediation → independent effectiveness verification → close/reopen | E26/E23/E37/E19. Existing incident/workflow owners, not second CAPA system; repeated defects linked; close only with evidence, reopen failed verification; QMS owner retains regulated records |
| WF64 Safety and product complaint escalation / Social & Community / R2 | Potential report from permitted message/event/form → restricted intake → urgent triage/routing → authorized safety/quality owner acknowledgment → escalation/hand-off evidence | E18/E19/E40/E25/E26. No clinical or legal determination by marketing; restricted data, prompt non-mutable timestamps, no public disclosure or automatic regulatory filing, missing acknowledgment escalates |
| WF65 Campaign closeout and lessons learned / CampaignService / R2 | Campaign ending/cancellation → reconcile tasks, assets, publishing/other receipts, costs, leads → outcome review → retained obligations and learning proposal → accepted close | E06/E20/E21/E23/E38/WF11. Export is not publication; ambiguous effects or unsettled obligations remain visible; results distinguish observed/estimated/manual; human reviewed learning |
| WF66 Marketing measurement operations and data quality / MarketingPerformanceService / R2 | Governed taxonomy/source contract → mapping and tag validation → observation import → dedupe/reconcile → data-quality issue or accepted metrics → report lineage | E20/E21/E16/E26/WF11. UTM/QR naming, idempotent source/event keys, attribution caveats, missing/stale vs zero, currency and time window, metric formula version, source changes and correction audit |
| WF67 Localization and regional release / Creative & DAM / R2 | Approved source → locale/market translation request → terminology/claim/rights/layout checks → qualified local review → exact translated asset approval → release or blocked | E12/E13/E14/E40/WF06/WF45. RTL, Arabic/English and other locale typography, local product availability, disclaimers and source changes; no inherited source approval on translation |
| WF68 Customer education and lifecycle marketing / Email & Messaging / R4 | Authorized customer lifecycle signal → segment/eligibility and education need → approved customer journey/content → outcome/feedback → retention/expansion handoff | E29/E30/E09/E35/WF26/WF17/WF35. Separate customer of tenant from OS onboarding (WF41); suppression, frequency/conflicting messages, service vs promotion purpose, human sales/support routing; no sending outside channel gates |

### 4.1 Go-to-market, field and sales operations

Launch readiness includes validated product positioning, segment/persona/use case, competitor differentiation, market/territory rights, source label/claims, availability and stock timestamp, pricing/offer validity, customer and partner training, approved collateral, web/email/paid/field/event plan, lead owner and follow-up agreement, customer support readiness, budget and measurement. Marketing requests an ERP/PIM freshness confirmation; if unknown, pause affected promises. Sample distribution remains E45 with regulated handling, traceability and recall; no stock mutation in marketing. A launch can be partially ready by market with explicit blocked dependencies, never a misleading global GO.

Lead lifecycle definitions are configured with sales: inquiry → eligible → marketing-qualified (MQL) → sales-accepted (SAL) → sales-qualified (SQL) → opportunity → won/lost/recycled/disqualified. Optional stages and reason codes are tenant-specific and mapped to CRM, not imposed as universal. Lead source, permission, dedupe/account matching, score model revision and evidence, territory, current owner, working-time SLA and assignment receipt are pinned. Sales feedback is an authoritative acknowledgment or reason; rejected/duplicate/suppressed contacts never receive automatic outreach. Opportunity and revenue metrics are sourced from CRM/finance. Support account plans and account-level engagement only from permitted data; no sensitive profiling or scraping personal contacts. Record sales enablement requests, approved material distribution, expiry/recall and adoption feedback.

### 4.2 Budget, procurement and partner operations

E38 records planned/allocated, approved, reserved/committed, invoiced, paid, credited, cancelled, forecast and actual as distinct measures. Define outstanding commitment and available-to-commit without double counting invoices against POs. Keep vendor IDs, quotes, contracts, SOW/milestones, procurement and finance references, tax/currency and evidence timestamps. Vendor comparison uses documented criteria, conflict-of-interest disclosure and human selection. Enforce separation between requester, finance approver, delivery acceptor and finance reconciler as required. No external PO creation, payment, accounting write or vendor notification without an independently authorized connector. Partial deliveries, amended PO, split invoices, late charges, cancellation, credits, disputed invoices and unmatched records create reconciliation tasks. Agency timesheets and SLA/rating evidence inform renewal decisions but do not become payroll or HR performance authority.

Supplier programs and sponsorships include shared budgets, fund allocation/eligibility, co-brand review, logo rights, contractual deliverables and evidence, claims deadlines, approved reimbursement submission packages, dispute/short-payment/expiry handling, and verified settlement. Prevent overlapping claim of the same eligible expense. Distributor agreements and territory/product authority remain external. For professional engagements (E46/WF52), require industry-specific eligibility, documented purpose, appropriate compensation review, conflicts and disclosure drafts; qualified human reviewer retains authority.

### 4.3 Digital, editorial and channel operations

Website: own page/content register referencing existing CMS, URLs, audience, product/claim owner, locale, last review and expiry; verify eligible property. Monitor accessible pages, broken links, redirects, indexing status, sitemap, structured data, page performance, accessibility, outdated offers and form/consent/CRM path. Propose work ticket and staging patch with exact diff, owner, approval and rollback plan; verify readback and post-change evidence. Content SEO includes search intent, briefs, topic clusters, internal-link suggestions and localization; never promise rankings or claim indexed equals ranked. E34 remains search/discovery owner, WF32 remains marketing landing/form owner; no second CMS.

Paid media: normalize account/campaign/ad set/creative identifiers, spend vs approved plan, budget pacing, impression/click/conversion source definitions, frequency/saturation, creative fatigue hypotheses, search term/placement observations and lead quality. Explain confidence and attribution windows, flag insufficient data, compare alternatives and expected impact, review with finance and channel owner. A/B/holdout assignments and outcome analysis stay E22. Read-only observation/proposals may arrive earlier, but actual spend/targeting/changes are WF34 R5 and explicit provider approval. No inferred provider capability or automatically changed bids.

Content operations: rolling editorial calendar with themes, content pillars, recurring series, audience journey stage, channel requirements, dependencies, seasonal/sensitive days, approved source inventory, production queue, localization, proofing, metadata, versioned variants and retirement. Preserve rights/usage license by market, medium, purpose and expiry, AI source/derivative lineage and where-used. Edits, resized placements, translated claims and partner co-branded materials require the applicable review. Print proof records dimensions, safe area/bleed, fonts/license, color/profile, finishing and vendor proof/receipt; no claim of print readiness without verified output. QR destination and expiry, links and disclaimers must be checked. DAM records distribution and withdrawal acknowledgments, not speculative recall completion.

Channel preflight joins existing approval, consent, brand/claims, budget, destination, link/UTM, media-format, accessibility, locale, time zone, offer validity, frequency and suppression checks. Email and messaging require sender/domain capability, template, rendering, links, suppression and provider policy checks; test-recipient or fixture mode is clearly labelled; no customer send on pilot. Live email deliverability monitoring, bounce/complaint/unsubscribe processing and provider-specific reputation/rate policy remain E31/WF18. Social/community handles comments/DMs, review-source triage, response templates, routing and SLA. Crisis/public correction remains WF10/WF39. Customer journeys enforce contact pressure across channels, dedupe conflicting messages and separate service notices from promotion; no reuse of one purpose's consent for another.

### 4.4 Events, communications and customer lifecycle

Extend WF49 with before/during/after checklist: event objective, format, target audience, agenda, location/vendor, budget and commitments, speaker approvals/releases, invitation eligibility, registration/confirmation, capacity/waitlist, accessibility/dietary needs handled minimally, staff and booth shifts, demos/logistics, safety and contingency, attendance and lead-capture rights, sponsor commitments, feedback, follow-up task ownership, CRM acknowledgment and outcome review. Event capture is not automatic marketing consent. Track actual attendance separately from registrations/scans; use configurable 30/60/90-day outcome review and distinguish direct from influenced pipeline. Virtual events need rehearsal, recording rights, approved on-demand versions and accessibility. Post-event content repurposing uses WF60 and rights. Event cancellation or venue change creates replan/notification proposals, vendor reconciliation and a revised approval.

Corporate communication covers PR, media inquiries, journalist/analyst lists from permitted sources, executive thought leadership, embargo, spokesperson, internal updates, employer brand and sponsorship. Internal messages use HR-approved audience projections and no disclosure of confidential personnel data. Feedback and audience insight (WF38) have clear research purpose, sampling/method limits, themes, action owner and follow-up evidence; close the loop rather than collecting data indefinitely. WF68 uses consented lifecycle triggers for onboarding, training, customer education, webinars, adoption, renewal preparation, cross-sell/upsell and win-back; support/service complaints route to CRM/support, and service-level decisions remain outside marketing. Use approved product educational content and separate human advice from promotional material. WF26 retains loyalty/reward financial authority and WF41 remains onboarding of the OS itself.

### 4.5 Measurement and data quality

Use a versioned campaign taxonomy (stable campaign ID, program, brand, product, geography, channel, audience, creative and tactic), canonical source mappings and governed UTM/QR conventions. Taxonomy changes have compatibility mapping; no PII, secrets or sensitive identifiers in tracking URLs. Test links and conversion events before release. Metric dictionary: owner, source, formula, denominator, unit/currency, grain, timezone, interval, attribution/window, freshness threshold, known limitations and version. Separate raw observed evidence from modeled/influenced results and human manual observations. Reconcile CRM/finance and channel data with exact event/source IDs; duplicate, late, missing and corrected events, account mismatches and partial imports remain visible. Zero is a verified zero, not a missing feed. Detect anomaly with context/coverage/minimum sample; a signal creates a review task, not an automatic causal assertion. Record report snapshot, formula and source revisions, row limits, recipient scope, redaction and reauthorization on scheduled delivery. Reports include spend, pipeline/revenue, leads/acceptance, outcome quality, operations SLA and rework, brand/rights compliance exceptions and learning. Avoid double counting attribution, ROAS or sourced vs influenced revenue. Provide observed, modeled, synthetic, manual, stale and unavailable labels.

### 4.6 Quality, safety and continuity

E26/E19 hold operational incidents; E37 coordinates corrective actions and E23 reviewed learning. Record discovery time, severity, affected campaigns/assets/data, containment, root cause, correction, preventive action, owner/due date and independent effectiveness evidence. A qualified QMS owner controls regulated nonconformity records; the OS links evidence/acknowledgment rather than certifying ISO compliance. Unresolved high risk cannot be hidden by closing a marketing task.

For regulated packs, any potential adverse experience, product-quality complaint, misuse or safety concern captured through approved marketing surfaces is routed to the designated safety/quality owner under a tenant-validated protocol. Preserve original restricted source and receipt time, collect only minimum permitted information, never diagnose, determine causality, declare reportability, alter evidence or ask for unnecessary medical data. No automatic regulatory report or public reply. Escalate missing acknowledgment under qualified local policy, record actual hand-off, restrict visibility/exports and prevent use in marketing audiences or training. Critical safety/security escalations cannot be muted. Ordinary customer complaints remain E18/E35; cross-link without duplicate case queues.

For operational continuity, use existing incident and workflow owners: staff leave/offboarding, role revocation, expired approvals, conflicting deadlines, stock unavailability, vendor delay, broken page, provider outage, unknown dispatch, lost access or budget deficit. Contain only authorized actions, revalidate dependencies, route owner and alternative, require new approval when scope changes, keep prior history. Freeze external actions when permissions, data rights, claims, budget or execution state are uncertain. Manual fallback is explicit evidence, not automated confirmation.

## 5. Required depth on existing workflow families (no new IDs)

- WF04/WF05/WF51: hierarchy and forecast, campaign brief templates, channel mix, objective targets, calendar collisions and launch/close dependencies.
- WF42/WF54: one recurring operating cadence, work inbox, task/capacity/delegation and exception coverage; no schedule-generated duplicate task.
- WF44/WF50: brand/product/market context resolution, change impact, localization and human calibration. Maintain approved source and effective revision.
- WF06/WF07/WF19/WF45/WF46/WF48/WF53: proofing rounds, version diff and review comments, accessibility, rights, print proofs, source/export separation, distributed asset recall and expiration. Exact scope still authoritative.
- WF08/WF09/WF10/WF17/WF18/WF35: channel preflight, pressure caps, approval expiry, sender/provider health, valid receipt and escalation. No new send routes.
- WF13/WF15/WF36: governed integration/monitor health, freshness, quota/error triage, renewal and read-only alternatives. No arbitrary acquisition or egress.
- WF25/WF40/WF52: lifecycle and readiness, sales kits and training, regional/supplier eligibility, sponsorship/engagement obligations and finance review.
- WF32/WF33/WF34/WF37/WF38: website maintenance, lead feedback, read-only performance, voice of customer actions and uncertainty; do not lower release gates.
- WF26/WF41/WF49: customer lifecycle and event follow-through; distinguish marketing customer vs OS tenant and event attendee vs consented contact.
- WF11/WF31: accepted feedback and outcome-based learning, golden-set regressions and human promotion; distinguish process defect from AI skill release.

## 6. Acceptance and operating scorecard

Every workflow is accepted by an independent operator in at least one permitted end-to-end journey and corresponding negative/recovery cases. For registered targets use source, input, expected output, owner, permission, approval scope, evidence IDs, version and observed result. Never replace tests or independent acceptance with blueprint labels. Include at minimum:

| Scenario | Must observe |
|---|---|
| Intake / capacity | Duplicate prevented; incomplete request held; assignment to absent or unauthorized human/agent denied; dependency/overdue escalated; restart resumes once |
| Campaign / launch | Concurrent projects create conflict; expired claim/stock/rights/approval blocks relevant launch; changed source requires review; simulated/export receipt not actual publish |
| Finance | Overbudget and foreign-tenant requests rejected; split delivery/credit/partial invoice not double counted; approval independent; external PO/payment not emitted |
| Lead / event | Duplicates and consent mismatches denied; account/territory owner; CRM ack distinct from attempted handoff; overdue acceptance routed; cancellation and follow-up retained |
| Website / paid / content | Foreign domain and unapproved change denied; missing observations not zero; stale offer/derivative rights trigger review; read-only ad recommendation cannot spend |
| Locale / claims / safety | Translation cannot inherit approval; missing medical/qualified reviewer blocks release; potential complaint reaches restricted queue without leaking source; missing safety acknowledgment escalates |
| Customer / communications | Internal audience not public; suppressed contact cannot enter campaign; separate service/promotion purpose; no external effect when provider unavailable |
| Data / quality / closeout | Late/duplicate data and corrected metric auditable; formula/currency/source traced; unresolved incident/uncertain receipt remains open; ineffective correction reopens; no auto skill promotion |
| Tenant / operations | Two tenants and brand partitions; revoked permissions; export and search isolation; concurrent updates, outbox dedup, expiry, worker crash, time zone and restore |
 
Operational scorecard definitions are tenant-configurable, with source/denominator and review cadence: request completion and SLA compliance, on-time launches, backlog/WIP age, first-pass acceptance and rework, approval cycle time, asset reuse/expiry adherence, spend variance and committed forecast, event attendance and sales acceptance, speed-to-lead, MQL/SAL/SQL conversion, attributable vs influenced revenue, customer journey progression, source coverage and freshness, incident containment/closure and AI quality/cost/timeliness. No universal targets are invented. Show uncertainty/sample limitations. Prefer actionable exception counts with an owner over vanity metrics.

Illustrative acceptance journeys: (1) supplier product launch → sales enablement → event → consented lead → CRM acknowledgment → finance/pipeline review; (2) website page update → localized collateral → claims review → approved export → verified receipt; (3) three overlapping campaigns → priority/capacity conflict → budget change → independent approval → closeout; (4) complaint received → restricted human acknowledgment → containment → verified corrective action. Every journey uses the same approval, workflow, incident, consent, audit and finance owners.

## 7. Post-pilot sequence and release constraints

This sequence refines v2.3 section 6 without altering the five-day pilot go/no-go. It is a dependency order, not a commitment that every feature fits in one week. No release gate is lowered.

| Wave | Priority and exact scope | Acceptance boundary |
|---|---|---|
| A — Operating foundation (first after pilot) | E37 + WF54; WF42 daily cadence; WF44 context; E38/WF51 plan hierarchy and internal allocation; WF63 internal quality triage | Task/approval/workload/finance references and two-tenant negative tests; deterministic fixture and manual work first |
| B — Campaign delivery | WF55 readiness; WF56 internal procurement preparation/reconciliation; WF65 closeout; E40/E41/WF45/WF46; WF50/WF60/WF67; WF49 event depth and WF62 internal comms | Approved source and output evidence, independent reviews, manual/export-only external boundary; regulated reviewers and safety routing WF64 before regulated channel activation |
| C — Intelligence and revenue | E44 trend/competitor, WF66 measurement, WF59 read-only paid insights, WF57/58/61/68 after authorized CRM/web/product/consent sources | Source quality, exact tenant grants, no actual spend/write unless existing release gates authorize it |
| D — Advanced channel delivery | E42/E43/E45/E46, WF25/WF40/WF52/WF53, localization, adoption/retention depth and controlled experiments | Provider, rights, finance, regional/legal and independent production acceptance; paid/messaging activation only through R5 |

A later tranche should cite exact IDs, reuse map, source-of-truth contracts, migration/RLS plan, API/BFF/permission changes if needed, UI surface, test matrix, quality and release acceptance. Keep separate branches, additive inventories and feature flags. Update existing state/blocker only after actual validation; do not mark PARTIAL or VERIFIED_IMPLEMENTED just because the document or UI exists.

## 8. Scope boundaries and reference notes

This review used the repository's v2.1 consolidated architecture, v2.2 gap register, v2.3 amendment, registry and launch plan. External practice references informed the operational design, not a legal/compliance opinion or permission to activate providers:

- GitLab Marketing Operations handbook (service requests, campaign taxonomy, lead routing/SLA): https://handbook.gitlab.com/handbook/marketing/marketing-operations/
- Salesforce Marketing Planning and Operations (hierarchy/programs/tactics): https://trailhead.salesforce.com/content/learn/modules/marketing-planning-and-operations-quick-look/get-to-know-marketing-planning-and-operations
- Google Analytics custom campaign URLs (tracking conventions): https://support.google.com/analytics/answer/10917952?hl=en
- Google Search Console page indexing and URL inspection (website maintenance): https://support.google.com/webmasters/answer/7440203?hl=en and https://support.google.com/webmasters/answer/9012289/
- Gmail sender guidelines (deliverability and unsubscribe operations): https://support.google.com/mail/answer/81126
- Cvent trade show checklist and GitLab events handbook (post-event follow-through): https://www.cvent.com/en/blog/events/trade-show-checklist and https://gitlab.com/gitlab-com/content-sites/handbook/-/blob/e0335531781e10d7db70e917fdd8b3b31eaf81bf/content/handbook/marketing/events/_index.md
- FDA medical-device reporting information (why safety intake needs dedicated human routing): https://www.fda.gov/medical-devices/medical-device-safety/medical-device-reporting-mdr-how-report-medical-device-problems

Provider policies, local regulations, QMS and human roles must be verified and versioned by qualified owners at implementation; the above references are design inputs only. The blueprint is not proof of complete coverage of every future industry, nor of actual operational readiness.
