/**
 * Master Blueprint v2.5 target-state register (v2.1 consolidated + v2.2–v2.5 amendments).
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
    "goal": "E01 Business profile intake; v2.3: guided company setup producing the versioned marketing context (WF44); v2.4: WF44 scoped source and effective revision resolution, change-impact review; v2.5: guided company/organization setup and versioned industry context, master data imports (WF76/WF78)",
    "release": "R1",
    "owner": "Business & Brand Knowledge",
    "state": "PARTIAL",
    "blocker": "Merged structured reviewed manual-source business-profile intake; authorized website/document extraction, authoritative revision selection and independent acceptance remain."
  },
  {
    "id": "E02",
    "name": "Brand Knowledge",
    "goal": "Versioned brand definitions and governed claims; v2.3: brand builder, structured voice/tone/character profile and voice scoring (WF50); v2.4: WF44/WF50 brand/market overlay, localization glossary and contextual impact; v2.5: company/brand knowledge overlays, example calibration and conflict review",
    "release": "R1",
    "owner": "BrandMasterRevision",
    "state": "PARTIAL",
    "blocker": "Tenant and brand entities plus approved tenant rule revisions; no brand-specific policy and claim-lineage completeness."
  },
  {
    "id": "E03",
    "name": "Market Research",
    "goal": "Source-backed market studies, reviewed exact-topic/sector watchlists, evidence-change alerts and permissioned source acquisition; v2.5: competitor register, source plan, comparative research and response evidence (WF82)",
    "release": "R4",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "blocker": "Persistent exact-topic watches and opt-in worker evaluation exist; permitted source import is quarantined; external acquisition and independent corroboration remain"
  },
  {
    "id": "E04",
    "name": "Audience Intelligence",
    "goal": "Synthetic-to-real audience intelligence, scoped contact lifecycle, purpose and segment evidence; v2.3: persona and customer-journey maps used by drafting agents; v2.4: permitted account plans, buying group and lifecycle segments; no sensitive profiling; v2.5: scoped ad audience eligibility and approved targeting/exclusions",
    "release": "R2",
    "owner": "Audience & Consent",
    "state": "PARTIAL",
    "blocker": "Synthetic audience and consent owner exists; real contact and segmentation authority remains gated"
  },
  {
    "id": "E05",
    "name": "Knowledge Retrieval",
    "goal": "Tenant scoped evidence pack with hybrid retrieval; v2.5: document center, controlled uploads/downloads, example collections, gap/conflict/expiry and ACL at retrieval (WF72/WF83/WF90)",
    "release": "R3",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "blocker": "Bounded local sparse-vector/lexical hybrid ranking, tenant ACL and source evidence; external model and independent acceptance remain."
  },
  {
    "id": "E06",
    "name": "Campaign Strategy",
    "goal": "Campaign lifecycle plan and strategy; v2.4: program/campaign/tactic hierarchy, launch readiness and closeout (WF55/WF65); v2.5: advertising sector plan and governed account readiness (WF81/WF34)",
    "release": "R2",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "blocker": "Basic campaign status and objective exist, not full strategy plan"
  },
  {
    "id": "E07",
    "name": "Editorial Planning",
    "goal": "Versioned editorial calendar linked to approved campaigns and exact creative revisions; v2.4: content pillars, reusable series, cross-channel calendar and evergreen lifecycle (WF60); v2.5: kit-based content and template lifecycle",
    "release": "R2",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "blocker": "Canonical approval schedule calendar and conflict-aware advisory slots exist; mutable approved calendar coordination and external publishing remain"
  },
  {
    "id": "E08",
    "name": "Scheduling Optimizer",
    "goal": "Timing, frequency and provider constraints; v2.4: conflict/frequency/working-time coordination, no unapproved send; v2.5: user-defined cadence and working calendars under WF70",
    "release": "R2",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "blocker": "Bounded conflict analysis and advisory slot suggestions exist; no automatic rescheduling or verified platform timing constraints"
  },
  {
    "id": "E09",
    "name": "Commercial Opportunity",
    "goal": "Evidence-graded opportunities and BANT/ICP lead qualification with consent-bound CRM handoff; v2.4: sales alignment, lead acceptance and feedback, customer lifecycle and account plans (WF57/WF68); v2.5: competitor opportunity and commercial response handoff",
    "release": "R4",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "blocker": "Immutable synthetic BANT/ICP review and mock CRM protocol; actual lead/CRM authority remains."
  },
  {
    "id": "E10",
    "name": "Copywriting",
    "goal": "Versioned copy variants and approvals; v2.4: approved-source repurposing, recurring content and localized variants (WF60/WF67); v2.5: approved prompt and example calibration, template versions",
    "release": "R2",
    "owner": "Creative & DAM",
    "state": "PARTIAL",
    "blocker": "Stored layered title/body variants; standalone copy variant lifecycle and approvals remain."
  },
  {
    "id": "E11",
    "name": "Creative Production",
    "goal": "Editable layered designs, deterministic renders, rendition lineage, multimedia jobs and rights; v2.5: collaborative editable source, resource/template bank and output comparison (WF86/WF87)",
    "release": "R2",
    "owner": "Creative & DAM",
    "state": "PARTIAL",
    "blocker": "Persistent layered source, deterministic SVG, derived PNG lineage, byte verification and independent comparison review exist; production release, multiformat and external editor remain"
  },
  {
    "id": "E12",
    "name": "Localization",
    "goal": "Approved copy derivatives for language and locale; v2.4: translation requests, glossary, translation memory, local review and regional release (WF67); v2.5: industry/locale template and glossary controls",
    "release": "R2",
    "owner": "Creative & DAM",
    "state": "PARTIAL",
    "blocker": "Versioned locale drafts and Arabic RTL rendering merged; independent translation validation, provider rendition and release approval remain"
  },
  {
    "id": "E13",
    "name": "Content Quality",
    "goal": "Factual, accessibility, rights and brand QA; v2.3: brand-voice scoring and accessibility checks (contrast, alt text, captions); v2.4: preflight QA, link/QR/locale/accessibility and versioned proofing; v2.5: task-specific acceptance rubric, deterministic gates and qualified review (WF85)",
    "release": "R2",
    "owner": "BrandMasterService",
    "state": "PARTIAL",
    "blocker": "Stored revision-bound brand-policy advisory checks phrases, disclaimers, accents and contrast; independent factual, accessibility, translation and rights validation remain"
  },
  {
    "id": "E14",
    "name": "Digital Asset Management",
    "goal": "Versioned asset, source, license, editable layers, render provenance and rendition; v2.4: asset source/derivative lineage, use and expiry, print proof and distributed recall; v2.5: rights-aware inspiration/teaching/production/template library, document binary and scoped export",
    "release": "R1",
    "owner": "Creative & DAM",
    "state": "PARTIAL",
    "blocker": "Immutable DAM, layered source, derived PNG lineage, exact byte verification and independent comparison review exist; production release and multimedia remain"
  },
  {
    "id": "E15",
    "name": "Publishing",
    "goal": "Idempotent approved social publish and reconciliation; v2.4: channel preflight, exact release/receipt and exception coordination; v2.5: approved effect receipt and control-room reconciliation",
    "release": "R2",
    "owner": "Social & Community",
    "state": "PARTIAL",
    "blocker": "Canonical publication intent, governed sandbox and 12 mock provider scenarios exist; no live delivery"
  },
  {
    "id": "E16",
    "name": "Platform Connectors",
    "goal": "Capability scoped official integration hub; v2.4: connector freshness, capability and outage/change handling; v2.5: provider/connector setup, scope and health, import mappings, revoke and capability preview",
    "release": "R2",
    "owner": "Integration Hub",
    "state": "PARTIAL",
    "blocker": "Integration registry, OAuth custody and observation evidence exist; no verified customer binding or live adapters"
  },
  {
    "id": "E17",
    "name": "Social Listening",
    "goal": "Permissioned social listening, normalized inbound event fixtures, deduplication and case intake; v2.4: review/inquiry monitoring and permitted triage; v2.5: authorized competitor/public listening evidence",
    "release": "R2",
    "owner": "Social & Community",
    "state": "PARTIAL",
    "blocker": "Synthetic discussion triage and durable case intake exist; authorized provider inbox/listening acquisition and verified receipts remain"
  },
  {
    "id": "E18",
    "name": "Community Management",
    "goal": "Durable community case routing, assignment, independent closure, reopen and reply receipts; v2.4: ordinary community cases and restricted potential safety/product complaint escalation (WF64); v2.5: role-scoped case routing, SLA and supervisor intervention",
    "release": "R2",
    "owner": "Social & Community",
    "state": "PARTIAL",
    "blocker": "Durable internal case lifecycle, exact-round independent review, risk-prioritized queue and worker SLA escalation exist; authorized provider inbox/replies and professional credential verification remain"
  },
  {
    "id": "E19",
    "name": "Reputation & Crisis",
    "goal": "Risk-prioritized crisis case lifecycle, specialist decisions, escalation and response reconciliation; v2.4: containment, continuity and approved public corrections; v2.5: urgent escalations and continuity controls",
    "release": "R2",
    "owner": "Social & Community",
    "state": "PARTIAL",
    "blocker": "Exact-round independent internal decisions, exact escalation counts and once-per-cycle opt-in SLA escalation exist; professional credentials and real crisis response remain unverified"
  },
  {
    "id": "E20",
    "name": "Analytics",
    "goal": "Source reconciled funnel and same-currency reported monetary metrics with exportable evidence; v2.3: KPI targets and plan-vs-actual (WF51); v2.4: metric/source dictionary, taxonomy, spend pacing, closeout and data-quality reconciliation (WF59/WF66); v2.5: advertising management, custom metric and report contracts, agent performance projections",
    "release": "R2",
    "owner": "MarketingPerformanceService",
    "state": "PARTIAL",
    "blocker": "Same-source funnel and currency evidence/export; verified provider and finance source authority remain."
  },
  {
    "id": "E21",
    "name": "Attribution",
    "goal": "Conversion and CRM/finance attribution with explicit source lineage, currency and caveats; v2.4: CRM/finance attribution lineage and observed vs influenced outcomes; v2.5: verified ad and CRM outcome attribution, source/versioned KPI formulas",
    "release": "R4",
    "owner": "MarketingPerformanceService",
    "state": "PARTIAL",
    "blocker": "Reported metrics, synthetic CRM and independent qualification; no causal or actual financial reconciliation."
  },
  {
    "id": "E22",
    "name": "Experimentation",
    "goal": "Controlled experiments and holdout assignment; v2.4: paid and website experiment proposals with controlled evidence; v2.5: advertising optimization and controlled experiment catalog",
    "release": "R4",
    "owner": "MarketingPerformanceService",
    "state": "PARTIAL",
    "blocker": "PR 137 merged: fixed assignments, exact approved forms, contamination checks, recorded mock outcomes; live assignment/outcome authority absent."
  },
  {
    "id": "E23",
    "name": "Learning & Optimization",
    "goal": "Versioned evaluated skill changes and rollbacks; v2.4: reviewed campaign lessons, correction outcomes and skills feedback (WF63/WF65); v2.5: reviewed example teaching, prompt/skill catalog, benchmark and development lifecycle (WF83/WF88/WF91/WF92)",
    "release": "R3",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "blocker": "Skill proposals have fixed safety tests, no runtime rollout"
  },
  {
    "id": "E24",
    "name": "Workflow Orchestration",
    "goal": "Versioned durable workflow and human tasks; v2.4: durable service work, recurring occurrences, dependencies and exception recovery; v2.5: no-code process/forms/rules, scoped chat-to-task, versioned acceptance and fenced intervention",
    "release": "R3",
    "owner": "MarketingWorkflowService",
    "state": "PARTIAL",
    "blocker": "Bounded authored signed offline DAG with persisted execution, human gates; general executable orchestration remains."
  },
  {
    "id": "E25",
    "name": "Approval & Policy",
    "goal": "Deterministic scope, digest, independent human decision and current version/consent checks; v2.4: independent review of exact launch/finance/translated/regulated scope, no authority expansion; v2.5: step acceptance contract and independent approval, configuration release and access floors",
    "release": "R1",
    "owner": "ApprovalService",
    "state": "PARTIAL",
    "blocker": "Exact creative/form/qualification/experiment approval evidence; external effects stay blocked."
  },
  {
    "id": "E26",
    "name": "Quality & Reliability",
    "goal": "Audit, incident, delivery and observability controls; v2.4: business-process defects, corrective/preventive tasks and independent effectiveness verification (WF63); v2.5: support, diagnostics, configuration rollback, control-room state and quality evidence",
    "release": "R0",
    "owner": "MarketingIncidentResponseService",
    "state": "PARTIAL",
    "blocker": "Internal worker health and incidents; full SRE drills absent"
  },
  {
    "id": "E27",
    "name": "Multi-Model Gateway",
    "goal": "Policy aware AI provider routing and billing; v2.5: per-company agent model policies, explicit conversation modes, sandbox budgets and benchmark provenance",
    "release": "R3",
    "owner": "GovernedModelService",
    "state": "PARTIAL",
    "blocker": "Multiple transport contracts and policy routing/reconciliation; no live provider entitlement or settled billing."
  },
  {
    "id": "E28",
    "name": "MCP & Tool Gateway",
    "goal": "Tenant scoped governed MCP and A2A interactions; v2.5: allowed agent tool profiles, supervised collaboration, provider capability and scoped delegation",
    "release": "R3",
    "owner": "AI Operations",
    "state": "PARTIAL",
    "blocker": "Signed MCP/A2A metadata lifecycle, scoped approval; no remote execution or peer interaction."
  },
  {
    "id": "E29",
    "name": "Audience & Consent",
    "goal": "Consent evidence, permanent suppression, purpose-scoped contacts and segments; v2.4: lead and lifecycle purpose, contact pressure and suppression; v2.5: approved ad audiences and lifecycle purpose/exclusion gates",
    "release": "R2",
    "owner": "Audience & Consent",
    "state": "PARTIAL",
    "blocker": "Synthetic consent, hard-bounce/complaint terminal suppression, mock feedback and immutable audience snapshots exist; no real legal consent"
  },
  {
    "id": "E30",
    "name": "Email & Journey",
    "goal": "Immutable email template, consent-bound audience, journey, delivery intent and mock transport outcomes; v2.4: post-sale customer education, service vs promotion, coordinated journey (WF68); v2.5: company-defined journey templates and acceptance",
    "release": "R2",
    "owner": "Email & Messaging",
    "state": "PARTIAL",
    "blocker": "Synthetic no-send journeys and strict mock sender-authentication preflight exist; verified ESP delivery, real DNS and legal consent remain"
  },
  {
    "id": "E31",
    "name": "Email Delivery & Reputation",
    "goal": "ESP protocol simulation, domain authentication evidence, delivery feedback, bounce/complaint/unsubscribe and reconciliation; v2.4: channel QA and source-backed reputation/deliverability exceptions; v2.5: health and delivery evidence for configured service levels",
    "release": "R2",
    "owner": "Email & Messaging",
    "state": "PARTIAL",
    "blocker": "Durable synthetic feedback/suppression and mock sender SPF/DKIM/DMARC preflight exist; verified ESP callbacks and deliverability remain"
  },
  {
    "id": "E32",
    "name": "Brief & Design Coordination",
    "goal": "Brief parsing, approved creative tasks, storyboard and editable layered handoff; v2.4: service catalog brief requirements, revision requests and acceptance; v2.5: user-configured brief fields, teaching references and deliverable acceptance",
    "release": "R2",
    "owner": "Creative & DAM",
    "state": "PARTIAL",
    "blocker": "Persistent layered title/body/accent, deterministic SVG and derived PNG verification/review exist; multimodal brief and production render jobs remain"
  },
  {
    "id": "E33",
    "name": "Governed Web Acquisition",
    "goal": "Authorized web acquisition, source rights, bounded reviewed import, quarantine and evidence provenance; v2.5: governed competitor and creative-resource discovery with rights",
    "release": "R4",
    "owner": "Market Research & Acquisition",
    "state": "PARTIAL",
    "blocker": "Explicit source rights, collection scope and expiry import into quarantine exist; rights declarations are not legal proof; general authorized fetch and independent verification remain"
  },
  {
    "id": "E34",
    "name": "Search & AI Discovery Intelligence",
    "goal": "SEO, AEO/GEO diagnostics, reviewed schema drafts and verified search visibility; v2.4: owned website maintenance, indexing, form/redirect and change workflow (WF58); v2.5: competitor web/search observations and scoped site evidence",
    "release": "R4",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "blocker": "MIT MeshPilot structured-data generators adopted for review only; verified site ownership, search connector and implementation acceptance remain"
  },
  {
    "id": "E35",
    "name": "Voice of Customer Intelligence",
    "goal": "Governed feedback research, source-backed cohort screening and community case evidence; v2.4: customer insight-to-action feedback and post-sale outcomes; v2.5: reviewed feedback and customer/agent outcome evidence",
    "release": "R4",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "blocker": "Persistent reviewed synthetic feedback cohorts and community cases; verified survey/support/CRM sources and production permissions remain."
  },
  {
    "id": "E36",
    "name": "Corporate Communications & Earned Media",
    "goal": "Governed PR, media relations, executive communication and crisis review packages; v2.4: internal communications and employer brand (WF62); classified audiences; v2.5: functional communications kit, document and approval policies",
    "release": "R2",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "blocker": "Persistent exact-scope internal communication plans and mock distribution; earned-media monitoring, professional claim verification and public statement authority remain."
  },
  {
    "id": "E37",
    "name": "Marketing Work Management",
    "goal": "Request intake, tasks, assignments, due dates, SLAs, capacity and a unified human work inbox built on canonical HUMAN_TASK and Approval owners; v2.3: agency and freelancer briefs, ratings and event checklists; v2.4: service catalog, request intake, human/agent capacity, recurring tasks, SLA, dependencies, coverage, agency delivery and work inbox (WF54/WF42); v2.5: configurable SLA/calendar and work/capacity views, chat-to-request, role scope and handoff",
    "release": "R1",
    "owner": "MarketingWorkflowService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Approved in v2.2 (28 Nov 2026). Must extend WorkflowExecution HUMAN_TASK and ApprovalService; no second workflow or approval engine."
  },
  {
    "id": "E38",
    "name": "Marketing Planning & Budget",
    "goal": "Annual/quarterly plans, budget by channel and campaign, committed vs actual marketing spend and vendor commitments, separate from model-cost FinOps; v2.3: goals/KPI targets, portfolio budget allocation, online+offline channel mix, agency invoices; v2.4: program/tactic planning, commitments, procurement and supplier fund reconciliation with external ERP/finance (WF56/WF61); v2.5: ad media budgets/forecasts and spend reconciliation, independent finance limits",
    "release": "R2",
    "owner": "CampaignService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Approved in v2.2 (28 Nov 2026). Spend records must stay separate from model billing (I10); finance approval for commitments; ERP remains authoritative for invoices."
  },
  {
    "id": "E39",
    "name": "Events & Field Marketing",
    "goal": "Event and webinar programs, registration, attendance, booth/lead capture and event ROI for the existing MKT-EVENT-001 agent; v2.3: purpose, budget lines, checklist/run-of-show, vendor selection and logistics (WF49); v2.4: registration, waitlist, staffing, sponsor fulfillment, consented lead follow-through and outcome windows; v2.5: event management kit and sector SLA/rubrics",
    "release": "R2",
    "owner": "CampaignService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Approved in v2.2 (28 Nov 2026). Gives the existing Events agent an engine owner; consent-gated lead capture via Audience & Consent."
  },
  {
    "id": "E40",
    "name": "Regulated Promotional Review & Claims",
    "goal": "Jurisdiction- and audience-specific promotional rulebooks (e.g. FDA Rx/device, EU MDR/CE, EFPIA/IFPMA, local authority codes), claim-to-reference substantiation, fair-balance/safety-information checks, approval codes, expiry and withdrawal of regulated materials; v2.4: regional material release and qualified safety handoff; no automatic regulatory reporting; v2.5: industry pack qualified review, scientific step acceptance and non-overridable floors",
    "release": "R2",
    "owner": "ApprovalService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Approved in v2.3 (28 Nov 2026). Routes into the existing Approval & Policy owner (E25); no second approval engine. Flags and routes only, never certifies compliance; each market rulebook needs validation by a qualified regulatory reviewer before use."
  },
  {
    "id": "E41",
    "name": "Collateral & Presentation Studio",
    "goal": "Brand-kit-bound templates for flyers, brochures, leaflets, posters, roll-ups and slide decks, audience-aware (professional, patient/consumer, distributor, tender), Arabic/English RTL layouts, print-ready PDF and editable PPTX export; v2.4: print proof, variant and vendor delivery evidence; v2.5: licensed editable template bank and approved delivery",
    "release": "R2",
    "owner": "CreativeProduction",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Approved in v2.3 (28 Nov 2026). Extends E11/E32/E14 representations; exports are derivatives of a versioned source; regulated packs must pass E40 before release."
  },
  {
    "id": "E42",
    "name": "Media Editing",
    "goal": "In-app light photo editing (crop, resize per placement, brand overlays, background removal) and template video editing (cuts, captions, subtitles, aspect-ratio variants, branded intro/outro) with hand-off to professional tools; v2.5: licensed media example/production separation and revision history",
    "release": "R3",
    "owner": "DigitalAssetManagement",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Approved in v2.3 (28 Nov 2026). Adopt licence-reviewed OSS (browser image editor, server-side FFmpeg) instead of building an editor; every edit is a new AssetVersion with provenance; edits re-open approval."
  },
  {
    "id": "E43",
    "name": "UGC, Advocacy & Content Rights",
    "goal": "Discover and curate user-generated content, request and record reuse permission and model releases, employee-advocacy sharing of approved posts, and rights expiry; v2.4: employee and partner rights, release and expiry; v2.5: reference use/teaching/redistribution rights and revocation",
    "release": "R3",
    "owner": "DigitalAssetManagement",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Approved in v2.3 (28 Nov 2026). Rights and consent records extend E14 LicenseRight and E29 consent; no reuse without a recorded grant; outreach is human-sent until R5."
  },
  {
    "id": "E44",
    "name": "Trend & Competitive Intelligence",
    "goal": "Trend radar (rising topic, velocity, brand relevance and safety, window to act) and competitor benchmarking (cadence, formats, engagement, share of voice, ad-library observations) feeding content proposals with deadlines; v2.4: trend-to-work proposals, source freshness and follow-up; v2.5: full competitor portfolio/product/pricing/ad/SEO/event/positioning intelligence and response lifecycle (WF82)",
    "release": "R3",
    "owner": "MarketingLearningService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Approved in v2.3 (28 Nov 2026). Builds on E03/E17/E33 governed acquisition; lawful sources and platform terms only; observations are labelled estimates, not competitor-confirmed data."
  },
  {
    "id": "E45",
    "name": "Offline, Trade & Field Marketing",
    "goal": "Offline channel planning and execution (print, OOH, broadcast, sponsorships, direct mail), trade/retail and pharmacy marketing, field-rep materials, and inventory of printed materials and samples with distribution and recall; v2.4: offline proof, sample distribution traceability and recall; v2.5: offline management templates, rights and delivery evidence",
    "release": "R4",
    "owner": "CampaignService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Approved in v2.3 (28 Nov 2026). Spend sits in E38, tasks in E37, measurement as manual observations in E20; sample handling follows the tenant industry pack rules."
  },
  {
    "id": "E46",
    "name": "Professional & Opinion-Leader Engagement",
    "goal": "Advisory boards, speaker programmes, congress participation, professional (e.g. HCP) interaction records and transfer-of-value disclosure reporting for regulated industry packs; v2.4: professional engagement deliverable, compensation and disclosure evidence; v2.5: industry-specific professional engagement control and qualified acceptance",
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
    "goal": "Tenant and agency onboarding; v2.5: guided company, industry, kit, workforce and process onboarding"
  },
  {
    "id": "WF02",
    "name": "Brand intelligence onboarding",
    "release": "R1",
    "owner": "BrandMasterRevision",
    "state": "PARTIAL",
    "blocker": "Approved tenant brand rules; comprehensive business discovery and brand-specific onboarding remain.",
    "goal": "Brand intelligence onboarding; v2.5: approved company docs and brand example context"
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
    "goal": "Marketing strategy; v2.4: approved objectives/programs and capacity-bound scenarios; v2.5: scenario and decision register, kit-based plan and acceptance"
  },
  {
    "id": "WF05",
    "name": "Campaign plan and calendar",
    "release": "R2",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "goal": "Approved campaign editorial coordination, timing constraints and version-bound publication schedule; v2.4: tactics, shared calendar and channel collision/frequency checks; launch dependencies",
    "blocker": "Canonical approved schedule calendar and conflict-aware advisory suggestions exist; changing exact schedule requires new approval"
  },
  {
    "id": "WF06",
    "name": "Content production",
    "release": "R2",
    "owner": "Creative & DAM",
    "state": "PARTIAL",
    "goal": "Creative production with editable source, verified raster and rendition lineage; v2.4: versioned proofing, links/QR, print and localization checks; v2.5: rights-verified creative bank, examples and rubric",
    "blocker": "Persistent editable source, derived PNG lineage, byte verification and independent rights review exist; production release and multimedia remain"
  },
  {
    "id": "WF07",
    "name": "Content approval",
    "release": "R1",
    "owner": "ApprovalService",
    "state": "PARTIAL",
    "blocker": "Exact version/rights-bound approvals; external release gates remain.",
    "goal": "Content approval; v2.4: exact review of source revisions and all derivative/channel/locale scope; v2.5: step acceptance evidence separate from exact release approval"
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
    "goal": "Reviewed evidence, funnel and currency-separated monetary reconciliation, optimization; v2.4: measurement dictionary, data freshness, outcome closeout and reviewed lessons; v2.5: custom metric/report, experiment and agent feedback evidence",
    "blocker": "Source-record funnel/currency evidence and exports; verified revenue, causality and independent acceptance remain."
  },
  {
    "id": "WF12",
    "name": "Subscription and offboarding",
    "release": "R1",
    "owner": "Tenancy & Commercial",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Adjacent revocable delegation; subscription and complete offboarding workflow not established.",
    "goal": "Subscription and offboarding; v2.5: tenant subscription/seat/entitlement management and governed export/offboarding"
  },
  {
    "id": "WF13",
    "name": "AI provider lifecycle",
    "release": "R3",
    "owner": "GovernedModelService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Adjacent provider contract trials and routing; full provider onboarding/entitlement lifecycle not established.",
    "goal": "AI provider lifecycle; v2.4: provider health and bounded fallback/renewal with no silent reroute; v2.5: tenant model configuration, provider grant, health/rotation/revoke and qualification"
  },
  {
    "id": "WF14",
    "name": "MCP server lifecycle",
    "release": "R3",
    "owner": "AI Operations",
    "state": "PARTIAL",
    "blocker": "Signed scoped MCP/A2A registration/approval; live server execution lifecycle remains.",
    "goal": "MCP server lifecycle; v2.5: agent tool capability, governed skill catalog and revocation"
  },
  {
    "id": "WF15",
    "name": "Enterprise platform connection",
    "release": "R2",
    "owner": "Integration Hub",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Adjacent trial custody; actual enterprise connection/entitlement not established.",
    "goal": "Enterprise platform connection; v2.4: connector capability, health, quota and change/revocation handling; v2.5: connector setup, mapping, health, secure revoke and support"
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
    "goal": "Brief to layered editable design, verified render and independent rights review; v2.4: service brief intake, review rounds and exact derivative evidence; v2.5: custom brief forms, resource bank, editable template and review criteria",
    "blocker": "Persisted layered source, deterministic SVG, derived PNG lineage and independent comparison review exist; production rendition and multimedia remain"
  },
  {
    "id": "WF20",
    "name": "Web source acquisition",
    "release": "R4",
    "owner": "Market Research & Acquisition",
    "state": "PARTIAL",
    "goal": "Governed source authorization, acquisition quarantine, provenance and evidence review; v2.5: source permissions for competitor and creative assets",
    "blocker": "Manual permitted source rights import into quarantine and fixed Europe PMC exist; general permissioned network acquisition remains"
  },
  {
    "id": "WF21",
    "name": "Market report",
    "release": "R4",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "goal": "Reviewed market diagnostics, source references, freshness and approved report; v2.5: standard research templates, comparison evidence and response proposal",
    "blocker": "Reviewed market intelligence, persistent watches and opt-in due evaluation exist; independent corroboration and report delivery remain"
  },
  {
    "id": "WF22",
    "name": "Settings and privilege change",
    "release": "R1",
    "owner": "Identity & Governance",
    "state": "PARTIAL",
    "blocker": "Tenant role create/assign/disable controls; full settings and privilege change acceptance remain.",
    "goal": "Settings and privilege change; v2.5: WF69 access governance and WF77 configuration lifecycle; same privilege owner"
  },
  {
    "id": "WF23",
    "name": "Brand revision",
    "release": "R1",
    "owner": "BrandMasterRevision",
    "state": "PARTIAL",
    "blocker": "Versioned tenant master and independent approval; brand-specific policy remains.",
    "goal": "Brand revision; v2.5: versioned brand voice example calibration and source conflict review"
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
    "goal": "Agent factory and registration; v2.5: tenant specialist profile setup and qualification (WF73/WF88); same manifest/registration owner"
  },
  {
    "id": "WF28",
    "name": "Multi-agent team assembly",
    "release": "R3",
    "owner": "BrainRunLedgerService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Fixed canonical brain sequencing; user-defined team assembly not established.",
    "goal": "Multi-agent team assembly; v2.5: scoped group chat and bounded collaboration/handoff"
  },
  {
    "id": "WF29",
    "name": "Workflow design and release",
    "release": "R3",
    "owner": "MarketingWorkflowService",
    "state": "PARTIAL",
    "blocker": "Bounded signed offline workflow design and release; unrestricted execution remains blocked.",
    "goal": "Workflow design and release; v2.5: WF75 user process adoption, no-code designer and acceptance contract; existing design owner"
  },
  {
    "id": "WF30",
    "name": "Blueprint compilation and deployment",
    "release": "R3",
    "owner": "MarketingWorkflowService",
    "state": "PARTIAL",
    "blocker": "Durable virtual compilation and bounded signed offline execution; live deployment not authorized.",
    "goal": "Blueprint compilation and deployment; v2.5: existing compile/release owner, approved migration and rollback"
  },
  {
    "id": "WF31",
    "name": "Skill and learning release",
    "release": "R3",
    "owner": "SkillReleaseService",
    "state": "PARTIAL",
    "blocker": "Evaluated skill evidence and release controls; complete runtime rollout/rollback remains.",
    "goal": "Skill and learning release; v2.4: human-accepted quality corrections and outcome evidence, evaluated release; v2.5: WF83/WF88/WF91/WF92 propose teaching/qualification/development/catalog; same independent skill release"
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
    "goal": "Paid advertising; v2.4: WF59 read-only analysis before R5; no spend or targeting changes before existing gates; v2.5: WF81 advertising management/account readiness and WF59 read-only; actual effects stay R5"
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
    "goal": "Persistent exact-topic watch, due evaluation, scheduling, evidence-change notification and lawful acquisition; v2.4: governed watch health, freshness and escalation; v2.5: competitor watch lifecycle and source-backed changes (WF82)",
    "blocker": "Persistent watches, pause/resume and opt-in due evaluation through existing worker exist; lawful automatic acquisition and external notifications remain"
  },
  {
    "id": "WF37",
    "name": "Search, SEO and AI discovery review",
    "release": "R4",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "goal": "Reviewed search diagnostics and structured-data drafts, verified site ownership and search connector; v2.4: website maintenance WF58 and verified indexing/quality observations",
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
    "goal": "Partner/sales enablement with authoritative product, territory and approved material; v2.3: distributor co-marketing funds and tender support; v2.4: joint plan, fund eligibility/reconciliation WF61 and launch enablement WF55",
    "blocker": "Persistent product/delegation/collateral-bound partner kit and independent approval/rehearsal; commercial entitlement, territory rights and distribution remain."
  },
  {
    "id": "WF41",
    "name": "Customer onboarding and value realization",
    "release": "R1",
    "owner": "Tenancy & Commercial",
    "state": "PARTIAL",
    "blocker": "Persistent internal onboarding/value target review bound to reviewed profile and campaign evidence, with independent approval; customer activation, billing, real value and pilot acceptance remain.",
    "goal": "Customer onboarding and value realization; v2.4: OS tenant onboarding distinct from tenant customer education WF68"
  },
  {
    "id": "WF42",
    "name": "Daily and weekly operating cadence",
    "release": "R2",
    "owner": "MarketingWorkflowService",
    "state": "NOT_IMPLEMENTED",
    "blocker": "Approved in v2.2 (28 Nov 2026). Daily brief, weekly plan proposal and anomaly alerts are advisory; humans approve resulting work.",
    "goal": "Daily and weekly operating cadence; v2.4: actionable daily/weekly/monthly rhythms, queue, exception handover and calendar; E37 owns work; v2.5: configurable SLA, user-controlled escalation and work calendar"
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
    "goal": "Guided first-run setup (industry pack, markets, products, audiences, competitors, goals, budget, channels, brand, regulatory regime, team) producing one versioned marketing context every agent reads before planning; v2.4: scoped brand/product/market context, revision pin, overlays only tighten and impact review; v2.5: organization/industry/brand/agent context, versioned documentation and knowledge gaps",
    "blocker": "Approved in v2.3 (28 Nov 2026). Advisory and human-approved; no external effect until its release gate."
  },
  {
    "id": "WF45",
    "name": "Regulated material review and lifecycle",
    "release": "R2",
    "owner": "ApprovalService",
    "state": "NOT_IMPLEMENTED",
    "goal": "Claim referencing, rulebook checks, reviewer routing, approval code, expiry, periodic re-review and withdrawal/recall of regulated materials under E40; v2.4: region/locale and source change, withdrawal and restricted safety routing; v2.5: industry floors and exact acceptance by qualified humans",
    "blocker": "Approved in v2.3 (28 Nov 2026). Advisory and human-approved; no external effect until its release gate."
  },
  {
    "id": "WF46",
    "name": "Collateral and presentation production",
    "release": "R2",
    "owner": "CreativeProduction",
    "state": "NOT_IMPLEMENTED",
    "goal": "Audience-aware brief to flyer, brochure or deck, brand-kit bound, reviewed and exported to print-ready PDF / editable PPTX under E41; v2.4: print proof, vendor proof and accessible localized derivatives; v2.5: licensed creative templates and reviewed delivery",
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
    "goal": "Positioning, personality, palette/typography and logo direction, guidelines document, structured voice profile and voice scoring calibrated from human edits under E02; v2.4: versioned glossary and approved local voice context; v2.5: positive/negative brand voice teaching, evaluated change",
    "blocker": "Approved in v2.3 (28 Nov 2026). Advisory and human-approved; no external effect until its release gate."
  },
  {
    "id": "WF51",
    "name": "Goals, KPI targets and plan-vs-actual review",
    "release": "R2",
    "owner": "CampaignService",
    "state": "NOT_IMPLEMENTED",
    "goal": "Strategy to measurable goals and KPI targets with monthly plan-vs-actual review and corrective proposals under E38/E20; v2.4: program/campaign/tactic KPI tree, spend forecasting and corrective work; v2.5: configurable KPI formulas and targets, decision register and budget scenarios",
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
    "goal": "E37/E24/E25: internal service catalog, request triage, capacity/dependencies, accepted task graph, independent review, delivery acceptance and SLA/coverage; v2.5: custom service intake/forms, chat conversion, scoped SLA and step acceptance",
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
    "goal": "E20/E21/E22/E38/WF34: read-only account evidence, pacing, fatigue and lead quality, corrective proposals and experiment outcomes; v2.5: WF81 ad sector uses read-only performance and experiments; no spend authority",
    "blocker": "Product-owner-requested v2.4 target. Verified ad source, spend/metric definitions, sample confidence and finance review remain; actual spend or ad writes stay WF34/R5."
  },
  {
    "id": "WF60",
    "name": "Content repurposing and evergreen lifecycle",
    "release": "R2",
    "owner": "Creative & DAM",
    "state": "NOT_IMPLEMENTED",
    "goal": "E07/E10/E12/E13/E14/E40/WF06/WF45/WF46: content pillar and recurring series, approved-source derivatives, rights/freshness review, use and retirement; v2.5: reference/teaching/production rights, template bank and expiry",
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
    "goal": "E26/E23/E37/E19: defect containment, root cause, corrective/preventive tasks, effectiveness verification and reopen/close; v2.5: support, supervisor incident and agent improvement actions",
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
    "goal": "E20/E21/E16/E26/WF11: versioned taxonomy, UTM/QR, source mappings, deduplication, freshness, metric lineage and audited corrections; v2.5: custom KPI and report definitions, data quality and lineage",
    "blocker": "Product-owner-requested v2.4 target. Source authorization, metric/currency/window semantics, missing vs zero, data quality and independent reconciliation acceptance remain."
  },
  {
    "id": "WF67",
    "name": "Localization and regional release",
    "release": "R2",
    "owner": "Creative & DAM",
    "state": "NOT_IMPLEMENTED",
    "goal": "E12/E13/E14/E40/WF06/WF45: translation request, glossary/memory, locale/market/rights checks, qualified local review and exact asset release; v2.5: locale/industry form/template and agent acceptance",
    "blocker": "Product-owner-requested v2.4 target. Local claim/product rights, RTL/accessibility and version-bound approval; no inherited source approval; independent acceptance remains."
  },
  {
    "id": "WF68",
    "name": "Customer education and lifecycle marketing",
    "release": "R4",
    "owner": "Email & Messaging",
    "state": "NOT_IMPLEMENTED",
    "goal": "E29/E30/E09/E35/WF26/WF17/WF35: permissioned post-sale education, adoption, customer journey, expansion/retention feedback and handoff",
    "blocker": "Product-owner-requested v2.4 target. Customer lifecycle authority, purpose/frequency/suppression, support/CRM routing and independent acceptance remain; no send until existing channel gates."
  },
  {
    "id": "WF69",
    "name": "Organization structure and access governance",
    "owner": "Identity & Governance",
    "release": "R1",
    "state": "NOT_IMPLEMENTED",
    "goal": "Scoped membership, organization/team/brand/market/record/field authorization, access explanation and recertification; WF22 retains privilege owner",
    "blocker": "Product-owner-requested v2.5 target. Policy resolution and revocation, no lockout or scope expansion; two-tenant, two-brand and agency acceptance. Independent acceptance remains."
  },
  {
    "id": "WF70",
    "name": "SLA definition, monitoring and escalation",
    "owner": "MarketingWorkflowService",
    "release": "R1",
    "state": "NOT_IMPLEMENTED",
    "goal": "Versioned SLA and calendar definitions, business-time timers, pause/resume, warning/escalation and immutable breach evidence over E37/E24",
    "blocker": "Product-owner-requested v2.5 target. Working-time/DST and restart/deduplication tests, no reset on reassignment or arbitrary waiver of safety floor. Independent acceptance remains."
  },
  {
    "id": "WF71",
    "name": "Functional management kit installation and customization",
    "owner": "Identity & Governance",
    "release": "R2",
    "state": "NOT_IMPLEMENTED",
    "goal": "16 functional kit targets: declarative roles, workflows, forms, SOPs, agents, rubric, SLA, KPIs and dashboard references; preview dependencies, upgrade and local customization",
    "blocker": "Product-owner-requested v2.5 target. Signed compatible manifests, idempotent scoped install and rollback, no automatic permission or external effect. Independent acceptance remains."
  },
  {
    "id": "WF72",
    "name": "Document management and controlled knowledge ingestion",
    "owner": "MarketingLearningService",
    "release": "R2",
    "state": "NOT_IMPLEMENTED",
    "goal": "E05/E14 single/bulk upload/download, quarantine, provenance, document version, folder ACL, reviewed extraction/retrieval, retention and legal hold",
    "blocker": "Product-owner-requested v2.5 target. Malware/type/size checks, approved exact revisions, scope at download and model disclosure, deletion/revocation propagation. Independent acceptance remains."
  },
  {
    "id": "WF73",
    "name": "Company-specific agent configuration and evaluation",
    "owner": "AgentRuntime",
    "release": "R3",
    "state": "NOT_IMPLEMENTED",
    "goal": "Scoped job/profile wizard, knowledge, examples, prompt/skill/model/tool, supervisor, schedule, autonomy, limits and qualification; WF27/WF31 release owners",
    "blocker": "Product-owner-requested v2.5 target. Reviewed configuration, valid manifest and independent qualification, no shadow agent or self-expansion. Independent acceptance remains."
  },
  {
    "id": "WF74",
    "name": "Custom forms, fields and business rules",
    "owner": "MarketingWorkflowService",
    "release": "R2",
    "state": "NOT_IMPLEMENTED",
    "goal": "Versioned typed field/form definitions and bounded rules, conditional validation, scoped routing, migration and server enforcement via domain owners",
    "blocker": "Product-owner-requested v2.5 target. No arbitrary code/SQL, privilege or approval bypass; schema, field ACL, conflict and compatibility tests. Independent acceptance remains."
  },
  {
    "id": "WF75",
    "name": "User-defined process adoption and lifecycle",
    "owner": "MarketingWorkflowService",
    "release": "R3",
    "state": "NOT_IMPLEMENTED",
    "goal": "User visual/accessibility/NL workflow drafts, process adoption, impact preview, version pin, migration and retirement through WF29/WF30",
    "blocker": "Product-owner-requested v2.5 target. No duplicate compiler/runtime; bounded graph, failure routes, approved versions and safe migration acceptance. Independent acceptance remains."
  },
  {
    "id": "WF76",
    "name": "Industry pack installation and management",
    "owner": "Business & Brand Knowledge",
    "release": "R2",
    "state": "NOT_IMPLEMENTED",
    "goal": "Existing 22 industry IDs enriched with operating kits, terminology, forms, reviewer qualifications, source requirements, KPI/calendar and local policy overlays; WF44 context",
    "blocker": "Product-owner-requested v2.5 target. Qualified review per pack, restrictive conflict resolution, compatibility/version/rollback; no compliance certification. Independent acceptance remains."
  },
  {
    "id": "WF77",
    "name": "Application configuration release and rollback",
    "owner": "Identity & Governance",
    "release": "R1",
    "state": "NOT_IMPLEMENTED",
    "goal": "Versioned owner change set, diff/impact, isolated sandbox, independent sensitive-change approval, staged promotion and audited rollback",
    "blocker": "Product-owner-requested v2.5 target. No duplicate domain settings owner, no secrets or reactivation of revoked authority; reconcile partial application. Independent acceptance remains."
  },
  {
    "id": "WF78",
    "name": "Master data import, validation and reconciliation",
    "owner": "Business & Brand Knowledge",
    "release": "R2",
    "state": "NOT_IMPLEMENTED",
    "goal": "Authorized master data reference mappings, bulk file/connector import dry run, idempotent batches and reconciliation/export",
    "blocker": "Product-owner-requested v2.5 target. External ERP/CRM/PIM authority, no unapproved write, duplicate/foreign-ID and scoped export tests. Independent acceptance remains."
  },
  {
    "id": "WF79",
    "name": "Custom KPI, dashboard and report management",
    "owner": "MarketingPerformanceService",
    "release": "R2",
    "state": "NOT_IMPLEMENTED",
    "goal": "Typed metric definitions, scoped report builder, personal/team layouts, search/filter and scheduled delivery through existing owners",
    "blocker": "Product-owner-requested v2.5 target. No arbitrary SQL or data leak; missing vs zero, formula lineage and current recipient access. Independent acceptance remains."
  },
  {
    "id": "WF80",
    "name": "Application support and administrative service management",
    "owner": "MarketingIncidentResponseService",
    "release": "R1",
    "state": "NOT_IMPLEMENTED",
    "goal": "Onboarding/help, scoped support requests, integration/entitlement/health exceptions, redacted diagnostics and verified closure",
    "blocker": "Product-owner-requested v2.5 target. WF12/WF13–15/WF63 own mutations; no shadow queue, actual restore/health evidence and no cross-tenant support access. Independent acceptance remains."
  },
  {
    "id": "WF81",
    "name": "Advertising department management and account readiness",
    "owner": "Strategy & Campaign",
    "release": "R3",
    "state": "NOT_IMPLEMENTED",
    "goal": "Dedicated sector and AG-ADVERTISING alias; verified account scopes, media planning, pacing, approved changes, spend reconciliation, WF59 read-only observation",
    "blocker": "Product-owner-requested v2.5 target. WF34/R5 owns actual paid media effects; no budget/spend authority at R3, account/currency/receipt and independent finance gates. Independent acceptance remains."
  },
  {
    "id": "WF82",
    "name": "Competitor intelligence and competitive response",
    "owner": "MarketingLearningService",
    "release": "R3",
    "state": "NOT_IMPLEMENTED",
    "goal": "E44 competitor profiles, source watch/history, product/price/brand/ad/SEO/event comparison, opportunity proposals and owned response tasks",
    "blocker": "Product-owner-requested v2.5 target. E03/E33/WF21/WF36 reuse; lawful sources, observed vs inferred, no fabricated competitor spend or results. Independent acceptance remains."
  },
  {
    "id": "WF83",
    "name": "Agent teaching through approved examples",
    "owner": "MarketingLearningService",
    "release": "R3",
    "state": "NOT_IMPLEMENTED",
    "goal": "Rights-reviewed positive/negative examples, annotations, before/after, task-scope teaching candidates and held-out evaluation",
    "blocker": "Product-owner-requested v2.5 target. WF31 release owner; no silent fine-tuning, license violations, cross-tenant influence or holdout leakage. Independent acceptance remains."
  },
  {
    "id": "WF84",
    "name": "Agent conversations and collaborative task creation",
    "owner": "AgentRuntime",
    "release": "R3",
    "state": "NOT_IMPLEMENTED",
    "goal": "Scoped agent/team chat, attachments, ASK/DISCUSS/PREPARE/EXECUTE modes, versioned evidence and confirmed canonical task/run conversion",
    "blocker": "Product-owner-requested v2.5 target. No chat authority bypass, private reasoning disclosure, forbidden room or duplicate task; bounded delegation and consent. Independent acceptance remains."
  },
  {
    "id": "WF85",
    "name": "Step-level acceptance and output evaluation",
    "owner": "ApprovalService",
    "release": "R2",
    "state": "NOT_IMPLEMENTED",
    "goal": "Pinned acceptance contract per task/node, deterministic hard gates, weighted rubric, exact evidence, independent review, revision and dependency eligibility",
    "blocker": "Product-owner-requested v2.5 target. Quality acceptance distinct from release; no self-approval or scored override of security/rights/claims; bounded rework. Independent acceptance remains."
  },
  {
    "id": "WF86",
    "name": "Creative resource discovery and licensed asset acquisition",
    "owner": "Creative & DAM",
    "release": "R3",
    "state": "NOT_IMPLEMENTED",
    "goal": "Search approved internal/provider catalogs, rights preview and authorized acquisition/project registration, provenance, expiry and DAM registration",
    "blocker": "Product-owner-requested v2.5 target. Separate inspiration/teaching/production/redistribution rights, actual provider capability and finance approval; no automatic purchase. Independent acceptance remains."
  },
  {
    "id": "WF87",
    "name": "Template management and creative reuse",
    "owner": "Creative & DAM",
    "release": "R2",
    "state": "NOT_IMPLEMENTED",
    "goal": "Approved editable template catalog, placeholders, versioned derivative/review, collaboration, render/export lineage, delivery and retirement",
    "blocker": "Product-owner-requested v2.5 target. E11/E14/E41/WF60 reuse; no inherited approval, unlicensed font or export-as-publish claim. Independent acceptance remains."
  },
  {
    "id": "WF88",
    "name": "Agent benchmarking and qualification",
    "owner": "SkillReleaseService",
    "release": "R3",
    "state": "NOT_IMPLEMENTED",
    "goal": "Sandbox baseline/candidate comparison with pinned evaluation corpus, cost/latency, hard gates and independent qualification evidence",
    "blocker": "Product-owner-requested v2.5 target. WF31 owns release; no unreviewed model calls, self-grading authority, contaminated holdout or security waiver. Independent acceptance remains."
  },
  {
    "id": "WF89",
    "name": "Human supervision and controlled agent intervention",
    "owner": "MarketingWorkflowService",
    "release": "R3",
    "state": "NOT_IMPLEMENTED",
    "goal": "Authorized run control: inspect, supply evidence, revise, pause/resume, reassign, stop and reconcile with fenced commands",
    "blocker": "Product-owner-requested v2.5 target. No blind retry after unknown external effect; current grants, limits, audit and restart acceptance. Independent acceptance remains."
  },
  {
    "id": "WF90",
    "name": "Knowledge gap and conflict resolution",
    "owner": "MarketingLearningService",
    "release": "R2",
    "state": "NOT_IMPLEMENTED",
    "goal": "Source-backed missing/conflicting/stale knowledge issue, owner clarification, versioned resolution and dependency invalidation",
    "blocker": "Product-owner-requested v2.5 target. E05/WF44 reuse; no fabricated resolution, expired evidence or unreviewed overwrite. Independent acceptance remains."
  },
  {
    "id": "WF91",
    "name": "Agent performance and development",
    "owner": "SkillReleaseService",
    "release": "R3",
    "state": "NOT_IMPLEMENTED",
    "goal": "Comparable task quality, SLA, rework, evidence, cost and human feedback → development plan and evaluated improvement candidate",
    "blocker": "Product-owner-requested v2.5 target. WF31 release remains authoritative; no automatic capability promotion or unsupported business attribution. Independent acceptance remains."
  },
  {
    "id": "WF92",
    "name": "Prompt and skill catalog lifecycle",
    "owner": "SkillReleaseService",
    "release": "R3",
    "state": "NOT_IMPLEMENTED",
    "goal": "Versioned prompt templates and skill manifest catalog, typed variables, dependencies, license/security/evaluation, governed install and retire",
    "blocker": "Product-owner-requested v2.5 target. WF31 owns approval/release, R5 marketplace; no arbitrary code or permission expansion. Independent acceptance remains."
  }
] as const satisfies readonly TargetDomain[];
export const TARGET_STUDIOS = [
  {
    "id": "S01",
    "name": "Executive Command Center",
    "release": "R1",
    "owner": "MarketingCommandCenterService",
    "state": "PARTIAL",
    "goal": "Executive Command Center; v2.5: operational decision register, Director chat and workforce/exception view"
  },
  {
    "id": "S02",
    "name": "Market Intelligence Lab",
    "release": "R4",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "goal": "Market Intelligence Lab; v2.5: competitor center, research templates, evidence history and opportunity response"
  },
  {
    "id": "S03",
    "name": "Campaign & Journey Studio",
    "release": "R2",
    "owner": "CampaignService",
    "state": "PARTIAL",
    "goal": "Campaign & Journey Studio; v2.5: advertising department and media plan/account readiness view"
  },
  {
    "id": "S04",
    "name": "Creative & Brief Studio",
    "release": "R2",
    "owner": "Creative & DAM",
    "state": "PARTIAL",
    "blocker": "Internal simulated operator surface exists; full external integration and independent acceptance remain",
    "goal": "Creative & Brief Studio; v2.5: creative inspiration/teaching/production/template bank, collaboration and editable delivery"
  },
  {
    "id": "S05",
    "name": "Social & Community Studio",
    "release": "R2",
    "owner": "Social & Community",
    "state": "PARTIAL",
    "blocker": "Internal simulated operator surface exists; full external integration and independent acceptance remain",
    "goal": "Social & Community Studio; v2.5: configured case SLA and role-scoped response"
  },
  {
    "id": "S06",
    "name": "Email & Messaging Studio",
    "release": "R2",
    "owner": "Email & Messaging",
    "state": "PARTIAL",
    "blocker": "Internal simulated operator surface exists; full external integration and independent acceptance remain",
    "goal": "Email & Messaging Studio; v2.5: kit-based configurable lifecycle and deliverable criteria"
  },
  {
    "id": "S07",
    "name": "Conversion & Revenue Studio",
    "release": "R4",
    "owner": "Conversion & Growth",
    "state": "PARTIAL",
    "blocker": "Internal simulated operator surface exists; full external integration and independent acceptance remain",
    "goal": "Conversion & Revenue Studio; v2.5: advertising performance and source-backed ROI/lead outcomes"
  },
  {
    "id": "S08",
    "name": "Agent Studio",
    "release": "R3",
    "owner": "AgentRuntime",
    "state": "NOT_IMPLEMENTED",
    "goal": "Agent Studio; v2.5: company workforce setup, direct/group chat, teaching references, playground, benchmarking and supervision"
  },
  {
    "id": "S09",
    "name": "Workflow Studio",
    "release": "R3",
    "owner": "MarketingWorkflowService",
    "state": "NOT_IMPLEMENTED",
    "goal": "Workflow Studio; v2.5: user no-code process, forms/rules, SLA, node acceptance and fenced run controls"
  },
  {
    "id": "S10",
    "name": "Blueprint Studio",
    "release": "R3",
    "owner": "MarketingWorkflowService",
    "state": "NOT_IMPLEMENTED",
    "goal": "Blueprint Studio; v2.5: kit/process configuration compilation and impact/rollback, no shadow runtime"
  },
  {
    "id": "S11",
    "name": "Knowledge & Learning Studio",
    "release": "R3",
    "owner": "MarketingLearningService",
    "state": "PARTIAL",
    "goal": "Knowledge & Learning Studio; v2.5: document center, examples, knowledge gaps/conflicts, prompt/skill catalog and approved learning"
  },
  {
    "id": "S12",
    "name": "Administration & Settings",
    "release": "R1",
    "owner": "Identity & Governance",
    "state": "NOT_IMPLEMENTED",
    "goal": "Administration & Settings; v2.5: organization/IAM, SLA, kit/industry management, custom configuration, data/report and commercial administration"
  },
  {
    "id": "S13",
    "name": "Operations & Reliability",
    "release": "R0",
    "owner": "MarketingIncidentResponseService",
    "state": "PARTIAL",
    "goal": "Operations & Reliability; v2.5: support, incidents, health/recovery, run supervision and independent quality evidence"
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
    "id": "AG-ADVERTISING",
    "name": "Advertising & Performance Marketing Manager",
    "canonicalAgentId": "MKT-ANA-001",
    "state": "PERSONA_ALIAS_TARGET"
  }
] as const satisfies readonly TargetAlias[];
export const TARGET_BLUEPRINT_VERSION='2.5' as const;
export const TARGET_COUNTS = {engines:46,workflows:92,studios:13,brains:10,personas:13} as const;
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
