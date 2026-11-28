/**
 * Master Blueprint v2.5 target-state register (v2.1 consolidated + v2.2/v2.3 and product-owner-requested v2.4/v2.5 amendments).
 * This register is the canonical reference: new capabilities are added here first.
 * Declarative classification only: NOTHING here registers executable agents,
 * exposes external network connectors, approves actions, or creates database owners.
 * Scope revision 2026-11-26 reconciles merged T1 adoption and durable workflows.
 * Partial means internal simulated or limited governance only,
 * NEVER permission to send or a production-ready customer capability.
 */
export type TargetRelease='R0'|'R1'|'R2'|'R3'|'R4'|'R5';
export type TargetState='NOT_IMPLEMENTED'|'DRAFT_ONLY'|'PARTIAL'|'VERIFIED_IMPLEMENTED';
export type TargetDomain={id:string;name:string;owner:string;release:TargetRelease;state:TargetState;goal?:string;blocker?:string};
export type TargetAlias={id:string;name:string;canonicalAgentId:string;state:'COGNITIVE_ALIAS_TARGET'|'PERSONA_ALIAS_TARGET'};
export const TARGET_ENGINES = [
  {
    "id": "E01",
    "name": "Business Discovery",
    "goal": "E01 Business profile intake; v2.3: guided company setup producing the versioned marketing context (WF44); v2.4: WF44 scoped source and effective revision resolution, change-impact review; v2.5: guided company/organization/industry setup and validated master-data mappings (WF69/WF75/WF77)",
    "release": "R1",
    "owner": "Business & Brand Knowledge",
    "state": "PARTIAL",
    "blocker": "Merged structured reviewed manual-source business-profile intake; authorized website/document extraction, authoritative revision selection and independent acceptance remain."
  },
  {
    "id": "E02",
    "name": "Brand Knowledge",
    "goal": "Versioned brand definitions and governed claims; v2.3: brand builder, structured voice/tone/character profile and voice scoring (WF50); v2.4: WF44/WF50 brand/market overlay, localization glossary and contextual impact; v2.5: company brand/market overlays, annotated voice examples and configurable brand acceptance criteria (WF81/WF83)",
    "release": "R1",
    "owner": "BrandMasterRevision",
    "state": "PARTIAL",
    "blocker": "Tenant and brand entities plus approved tenant rule revisions; no brand-specific policy and claim-lineage completeness."
  },
  {
    "id": "E03",
    "name": "Market Research",
    "goal": "Source-backed market studies, reviewed exact-topic/sector watchlists, evidence-change alerts and permissioned source acquisition; v2.5: competitor source plan, comparable methodology, evidence quality, benchmark/response and opportunity assignment (WF80)",
    "release": "R4",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "blocker": "Persistent exact-topic watches and opt-in worker evaluation exist; permitted source import is quarantined; external acquisition and independent corroboration remain"
  },
  {
    "id": "E04",
    "name": "Audience Intelligence",
    "goal": "Synthetic-to-real audience intelligence, scoped contact lifecycle, purpose and segment evidence; v2.3: persona and customer-journey maps used by drafting agents; v2.4: permitted account plans, buying group and lifecycle segments; no sensitive profiling; v2.5: permissioned audience strategy, targeting exclusions and customer/industry scope for ad plans",
    "release": "R2",
    "owner": "Audience & Consent",
    "state": "PARTIAL",
    "blocker": "Synthetic audience and consent owner exists; real contact and segmentation authority remains gated"
  },
  {
    "id": "E05",
    "name": "Knowledge Retrieval",
    "goal": "Tenant scoped evidence pack with hybrid retrieval; v2.5: document center, scoped upload/index/download, example collections, knowledge gaps/conflicts and exact citation/withdrawal (WF72/WF81/WF87)",
    "release": "R3",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "blocker": "Bounded local sparse-vector/lexical hybrid ranking, tenant ACL and source evidence; external model and independent acceptance remain."
  },
  {
    "id": "E06",
    "name": "Campaign Strategy",
    "goal": "Campaign lifecycle plan and strategy; v2.4: program/campaign/tactic hierarchy, launch readiness and closeout (WF55/WF65); v2.5: dedicated Advertising & Performance workspace and media plan, budget and exact campaign/ad scope (WF34/WF59)",
    "release": "R2",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "blocker": "Basic campaign status and objective exist, not full strategy plan"
  },
  {
    "id": "E07",
    "name": "Editorial Planning",
    "goal": "Versioned editorial calendar linked to approved campaigns and exact creative revisions; v2.4: content pillars, reusable series, cross-channel calendar and evergreen lifecycle (WF60); v2.5: sector management kits, calendar and reusable editorial templates with rights and version pins",
    "release": "R2",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "blocker": "Canonical approval schedule calendar and conflict-aware advisory slots exist; mutable approved calendar coordination and external publishing remain"
  },
  {
    "id": "E08",
    "name": "Scheduling Optimizer",
    "goal": "Timing, frequency and provider constraints; v2.4: conflict/frequency/working-time coordination, no unapproved send; v2.5: SLA/business calendars and authorized schedule/campaign constraints",
    "release": "R2",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "blocker": "Bounded conflict analysis and advisory slot suggestions exist; no automatic rescheduling or verified platform timing constraints"
  },
  {
    "id": "E09",
    "name": "Commercial Opportunity",
    "goal": "Evidence-graded opportunities and BANT/ICP lead qualification with consent-bound CRM handoff; v2.4: sales alignment, lead acceptance and feedback, customer lifecycle and account plans (WF57/WF68); v2.5: competitor opportunity-to-work, B2B lead quality and approved commercial response",
    "release": "R4",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "blocker": "Immutable synthetic BANT/ICP review and mock CRM protocol; actual lead/CRM authority remains."
  },
  {
    "id": "E10",
    "name": "Copywriting",
    "goal": "Versioned copy variants and approvals; v2.4: approved-source repurposing, recurring content and localized variants (WF60/WF67); v2.5: versioned prompt/instruction templates, positive/negative reference examples and controlled style calibration",
    "release": "R2",
    "owner": "Creative & DAM",
    "state": "PARTIAL",
    "blocker": "Stored layered title/body variants; standalone copy variant lifecycle and approvals remain."
  },
  {
    "id": "E11",
    "name": "Creative Production",
    "goal": "Editable layered designs, deterministic renders, rendition lineage, multimedia jobs and rights; v2.5: licensed creative resource bank, searchable moodboards and editable design/template variants (WF84/WF85)",
    "release": "R2",
    "owner": "Creative & DAM",
    "state": "PARTIAL",
    "blocker": "Persistent layered source, deterministic SVG, derived PNG lineage, byte verification and independent comparison review exist; production release, multiformat and external editor remain"
  },
  {
    "id": "E12",
    "name": "Localization",
    "goal": "Approved copy derivatives for language and locale; v2.4: translation requests, glossary, translation memory, local review and regional release (WF67); v2.5: locale-aware template and industry/brand overlays, translation example eligibility",
    "release": "R2",
    "owner": "Creative & DAM",
    "state": "PARTIAL",
    "blocker": "Versioned locale drafts and Arabic RTL rendering merged; independent translation validation, provider rendition and release approval remain"
  },
  {
    "id": "E13",
    "name": "Content Quality",
    "goal": "Factual, accessibility, rights and brand QA; v2.3: brand-voice scoring and accessibility checks (contrast, alt text, captions); v2.4: preflight QA, link/QR/locale/accessibility and versioned proofing; v2.5: step-specific output schema, hard/weighted quality criteria, evaluator evidence and annotated corrections (WF83)",
    "release": "R2",
    "owner": "BrandMasterService",
    "state": "PARTIAL",
    "blocker": "Stored revision-bound brand-policy advisory checks phrases, disclaimers, accents and contrast; independent factual, accessibility, translation and rights validation remain"
  },
  {
    "id": "E14",
    "name": "Digital Asset Management",
    "goal": "Versioned asset, source, license, editable layers, render provenance and rendition; v2.4: asset source/derivative lineage, use and expiry, print proof and distributed recall; v2.5: single document/asset version provenance, resource bank, license/purpose metadata, previews/downloads, editable template lineage and withdrawal (WF72/WF84/WF85)",
    "release": "R1",
    "owner": "Creative & DAM",
    "state": "PARTIAL",
    "blocker": "Immutable DAM, layered source, derived PNG lineage, exact byte verification and independent comparison review exist; production release and multimedia remain"
  },
  {
    "id": "E15",
    "name": "Publishing",
    "goal": "Idempotent approved social publish and reconciliation; v2.4: channel preflight, exact release/receipt and exception coordination; v2.5: provider action scope, approved receipt and no implied authorization from chat or acceptance",
    "release": "R2",
    "owner": "Social & Community",
    "state": "PARTIAL",
    "blocker": "Canonical publication intent, governed sandbox and 12 mock provider scenarios exist; no live delivery"
  },
  {
    "id": "E16",
    "name": "Platform Connectors",
    "goal": "Capability scoped official integration hub; v2.4: connector freshness, capability and outage/change handling; v2.5: integration health, scoped account/provider mappings, master-data import and readback/reconciliation (WF77)",
    "release": "R2",
    "owner": "Integration Hub",
    "state": "PARTIAL",
    "blocker": "Integration registry, OAuth custody and observation evidence exist; no verified customer binding or live adapters"
  },
  {
    "id": "E17",
    "name": "Social Listening",
    "goal": "Permissioned social listening, normalized inbound event fixtures, deduplication and case intake; v2.4: review/inquiry monitoring and permitted triage; v2.5: competitor and market watch under source authorization with no invented private metrics",
    "release": "R2",
    "owner": "Social & Community",
    "state": "PARTIAL",
    "blocker": "Synthetic discussion triage and durable case intake exist; authorized provider inbox/listening acquisition and verified receipts remain"
  },
  {
    "id": "E18",
    "name": "Community Management",
    "goal": "Durable community case routing, assignment, independent closure, reopen and reply receipts; v2.4: ordinary community cases and restricted potential safety/product complaint escalation (WF64); v2.5: supervised response guidance, incident routing and accepted task evidence",
    "release": "R2",
    "owner": "Social & Community",
    "state": "PARTIAL",
    "blocker": "Durable internal case lifecycle, exact-round independent review, risk-prioritized queue and worker SLA escalation exist; authorized provider inbox/replies and professional credential verification remain"
  },
  {
    "id": "E19",
    "name": "Reputation & Crisis",
    "goal": "Risk-prioritized crisis case lifecycle, specialist decisions, escalation and response reconciliation; v2.4: containment, continuity and approved public corrections; v2.5: qualified containment and intervention, scoped escalation and uncertain receipt handling",
    "release": "R2",
    "owner": "Social & Community",
    "state": "PARTIAL",
    "blocker": "Exact-round independent internal decisions, exact escalation counts and once-per-cycle opt-in SLA escalation exist; professional credentials and real crisis response remain unverified"
  },
  {
    "id": "E20",
    "name": "Analytics",
    "goal": "Source reconciled funnel and same-currency reported monetary metrics with exportable evidence; v2.3: KPI targets and plan-vs-actual (WF51); v2.4: metric/source dictionary, taxonomy, spend pacing, closeout and data-quality reconciliation (WF59/WF66); v2.5: advertising pacing and measurement, custom KPI definitions, dashboards/reports and evidence quality (WF59/WF78)",
    "release": "R2",
    "owner": "MarketingPerformanceService",
    "state": "PARTIAL",
    "blocker": "Same-source funnel and currency evidence/export; verified provider and finance source authority remain."
  },
  {
    "id": "E21",
    "name": "Attribution",
    "goal": "Conversion and CRM/finance attribution with explicit source lineage, currency and caveats; v2.4: CRM/finance attribution lineage and observed vs influenced outcomes; v2.5: verified source/denominator/currency and advertising attribution, observed vs inferred data",
    "release": "R4",
    "owner": "MarketingPerformanceService",
    "state": "PARTIAL",
    "blocker": "Reported metrics, synthetic CRM and independent qualification; no causal or actual financial reconciliation."
  },
  {
    "id": "E22",
    "name": "Experimentation",
    "goal": "Controlled experiments and holdout assignment; v2.4: paid and website experiment proposals with controlled evidence; v2.5: advertising experiment library and scoped benchmark comparisons",
    "release": "R4",
    "owner": "MarketingPerformanceService",
    "state": "PARTIAL",
    "blocker": "PR 137 merged: fixed assignments, exact approved forms, contamination checks, recorded mock outcomes; live assignment/outcome authority absent."
  },
  {
    "id": "E23",
    "name": "Learning & Optimization",
    "goal": "Versioned evaluated skill changes and rollbacks; v2.4: reviewed campaign lessons, correction outcomes and skills feedback (WF63/WF65); v2.5: teaching example sets, prompt/skill releases, feedback, qualification/holdout and agent performance (WF73/WF81/WF87)",
    "release": "R3",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "blocker": "Skill proposals have fixed safety tests, no runtime rollout"
  },
  {
    "id": "E24",
    "name": "Workflow Orchestration",
    "goal": "Versioned durable workflow and human tasks; v2.4: durable service work, recurring occurrences, dependencies and exception recovery; v2.5: typed no-code/natural-language draft workflow/form/rule design, versioned kit install, SLA, chat handoff and safe intervention (WF29/WF30/WF70/WF71/WF74/WF76/WF82/WF86)",
    "release": "R3",
    "owner": "MarketingWorkflowService",
    "state": "PARTIAL",
    "blocker": "Bounded authored signed offline DAG with persisted execution, human gates; general executable orchestration remains."
  },
  {
    "id": "E25",
    "name": "Approval & Policy",
    "goal": "Deterministic scope, digest, independent human decision and current version/consent checks; v2.4: independent review of exact launch/finance/translated/regulated scope, no authority expansion; v2.5: effective authority, versioned step acceptance contract, exact independent reviewer and separate release authorization (WF69/WF83)",
    "release": "R1",
    "owner": "ApprovalService",
    "state": "PARTIAL",
    "blocker": "Exact creative/form/qualification/experiment approval evidence; external effects stay blocked."
  },
  {
    "id": "E26",
    "name": "Quality & Reliability",
    "goal": "Audit, incident, delivery and observability controls; v2.4: business-process defects, corrective/preventive tasks and independent effectiveness verification (WF63); v2.5: supervision diagnostics, service/support SLA, step failure evidence, recovery and configuration incident closure (WF79/WF86)",
    "release": "R0",
    "owner": "MarketingIncidentResponseService",
    "state": "PARTIAL",
    "blocker": "Internal worker health and incidents; full SRE drills absent"
  },
  {
    "id": "E27",
    "name": "Multi-Model Gateway",
    "goal": "Policy aware AI provider routing and billing; v2.5: company-selected governed models, benchmark, cost limit, provider/billing evidence and explicit disclosure policy",
    "release": "R3",
    "owner": "GovernedModelService",
    "state": "PARTIAL",
    "blocker": "Multiple transport contracts and policy routing/reconciliation; no live provider entitlement or settled billing."
  },
  {
    "id": "E28",
    "name": "MCP & Tool Gateway",
    "goal": "Tenant scoped governed MCP and A2A interactions; v2.5: tenant agent/tool grants, skill manifests and sandbox simulation without arbitrary execution",
    "release": "R3",
    "owner": "AI Operations",
    "state": "PARTIAL",
    "blocker": "Signed MCP/A2A metadata lifecycle, scoped approval; no remote execution or peer interaction."
  },
  {
    "id": "E29",
    "name": "Audience & Consent",
    "goal": "Consent evidence, permanent suppression, purpose-scoped contacts and segments; v2.4: lead and lifecycle purpose, contact pressure and suppression; v2.5: purpose-scoped ad audience/CRM mapping, suppression and exclusions",
    "release": "R2",
    "owner": "Audience & Consent",
    "state": "PARTIAL",
    "blocker": "Synthetic consent, hard-bounce/complaint terminal suppression, mock feedback and immutable audience snapshots exist; no real legal consent"
  },
  {
    "id": "E30",
    "name": "Email & Journey",
    "goal": "Immutable email template, consent-bound audience, journey, delivery intent and mock transport outcomes; v2.4: post-sale customer education, service vs promotion, coordinated journey (WF68); v2.5: industry kits and approved journey templates, editable forms and step acceptance",
    "release": "R2",
    "owner": "Email & Messaging",
    "state": "PARTIAL",
    "blocker": "Synthetic no-send journeys and strict mock sender-authentication preflight exist; verified ESP delivery, real DNS and legal consent remain"
  },
  {
    "id": "E31",
    "name": "Email Delivery & Reputation",
    "goal": "ESP protocol simulation, domain authentication evidence, delivery feedback, bounce/complaint/unsubscribe and reconciliation; v2.4: channel QA and source-backed reputation/deliverability exceptions; v2.5: sender/provider health, reviewed QA criteria and verified delivery observations",
    "release": "R2",
    "owner": "Email & Messaging",
    "state": "PARTIAL",
    "blocker": "Durable synthetic feedback/suppression and mock sender SPF/DKIM/DMARC preflight exist; verified ESP callbacks and deliverability remain"
  },
  {
    "id": "E32",
    "name": "Brief & Design Coordination",
    "goal": "Brief parsing, approved creative tasks, storyboard and editable layered handoff; v2.4: service catalog brief requirements, revision requests and acceptance; v2.5: user-managed brief forms and acceptance contracts, collaboration and example-guided creation",
    "release": "R2",
    "owner": "Creative & DAM",
    "state": "PARTIAL",
    "blocker": "Persistent layered title/body/accent, deterministic SVG and derived PNG verification/review exist; multimodal brief and production render jobs remain"
  },
  {
    "id": "E33",
    "name": "Governed Web Acquisition",
    "goal": "Authorized web acquisition, source rights, bounded reviewed import, quarantine and evidence provenance; v2.5: authorized competitor and creative resource discovery, evidence rights/quarantine and approved imports",
    "release": "R4",
    "owner": "Market Research & Acquisition",
    "state": "PARTIAL",
    "blocker": "Explicit source rights, collection scope and expiry import into quarantine exist; rights declarations are not legal proof; general authorized fetch and independent verification remain"
  },
  {
    "id": "E34",
    "name": "Search & AI Discovery Intelligence",
    "goal": "SEO, AEO/GEO diagnostics, reviewed schema drafts and verified search visibility; v2.4: owned website maintenance, indexing, form/redirect and change workflow (WF58); v2.5: competitor/search observations and owned-property measurement with source/method provenance",
    "release": "R4",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "blocker": "MIT MeshPilot structured-data generators adopted for review only; verified site ownership, search connector and implementation acceptance remain"
  },
  {
    "id": "E35",
    "name": "Voice of Customer Intelligence",
    "goal": "Governed feedback research, source-backed cohort screening and community case evidence; v2.4: customer insight-to-action feedback and post-sale outcomes; v2.5: reviewed examples and customer insight-to-action feedback, user-controlled research templates",
    "release": "R4",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "blocker": "Persistent reviewed synthetic feedback cohorts and community cases; verified survey/support/CRM sources and production permissions remain."
  },
  {
    "id": "E36",
    "name": "Corporate Communications & Earned Media",
    "goal": "Governed PR, media relations, executive communication and crisis review packages; v2.4: internal communications and employer brand (WF62); classified audiences; v2.5: function-specific communication kits, internal classified workflow and accepted outputs",
    "release": "R2",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "blocker": "Persistent exact-scope internal communication plans and mock distribution; earned-media monitoring, professional claim verification and public statement authority remain."
  },
  {
    "id": "E37",
    "name": "Marketing Work Management",
    "goal": "Request intake, tasks, assignments, due dates, SLAs, capacity and a unified human work inbox built on canonical HUMAN_TASK and Approval owners; v2.3: agency and freelancer briefs, ratings and event checklists; v2.4: service catalog, request intake, human/agent capacity, recurring tasks, SLA, dependencies, coverage, agency delivery and work inbox (WF54/WF42); v2.5: organization/role scope, service catalog, versioned SLA/calendar, user-defined forms and human/AI workforce supervision (WF69/WF70/WF74/WF86)",
    "release": "R1",
    "owner": "MarketingWorkflowService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Approved in v2.2 (28 Nov 2026). Must extend WorkflowExecution HUMAN_TASK and ApprovalService; no second workflow or approval engine."
  },
  {
    "id": "E38",
    "name": "Marketing Planning & Budget",
    "goal": "Annual/quarterly plans, budget by channel and campaign, committed vs actual marketing spend and vendor commitments, separate from model-cost FinOps; v2.3: goals/KPI targets, portfolio budget allocation, online+offline channel mix, agency invoices; v2.4: program/tactic planning, commitments, procurement and supplier fund reconciliation with external ERP/finance (WF56/WF61); v2.5: advertising media budget/forecast, authorized commitments, scenario comparison and spend reconciliation",
    "release": "R2",
    "owner": "CampaignService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Approved in v2.2 (28 Nov 2026). Spend records must stay separate from model billing (I10); finance approval for commitments; ERP remains authoritative for invoices."
  },
  {
    "id": "E39",
    "name": "Events & Field Marketing",
    "goal": "Event and webinar programs, registration, attendance, booth/lead capture and event ROI for the existing MKT-EVENT-001 agent; v2.3: purpose, budget lines, checklist/run-of-show, vendor selection and logistics (WF49); v2.4: registration, waitlist, staffing, sponsor fulfillment, consented lead follow-through and outcome windows; v2.5: industry and event kit forms, SLA, checklists and review criteria",
    "release": "R2",
    "owner": "CampaignService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Approved in v2.2 (28 Nov 2026). Gives the existing Events agent an engine owner; consent-gated lead capture via Audience & Consent."
  },
  {
    "id": "E40",
    "name": "Regulated Promotional Review & Claims",
    "goal": "Jurisdiction- and audience-specific promotional rulebooks (e.g. FDA Rx/device, EU MDR/CE, EFPIA/IFPMA, local authority codes), claim-to-reference substantiation, fair-balance/safety-information checks, approval codes, expiry and withdrawal of regulated materials; v2.4: regional material release and qualified safety handoff; no automatic regulatory reporting; v2.5: qualified industry rulebooks, mandatory acceptance gates and regional claims evidence (WF75/WF83)",
    "release": "R2",
    "owner": "ApprovalService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Approved in v2.3 (28 Nov 2026). Routes into the existing Approval & Policy owner (E25); no second approval engine. Flags and routes only, never certifies compliance; each market rulebook needs validation by a qualified regulatory reviewer before use."
  },
  {
    "id": "E41",
    "name": "Collateral & Presentation Studio",
    "goal": "Brand-kit-bound templates for flyers, brochures, leaflets, posters, roll-ups and slide decks, audience-aware (professional, patient/consumer, distributor, tender), Arabic/English RTL layouts, print-ready PDF and editable PPTX export; v2.4: print proof, variant and vendor delivery evidence; v2.5: editable template and licensed creative resource lifecycle, approved examples and output validation (WF84/WF85)",
    "release": "R2",
    "owner": "CreativeProduction",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Approved in v2.3 (28 Nov 2026). Extends E11/E32/E14 representations; exports are derivatives of a versioned source; regulated packs must pass E40 before release."
  },
  {
    "id": "E42",
    "name": "Media Editing",
    "goal": "In-app light photo editing (crop, resize per placement, brand overlays, background removal) and template video editing (cuts, captions, subtitles, aspect-ratio variants, branded intro/outro) with hand-off to professional tools; v2.5: versioned editing, resource rights and annotated examples; source/render and acceptance checks",
    "release": "R3",
    "owner": "DigitalAssetManagement",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Approved in v2.3 (28 Nov 2026). Adopt licence-reviewed OSS (browser image editor, server-side FFmpeg) instead of building an editor; every edit is a new AssetVersion with provenance; edits re-open approval."
  },
  {
    "id": "E43",
    "name": "UGC, Advocacy & Content Rights",
    "goal": "Discover and curate user-generated content, request and record reuse permission and model releases, employee-advocacy sharing of approved posts, and rights expiry; v2.4: employee and partner rights, release and expiry; v2.5: resource-bank acquisition, usage categories, licensing/revocation and no implied training rights",
    "release": "R3",
    "owner": "DigitalAssetManagement",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Approved in v2.3 (28 Nov 2026). Rights and consent records extend E14 LicenseRight and E29 consent; no reuse without a recorded grant; outreach is human-sent until R5."
  },
  {
    "id": "E44",
    "name": "Trend & Competitive Intelligence",
    "goal": "Trend radar (rising topic, velocity, brand relevance and safety, window to act) and competitor benchmarking (cadence, formats, engagement, share of voice, ad-library observations) feeding content proposals with deadlines; v2.4: trend-to-work proposals, source freshness and follow-up; v2.5: competitor register, historical evidence, product/price/brand/ad/channel/partner/event comparisons, actionable response (WF80)",
    "release": "R3",
    "owner": "MarketingLearningService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Approved in v2.3 (28 Nov 2026). Builds on E03/E17/E33 governed acquisition; lawful sources and platform terms only; observations are labelled estimates, not competitor-confirmed data."
  },
  {
    "id": "E45",
    "name": "Offline, Trade & Field Marketing",
    "goal": "Offline channel planning and execution (print, OOH, broadcast, sponsorships, direct mail), trade/retail and pharmacy marketing, field-rep materials, and inventory of printed materials and samples with distribution and recall; v2.4: offline proof, sample distribution traceability and recall; v2.5: sector kit offline templates, vendor evidence, accepted production/rights and distribution receipts",
    "release": "R4",
    "owner": "CampaignService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Approved in v2.3 (28 Nov 2026). Spend sits in E38, tasks in E37, measurement as manual observations in E20; sample handling follows the tenant industry pack rules."
  },
  {
    "id": "E46",
    "name": "Professional & Opinion-Leader Engagement",
    "goal": "Advisory boards, speaker programmes, congress participation, professional (e.g. HCP) interaction records and transfer-of-value disclosure reporting for regulated industry packs; v2.4: professional engagement deliverable, compensation and disclosure evidence; v2.5: industry-specific engagement kit, qualified review and exact compensation/disclosure evidence",
    "release": "R4",
    "owner": "CampaignService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Approved in v2.3 (28 Nov 2026). Enabled only by regulated industry packs; disclosure exports are drafts for compliance review; no payments or contracts are executed by the OS."
  }
] as const satisfies readonly TargetDomain[];
export const TARGET_WORKFLOWS = [
  {
    "id": "WF01",
    "name": "Tenant and agency onboarding",
    "release": "R1",
    "owner": "Tenancy & Commercial",
    "state": "PARTIAL",
    "blocker": "Tenant/brand/agency grant foundation; full customer onboarding and commercial entitlement remain.",
    "goal": "Tenant and agency onboarding; v2.5: guided organization, industry, knowledge and workforce setup; entitlement and support prerequisites"
  },
  {
    "id": "WF02",
    "name": "Brand intelligence onboarding",
    "release": "R1",
    "owner": "BrandMasterRevision",
    "state": "PARTIAL",
    "blocker": "Approved tenant brand rules; comprehensive business discovery and brand-specific onboarding remain.",
    "goal": "Brand intelligence onboarding; v2.5: company knowledge/document review and brand example calibration, exact approved brand revision"
  },
  {
    "id": "WF03",
    "name": "Social account connection",
    "release": "R2",
    "owner": "Social & Community",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Adjacent OAuth protocol trials only; actual account connection remains unimplemented."
  },
  {
    "id": "WF04",
    "name": "Marketing strategy",
    "release": "R2",
    "owner": "MarketingWorkflowService",
    "state": "PARTIAL",
    "blocker": "Canonical strategy brain and campaign workflow; complete strategic planning acceptance remains.",
    "goal": "Marketing strategy; v2.4: approved objectives/programs and capacity-bound scenarios; v2.5: scenario planning and decision register with pinned objectives, assumptions and evidence"
  },
  {
    "id": "WF05",
    "name": "Campaign plan and calendar",
    "release": "R2",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "goal": "Approved campaign editorial coordination, timing constraints and version-bound publication schedule; v2.4: tactics, shared calendar and channel collision/frequency checks; launch dependencies; v2.5: dedicated ad plan and budget-dependent tasks with user-configured acceptance",
    "blocker": "Canonical approved schedule calendar and conflict-aware advisory suggestions exist; changing exact schedule requires new approval"
  },
  {
    "id": "WF06",
    "name": "Content production",
    "release": "R2",
    "owner": "Creative & DAM",
    "state": "PARTIAL",
    "goal": "Creative production with editable source, verified raster and rendition lineage; v2.4: versioned proofing, links/QR, print and localization checks; v2.5: resource/template rights, approved examples, collaborative revision and exact deliverable",
    "blocker": "Persistent editable source, derived PNG lineage, byte verification and independent rights review exist; production release and multimedia remain"
  },
  {
    "id": "WF07",
    "name": "Content approval",
    "release": "R1",
    "owner": "ApprovalService",
    "state": "PARTIAL",
    "blocker": "Exact version/rights-bound approvals; external release gates remain.",
    "goal": "Content approval; v2.4: exact review of source revisions and all derivative/channel/locale scope; v2.5: configurable step acceptance criteria and separate independent output/release review WF83"
  },
  {
    "id": "WF08",
    "name": "Social publishing",
    "release": "R2",
    "owner": "Social & Community",
    "state": "PARTIAL",
    "goal": "Approved exact social publication intent, mock transport and reconciliation; v2.4: release preflight and evidence of actual publication, not export",
    "blocker": "Governed sandbox exists; verified provider entitlement and real receipts remain"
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
    "goal": "Reviewed evidence, funnel and currency-separated monetary reconciliation, optimization; v2.4: measurement dictionary, data freshness, outcome closeout and reviewed lessons; v2.5: user-defined KPI/report definitions, experiment history, data coverage and evaluated feedback",
    "blocker": "Source-record funnel/currency evidence and exports; verified revenue, causality and independent acceptance remain."
  },
  {
    "id": "WF12",
    "name": "Subscription and offboarding",
    "release": "R1",
    "owner": "Tenancy & Commercial",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Adjacent revocable delegation; subscription and complete offboarding workflow not established.",
    "goal": "Subscription and offboarding; v2.5: seat and entitlement administration, verified usage, controlled offboarding/retention"
  },
  {
    "id": "WF13",
    "name": "AI provider lifecycle",
    "release": "R3",
    "owner": "GovernedModelService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Adjacent provider contract trials and routing; full provider onboarding/entitlement lifecycle not established.",
    "goal": "AI provider lifecycle; v2.4: provider health and bounded fallback/renewal with no silent reroute; v2.5: provider/model policy, tenant budget, test modes, health and rotation"
  },
  {
    "id": "WF14",
    "name": "MCP server lifecycle",
    "release": "R3",
    "owner": "AI Operations",
    "state": "PARTIAL",
    "blocker": "Signed scoped MCP/A2A registration/approval; live server execution lifecycle remains.",
    "goal": "MCP server lifecycle; v2.5: tool/skill manifests, exact scoped authorization, health/revocation and safe sandbox"
  },
  {
    "id": "WF15",
    "name": "Enterprise platform connection",
    "release": "R2",
    "owner": "Integration Hub",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Adjacent trial custody; actual enterprise connection/entitlement not established.",
    "goal": "Enterprise platform connection; v2.4: connector capability, health, quota and change/revocation handling; v2.5: tenant-scoped integration management, mapping/dry-run, health and verified receipts"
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
    "blocker": "No-send journey and strict mock sender-auth preflight exist; verified live ESP and domain authentication remain"
  },
  {
    "id": "WF18",
    "name": "Delivery and preference event",
    "release": "R2",
    "owner": "Email & Messaging",
    "state": "PARTIAL",
    "goal": "Provider-shaped feedback, hard-bounce/complaint suppression, replay and receipt verification; v2.4: provider-backed deliverability, sender health and exception work",
    "blocker": "Dittofeed mappings and durable synthetic suppression merged; no verified live webhook"
  },
  {
    "id": "WF19",
    "name": "Brief to creative design",
    "release": "R2",
    "owner": "Creative & DAM",
    "state": "PARTIAL",
    "goal": "Brief to layered editable design, verified render and independent rights review; v2.4: service brief intake, review rounds and exact derivative evidence; v2.5: creative bank, moodboard, annotated examples, editable template and acceptance rubric",
    "blocker": "Persisted layered source, deterministic SVG, derived PNG lineage and independent comparison review exist; production rendition and multimedia remain"
  },
  {
    "id": "WF20",
    "name": "Web source acquisition",
    "release": "R4",
    "owner": "Market Research & Acquisition",
    "state": "PARTIAL",
    "goal": "Governed source authorization, acquisition quarantine, provenance and evidence review; v2.5: source/quarantine/rights and bounded competitor/asset discovery without prohibited access",
    "blocker": "Manual permitted source rights import into quarantine and fixed Europe PMC exist; general permissioned network acquisition remains"
  },
  {
    "id": "WF21",
    "name": "Market report",
    "release": "R4",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "goal": "Reviewed market diagnostics, source references, freshness and approved report; v2.5: competitor profiles and standardized research methodology, evidence-backed response WF80",
    "blocker": "Reviewed market intelligence, persistent watches and opt-in due evaluation exist; independent corroboration and report delivery remain"
  },
  {
    "id": "WF22",
    "name": "Settings and privilege change",
    "release": "R1",
    "owner": "Identity & Governance",
    "state": "PARTIAL",
    "blocker": "Tenant role create/assign/disable controls; full settings and privilege change acceptance remain.",
    "goal": "Settings and privilege change; v2.5: user-configurable organizational/role, settings and privilege changes with effective-access preview and revocation WF69"
  },
  {
    "id": "WF23",
    "name": "Brand revision",
    "release": "R1",
    "owner": "BrandMasterRevision",
    "state": "PARTIAL",
    "blocker": "Versioned tenant master and independent approval; brand-specific policy remains.",
    "goal": "Brand revision; v2.5: brand/industry context, example-based calibration and version impact"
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
    "state": "PARTIAL",
    "goal": "Product and portfolio lifecycle plus v2.3 portfolio strategy: lifecycle stage, investment and market priority per product, launch planning; v2.4: launch-readiness dependencies WF55, market/product change impact",
    "blocker": "Catalog authority and scoped product linking; complete portfolio lifecycle remains."
  },
  {
    "id": "WF26",
    "name": "Loyalty and retention journey",
    "release": "R4",
    "owner": "Loyalty & Retention",
    "state": "PARTIAL",
    "blocker": "Channel-specific synthetic retention, renewal and win-back rehearsals; loyalty/reward ledger, actual customer lifecycle and financial liability remain.",
    "goal": "Loyalty and retention journey; v2.4: retention and loyalty authority; customer education WF68 complements it"
  },
  {
    "id": "WF27",
    "name": "Agent factory and registration",
    "release": "R3",
    "owner": "AgentRuntime",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Signed canonical agent manifest releases; arbitrary agent factory/registration remains.",
    "goal": "Agent factory and registration; v2.5: company-specific workforce setup, approved agent roles and qualification WF73; AG-ADS alias, no shadow authority"
  },
  {
    "id": "WF28",
    "name": "Multi-agent team assembly",
    "release": "R3",
    "owner": "BrainRunLedgerService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Fixed canonical brain sequencing; user-defined team assembly not established.",
    "goal": "Multi-agent team assembly; v2.5: agent collaboration rooms, typed handoff and scoped chat-to-task confirmation WF82"
  },
  {
    "id": "WF29",
    "name": "Workflow design and release",
    "release": "R3",
    "owner": "MarketingWorkflowService",
    "state": "PARTIAL",
    "blocker": "Bounded signed offline workflow design and release; unrestricted execution remains blocked.",
    "goal": "Workflow design and release; v2.5: complete user-managed no-code/natural-language-to-draft workflow lifecycle, typed nodes, simulation, release, pinned instances, reviewed migration"
  },
  {
    "id": "WF30",
    "name": "Blueprint compilation and deployment",
    "release": "R3",
    "owner": "MarketingWorkflowService",
    "state": "PARTIAL",
    "blocker": "Durable virtual compilation and bounded signed offline execution; live deployment not authorized.",
    "goal": "Blueprint compilation and deployment; v2.5: validated blueprint/compiler and configuration release/rollback with current authority; no arbitrary code execution"
  },
  {
    "id": "WF31",
    "name": "Skill and learning release",
    "release": "R3",
    "owner": "SkillReleaseService",
    "state": "PARTIAL",
    "blocker": "Evaluated skill evidence and release controls; complete runtime rollout/rollback remains.",
    "goal": "Skill and learning release; v2.4: human-accepted quality corrections and outcome evidence, evaluated release; v2.5: prompt/skill library, approved teaching examples, holdout benchmark, agent performance/development and independent release"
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
    "blocker": "Independent synthetic qualification and mock request/readback; actual CRM and lead lifecycle remain."
  },
  {
    "id": "WF34",
    "name": "Paid advertising",
    "release": "R5",
    "owner": "Strategy & Campaign",
    "state": "PARTIAL",
    "blocker": "Persistent paid media plans, hypothetical budgets, exact scope review, durable mock execution and ambiguous-outcome fencing; real media accounts, spend approval and delivery remain.",
    "goal": "Paid advertising; v2.4: WF59 read-only analysis before R5; no spend or targeting changes before existing gates; v2.5: dedicated Advertising & Performance sector, AG-ADS, media plan/account/audience/keyword/creative/budget/experiment, independently approved R5 live actions and reconciliation"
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
    "goal": "Persistent exact-topic watch, due evaluation, scheduling, evidence-change notification and lawful acquisition; v2.4: governed watch health, freshness and escalation; v2.5: competitor watch, authorized sources, change detection and assigned response WF80",
    "blocker": "Persistent watches, pause/resume and opt-in due evaluation through existing worker exist; lawful automatic acquisition and external notifications remain"
  },
  {
    "id": "WF37",
    "name": "Search, SEO and AI discovery review",
    "release": "R4",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "goal": "Reviewed search diagnostics and structured-data drafts, verified site ownership and search connector; v2.4: website maintenance WF58 and verified indexing/quality observations; v2.5: competitor website/SEO and owned site data with method and coverage",
    "blocker": "MIT MeshPilot SEO generators adopted; no verified external implementation"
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
    "blocker": "Persistent internal communications plan, reviewed evidence, exact brand/campaign approval and mock execution; professional/legal verification, earned-media monitoring and distribution remain."
  },
  {
    "id": "WF40",
    "name": "Sales and partner enablement",
    "release": "R4",
    "owner": "MarketingProduct",
    "state": "PARTIAL",
    "goal": "Partner/sales enablement with authoritative product, territory and approved material; v2.3: distributor co-marketing funds and tender support; v2.4: joint plan, fund eligibility/reconciliation WF61 and launch enablement WF55; v2.5: supplier/product industry kit, approved sales enablement resources and role scope",
    "blocker": "Persistent product/delegation/collateral-bound partner kit and independent approval/rehearsal; commercial entitlement, territory rights and distribution remain."
  },
  {
    "id": "WF41",
    "name": "Customer onboarding and value realization",
    "release": "R1",
    "owner": "Tenancy & Commercial",
    "state": "PARTIAL",
    "blocker": "Persistent internal onboarding/value target review bound to reviewed profile and campaign evidence, with independent approval; customer activation, billing, real value and pilot acceptance remain.",
    "goal": "Customer onboarding and value realization; v2.4: OS tenant onboarding distinct from tenant customer education WF68; v2.5: guided setup, documentation, functional kits and onboarding support WF79"
  },
  {
    "id": "WF42",
    "name": "Daily and weekly operating cadence",
    "release": "R2",
    "owner": "MarketingWorkflowService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Approved in v2.2 (28 Nov 2026). Daily brief, weekly plan proposal and anomaly alerts are advisory; humans approve resulting work.",
    "goal": "Daily and weekly operating cadence; v2.4: actionable daily/weekly/monthly rhythms, queue, exception handover and calendar; E37 owns work; v2.5: human/agent supervision, SLA, recurring mission capacity and performance review"
  },
  {
    "id": "WF43",
    "name": "Creator and influencer partnerships",
    "release": "R4",
    "owner": "CampaignService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Approved in v2.2 (28 Nov 2026). Vetting, agreements, disclosure and usage rights under E36/E14; no unsanctioned outreach."
  },
  {
    "id": "WF44",
    "name": "Company setup and marketing context",
    "release": "R1",
    "owner": "Business & Brand Knowledge",
    "state": "NOT_IMPLEMENTED",
    "goal": "Guided first-run setup (industry pack, markets, products, audiences, competitors, goals, budget, channels, brand, regulatory regime, team) producing one versioned marketing context every agent reads before planning; v2.4: scoped brand/product/market context, revision pin, overlays only tighten and impact review; v2.5: company-specific agent knowledge, document/version selection, conflicts and industry overlays",
    "blocker": "Approved in v2.3 (28 Nov 2026). Advisory and human-approved; no external effect until its release gate."
  },
  {
    "id": "WF45",
    "name": "Regulated material review and lifecycle",
    "release": "R2",
    "owner": "ApprovalService",
    "state": "NOT_IMPLEMENTED",
    "goal": "Claim referencing, rulebook checks, reviewer routing, approval code, expiry, periodic re-review and withdrawal/recall of regulated materials under E40; v2.4: region/locale and source change, withdrawal and restricted safety routing; v2.5: mandatory claims/rights gate in step acceptance WF83, qualified regional rules",
    "blocker": "Approved in v2.3 (28 Nov 2026). Advisory and human-approved; no external effect until its release gate."
  },
  {
    "id": "WF46",
    "name": "Collateral and presentation production",
    "release": "R2",
    "owner": "CreativeProduction",
    "state": "NOT_IMPLEMENTED",
    "goal": "Audience-aware brief to flyer, brochure or deck, brand-kit bound, reviewed and exported to print-ready PDF / editable PPTX under E41; v2.4: print proof, vendor proof and accessible localized derivatives; v2.5: editable creative resources/template bank and output review WF84/WF85",
    "blocker": "Approved in v2.3 (28 Nov 2026). Advisory and human-approved; no external effect until its release gate."
  },
  {
    "id": "WF47",
    "name": "Trend to content fast lane",
    "release": "R3",
    "owner": "MarketingLearningService",
    "state": "NOT_IMPLEMENTED",
    "goal": "Trend detected, relevance and safety triage, time-boxed content proposal and expedited human approval under E44",
    "blocker": "Approved in v2.3 (28 Nov 2026). Advisory and human-approved; no external effect until its release gate."
  },
  {
    "id": "WF48",
    "name": "UGC request, rights and reuse",
    "release": "R3",
    "owner": "DigitalAssetManagement",
    "state": "NOT_IMPLEMENTED",
    "goal": "Discover, request permission, record grant/release, reuse and expire user-generated content under E43; v2.4: release, license scope and expiry audit",
    "blocker": "Approved in v2.3 (28 Nov 2026). Advisory and human-approved; no external effect until its release gate."
  },
  {
    "id": "WF49",
    "name": "Event planning, vendors and ROI",
    "release": "R2",
    "owner": "CampaignService",
    "state": "NOT_IMPLEMENTED",
    "goal": "Event purpose and goals, budget lines, checklist and run-of-show generation, vendor comparison and selection, logistics, post-event ROI report under E39/E38/E37; v2.4: event staffing, waitlist, sponsor fulfillment, lead SLA and 30/60/90-day review",
    "blocker": "Approved in v2.3 (28 Nov 2026). Advisory and human-approved; no external effect until its release gate."
  },
  {
    "id": "WF50",
    "name": "Brand building and voice calibration",
    "release": "R1",
    "owner": "BrandMasterRevision",
    "state": "NOT_IMPLEMENTED",
    "goal": "Positioning, personality, palette/typography and logo direction, guidelines document, structured voice profile and voice scoring calibrated from human edits under E02; v2.4: versioned glossary and approved local voice context; v2.5: annotated good/bad examples, company-specific brand voice and evaluation",
    "blocker": "Approved in v2.3 (28 Nov 2026). Advisory and human-approved; no external effect until its release gate."
  },
  {
    "id": "WF51",
    "name": "Goals, KPI targets and plan-vs-actual review",
    "release": "R2",
    "owner": "CampaignService",
    "state": "NOT_IMPLEMENTED",
    "goal": "Strategy to measurable goals and KPI targets with monthly plan-vs-actual review and corrective proposals under E38/E20; v2.4: program/campaign/tactic KPI tree, spend forecasting and corrective work; v2.5: custom KPI/plan dashboards, scenario comparison and ad budget variance",
    "blocker": "Approved in v2.3 (28 Nov 2026). Advisory and human-approved; no external effect until its release gate."
  },
  {
    "id": "WF52",
    "name": "Professional engagement and transparency",
    "release": "R4",
    "owner": "CampaignService",
    "state": "NOT_IMPLEMENTED",
    "goal": "Plan, approve, record and disclose professional/opinion-leader engagements under E46; v2.4: documented professional engagement eligibility, deliverables and compensation review",
    "blocker": "Approved in v2.3 (28 Nov 2026). Advisory and human-approved; no external effect until its release gate."
  },
  {
    "id": "WF53",
    "name": "Offline, trade and field materials",
    "release": "R4",
    "owner": "CampaignService",
    "state": "NOT_IMPLEMENTED",
    "goal": "Plan offline placements, produce field/trade materials, track printed stock and samples, distribute and recall under E45; v2.4: distribution receipts, offline proof and recall acknowledgment",
    "blocker": "Approved in v2.3 (28 Nov 2026). Advisory and human-approved; no external effect until its release gate."
  },
  {
    "id": "WF54",
    "name": "Internal marketing requests and service delivery",
    "release": "R1",
    "owner": "MarketingWorkflowService",
    "state": "NOT_IMPLEMENTED",
    "goal": "E37/E24/E25: internal service catalog, request triage, capacity/dependencies, accepted task graph, independent review, delivery acceptance and SLA/coverage; v2.5: user-defined forms, service kit, SLA and authorized chat-to-task handoff",
    "blocker": "Product-owner-requested v2.4 target. Canonical HUMAN_TASK integration, request-to-task lineage, restart/duplicate, lockout/access and independent operator acceptance remain."
  },
  {
    "id": "WF55",
    "name": "Product launch and go-to-market readiness",
    "release": "R2",
    "owner": "CampaignService",
    "state": "NOT_IMPLEMENTED",
    "goal": "E06/E37/E38/WF25/WF40/E40: portfolio and territorial readiness, verified stock/claims/price, training, coordinated channels, hold or withdrawal",
    "blocker": "Product-owner-requested v2.4 target. Authoritative product/stock/territory freshness, launch dependencies and change invalidation, human go/no-go and independent acceptance remain."
  },
  {
    "id": "WF56",
    "name": "Marketing procurement and expenditure reconciliation",
    "release": "R2",
    "owner": "CampaignService",
    "state": "NOT_IMPLEMENTED",
    "goal": "E38/E25/E37: purchase request, quote and SOW comparison, finance approval, external PO reference, delivery, invoice/credit reconciliation and variance",
    "blocker": "Product-owner-requested v2.4 target. ERP/finance authority, commitment/credit and currency reconciliation, no duplicate spend or purchasing authority; independent acceptance remains."
  },
  {
    "id": "WF57",
    "name": "Lead lifecycle and sales feedback",
    "release": "R4",
    "owner": "Conversion & Growth",
    "state": "NOT_IMPLEMENTED",
    "goal": "E09/E29/E20/WF33/WF40: consented inquiry, account/lead dedupe, MQL/SAL/SQL, owner routing, SLA, CRM ack, recycle and verified sales outcome",
    "blocker": "Product-owner-requested v2.4 target. Actual CRM and territory ownership, consent, acceptance and reconciliation; no fabricated stages/revenue; independent acceptance remains."
  },
  {
    "id": "WF58",
    "name": "Website maintenance and optimization",
    "release": "R4",
    "owner": "MarketingLearningService",
    "state": "NOT_IMPLEMENTED",
    "goal": "E34/E33/E22/E37/WF32: owned URL inventory, link/form/indexing and claims checks, staged fix proposal, owner QA, approved release/readback and rollback",
    "blocker": "Product-owner-requested v2.4 target. Authorized property and read-only observations, exact web change approval, actual CMS connector gates and independent acceptance remain; no duplicate CMS."
  },
  {
    "id": "WF59",
    "name": "Paid-media performance optimization",
    "release": "R3",
    "owner": "MarketingPerformanceService",
    "state": "NOT_IMPLEMENTED",
    "goal": "E20/E21/E22/E38/WF34: read-only account evidence, pacing, fatigue and lead quality, corrective proposals and experiment outcomes; v2.5: AG-ADS read-only daily pacing/fatigue/quality/experiment recommendations; live spend remains WF34 R5",
    "blocker": "Product-owner-requested v2.4 target. Verified ad source, spend/metric definitions, sample confidence and finance review remain; actual spend or ad writes stay WF34/R5."
  },
  {
    "id": "WF60",
    "name": "Content repurposing and evergreen lifecycle",
    "release": "R2",
    "owner": "Creative & DAM",
    "state": "NOT_IMPLEMENTED",
    "goal": "E07/E10/E12/E13/E14/E40/WF06/WF45/WF46: content pillar and recurring series, approved-source derivatives, rights/freshness review, use and retirement; v2.5: rights-aware resource bank, template lineage and editable derivatives",
    "blocker": "Product-owner-requested v2.4 target. Versioned source/derivative, per-market rights, exact approval, where-used and withdrawal evidence; independent acceptance remains."
  },
  {
    "id": "WF61",
    "name": "Supplier co-marketing and funding reconciliation",
    "release": "R4",
    "owner": "MarketingProduct",
    "state": "NOT_IMPLEMENTED",
    "goal": "WF40/E38/E25/E14: joint plan, partner territory/rights, fund eligibility, approved delivery evidence, reimbursement claim and dispute reconciliation",
    "blocker": "Product-owner-requested v2.4 target. External supplier contract and finance authority, fund caps, duplicate expense prevention and verified settlement; independent acceptance remains."
  },
  {
    "id": "WF62",
    "name": "Internal and employer-brand communications",
    "release": "R2",
    "owner": "CampaignService",
    "state": "NOT_IMPLEMENTED",
    "goal": "E36/E02/E29/E37/WF39: authorized HR/management briefs, classified audience, internal brand and employee communications, independent review and feedback",
    "blocker": "Product-owner-requested v2.4 target. HR-approved minimized audience projection, employee rights, exact scope and private distribution gates; independent acceptance remains."
  },
  {
    "id": "WF63",
    "name": "Marketing quality and corrective action",
    "release": "R1",
    "owner": "MarketingIncidentResponseService",
    "state": "NOT_IMPLEMENTED",
    "goal": "E26/E23/E37/E19: defect containment, root cause, corrective/preventive tasks, effectiveness verification and reopen/close; v2.5: support/quality defects, acceptance failure and independently verified correction",
    "blocker": "Product-owner-requested v2.4 target. Existing incident/workflow and QMS owners retained, no certification; evidence-backed remediation and independent effectiveness acceptance remain."
  },
  {
    "id": "WF64",
    "name": "Safety and product complaint escalation",
    "release": "R2",
    "owner": "Social & Community",
    "state": "NOT_IMPLEMENTED",
    "goal": "E18/E19/E40/E25/E26: restricted intake of potential safety/product complaints, urgent qualified-human routing, acknowledgment and escalation evidence",
    "blocker": "Product-owner-requested v2.4 target. Tenant-validated safety protocol and restricted access, no clinical/legal assessment or automated regulatory reporting; independent acceptance remains."
  },
  {
    "id": "WF65",
    "name": "Campaign closeout and lessons learned",
    "release": "R2",
    "owner": "CampaignService",
    "state": "NOT_IMPLEMENTED",
    "goal": "E06/E20/E21/E23/E38/WF11: reconcile tasks, assets, receipts, budget, outcomes, retained obligations and reviewed learning",
    "blocker": "Product-owner-requested v2.4 target. Ambiguous effects and unsettled obligations stay visible; verified vs simulated/manual outputs, independent closeout and learning review remain."
  },
  {
    "id": "WF66",
    "name": "Marketing measurement operations and data quality",
    "release": "R2",
    "owner": "MarketingPerformanceService",
    "state": "NOT_IMPLEMENTED",
    "goal": "E20/E21/E16/E26/WF11: versioned taxonomy, UTM/QR, source mappings, deduplication, freshness, metric lineage and audited corrections; v2.5: metric builder, report provenance and user-controlled thresholds WF78",
    "blocker": "Product-owner-requested v2.4 target. Source authorization, metric/currency/window semantics, missing vs zero, data quality and independent reconciliation acceptance remain."
  },
  {
    "id": "WF67",
    "name": "Localization and regional release",
    "release": "R2",
    "owner": "Creative & DAM",
    "state": "NOT_IMPLEMENTED",
    "goal": "E12/E13/E14/E40/WF06/WF45: translation request, glossary/memory, locale/market/rights checks, qualified local review and exact asset release; v2.5: locale/industry-specific templates, glossary and qualified acceptance",
    "blocker": "Product-owner-requested v2.4 target. Local claim/product rights, RTL/accessibility and version-bound approval; no inherited source approval; independent acceptance remains."
  },
  {
    "id": "WF68",
    "name": "Customer education and lifecycle marketing",
    "release": "R4",
    "owner": "Email & Messaging",
    "state": "NOT_IMPLEMENTED",
    "goal": "E29/E30/E09/E35/WF26/WF17/WF35: permissioned post-sale education, adoption, customer journey, expansion/retention feedback and handoff; v2.5: industry/customer kits, custom forms and purpose-bound outcome reports",
    "blocker": "Product-owner-requested v2.4 target. Customer lifecycle authority, purpose/frequency/suppression, support/CRM routing and independent acceptance remain; no send until existing channel gates."
  },
  {
    "id": "WF69",
    "name": "Organization structure and access governance",
    "owner": "Identity & Governance",
    "release": "R1",
    "state": "NOT_IMPLEMENTED",
    "goal": "Scope and role/delegation proposal → validate ceiling and separation → reviewed grant/change → session/obligation reconciliation → access review. Test denied cross-scope, lockout, self-grant, expiry and revoke.",
    "blocker": "Product-owner-requested v2.5 target. Canonical owner implementation, tenant/resource authorization, versioned contracts, positive/negative and recovery cases, and independent acceptance remain. No new external authority. Current effective scope, field redaction, grantor ceiling, lockout, fresh authentication and session revocation."
  },
  {
    "id": "WF70",
    "name": "SLA policy and escalation management",
    "owner": "MarketingWorkflowService",
    "release": "R1",
    "state": "NOT_IMPLEMENTED",
    "goal": "Define/version SLA/calendar → simulate → approve → bind task → warn/breach/escalate → report. Test DST, pauses, reassignment, duplicate/restart and historical breach.",
    "blocker": "Product-owner-requested v2.5 target. Canonical owner implementation, tenant/resource authorization, versioned contracts, positive/negative and recovery cases, and independent acceptance remain. No new external authority. Pinned working calendar, historical breach, authorized pause/extension, deduplicated escalation and SLA reporting."
  },
  {
    "id": "WF71",
    "name": "Functional management kit lifecycle",
    "owner": "MarketingWorkflowService",
    "release": "R2",
    "state": "NOT_IMPLEMENTED",
    "goal": "Select signed kit → dependency/role mapping → diff/dry-run → approve → install via owners → qualify → upgrade/remove. No grants by installation; conflict/recovery and rights test.",
    "blocker": "Product-owner-requested v2.5 target. Canonical owner implementation, tenant/resource authorization, versioned contracts, positive/negative and recovery cases, and independent acceptance remain. No new external authority. Signed non-executable kit manifest, diff, dependency mapping, independent install/upgrade and safe removal; no implicit grants."
  },
  {
    "id": "WF72",
    "name": "Document management and controlled knowledge ingestion",
    "owner": "MarketingLearningService",
    "release": "R1",
    "state": "NOT_IMPLEMENTED",
    "goal": "Upload/quarantine/validate → classify/rights → review → index approved evidence → use/download → expire/withdraw/retain/delete. Test malware, ACL, scoped URLs and revoked index.",
    "blocker": "Product-owner-requested v2.5 target. Canonical owner implementation, tenant/resource authorization, versioned contracts, positive/negative and recovery cases, and independent acceptance remain. No new external authority. Quarantine, malware/format validation, reviewed document version, byte/index ACL, rights, holds/retention and revocation."
  },
  {
    "id": "WF73",
    "name": "Company-specific agent configuration and qualification",
    "owner": "AgentRuntime",
    "release": "R3",
    "state": "NOT_IMPLEMENTED",
    "goal": "Job profile → scope/config/knowledge → sandbox/benchmark → independent release via WF27/WF31 → monitor/requalify/retire. Test no self-grant, cost ceiling and version/rights regression.",
    "blocker": "Product-owner-requested v2.5 target. Canonical owner implementation, tenant/resource authorization, versioned contracts, positive/negative and recovery cases, and independent acceptance remain. No new external authority. Company mission, approved knowledge/examples, model/tool limits, benchmark and existing WF27/WF31 release; no self-grant."
  },
  {
    "id": "WF74",
    "name": "Custom forms, fields and business rules",
    "owner": "MarketingWorkflowService",
    "release": "R2",
    "state": "NOT_IMPLEMENTED",
    "goal": "Version typed form/rule → validate and simulate → approve → bind object/workflow → submit/revise/migrate. Test hostile input, field ACL, stale version, no unsafe execution.",
    "blocker": "Product-owner-requested v2.5 target. Canonical owner implementation, tenant/resource authorization, versioned contracts, positive/negative and recovery cases, and independent acceptance remain. No new external authority. Typed custom fields/forms/rules, versioned submissions, safe predicates, field ACL and canonical commands; no arbitrary execution."
  },
  {
    "id": "WF75",
    "name": "Industry pack installation and management",
    "owner": "Identity & Governance",
    "release": "R2",
    "state": "NOT_IMPLEMENTED",
    "goal": "Select pack/region/product/audience → expert applicability/reviewer mapping → conflict/preview → approve → install overlay → periodic review. Test stricter floor and multi-pack conflict.",
    "blocker": "Product-owner-requested v2.5 target. Canonical owner implementation, tenant/resource authorization, versioned contracts, positive/negative and recovery cases, and independent acceptance remain. No new external authority. All 22 existing industry IDs, qualified regional review, conflict resolution and stricter floors."
  },
  {
    "id": "WF76",
    "name": "Configuration release and rollback",
    "owner": "MarketingWorkflowService",
    "release": "R3",
    "state": "NOT_IMPLEMENTED",
    "goal": "Owner-version diff → impact/sandbox → independent approval → release through existing commands → readback/monitor → safe rollback. Test secret export denial, drift, in-flight scope and partial failure.",
    "blocker": "Product-owner-requested v2.5 target. Canonical owner implementation, tenant/resource authorization, versioned contracts, positive/negative and recovery cases, and independent acceptance remain. No new external authority. Version diff, sandbox/production isolation, signed config release, expected-version fencing and safe rollback under current authority."
  },
  {
    "id": "WF77",
    "name": "Master data import and reconciliation",
    "owner": "Integration Hub",
    "release": "R2",
    "state": "NOT_IMPLEMENTED",
    "goal": "Map authorized source → quarantine/validate/dry-run → approved import → receipt/reconcile → deactivate/correct. Test duplicate, foreign reference, stale stock, no ERP overwrite.",
    "blocker": "Product-owner-requested v2.5 target. Canonical owner implementation, tenant/resource authorization, versioned contracts, positive/negative and recovery cases, and independent acceptance remain. No new external authority. Source authority, dry-run, dedupe, reconciliation and verified freshness; no competing ERP/CRM/PIM writer."
  },
  {
    "id": "WF78",
    "name": "KPI, dashboard and report management",
    "owner": "MarketingPerformanceService",
    "release": "R2",
    "state": "NOT_IMPLEMENTED",
    "goal": "Define governed metric/layout → scope/validate → preview/publish → schedule/measure/export → revise. Test source/currency/ACL, formula, revoked schedule and missing vs zero.",
    "blocker": "Product-owner-requested v2.5 target. Canonical owner implementation, tenant/resource authorization, versioned contracts, positive/negative and recovery cases, and independent acceptance remain. No new external authority. Governed metric definitions, source/currency/window, bounded reports, scheduled reauthorization and export ACL."
  },
  {
    "id": "WF79",
    "name": "Application support and administrative service management",
    "owner": "MarketingIncidentResponseService",
    "release": "R1",
    "state": "NOT_IMPLEMENTED",
    "goal": "Setup/help/request → route service/incident → scoped support and SLA → evidence/resolution → closure/feedback. Test tenant support access, redaction, outage and escalation.",
    "blocker": "Product-owner-requested v2.5 target. Canonical owner implementation, tenant/resource authorization, versioned contracts, positive/negative and recovery cases, and independent acceptance remain. No new external authority. Guided setup, scoped support access, redacted evidence, service SLA, health/recovery evidence; no unauthorized infrastructure action."
  },
  {
    "id": "WF80",
    "name": "Competitor intelligence and competitive response",
    "owner": "MarketingLearningService",
    "release": "R3",
    "state": "NOT_IMPLEMENTED",
    "goal": "Competitor scope/watch → authorized evidence snapshots → normalized benchmark → reviewed opportunity/response → assigned task → outcome. Test unknowns, stale/duplicate, rights and claim review.",
    "blocker": "Product-owner-requested v2.5 target. Canonical owner implementation, tenant/resource authorization, versioned contracts, positive/negative and recovery cases, and independent acceptance remain. No new external authority. Authorized source provenance, normalized observed/reported/estimated/unknown data, competitor response evidence and review."
  },
  {
    "id": "WF81",
    "name": "Agent teaching through approved examples",
    "owner": "MarketingLearningService",
    "release": "R3",
    "state": "NOT_IMPLEMENTED",
    "goal": "Upload/annotate/rights → reviewed example set → retrieve/compare → feedback proposal → evaluation/release via WF31. Test negative cases, dataset isolation, withdrawn example and no automatic training.",
    "blocker": "Product-owner-requested v2.5 target. Canonical owner implementation, tenant/resource authorization, versioned contracts, positive/negative and recovery cases, and independent acceptance remain. No new external authority. Approved annotated good/bad examples, explicit use rights, holdout isolation and evaluated learning; no automatic model training."
  },
  {
    "id": "WF82",
    "name": "Agent conversations and collaborative task creation",
    "owner": "AgentRuntime",
    "release": "R3",
    "state": "NOT_IMPLEMENTED",
    "goal": "Authorized room/message → evidence response/draft → explicit task intent → confirmed canonical run → visible handoff/result. Test mode boundary, ACL, attachment injection, duplicate and cancellation.",
    "blocker": "Product-owner-requested v2.5 target. Canonical owner implementation, tenant/resource authorization, versioned contracts, positive/negative and recovery cases, and independent acceptance remain. No new external authority. Ask/Discuss/Prepare/Execute boundaries, scoped chat rooms and attachments, explicit canonical task confirmation and idempotency."
  },
  {
    "id": "WF83",
    "name": "Step-level acceptance and output evaluation",
    "owner": "ApprovalService",
    "release": "R2",
    "state": "NOT_IMPLEMENTED",
    "goal": "Resolve immutable acceptance contract → validate attempt → score and evidence → independent review/revise → accepted internal output; separate release approval. Test hard gates, missing evidence, maker/checker and exhausted limits.",
    "blocker": "Product-owner-requested v2.5 target. Canonical owner implementation, tenant/resource authorization, versioned contracts, positive/negative and recovery cases, and independent acceptance remain. No new external authority. Versioned step criteria, hard gates, weighted rubric, independent acceptance, output vs release authority and bounded revisions."
  },
  {
    "id": "WF84",
    "name": "Creative resource discovery and licensed acquisition",
    "owner": "DigitalAssetManagement",
    "release": "R3",
    "state": "NOT_IMPLEMENTED",
    "goal": "Search permitted library → rights and purpose validation → approved acquisition → receipt/catalog → scoped use/withdrawal. Test unauthorized preview/download/training, unknown license and ambiguous acquisition.",
    "blocker": "Product-owner-requested v2.5 target. Canonical owner implementation, tenant/resource authorization, versioned contracts, positive/negative and recovery cases, and independent acceptance remain. No new external authority. Permitted library search, license/purpose and acquisition receipt, rights expiry and no implied AI training rights."
  },
  {
    "id": "WF85",
    "name": "Template management and creative reuse",
    "owner": "Creative & DAM",
    "release": "R2",
    "state": "NOT_IMPLEMENTED",
    "goal": "Version editable template → rights/brand review → approve source → instantiate derivative → validate render/review → retire/replace. Test source change, stale rights, locale/format and audit.",
    "blocker": "Product-owner-requested v2.5 target. Canonical owner implementation, tenant/resource authorization, versioned contracts, positive/negative and recovery cases, and independent acceptance remain. No new external authority. Editable source and template versions, derivative lineage, rights, rendering/locale QA and exact independent review."
  },
  {
    "id": "WF86",
    "name": "Human supervision and controlled agent intervention",
    "owner": "MarketingWorkflowService",
    "release": "R3",
    "state": "NOT_IMPLEMENTED",
    "goal": "Inspect run → authorized guidance/pause/reassign/revise/cancel → safe checkpoint and current-policy revalidation → resume or reconcile terminal state. Test in-flight uncertain effects, no retry, budget and revocation.",
    "blocker": "Product-owner-requested v2.5 target. Canonical owner implementation, tenant/resource authorization, versioned contracts, positive/negative and recovery cases, and independent acceptance remain. No new external authority. Safe checkpoint, pause/resume/cancel/reassign guidance, current-policy recheck and ambiguous external effect reconciliation."
  },
  {
    "id": "WF87",
    "name": "Knowledge gap and conflict resolution",
    "owner": "MarketingLearningService",
    "release": "R2",
    "state": "NOT_IMPLEMENTED",
    "goal": "Detect gap/conflict → block or flag assumptions → expert evidence resolution → review and pin → downstream impact/re-evaluation. Test contradictory/expired evidence, no silent promotion, cross-scope denial.",
    "blocker": "Product-owner-requested v2.5 target. Canonical owner implementation, tenant/resource authorization, versioned contracts, positive/negative and recovery cases, and independent acceptance remain. No new external authority. Scoped missing/contradictory evidence, qualified resolution, exact source pin, withdrawal impact and no silent memory promotion."
  }
] as const satisfies readonly TargetDomain[];
export const TARGET_STUDIOS = [
  {
    "id": "S01",
    "name": "Executive Command Center",
    "release": "R1",
    "owner": "MarketingCommandCenterService",
    "state": "PARTIAL",
    "goal": "Executive Command Center; v2.5: Role-aware daily work, recent/favorite/search, Director chat, decisions and department supervision"
  },
  {
    "id": "S02",
    "name": "Market Intelligence Lab",
    "release": "R4",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "goal": "Market Intelligence Lab; v2.5: Competitor register, evidence-backed research templates, trend and opportunity response"
  },
  {
    "id": "S03",
    "name": "Campaign & Journey Studio",
    "release": "R2",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "goal": "Campaign & Journey Studio; v2.5: Dedicated Advertising & Performance workspace; plan, channel, budget, tasks and exact approval"
  },
  {
    "id": "S04",
    "name": "Creative & Brief Studio",
    "release": "R2",
    "owner": "Creative & DAM",
    "state": "PARTIAL",
    "blocker": "Internal simulated operator surface exists; full external integration and independent acceptance remain",
    "goal": "Creative & Brief Studio; v2.5: Creative resource bank, teaching examples, moodboards, editable templates, annotations and step QA"
  },
  {
    "id": "S05",
    "name": "Social & Community Studio",
    "release": "R2",
    "owner": "Social & Community",
    "state": "PARTIAL",
    "blocker": "Internal simulated operator surface exists; full external integration and independent acceptance remain",
    "goal": "Social & Community Studio; v2.5: Supervised community/social work, response SLA and approved receipts"
  },
  {
    "id": "S06",
    "name": "Email & Messaging Studio",
    "release": "R2",
    "owner": "Email & Messaging",
    "state": "PARTIAL",
    "blocker": "Internal simulated operator surface exists; full external integration and independent acceptance remain",
    "goal": "Email & Messaging Studio; v2.5: Industry journey kit, consent, templates and delivery acceptance"
  },
  {
    "id": "S07",
    "name": "Conversion & Revenue Studio",
    "release": "R4",
    "owner": "Conversion & Growth",
    "state": "PARTIAL",
    "blocker": "Internal simulated operator surface exists; full external integration and independent acceptance remain",
    "goal": "Conversion & Revenue Studio; v2.5: Advertising performance, revenue, configurable metrics, experiments and reports"
  },
  {
    "id": "S08",
    "name": "Agent Studio",
    "release": "R3",
    "owner": "AgentRuntime",
    "state": "NOT_IMPLEMENTED",
    "goal": "Agent Studio; v2.5: Company agent setup, direct/group chat, playground, teaching, benchmark, prompt/skill and controlled intervention"
  },
  {
    "id": "S09",
    "name": "Workflow Studio",
    "release": "R3",
    "owner": "MarketingWorkflowService",
    "state": "NOT_IMPLEMENTED",
    "goal": "Workflow Studio; v2.5: User-managed no-code workflows, forms, rules, SLA and per-step acceptance"
  },
  {
    "id": "S10",
    "name": "Blueprint Studio",
    "release": "R3",
    "owner": "MarketingWorkflowService",
    "state": "NOT_IMPLEMENTED",
    "goal": "Blueprint Studio; v2.5: Kit/blueprint composition, dependency validation and version release/rollback"
  },
  {
    "id": "S11",
    "name": "Knowledge & Learning Studio",
    "release": "R3",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "goal": "Knowledge & Learning Studio; v2.5: Document center, approved knowledge/examples, conflicts, memory and learning"
  },
  {
    "id": "S12",
    "name": "Administration & Settings",
    "release": "R1",
    "owner": "Identity & Governance",
    "state": "NOT_IMPLEMENTED",
    "goal": "Administration & Settings; v2.5: Application Management Center: organization, access, SLA, kits/industry, forms, data, settings, subscription and admin support"
  },
  {
    "id": "S13",
    "name": "Operations & Reliability",
    "release": "R0",
    "owner": "MarketingIncidentResponseService",
    "state": "PARTIAL",
    "goal": "Operations & Reliability; v2.5: Run supervision, incident/support, system health, recovery and independent acceptance"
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
    "name": "Advertising and Performance Marketing Manager",
    "canonicalAgentId": "MKT-ANA-001",
    "state": "PERSONA_ALIAS_TARGET"
  }
] as const satisfies readonly TargetAlias[];
export const TARGET_BLUEPRINT_VERSION='2.5' as const;
export const TARGET_COUNTS = {engines:46,workflows:87,studios:13,brains:10,personas:13} as const;
export const RELEASE_GATES = {
 R0:['Migration dry-run on existing data','Multi-process staging fault injection','Provider billing discrepancy governance','High vulnerability review','Restore drill'],
 R1:['Two tenants and agency grant isolation','PostgreSQL RLS on tenant tables','Scoped IAM/ABAC and entitlement checks','Exact content/audience approval binding','Versioned asset rights'],
 R2:['One tested social API capability','Approved post external intent and reconciliation','Editable design provenance','Email consent and suppression','Brief-to-publish UAT'],
 R3:['Bounded, versioned team and workflow compiler','Multi-model policy and cost settlement','MCP/A2A trust and tool governance','Hybrid knowledge ACL and memory deletion','Evaluated agent and skill release'],
 R4:['Lawful source acquisition','Verified CRM/PIM authority','Price margin and finance approvals','Loyalty financial liability','Conversion attribution provenance'],
 R5:['Paid media provider permissions','Messaging opt-in and templates','Influencer and commerce legal review','Marketplace package security']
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
