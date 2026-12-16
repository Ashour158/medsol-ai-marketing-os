/**
 * Master Blueprint v3.0 target-state register; the prose specification is the single document docs/blueprint-v2/MASTER_BLUEPRINT.md.
 * This register is the canonical reference: new capabilities are added here first.
 * Declarative classification only: NOTHING here registers executable agents,
 * exposes external network connectors, approves actions, or creates database owners.
 * Scope revision 2026-11-26 reconciles merged T1 adoption and durable workflows.
 * Partial means internal simulated or limited governance only,
 * NEVER permission to send or a production-ready customer capability.
 */
export type TargetRelease='R0'|'R1'|'R2'|'R3'|'R4'|'R5'|'R6'|'R7';
export type TargetState='NOT_IMPLEMENTED'|'DRAFT_ONLY'|'PARTIAL'|'BUILT_AWAITING_ACCEPTANCE'|'VERIFIED_IMPLEMENTED'|'DEFERRED'|'BLOCKED_EXTERNAL';
/** Part XVII (XVII.12): `deferred` carries the reason and the review date together, so a row that is not deferred
 * cannot hold a stray reason and the pair cannot drift apart. A deferred row keeps its id and its owner: deferral is
 * neither a deletion nor a promotion. */
export type TargetDomain={id:string;name:string;owner:string;release:TargetRelease;state:TargetState;goal?:string;blocker?:string;
 deferred?:{reason:string;reviewDate:string}};
export type TargetAlias={id:string;name:string;canonicalAgentId:string;state:'COGNITIVE_ALIAS_TARGET'|'PERSONA_ALIAS_TARGET'};
export const TARGET_ENGINES = [
  {
    "id": "E01",
    "name": "Business Discovery",
    "goal": "E01 Business profile intake; v2.3: guided company setup producing the versioned marketing context (WF44); v2.4: WF44 scoped source and effective revision resolution, change-impact review; v2.5: guided tenant/industry/department setup and master data authority",
    "release": "R1",
    "owner": "Business & Brand Knowledge",
    "state": "PARTIAL",
    "blocker": "Merged structured reviewed manual-source business-profile intake; authorized website/document extraction, authoritative revision selection and independent acceptance remain. Close-out Y5 (30 Nov 2026): delivered authorized pasted text or reviewed knowledge-document context proposal with provenance. Remaining: authorized website extraction and source authority verification. Part XV A4: authoritative revision selection — the most recently independently reviewed, unexpired business-profile revision is marked current; older reviewed revisions are marked superseded and no longer reach agents. Source authority stays unverified (profileAuthoritative:false). Remaining: authorized website extraction, source authority verification and independent acceptance."
  },
  {
    "id": "E02",
    "name": "Brand Knowledge",
    "goal": "Versioned brand definitions and governed claims; v2.3: brand builder, structured voice/tone/character profile and voice scoring (WF50); v2.4: WF44/WF50 brand/market overlay, localization glossary and contextual impact; v2.5: brand calibration with approved example pairs, glossary and conflict resolution",
    "release": "R1",
    "owner": "BrandMasterRevision",
    "state": "BUILT_AWAITING_ACCEPTANCE",
    "blocker": "Tenant and brand entities plus approved tenant rule revisions; no brand-specific policy and claim-lineage completeness. Close-out Z6b (30 Nov 2026): delivered brand-specific governed policies and exact links between claims, reviewed source evidence and policy revisions. Remaining: independent acceptance."
  },
  {
    "id": "E03",
    "name": "Market Research",
    "goal": "Source-backed market studies, reviewed exact-topic/sector watchlists, evidence-change alerts and permissioned source acquisition; v2.5: competitor profiles, market/product/price/ad/website/event intelligence and research methods (WF77)",
    "release": "R4",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "blocker": "Persistent exact-topic watches and opt-in worker evaluation exist; permitted source import is quarantined; external acquisition and independent corroboration remain"
  },
  {
    "id": "E04",
    "name": "Audience Intelligence",
    "goal": "Synthetic-to-real audience intelligence, scoped contact lifecycle, purpose and segment evidence; v2.3: persona and customer-journey maps used by drafting agents; v2.4: permitted account plans, buying group and lifecycle segments; no sensitive profiling; v2.5: scope-bound audience/targeting and ad exclusions",
    "release": "R2",
    "owner": "Audience & Consent",
    "state": "PARTIAL",
    "blocker": "Synthetic audience and consent owner exists; real contact and segmentation authority remains gated"
  },
  {
    "id": "E05",
    "name": "Knowledge Retrieval",
    "goal": "Tenant scoped evidence pack with hybrid retrieval; v2.5: document revision ingestion, licensed teaching corpora, source conflicts and exact citations (WF71/WF78/WF84)",
    "release": "R3",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "blocker": "Bounded local sparse-vector/lexical hybrid ranking, tenant ACL and source evidence; external model and independent acceptance remain."
  },
  {
    "id": "E06",
    "name": "Campaign Strategy",
    "goal": "Campaign lifecycle plan and strategy; v2.4: program/campaign/tactic hierarchy, launch readiness and closeout (WF55/WF65); v2.5: advertising strategy, scenario/decision register and media planning with existing finance gates",
    "release": "R2",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "blocker": "Basic campaign status and objective exist, not full strategy plan Close-out round 2 (30 Nov 2026, in-house): delivered the full campaign strategy plan, one per campaign, stored and approved by the governed-profile owner (kind CAMPAIGN_STRATEGY). Versioned drafts with optimistic locking; a newer draft supersedes an unapproved one, and the approved plan stays in force until a newer version is approved. Edit needs campaign:edit; approval needs campaign:approve and someone other than the author. The plan holds a program, positioning, audiences with insights, key messages with proof points, a tactic hierarchy (channel, objective, dates, planned budget, KPI target), BASE/UPSIDE/DOWNSIDE scenarios with assumptions and probabilities, a decision register (options, choice, rationale) and risks. The media plan per channel, the planning window and the KPI list are derived, never stored, so they cannot drift. Readiness checks (budget within cap, proof points, downside scenario, recorded decisions) must pass before review. Planned amounts only; no spend. Shown in Plans and budget. Remaining: independent acceptance. Lifecycle wiring (30 Nov 2026): every campaign phase has entry gates enforced by CampaignService.transition (an approved budget line and a KPI target before production, copy before review, a scheduled post that is not cancelled, blocked, failed or unresolved before live, a reviewed result before analysis, an accepted close-out before learned; approved strategy plan advisory before approval), a next action per status, GET campaigns/:id/phase, a stage board showing the checklist with fix links, and campaign.status_changed inbox notifications naming the next step. Gates check that records exist, not their approval, except close-out. Portfolio (30 Nov 2026): GET campaigns/portfolio returns the whole board in one read: each campaign phase and gated moves, approved budget against committed and invoiced spend (single currency, never converted), reported leads, spend per lead and reported revenue per spend from reviewed observations only (NO_DATA never shown as zero; not attribution), board totals, and lessons from accepted close-outs shown on the Strategy page. Approvers see a warning when a campaign has no approved strategy plan. Gate source rows are held FOR SHARE until the transition commits; AuditEvent(organizationId, action, occurredAt) index serves phase-change notifications. Round 3g: Campaign strategy includes planned flights and placements, a dated spending schedule, and simulated cost per KPI. R6g validates close-out evidence independently of the campaign phase. E16 live connectors (2 Dec 2026): Meta and LinkedIn publishing adapters with intent-before-dispatch, single-use OUTCOME_UNKNOWN dispatch and readback verification, behind approval, maker ≠ checker, approved copy and the five-condition live connector gate; off by default. Remaining: provider app review, real-account verification and independent acceptance. R7c leaves signed creative hosting blocked while the provider delivery and approved-byte readback are pending."
  },
  {
    "id": "E07",
    "name": "Editorial Planning",
    "goal": "Versioned editorial calendar linked to approved campaigns and exact creative revisions; v2.4: content pillars, reusable series, cross-channel calendar and evergreen lifecycle (WF60); v2.5: approved creative templates, calendar and production queues",
    "release": "R2",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "blocker": "Canonical approval schedule calendar and conflict-aware advisory slots exist; mutable approved calendar coordination and external publishing remain Close-out round 2 (30 Nov 2026, in-house): delivered coordinated changes to the approved calendar. An approved slot is never edited in place, because its time is part of the exact approval. Moving it requests a new exact approval for the same content, channel, destination and audience at the new time (15-minute boundary, same approval window length), with a recorded reason. One move per slot at a time. A slot whose publication is beyond prepared cannot be moved. When an independent reviewer approves, the old slot is superseded (it leaves the calendar and its preflight refuses it) and its prepared publication is cancelled, all audited in the decision transaction. A rejected move keeps the original slot. The calendar shows moves waiting for approval. Remaining: live channel publishing (bucket B) and independent acceptance."
  },
  {
    "id": "E08",
    "name": "Scheduling Optimizer",
    "goal": "Timing, frequency and provider constraints; v2.4: conflict/frequency/working-time coordination, no unapproved send; v2.5: SLA and schedule constraints, ad pacing proposals",
    "release": "R2",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "blocker": "Bounded conflict analysis and advisory slot suggestions exist; no automatic rescheduling or verified platform timing constraints Close-out round 2 (30 Nov 2026, in-house): delivered automatic rescheduling as governed move requests. One action turns every same-destination spacing conflict in the window into a move request for one side of the pair, to the first free 15-minute slot. Pairs that already have a pending move are skipped, so repeated runs do not pile up requests. Each move still needs an independent approval; nothing is approved or moved automatically. Results are honest per slot (requested, skipped, no free slot, refused). Remaining: verified platform timing rules from live channels (bucket B) and independent acceptance. R6i shows asset names and linked campaign names in calendar conflicts."
  },
  {
    "id": "E09",
    "name": "Commercial Opportunity",
    "goal": "Evidence-graded opportunities and BANT/ICP lead qualification with consent-bound CRM handoff; v2.4: sales alignment, lead acceptance and feedback, customer lifecycle and account plans (WF57/WF68); v2.5: competitive response and authorized CRM lead outcomes",
    "release": "R4",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "blocker": "Immutable synthetic BANT/ICP review and mock CRM protocol; actual lead/CRM authority remains. E16 live connectors (2 Dec 2026): read-only HubSpot contacts and deals by campaign code, recorded quarantined for independent review, no currency conversion. Remaining: private-app scopes, real-account verification and lead-qualification provenance."
  },
  {
    "id": "E10",
    "name": "Copywriting",
    "goal": "Versioned copy variants and approvals; v2.4: approved-source repurposing, recurring content and localized variants (WF60/WF67); v2.5: approved prompt/example calibration, variant comparison and acceptance",
    "release": "R2",
    "owner": "Creative & DAM",
    "state": "PARTIAL",
    "blocker": "Stored layered title/body variants; standalone copy variant lifecycle and approvals remain. Close-out Y1 (30 Nov 2026): delivered standalone campaign copy variants with version-bound independent review and retirement. Remaining: verified E22 experiment reference and comparative acceptance; independent acceptance."
  },
  {
    "id": "E11",
    "name": "Creative Production",
    "goal": "Editable layered designs, deterministic renders, rendition lineage, multimedia jobs and rights; v2.5: editable template qualification, creative resource bank and renderer tests (WF81/WF82)",
    "release": "R2",
    "owner": "Creative & DAM",
    "state": "PARTIAL",
    "blocker": "Persistent layered source, deterministic SVG, derived PNG lineage, byte verification and independent comparison review exist; production release, multiformat and external editor remain Close-out M1 (29 Nov 2026, fully in-house: no new packages, no external code; server Chromium driven by our own DevTools client, system ffmpeg): delivered multiformat motion output (16:9, 9:16, 1:1) from one approved storyboard as new DAM revisions with lineage and rights expiry carried from images, consent and music. Remaining: production release, external editor hand-off and independent acceptance."
  },
  {
    "id": "E12",
    "name": "Localization",
    "goal": "Approved copy derivatives for language and locale; v2.4: translation requests, glossary, translation memory, local review and regional release (WF67); v2.5: locale/RTL templates and approved translation reference",
    "release": "R2",
    "owner": "Creative & DAM",
    "state": "BUILT_AWAITING_ACCEPTANCE",
    "blocker": "Versioned locale drafts and Arabic RTL rendering merged; independent translation validation, provider rendition and release approval remain Close-out Y1 (30 Nov 2026): delivered independent exact translation review with glossary and locale direction. Remaining: translation memory and native localized rendition QA; independent acceptance. Close-out Z1 (29 Nov 2026, in-house, no new packages): delivered rendered localization for motion: per-language versions of one storyboard (text and captions only; scenes, timing and images shared), all reviewed in one approval, each checked for reading time and rendered with text-fit QA and RTL layout. Remaining: translation memory and independent acceptance. Close-out Z6b (30 Nov 2026): delivered reviewed translation memory pairs pinned to exact approved localizations and current source rights. Remaining: independent acceptance."
  },
  {
    "id": "E13",
    "name": "Content Quality",
    "goal": "Factual, accessibility, rights and brand QA; v2.3: brand-voice scoring and accessibility checks (contrast, alt text, captions); v2.4: preflight QA, link/QR/locale/accessibility and versioned proofing; v2.5: user-configurable step acceptance contracts, hard checks, proofing and revision diff (WF80)",
    "release": "R2",
    "owner": "BrandMasterService",
    "state": "BUILT_AWAITING_ACCEPTANCE",
    "blocker": "Part XV R8 (7 Dec 2026): grounded citations — every claim-like sentence in a campaign draft is cited to the approved claim, strategy message or objective it uses (claims first), with a grounding summary; uncited claims stay BLOCKERs. Stored revision-bound brand-policy advisory checks phrases, disclaimers, accents and contrast; independent factual, accessibility, translation and rights validation remain Close-out Y1 (30 Nov 2026): delivered stored advisory factual, contrast, alt text, link and source-rights checks. Remaining: asset-wide attachment guard and qualified independent acceptance; independent acceptance. Close-out Z3 (29 Nov 2026, in-house): delivered the asset-wide attachment guard: an expired, withdrawn or review-flagged right blocks every revision of the asset at every release path. Remaining: qualified independent acceptance."
  },
  {
    "id": "E14",
    "name": "Digital Asset Management",
    "goal": "Versioned asset, source, license, editable layers, render provenance and rendition; v2.4: asset source/derivative lineage, use and expiry, print proof and distributed recall; v2.5: document file lifecycle, rights/purpose, examples, resource discovery and template/version/delivery lineage",
    "release": "R1",
    "owner": "Creative & DAM",
    "state": "PARTIAL",
    "blocker": "Immutable DAM, verified derived PNG, timed motion storyboard and independent scene comparison; persistent video byte-readback candidate and production release remain."
  },
  {
    "id": "E15",
    "name": "Publishing",
    "goal": "Idempotent approved social publish and reconciliation; v2.4: channel preflight, exact release/receipt and exception coordination; v2.5: approved external release remains canonical, ad intent reconciles via WF34",
    "release": "R2",
    "owner": "Social & Community",
    "state": "PARTIAL",
    "blocker": "Canonical publication intent, governed sandbox and 12 mock provider scenarios exist; no live delivery Next step: owner names approved live channels (EXTERNAL_EFFECTS, deferred), then independent acceptance. R6g binds sandbox publications to the approved campaign copy and checks its version during preflight. E16 live connectors (2 Dec 2026): Meta and LinkedIn publishing adapters with intent-before-dispatch, single-use OUTCOME_UNKNOWN dispatch and readback verification, behind approval, maker ≠ checker, approved copy and the five-condition live connector gate; off by default. Remaining: provider app review, real-account verification and independent acceptance. R7c persists Published (verified) only after a matching provider post and account readback. Signed media and byte digest verification remain open. R7b displays the publication preflight response on publication detail. Provider execution remains disabled in the pilot."
  },
  {
    "id": "E16",
    "name": "Platform Connectors",
    "goal": "Capability scoped official integration hub; v2.4: connector freshness, capability and outage/change handling; v2.5: verified connector capabilities, staged master data mapping and rights-aware asset connector",
    "release": "R2",
    "owner": "Integration Hub",
    "state": "PARTIAL",
    "blocker": "Integration registry, OAuth custody and observation evidence exist; no verified customer binding or live adapters Next step: owner names approved integrations (EXTERNAL_EFFECTS, deferred), then independent acceptance. E16 live connectors (2 Dec 2026): Meta and LinkedIn publishing adapters with intent-before-dispatch, single-use OUTCOME_UNKNOWN dispatch and readback verification, behind approval, maker ≠ checker, approved copy and the five-condition live connector gate; off by default. Remaining: provider app review, real-account verification and independent acceptance."
  },
  {
    "id": "E17",
    "name": "Social Listening",
    "goal": "Permissioned social listening, normalized inbound event fixtures, deduplication and case intake; v2.4: review/inquiry monitoring and permitted triage; v2.5: competitor and observable ad monitoring under permitted source scope",
    "release": "R2",
    "owner": "Social & Community",
    "state": "PARTIAL",
    "blocker": "Synthetic discussion triage and durable case intake exist; authorized provider inbox/listening acquisition and verified receipts remain E16 live connectors (2 Dec 2026): read-only Meta page comments and mentions reader feeding discussion triage; off by default. Remaining: case retention decision, provider app review and real-account verification. R7c accepts Meta discussions only from observed brand accounts and expires the provider reference on the existing sweep. Provider account approval and hosted verification remain."
  },
  {
    "id": "E18",
    "name": "Community Management",
    "goal": "Durable community case routing, assignment, independent closure, reopen and reply receipts; v2.4: ordinary community cases and restricted potential safety/product complaint escalation (WF64); v2.5: collaboration and restricted case routing, independent closure",
    "release": "R2",
    "owner": "Social & Community",
    "state": "PARTIAL",
    "blocker": "Durable internal case lifecycle, exact-round independent review, risk-prioritized queue and worker SLA escalation exist; authorized provider inbox/replies and professional credential verification remain"
  },
  {
    "id": "E19",
    "name": "Reputation & Crisis",
    "goal": "Risk-prioritized crisis case lifecycle, specialist decisions, escalation and response reconciliation; v2.4: containment, continuity and approved public corrections; v2.5: emergency stop and safety/incident escalation, no blind retries",
    "release": "R2",
    "owner": "Social & Community",
    "state": "PARTIAL",
    "blocker": "Exact-round independent internal decisions, exact escalation counts and once-per-cycle opt-in SLA escalation exist; professional credentials and real crisis response remain unverified"
  },
  {
    "id": "E20",
    "name": "Analytics",
    "goal": "Source reconciled funnel and same-currency reported monetary metrics with exportable evidence; v2.3: KPI targets and plan-vs-actual (WF51); v2.4: metric/source dictionary, taxonomy, spend pacing, closeout and data-quality reconciliation (WF59/WF66); v2.5: advertising and workforce performance, governed user KPI/report definitions (WF75)",
    "release": "R2",
    "owner": "MarketingPerformanceService",
    "state": "PARTIAL",
    "blocker": "Same-source funnel and currency evidence/export; verified provider and finance source authority remain. E16 live connectors (2 Dec 2026): read-only GA4, HubSpot, Google Ads and Meta Ads measurement sync matched by campaign code, recorded quarantined for independent review, no currency conversion; ad spend writes stay off. Remaining: developer token/app review, OAuth refresh and real-account verification."
  },
  {
    "id": "E21",
    "name": "Attribution",
    "goal": "Conversion and CRM/finance attribution with explicit source lineage, currency and caveats; v2.4: CRM/finance attribution lineage and observed vs influenced outcomes; v2.5: ad conversion and finance attribution, denominators and uncertainty",
    "release": "R4",
    "owner": "MarketingPerformanceService",
    "state": "PARTIAL",
    "blocker": "Reported metrics, synthetic CRM and independent qualification; no causal or actual financial reconciliation. Next step: owner names sources of record for CRM and finance (EXTERNAL_EFFECTS, deferred), then independent acceptance. Audit (6 Dec 2026): there is no attribution model; commercial metric calculation reconciles reported figures only. Part XV: attribution rule (last touch, first touch or linear, with a 1-365 day window) chosen in Settings → Growth and shown on every revenue figure; credits per lead sum to one."
  },
  {
    "id": "E22",
    "name": "Experimentation",
    "goal": "Controlled experiments and holdout assignment; v2.4: paid and website experiment proposals with controlled evidence; v2.5: experiment library, ad and agent qualification benchmarks with separate eval corpora",
    "release": "R4",
    "owner": "MarketingPerformanceService",
    "state": "PARTIAL",
    "blocker": "PR 137 merged: fixed assignments, exact approved forms, contamination checks, recorded mock outcomes; live assignment/outcome authority absent. Next step: owner approves live experiment assignment (EXTERNAL_EFFECTS, deferred), then independent acceptance."
  },
  {
    "id": "E23",
    "name": "Learning & Optimization",
    "goal": "Versioned evaluated skill changes and rollbacks; v2.4: reviewed campaign lessons, correction outcomes and skills feedback (WF63/WF65); v2.5: approved example teaching, prompt and skill release, benchmark and reviewed corrections",
    "release": "R3",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "blocker": "Close-out R3H (30 Nov 2026): delivered fixed regression tests on reviewed proposals, tenant canaries for existing canonical capabilities and independent promotion after passing local runtime evaluations. A safety failure can remove the rollout pin and restore a still-current predecessor. Promotion records an evidence and dispatch-policy change for the same built-in implementation. Part XV R8 (7 Dec 2026): results → strategy proposal: real (non-simulated) leads per channel from the revenue brief propose a budget rebalance inside the same total, saved only as a governed CAMPAIGN_STRATEGY draft that another person approves; never applied automatically. Remaining: new executable skill or prompt releases, model training, quality benchmarking and independent acceptance. Part XV C9b (8 Dec 2026): fixed output-quality benchmark OUTPUT_QUALITY_V1 (three briefs, five deterministic checks) runs at evaluation; release approval requires a passed benchmark that does not regress against the last approved release of the same agent skill; modelQualityEvaluated stays false. Remaining: new executable skill or prompt releases, model training and independent acceptance."
  },
  {
    "id": "E24",
    "name": "Workflow Orchestration",
    "goal": "Versioned durable workflow and human tasks; v2.4: durable service work, recurring occurrences, dependencies and exception recovery; v2.5: user-designed workflow graph, versioned SLA, configuration packages, chat-to-task and controlled intervention",
    "release": "R3",
    "owner": "MarketingWorkflowService",
    "state": "PARTIAL",
    "blocker": "Bounded authored signed offline DAG with persisted execution, human gates; general executable orchestration remains. Close-out K9 (30 Nov 2026): delivered Workflow Studio, Blueprint Studio, agent teams and supervised run controls on the signed offline DAG. Remaining: effectful node types and general orchestration behind release gates. Close-out Z2 (29 Nov 2026, in-house): delivered internal runtime node types in signed releases: SCHEDULE (durable wait, resumed by the opted-in DAG worker), DOMAIN_COMMAND (allowlisted internal commands CREATE_TASK by E37 and NOTIFY_REQUESTER by E24, run atomically in the fenced run transaction on behalf of a requester who must still hold EXECUTE_WORKFLOW) and LOOP_BOUNDED (one internal command over a signed list of at most 20 items). Remaining: MCP/A2A execution (bucket B), compensation/error-handler nodes and independent acceptance. Close-out round 2 (30 Nov 2026, in-house): delivered error-handler and compensation nodes in signed releases. They are attached to the step they guard (by target, never wired into the flow). ERROR_HANDLER runs one allowlisted internal command when a command fails or is refused (the refused command is rolled back to a savepoint) or a review gate is rejected. COMPENSATE undoes a completed internal command when the run fails, is rejected or is terminated: it cancels created tasks unless someone already finished them, and sends a correction for notices. Compensations run in reverse completion order (saga), exactly once per run, audited, inside the tenant only. Authors set these nodes in Workflow Studio. Remaining: MCP/A2A execution (bucket B) and independent acceptance. R8 (7 Dec 2026): campaign run coordinator — per-stage health (stuck, hand-off delayed or failed) with the next action, a portfolio view on the CMO dashboard and stuck-stage notifications to brand-scoped campaign editors (production.stuckAfterHours, default 48); shared campaign memory of approved outputs fed to every pipeline brain run as data. Nothing acts automatically."
  },
  {
    "id": "E25",
    "name": "Approval & Policy",
    "goal": "Deterministic scope, digest, independent human decision and current version/consent checks; v2.4: independent review of exact launch/finance/translated/regulated scope, no authority expansion; v2.5: fine-grained independent approval of exact step, configuration and external effects; hard floor",
    "release": "R1",
    "owner": "ApprovalService",
    "state": "PARTIAL",
    "blocker": "Exact creative/form/qualification/experiment approval evidence; external effects stay blocked. R5b (1 Dec 2026): ordered approval levels (1–5), line-manager routing pinned at request time, and time-boxed approval cover inside the same engine; maker ≠ checker unchanged. Remaining: independent acceptance. R5c: currency-aware budget thresholds (never fewer approvals across currencies); steps pinned to a disabled manager count against the requester's current line manager (audited). R5d uses shared vote eligibility for the waiting-for-me inbox and reports independent decisions per selected record. Hosted acceptance remains. R5g snapshots configured publication, email, budget, pricing and custom moment draft rules from authoritative owners. R6b adds requester, brand and available monetary context, workspace links and bulk confirmation. R6i persists the exact request inputs for simulated email and publication recovery. Independent acceptance remains."
  },
  {
    "id": "E26",
    "name": "Quality & Reliability",
    "goal": "Audit, incident, delivery and observability controls; v2.4: business-process defects, corrective/preventive tasks and independent effectiveness verification (WF63); v2.5: support SLA, acceptance evidence, supervision/recovery and quality diagnostics",
    "release": "R0",
    "owner": "MarketingIncidentResponseService",
    "state": "PARTIAL",
    "blocker": "Internal worker health and incidents; full SRE drills absent Close-out Z8 (29 Nov 2026): delivered SRE drills as repeatable PostgreSQL tests: lease takeover after a crashed worker (stale fencing token refused), outbox redelivery with exactly-once effect through the inbox, a crashed render reclaimed and fenced, and a full backup restored into a fresh database with every FORCE RLS table and migration intact. Remaining: production on-call rota, monitoring integration and independent acceptance. R8 (7 Dec 2026): an operator with operations:manage can replay one acknowledged dead-lettered hand-off with a reason, audited and once only. Round 7d checks registry identifiers against implementation sources for traceability. Round 8 includes the Part XIII and XIV owners (WF92–WF97). Independent acceptance still requires execution evidence. Part XV R8 (7 Dec 2026): AI quality on the CMO dashboard — drafts kept as written, edited (VoiceEditEvidence), discarded and acceptance rate per source (template and simulated labelled as not AI), plus brain-run completed vs needed-a-person; recorded figures, no auto-action."
  },
  {
    "id": "E27",
    "name": "Multi-Model Gateway",
    "goal": "Policy aware AI provider routing and billing; v2.5: company-configured model policy, scoped chat/playground budgets and comparisons",
    "release": "R3",
    "owner": "GovernedModelService",
    "state": "PARTIAL",
    "blocker": "Multiple transport contracts and policy routing/reconciliation; no live provider entitlement or settled billing. R5c: AI spend runs per calendar month (rollover audited); stale reservations are released."
  },
  {
    "id": "E28",
    "name": "MCP & Tool Gateway",
    "goal": "Tenant scoped governed MCP and A2A interactions; v2.5: tenant tool/skill manifests, allowed effects and connector resource rights",
    "release": "R3",
    "owner": "AI Operations",
    "state": "PARTIAL",
    "blocker": "Signed MCP/A2A metadata lifecycle, scoped approval; no remote execution or peer interaction. Next step: owner approves remote agent peers (EXTERNAL_EFFECTS, deferred), then independent acceptance."
  },
  {
    "id": "E29",
    "name": "Audience & Consent",
    "goal": "Consent evidence, permanent suppression, purpose-scoped contacts and segments; v2.4: lead and lifecycle purpose, contact pressure and suppression; v2.5: advertising targeting eligibility, consent and suppression",
    "release": "R2",
    "owner": "Audience & Consent",
    "state": "PARTIAL",
    "blocker": "Synthetic consent, hard-bounce/complaint terminal suppression, mock feedback and immutable audience snapshots exist; no real legal consent Next step: legal consent review and an approved email channel (LEGAL and EXTERNAL_EFFECTS, deferred), then independent acceptance."
  },
  {
    "id": "E30",
    "name": "Email & Journey",
    "goal": "Immutable email template, consent-bound audience, journey, delivery intent and mock transport outcomes; v2.4: post-sale customer education, service vs promotion, coordinated journey (WF68); v2.5: scoped user-defined journeys and customer lifecycle",
    "release": "R2",
    "owner": "Email & Messaging",
    "state": "PARTIAL",
    "blocker": "Synthetic no-send journeys and strict mock sender-authentication preflight exist; verified ESP delivery, real DNS and legal consent remain E16 live connectors (2 Dec 2026): SendGrid and Mailgun sending behind approval, consent, suppression and sender preflight, with signed delivery webhooks (ECDSA/HMAC, replay window) feeding suppression; off by default. Remaining: a real recipient and approved-content source, domain authentication, provider webhook setup and real-account verification. R7c prevents synthetic contacts from entering provider dispatch even when live email is enabled. A purpose-bound, non-synthetic address and consent source remains required to enable live sends."
  },
  {
    "id": "E31",
    "name": "Email Delivery & Reputation",
    "goal": "ESP protocol simulation, domain authentication evidence, delivery feedback, bounce/complaint/unsubscribe and reconciliation; v2.4: channel QA and source-backed reputation/deliverability exceptions; v2.5: channel QA and support escalation",
    "release": "R2",
    "owner": "Email & Messaging",
    "state": "PARTIAL",
    "blocker": "Durable synthetic feedback/suppression and mock sender SPF/DKIM/DMARC preflight exist; verified ESP callbacks and deliverability remain E16 live connectors (2 Dec 2026): SendGrid and Mailgun sending behind approval, consent, suppression and sender preflight, with signed delivery webhooks (ECDSA/HMAC, replay window) feeding suppression; off by default. Remaining: a real recipient and approved-content source, domain authentication, provider webhook setup and real-account verification."
  },
  {
    "id": "E32",
    "name": "Brief & Design Coordination",
    "goal": "Brief parsing, approved creative tasks, storyboard and editable layered handoff; v2.4: service catalog brief requirements, revision requests and acceptance; v2.5: typed brief/form builder, templates and example references",
    "release": "R2",
    "owner": "Creative & DAM",
    "state": "PARTIAL",
    "blocker": "Persistent layered title/body/accent, deterministic SVG and derived PNG verification/review exist; multimodal brief and production render jobs remain Close-out round 2 (30 Nov 2026, in-house, approved packages only): delivered multimodal brief intake on the X1 request owner. Up to five files (PDF, Word .docx, text, PNG, JPEG, WebP; 5 MB each, 12 MB total) plus typed notes. Each file is checked by its real signature, not its name, and stored encrypted with its digest. Document text is extracted (pdfjs-dist with line structure kept, mammoth); images contribute their size, format and a colour palette as visual references (sharp). Labelled lines (field names, spelled-out camelCase and common synonyms, with continuation lines) pre-fill the service's required fields, and each value shows the file and line it came from. Unmatched fields are reported, never guessed. Files are linked to the request once raised: only the requester's own staged files, within 24 hours, once. No OCR, speech or model reads the files. Remaining: OCR and audio/video understanding (owner decision on new engines) and independent acceptance."
  },
  {
    "id": "E33",
    "name": "Governed Web Acquisition",
    "goal": "Authorized web acquisition, source rights, bounded reviewed import, quarantine and evidence provenance; v2.5: licensed document/resource and public competitor acquisition, quarantine and provenance",
    "release": "R4",
    "owner": "Market Research & Acquisition",
    "state": "PARTIAL",
    "blocker": "Explicit source rights, collection scope and expiry import into quarantine exist; rights declarations are not legal proof; general authorized fetch and independent verification remain"
  },
  {
    "id": "E34",
    "name": "Search & AI Discovery Intelligence",
    "goal": "SEO, AEO/GEO diagnostics, reviewed schema drafts and verified search visibility; v2.4: owned website maintenance, indexing, form/redirect and change workflow (WF58); v2.5: competitor website/search comparisons and authorized diagnostics",
    "release": "R4",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "blocker": "MIT MeshPilot structured-data generators adopted for review only; verified site ownership, search connector and implementation acceptance remain"
  },
  {
    "id": "E35",
    "name": "Voice of Customer Intelligence",
    "goal": "Governed feedback research, source-backed cohort screening and community case evidence; v2.4: customer insight-to-action feedback and post-sale outcomes; v2.5: reviewed user/customer feedback and gap intake",
    "release": "R4",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "blocker": "Persistent reviewed synthetic feedback cohorts and community cases; verified survey/support/CRM sources and production permissions remain. E16 live connectors (2 Dec 2026): read-only HubSpot CRM sync (contacts and deals by campaign code) recorded quarantined for independent review. Customer feedback, survey and support sources are not connected; voice-of-customer cohorts remain synthetic. Remaining: verified feedback sources, app review and real-account verification."
  },
  {
    "id": "E36",
    "name": "Corporate Communications & Earned Media",
    "goal": "Governed PR, media relations, executive communication and crisis review packages; v2.4: internal communications and employer brand (WF62); classified audiences; v2.5: functional communication kit, controlled resource templates",
    "release": "R2",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "blocker": "Persistent exact-scope internal communication plans and mock distribution; earned-media monitoring, professional claim verification and public statement authority remain. Part XV (8 Dec 2026): earned-media coverage recorded by people from permitted sources (own brand or a named competitor, outlet, headline, https link, tone, reach, source), reviewed by a second person (database-enforced), audited, tenant-isolated; share of voice over reviewed items only, labelled as not a media census. No scraping, monitoring feeds or outreach. Remaining: licensed monitoring feed, professional claim verification, public statement authority and independent acceptance."
  },
  {
    "id": "E37",
    "name": "Marketing Work Management",
    "goal": "Request intake, tasks, assignments, due dates, SLAs, capacity and a unified human work inbox built on canonical HUMAN_TASK and Approval owners; v2.3: agency and freelancer briefs, ratings and event checklists; v2.4: service catalog, request intake, human/agent capacity, recurring tasks, SLA, dependencies, coverage, agency delivery and work inbox (WF54/WF42); v2.5: SLA policy, business calendar, workforce planning, capacity, handover and support requests (WF69/WF85)",
    "release": "R1",
    "owner": "MarketingWorkflowService",
    "state": "PARTIAL",
    "blocker": "Approved in v2.2 (28 Nov 2026). Build-24 X1 (29 Nov 2026): delivered request catalog and intake, canonical standalone human task ledger, dependency and checklist controls, capacity and reviewed acceptance using WF69 deadline arithmetic. Remaining: signed DAG gate reassignment, service delivery acceptance, recurring standalone work, calendar-policy review, coverage. Close-out K8 (29 Nov 2026): delivered automatic task.assigned and task.overdue delivery to the assignee only, plus due-soon brief items. Close-out Y3: Recurring-work rule and occurrence receipts; independent request delivery acceptance. Remaining: automatic cadence and operational acceptance. Close-out Z4 (29 Nov 2026): delivered automatic dated recurring work through the existing cadence worker and task owner. Remaining: work rollover and independent acceptance. Close-out Z4b (30 Nov 2026): delivered automatic and operator-controlled planning-week rollover on the existing task. Remaining: independent acceptance."
  },
  {
    "id": "E38",
    "name": "Marketing Planning & Budget",
    "goal": "Annual/quarterly plans, budget by channel and campaign, committed vs actual marketing spend and vendor commitments, separate from model-cost FinOps; v2.3: goals/KPI targets, portfolio budget allocation, online+offline channel mix, agency invoices; v2.4: program/tactic planning, commitments, procurement and supplier fund reconciliation with external ERP/finance (WF56/WF61); v2.5: media plan/approved spend, cost reconciliation, scenario planning and supplier rights",
    "release": "R2",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "blocker": "Approved in v2.2 (28 Nov 2026). Build-24 X1 (29 Nov 2026): delivered versioned annual/quarterly program allocations with currency, independently approved commitments and invoice variance, and product/channel/quarter allocation projection. Close-out K8 (29 Nov 2026): delivered budget.threshold at 90 % of plan and over plan from committed or forecast spend. Close-out Y3: Governed allocation amendments, scenario promotion, manual rate preview and partial purchase reconciliation. Close-out Z6 (29 Nov 2026): delivered dated manual exchange-rate records with independent approval and an approved-rate conversion preview. Remaining: accounting integration and independent finance acceptance. Round 3a (30 Nov 2026): Allocation and procurement screens accept whole-currency amounts and use records’ currencies for commitments, payments and amendments. R5f adds quarterly objective plans and reviewed plan-versus-actual reporting by currency. Independent planning acceptance remains. R6c aligns quarterly objective creation with the server and points to a single creation workflow."
  },
  {
    "id": "E39",
    "name": "Events & Field Marketing",
    "goal": "Event and webinar programs, registration, attendance, booth/lead capture and event ROI for the existing MKT-EVENT-001 agent; v2.3: purpose, budget lines, checklist/run-of-show, vendor selection and logistics (WF49); v2.4: registration, waitlist, staffing, sponsor fulfillment, consented lead follow-through and outcome windows; v2.5: industry event kit and reusable forms/checklists",
    "release": "R2",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "blocker": "Approved in v2.2 (28 Nov 2026). Gives the existing Events agent an engine owner; consent-gated lead capture via Audience & Consent. Build-24 X2 (29 Nov 2026): delivered Event lifecycle, readiness, vendor review, synthetic registration and manual ROI. Close-out K8 (29 Nov 2026): delivered event follow-up notifications for events ended without an outcome and starting-soon brief items. Remaining: integrated task/finance/CRM handoff, industry templates, operational acceptance and any applicable external release gates. Close-out Y4: Event-version handoff to native task, budget and consented lead records. Remaining: independent operational acceptance and external execution."
  },
  {
    "id": "E40",
    "name": "Regulated Promotional Review & Claims",
    "goal": "Jurisdiction- and audience-specific promotional rulebooks (e.g. FDA Rx/device, EU MDR/CE, EFPIA/IFPMA, local authority codes), claim-to-reference substantiation, fair-balance/safety-information checks, approval codes, expiry and withdrawal of regulated materials; v2.4: regional material release and qualified safety handoff; no automatic regulatory reporting; v2.5: industry overlays, qualified reviewers, exact acceptance and regulated claims floor",
    "release": "R2",
    "owner": "ApprovalService",
    "state": "PARTIAL",
    "blocker": "Approved in v2.3 (28 Nov 2026). Build-24 K6 (29 Nov 2026): delivered versioned tenant rulebooks (jurisdiction x product type x audience) adopted from labelled starter templates only after a named validator and independent approval; deterministic checks (claim references, required sections, forbidden terms, blocked audiences, human-only checks) that never certify compliance. Close-out K8 (29 Nov 2026): delivered the X3 collateral seam: regulated tenants cannot approve collateral unless the approved rulebook for its market, product type and audience passes with no blocker; optional regulated sections on collateral; a pre-decision check route and screen. Remaining: qualified regulatory validation of each market rulebook, regulator submission tracking, MLR annotation rounds and export gating once rendering lands (Y6). Earlier note: Routes into the existing Approval & Policy owner (E25); no second approval engine. Flags and routes only, never certifies compliance; each market rulebook needs validation by a qualified regulatory reviewer before use. Close-out round 2 (30 Nov 2026, in-house): delivered formal MLR review rounds: medical, legal and regulatory comments pinned to a place in the material and to the content digest of their round; the author cannot review their own material; approval and resubmission are refused while a must-fix comment is open; a must-fix can never be waived and is resolved only against a new version; reviewers can reopen. Delivered regulator submission tracking for approved materials (authority, type, reference, approval code, deadline, audited history SUBMITTED/ACKNOWLEDGED/QUERIED/CLEARED/REJECTED/WITHDRAWN, record only, nothing sent) with an overdue cadence signal. Remaining: named professional sign-off for the market rulebooks and independent acceptance."
  },
  {
    "id": "E41",
    "name": "Collateral & Presentation Studio",
    "goal": "Brand-kit-bound templates for flyers, brochures, leaflets, posters, roll-ups and slide decks, audience-aware (professional, patient/consumer, distributor, tender), Arabic/English RTL layouts, print-ready PDF and editable PPTX export; v2.4: print proof, variant and vendor delivery evidence; v2.5: editable collateral template bank, licensed source and acceptance tests",
    "release": "R2",
    "owner": "CreativeProduction",
    "state": "PARTIAL",
    "blocker": "Approved in v2.3 (28 Nov 2026). Extends E11/E32/E14 representations; exports are derivatives of a versioned source; regulated packs must pass E40 before release. Build-24 X3 (29 Nov 2026): delivered brand-pinned structured collateral drafts, eight format definitions and RTL previews. Remaining: PDF/PPTX exports, print proof and regulated release; independent acceptance. Close-out Y6 render (30 Nov 2026, approved packages pdf-lib, pptxgenjs, sharp, pdfjs-dist, mammoth, system ffmpeg; Noto fonts OFL): delivered PDF and PPTX export from structured collateral with embedded Noto fonts and right-aligned RTL text, proof watermark plus trim, bleed and safe-area marks on drafts, clean export only for approved collateral, regulated rulebook re-check at export, encrypted internal file store with digest and lineage. Remaining: complex Arabic bidi layout verification, licensed brand fonts, vendor print proof and independent acceptance. Close-out Z1 (29 Nov 2026, in-house, no new packages): delivered mixed Arabic/Latin collateral layout: directional runs with per-script fonts (Latin names, numbers and units stay intact inside Arabic lines, spaces placed correctly), verified by text extraction and visual check. Remaining: full Unicode bidi algorithm for nested embeddings, licensed brand fonts, vendor print proof and independent acceptance. Close-out round 2 (30 Nov 2026, in-house): delivered the full Unicode Bidirectional Algorithm (UAX #9) for collateral layout. It covers paragraph direction (P2-P3); explicit embeddings, overrides and isolates with the 125-level stack and overflow handling (X1-X10, isolating run sequences); weak types (W1-W7); bracket pairs (N0); neutrals (N1-N2); implicit levels (I1-I2); line rules (L1-L2); and mirroring (L4). Bidi classes come from a compact table of the scripts and symbols we render. The PDF renderer draws pieces in the resolved visual order: Arabic keeps logical text for the font shaper, other right-to-left text is reversed with mirrored brackets, and controls are never drawn. A higher-level rule keeps Latin dosages such as (10 mg) left to right in Arabic lines; Arabic-context percentages follow Arabic convention (%25). Verified by conformance cases (nested RLO/LRO, RLI/FSI isolates, numbers, brackets, deep nesting), text extraction and a visual check. Remaining: licensed brand fonts, vendor print proof and independent acceptance. R7b displays the saved structured preview from the collateral service with its draft watermark and direction."
  },
  {
    "id": "E42",
    "name": "Media Editing",
    "goal": "In-app light photo editing (crop, resize per placement, brand overlays, background removal) and template video editing (cuts, captions, subtitles, aspect-ratio variants, branded intro/outro) with hand-off to professional tools; v2.5: media resource library, versioned editing and format-specific QA",
    "release": "R3",
    "owner": "DigitalAssetManagement",
    "state": "PARTIAL",
    "blocker": "Approved in v2.3 (28 Nov 2026). Adopt licence-reviewed OSS (browser image editor, server-side FFmpeg) instead of building an editor; every edit is a new AssetVersion with provenance; edits re-open approval. Build-24 X3 (29 Nov 2026): delivered validated crop, rotation, placement and video trim recipes pinned to existing current asset revisions. Close-out Y6: delivered server-side eligible source selection and audited cancellation of pending edit proposals. Remaining: real media render, new asset version and post-render QA; independent acceptance. Close-out Y6 render (30 Nov 2026, approved packages pdf-lib, pptxgenjs, sharp, pdfjs-dist, mammoth, system ffmpeg; Noto fonts OFL): delivered photo rendering of recipes (rotate, crop, preset size, caption) with sharp into a new DAM revision that has no approval of its own, post-render QA (dimensions, format, size, digest), and a bounded ffmpeg trim engine with duration QA. Remaining: video source upload into the DAM (so trims can run), background removal engine and independent acceptance. Close-out M1 (29 Nov 2026, fully in-house: no new packages, no external code; server Chromium driven by our own DevTools client, system ffmpeg): delivered the Motion Studio: data-only storyboards over an original eight-scene library (title, kinetic type, product hero with parallax, 3D product turn, feature list, counting stat, testimonial, end card), house rules (reading time, minimum shot length, 4.5:1 contrast, 90s cap, music length), deterministic frame-by-frame offline rendering to H.264 in landscape, vertical and square, licensed-music mixing at -14 LUFS, post-render QA (size, duration, black frames, audio, loudness), maker-checker review with regulated re-check of on-screen text, proof watermark until approved, and final videos filed as new VIDEO_RENDER DAM revisions that the existing trim path can edit (audio kept). Remaining: subtitles/captions burn-in, voice-over, background removal and independent acceptance. Close-out Z1 (29 Nov 2026, in-house, no new packages): delivered burned-in captions reviewed with the storyboard, SRT/WebVTT subtitle export from the same frame timeline, per-language motion renders, a text-fit QA check that refuses clipped text before encoding, and a dedicated lease-fenced render worker (API replicas only queue). Remaining: voice-over (needs a TTS engine), background removal (needs a segmentation model), licensed brand fonts and independent acceptance."
  },
  {
    "id": "E43",
    "name": "UGC, Advocacy & Content Rights",
    "goal": "Discover and curate user-generated content, request and record reuse permission and model releases, employee-advocacy sharing of approved posts, and rights expiry; v2.4: employee and partner rights, release and expiry; v2.5: rights proof for teaching/reference/production separately, revoke and withdraw",
    "release": "R3",
    "owner": "DigitalAssetManagement",
    "state": "PARTIAL",
    "blocker": "Approved in v2.3 (28 Nov 2026). Rights and consent records extend E14 LicenseRight and E29 consent; no reuse without a recorded grant; outreach is human-sent until R5. Build-24 X3 (29 Nov 2026): delivered manual rights and licence evidence, independent approval, withdrawal and scope/expiry/minor checks. Close-out K8 (29 Nov 2026): delivered rights.expiring notifications for granted rights and creator agreements within 30 days or expired. Remaining: where-used and actual attachment enforcement and advocacy; independent acceptance. Close-out Y6 render (30 Nov 2026, approved packages pdf-lib, pptxgenjs, sharp, pdfjs-dist, mammoth, system ffmpeg; Noto fonts OFL): delivered rights-bound attachment to collateral, creative revisions and campaigns (grant status, expiry, channel and territory scope), a where-used index and an expiry sweep that expires grants and flags their uses for review. Remaining: attachment enforcement inside every publishing path, advocacy programmes and independent acceptance. Close-out Z3 (29 Nov 2026, in-house): delivered one rights owner (rights-clearance.ts) asked by every release path: social publication preflight, partner distribution (territory checked), final collateral export, media edit render and Motion Studio compile/final render; a test inventories the paths so a new one cannot skip it. Rights apply asset-wide (a right on any revision binds all revisions), and the expiry sweep now also runs on the scheduled cadence pass as a system action. Remaining: advocacy programmes, permission-request communications (human-sent until R5) and independent acceptance. Close-out Z6b (30 Nov 2026): delivered approved-source employee advocacy and human-attested share records. Remaining: live channels and independent acceptance."
  },
  {
    "id": "E44",
    "name": "Trend & Competitive Intelligence",
    "goal": "Trend radar (rising topic, velocity, brand relevance and safety, window to act) and competitor benchmarking (cadence, formats, engagement, share of voice, ad-library observations) feeding content proposals with deadlines; v2.4: trend-to-work proposals, source freshness and follow-up; v2.5: full competitive intelligence center and reviewed response (WF77)",
    "release": "R3",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "blocker": "Approved in v2.3 (28 Nov 2026). Build-24 K6 (29 Nov 2026): delivered trend radar from recorded observations (velocity, relevance to the approved context, brand-safety flags, act-by date) and competitor benchmarks with response ideas. Remaining: licensed or authorized data sources and connectors (E33), automated collection and statistical baselines. Earlier note: Builds on E03/E17/E33 governed acquisition; lawful sources and platform terms only; observations are labelled estimates, not competitor-confirmed data. Close-out Y5 (30 Nov 2026): delivered rolling observed baselines and seasonal comparison, minimum sample and uncertainty labels. Remaining: licensed data sources, automated collection and operational validation."
  },
  {
    "id": "E45",
    "name": "Offline, Trade & Field Marketing",
    "goal": "Offline channel planning and execution (print, OOH, broadcast, sponsorships, direct mail), trade/retail and pharmacy marketing, field-rep materials, and inventory of printed materials and samples with distribution and recall; v2.4: offline proof, sample distribution traceability and recall; v2.5: industry kit offline resource and field delivery templates",
    "release": "R4",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "blocker": "Approved in v2.3 (28 Nov 2026). Spend sits in E38, tasks in E37, measurement as manual observations in E20; sample handling follows the tenant industry pack rules. Build-24 X2 (29 Nov 2026): delivered Offline proof, approved stock movements, holder recall and trade observations. Close-out K8 (29 Nov 2026): delivered material.recalled until each holder acknowledges, and field stock expiry brief items. Remaining: integrated task/finance/CRM handoff, industry templates, operational acceptance and any applicable external release gates. Close-out Y4: Observed placement, stock and trade handoffs. Remaining: physical inventory integration."
  },
  {
    "id": "E46",
    "name": "Professional & Opinion-Leader Engagement",
    "goal": "Advisory boards, speaker programmes, congress participation, professional (e.g. HCP) interaction records and transfer-of-value disclosure reporting for regulated industry packs; v2.4: professional engagement deliverable, compensation and disclosure evidence; v2.5: qualified professional review, sector kits and sensitive engagement acceptance",
    "release": "R4",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "blocker": "Approved in v2.3 (28 Nov 2026). Enabled only by regulated industry packs; disclosure exports are drafts for compliance review; no payments or contracts are executed by the OS. Build-24 X2 (29 Nov 2026): delivered Regulated-pack gated engagement, independent review, delivery evidence and draft disclosure. Remaining: integrated task/finance/CRM handoff, industry templates, operational acceptance and any applicable external release gates. Close-out Y4: Approved engagement handoff and draft professional transparency summary. Remaining: formal compliance review and verified payment."
  },
  {
    "id": "E47",
    "name": "Tenant self-service foundations",
    "goal": "Verified tenant provisioning, first administrator and existing company setup, with workspace preferences and help.",
    "release": "R1",
    "owner": "Tenancy & Commercial",
    "state": "PARTIAL",
    "blocker": "Part XVII.15: opt-in verified email access, mailbox registration and invitation binding with optional password. Delivery setup, staging and independent acceptance remain. Approved Part XII (v2.6) SaaS amendment. Close-out R3F: delivered verified tenant creation, first administrator setup and a handoff to Company Setup. R4d adds bilingual pilot task guides and a signed-tenant K5 journey for staging. Remaining: K5 execution and independent pilot acceptance. R5b (1 Dec 2026): invitations bind with the Entra verified-domain claim and request the email scope; invitations expire, renew and can be withdrawn; email delivery stays simulated. Remaining: additional identity providers (owner decision 3) and independent acceptance."
  },
  {
    "id": "E48",
    "name": "Product usage evidence",
    "goal": "Bounded opt-in internal tenant usage counts with an audited reporting boundary.",
    "release": "R1",
    "owner": "ReportingService",
    "state": "PARTIAL",
    "blocker": "Approved Part XII (v2.6) SaaS amendment. Close-out R3F: delivered audited daily tenant counts of authorized workspace opens and an internal report. R4d adds opt-in activation milestones derived from tenant audit events. Remaining: independent validation of the pilot funnel."
  },
  {
    "id": "E49",
    "name": "Workspace interface and design system",
    "goal": "Shared interface components, readable campaign and approvals experiences, and accessible guided input.",
    "release": "R1",
    "owner": "Marketing Workspace",
    "state": "PARTIAL",
    "blocker": "Approved Part XII (v2.6) design-system amendment. Delivered: shared UI classes and native Campaigns, Approvals, Strategy, Calendar and Community tabs (55ebf3b); R3a ISO-correct money inputs, R3b structured forms and pickers, R3c shared field kit (merged 30 Nov 2026, PR #227); R4a ISO 4217 currency exponents for every money field. R4b adds native journey and activity links, named options, guided email inputs, shared decisions and currency-specific totals. Remaining: independent usability acceptance (Part XII was ratified on 30 Nov 2026; K5 browser verification runs in CI). R6f adds readable role and rule labels and named agent reporting. R7e adds a bilingual viewport and color-scheme accessibility matrix with browser snapshots. Independent accessibility and usability acceptance remains."
  },
  {
    "id": "E50",
    "name": "Application operations and readiness",
    "goal": "Keep diagnostic, capacity and deployment controls in the existing API and worker processes.",
    "release": "R1",
    "owner": "Platform Operations",
    "state": "PARTIAL",
    "blocker": "A8: tenant-qualified record keys and a 187-table FORCE RLS minimum. Approved Part XII (v2.6) operations amendment. Delivered (R3e, merged PR #227; R4a): JSON request logs with request and verified tenant id and redacted messages, error class and stack; per-process tenant/user rate limits applied before session and permission lookups plus a capped onboarding bucket; readiness covering database role and required workers (production refuses to start without MARKETING_REQUIRED_WORKERS); request metrics; separate worker process mode; HA/PITR and release runbook. R4c adds tenant-fenced shared PostgreSQL buckets, trusted-proxy address buckets, replica-labelled metrics and worker-age alerts. Restore evidence is collected in CI and locally. Remaining: owner deployment and tracing decisions and independent deployment acceptance."
  },
  {
    "id": "E51",
    "name": "Customer and event plane",
    "goal": "A real customer record: identity, profile, events, segments and consent linkage, with erasure and export that reach every derived store.",
    "release": "R7",
    "owner": "Customer Data",
    "state": "PARTIAL",
    "blocker": "Approved Part XVII (v3.1, 10 December 2026) as XVII.2. Delivered in the same tranche that registers it: seven tenant-scoped tables (Person, PersonIdentity, ProfileTrait, CustomerEvent, SegmentDefinition, SegmentSnapshot, IdentityMerge) with FORCE RLS, hashed identity only (the migration refuses anything but a sha256 value_hash), an append-only event table with a tenant-unique idempotency key, a bounded segment grammar compiled to parameterised SQL, an immutable snapshot whose hash an approval binds to, a reversible audited merge, and an erasure that returns a certificate naming every store. Remaining: consent linkage rows against the E29 ledger, export, the object-store and model-cache erasure paths (this tranche writes neither, so both report zero), and criterion 7's 100,000-profile load measurement. Not verified: internal tests alone keep this PARTIAL."
  },
  {
    "id": "E53",
    "name": "Pack substrate",
    "goal": "A client-specific rule pack is data, not code: one signed versioned format whose rules add review and never relax a platform floor, with the pack version bound into the approval.",
    "release": "R7",
    "owner": "Compliance Engineering",
    "state": "PARTIAL",
    "blocker": "Approved Part XVII (v3.1, 10 December 2026) as XVII.7, with Ahmed Zayed named as the accountable regulatory owner for all three regional packs. Delivered in the same tranche that registers it: the pack schema and a validator that names the failing field, the four floor checks (consent, exact approval, tenant scope, maker not equal to checker), ed25519 verification against a configured key id, append-only activation that refuses a version that is not newer, staleness evidence for approvals a new version now fails, the pack id and version bound into the digested approval scope, re-affirmation periods copied onto the approval record, an explicit single-approver fact, an append-only rule-change log, and a validation CLI a third party can run without platform source. The three regional packs (Egypt EDA, Saudi SFDA, UAE licence) ship as data with dated sources, unsigned until the release environment signs them. Remaining: the regulatory owner\'s line-by-line sign-off of the rule wording, a managed key service (the deploy environment holds the key today), and independent acceptance."
  },
  {
    "id": "E54",
    "name": "Annual Operating Cycle",
    "goal": "E38 · Extend planning and E06 campaign strategy with yearly goals, strategies, a budget envelope, quarterly slices and carry-over.",
    "release": "R2",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "blocker": "Part XVIII. E38 and E25 already delivered MarketingPlanLine and the shared approval path. Remaining: implement the annual plan, quarterly breakdown, year close and carry-over, then obtain independent acceptance."
  },
  {
    "id": "E55",
    "name": "Brand Core",
    "goal": "E02 · Combine the brand kit, voice, tone, industry, offerings and claims policy with E01 business discovery through BrandMasterRevision.",
    "release": "R1",
    "owner": "BrandMasterRevision",
    "state": "PARTIAL",
    "blocker": "Part XVIII. Claude delivered a read model and guided view in tranche 1 (PR #373) using existing data without a new table. Remaining: unify the approved revision, expose claims to reviewers and obtain independent acceptance."
  }
] as const satisfies readonly TargetDomain[];
export const TARGET_WORKFLOWS = [
  {
    "id": "WF01",
    "name": "Tenant and agency onboarding",
    "release": "R1",
    "owner": "Tenancy & Commercial",
    "state": "PARTIAL",
    "blocker": "Tenant/brand/agency grant foundation; full customer onboarding and commercial entitlement remain. R5b (1 Dec 2026): departments, teams, branches and regions with heads and reporting lines; agency renewal after revocation or expiry; an agency-side client list. Remaining: two-sided agency acceptance handshake and independent acceptance. R5c: two-sided agency relationship (the agency accepts a grant before it can be used). R5e enforces restricted brand membership on daily campaign, content, calendar and approval reads and writes. Independent two-brand acceptance remains. R6d adds read-only campaign navigation for accepted client-brand grants. Independent acceptance remains. R7a verifies accepted agency campaign reads and rejects reads after revocation with the restricted runtime role.",
    "goal": "Tenant and agency onboarding; v2.5: organization teams/branches, delegated access, guided setup and recertification"
  },
  {
    "id": "WF02",
    "name": "Brand intelligence onboarding",
    "release": "R1",
    "owner": "BrandMasterRevision",
    "state": "PARTIAL",
    "blocker": "Approved tenant brand rules; comprehensive business discovery and brand-specific onboarding remain.",
    "goal": "Brand intelligence onboarding; v2.5: company context, documents and approved brand examples"
  },
  {
    "id": "WF03",
    "name": "Social account connection",
    "release": "R2",
    "owner": "Social & Community",
    "state": "PARTIAL",
    "blocker": "Adjacent OAuth protocol trials only; actual account connection remains unimplemented. Build-24 X6 (29 Nov 2026): delivered independent simulation receipt for existing unconnected destinations. Remaining: real account connection, OAuth and verification; independent acceptance."
  },
  {
    "id": "WF04",
    "name": "Marketing strategy",
    "release": "R2",
    "owner": "MarketingWorkflowService",
    "state": "PARTIAL",
    "blocker": "Canonical strategy brain and campaign workflow. Built-in marketing managers can create standalone campaign objectives without budget authority. Complete strategic planning acceptance remains.",
    "goal": "Marketing strategy; v2.4: approved objectives/programs and capacity-bound scenarios; v2.5: scenario planning, approved objective and decision record"
  },
  {
    "id": "WF05",
    "name": "Campaign plan and calendar",
    "release": "R2",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "goal": "Approved campaign editorial coordination, timing constraints and version-bound publication schedule; v2.4: tactics, shared calendar and channel collision/frequency checks; launch dependencies; v2.5: advertising media plan and department kit coordination",
    "blocker": "Canonical approved schedule calendar and conflict-aware advisory suggestions exist; changing exact schedule requires new approval Next step: independent acceptance. R7b verified the campaign board already presents the phase, required checks and next action using the scoped portfolio response."
  },
  {
    "id": "WF06",
    "name": "Content production",
    "release": "R2",
    "owner": "Creative & DAM",
    "state": "PARTIAL",
    "goal": "Creative production with editable source, verified raster and rendition lineage; v2.4: versioned proofing, links/QR, print and localization checks; v2.5: licensed templates/examples and exact revision acceptance",
    "blocker": "Persistent editable source, derived PNG lineage, byte verification and independent rights review exist; production release and multimedia remain Close-out M1 (29 Nov 2026, fully in-house: no new packages, no external code; server Chromium driven by our own DevTools client, system ffmpeg): delivered multimedia production: storyboard to reviewed, rendered video with licensed music and QA. Remaining: production release and independent acceptance."
  },
  {
    "id": "WF07",
    "name": "Content approval",
    "release": "R1",
    "owner": "ApprovalService",
    "state": "PARTIAL",
    "blocker": "Exact version/rights-bound approvals; external release gates remain.",
    "goal": "Content approval; v2.4: exact review of source revisions and all derivative/channel/locale scope; v2.5: step criteria and independent exact approval; no score overrides floor"
  },
  {
    "id": "WF08",
    "name": "Social publishing",
    "release": "R2",
    "owner": "Social & Community",
    "state": "PARTIAL",
    "goal": "Approved exact social publication intent, mock transport and reconciliation; v2.4: release preflight and evidence of actual publication, not export",
    "blocker": "Governed sandbox exists; verified provider entitlement and real receipts remain E16 live connectors (2 Dec 2026): Meta and LinkedIn publishing adapters with intent-before-dispatch, single-use OUTCOME_UNKNOWN dispatch and readback verification, behind approval, maker ≠ checker, approved copy and the five-condition live connector gate; off by default. Remaining: provider app review, real-account verification and independent acceptance. R7c persists successful readback as Published (verified). Signed creative delivery and provider media digest verification remain open."
  },
  {
    "id": "WF09",
    "name": "Community response",
    "release": "R2",
    "owner": "Social & Community",
    "state": "PARTIAL",
    "goal": "Synthetic community intake, assignment, independent closure and reopening; v2.4: case routing, SLA and restricted safety escalation WF64",
    "blocker": "Durable internal queue and exact-round independent reviews exist; authorized live inbox/replies and credential verification remain"
  },
  {
    "id": "WF10",
    "name": "Crisis response",
    "release": "R2",
    "owner": "Social & Community",
    "state": "PARTIAL",
    "goal": "Risk-prioritized crisis escalation, independent internal review and incident response; v2.4: authorized containment, continuity and corrections",
    "blocker": "Internal risk routing, exact-round review and opt-in automatic internal SLA escalation exist; external response and professional signoff remain"
  },
  {
    "id": "WF11",
    "name": "Analytics and learning",
    "release": "R3",
    "owner": "MarketingPerformanceService",
    "state": "PARTIAL",
    "goal": "Reviewed evidence, funnel and currency-separated monetary reconciliation, optimization; v2.4: measurement dictionary, data freshness, outcome closeout and reviewed lessons; v2.5: governed metric/report definitions, workforce review and experiment library",
    "blocker": "Source-record funnel/currency evidence and exports; Part XV R8: results flow back to the strategy as a human-approved draft proposal (E23). Verified revenue, causality (lead counts are correlation, not attribution) and independent acceptance remain."
  },
  {
    "id": "WF12",
    "name": "Subscription and offboarding",
    "release": "R1",
    "owner": "Tenancy & Commercial",
    "state": "PARTIAL",
    "blocker": "Adjacent revocable delegation; subscription and complete offboarding workflow not established. Build-24 X4 (29 Nov 2026): delivered read-only active-seat and canonical model-budget usage projection. Remaining: entitlement management, seat limits, offboarding export and deletion approval; independent acceptance. Close-out Y2 (30 Nov 2026): Delivered internal entitlement and seat gate on invite/enable, bounded export and independently scheduled deletion. Remaining: full portable export, actual deletion not authorized, billing and independent acceptance. Close-out Z6b (30 Nov 2026): delivered portable gzip archives with dataset and file checksums in the existing encrypted store. Remaining: commercial billing and independent acceptance. R4 (30 Nov 2026): delivered governed tenant erasure as the final offboarding step: a platform-operator command (no HTTP route) that refuses unless the request is READY_FOR_HANDOFF, independently approved, past its waiting period and exported (or the export was declined), then removes every tenant row in one RLS-scoped transaction and the tenant files, and issues a SHA-256 erasure certificate; runbook docs/operations/TENANT_OFFBOARDING.md. Remaining: commercial billing and independent acceptance. R5c: erasure removes agency grants both ways and purges the tenant's S3 media versions (object-locked versions reported for a re-run). Audit (6 Dec 2026): S3 media purge runs through the tenant-erasure CLI (--media-only), not the in-app erasure request.",
    "goal": "Subscription and offboarding; v2.5: subscription entitlements, seat/usage limits, billing dispute and safe offboarding"
  },
  {
    "id": "WF13",
    "name": "AI provider lifecycle",
    "release": "R3",
    "owner": "GovernedModelService",
    "state": "PARTIAL",
    "blocker": "Adjacent provider contract trials and routing; full provider onboarding/entitlement lifecycle not established. Build-24 X6 (29 Nov 2026): delivered canonical budget visibility and deterministic no-fallback benchmark. Remaining: actual provider tests, routing and policy persistence; independent acceptance.",
    "goal": "AI provider lifecycle; v2.4: provider health and bounded fallback/renewal with no silent reroute; v2.5: company model policy, playground budget, benchmarking and revoke"
  },
  {
    "id": "WF14",
    "name": "MCP server lifecycle",
    "release": "R3",
    "owner": "AI Operations",
    "state": "PARTIAL",
    "blocker": "Signed scoped MCP/A2A registration/approval; live server execution lifecycle remains.",
    "goal": "MCP server lifecycle; v2.5: signed skills and MCP capability/permission lifecycle"
  },
  {
    "id": "WF15",
    "name": "Enterprise platform connection",
    "release": "R2",
    "owner": "Integration Hub",
    "state": "PARTIAL",
    "blocker": "Adjacent trial custody; actual enterprise connection/entitlement not established. Build-24 X6 (29 Nov 2026): delivered simulation capability catalog, exact review and canonical revocation. Remaining: credential onboarding and verified connector capabilities; independent acceptance.",
    "goal": "Enterprise platform connection; v2.4: connector capability, health, quota and change/revocation handling; v2.5: integration admin health, mapping, revoke and staged import"
  },
  {
    "id": "WF16",
    "name": "Contact and consent intake",
    "release": "R2",
    "owner": "Audience & Consent",
    "state": "PARTIAL",
    "goal": "Synthetic contact, explicit purpose and immutable consent/suppression; v2.4: account/lead dedupe and purpose separation",
    "blocker": "Synthetic-only ledger exists; real purpose/legal consent remains unverified"
  },
  {
    "id": "WF17",
    "name": "Email campaign",
    "release": "R2",
    "owner": "Email & Messaging",
    "state": "PARTIAL",
    "goal": "Consent-bound email journey and mock transport; v2.4: cross-channel pressure and preview/QA, suppression at send",
    "blocker": "No-send journey and strict mock sender-auth preflight exist; verified live ESP and domain authentication remain E16 live connectors (2 Dec 2026): SendGrid and Mailgun sending behind approval, consent, suppression and sender preflight, with signed delivery webhooks (ECDSA/HMAC, replay window) feeding suppression; off by default. Remaining: a real recipient and approved-content source, domain authentication, provider webhook setup and real-account verification."
  },
  {
    "id": "WF18",
    "name": "Delivery and preference event",
    "release": "R2",
    "owner": "Email & Messaging",
    "state": "PARTIAL",
    "goal": "Provider-shaped feedback, hard-bounce/complaint suppression, replay and receipt verification; v2.4: provider-backed deliverability, sender health and exception work",
    "blocker": "Dittofeed mappings and durable synthetic suppression merged; no verified live webhook Next step: owner approves the email provider (EXTERNAL_EFFECTS, deferred), then independent acceptance."
  },
  {
    "id": "WF19",
    "name": "Brief to creative design",
    "release": "R2",
    "owner": "Creative & DAM",
    "state": "PARTIAL",
    "goal": "Brief to layered editable design, verified render and independent rights review; v2.4: service brief intake, review rounds and exact derivative evidence; v2.5: typed forms, editable templates, inspiration and annotated feedback",
    "blocker": "Persisted layered source, deterministic SVG, derived PNG lineage and independent comparison review exist; production rendition and multimedia remain Close-out M1 (29 Nov 2026, fully in-house: no new packages, no external code; server Chromium driven by our own DevTools client, system ffmpeg): delivered brief-to-video: a storyboard drafted from approved images and copy, compiled against house rules, independently reviewed, and rendered offline to verified video revisions. Remaining: production rendition and independent acceptance."
  },
  {
    "id": "WF20",
    "name": "Web source acquisition",
    "release": "R4",
    "owner": "Market Research & Acquisition",
    "state": "PARTIAL",
    "goal": "Governed source authorization, acquisition quarantine, provenance and evidence review; v2.5: document and competitive source rights and quarantine",
    "blocker": "Manual permitted source rights import into quarantine and fixed Europe PMC exist; general permissioned network acquisition remains"
  },
  {
    "id": "WF21",
    "name": "Market report",
    "release": "R4",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "goal": "Reviewed market diagnostics, source references, freshness and approved report; v2.5: research templates, comparison evidence and reviewed response",
    "blocker": "Reviewed market intelligence, persistent watches and opt-in due evaluation exist; independent corroboration and report delivery remain Part XV A3: reviewed market watches are now a catalogued in-app report (market-watches, audit:view, brand-scoped members excluded) that existing schedules deliver; external acquisition and independent verification remain blocked."
  },
  {
    "id": "WF22",
    "name": "Settings and privilege change",
    "release": "R1",
    "owner": "Identity & Governance",
    "state": "PARTIAL",
    "blocker": "Part XVII.15: opt-in verified email access, mailbox registration and invitation binding with optional password. Delivery setup, staging and independent acceptance remain. Tenant role create/assign/disable controls; full settings and privilege change acceptance remain. R5b (1 Dec 2026): company setting to require multi-factor sign-in (amr evidence), self-service session list and sign-out, administrator sign-out everywhere, invitation renew/withdraw with a validity window, and approval delegation. Remaining: SSO/SCIM (owner decision) and independent acceptance. R5c: step-up re-authentication for every administrative change (security.stepUpMinutes, default 30 minutes). R5d makes pending level, vote counts, active approval cover and expiry visible in the approval inbox. Independent acceptance remains. R5e limits daily routes and notifications to verified brand assignments and preserves the default deny for other routes. Independent acceptance remains. R5h shows the fresh sign-in requirement in the workspace and returns to the same tab after successful authentication. Hosted step-up journey verification remains. R6e exposes and audits brand restrictions, revokes affected sessions and skips layout for restricted users. R6i narrows creator write gates to their route permissions and focuses the step-up sign-in link. R7a exercises service integration with a restricted PostgreSQL role. Hosted independent access acceptance remains. R7b uses the canonical built-in and custom role assignment control and displays saved claims-review requirements.",
    "goal": "Settings and privilege change; v2.5: organization/access scopes and fields, delegation, recertification, reauth, user settings and owner-controlled rules"
  },
  {
    "id": "WF23",
    "name": "Brand revision",
    "release": "R1",
    "owner": "BrandMasterRevision",
    "state": "BUILT_AWAITING_ACCEPTANCE",
    "blocker": "Versioned tenant master and independent approval; brand-specific policy remains. Close-out Z6b (30 Nov 2026): delivered independently reviewed brand policy versions pinned in collateral reviews and clean exports and checked in derivatives. Remaining: independent acceptance.",
    "goal": "Brand revision; v2.5: brand voice calibration, source revision and qualified review"
  },
  {
    "id": "WF24",
    "name": "Price and promotion proposal",
    "release": "R4",
    "owner": "Product & Pricing Bridge",
    "state": "PARTIAL",
    "blocker": "Persistent immutable synthetic pricing proposals, exact product revision and independent marketing review; actual price authority, financial approval and execution remain."
  },
  {
    "id": "WF25",
    "name": "Product and portfolio lifecycle",
    "release": "R4",
    "owner": "MarketingProduct",
    "state": "BUILT_AWAITING_ACCEPTANCE",
    "goal": "Product and portfolio lifecycle plus v2.3 portfolio strategy: lifecycle stage, investment and market priority per product, launch planning; v2.4: launch-readiness dependencies WF55, market/product change impact",
    "blocker": "Catalog authority and scoped product linking; complete portfolio lifecycle remains. Close-out Z6b (30 Nov 2026): delivered reviewed lifecycle transitions, investment priority, market prioritization and product retirement checks. Remaining: independent acceptance."
  },
  {
    "id": "WF26",
    "name": "Loyalty and retention journey",
    "release": "R4",
    "owner": "Loyalty & Retention",
    "state": "PARTIAL",
    "blocker": "Channel-specific synthetic retention, renewal and win-back rehearsals; loyalty/reward ledger, actual customer lifecycle and financial liability remain. Close-out Y5 (30 Nov 2026): delivered balanced synthetic journal projected from canonical independent approvals and reviewed reward catalogue. Remaining: reward redemption integration, liability valuation and real customer lifecycle.",
    "goal": "Loyalty and retention journey; v2.4: retention and loyalty authority; customer education WF68 complements it"
  },
  {
    "id": "WF27",
    "name": "Agent factory and registration",
    "release": "R3",
    "owner": "AgentRuntime",
    "state": "PARTIAL",
    "blocker": "Signed canonical agent manifest releases; arbitrary agent factory/registration remains. Build-24 X5 (29 Nov 2026): delivered canonical profile drafts and independently reviewed deterministic qualification. Remaining: runtime tool/model policies and live qualification; independent acceptance. Close-out Z7b (30 Nov 2026): delivered tenant capability and local-model policies with tool and remote-dispatch checks at the canonical execution boundary. Remaining: Authorized live-model and tool provider decisions and independent acceptance.",
    "goal": "Agent factory and registration; v2.5: tenant agent setup, specialist job manifest, supervised qualification/playground, examples, model/tool policy and staged activation"
  },
  {
    "id": "WF28",
    "name": "Multi-agent team assembly",
    "release": "R3",
    "owner": "BrainRunLedgerService",
    "state": "PARTIAL",
    "blocker": "Close-out K9 (30 Nov 2026): delivered persistent agent teams of up to eight canonical agents with typed handovers (each member receives what the previous one hands on), compiled through the existing agent-release owner (exact, trusted, active releases and safe capabilities) into a reviewed offline workflow; teams reference agents and create none. Remaining: permissioned parallel collaboration, chat-to-team assembly from WF79 conversations, runtime handover payload validation and independent acceptance. Part XV (8 Dec 2026): typed parallel collaboration. After a PARALLEL/JOIN, a member can expect one typed handover per branch (for example MarketResearchPack.v1+CreativeConcept.v1, up to four distinct types), signed into its step contract; it starts only when the branches hand on exactly that set, one each, otherwise the run blocks with an audited HANDOVER_TYPE_MISMATCH. Remaining: concurrent execution of branches and independent acceptance. Part XV C9a (8 Dec 2026): agent steps that become ready together on parallel branches are claimed in one fenced transaction and run concurrently (at most 4 per run), each result checkpointed separately under the lease; a failed branch is quarantined without discarding the others, and the start is audited (DAG_PARALLEL_AGENTS_STARTED). Remaining: independent acceptance. Part XV C9a follow-up (8 Dec 2026): when one concurrent branch fails, successful sibling branches are checkpointed before the failed one is quarantined, so no completed result is left RUNNING; PostgreSQL test covers it.",
    "goal": "Multi-agent team assembly; v2.5: permissioned collaboration, typed handover and chat-to-task assembly Close-out round 2 (30 Nov 2026, in-house): delivered runtime handover validation. Each member's input and output types are signed into its release step contract. A finished member's result is sealed as a typed handover envelope (type, producer, payload digest; a missing or malformed payload is refused). The next member starts only when the nearest upstream agent's envelope has exactly the type it expects (results carried over by a run migration included); otherwise the run blocks with an audited HANDOVER_TYPE_MISMATCH. Delivered chat-to-team assembly: a conversation owner or member turns a WF79 conversation into a TEAM draft. The conversation's agent comes first, then canonical agents named in it, in order of first mention, with chained handover types. The draft goes through the normal compile, review and release path, and no agent is created. Remaining: permissioned parallel collaboration and independent acceptance."
  },
  {
    "id": "WF29",
    "name": "Workflow design and release",
    "release": "R3",
    "owner": "MarketingWorkflowService",
    "state": "BUILT_AWAITING_ACCEPTANCE",
    "blocker": "Bounded signed offline workflow design and release; unrestricted execution remains blocked. Close-out K9 (30 Nov 2026): delivered the Workflow Studio authoring, compile and governed release screens with typed step contracts. Remaining: user migration and retirement of in-flight runs, runtime enforcement of step SLA/acceptance and independent acceptance. Close-out Z2 (29 Nov 2026, in-house): delivered runtime enforcement of signed step contracts (deadline and acceptance criteria travel with the gate; approval refused until every criterion is confirmed; overdue gates escalate through the cadence/notification queue) and moving in-flight runs to a newer release (completed non-gate steps carry over with their prerequisites; review gates re-run because approvals are bound to their release). Remaining: independent acceptance.",
    "goal": "Workflow design and release; v2.5: user-managed no-code workflow and typed forms/acceptance/SLA, validate/simulate/approve/release/migrate/retire"
  },
  {
    "id": "WF30",
    "name": "Blueprint compilation and deployment",
    "release": "R3",
    "owner": "MarketingWorkflowService",
    "state": "PARTIAL",
    "blocker": "Durable virtual compilation and bounded signed offline execution; live deployment not authorized. Close-out K9 (30 Nov 2026): delivered the staged blueprint compile pipeline (blueprint §13.3 stages through PACKAGE) and offline-signable manifest; SIGN/STAGE/PROMOTE stay with the trusted key holder and two administrators. Remaining: natural-language drafting, signed kit/reference dependency compilation, isolated test environment and live deployment. Close-out Z7b (30 Nov 2026): delivered versioned signed workflow kit dependencies and isolated deterministic tenant sandbox verification. Remaining: Provider-gated natural-language authoring and deployment decisions and independent acceptance.",
    "goal": "Blueprint compilation and deployment; v2.5: natural-language draft, signed kit/reference dependency compiler, isolated test and controlled configuration release"
  },
  {
    "id": "WF31",
    "name": "Skill and learning release",
    "release": "R3",
    "owner": "SkillReleaseService",
    "state": "BUILT_AWAITING_ACCEPTANCE",
    "blocker": "Evaluated skill evidence and release controls; complete runtime rollout/rollback remains. Close-out Z7b (30 Nov 2026): delivered approved skill canaries, promotion after executed safety checks, and automatic and manual rollback. Remaining: Independent acceptance.",
    "goal": "Skill and learning release; v2.4: human-accepted quality corrections and outcome evidence, evaluated release; v2.5: approved prompt/skill library, held-out evaluation, teaching feedback, benchmark, human release and rollback"
  },
  {
    "id": "WF32",
    "name": "Landing page and form conversion",
    "release": "R4",
    "owner": "Conversion & Growth",
    "state": "PARTIAL",
    "goal": "Immutable internal landing/form revision, exact approval and synthetic contact submission; v2.4: form and website maintenance handoffs WF58; no parallel CMS",
    "blocker": "Durable internal form and dedupe merged; public hosted intake and verified consent remain"
  },
  {
    "id": "WF33",
    "name": "Lead enrichment and CRM handoff",
    "release": "R4",
    "owner": "Conversion & Growth",
    "state": "PARTIAL",
    "goal": "BANT/ICP review, consent-gated synthetic CRM handoff and immutable ambiguous outcome; v2.4: lead ownership, SLA, acceptance/recycle and feedback WF57",
    "blocker": "Independent synthetic qualification and mock request/readback; actual CRM and lead lifecycle remain. E16 live connectors (2 Dec 2026): read-only HubSpot contacts and deals by campaign code, recorded quarantined for independent review. Remaining: private-app scopes and real-account verification; no CRM writes."
  },
  {
    "id": "WF34",
    "name": "Paid advertising",
    "release": "R5",
    "owner": "Strategy & Campaign",
    "state": "PARTIAL",
    "blocker": "Persistent paid media plans, hypothetical budgets, exact scope review, durable mock execution and ambiguous-outcome fencing; real media accounts, spend approval and delivery remain. Round 3g: The approved strategy document owns planned flight and placement budgets. E16 live connectors (2 Dec 2026): read-only GA4, HubSpot, Google Ads and Meta Ads measurement sync matched by campaign code, recorded quarantined for independent review, no currency conversion; ad spend writes stay off. Remaining: developer token/app review, OAuth refresh and real-account verification.",
    "goal": "Paid advertising; v2.4: WF59 read-only analysis before R5; no spend or targeting changes before existing gates; v2.5: dedicated advertising department AG-ADS: account hierarchy, audience/keyword, media budget, creative, tracking, approved live release/reconciliation R5"
  },
  {
    "id": "WF35",
    "name": "Messaging WhatsApp SMS etc",
    "release": "R5",
    "owner": "Email & Messaging",
    "state": "PARTIAL",
    "blocker": "Synthetic WhatsApp and SMS with independent channel consent/suppression, durable no-send outcomes and readback; real contacts, templates, legal consent and provider delivery remain.",
    "goal": "Messaging WhatsApp SMS etc; v2.4: service vs promotion purpose and cross-channel pressure"
  },
  {
    "id": "WF36",
    "name": "Proactive market and event watch",
    "release": "R4",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "goal": "Persistent exact-topic watch, due evaluation, scheduling, evidence-change notification and lawful acquisition; v2.4: governed watch health, freshness and escalation; v2.5: competitor profile watch, provenance and deduplicated alert",
    "blocker": "Persistent watches, pause/resume and opt-in due evaluation through existing worker exist; lawful automatic acquisition and external notifications remain E16 live connectors (2 Dec 2026): read-only Meta page comments and mentions reader feeding discussion triage; off by default. Remaining: case retention decision, provider app review and real-account verification. R7c records Meta case references in a tenant-scoped retention store. Real-account verification remains."
  },
  {
    "id": "WF37",
    "name": "Search, SEO and AI discovery review",
    "release": "R4",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "goal": "Reviewed search diagnostics and structured-data drafts, verified site ownership and search connector; v2.4: website maintenance WF58 and verified indexing/quality observations",
    "blocker": "MIT MeshPilot SEO generators adopted; no verified external implementation Next step: owner approves a site integration (EXTERNAL_EFFECTS, deferred), then independent acceptance."
  },
  {
    "id": "WF38",
    "name": "Customer insight and feedback research",
    "release": "R4",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "goal": "Governed customer feedback and reviewed research with cohort boundaries; v2.4: insight-to-action feedback loop, sampling and evidence",
    "blocker": "Merged immutable synthetic cohort intake, suppression, maker-checker review and revocation; verified source rights and real customer feedback remain"
  },
  {
    "id": "WF39",
    "name": "PR and earned-media approval and monitoring",
    "release": "R2",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "goal": "PR, earned media risk assessment, approval and authorized monitoring; v2.4: internal classified communications WF62, public corrections and response handoff",
    "blocker": "Persistent internal communications plan, reviewed evidence, exact brand/campaign approval and mock execution; professional/legal verification, earned-media monitoring and distribution remain. Part XV (8 Dec 2026): earned-media coverage is recorded from permitted sources and reviewed by a second person (E36, Events → Earned media), with share of voice over reviewed items only; a licensed monitoring feed and distribution remain."
  },
  {
    "id": "WF40",
    "name": "Sales and partner enablement",
    "release": "R4",
    "owner": "MarketingProduct",
    "state": "PARTIAL",
    "goal": "Partner/sales enablement with authoritative product, territory and approved material; v2.3: distributor co-marketing funds and tender support; v2.4: joint plan, fund eligibility/reconciliation WF61 and launch enablement WF55",
    "blocker": "Persistent product/delegation/collateral-bound partner kit and independent approval/rehearsal; commercial entitlement, territory rights and distribution remain. Audit (6 Dec 2026): the partner kit and its approval rehearsal exist only in the synthetic channel plan (synthetic-campaign-channel-plan.ts); no real partner distribution."
  },
  {
    "id": "WF41",
    "name": "Customer onboarding and value realization",
    "release": "R1",
    "owner": "Tenancy & Commercial",
    "state": "PARTIAL",
    "blocker": "Persistent internal onboarding/value target review bound to reviewed profile and campaign evidence, with independent approval; customer activation, billing, real value and pilot acceptance remain.",
    "goal": "Customer onboarding and value realization; v2.4: OS tenant onboarding distinct from tenant customer education WF68; v2.5: guided company setup, kit/agent/knowledge/workflow readiness and support"
  },
  {
    "id": "WF42",
    "name": "Daily and weekly operating cadence",
    "release": "R2",
    "owner": "MarketingWorkflowService",
    "state": "PARTIAL",
    "blocker": "Approved in v2.2 (28 Nov 2026). Build-24 X1 (29 Nov 2026): delivered advisory weekly task, calendar, KPI and budget exception plan with deterministic priority. Close-out K8 (29 Nov 2026): delivered one cadence source for X1–X6 (tasks, budget, events and field, rights, support, leads) feeding the hourly notification sweep and the daily brief, assignee-scoped where personal. Close-out Z4 (29 Nov 2026): delivered a personal UTC schedule for the in-app daily brief. Remaining: email delivery and independent acceptance. Workspace redesign (8 Dec 2026): The workspace home prioritizes existing role-specific work queues and Settings links to recurring work, notification preferences and report schedules.",
    "goal": "Daily and weekly operating cadence; v2.4: actionable daily/weekly/monthly rhythms, queue, exception handover and calendar; E37 owns work; v2.5: role-scoped work inbox, SLA escalation, workforce capacity"
  },
  {
    "id": "WF43",
    "name": "Creator and influencer partnerships",
    "release": "R4",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "blocker": "Approved in v2.2 (28 Nov 2026). Vetting, agreements, disclosure and usage rights under E36/E14; no unsanctioned outreach. Build-24 X2 (29 Nov 2026): delivered Creator draft, rights and disclosure validation, independent decision and content reference. Remaining: integrated task/finance/CRM handoff, industry templates, operational acceptance and any applicable external release gates. Close-out Y4: Current creator rights and disclosure checklist handoff. Remaining: publishing integration."
  },
  {
    "id": "WF44",
    "name": "Company setup and marketing context",
    "release": "R1",
    "owner": "Business & Brand Knowledge",
    "state": "PARTIAL",
    "goal": "Guided first-run setup (industry pack, markets, products, audiences, competitors, goals, budget, channels, brand, regulatory regime, team) producing one versioned marketing context every agent reads before planning; v2.4: scoped brand/product/market context, revision pin, overlays only tighten and impact review; v2.5: organization/industry context, document sources, guided agent setup and kit overlays",
    "blocker": "Approved in v2.3 (28 Nov 2026). Build-24 K6 (29 Nov 2026): delivered company setup wizard data model: strictly validated, versioned marketing context with completeness, unknowns, independent approval and an agent brief. Earlier note: Advisory and human-approved; no external effect until its release gate. Close-out Y5 (30 Nov 2026): delivered source-line context extraction with selective native draft save and exact source digest, approved-profile review dates. Close-out Z5 (29 Nov 2026): delivered CSV context extraction and per-section dates from approved revision history. Remaining: XLSX extraction through an existing parser, website sources, stale-section reminders and operator acceptance. Close-out Z5b (30 Nov 2026): delivered weekly in-app reminders and audit for stale approved sections using the latest section change. Remaining: licensed sources, new engines and independent acceptance. Workspace redesign (8 Dec 2026): Company setup now opens in the permission-filtered Settings console together with access, policy and platform controls."
  },
  {
    "id": "WF45",
    "name": "Regulated material review and lifecycle",
    "release": "R2",
    "owner": "ApprovalService",
    "state": "BUILT_AWAITING_ACCEPTANCE",
    "goal": "Claim referencing, rulebook checks, reviewer routing, approval code, expiry, periodic re-review and withdrawal/recall of regulated materials under E40; v2.4: region/locale and source change, withdrawal and restricted safety routing",
    "blocker": "Approved in v2.3 (28 Nov 2026). Build-24 K6 (29 Nov 2026): delivered regulated material lifecycle: checks bound to the exact content digest, independent claims review, approval code, validity limited by reference expiry, re-review dates, expiry sweep, withdrawal and automatic re-open when a claim reference is retired. Close-out K8 (29 Nov 2026): delivered printed-copy recall notifications until each holder acknowledges (with K7 re-review notices). Remaining: linking a withdrawn regulated material to its field stock automatically; independent acceptance. Earlier note: Advisory and human-approved; no external effect until its release gate. Close-out Z3 (29 Nov 2026, in-house): delivered automatic linking of a withdrawn regulated material to its field stock: active stock moves to RECALL_REQUIRED in the same transaction (distribution blocked) and a critical recall signal is raised until the recall is recorded. Remaining: independent acceptance. R7b connects the regulated workspace to approved and working rulebook versions and a read-only draft check."
  },
  {
    "id": "WF46",
    "name": "Collateral and presentation production",
    "release": "R2",
    "owner": "CreativeProduction",
    "state": "PARTIAL",
    "goal": "Audience-aware brief to flyer, brochure or deck, brand-kit bound, reviewed and exported to print-ready PDF / editable PPTX under E41; v2.4: print proof, vendor proof and accessible localized derivatives",
    "blocker": "Approved in v2.3 (28 Nov 2026). Advisory and human-approved; no external effect until its release gate. Build-24 X3 (29 Nov 2026): delivered versioned collateral drafts and exact internal review, with draft-only structured preview. Remaining: licensed fonts, PDF/PPTX rendering, qualified regulated release and vendor proof; independent acceptance. Close-out Y6 render (30 Nov 2026, approved packages pdf-lib, pptxgenjs, sharp, pdfjs-dist, mammoth, system ffmpeg; Noto fonts OFL): delivered collateral export and proof lifecycle (draft proof, approved final, regulated gate at export). Remaining: vendor proof and print release, licensed fonts; independent acceptance. Close-out Z1 (29 Nov 2026, in-house, no new packages): delivered correct mixed-script layout in PDF exports (Arabic with Latin product names and numbers). Remaining: vendor proof and print release, licensed fonts; independent acceptance."
  },
  {
    "id": "WF47",
    "name": "Trend to content fast lane",
    "release": "R3",
    "owner": "MarketingLearningService",
    "state": "BUILT_AWAITING_ACCEPTANCE",
    "goal": "Trend detected, relevance and safety triage, time-boxed content proposal and expedited human approval under E44",
    "blocker": "Approved in v2.3 (28 Nov 2026). Build-24 K6 (29 Nov 2026): delivered trend-to-draft fast lane that refuses sensitive topics and produces a normal reviewed draft (template or governed AI), never a publication. Remaining: expedited reviewer routing and SLA (K7). Earlier note: Advisory and human-approved; no external effect until its release gate. Close-out Z4b (30 Nov 2026): delivered assigned independent trend draft review with a four-hour deadline and version pin. Remaining: independent operator acceptance."
  },
  {
    "id": "WF48",
    "name": "UGC request, rights and reuse",
    "release": "R3",
    "owner": "DigitalAssetManagement",
    "state": "PARTIAL",
    "goal": "Discover, request permission, record grant/release, reuse and expire user-generated content under E43; v2.4: release, license scope and expiry audit",
    "blocker": "Approved in v2.3 (28 Nov 2026). Advisory and human-approved; no external effect until its release gate. Build-24 X3 (29 Nov 2026): delivered reviewed manual UGC rights scope, expiry and withdrawal. Remaining: attachment enforcement, permission request communication and advocacy; independent acceptance. Close-out Y6 render (30 Nov 2026, approved packages pdf-lib, pptxgenjs, sharp, pdfjs-dist, mammoth, system ffmpeg; Noto fonts OFL): delivered attachment enforcement and where-used for UGC rights. Remaining: permission request communication (human-sent until R5) and advocacy; independent acceptance. Close-out Z6b (30 Nov 2026): delivered internal employee advocacy participation and share evidence. Remaining: human outbound work, live channels and independent acceptance."
  },
  {
    "id": "WF49",
    "name": "Event planning, vendors and ROI",
    "release": "R2",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "goal": "Event purpose and goals, budget lines, checklist and run-of-show generation, vendor comparison and selection, logistics, post-event ROI report under E39/E38/E37; v2.4: event staffing, waitlist, sponsor fulfillment, lead SLA and 30/60/90-day review",
    "blocker": "Approved in v2.3 (28 Nov 2026). Advisory and human-approved; no external effect until its release gate. Build-24 X2 (29 Nov 2026): delivered Date-relative checklist, run-of-show, vendor scoring, budget-capped review and ROI. Remaining: integrated task/finance/CRM handoff, industry templates, operational acceptance and any applicable external release gates. Close-out Y4: Event checklist generation with independent acceptance and consent-gated lead conversion. Remaining: live attendee operations. Round 3a (30 Nov 2026): Event budgets, pipeline, vendor quotes and recorded costs use the event currency in the web forms."
  },
  {
    "id": "WF50",
    "name": "Brand building and voice calibration",
    "release": "R1",
    "owner": "BrandMasterRevision",
    "state": "BUILT_AWAITING_ACCEPTANCE",
    "goal": "Positioning, personality, palette/typography and logo direction, guidelines document, structured voice profile and voice scoring calibrated from human edits under E02; v2.4: versioned glossary and approved local voice context; v2.5: good/bad approved examples and voice calibration",
    "blocker": "Approved in v2.3 (28 Nov 2026). Build-24 K6 (29 Nov 2026): delivered structured brand voice profiles with independent approval, heuristic voice scoring, and brand-foundation proposals from approved context. Close-out Y5 (30 Nov 2026): delivered per-brand approved guidelines export, automatic capture of changed AI draft content into pending voice evidence, independent evidence review and proposed term updates. Remaining: reviewer acceptance, per-brand drafting UI selection, exact brand version pinning and revalidation. Close-out Z6 (29 Nov 2026): delivered internal brand selection, exact Brand Master and voice pinning, and audited revalidation. Remaining: independent acceptance."
  },
  {
    "id": "WF51",
    "name": "Goals, KPI targets and plan-vs-actual review",
    "release": "R2",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "goal": "Strategy to measurable goals and KPI targets with monthly plan-vs-actual review and corrective proposals under E38/E20; v2.4: program/campaign/tactic KPI tree, spend forecasting and corrective work",
    "blocker": "Approved in v2.3 (28 Nov 2026). Build-24 X1 (29 Nov 2026): delivered goal-linked monthly KPI targets, manual evidence, on/off-track evaluation and accepted corrective tasks. Remaining: observation history beyond one period record, hierarchical rollups, KPI definitions and monthly review workflow. Close-out Y3: KPI history, bounded rollups and monthly reviews. Remaining: external measurement evidence and operational acceptance. R5f copies unfinished objectives and approved allocations forward as drafts that require review. Independent quarterly acceptance remains. R6c supplies active company objectives for the first brand-scoped campaign."
  },
  {
    "id": "WF52",
    "name": "Professional engagement and transparency",
    "release": "R4",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "goal": "Plan, approve, record and disclose professional/opinion-leader engagements under E46; v2.4: documented professional engagement eligibility, deliverables and compensation review",
    "blocker": "Approved in v2.3 (28 Nov 2026). Advisory and human-approved; no external effect until its release gate. Build-24 X2 (29 Nov 2026): delivered Professional engagement eligibility, compensation evidence, contract and delivery records, disclosure CSV. Remaining: integrated task/finance/CRM handoff, industry templates, operational acceptance and any applicable external release gates. Close-out Y4: Draft professional transfer-of-value grouping and independent acceptance. Remaining: verified finance disclosure and jurisdictional compliance. Round 3a (30 Nov 2026): The compensation form uses the organization currency and displays the recorded engagement currency."
  },
  {
    "id": "WF53",
    "name": "Offline, trade and field materials",
    "release": "R4",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "goal": "Plan offline placements, produce field/trade materials, track printed stock and samples, distribute and recall under E45; v2.4: distribution receipts, offline proof and recall acknowledgment",
    "blocker": "Approved in v2.3 (28 Nov 2026). Advisory and human-approved; no external effect until its release gate. Build-24 X2 (29 Nov 2026): delivered Placement evidence, immutable stock movement ledger, distribution gate and holder recall acknowledgement. Remaining: integrated task/finance/CRM handoff, industry templates, operational acceptance and any applicable external release gates. Close-out Y4: Approved material and observed field evidence linked to native tasks. Remaining: real inventory synchronization. Round 3a (30 Nov 2026): Planned placements and co-funding use currency amounts in the field forms."
  },
  {
    "id": "WF54",
    "name": "Internal marketing requests and service delivery",
    "release": "R1",
    "owner": "MarketingWorkflowService",
    "state": "PARTIAL",
    "goal": "E37/E24/E25: internal service catalog, request triage, capacity/dependencies, accepted task graph, independent review, delivery acceptance and SLA/coverage; v2.5: custom service forms, versioned SLA, scoped workflow and acceptance",
    "blocker": "Product-owner-requested v2.4 target. Close-out Y3: scoped service intake and delivery. Close-out R3H (30 Nov 2026): delivered internal request deduplication, linked human work, delivery review and versioned SLA. Independently reviewed reassignment applies to a pending signed workflow gate within the tenant. Opt-in recurring offline signed workflows have a finite series of two to seven runs, with an admin view and cancellation. Remaining: general scheduling, independently accepted operator workflows and end-to-end service coverage. R7a gives the runtime role a cancellation-only path for active recurring series receipts. R9c (8 Dec 2026): internal requests accept an optional date window, assignment reports weekly capacity warnings, and the existing notification sweep flags overdue requests."
  },
  {
    "id": "WF55",
    "name": "Product launch and go-to-market readiness",
    "release": "R2",
    "owner": "CampaignService",
    "state": "BUILT_AWAITING_ACCEPTANCE",
    "goal": "E06/E37/E38/WF25/WF40/E40: portfolio and territorial readiness, verified stock/claims/price, training, coordinated channels, hold or withdrawal",
    "blocker": "Product-owner-requested v2.4 target. Build-24 X1 (29 Nov 2026): delivered product/market readiness checklist, active human ownership and governed internal go/hold review with material approval validity recheck. Remaining: territory-specific stock and price verification, withdrawal, evidence refresh and coordinated downstream launch. Close-out Y3: Version-pinned territorial price and stock evidence with withdrawal and review. Remaining: authoritative source synchronization. Close-out Z6b (30 Nov 2026): delivered approved internal stock and price source synchronization with version-bound launch readiness. Remaining: independent acceptance."
  },
  {
    "id": "WF56",
    "name": "Marketing procurement and expenditure reconciliation",
    "release": "R2",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "goal": "E38/E25/E37: purchase request, quote and SOW comparison, finance approval, external PO reference, delivery, invoice/credit reconciliation and variance",
    "blocker": "Product-owner-requested v2.4 target. Build-24 X1 (29 Nov 2026): delivered purchase requests, 1–3 quotations, selected scope, independent approval within allocation, PO reference, independent delivery and invoice reconciliation. Remaining: partial deliveries, multiple invoices/credits, amendments, verified supplier/finance roles and ERP readback. Close-out Y3: Partial delivery, invoice and credit evidence with three-way variance. Remaining: accounting reconciliation and independently governed purchase-order amendments. Close-out Z6b (30 Nov 2026): delivered maker-checker purchase-order revisions with allocation and receipt reconciliation checks. Remaining: accounting integration and independent acceptance. Round 3a (30 Nov 2026): Purchase quotes, amendments, receipts and reconciliation use the associated allocation currency in the workspace."
  },
  {
    "id": "WF57",
    "name": "Lead lifecycle and sales feedback",
    "release": "R4",
    "owner": "Conversion & Growth",
    "state": "PARTIAL",
    "goal": "E09/E29/E20/WF33/WF40: consented inquiry, account/lead dedupe, MQL/SAL/SQL, owner routing, SLA, CRM ack, recycle and verified sales outcome",
    "blocker": "Product-owner-requested v2.4 target. Actual CRM and territory ownership, consent, acceptance and reconciliation; no fabricated stages/revenue; independent acceptance remains. Build-24 X6 (29 Nov 2026): delivered synthetic lead pipeline, consent, deduplication, event intake and CRM rehearsal. Close-out K8 (29 Nov 2026): delivered lead.sla_breached to the lead owner for open leads past follow-up. Remaining: real CRM reconciliation and communications; independent acceptance."
  },
  {
    "id": "WF58",
    "name": "Website maintenance and optimization",
    "release": "R4",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "goal": "E34/E33/E22/E37/WF32: owned URL inventory, link/form/indexing and claims checks, staged fix proposal, owner QA, approved release/readback and rollback",
    "blocker": "Product-owner-requested v2.4 target. Authorized property and read-only observations, exact web change approval, actual CMS connector gates and independent acceptance remain; no duplicate CMS. Build-24 X6 (29 Nov 2026): delivered authorized stored HTML checks and accepted canonical maintenance tasks. Remaining: crawl, verified links, publishing and rollback; independent acceptance."
  },
  {
    "id": "WF59",
    "name": "Paid-media performance optimization",
    "release": "R3",
    "owner": "MarketingPerformanceService",
    "state": "PARTIAL",
    "goal": "E20/E21/E22/E38/WF34: read-only account evidence, pacing, fatigue and lead quality, corrective proposals and experiment outcomes; v2.5: advertising daily read-only monitoring, pacing, creative testing and change proposals only; actual effects WF34/R5",
    "blocker": "Product-owner-requested v2.4 target. Verified ad source, spend/metric definitions, sample confidence and finance review remain; actual spend or ad writes stay WF34/R5. Build-24 X6 (29 Nov 2026): delivered fixture advertising monitor and independently reviewed advisory proposals. Remaining: real ad insights and governed budget integration; no execution outside WF34/R5; independent acceptance. Round 3g (AG-ADS): The strategy report shows expected-to-date budgets, simulated variances and scoped cost per KPI."
  },
  {
    "id": "WF60",
    "name": "Content repurposing and evergreen lifecycle",
    "release": "R2",
    "owner": "Creative & DAM",
    "state": "BUILT_AWAITING_ACCEPTANCE",
    "goal": "E07/E10/E12/E13/E14/E40/WF06/WF45/WF46: content pillar and recurring series, approved-source derivatives, rights/freshness review, use and retirement; v2.5: resource/template bank and rights-bound reuse",
    "blocker": "Product-owner-requested v2.4 target. Versioned source/derivative, per-market rights, exact approval, where-used and withdrawal evidence; independent acceptance remains. Close-out Y1 (30 Nov 2026): delivered source-pinned derivative draft/review, rights scope, evergreen proposals and source withdrawal flags. Remaining: scheduled sweep, multi-asset where-used and content-series scheduling; independent acceptance. Close-out Z3 (29 Nov 2026, in-house): delivered the scheduled sweep (lapsed rights expire and flag their uses; approved derivatives past review date return to review) on the cadence pass, and multi-asset where-used (derivatives, templates, publications, renders, motion storyboards, designs pinning the image, rights attachments, with current clearance). Remaining: content-series scheduling and independent acceptance. Close-out Z6b (30 Nov 2026): delivered bounded recurring internal plans from current approved derivative versions through the native cadence. Remaining: independent acceptance."
  },
  {
    "id": "WF61",
    "name": "Supplier co-marketing and funding reconciliation",
    "release": "R4",
    "owner": "MarketingProduct",
    "state": "PARTIAL",
    "goal": "WF40/E38/E25/E14: joint plan, partner territory/rights, fund eligibility, approved delivery evidence, reimbursement claim and dispute reconciliation",
    "blocker": "Product-owner-requested v2.4 target. External supplier contract and finance authority, fund caps, duplicate expense prevention and verified settlement; independent acceptance remains. Build-24 X2 (29 Nov 2026): delivered Product-linked supplier funding draft, claim cap, duplicate expense check, independent decision and settlement reference. Remaining: integrated task/finance/CRM handoff, industry templates, operational acceptance and any applicable external release gates. Close-out Y4: Approved supplier co-funding handoff linked to allocation evidence. Remaining: detailed invoice linkage and verified settlement. Close-out Z6b (30 Nov 2026): delivered exact recorded invoice allocation links bound into supplier claim review. Remaining: provider reconciliation and independent acceptance. Round 3a (30 Nov 2026): The supplier co-funding screen displays eligible invoices and allocations in the claim currency."
  },
  {
    "id": "WF62",
    "name": "Internal and employer-brand communications",
    "release": "R2",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "goal": "E36/E02/E29/E37/WF39: authorized HR/management briefs, classified audience, internal brand and employee communications, independent review and feedback",
    "blocker": "Product-owner-requested v2.4 target. HR-approved minimized audience projection, employee rights, exact scope and private distribution gates; independent acceptance remains. Build-24 X2 (29 Nov 2026): delivered Classified communication draft, independent review and manual feedback. Remaining: integrated task/finance/CRM handoff, industry templates, operational acceptance and any applicable external release gates. Close-out Y4: Approved internal communication handoff and acceptance. Remaining: actual authorized distribution."
  },
  {
    "id": "WF63",
    "name": "Marketing quality and corrective action",
    "release": "R1",
    "owner": "MarketingIncidentResponseService",
    "state": "BUILT_AWAITING_ACCEPTANCE",
    "goal": "E26/E23/E37/E19: defect containment, root cause, corrective/preventive tasks, effectiveness verification and reopen/close; v2.5: support, agent diagnostics and corrective action",
    "blocker": "Product-owner-requested v2.4 target. Build-24 K6 (29 Nov 2026): delivered corrective and preventive action cases with a state machine, audit trail and independent closure. Close-out Y5 (30 Nov 2026): delivered native CAPA root-cause template evidence, linked incident and independent timed effectiveness review. Close-out Z4 (29 Nov 2026): added audited reopening, scheduled corrective follow-up and due effectiveness alerts in the existing cadence. Remaining: independent operational acceptance. Part XV R8 (7 Dec 2026): AI quality on the CMO dashboard — drafts kept as written, edited (VoiceEditEvidence), discarded and acceptance rate per source (template and simulated labelled as not AI), plus brain-run completed vs needed-a-person; recorded figures, no auto-action."
  },
  {
    "id": "WF64",
    "name": "Safety and product complaint escalation",
    "release": "R2",
    "owner": "Social & Community",
    "state": "BUILT_AWAITING_ACCEPTANCE",
    "goal": "E18/E19/E40/E25/E26: restricted intake of potential safety/product complaints, urgent qualified-human routing, acknowledgment and escalation evidence",
    "blocker": "Product-owner-requested v2.4 target. Build-24 K6 (29 Nov 2026): delivered safety and complaint intake for every signed-in user: keyword screen (English and Arabic) that only routes, never assesses; CRITICAL cases due in 4 hours; forwarding requires a reference; independent closure. Remaining: connection to social/community intake (K7), tenant pharmacovigilance procedure configuration. Earlier note: Tenant-validated safety protocol and restricted access, no clinical/legal assessment or automated regulatory reporting; independent acceptance remains. Close-out Y5 (30 Nov 2026): delivered independently reviewed tenant safety procedure and linked community intake. Remaining: restricted specialist routing and applying procedure to all native intake surfaces. Close-out Z4b (30 Nov 2026): delivered restricted specialist routing and overdue acknowledgment takeover for quality, community, form, support and field inputs. Remaining: qualified protocol acceptance."
  },
  {
    "id": "WF65",
    "name": "Campaign closeout and lessons learned",
    "release": "R2",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "goal": "E06/E20/E21/E23/E38/WF11: reconcile tasks, assets, receipts, budget, outcomes, retained obligations and reviewed learning; v2.5: accepted exact output and evidence, review of unresolved obligations",
    "blocker": "Product-owner-requested v2.4 target. Build-24 X1 (29 Nov 2026): delivered snapshot-bound campaign closeout of linked tasks, commercial allocations, KPI observations, assets and publication references, tagged lessons, retained obligations and independent review. Remaining: full receipt and obligation reconciliation, archive/handover and governed learning ingestion. Close-out Y3: Bounded closeout obligations, archive preview and quarantined learning submission. Remaining: evidence-backed payment settlement and operational acceptance. Close-out Z6b (30 Nov 2026): delivered independently approved campaign settlement evidence linked to the matched invoice and closeout archive. Remaining: accounting settlement and independent acceptance. Lifecycle wiring (30 Nov 2026): a campaign cannot reach LEARNED until its close-out is review-accepted, nor ANALYZED without a reviewed result. Round 3a (30 Nov 2026): The settlement form uses the currency of the matched purchase allocation. R5f offers accepted close-out lessons for independently reviewed knowledge intake with explicit drafting-agent access. Independent acceptance remains. E16 live connectors (2 Dec 2026): read-only GA4, HubSpot, Google Ads and Meta Ads measurement sync matched by campaign code, recorded quarantined for independent review, no currency conversion; ad spend writes stay off. Remaining: developer token/app review, OAuth refresh and real-account verification."
  },
  {
    "id": "WF66",
    "name": "Marketing measurement operations and data quality",
    "release": "R2",
    "owner": "MarketingPerformanceService",
    "state": "PARTIAL",
    "goal": "E20/E21/E16/E26/WF11: versioned taxonomy, UTM/QR, source mappings, deduplication, freshness, metric lineage and audited corrections; v2.5: governed metric/report definition and source lineage",
    "blocker": "Product-owner-requested v2.4 target. Build-24 K6 (29 Nov 2026): delivered data-quality rules (stale AI reservations, old pending approvals, expired claim references and materials, future-dated observations) opening deduplicated cases. Remaining: scheduled runs (K7) and metric-level reconciliation against provider data. Earlier note: Source authorization, metric/currency/window semantics, missing vs zero, data quality and independent reconciliation acceptance remain. Close-out Y5 (30 Nov 2026): delivered reviewed stored-source comparison with missing-versus-zero distinction and native discrepancy case. Remaining: scheduled reconciliation and verified provider mappings. Close-out Z4b (30 Nov 2026): delivered daily UTC reconciliation of reviewed internal observations, with an audit and native discrepancy case. Remaining: external source mappings and independent acceptance. Part XV: daily figure checks (missing days, double imports, currency mismatch) run once per tenant per UTC day from the notification sweep, audited as SYSTEM."
  },
  {
    "id": "WF67",
    "name": "Localization and regional release",
    "release": "R2",
    "owner": "Creative & DAM",
    "state": "BUILT_AWAITING_ACCEPTANCE",
    "goal": "E12/E13/E14/E40/WF06/WF45: translation request, glossary/memory, locale/market/rights checks, qualified local review and exact asset release; v2.5: localized template/industry rules and qualified acceptance",
    "blocker": "Product-owner-requested v2.4 target. Local claim/product rights, RTL/accessibility and version-bound approval; no inherited source approval; independent acceptance remains. Close-out Y1 (30 Nov 2026): delivered source-pinned locale variants, separate translation and regional review and reused E40 checks. Remaining: market-specific product entitlement registry and rendered localization acceptance; independent acceptance. Close-out Z1 (29 Nov 2026, in-house, no new packages): delivered rendered localization acceptance for motion: every language version must be complete, pass reading-time checks and fit the frame before it renders. Remaining: market-specific product entitlement registry and independent acceptance. Close-out Z6b (30 Nov 2026): delivered independent market entitlement approval with exact product and locale checks during regional content review. Remaining: independent acceptance. Round 3a (30 Nov 2026): Market entitlement prices display and accept amounts in the selected currency."
  },
  {
    "id": "WF68",
    "name": "Customer education and lifecycle marketing",
    "release": "R4",
    "owner": "Email & Messaging",
    "state": "PARTIAL",
    "goal": "E29/E30/E09/E35/WF26/WF17/WF35: permissioned post-sale education, adoption, customer journey, expansion/retention feedback and handoff",
    "blocker": "Product-owner-requested v2.4 target. Customer lifecycle authority, purpose/frequency/suppression, support/CRM routing and independent acceptance remain; no send until existing channel gates. Build-24 X6 (29 Nov 2026): delivered consent-aware education sequence preview. Remaining: persisted journeys, scheduling and delivery; independent acceptance. Part XV A4: education journeys are now persisted (name, segment, start date, steps) with a computed calendar schedule; a second person with email:release must approve before a journey is active, and pause/retire are audited. Delivery is simulated only: the list shows due steps and consented synthetic recipients, never sends. Remaining: real lifecycle authority, suppression, channel delivery and independent acceptance. R9a (8 Dec 2026): the Email workspace now creates, submits and reviews persisted education journeys and displays their simulated calendar."
  },
  {
    "id": "WF69",
    "name": "SLA definition, measurement and escalation",
    "release": "R1",
    "owner": "MarketingWorkflowService",
    "state": "PARTIAL",
    "goal": "E37/E24/E26: versioned policy/calendar, reproducible clocks, warning, pause, breach, escalation and reporting",
    "blocker": "Product-owner-requested v2.5 target. Delivered 29 Nov 2026 (PARTIAL): pure business-hours SLA clock with warning/breach candidate keys, applied to community case deadlines; no escalation dispatch or exception workflow yet. Remaining: Working-time/DST, historical deadlines, authorized exceptions, idempotent escalation and independent acceptance remain. Close-out Y2 (30 Nov 2026): Delivered immutable calendar revisions, support deadline pins and audited pause/resume/extension. Remaining: automatic observance selection, K8 pause-aware cadence, full cross-owner escalation and acceptance. Close-out Z4 (29 Nov 2026): delivered pause-aware support escalation through the existing notification sweep. Remaining: observance selection and cross-owner escalation. Close-out Z4b (30 Nov 2026): delivered market-specific support calendar pins with exact national observances and cross-owner work, support and lead escalation. Remaining: independent operator acceptance. R8 (7 Dec 2026): pending approvals remind approvers once after approvals.reminderHours (default 24) and escalate once to managers after approvals.escalationHours (default 72), never to the requester. Workspace redesign (8 Dec 2026): The Settings automation section links to the existing approval routing and reminder controls using the current role permissions."
  },
  {
    "id": "WF70",
    "name": "Functional and industry management kit lifecycle",
    "release": "R1",
    "owner": "MarketingWorkflowService",
    "state": "BUILT_AWAITING_ACCEPTANCE",
    "goal": "S10/S12/WF44: versioned installable configuration bundles, functional and all 22 industry kits, dry-run, customization, upgrade and uninstall",
    "blocker": "Product-owner-requested v2.5 target. Signed references, compatible dependencies, owner approvals, restrictive overlays and no implicit grants; marketplace remains R5. Build-24 X4 (29 Nov 2026): delivered ten functional and all 22 industry starter kit suggestions with settings dry-run. Remaining: transactional installation, upgrades, customization and uninstall; independent acceptance. Close-out Y2 (30 Nov 2026): Delivered atomic reviewed install of native task templates/settings and drift-preserving uninstall. Remaining: approved version upgrade when catalog advances, native layout/rule defaults and full uninstall reconciliation. Close-out Z5b (30 Nov 2026): delivered versioned catalog upgrade and uninstall with reconciliation of unchanged owned services and preservation of tenant changes. Remaining: independent acceptance."
  },
  {
    "id": "WF71",
    "name": "Document lifecycle and controlled knowledge ingestion",
    "release": "R1",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "goal": "E05/E14/E33: scoped upload/download, file revision, quarantine, extraction, SOP review, indexed approved sources and revocation",
    "blocker": "Product-owner-requested v2.5 target. DAM storage owner retained; malware, ACL, rights, expiry, deletion, traceable retrieval and independent acceptance remain. Build-24 X5 (29 Nov 2026): delivered tenant-scoped text ingestion, review and revocation through the existing knowledge owner. Remaining: secure file storage, extraction, download and richer formats; independent acceptance. Close-out Y2 (30 Nov 2026): Delivered encrypted bounded local file vault, authenticated download and text intake. Remaining: PDF/DOCX extraction gated Y6, production key rotation, revocation linkage and acceptance. Close-out Y6 render (30 Nov 2026, approved packages pdf-lib, pptxgenjs, sharp, pdfjs-dist, mammoth, system ffmpeg; Noto fonts OFL): delivered PDF (pdfjs-dist, at most 200 pages) and DOCX (mammoth) text extraction for stored vault documents into the existing reviewed knowledge intake; scanned PDFs are refused (no OCR). Remaining: OCR, richer formats and independent acceptance. R9b (8 Dec 2026): Markdown, bounded CSV and HTML use deterministic plain-text extraction before the existing quarantine and independent review."
  },
  {
    "id": "WF72",
    "name": "Custom fields, forms and bounded business rules",
    "release": "R1",
    "owner": "Identity & Governance",
    "state": "BUILT_AWAITING_ACCEPTANCE",
    "goal": "WF22/E24/E25: typed tenant extension schema, forms, validation, safe expressions, version and migration",
    "blocker": "Product-owner-requested v2.5 target. No arbitrary code or policy bypass; owner-reviewed schemas, permissions, compatibility and independent acceptance remain. Build-24 X4 (29 Nov 2026): delivered versioned typed field definitions, reserved-key protection and server-side form validation preview. Remaining: custom values on object saves, layouts and bounded expression rules; independent acceptance. Close-out K10 (30 Nov 2026): delivered typed custom field values on campaign, task, event, asset, lead and engagement records, validated against the field definitions, owner-permission gated, versioned and audited. Remaining: values inside each owner's own save form, layouts and bounded expression rules; independent acceptance. Close-out Z5 (29 Nov 2026): delivered bounded conditional required-field expressions for preview and custom field value saves. Remaining: owner-native forms, layouts and independent acceptance. Close-out Z5b (30 Nov 2026): delivered configurable labelled field sections and ordering on the six native owner screens using the audited values owner. Remaining: independent acceptance."
  },
  {
    "id": "WF73",
    "name": "Cross-owner configuration release and rollback",
    "release": "R3",
    "owner": "MarketingWorkflowService",
    "state": "BUILT_AWAITING_ACCEPTANCE",
    "goal": "WF22/WF29/WF30/WF31: versioned change package, impact, isolated simulation, owner approvals, staged release, monitoring and rollback",
    "blocker": "Product-owner-requested v2.5 target. No parallel configuration owner or authority; signed dependencies, partial activation recovery, runtime version pinning and independent acceptance remain. Build-24 X4 (29 Nov 2026): delivered version-bound organization settings package preview and independent exact review. Remaining: staged application, monitoring and rollback across owners; independent acceptance. Close-out K10 (30 Nov 2026): delivered atomic apply of an independently approved package through the single settings writer, post-apply verification, and rollback that restores the prior values only when nothing changed since, with an append-only release log. Remaining: packages spanning owners beyond organization settings, staged/canary application and independent acceptance. Close-out Z5b (30 Nov 2026): delivered version-pinned packages spanning organization settings and the work service catalog, targeted canary application, verified promotion and rollback. Remaining: independent acceptance."
  },
  {
    "id": "WF74",
    "name": "Master data import, validation and reconciliation",
    "release": "R4",
    "owner": "Integration Hub",
    "state": "BUILT_AWAITING_ACCEPTANCE",
    "goal": "E16/E33/WF44: authorized staged imports, mapping, preview, dedupe, conflict and reconciliation with authoritative systems",
    "blocker": "Product-owner-requested v2.5 target. Source authority, row permissions, idempotency, secret-free export and independent acceptance remain; no unauthorized ERP/CRM writes. Build-24 X4 (29 Nov 2026): delivered bounded prepared-row import preview, normalized deduplication and explicit consent evidence validation. Remaining: CSV upload/mapping, authoritative batched commit and reconciliation; independent acceptance. Close-out Y2 (30 Nov 2026): Delivered mapped CSV staging, independent review, native synthetic contact/product/event batch commits with owner validation errors isolated by row and idempotent reconciliation. Remaining: approved updates, full import and load acceptance. Close-out Z5b (30 Nov 2026): delivered approved version-pinned native product and event updates, synthetic contact consent updates, bounded previews and a 10,000-row rehearsal. Remaining: independent acceptance. R7a bounds the transaction window for audited 100-row import commits under the restricted runtime role."
  },
  {
    "id": "WF75",
    "name": "Custom KPI, dashboard and report lifecycle",
    "release": "R2",
    "owner": "MarketingPerformanceService",
    "state": "PARTIAL",
    "goal": "E20/E21: metric definitions, approved dimensions, target and report layouts, scheduling, snapshot/export and access recheck",
    "blocker": "Product-owner-requested v2.5 target. Close-out R3H (30 Nov 2026): delivered independently reviewed KPI definitions for nine approved owner metrics with bounded filters, source lineage, recipient and source permission checks, and daily internal history. Named dashboard layouts assemble catalogued widgets. Reports use separately defined report types and schedules. Remaining: user-authored metrics, widgets and report templates outside the existing catalogs, and independent acceptance. Part XV: scheduled internal CMO summary report (cmo-summary) on the existing report schedules; recipients are active users of the organization, brand-scoped members are left out, and each viewer sees only figures their role allows. Part XV A3: users can now author ratio KPIs (one catalog metric divided by another, with filters); authors and viewers need every source permission, currencies are never mixed, money divided by a count stays money, and a zero or missing divisor shows no data. Free-form widgets and report templates outside the catalogs remain; independent acceptance remains. Part XV C9c (8 Dec 2026): user-authored report templates (MarketingReportTemplate, FORCE RLS) choose and order columns of one catalogued report plus approved custom KPIs; a second person approves; the report owner still builds every figure under the viewer's permissions, hidden KPIs are noted and missing data reads No data; approved templates can be scheduled to the in-app inbox and stop delivering once retired. Remaining: dashboard widget authoring (Codex R9d) and independent acceptance. R9d (8 Dec 2026): dashboard authors can order and size catalogued widgets and approved custom KPIs. Viewers receive access placeholders for restricted sources."
  },
  {
    "id": "WF76",
    "name": "Application support and administrative service lifecycle",
    "release": "R1",
    "owner": "MarketingIncidentResponseService",
    "state": "BUILT_AWAITING_ACCEPTANCE",
    "goal": "S12/S13/WF41/WF69: help, tickets, SLA, investigation, resolution, acknowledgment, reopen and privacy-safe diagnostics",
    "blocker": "Product-owner-requested v2.5 target. Existing incident and tenancy owners retained; scoped operator support, evidence, redaction and independent acceptance remain. Build-24 X4 (29 Nov 2026): delivered requester-scoped support tickets, WF69 deadline, assignment, resolution, acknowledgment and reopen. Close-out K8 (29 Nov 2026): delivered overdue support notifications to the assignee (or support managers when unassigned) and resolution notices to the requester. Remaining: operator diagnostics and service-level coverage; independent acceptance. Close-out Y2 (30 Nov 2026): Delivered support clock history and privacy-safe worker diagnostics. Remaining: full cadence integration and independent acceptance. Close-out Z4 (29 Nov 2026): delivered pause-aware cadence on the native support clock. Remaining: independent acceptance."
  },
  {
    "id": "WF77",
    "name": "Competitor intelligence and competitive response",
    "release": "R3",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "goal": "E03/E17/E33/E44/WF36: scoped competitor profiles, market/product/price/ad/web/event observations, historical comparisons, evidence and response proposals",
    "blocker": "Product-owner-requested v2.5 target. Build-24 K6 (29 Nov 2026): delivered competitor benchmark against our own latest observation with gap analysis and response ideas; fast-lane drafts for responses. Remaining: authorized competitor data sources and ad-library observations. Earlier note: Lawful acquisition and freshness, evidence versus inference, no invented competitor metrics, reviewed response and independent acceptance remain."
  },
  {
    "id": "WF78",
    "name": "Agent teaching through approved examples",
    "release": "R3",
    "owner": "MarketingLearningService",
    "state": "BUILT_AWAITING_ACCEPTANCE",
    "goal": "E05/E23/WF31: labelled positive/negative examples, rights/purpose, annotation, reference and held-out corpora, reviewed feedback",
    "blocker": "Product-owner-requested v2.5 target. No automatic fine-tuning; license, ACL, corpus separation, revocation, evaluation and independent acceptance remain. Build-24 X5 (29 Nov 2026): delivered reviewed rights-bearing positive and negative teaching examples with held-out simulation. Remaining: runtime evaluation, retention and promotion; No automatic fine-tuning; independent acceptance. Close-out Z7b (30 Nov 2026): delivered runtime evaluation against independently reviewed, retained held-out examples and versioned expiry and retirement. Remaining: Independent acceptance."
  },
  {
    "id": "WF79",
    "name": "Agent conversations and collaborative task creation",
    "release": "R3",
    "owner": "BrainRunLedgerService",
    "state": "PARTIAL",
    "goal": "S08/E24/E27/WF28: individual and group chat, scoped evidence, ASK/DISCUSS/PREPARE/EXECUTE modes, typed task preview and durable run linkage",
    "blocker": "Product-owner-requested v2.5 target. No chat-based authority escalation; participant ACL, cost/limits, exact approval, interruption recovery and independent acceptance remain. Build-24 X5 (29 Nov 2026): delivered owned simulation conversations and explicitly confirmed canonical human tasks. Remaining: group threads and actual governed model responses; independent acceptance. Close-out Z2 (29 Nov 2026, in-house): delivered group threads: the owner adds members (may post) and viewers (read only), audited and version-fenced; membership never grants other authority (task confirmation stays with the owner). Remaining: actual governed model responses (bucket B) and independent acceptance. R7b lets the conversation owner add or remove colleagues using the existing versioned participant workflow."
  },
  {
    "id": "WF80",
    "name": "Step-level acceptance and output evaluation",
    "release": "R1",
    "owner": "ApprovalService",
    "state": "BUILT_AWAITING_ACCEPTANCE",
    "goal": "E13/E24/E25/E26: input/output contracts, exact version/digest, hard gates, weighted rubrics, independent review, rework and downstream eligibility",
    "blocker": "Product-owner-requested v2.5 target. Delivered 29 Nov 2026 (PARTIAL): completed DAG output digest pinned to the approval scope so a changed output re-opens independent review. Remaining: No parallel approval engine; mandatory gates non-overridable, evaluator uncertainty, scoped exceptions and independent acceptance remain. Close-out Z2 (29 Nov 2026, in-house): delivered mandatory, non-overridable acceptance gates at decision time and a skip path that can never skip review gates or steps with acceptance criteria. Remaining: evaluator uncertainty and independent acceptance. Close-out round 2 (30 Nov 2026, in-house): delivered evaluator uncertainty handling in the one approval owner. A reviewer who cannot decide records what they are unsure about (named acceptance criteria, or the overall outcome) with a note, instead of guessing. The gate stays open and the requester is told. The unsure reviewer can no longer approve it (reassign a pinned gate) but may still reject it. A different reviewer must approve, and must write how the doubt was resolved; that resolution goes into the decision audit. The run inspector now shows acceptance checkboxes, recorded uncertainty and the resolution field. Remaining: independent acceptance."
  },
  {
    "id": "WF81",
    "name": "Creative resource discovery and licensed acquisition",
    "release": "R3",
    "owner": "Creative & DAM",
    "state": "PARTIAL",
    "goal": "E14/E16/E43: owned and authorized external discovery, license and purpose proof, scoped acquisition, scan, expiry and withdrawal",
    "blocker": "Product-owner-requested v2.5 target. No unauthorized asset download or training; project rights, receipts and revocation verified; actual external purchase/marketplace separately gated. Build-24 X3 (29 Nov 2026): delivered manual owned/licensed resource registry with independent evidence review. Remaining: rights-bound acquisition/download and actual reuse guard; independent acceptance. Close-out Y6 render (30 Nov 2026, approved packages pdf-lib, pptxgenjs, sharp, pdfjs-dist, mammoth, system ffmpeg; Noto fonts OFL): delivered the reuse guard: a licensed or UGC asset can only be attached inside its recorded grant. Remaining: rights-bound acquisition or download from stock providers (no provider calls); independent acceptance. Close-out Z6b (30 Nov 2026): delivered purpose- and territory-bound acquisition evidence over current owned and licensed resource rights. Remaining: licensed data, provider acquisition and independent acceptance."
  },
  {
    "id": "WF82",
    "name": "Editable template qualification and reuse",
    "release": "R2",
    "owner": "Creative & DAM",
    "state": "PARTIAL",
    "goal": "E11/E14/E32/E41/E42: template source/variables, render QA, independent rights review, version, local variants and delivery",
    "blocker": "Product-owner-requested v2.5 target. No arbitrary script, flattened source misrepresentation or inherited approval; source lineage, compatibility and independent acceptance remain. Close-out Y1 (30 Nov 2026): delivered real layered text/colour slot qualification and new native draft from approved template. Remaining: image slots, professional source formats and production renderer acceptance; independent acceptance. Close-out Z1 (29 Nov 2026, in-house, no new packages): delivered image slots: a template slot takes a current approved DAM raster pinned by revision id and digest (never copied into the source), qualified with a fixture so the layout leaves room, resolved and digest-checked at preview, and rasterised by the production renderer (sharp) to PNG. Remaining: professional source formats (PSD/AI/INDD) and independent acceptance."
  },
  {
    "id": "WF83",
    "name": "Human supervision and controlled agent intervention",
    "release": "R3",
    "owner": "BrainRunLedgerService",
    "state": "BUILT_AWAITING_ACCEPTANCE",
    "goal": "E24/E26: scoped inspect, guidance, pause, resume, reassign, revision, termination, fencing and reconciliation",
    "blocker": "Product-owner-requested v2.5 target. Typed audited controls, no retroactive changes or ambiguous effect replay; revocation, worker recovery and independent acceptance remain. Build-24 X5 (29 Nov 2026): delivered simulation profile pause and existing pending-run cancellation. Remaining: active run fencing, step controls and recovery; independent acceptance. Close-out K9 (30 Nov 2026): delivered supervisor pause, resume, guidance and terminate on offline DAG runs with lease fencing (lease cleared and generation bumped so in-flight workers fail their fence), an append-only supervision log enforced by trigger, and audit. Remaining: per-step controls (skip, retry, reassign within the run), brain-run parity and worker recovery drills; independent acceptance. Close-out Z2 (29 Nov 2026, in-house): delivered per-step controls inside a run: retry of a stuck or uncertain agent/command step, and skip of a non-gate step only after an independent supervisor's governed decision; every action audited and fenced (lease generation bumped). Remaining: brain-run parity and worker recovery drills (Z8); independent acceptance. Close-out Z8 (29 Nov 2026): delivered worker recovery drills (lease takeover, crashed render reclaim). Remaining: brain-run parity for step controls and independent acceptance. Close-out round 2 (30 Nov 2026, in-house): delivered brain-run parity in BrainRunLedgerService, with audited controls fenced by the run's last update. Pause and resume a run that has not started. Terminate a run: a worker still running loses its checkpoint fence. Retry the waiting step only when no agent execution completed or is still running for it. Reconcile adopts exactly one completed, un-checkpointed execution in the same transaction as its checkpoint. Skip the waiting non-final step only after a second supervisor approves; the causation chain then continues from the last executed step. Controls are in the Workforce tab. Nothing is replayed automatically. Remaining: independent acceptance."
  },
  {
    "id": "WF84",
    "name": "Knowledge gap and conflict resolution",
    "release": "R1",
    "owner": "MarketingLearningService",
    "state": "BUILT_AWAITING_ACCEPTANCE",
    "goal": "E05/E23/WF71: missing, stale or contradictory evidence, source owner clarification, reviewed replacement, impact and revalidation",
    "blocker": "Product-owner-requested v2.5 target. Delivered 29 Nov 2026 (PARTIAL): an independently reviewed conflict between knowledge sources holds agent context retrieval and DAG evidence until a human resolves it. Remaining: No invented fact or silent overwrite; authority precedence, revoked context, dependency review and independent acceptance remain. Close-out Y5 (30 Nov 2026): delivered deterministic conflict scan and advisory precedence, existing reviewed graph hold path. Remaining: explicit conflict resolution/replacement and dependent-draft impact revalidation. Close-out Z3 (29 Nov 2026, in-house): delivered explicit governed resolution of a reviewed conflict: keep one source (the other is replaced through the shared revocation that scrubs chunks, memories, edges and skill proposals) or record both valid; proposer and decider must differ; the hold lifts on approval and the impact report lists workflow runs whose cited evidence must be re-checked (the evidence gate blocks them at their next step). Remaining: independent acceptance."
  },
  {
    "id": "WF85",
    "name": "AI workforce performance and development",
    "release": "R3",
    "owner": "AgentRuntime",
    "state": "BUILT_AWAITING_ACCEPTANCE",
    "goal": "WF27/WF31/E37/E20: role coverage, capacity, SLA, accepted quality, cost, diagnostics and human development plans",
    "blocker": "Product-owner-requested v2.5 target. No autonomous manifest/skill promotion; evidence and denominator, bounded role changes, retirement and independent acceptance remain. Build-24 X5 (29 Nov 2026): delivered simulation preview and acceptance counts. Remaining: runtime telemetry, evaluation and cost accounting; independent acceptance. Close-out Z7 (29 Nov 2026): delivered execution telemetry and permissioned estimated and verified costs from the existing ledgers. Remaining: runtime evaluation and independent acceptance. Close-out Z7b (30 Nov 2026): delivered recorded scores and held-out coverage tied to real execution IDs alongside existing internal model-budget telemetry. Remaining: Independent acceptance. R5b (1 Dec 2026): per-agent turnaround against a company target (on-time rate, median and slowest-5% duration, stuck and failed runs) with estimated spend, and automatic release of stale AI budget reservations."
  },
  {
    "id": "WF86",
    "name": "Verified first administrator onboarding",
    "goal": "Provision the signed organization and its first administrator, then continue through company setup.",
    "release": "R1",
    "owner": "TenantBrandService",
    "state": "PARTIAL",
    "blocker": "Part XVII.15: opt-in verified email access, mailbox registration and invitation binding with optional password. Delivery setup, staging and independent acceptance remain. Approved Part XII (v2.6) SaaS amendment. Close-out R3F: delivered first-administrator provisioning gated by a trusted, signed organization-owner claim. R4d adds a disposable K5 browser journey from signed onboarding through a separately reviewed internal post. Remaining: K5 execution and independent pilot acceptance."
  },
  {
    "id": "WF87",
    "name": "Localized and configurable workspace",
    "goal": "Arabic and English shell preferences, contextual help and tenant feature flags.",
    "release": "R1",
    "owner": "SettingsService",
    "state": "PARTIAL",
    "blocker": "Personal language overrides persist independently of other preferences. Approved Part XII (v2.6) SaaS amendment. Close-out R3F: delivered English and Arabic shell navigation, per-tab help and settings-owned tenant flags. R4d adds a shared Arabic message catalog and bilingual guides for the eight pilot tabs. Remaining: pilot review of inherited content and independent Arabic acceptance. R5h localizes organization structure, approvals cover, sessions, invitations, service levels and agency clients. Independent Arabic acceptance remains. R6f adds Arabic catalog coverage on additional planning, administration, content and publishing screens."
  },
  {
    "id": "WF88",
    "name": "Internal workspace usage",
    "goal": "Record and read tenant-only counts of allowed workspace events.",
    "release": "R1",
    "owner": "ReportingService",
    "state": "PARTIAL",
    "blocker": "Approved Part XII (v2.6) SaaS amendment. Close-out R3F: delivered opt-in collection and tenant-scoped inspection of 30 days of daily workspace-open counts. R4d adds an opt-in tenant activation funnel for onboarding, first campaign, approval and scheduled post. Remaining: independent funnel review."
  },
  {
    "id": "WF89",
    "name": "Guided marketing workspace",
    "goal": "Use native workflow screens and shared controls for normal marketing work.",
    "release": "R1",
    "owner": "Marketing Workspace",
    "state": "PARTIAL",
    "blocker": "Approved Part XII (v2.6) design-system amendment. Delivered the native campaign, review, strategy and scheduling surfaces (55ebf3b) and the merged R3a\u2013R3c money, structured-form and field-kit work (PR #227). R4b adds guided publication controls, scheduling links and disclosure choices. Remaining: K5 browser verification and independent usability acceptance."
  },
  {
    "id": "WF90",
    "name": "API and worker operations",
    "goal": "Operate the API and workers through readiness checks, structured diagnostics, rate limits and documented recovery.",
    "release": "R1",
    "owner": "Platform Operations",
    "state": "PARTIAL",
    "blocker": "Approved Part XII (v2.6) operations amendment. Delivered readiness, request metrics, redacted structured logs, rate limits and worker process mode (R3e and R4a, PR #227). R4c adds supervision for separate workers, an advisory gate and a disposable database backup and restore drill with tenant smoke reads. Remaining: independent deployment acceptance. R7b keeps raw metrics, delivery and worker diagnostics in the private operator API. Readiness remains available through the authenticated workspace."
    },
  {
    "id": "WF91",
    "name": "Pilot entitlements and manual invoices",
    "goal": "Apply the tenant's plan, seats and campaign quota, and record manual invoices without making payments.",
    "release": "R1",
    "owner": "Tenancy & Commercial",
    "state": "PARTIAL",
    "blocker": "Approved Part XII (v2.6) pilot amendment. Delivered optional campaign quota on the existing seat entitlement and audited manual invoice records. Remaining: owner plan and pricing decisions and independent pilot acceptance. R5c: optional monthly allowance of AI agent calls on the plan, enforced at reservation. Round 8 extends the restricted PostgreSQL runtime integration checks to co-pilot, CMO dashboard, production pipeline and growth services. The co-pilot tenant isolation assertion runs unconditionally in the database suite."
  },
  {
    "id": "WF92",
    "name": "Paid ads launch and budget rules",
    "goal": "Launch independently approved ads to Meta and Google ad accounts and move budget toward winners only within an owner-approved spend cap and rule.",
    "release": "R2",
    "owner": "Paid Media",
    "state": "PARTIAL",
    "blocker": "Approved Part XIII (v2.7) growth-loop amendment (6 Dec 2026). Built (G1): approved ad launch with digest-bound single-use dispatch, owner-approved budget rules with a pure evaluator (hard cap, max share moved, same currency only), proposed/auto moves, reversal, audit and FORCE RLS; SIMULATION when the ads.*.manage gate is blocked. Remaining: Meta and Google app review and real-account verification, provider-reported period spend for the cap, and independent acceptance. R8 (7 Dec 2026): launching an approved ad now needs the separate HIGH permission ads:launch (administrators and marketing directors). Round 8 verifies both ad launch adapters stop before transport when any of the five live connector conditions fails."
  },
  {
    "id": "WF93",
    "name": "Unified social inbox and buyer tagging",
    "goal": "Read comments and direct messages across Instagram, Facebook and TikTok, suggest replies, tag likely buyers and send an approved lead link.",
    "release": "R2",
    "owner": "Social & Community",
    "state": "PARTIAL",
    "blocker": "Approved Part XIII (v2.7) growth-loop amendment (6 Dec 2026). Built (G2): inbox.meta and inbox.tiktok ingestion (idempotent, retention-bounded), English/Arabic buyer tagging with human override, lead candidates, suggested replies, human send via reply.meta, independently approved templates with opt-in auto-send (inbox.autoReplyTemplates, off); SIMULATION feed and sends when gated. Remaining: Meta and TikTok app review, live DM replies (no recipient ids stored), a TikTok reply connector, and independent acceptance."
  },
  {
    "id": "WF94",
    "name": "Lead capture page and tracking links",
    "goal": "Give every publication and ad a tracking link and a hosted lead page that records consent and the post or ad the lead came from.",
    "release": "R2",
    "owner": "Demand & Leads",
    "state": "PARTIAL",
    "blocker": "Approved Part XIII (v2.7) growth-loop amendment (6 Dec 2026). Built (G3): unguessable first-party tracking links with UTM tags and bot-filtered daily visit counts, a hosted consented lead page (tenant from the link code only, rate limits, honeypot, consent digest) writing real leads with source attribution, and erasure. Remaining: production domain and consent text set by the owner, and independent acceptance."
  },
  {
    "id": "WF95",
    "name": "Daily revenue brief",
    "goal": "Each morning show which ad or post produced which lead, booked call and customer, and what to spend next, from reviewed figures only.",
    "release": "R2",
    "owner": "Measurement",
    "state": "PARTIAL",
    "blocker": "Approved Part XIII (v2.7) growth-loop amendment (6 Dec 2026). Built (G3): revenue brief per campaign, channel and post or ad (visits, leads, qualified, opportunities, customers, spend and cost per lead) from reviewed figures, never converting currencies, with simulated figures labelled. Remaining: booking status and CRM-synced customers, WF92 next-spend source wiring, and independent acceptance."
  },
  {
    "id": "WF96",
    "name": "Marketing co-pilot conversation",
    "goal": "Let a user talk to an internal assistant that drafts the strategy, brief, storyboard and copy with them from approved context, saves them as drafts in their owning workspaces, and reviews any draft or campaign for mistakes.",
    "release": "R2",
    "owner": "AI Operations",
    "state": "PARTIAL",
    "blocker": "Part XV R8 (7 Dec 2026): grounded citations — every claim-like sentence in a campaign draft is cited to the approved claim, strategy message or objective it uses (claims first), with a grounding summary; uncited claims stay BLOCKERs. Approved Part XIV (v2.8) amendment (7 Dec 2026). Built (P3): a per-user conversation (strategy, brief, storyboard, copy) that drafts from the approved campaign context, runs in labelled guided mode without a provider, saves only DRAFTs through each owning service, and reviews drafts with rule checks plus capped AI comments; append-only messages, FORCE RLS, audit and a per-user rate limit. It never approves, publishes or spends. Remaining: real model provider configured by the owner, and independent acceptance. R8 (7 Dec 2026): saving a draft is now one transaction with the owner service, proven by a rollback test. Part XV R8: co-pilot depth — each rule comment carries a suggested fix (closest approved claim, https link, CTA, banned phrase), and regulated-topic wording is checked against the approved company context industry packs (BLOCKER for regulated packs, routed to the named reviewer)."
  },
  {
    "id": "WF97",
    "name": "CMO command dashboard",
    "goal": "One CMO view of budget against approved plan and actual spend, results by channel, leads and pipeline, approvals waiting, production status and AI cost, with every figure's source and review state shown.",
    "release": "R2",
    "owner": "Measurement",
    "state": "PARTIAL",
    "blocker": "Approved Part XIV (v2.8) amendment (7 Dec 2026). Built (P4): one CMO view of budget against approved plan and actual spend, results by channel, leads and pipeline, approvals waiting with age, production status and AI cost, each figure showing its source and review state. Production now follows approved context (P1: strategy, budget caps and claims gate drafting, ads and motion) and approved stages hand off to the next brain through the audited outbox (P2). Remaining: live analytics and ad connectors switched on, and independent acceptance. Part XV: scheduled internal CMO summary report (cmo-summary) on the existing report schedules; recipients are active users of the organization, brand-scoped members are left out, and each viewer sees only figures their role allows."
  },
  {
    "id": "WF98",
    "name": "Guided journey and first-run setup",
    "goal": "Send every user straight into the workspace, walk an administrator through company, brand voice, people, approval routing and a first campaign, and show each campaign's progress from brief to report.",
    "release": "R2",
    "owner": "Experience",
    "state": "PARTIAL",
    "blocker": "Approved Part XVI (v3.0) amendment (9 Dec 2026). C11a (9 Dec 2026): / redirects to the workspace and the legacy offline lab moved to /lab; administrators see a resumable setup checklist (company profile, brand voice, invite people, approval routing, first campaign) computed from the existing owners, never claiming a step they cannot read. The campaign journey bar reads the launch-spine state and offers brand-scoped, simulated handoffs and partial-progress recovery. The brand guard admits only the six scoped handoff method/path pairs. Remaining: independent end-to-end acceptance and operator-only access to /lab."
  },
  {
    "id": "WF99",
    "name": "Automation rules",
    "goal": "Let an authorised user define when/if/then rules that react to platform events with internal actions, approved by a second person and audited every time they fire.",
    "release": "R2",
    "owner": "Experience",
    "state": "PARTIAL",
    "blocker": "Approved Part XVI (v3.0) amendment (9 Dec 2026). C11b (9 Dec 2026): governed rules (draft, submit, second-person approval enforced in the service and the database, pause, resume, retire) over the platform's existing notification events, with conditions on severity, source and text; evaluated inside the notification sweep, idempotent per rule and event, capped per hour, never triggered by their own output, internal notifications only, audited per firing; a dry run over the last 7 days of delivered notifications. Remaining: task, approval-request and workflow actions, the Settings rule builder UI (Codex R11d) and independent acceptance."
  },
  {
    "id": "WF100",
    "name": "Customer identity and profile ingestion",
    "goal": "Bring a person into the plane from a CSV import or a WF94 lead capture, hashed and deduplicated by identity, with provenance on every row and rejected rows reported with their reasons.",
    "release": "R7",
    "owner": "Customer Data",
    "state": "PARTIAL",
    "blocker": "Approved Part XVII (v3.1, 10 December 2026) as XVII.2. Delivered: tenant and brand scoped import of up to 10,000 rows, identity hashed before it is stored, an existing identity matches instead of duplicating, traits carry their provenance, and every rejected row names its reason. Remaining: consent linkage against the E29 ledger, export, and independent acceptance."
  },
  {
    "id": "WF101",
    "name": "Segment definition, preview and snapshot",
    "goal": "Define a bounded segment over traits and events, preview its count, and freeze the membership as an immutable snapshot an approval can bind to.",
    "release": "R7",
    "owner": "Customer Data",
    "state": "PARTIAL",
    "blocker": "Approved Part XVII (v3.1, 10 December 2026) as XVII.2. Delivered: a bounded grammar with a fixed depth and node budget, compilation to parameterised SQL (no value is ever interpolated), a preview count, and an immutable snapshot whose hash is stable for the same membership. Remaining: the 100,000-profile load measurement, binding the snapshot hash into the approval request itself, and independent acceptance."
  },
  {
    "id": "WF106",
    "name": "Rule pack authoring, signing and activation",
    "goal": "Author a pack against the published schema, validate it with the CLI, sign it, activate it append-only, and bind its version and reviewer roles into the approvals it governs.",
    "release": "R7",
    "owner": "Compliance Engineering",
    "state": "PARTIAL",
    "blocker": "Approved Part XVII (v3.1, 10 December 2026) as XVII.7. Delivered: schema validation with named field errors, floor rejection naming the floor, ed25519 verification against the configured key id, append-only activation that refuses a version that is not newer and supersedes the previous one, staleness evidence for approvals the new version now fails, re-affirmation periods and the single-approver fact on the approval record, and a CLI that validates a third-party pack without platform source. Remaining: the regulatory owner\'s wording sign-off, the managed key service, and independent acceptance."
  },
  {
    "id": "WF110",
    "name": "Brand core onboarding",
    "goal": "E02 · Guide the first administrator through kit, voice, industry and offerings and propose a revision for independent approval.",
    "release": "R1",
    "owner": "BrandMasterRevision",
    "state": "PARTIAL",
    "blocker": "Part XVIII. Tranche 1 (PR #373) delivered the guided brand view. Remaining: add the first-run redirect from WF98, submit revisions for independent approval and obtain acceptance."
  },
  {
    "id": "WF111",
    "name": "Year close",
    "goal": "E38 · Archive the plan, results, lessons and brand review and open the next year in draft.",
    "release": "R2",
    "owner": "CampaignService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Part XVIII. The E54 year-end archive and controlled carry-over to the next draft are missing."
  },
  {
    "id": "WF112",
    "name": "Annual plan and budget draft",
    "goal": "E38 · Use CMO goals and strategies, E55 brand context and prior results to propose a plan and budget.",
    "release": "R2",
    "owner": "CampaignService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Part XVIII. Build the deterministic template first and label the AI draft and its template basis. No provider calls without owner authorization."
  },
  {
    "id": "WF113",
    "name": "Plan review and approval",
    "goal": "E25 · Show the CMO plan, budget and spend by channel and campaign before an independent decision.",
    "release": "R1",
    "owner": "ApprovalService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Part XVIII. The annual comparison and approval handoff are missing. The drafter cannot approve the plan."
  },
  {
    "id": "WF114",
    "name": "Role distribution",
    "goal": "E37 · Distribute an approved plan into role-owned work with volume targets and WF42 cadence.",
    "release": "R1",
    "owner": "MarketingWorkflowService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Part XVIII. Plan allocation, role-specific visibility and target scheduling are missing."
  },
  {
    "id": "WF115",
    "name": "Governed agent production",
    "goal": "E27 · Combine brand core, strategy, objective and campaign for a distributed target and route the studio draft to its role holder for review.",
    "release": "R3",
    "owner": "GovernedModelService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Part XVIII. The shared context and target-to-studio handoff are missing. The drafting agent cannot approve or publish."
  },
  {
    "id": "WF116",
    "name": "Daily production queue",
    "goal": "E37 · Create daily draft slots nightly from WF114 role targets and fill them through WF115.",
    "release": "R1",
    "owner": "MarketingWorkflowService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Part XVIII. Slot creation and explicit rollover or flagging of missed work are missing."
  },
  {
    "id": "WF117",
    "name": "Brand consistency gate",
    "goal": "E13 · Score palette, banned words, disclaimers and tone against E55 before review. Show findings to the reviewer.",
    "release": "R2",
    "owner": "BrandMasterService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Part XVIII. Build deterministic scoring and block failed submissions. The gate must never decide approval."
  },
  {
    "id": "WF118",
    "name": "Approval nudges and escalation",
    "goal": "E25 · Use existing approval deadlines and the notification outbox to remind the reviewer and then escalate to the CMO.",
    "release": "R1",
    "owner": "ApprovalService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Part XVIII. Overdue target reminders and the escalation sequence are missing."
  },
  {
    "id": "WF119",
    "name": "Plan drift watch",
    "goal": "E38 · Compare weekly spend and output against approved targets and alert the CMO to overspend, under-delivery or idle channels.",
    "release": "R2",
    "owner": "CampaignService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Part XVIII. Build the weekly comparison and proposed amendment through WF113. Never change the approved plan automatically."
  },
  {
    "id": "WF120",
    "name": "Learning loop",
    "goal": "E23 · Summarize performance against each target weekly and quarterly for the next plan draft.",
    "release": "R3",
    "owner": "MarketingLearningService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Part XVIII. The target summaries and evidence handoff to WF112 are missing. Evidence cannot decide the plan."
  },
  {
    "id": "WF121",
    "name": "Repurposing and reuse",
    "goal": "E11 · Use WF60 content reuse plans to propose channel, length and language variants of an approved asset.",
    "release": "R2",
    "owner": "Creative & DAM",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Part XVIII. The approved asset trigger and routing of derived drafts to the owner’s queue are missing."
  }
] as const satisfies readonly TargetDomain[];
export const TARGET_STUDIOS = [
  {
    "id": "S01",
    "name": "Executive Command Center",
    "release": "R1",
    "owner": "MarketingCommandCenterService",
    "state": "PARTIAL",
    "goal": "Executive Command Center; v2.5: director chat, department decisions, workforce/capacity and ad executive view",
    "blocker": "Executive views deliver on the existing owners; next step: independent acceptance. Round 11a (9 Dec 2026): the Insights and Home hub navigation opens the existing studio sections and forwards legacy workspace links."
  },
  {
    "id": "S02",
    "name": "Market Intelligence Lab",
    "release": "R4",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "goal": "Market Intelligence Lab; v2.5: competitor center, research templates and source discrepancy queue",
    "blocker": "Market intelligence studio delivers on existing owners with labelled synthetic sources; next step: owner names licensed data sources (EXTERNAL_EFFECTS, deferred), then independent acceptance. Round 11a (9 Dec 2026): the Insights hub navigation opens the existing studio sections and forwards legacy workspace links."
  },
  {
    "id": "S03",
    "name": "Campaign & Journey Studio",
    "release": "R2",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "goal": "Campaign & Journey Studio; v2.5: advertising campaign planning, approval and governed execution",
    "blocker": "Next step: independent acceptance. Round 11a (9 Dec 2026): the Plan hub navigation opens the existing studio sections and forwards legacy workspace links."
  },
  {
    "id": "S04",
    "name": "Creative & Brief Studio",
    "release": "R2",
    "owner": "Creative & DAM",
    "state": "PARTIAL",
    "blocker": "Internal simulated operator surface exists; full external integration and independent acceptance remain Round 11a (9 Dec 2026): the Create hub navigation opens the existing studio sections and forwards legacy workspace links.",
    "goal": "Creative & Brief Studio; v2.5: resource bank, template library, teaching examples and collaborative proofing"
  },
  {
    "id": "S05",
    "name": "Social & Community Studio",
    "release": "R2",
    "owner": "Social & Community",
    "state": "PARTIAL",
    "blocker": "Internal simulated operator surface exists; full external integration and independent acceptance remain Round 11a (9 Dec 2026): the Publish hub navigation opens the existing studio sections and forwards legacy workspace links."
  },
  {
    "id": "S06",
    "name": "Email & Messaging Studio",
    "release": "R2",
    "owner": "Email & Messaging",
    "state": "PARTIAL",
    "blocker": "Internal simulated operator surface exists; full external integration and independent acceptance remain Round 11a (9 Dec 2026): the Create hub navigation opens the existing studio sections and forwards legacy workspace links."
  },
  {
    "id": "S07",
    "name": "Conversion & Revenue Studio",
    "release": "R4",
    "owner": "Conversion & Growth",
    "state": "PARTIAL",
    "blocker": "Internal simulated operator surface exists; full external integration and independent acceptance remain Round 11a (9 Dec 2026): the Insights and Publish hub navigation opens the existing studio sections and forwards legacy workspace links.",
    "goal": "Conversion & Revenue Studio; v2.5: ad performance, conversion and report builder"
  },
  {
    "id": "S08",
    "name": "Agent Studio",
    "release": "R3",
    "owner": "AgentRuntime",
    "state": "BUILT_AWAITING_ACCEPTANCE",
    "goal": "Agent Studio; v2.5: tenant agent setup, individual/group chat, playground, benchmark and supervision console" ,
    "blocker": "Build-24 X5 (29 Nov 2026): delivered workforce profile, teaching, conversation and supervision screens. Remaining: full runtime Agent Studio and integrations; independent acceptance. Close-out K9 (30 Nov 2026): delivered agent teams in the AI agents workspace. Remaining: full runtime Agent Studio and integrations; independent acceptance. Close-out Z7b (30 Nov 2026): delivered Agent Studio access to runtime policies, reviewed canaries, live execution evaluation records and retention controls. Remaining: Independent acceptance. Round 11a (9 Dec 2026): the Create and Home hub navigation opens the existing studio sections and forwards legacy workspace links."
  },
  {
    "id": "S09",
    "name": "Workflow Studio",
    "release": "R3",
    "owner": "MarketingWorkflowService",
    "state": "PARTIAL",
    "goal": "Workflow Studio; v2.5: user no-code workflow, typed step acceptance, SLA and intervention",
    "blocker": "Close-out K9 (30 Nov 2026): delivered a product Workflow Studio over the canonical blueprint draft: step table and flow editor, typed step contracts (label, SLA hours, acceptance criteria), the staged compile pipeline (parse, type, owner, policy, graph, cost, simulate, package) with an offline-signable digest, governed release (propose signed, independent approve, activate, revoke) and run supervision. Remaining: visual canvas editing, executable SLA/acceptance enforcement in the runtime, effectful node types (domain command, MCP/A2A, schedule, loop) and independent acceptance. Close-out Z2 (29 Nov 2026, in-house): delivered a visual canvas (layered layout, click-to-connect with loop and start/end refusal, click-to-remove) editing the same graph JSON, parameter editors for wait/internal action/repeat nodes, and run controls for retry, independent skip and moving a run to the active release. Remaining: drag-to-position layouts, MCP/A2A nodes (bucket B) and independent acceptance. Close-out round 2 (30 Nov 2026, in-house): delivered drag-to-position canvas layouts. Drag a step to place it, or select it and move it with the arrow keys; positions snap to a grid and stay on the canvas. Positions are saved with the draft as presentation only (validated, pruned for removed steps): they never enter the graph, the compile report or the signed manifest, and the digest is unchanged. Auto-arrange returns to the automatic layout. Recovery nodes show their target on the canvas. Remaining: external editor hand-off (bucket B) and independent acceptance. Round 11a (9 Dec 2026): the Plan hub navigation opens the existing studio sections and forwards legacy workspace links."
  },
  {
    "id": "S10",
    "name": "Blueprint Studio",
    "release": "R3",
    "owner": "MarketingWorkflowService",
    "state": "PARTIAL",
    "goal": "Blueprint Studio; v2.5: functional/industry kit, forms and cross-owner configuration package management",
    "blocker": "Close-out K9 (30 Nov 2026): delivered a Blueprint Studio for workflow and team definitions: version lineage against releases, structural diff, JSON package export and verified import that always recompiles and never inherits approval. Remaining: functional/industry kit packaging and cross-owner configuration packages (X4/Y2, K10), natural-language draft generation, signed package import with dependency scan and migration of in-flight runs; independent acceptance. Close-out Z7b (30 Nov 2026): delivered portable workflow kit manifests, trusted signed import, dependency revalidation, and an approval-free draft handoff. Remaining: Provider-gated authoring decisions and independent acceptance. Round 11a (9 Dec 2026): the Plan hub navigation opens the existing studio sections and forwards legacy workspace links."
  },
  {
    "id": "S11",
    "name": "Knowledge & Learning Studio",
    "release": "R3",
    "owner": "MarketingLearningService",
    "state": "BUILT_AWAITING_ACCEPTANCE",
    "goal": "Knowledge & Learning Studio; v2.5: document center, approved teaching corpora, prompt/skill library and conflict resolution",
    "blocker": "Close-out Z5b (30 Nov 2026): delivered a Knowledge Studio library joining live document corpora, approved teaching evidence, native prompt and skill records and the conflict workflow. Remaining: independent acceptance. Round 11a (9 Dec 2026): the Knowledge hub navigation opens the existing studio sections and forwards legacy workspace links."
  },
  {
    "id": "S12",
    "name": "Administration & Settings",
    "release": "R1",
    "owner": "Identity & Governance",
    "state": "PARTIAL",
    "goal": "Administration & Settings; v2.5: organization/access, SLA, configuration, industry kits, forms, data, reports, support and subscription administration" ,
    "blocker": "Build-24 X4 (29 Nov 2026): delivered configuration and support workspace components over existing settings, role and approval owners. Remaining: integrated releases, imports, KPI/report lifecycle, subscriptions and offboarding; independent acceptance. Close-out K10 (30 Nov 2026): delivered configuration release apply/rollback, custom field values and custom KPIs in the configuration and goals workspaces. Close-out Z5b (30 Nov 2026): delivered internal offboarding readiness evidence, an independent reviewer, scheduled handoff and cancellation for the existing subscription administration. Remaining: commercial billing and independent acceptance. Round 11a (9 Dec 2026): the Settings hub navigation opens the existing studio sections and forwards legacy workspace links."
  },
  {
    "id": "S13",
    "name": "Operations & Reliability",
    "release": "R0",
    "owner": "MarketingIncidentResponseService",
    "state": "BUILT_AWAITING_ACCEPTANCE",
    "blocker": "Close-out Z8 (29 Nov 2026): worker health, incidents, supervision and recovery exist, with SRE drills (lease takeover, outbox replay, crashed render, backup and restore) as tests. Remaining: independent acceptance. Round 11a (9 Dec 2026): the Settings hub navigation opens the existing studio sections and forwards legacy workspace links.",
    "goal": "Operations & Reliability; v2.5: supervision/recovery, support, incidents, security and diagnostics"
  }
] as const satisfies readonly TargetDomain[];
export const TARGET_BRAINS = [
  {
    "id": "B01",
    "name": "Executive Director",
    "canonicalAgentId": "MKT-CMO-001",
    "state": "COGNITIVE_ALIAS_TARGET"
  },
  {
    "id": "B02",
    "name": "Business and Brand",
    "canonicalAgentId": "MKT-BRAND-001",
    "state": "COGNITIVE_ALIAS_TARGET"
  },
  {
    "id": "B03",
    "name": "Market and Audience",
    "canonicalAgentId": "MKT-STR-001",
    "state": "COGNITIVE_ALIAS_TARGET"
  },
  {
    "id": "B04",
    "name": "Strategy",
    "canonicalAgentId": "MKT-CMO-001",
    "state": "COGNITIVE_ALIAS_TARGET"
  },
  {
    "id": "B05",
    "name": "Creative",
    "canonicalAgentId": "MKT-CREATIVE-001",
    "state": "COGNITIVE_ALIAS_TARGET"
  },
  {
    "id": "B06",
    "name": "Community",
    "canonicalAgentId": "MKT-SOC-001",
    "state": "COGNITIVE_ALIAS_TARGET"
  },
  {
    "id": "B07",
    "name": "Performance",
    "canonicalAgentId": "MKT-ANA-001",
    "state": "COGNITIVE_ALIAS_TARGET"
  },
  {
    "id": "B08",
    "name": "Risk and Scientific",
    "canonicalAgentId": "MKT-SCI-001",
    "state": "COGNITIVE_ALIAS_TARGET"
  },
  {
    "id": "B09",
    "name": "Learning",
    "canonicalAgentId": "MKT-ANA-001",
    "state": "COGNITIVE_ALIAS_TARGET"
  },
  {
    "id": "B10",
    "name": "Commercial",
    "canonicalAgentId": "MKT-GROWTH-001",
    "state": "COGNITIVE_ALIAS_TARGET"
  }
] as const satisfies readonly TargetAlias[];
export const TARGET_PERSONAS = [
  {
    "id": "AG-DIRECTOR",
    "name": "Marketing Director",
    "canonicalAgentId": "MKT-CMO-001",
    "state": "PERSONA_ALIAS_TARGET"
  },
  {
    "id": "AG-BRAND",
    "name": "Branding",
    "canonicalAgentId": "MKT-BRAND-001",
    "state": "PERSONA_ALIAS_TARGET"
  },
  {
    "id": "AG-PRICE",
    "name": "Pricing and Promotions",
    "canonicalAgentId": "MKT-PM-001",
    "state": "PERSONA_ALIAS_TARGET"
  },
  {
    "id": "AG-PRODUCT",
    "name": "Product Marketing",
    "canonicalAgentId": "MKT-PM-001",
    "state": "PERSONA_ALIAS_TARGET"
  },
  {
    "id": "AG-LOYAL",
    "name": "Loyalty and Retention",
    "canonicalAgentId": "MKT-CRM-001",
    "state": "PERSONA_ALIAS_TARGET"
  },
  {
    "id": "AG-MARKET",
    "name": "Market Intelligence",
    "canonicalAgentId": "MKT-STR-001",
    "state": "PERSONA_ALIAS_TARGET"
  },
  {
    "id": "AG-CREATIVE",
    "name": "Creative",
    "canonicalAgentId": "MKT-CREATIVE-001",
    "state": "PERSONA_ALIAS_TARGET"
  },
  {
    "id": "AG-SOCIAL",
    "name": "Social Ops",
    "canonicalAgentId": "MKT-SOC-001",
    "state": "PERSONA_ALIAS_TARGET"
  },
  {
    "id": "AG-EMAIL",
    "name": "Email and Journey",
    "canonicalAgentId": "MKT-CRM-001",
    "state": "PERSONA_ALIAS_TARGET"
  },
  {
    "id": "AG-COMMUNITY",
    "name": "Community and Reputation",
    "canonicalAgentId": "MKT-SOC-001",
    "state": "PERSONA_ALIAS_TARGET"
  },
  {
    "id": "AG-ANALYTICS",
    "name": "Performance",
    "canonicalAgentId": "MKT-ANA-001",
    "state": "PERSONA_ALIAS_TARGET"
  },
  {
    "id": "AG-GOVERNANCE",
    "name": "Risk Review Assistant",
    "canonicalAgentId": "MKT-SCI-001",
    "state": "PERSONA_ALIAS_TARGET"
  },
  {
    "id": "AG-ADS",
    "name": "Advertising and Paid Media Manager",
    "canonicalAgentId": "MKT-ANA-001",
    "state": "PERSONA_ALIAS_TARGET"
  }
] as const satisfies readonly TargetAlias[];
export const TARGET_BLUEPRINT_VERSION='3.0' as const;
/** The date this registry revision records, used to check that a deferred review date is in the future. */
export const TARGET_AS_OF_DATE='2026-12-15' as const;
/** The lifecycle order of the states, for reports and for reading the rules table. */
export const TARGET_STATES:readonly TargetState[]=['NOT_IMPLEMENTED','DRAFT_ONLY','PARTIAL','BUILT_AWAITING_ACCEPTANCE','VERIFIED_IMPLEMENTED','DEFERRED','BLOCKED_EXTERNAL'];
/** Every state change has a stated entry condition. VERIFIED_IMPLEMENTED is reachable only from PARTIAL, and only
 * with a PASS acceptance record that carries a customer action (acceptance-records.ts enforces that part). */
export const TARGET_STATE_RULES:Readonly<Record<TargetState,{canEnterFrom:readonly TargetState[];requires:string}>>={
 NOT_IMPLEMENTED:{canEnterFrom:['DRAFT_ONLY','DEFERRED'],requires:'nothing'},
 DRAFT_ONLY:{canEnterFrom:['NOT_IMPLEMENTED','DEFERRED'],requires:'a note in blocker naming what was drafted'},
 PARTIAL:{canEnterFrom:['DRAFT_ONLY','DEFERRED','VERIFIED_IMPLEMENTED','BUILT_AWAITING_ACCEPTANCE'],requires:'a dated note in blocker naming what is delivered and what remains'},
 BUILT_AWAITING_ACCEPTANCE:{canEnterFrom:['PARTIAL'],requires:'a dated note in blocker whose last Remaining clause names independent acceptance and no other outstanding item'},
 VERIFIED_IMPLEMENTED:{canEnterFrom:['PARTIAL','BUILT_AWAITING_ACCEPTANCE'],requires:'a PASS acceptance record with a customer action'},
 DEFERRED:{canEnterFrom:['NOT_IMPLEMENTED','DRAFT_ONLY','PARTIAL','BUILT_AWAITING_ACCEPTANCE','BLOCKED_EXTERNAL'],requires:'deferred.reason and a future deferred.reviewDate'},
 BLOCKED_EXTERNAL:{canEnterFrom:['PARTIAL','BUILT_AWAITING_ACCEPTANCE'],requires:'a blocker naming the external dependency and the party outside this codebase who owns it'},
};
/** Whether one state may follow another. Reads TARGET_STATE_RULES; there is no second list of allowed moves. */
export function canTransition(from:TargetState,to:TargetState):boolean{
 return TARGET_STATE_RULES[to].canEnterFrom.includes(from);
}
/** The one state with a machine-checkable entry condition: the last sentence of the blocker that states outstanding
 * work must name acceptance and nothing else. Without this the state is a label anyone can apply to any row. */
const ACCEPTANCE_ONLY=/(?:(?:qualified|independent|operational|operator|pilot|usability|comparative|deployment|protocol)\s+)*acceptance/i;
export function acceptanceOnlyBlocker(blocker:string):boolean{
 const labelled=blocker.match(/(?:Remaining|remains)\s*:?\s*[^.]*\./g);
 const raw=labelled&&labelled.length
  ?labelled[labelled.length-1]!.replace(/^(?:Remaining|remains)\s*:?\s*/,'').replace(/\.$/,'').trim()
  :(blocker.match(/next step:\s*([^.]*)\./i)?.[1]?.trim()??null);
 if(!raw)return false;
 const items=raw.split(/;\s*|,\s*(?:and\s+)?|\s+and\s+/).map(x=>x.trim()).filter(Boolean);
 return items.length>0&&items.every(item=>ACCEPTANCE_ONLY.test(item)&&ACCEPTANCE_ONLY.exec(item)![0].length===item.length);
}
const ISO_DAY=/^\d{4}-\d{2}-\d{2}$/;
/** Every way a set of rows breaks the state rules, as readable strings. Pure, so a test can hand it fake rows. */
export function registryStateProblems(items:readonly (readonly TargetDomain[])[]):string[]{
 const seen=new Set<string>(),problems:string[]=[];
 for(const group of items){
  for(const item of group){
   if(seen.has(item.id))problems.push('duplicated id '+item.id);
   seen.add(item.id);
   if(!item.owner||!item.owner.trim())problems.push('empty owner on '+item.id);
   if(item.state==='BUILT_AWAITING_ACCEPTANCE'&&!acceptanceOnlyBlocker(item.blocker??''))
    problems.push(item.id+' is BUILT_AWAITING_ACCEPTANCE but its blocker names work other than acceptance');
   if(item.state==='DEFERRED'){
    const d=item.deferred;
    if(!d||!d.reason||d.reason.trim().length<3)problems.push('deferred '+item.id+' has no reason');
    if(!d||!ISO_DAY.test(d.reviewDate)||Number.isNaN(Date.parse(d.reviewDate+'T00:00:00Z')))problems.push('deferred '+item.id+' has no review date');
    else if(d.reviewDate<=TARGET_AS_OF_DATE)problems.push('deferred '+item.id+' review date '+d.reviewDate+' is not in the future');
   }else if(item.deferred!==undefined)problems.push(item.id+' is '+item.state+' but carries a deferral');
  }
 }
 return problems;
}
/** Throws when the real registry breaks the state rules (engines, workflows and studios; brains and personas are
 * aliases with no owner, release or lifecycle of their own): a deferred row without a reason and a future review date, a
 * non-deferred row carrying deferral, a duplicated id, or an empty owner. */
export function assertRegistryStates():void{
 const problems=registryStateProblems([TARGET_ENGINES,TARGET_WORKFLOWS,TARGET_STUDIOS]);
 if(problems.length)throw new Error('Registry state rules violated - '+problems.join('; '));
}
export const TARGET_COUNTS = {engines:54,workflows:114,studios:13,brains:10,personas:13} as const;

/** One claim was withdrawn before it became a row, and it is recorded here rather than deleted, because the reason it
 * was wrong is the defect this register keeps finding: a security review reported that the customer erasure path
 * deleted nothing and issued a signed certificate saying it had. The reviewer's own parser required an explicit FOR
 * clause on CREATE POLICY and silently dropped every policy written without one, which defaults to FOR ALL and so
 * includes DELETE. The customer tables have that shape, the deletes work, and the certificate counts are real. A parser
 * that discards what it cannot parse and reports clean is the same habit as a gate that passes on an empty set.
 */
/** Defects in the tree the register must hold so they are not rediscovered from scratch. A row here is a declaration
 * with no reader, or a reference with no constraint: the two shapes that produce most of the defects this repository
 * makes. Each row names the file and line a reviewer can open, and the gate the defect actually blocks, because a row
 * that overstates its urgency is discounted along with the ones that do not. */
export type TargetDefectGate='PILOT'|'FIRST_REAL_SEND'|'GENERAL_AVAILABILITY';
export type TargetDefect={id:string;title:string;evidence:readonly string[];reasoning:string;blocker:string;gate:TargetDefectGate;owner:string};
export const TARGET_DEFECTS:readonly TargetDefect[]=[
 {id:'D01',title:'AgentConversationMessage has no relation to AgentConversation',
  evidence:['prisma/schema.prisma'],
  reasoning:'threadId is a plain String on AgentConversationMessage, so nothing stops a message pointing at a thread that does not exist and deleting a thread does not reach its messages. AgentConversationParticipant carries the relation on the same column, which is the proof it was meant to be there and was omitted on one table only.',
  blocker:'Add the thread relation and the foreign key on AgentConversationMessage; a migration that backfills or rejects orphan threadIds, and a test that a delete of a thread reaches its messages.',
  gate:'GENERAL_AVAILABILITY',owner:'MarketingOsSchema'},
 {id:'D02',title:'WorkflowExecution carries workflowType as a string, not a draft id',
  evidence:['prisma/schema.prisma'],
  reasoning:'No run can be traced to the draft that produced it, so which version ran is unanswerable from the schema. That makes acceptance evidence unable to name the version that was accepted, which is the field that makes an acceptance record worth anything.',
  blocker:'Bind a run to the exact draft and version it executed, and surface that version on the acceptance record; a test that two versions of one workflow produce distinguishable runs.',
  gate:'PILOT',owner:'MarketingOsWorkflow'},
 {id:'D03',title:'LiveEmailSender trusts eligibleContactIds instead of reading consent, and is never constructed',
  evidence:['apps/api/src/connectors/email-live-send.ts'],
  reasoning:'The only person-directed email path takes eligibility as an argument rather than reading the consent ledger, and it is never constructed outside its own file, so the path is dead code. It does not block the pilot, because nothing reaches a real person today: no live email source exists and the effects flag is off. It blocks the first commit that wires a real send.',
  blocker:'Read eligibility from the consent ledger inside the sender rather than accepting it as an argument, construct it from a live source, and prove a send refuses an ineligible contact.',
  gate:'FIRST_REAL_SEND',owner:'MarketingOsEmail'},
 {id:'D04',title:'reply.meta reaches a real person in a direct message with no consent concept',
  evidence:['apps/api/src/social-inbox.service.ts'],
  reasoning:'The reply path is wired and reaches a person, and it has no consent or suppression concept at all. It does not block the pilot because external effects are off by default, and it blocks the first commit that enables a real reply.',
  blocker:'Consult the consent ledger on the reply path before addressing a person, with a refusal test; reuse the ledger rather than adding a second suppression list.',
  gate:'FIRST_REAL_SEND',owner:'MarketingOsSocial'},
 {id:'D05',title:'campaign-publication declares a block reason nothing produces',
  evidence:['apps/api/src/campaign-publication.service.ts'],
  reasoning:'audience_consent_and_suppression_not_verified is an entry in SANDBOX_LIMITATIONS rather than a block reason anything emits, which is the declared-with-no-producer shape: a control that reads as present and is not. It does not block the pilot because no publication reaches a real channel today.',
  blocker:'Produce the reason from the consent ledger on the publication path, or delete the declaration; a test that a publication without verified consent returns that exact reason.',
  gate:'FIRST_REAL_SEND',owner:'MarketingOsPublish'},
 {id:'D06',title:'AgentConversation and AgentConversationMessage have no DELETE policy, and nothing deletes them',
  evidence:['prisma/migrations/20261129160000_x5_ai_workforce/migration.sql'],
  reasoning:'Both tables carry explicit SELECT, INSERT and UPDATE policies and no DELETE. Nothing deletes them and there is no DELETE route anywhere in the API, so the honest reading is that no delete is intended. The cascade the thread relation adds is therefore a schema invariant with no reachable trigger: it fires only where a delete is permitted, and today none is. This is not a missing policy, and a row that said missing would imply someone should add one.',
  blocker:'Decide whether a conversation thread may ever be deleted. If it may not, add the declared refusal the codebase already uses elsewhere (ProviderCredential_no_delete with USING false) so the intent is recorded in the schema rather than inferred from an absence.',
  gate:'GENERAL_AVAILABILITY',owner:'MarketingOsSchema'},
 {id:'D07',title:'validateErasureCertificate accepts a certificate that removed nothing',
  evidence:['packages/contracts/src/customer-plane.ts'],
  reasoning:'rowsRemoved is validated as a non-negative integer, so a certificate reporting zero removals would pass. It cannot be produced today because the deletes work, so this is a missing floor rather than a false certificate: hardening, not a compliance failure.',
  blocker:'Require a positive floor on the stores a request reached, with a test that a certificate reporting zero removals is rejected, and keep the floor out of the way of a store that legitimately holds nothing for that person.',
  gate:'GENERAL_AVAILABILITY',owner:'MarketingOsCustomerPlane'},
 {id:'D08',title:'110 of 185 tables have no delete coverage, and the census passes all 185',
  evidence:['prisma/schema.prisma'],
  reasoning:'75 tables carry either an explicit DELETE or a FOR ALL policy and 110 carry neither. The census counts policies and reports all 185 covered, which is why nobody has noticed. The gate this implies fails nothing today, so it is a documentation gate that forces a written reason for 110 tables, not a fix. Its prospective value is real: one of the 110 is User, and a staff-account erasure written tomorrow would silently no-op.',
  blocker:'Make every table declare its delete intent, in the shape ProviderCredential_no_delete already uses (an explicit USING false deny), and have the census fail on a table that declares neither a policy nor a reasoned refusal.',
  gate:'GENERAL_AVAILABILITY',owner:'MarketingOsSchema'},
 {id:'D09',title:'Two existing fetch call sites bypass any authorisation record',
  evidence:['apps/api/src/scientific-literature.connector.ts','apps/api/src/connectors/live-connector-transport.ts'],
  reasoning:'Neither takes a user-supplied URL, so neither is a defect today: both fetch addresses fixed in code. It is recorded because a governed egress path now exists (governed-web-acquisition.ts) and these two do not use it, so "one egress path" is a claim the code does not yet support. Making them use it is a behaviour change behind a review, not a refactor to slip into another branch.',
  blocker:'Decide whether every outbound fetch must pass the governed path. If yes, move both call sites with tests that prove the fixed addresses still resolve and that a refusal is recorded rather than thrown away.',
  gate:'GENERAL_AVAILABILITY',owner:'MarketingOsApi'},
 {id:'D10',title:'E01 cannot close on code alone: source authority needs a recorded owner decision',
  evidence:['packages/contracts/src/blueprint-v2.ts'],
  reasoning:'E01 blockers name two remaining halves. Authorised website extraction is work and now has a governed primitive. Source authority verification is a decision: the blocker itself records profileAuthoritative:false, and no amount of code makes a source authoritative. Recording it here as work would put a decision in the pile a developer can empty.',
  blocker:'The owner records which sources are authoritative for the business profile and on what evidence, so profileAuthoritative can be set true with a reason; until then E01 stays open whatever the code does.',
  gate:'GENERAL_AVAILABILITY',owner:'OwnerDecision'},
 {id:'D11',title:'The shared simulation badge renders its value and separator with no space between them',
  evidence:['apps/web/src/features/social/SocialPublishing.tsx'],
  reasoning:'At the Simulation badge the value and its separator are separate JSX children with a newline between them, and JSX drops a newline-only text node, so the reader sees Simulation: SUCCESSSUCCESS. A copy pass found it and correctly preserved the rendered English byte for byte rather than fixing it inside a translation diff, which is why it is a row and not a silent edit.',
  blocker:'Render the separator as its own text node or as part of one template string, and add a render test that asserts the visible text of that badge, so the next copy pass cannot preserve the defect again.',
  gate:'GENERAL_AVAILABILITY',owner:'MarketingOsSocial'},
 {id:'D12',title:'The defect register has no reader outside its own test',
  evidence:['packages/contracts/src/blueprint-v2.ts'],
  reasoning:'TARGET_DEFECTS is exported from the package root but nothing in the product reads it: the only consumer is its own test. A register nobody consults is the same defect it was built to record, a declaration with no reader, and it would rot like the fields it replaced. Recorded rather than quietly fixed, because the fix is a change to the launch gate rather than to this list.',
  blocker:'Have the go/no-go gate report the open defects that block the gate it is evaluating, so the list is read on every launch check and not only in CI.',
  gate:'GENERAL_AVAILABILITY',owner:'MarketingOsContracts'},
];
/** Defects the register holds, by the gate they block. */
export function defectsAtGate(gate:TargetDefectGate):readonly TargetDefect[]{return TARGET_DEFECTS.filter(d=>d.gate===gate);}
export const RELEASE_GATES = {
 R0:['Migration dry-run on existing data','Multi-process staging fault injection','Provider billing discrepancy governance','High vulnerability review','Restore drill'],
 R1:['Two tenants and agency grant isolation','PostgreSQL RLS on tenant tables','Scoped IAM/ABAC and entitlement checks','Exact content/audience approval binding','Versioned asset rights'],
 R2:['One tested social API capability','Approved post external intent and reconciliation','Editable design provenance','Email consent and suppression','Brief-to-publish UAT'],
 R3:['Bounded, versioned team and workflow compiler','Multi-model policy and cost settlement','MCP/A2A trust and tool governance','Hybrid knowledge ACL and memory deletion','Evaluated agent and skill release'],
 R4:['Lawful source acquisition','Verified CRM/PIM authority','Price margin and finance approvals','Loyalty financial liability','Conversion attribution provenance'],
 R5:['Paid media provider permissions','Messaging opt-in and templates','Influencer and commerce legal review','Marketplace package security'],
 R6:['A stranger completes signup to published asset unaided','Every plan limit is enforced server-side','An invoice reconciles to usage within 0.5%','One tenant moves between cells in rehearsal','Ten connectors certified'],
 R7:['Import, merge, unmerge and erasure each proven on real data','A segment snapshot is bound into an approval','A cross-tenant read is refused at the database role','A deletion certificate names every store']
} as const;
export type BlueprintInventory={
 version:typeof TARGET_BLUEPRINT_VERSION;asOfCommit:string;targetStateOnly:true;
 counts:typeof TARGET_COUNTS;engines:typeof TARGET_ENGINES;workflows:typeof TARGET_WORKFLOWS;
 studios:typeof TARGET_STUDIOS;brains:typeof TARGET_BRAINS;personas:typeof TARGET_PERSONAS;
 releaseGates:typeof RELEASE_GATES;
};
export function getBlueprintV2Inventory():BlueprintInventory {
 return {version:TARGET_BLUEPRINT_VERSION,asOfCommit:'8143dcc9521f8b51f7502126db16bf7c7359a817',
  targetStateOnly:true,counts:TARGET_COUNTS,engines:TARGET_ENGINES,
  workflows:TARGET_WORKFLOWS,studios:TARGET_STUDIOS,
  brains:TARGET_BRAINS,personas:TARGET_PERSONAS,releaseGates:RELEASE_GATES};
}
