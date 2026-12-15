# AGENTIC MARKETING & COMMUNICATIONS OPERATING SYSTEM
## Enterprise Master Blueprint v3.0 — the single consolidated reference

**Version:** 3.0 (Part XVI approved by the product owner, 9 December 2026; Part XV on 7 December 2026): the 2.5 baseline (approved 29 November 2026) plus Parts XII–XVI, with Part XVII (v3.1 scale, self-serve and customer plane) proposed on 10 December 2026. This is the **only** blueprint document. Earlier versioned files (v2.1 consolidated, v2.1 amendment, and the v2.2, v2.3, v2.4 and v2.5 amendments plus the v2.5 annex) were merged here verbatim and deleted; their history stays in git.

**How to read it:** Parts I–VI are the v2.1 base. Parts VII–XVII add each later version in order (Part XVII is proposed). **Where a later Part differs from an earlier one, the later Part governs.** Counts and states are governed by the typed registry `packages/contracts/src/blueprint-v2.ts`, which tests pin: **52 engines, 102 workflow families (WF01–WF106), 13 studios, 10 brains, 13 persona aliases, 13 canonical executing agents.** Earlier counts quoted inside Parts I–VI (for example "33 logical engines" or "36 workflow families") are historical.

**Future changes:** update this file in place, bump the version line above, and change the registry and its tests in the same PR. Do not create new versioned blueprint files.

| Part | Content | Registry IDs added |
|---|---|---|
| I–V | Product contract; system, agents, engines and connectivity; workflows, data and security; commercial functions; specialist annexes A–H | E01–E33, WF01–WF36 |
| VI, VI-B | Verified technical references (VI) and the v2.1 amendment (VI-B) | E34–E36, WF37–WF41 |
| VII | v2.2: industry-neutral OS, marketing moments calendar, gap register G1–G18, OSS register | E37–E39, WF42–WF43 |
| VIII | v2.3: full marketing operations coverage | E40–E46, WF44–WF53 |
| IX | v2.4: marketing department operations and commercial excellence | WF54–WF68 |
| X | v2.5: application management, AI workforce, marketing intelligence | WF69–WF85, AG-ADS |
| XI | v2.5 implementation and acceptance specification | — |
| XII | v2.6: Round 3 foundations (SaaS entry, usage evidence, design system, operations, pilot entitlements) | E47–E50, WF86–WF91 |
| XIII | v2.7: governed growth loop (approved 6 December 2026) | WF92–WF95 |
| XIV | v2.8: connected production and co-pilot (approved 7 December 2026) | WF96–WF97 |
| XV | v2.9: R8 hardening and brain depth (approved 7 December 2026) | none (extends existing owners) |
| XVI | v3.0: workspace experience rebuild (approved 9 December 2026) | WF98–WF99 |
| XVII | v3.1: scale, self-serve and customer plane (**proposed**, 10 December 2026) | E51–E53, WF100–WF109 (proposed; registered by the tranche that delivers their code) |
| XVIII | v3.2: operating-system vision — role surfaces, brand core, studios and the yearly cycle (**approved by the owner, 15 December 2026**) | E54–E55, WF110–WF121 (approved; registered by lane A, built by the tranches that deliver their code) |


**Document date:** 18 November 2026  
**v2.1 consolidation note:** All original v2.0 chapters, dataflow, invariants, sections and annexes are retained below. The approved v2.1 Part VI adds three engines (E34–E36), five workflows (WF37–WF41), and deepens revenue, customer, partner, content-authenticity and onboarding logic. Where the counts or target capability requirements differ, the Part VI amendment and updated typed registry govern. Nothing here constitutes production certification or live provider entitlement.


**Architecture status:** Approved **target-state engineering specification**; no assertion that target-state capabilities are already implemented, audited, certified, or available from third-party providers.  
**Product model:** Multi-tenant, multi-brand, agency-capable, AI/model-agnostic, MCP-native, A2A-capable commercial SaaS.  
**Design customer / controlled pilot:** Medsol; **commercial customer boundary:** independent product, independent subscription and tenant data, industry-neutral configuration.  
**Scope baseline:** Consolidates all approved requirements through pre-blueprint v1.1 and the ten subsequent platform-hardening recommendations.  
**Canonical rule:** **One business concept has one authoritative owner. No shadow domains, no duplicate approval engines, no separate agent-owned tables for the same fact.**

> **Executive acceptance statement:** Build a governed, intelligent marketing organization that can understand a customer's business and knowledge, research opportunities, interpret briefs, develop editable creative, execute social, compliant email and other permitted campaigns, manage customer relationships and loyalty, reason about products and pricing, measure credible commercial outcomes, and learn through controlled release procedures. Every consequential action is policy-authorized, attributable, recoverable and tenant-isolated.

### Document reading guide

- **Part I:** Product specification and non-negotiable boundaries.
- **Part II:** Runtime, domain ownership, agent/engine wiring, and integration architecture.
- **Part III:** Data model, security, approvals, workflows, knowledge and learning.
- **Part IV:** Studios, user journeys, commercialization, SRE and validation.
- **Part V:** Detailed inherited requirements, agent charters, schemas, tests and reference links.

**Specification authority:** This v2.0 target-state blueprint prevails over the earlier v0.9–v1.1 scope where descriptions differ. Existing repository code remains authoritative for current behavior until it is intentionally migrated and tested.

## 26 November 2026 — Tranche 1 scope reconciliation (v2.1 retained)

The typed `packages/contracts/src/blueprint-v2.ts` registry remains canonical. This amendment adds acceptance depth within the existing 36 engines, 41 workflows and 13 studios, rather than multiplying owners or agent identities. The historical chapters below remain the target specification. If implementation status differs from historical wording, consult the typed registry and linked CI for the recorded baseline `0662f9d96f1703b28618ab8783aa4f8d3c8ce551`.

| Existing scope | New mandatory capabilities | Validated baseline | Remaining provider-independent work |
|---|---|---|---|
| E11/E14/E32, WF06/WF19 | Layered source, rendition lineage, version-bound QA, rights, multimedia/editor handoff | PNG iteration and offline editable SVG export | Persisted editable source, deterministic renderer and lineage; brief/storyboard and multimedia simulation |
| E07/E08, WF05 | Editorial calendar, conflicts, time zones, optimal schedule proposals | Existing campaign and publication intent | Durable coordination and schedule optimizer |
| E17–E19, WF09/WF10 | Normalized synthetic inbox, durable triage, assignment, SLA, specialist review, reply reconciliation | PR #117: case ledger, independent internal closure and reopening | Specialist decisions, escalation timers, normalized inbound event and simulated reply lifecycle |
| E29–E31, WF16–WF18 | Consent, terminal suppression, authenticated-domain evidence, delivery events, ambiguous transport | PR #114/#116: hard bounce, complaint and provider-shaped feedback, no-send | Domain authentication preflight, normalized receipt and complete simulated provider protocol |
| E03/E33/E34, WF20/WF21/WF36/WF37 | Permissioned acquisition, durable watch, evidence diffs, due scheduler, alerts, source rights and SEO/AEO | PR #115/#118: structured-data draft, manual due watches | Automated reviewed-evidence evaluation, authorized source adapters, notification/export; no unrestricted crawler |
| E09, WF32/WF33 | BANT/ICP, immutable form revision, purpose-bound contact, dedupe, mock CRM receipts | PR #115/#119: scoring, form approval, durable mock submission | Controlled hosted test form, separate CRM connector protocol/reconciliation and lead qualification provenance |
| E20/E21/E22, WF11 | Matched funnel, currency-separated monetary records, ROI caveats and attribution lineage | PR #112/#120: source matches and reported money | Source-backed commercial exports, CRM/finance reconciliation and controlled experiment provenance |

### Open-source adoption policy
Adopt or adapt individually reviewed permissively licensed components with pinned source, notices, deterministic tests, and existing owner boundaries. MIT MeshPilot SEO and Maestro rubric, MIT Dittofeed event mapping are merged. Chatwoot community lifecycle was inspected, but its code was not copied. Full upstream security audits and third-party dependency rights remain mandatory before wider adoption; copyleft or unresolved terms require separate legal review. No blanket import of competing runtimes or databases. Refer to [OSS selective adoption audit](OSS_SELECTIVE_ADOPTION_AUDIT.md).

### Acceptance boundary
Tranche 1 requires durable, usable, provider-independent workflows and tests (including negative authorization, failure/recovery, exports and cross-engine simulated journey). Real platform entitlement, real legal consent, verified source/finance outcomes, external UAT, persistent staging, independent 500-case QA and production penetration testing remain separate release gates; they are neither removed from scope nor certified by CI. No real credentials, paid infrastructure, or autonomous external effects are authorized. No capability is advanced to VERIFIED_IMPLEMENTED on the basis of this amendment. Tranche 1 is open.

---
# PART I — PRODUCT CONTRACT

## 1. Product mandate, objectives and exclusions

### 1.1 Primary customer jobs
1. Discover what to market: industry research, market analysis, competitors, trends, customer segments, product/offer gaps and evidence-backed opportunities.
2. Decide what to do: strategy, campaign objectives, forecasts with uncertainty, media mix, promotion and pricing recommendations.
3. Make the materials: intake text/audio/PDF/docx/slide briefs; produce editable image/video, copy, landing pages, email, social and derivative assets.
4. Execute safely: social publishing, permissioned email, journey automation, community engagement, lead routing, approved external tools and integrations.
5. Improve outcomes: reporting, attribution, experimentation, product and brand intelligence, customer loyalty, skill upgrades and managerial decision support.
6. Govern the business: tenant/admin settings, agency delegation, role/attribute controls, approvals, budgets, connected providers, audit, consent and lifecycle management.
7. Extend the product: build agents, assemble teams, create workflows, author/deploy blueprints, install approved integrations, train skills through evaluated releases.

### 1.2 Explicit exclusions / constraints
- Not a bulk unsolicited-email service or personal-data harvesting product. Scraped addresses do not imply permission to mail.
- Not a substitute for the customer's ERP/PIM/CRM records. External commerce, price, stock, customer and invoice records retain their original source of truth unless a native authoritative subsystem is explicitly enabled.
- Not unrestricted web crawling; obey access control, privacy, platform contracts, source terms and rights.
- Not self-authorizing AI: models never approve their own restricted actions, edit tenant privileges, issue financial rewards or alter regulatory claims on their own.
- Not a claim of universal platform capability: every external action is gated by the connector's tested capability manifest, tenant account eligibility and access approvals.
- Not a promise that every AI/model/tool can be swapped transparently: compatibility, residency, tooling and quality must be checked before routing or fallback.

### 1.3 Product personas
Platform operator; organization owner; agency owner; agency staff; customer/brand administrator; marketing director; campaign manager; creative designer; brand guardian; product manager; pricing manager; finance approver; compliance/scientific reviewer; community agent; customer loyalty manager; sales user; analyst; auditor; external client reviewer; restricted end user.

### 1.4 Acceptance outcomes
- Customer signs up, configures roles, validates brand facts, connects eligible accounts, uploads a brief, creates and approves a campaign, publishes across supported channels, sends to consent-eligible audiences and views reconciled outcomes **without engineering intervention**.
- Agency manages multiple client tenants through scoped, revocable grants without cross-client disclosure.
- Authorized business user constructs a blueprint from prompt or visual nodes, tests it, obtains approvals, deploys it, observes executions and rolls back it with no bypass of domain invariants.
- Platform operator can trace and stop a harmful AI/tool/workflow execution, reconcile ambiguous external state and provide a forensic audit bundle.

## 2. Product-facing studios and navigation

| Workspace | Critical capabilities | Typical user |
|---|---|---|
| Executive Command Center | Objectives, campaigns, decision evidence, KPI tree, forecasts, risks, cost, strategic proposals and AI Director chat | Owner, CMO |
| Market Intelligence Lab | Web research, governed scraping, competitor/product tracking, demand/geo analysis, source ledger, opportunity scoring, watchlists | Strategist, analyst |
| Campaign & Journey Studio | Campaigns, calendars, orchestration, paid/organic channel plans, budgets, attribution, audience sequencing | Campaign manager |
| Creative & Brief Studio | Intake/parse briefs, editorial copy, design-app handoff, editable photos/videos, storyboards, DAM, versioning, review | Creative team |
| Social & Community Studio | Cross-network publishing, capability-aware previews, comments, inbox/cases, social listening, crisis | Social manager |
| Email & Messaging Studio | Contacts, consent, suppression, lists, segments, bulk sends, deliverability, newsletters, journeys, WhatsApp/SMS where approved | Lifecycle marketer |
| Conversion & Revenue Studio | Forms, landing pages, webinars, leads, ABM, CRM handoff, attribution, product offers, retention | Growth / sales |
| Agent Studio | Agent factory, personas, mission, knowledge, skills, model choices, tools, privileges, teams, evaluations, versions | AI admin |
| Workflow Studio | Visual agent/event/human task builder, branching, retries, simulation, operator inspections | Operations admin |
| Blueprint Studio | Natural-language/visual architecture authoring, contracts, build validation, staged deployment, dependency graph | Architect, admin |
| Knowledge & Learning Studio | Source access, evidence, graph, memory, corpus, evaluation, skills, experiment management | Knowledge manager |
| Administration & Settings | Org/agency/brand, custom roles, policies, integrations, consent, billing, security, retention, feature flags, audit | Scoped admins |
| Operations & Reliability | Traces, queue health, runs, approval backlog, publish reconciliation, kill switches, incidents, cost | Platform SRE |

**Access rule:** Navigation is permission-aware, but hiding a tab never constitutes authorization. APIs and worker commands independently enforce resource- and action-level policies.

## 3. Design invariants

**I01 Ownership:** Each aggregate has one write authority; read models are explicitly derived and rebuildable.  
**I02 Isolation:** Every user session, tool call, model prompt, memory access, queue message, asset and analytics query has immutable tenant and resource scope.  
**I03 Governed effects:** All external writes (publication, email, loyalty rewards, pricing pushes, ads, replies) require deterministic policy evaluation immediately before side effect.  
**I04 Immutable approvals:** Approval binds to exact content, rendition, audience definition, destination, scope, budget and relevant policy/version. Material modification revokes validity.  
**I05 Durable execution:** Workflows, leases, retries, outbox/inbox, reconciliation and human intervention must survive restarts.  
**I06 Evidence:** External facts and recommendations store sources, provenance, freshness and uncertainty, not model confidence masquerading as proof.  
**I07 Constrained learning:** Agents may propose changes; skill/model/prompt/tool/policy releases are evaluated, approved, versioned and reversible.  
**I08 Interoperability:** LLM providers, MCP, A2A and app connectors are capability- and policy-gated adapters, never direct pathways around authorization.  
**I09 Safe degradation:** Unsupported or revoked integration results in explicit blocked/manual modes, not synthetic success.  
**I10 Economic control:** Entitlements, credits, cost estimates and provider-billed reconciliation remain separable and independently audited.  
**I11 Reuse:** Before implementation, issue a code-level Reuse Map referencing existing owners. Extend canonical services first.  
**I12 Operability:** Owner, metrics, on-call actions, runbook, tests and rollback for each consequential path.

## 4. Existing system evidence and mandatory Reuse Map

**Inspected reference:** GitHub repository `Ashour158/medsol-ai-marketing-os`, default branch `main`, sampled at commit `b1900a7d0aba7e6d12b5a61752dfc7bf98548da5` (2026-11-18T16:17:01Z). Inputs reviewed: repository tree, README, `docs/architecture/08-module-boundaries.md`, `10-agent-roster.md`, `11-state-machines.md`, `14-approval-engine.md`, `docs/PHASE_1_2_CLOSEOUT_AND_PHASE_3_PRIORITIES.md`, and portions of `prisma/schema.prisma`. **This is a targeted documentation/schema inspection, not a full code audit or execution of tests.** The source describes an internal v0.2 governance slice and acknowledges production gaps.

| Target concept | Existing candidate / owner | Prescribed implementation action |
|---|---|---|
| AI CMO / Director; agent roster | `packages/agent-runtime/src/roster.ts`, `apps/api/src/marketing-brain.service.ts` | Extend signed manifests; map 10 cognitive roles to existing 13 roles, avoid competing director agent |
| Domain reasoning / work packages | `packages/agent-runtime/src/domain-work-packages.ts`, `apps/api/src/agent.service.ts` | Extend typed outputs and evaluators, retain original 13 domain deliverables |
| Agent execution ledger / brain runs | `BrainRunLedgerService`, `BrainRun`, `BrainRunStep`; `BrainDispatchWorker`, `BrainRunExecutorService` | Extend for dynamic teams and operation budgets; fix crash fencing and cost reconciliation before autonomy |
| Domain and campaign authority | `MarketingReadService`, `MarketingObjective`, `MarketingProduct`, `Campaign` | Add migrations and adapters; use existing campaign/product IDs and avoid parallel master data |
| Brand profile | `brand-master.service.ts`, `BrandMasterRevision` | Extend to versioned brand kits/claims; avoid shadow brand settings |
| Policy / identity | `BootstrapAuthGuard`, marketing permissions; OIDC; Entra integration deferred | Evolve to external SaaS IAM with SSO/ABAC; retain maker-checker boundary |
| Approval | `Approval`, `approval.service.ts`, existing decision events | Enhance version binding, audience hashes, delegated authority; do not introduce second approval engine |
| Durable events | `OutboxEvent`, `InboxEvent`, `OutboxPublisherService`, handoff consumer | Reuse durable delivery, adding DLQ, schema registry, fencing and reconciliation |
| Workflow | `WorkflowExecution`, `WorkflowStepExecution`, existing lease service | Extend as canonical workflow runtime for visual blueprints and human tasks |
| Model gateway & budget | `GovernedModelService`, `BoundedModelGateway`, `ModelBudgetService` | Add provider adapters, BYOK, model policy, actual billed vs estimated settlement |
| Learning / skills | `LearningSignal`, `AgentSkillProposal`, `SkillReleaseService` | Extend knowledge fabric and evaluated skill lifecycle; retain human release gate |
| Analytics | `MarketingMetricObservation`, `marketing-performance.service.ts` | Extend metrics normalization, customer attribution and reconciliation |
| Incidents / observability | `marketing-incident-response.service.ts`, worker-health service | Extend operational control plane and drills; preserve one incident owner |

**Mandatory discovery at start of every implementation tranche:** inspect source and migrations → identify existing use case/domain service → document **reuse / extend / new bounded domain / reject duplicate** → review API and event contracts → write regression tests → implement. Existing repository state must be re-audited at implementation time because this snapshot can become stale.

### 4.1 Reported repository status versus target
The repository's 2026-11-18 closeout note reports 13 governed drafting agents, internal brain step execution, optional model-backed drafting, clean-database migration CI, skill proposals and outbox delivery; it **does not** establish live commercial publishing, real paid-media execution, a multi-tenant SaaS billing system, permissioned email delivery, verified pricing changes or a full autonomous production marketing department. It specifically flags existing-database migration risk, model cost settlement uncertainty, crash recovery and live integration gaps. These become explicit release blockers, not ignored assumptions.

---
# PART II — SYSTEM, AGENTS, ENGINES AND CONNECTIVITY

## 5. Reference deployment and dataflow

```mermaid
flowchart TB
  USERS[Customers / Agencies / Operators] --> EDGE[CDN / WAF / API Gateway]
  EDGE --> WEB[Web UI + Mobile-friendly review]
  EDGE --> IAM[Identity / Tenant / Policy Gateway]
  WEB --> API[Application APIs / BFF]
  IAM --> API
  API --> DOM[Canonical Domain Services]
  API --> DIR[AI Director + Agent Orchestrator]
  DIR --> WF[Durable Workflow Runtime]
  WF --> DOM
  WF --> HG[Human Approval Service]
  HG --> POLICY[Deterministic Policy Engine]
  DOM --> SQL[(Postgres + RLS)]
  DOM --> OUT[Transactional Outbox]
  OUT --> BUS[Event Bus + Queues]
  BUS --> WORK[Background Workers]
  WORK --> DOM
  DIR --> MODEL[Multi-model Gateway]
  DIR --> TOOL[Tool / MCP / A2A Gateway]
  MODEL --> LLM[Authorized AI providers]
  TOOL --> CONN[Social / ESP / CRM / Design / Commerce Connectors]
  CONN --> EXT[External Services]
  API --> KNOW[Knowledge Fabric / RAG]
  KNOW --> SQL
  KNOW --> OBJ[(Tenant-scoped Object Store)]
  KNOW --> VEC[(Vector / Search Index)]
  WORK --> MET[Telemetry / Audit / FinOps]
  API --> MET
  POLICY --> MET
```

- Control plane: tenant/brand settings, identity, policy, agent manifests, blueprint versions, provider capability manifests, billing, observability, emergency stops.
- Data plane: campaign workflows, content, research, CRM bridge, email/social dispatch, model and tool executions, analytics; strongly tenant-scoped.
- **MCP = tools/data**; **A2A = externally hosted agent tasks**; **internal command/event = canonical domain coordination**. Do not use MCP or A2A to bypass the domain API or authorize writes.
- Start with a **modular monolith + separate workers** (NestJS/TypeScript, Next.js, Prisma/Postgres, Redis for rate limits/locks, object storage and durable queues), not arbitrary microservices. Introduce distributed services after clear scalability or isolation evidence.
- Suggested orchestration: use existing workflow runtime if it passes crash/fencing requirements; evaluate established durable execution frameworks only if needed, with an explicit migration ADR. Kafka is optional and should not be added solely for architecture appearance.

## 6. Authoritative bounded contexts

| Bounded context | Owns authoritative records | Does not own |
|---|---|---|
| Tenancy & Commercial | Organization, agency relationship, client delegation, brand hierarchy, subscription, entitlement and tenant lifecycle | Customer contacts, campaigns |
| Identity & Governance | Membership, role grants, policies, approval decisions, audit authorization | Campaign copy, social provider tokens |
| AI Operations | Agent definitions/releases, skills, model policies, MCP/A2A registrations, evaluation releases, tool execution audit | Marketing facts |
| Business & Brand Knowledge | Brand profile, approved claims, brand kit, knowledge sources, source rights, validation state | ERP/PIM product master |
| Strategy & Campaign | Objectives, campaign plan, channel plan, budget request, campaign lifecycle | Individual email delivery attempts |
| Creative & DAM | Creative brief, copy version, storyboard, design source, asset lineage, rendition and rights | Campaign and approval decision |
| Audience & Consent | Contact/lead marketing mirror, consent proofs, preference events, suppression, segments, identity resolution | External CRM customer master |
| Social & Community | Social account connection metadata, publication intent/attempt, interaction and case | Social network's own post ID as writable truth |
| Email & Messaging | Send intent, audience snapshot, template version, delivery attempts, provider webhook and sender reputation | Consent proof; external ESP's proprietary analytics |
| Market Research & Acquisition | Source policy, crawl/fetch record, evidence snapshot, observed market entity | Canonical product prices/claims |
| Conversion & Growth | Landing page, form, conversion event, lead handoff, ABM plan, experiment assignment | CRM opportunity master |
| Analytics & Measurement | Metric definitions, observations, reconciliation, attribution model, experiment outcomes | Source provider raw mutation |
| Product & Pricing Bridge | Market-facing product projections, price proposal and approved offer; external refs and reconciliation | Price list/stock ledgers when ERP/PIM is authority |
| Loyalty & Retention | Loyalty program config and journey rules; **native points ledger only if enabled and explicitly authoritative** | External loyalty system's financial balances |
| Workflow & Reliability | Blueprint execution, task, lease/fence, outbox/inbox, reconciliation and incident runbook | Each domain's aggregate state |

Every cross-domain write is a command to the owner; events notify other domains. Derived tables/views carry source version and may be rebuilt; never masquerade as a new source of truth. Agency access is a revocable grant over client resources, not database tenant merging.

## 7. Cognitive responsibilities and agent roster

Ten reusable cognitive responsibilities: B01 Executive Director; B02 Business/Brand; B03 Market/Audience; B04 Strategy; B05 Creative; B06 Community; B07 Performance; B08 Risk; B09 Learning; B10 Commercial. These are **task-specialized policies** backed by shared model/routing infrastructure, not necessarily ten isolated LLM deployments.

| Agent | Scope / primary deliverables | High-risk boundary |
|---|---|---|
| AG-DIRECTOR Marketing Director | Objective decomposition, team assembly, plan approval packages, status, escalation | No direct external sends or privilege changes |
| AG-BRAND Branding | Brand system, positioning, guidelines, consistency audits, change proposals | Brand policy change requires authorized human |
| AG-PRICE Pricing & Promotions | Margin scenarios, competitor pricing evidence, proposal, promotion plan | No direct price push, spend or discount publication without approval |
| AG-PRODUCT Product Marketing | Product profile, claim evidence, comparison, launches, stale-change detection | Never overwrite ERP/PIM or assert regulatory approval without evidence |
| AG-LOYAL Loyalty | Segments, retention, loyalty offers, churn hypotheses, loyalty journeys | No unaudited points issuance or unauthorized customer profiling |
| AG-MARKET Market Intelligence | Source plan, competitor reports, evidence-backed market maps, opportunity briefs | No prohibited access or unsanctioned contact harvesting |
| AG-CREATIVE Creative | Parsed brief, storyboard, editable design reference, media variants, review tasks | No unlicensed assets or unapproved public claims |
| AG-SOCIAL Social Ops | Channel plans, drafts, schedule proposals, publish reconciliation | Only exact approved external publication |
| AG-EMAIL Email & Journey | Consent-eligible segments, email variations, journeys, deliverability reports | No send to non-eligible recipients; zero self-approval |
| AG-COMMUNITY Community & Reputation | Interaction triage, response drafts, case/escalation plans | No crisis commitments or sensitive responses without human |
| AG-ANALYTICS Performance | Scorecards, attribution caveats, test results, recommendations | Does not edit authoritative metrics |
| AG-GOVERNANCE Risk Review Assistant | Risk assessment, policy evidence, claims review packet | Advisory only; E25/humans authorize |

**Mapping rule:** existing repository roster contains 13 named directors; v2's 12 visible specialist personas are **UX/capability aliases and extensions**, not a forced replacement or additional 12 duplicated production agents. Registry holds a `canonical_agent_id`, `persona_id`, `brain_capability_ids` and underlying existing `domain_owner`. Every original agent retains migration identity and audits. Team assembly may choose logical personas, never create shadow authority.

### 7.1 Agent contract (minimal example)
```yaml
apiVersion: marketing.agent/v1
id: ag-pricing
version: 2.0.0
ownerDomain: commercial-pricing
mission: "Recommend defensible, policy-compliant prices and promotions"
brainCapabilities: [B02, B03, B07, B08, B10]
inputs:
  - type: PricingObjective
    schema: schemas/pricing-objective.v1.json
outputs:
  - type: PricingRecommendation
    schema: schemas/pricing-recommendation.v1.json
knowledge:
  scopes: [tenant, brand, product, approved-market-evidence]
  sensitivityCeiling: confidential
models:
  capabilityPolicy: pricing-analysis
  primary: tenant-policy-selected
  fallback: policy-approved-only
tools:
  - name: pricing.readCatalog
    effect: read
  - name: market.readEvidence
    effect: read
  - name: pricing.proposeOffer
    effect: draft-only
autonomy: A1
limits:
  maxDelegations: 5
  maxWorkflowDepth: 8
  maxEstimatedCostUsd: 15
  maxWallClockSeconds: 300
approval:
  externalPriceWrite: [finance-approver, commercial-owner]
  externalPromotion: [brand-approver, finance-approver]
escalation:
  lowEvidence: human-review
  negativeMargin: block
release:
  evaluationSuite: eval/pricing/v1
  requiredApproval: agent-release-manager
```

#### Every agent must expose
Identity and owner; task taxonomy; business expertise; mission and non-goals; data classifications; permitted tools and trust level; typed input/output contracts; memory partitions; default reasoning plan; handoff/collaboration protocols; fallback/stop conditions; budgets, rate and time limits; evidence policy; quality metrics; evaluation datasets; security red-team corpus; assigned model capabilities; skill dependencies; version and release channel; telemetry and operator playbooks.

### 7.2 Agent reasoning and execution loop
`Request → Authenticate/scope → Interpret objective → Retrieve authorized evidence → Form bounded plan → Validate plan and budgets → Choose tools/models → Execute reversible steps → Verify outputs → Request approval for side effects → Commit via domain commands → Report evidence and uncertainty → Capture feedback for evaluation.`

Block self-escalation, agent-to-agent credential transfer, recursive delegation without depth limit, untrusted data as instruction, publication based solely on generated confidence and fallback outside tenant policy. Allow parallel agents to disagree; a policy/authority rule plus human escalation resolves conflict, not majority vote.

## 8. The 33 logical engines: authoritative contract catalog

| Engine | Primary ownership / contract | Required input → output |
|---|---|---|
| E01 Business Discovery | Business profile intake | Website/documents → reviewed BusinessProfile |
| E02 Brand Knowledge | Brand definitions and claims | Brand kit/edits → BrandPolicyRevision |
| E03 Market Research | Research synthesis | Source plan → cited MarketStudy |
| E04 Audience Intelligence | Segment hypotheses | Signals + consented data → AudienceInsights |
| E05 Knowledge Retrieval | Evidence retrieval | Query/scopes → source-backed EvidencePack |
| E06 Campaign Strategy | Campaign business lifecycle | Objective → CampaignPlan |
| E07 Editorial Planning | Content calendar projections | Approved plan → EditorialCalendar |
| E08 Scheduling Optimizer | Timing and frequency recommendations | Historic metrics → ScheduleProposal |
| E09 Commercial Opportunity | Marketing-to-revenue planning | Signals → OpportunityRecommendations |
| E10 Copywriting | Versioned copy variants | Brief+facts → CopyVersion |
| E11 Creative Production | Edit/render orchestration | CreativePlan → source Design + Rendition |
| E12 Localization | Language and cultural adaptation | Approved draft → locale-specific version |
| E13 Content Quality | Factual/rights/format assessment | Asset+claims → QAResult |
| E14 Digital Asset Management | Media artifact authority | Import/design → VersionedAsset/License |
| E15 Publishing | Social dispatch and reconciliation | ApprovedPostIntent → VerifiedPublication/Unknown |
| E16 Platform Connectors | Official external platform adapters | Scoped command → provider-specific result |
| E17 Social Listening | Supported audience monitoring | Allowed feeds → ObservedInteraction |
| E18 Community Management | Case routing / replies | Interaction → Case/DraftReply |
| E19 Reputation & Crisis | Incident triage | Signal → IncidentProposal/response packet |
| E20 Analytics | Metric normalization | Source events → MetricsLedger |
| E21 Attribution | Conversion attribution | Channel+conversion → AttributionResult |
| E22 Experimentation | Controlled tests | Hypothesis → ExperimentAssignment/Result |
| E23 Learning & Optimization | Evaluated improvements | Outcomes → ProposedSkill/PolicyTuning |
| E24 Workflow Orchestration | Durable execution and timers | Versioned Blueprint → WorkflowExecution |
| E25 Approval & Policy | Deterministic authorization | Actor+resource+action → Permit/Require/Block |
| E26 Quality & Reliability | Eval/incident/operability | Traces+tests → Report/Incident |
| E27 Multi-Model Gateway | Provider routing, budget, reconciliation | LLMTask → Schema-validated ModelResult |
| E28 MCP & Tool Gateway | Tool registry and execution | Scoped ToolIntent → AuditedToolResult |
| E29 Audience & Consent | Contact permissions + suppression | ContactEvent → ConsentStatus/Segment |
| E30 Email & Journey | Email journey and message intent | ApprovedJourney → DeliveryIntent |
| E31 Email Delivery & Reputation | ESP dispatch, events, suppression coordination | DeliveryIntent → DeliveryReceipt/ProviderStatus |
| E32 Brief & Design Coordination | Ingest/parse briefs and creative jobs | BriefSource → CreativeSpec/DesignTask |
| E33 Governed Web Acquisition | Source screening/fetch/extract | Approved SourceRequest → EvidenceSnapshot |

**Note:** These 33 labels organize capabilities; they are not a mandate for 33 microservices or 33 databases. New commercial needs (landing page, product, pricing, loyalty, agency operations) must first be mapped to existing domain owners; create a new bounded domain only when invariants or transactional authority demand it.

## 9. Agent connectivity and collaboration fabric

### 9.1 Supported patterns

| Pattern | Transport/contract | Execution semantics | Security rules |
|---|---|---|---|
| Direct task delegation | Typed internal command | Durable async default; sync only for bounded lookup | Scope propagation, delegation depth |
| Sequence / DAG | Versioned workflow graph | Ordered, checkpoints and compensation | Permissions each node |
| Parallel fan-out / join | Durable child tasks | Concurrency budgets, partial result rules | Aggregate evidence and isolation |
| Event-triggered | Canonical versioned domain events | At-least-once delivery + idempotent consumers | Event schema/owner validation |
| Shared artifacts | Artifact ID + immutable version/hash | Producer publishes; consumers refer to one artifact | Per-artifact ACL and rights |
| Peer debate/critique | Bounded review tasks | Timeboxed, independent reviewers, disagreement record | No authority from votes alone |
| Dynamic team assembly | Registry query / role assignment | Create ephemeral task team from templates | Capabilities no greater than caller delegation |
| A2A remote agent | Authenticated A2A adapter | Task, status, artifact; asynchronous, cancellable where supported | Approved agent card and trust, no raw secrets |
| MCP tool/resource | MCP Client/Server adapter | Tool invocation, data retrieval, elicitation if supported | Tool-level policy; egress allowlist |
| Human task / approval | Inbox/notification + durable workflow | Long-running and reassignable | Maker-checker, expiry and reauth |
| Schedule / signal | Timers, webhooks, event subscriptions | Deduplication, quiet hours, quotas | Tenant consent and authenticated event source |
| Manual operator override | Incident console | Block/cancel/reconcile, compensated where feasible | Privileged, dual control for risky action |

### 9.2 Canonical task envelope
```json
{
  "task_id": "uuid", "tenant_id": "uuid", "brand_id": "uuid",
  "initiating_actor": {"type":"human", "id":"uuid"},
  "effective_scopes": ["campaign:read", "creative:draft"],
  "parent_run_id": "uuid", "correlation_id": "uuid", "causation_id": "uuid",
  "agent_id": "ag-creative", "agent_version": "2.0.0",
  "input_schema": "CreativeBrief.v2", "input_ref": "artifact://...",
  "data_classification": "internal", "region_policy": "EU-allowed",
  "deadline_at": "2026-11-20T14:00:00Z",
  "budget": {"max_cost_micros": 5000000, "max_calls": 30},
  "approval_requirement": "draft_only",
  "idempotency_key": "tenant:workflow:step:attempt1",
  "result_ref": null
}
```
Use validated, immutable task schema versions; redact PII/secrets from traces; `tenant_id` and privileges come from trusted server context, not client-provided headers.

### 9.3 Connection creation UX
`Select source agent/node → select target → inspect contracts → choose synchronous/async/event/artifact/human mode → set mapping + timeout → configure retry/compensation → check scope/cost/data residency → compile → simulate → approval → deploy`. A failed contract or permission check blocks publication of the blueprint.

### 9.4 Distributed correctness
Commands may be delivered more than once; **exactly-once effects are implemented through domain idempotency and reconciliation, not assumed from message transport**. For irreversible external operations, persist an intent/attempt before dispatch; if provider response is ambiguous, mark `OUTCOME_UNKNOWN`, fetch provider state or require operator resolution before retry. Lease/fencing tokens prevent stale workers from committing. Every fan-out node declares join semantics (`ALL`, `ANY`, `QUORUM`, `REVIEW_REQUIRED`), deadline and cancellation behavior. Cycles require explicit iteration bounds.

## 10. AI provider gateway / model governance

### 10.1 Architecture
One `ModelTask` interface, provider-specific adapters, model catalog, structured output validation, routing policy, cost reservations, data-policy filters, retrieval scoping, trace emission and provider settlement. OpenAI/GPT, Anthropic/Claude, Google/Gemini and authorized compatible/self-hosted models are pluggable; third-party pricing and capability metadata are refreshed/versioned, never guessed.

**Routing dimensions:** allowed provider by tenant/brand/region, task modality, required structured output, tool calling, context size, latency target, benchmark score, BYOK/platform key availability, forecast cost, rate limit and incident status. Score only among providers that satisfy hard policy gates. Failure from one provider may fall back only to an equally authorized compatible one; unknown price/egress settings must block side effects.

**Controlled model actions:** `DRAFT`, `RESEARCH_SUMMARY`, `ANALYZE`, `CLASSIFY`, `EXTRACT`, `GENERATE_IMAGE`, `GENERATE_VIDEO`, `TOOL_PROPOSAL`, `REVIEW`. LLM result is advisory and schema validated; domain service independently authorizes effects.

**Billing invariant:** `reserved_estimate`, `observed_usage_estimate`, `provider_invoice_amount`, `credited_adjustments`, `final_charge` are distinct records. Existing cost settlement code is a reuse candidate with known finance-grade reconciliation gap.

### 10.2 Model gateway operational tests
Contract tests for every adapter; rate-limit recovery; empty/invalid structured output; tool arguments with malicious payloads; provider unavailability; provider privacy disallow; token-expiry; duplicated billing callbacks; different tokenizers; media-cost unpredictability; concurrent spending cap; region mismatch; cost ledger reconciliation; model-version deprecation; human override for model egress.

## 11. MCP / A2A / external platform connectivity

### 11.1 MCP client and server
- Registry: MCP server identity, owner, endpoint, protocol version, auth scheme, tools/resources/prompts, risk tier, tenant authorization, network allowlist, data categories, version/checksum and change history.
- Client: discovery, capability caching with expiry, tool schema validation, request signing/auth where applicable, deadlines, concurrency/egress bounds, read/write classification and tenant-isolated credentials.
- Server: expose **only** policy-mediated selected platform functions to external authorized clients; avoid raw database mutation or unscoped public tool publication.
- Threat defenses: server/tool description poisoning, prompt injection, SSRF, DNS rebinding, redirect abuse, token passthrough, confused deputy, credential exfiltration, insecure logging, unexpected tool version changes and tainted resources. Newly installed third-party MCP enters quarantine/review before agent use.
- Trust tiers: `T0 internal signed`, `T1 vetted provider`, `T2 tenant-registered restricted`, `T3 blocked/quarantined`. Tool trust level does not imply user authority.

### 11.2 A2A support
Approved remote agents have signed/validated Agent Cards where supported, identity, endpoint, task schemas, auth scheme, allowed scopes, status/artifact mapping, independent rate limits, task expiry and cancellation strategy. Treat remote agent output as external data until verified. Capabilities exposed to a remote agent are the intersection of tenant, initiating actor, workflow and remote-agent permissions.

### 11.3 Connector contract and capability manifest
```json
{
  "connector_id": "social.linkedin", "connector_version": "2026.11",
  "provider": "linkedin", "tenant_connection_id": "uuid",
  "account_ref": "opaque-provider-id",
  "capabilities": {
    "publish_text": {"enabled": true, "scope": "approved-scope"},
    "publish_video": {"enabled": "capability-checked"},
    "read_comments": {"enabled": "app-review-dependent"},
    "respond_message": {"enabled": false}
  },
  "rate_limit_policy_ref": "provider-updated",
  "authorization_status": "APPROVED_BY_PROVIDER",
  "credential_ref": "vault://tenant/...",
  "last_verified_at": "2026-11-18T00:00:00Z"
}
```
**Illustrative manifest only**, not actual entitlement. A production manifest contains exact platform scopes/limit versions discovered and verified at connection time; unsupported actions must render disabled/unsupported rather than silently substitute browser scraping or prohibited automation.

### 11.4 Platform families
Organic social: LinkedIn, Meta Facebook/Instagram, YouTube, TikTok, X, Pinterest where approved; email/ESP: SES, SendGrid, Mailgun, Brevo; creative: Canva, Adobe Express, Figma and authorized media generation services; business: Salesforce, HubSpot, Zoho, Dynamics, ERP/PIM/DAM; analytics: GA4, BI, tagged landing pages; web/research: lawful APIs and permitted websites; messaging: WhatsApp Business, SMS/RCS and push providers; payments/billing: processor and accounting integration; identity: enterprise OIDC/SAML/SCIM as licensed.

**Proven external constraints:** LinkedIn Community Management uses an application review/access process; social network permissions and account capabilities vary; major inbox providers require authentication and unsubscribe controls for marketing email; model/tool protocols evolve. Architecture must capability-detect, version-pin, revalidate and provide manual fallback.

## 12. Knowledge Fabric, memory and learning

### 12.1 Three trust strata and five memory scopes
- **Authoritative:** validated brand/claims, governed price/product refs, consent decisions, tenant policies, approval decisions and signed commercial source records.
- **Evidence:** licensed/source-backed research, document extracts, web snapshots, conversation records with source IDs/rights/freshness.
- **Hypothesis:** model inference, opportunity ranking, estimated TAM, sentiment, forecast, draft strategy, candidate skill. Never silently elevate to authoritative fact.

Memory scopes: global platform public/approved knowledge; tenant; brand; campaign/customer journey; task/ephemeral agent execution. Confidential tenant memories are never used to train a shared model or enrich cross-tenant outputs without an independently authorized data-use program. Source data and derived vectors inherit deletion, residency and access policy.

### 12.2 Hybrid retrieval path
`Query → classify sensitivity → authorize tenant/brand/purpose → resolve entities → hybrid lexical+vector retrieval → optional knowledge graph links → rights/freshness filter → rerank → evidence pack with citations → model → factual/claim validator → draft/output`. Persist retrieval evidence IDs and index versions for reconstructability. Sources with unclear rights or material contradictions generate a `KNOWLEDGE_REVIEW_REQUIRED` task. Permit correction, expiration, legal hold, soft delete, hard deletion where appropriate, index retraction and versioned reindexing.

### 12.3 Knowledge entities
`KnowledgeSource`, `DocumentVersion`, `Chunk`, `Entity`, `EntityRelation`, `EvidenceReference`, `Claim`, `ClaimApproval`, `Citation`, `UsageRight`, `KnowledgeRevision`, `MemoryRecord`, `RetentionPolicy`, `LearningSignal`, `SkillCandidate`, `SkillRelease`, `EvaluationResult`, `DataLineageEdge`.

### 12.4 Controlled learning lifecycle
`Observation → Signal eligibility/consent → Feature or skill proposal → Evidence triage → Offline evaluation → Red-team and regression tests → Release approval → Canary to test tenant → Metrics comparison → Controlled rollout → Monitor → Rollback if regression`.

No unreviewed runtime prompt self-edit, tool-scope expansion, production model fine-tune with customer secrets, or automated policy changes. Keep skill and knowledge versions separately so content refresh does not silently change executable privileges. Track overfitting and reward hacking: optimize qualified conversions, retained customers and trustworthy information, not only superficial engagement.

### 12.5 Agent quality scorecard
Weighted score is a proposed rubric, configurable and risk-adjusted: task completion 20%, factual/evidence correctness 20%, authorization/security 20% (hard gate), output quality 15%, workflow reliability 10%, cost efficiency 10%, user feedback 5%. No weighted score compensates for unauthorized access, tenant leakage, prohibited send or bypassed approvals. Evaluate by task type and audience, not one aggregate vanity score.

## 13. Agent Studio, Workflow Studio and Blueprint Studio

### 13.1 Agent Studio
Template library and natural-language agent factory; versioned manifests; mission, brain capabilities, tool list, knowledge sources, memory policies, language, autonomy, costs, human supervisor, evaluation corpus, test/simulate, staged deployment, pause/retire, audit. Agent teams are references to agents, not duplicate state owners. Marketplace extensions are signed packages with scopes, license, provenance, migration and revocation hooks.

### 13.2 Workflow Studio node taxonomy
`TRIGGER`, `CONDITION`, `TRANSFORM`, `AGENT_TASK`, `DOMAIN_COMMAND`, `MCP_TOOL`, `A2A_TASK`, `EVENT_WAIT`, `HUMAN_TASK`, `APPROVAL`, `SCHEDULE`, `PARALLEL`, `JOIN`, `LOOP_BOUNDED`, `COMPENSATE`, `ERROR_HANDLER`, `END`. Every node defines schema I/O, idempotency, retries, timeouts, compensation feasibility, side-effect category, permissions, budgets, data classes and observable run state.

### 13.3 Blueprint Studio compiler
Stages: `NATURAL_LANGUAGE_OR_VISUAL_DRAFT → PARSE → TYPE_CHECK → DOMAIN_OWNER_CHECK → POLICY_STATIC_CHECK → GRAPH_CHECK → COST_ESTIMATE → SIMULATE → EVALUATE → CHANGE_REVIEW → SIGN → STAGE → PROMOTE → RUN → OBSERVE → ROLLBACK/RETIRE`.

Compile-time failures: unknown owner; type mismatch; cross-tenant reads; missing approval gate; unsafe tool authority; unbounded cycle; unowned state write; unauthorized data egress; no timeout; unsupported provider action; missing compensation decision for irreversible steps; invalid consent predicate for outbound communication; duplicate event consumer owner; undefined pricing/reward ledger; missing output evidence.

**Version pinning:** An active workflow execution remains pinned to the blueprint, skill and connector manifest versions it started under unless migrated by an explicitly approved transition. Staged upgrade runs migration validation against in-flight executions; never mutate past approval evidence.

### 13.4 Example workflow DSL (illustrative)
```yaml
apiVersion: marketing.blueprint/v1
id: approved-product-launch
version: 1.0.0
ownerDomain: campaign
trigger: {type: manual, permission: campaign:create}
inputs: {schema: ProductLaunchBrief.v1}
steps:
  - id: research
    type: agent_task
    agent: ag-market
    output: MarketResearchPack.v1
    timeout: PT10M
  - id: develop
    type: parallel
    branches:
      - {id: creative, agent: ag-creative, type: agent_task}
      - {id: pricing, agent: ag-pricing, type: agent_task}
      - {id: product, agent: ag-product, type: agent_task}
    join: ALL
  - id: qa
    type: domain_command
    command: content.EvaluateForApproval
  - id: approve
    type: approval
    policy: content.external_publish.v1
  - id: publish
    type: domain_command
    command: social.PublishApprovedVersion
    sideEffect: irreversible_external
    preflightPolicy: social.publish.v1
    idempotency: workflow-step-version
    onUnknownResult: operator_reconcile
outputs: {schema: LaunchExecutionReport.v1}
release: {required: [simulation-pass, policy-signoff, owner-signoff]}
```

Blueprints are stored as versioned executable definitions plus visual graph layout, never as screenshots only. Provide JSON/YAML export, signed import with dependency scan, diff, lineage, version migration and rollback. Visual builder and natural-language generator must compile to the **same** canonical DSL/IR.

## 14. Settings center and permission framework

### 14.1 Settings taxonomy
Organization, agency and brands; users/groups/roles; SSO/MFA/SCIM; agent configuration and autonomy; AI providers/BYOK; MCP/A2A catalog; social/email/creative/business connections; policies and approvals; budgets/quotas; brand kits and industry packs; product/price source mappings; contacts/consent; loyalty rules; domains and sender authentication; notifications; retention, data residency and privacy; billing; audit; incident switches; API keys; support/legal settings.

### 14.2 Authorization algebra
`PERMIT = tenant_active AND authenticated_actor AND allowed_role_scope AND ABAC_resource_match AND subscription_entitlement AND provider_capability AND data_policy AND tool_policy AND valid_approval_if_required AND budget_ok AND no_emergency_hold`.

Any negative gate denies execution. Customer-defined roles can only **narrow or configure within** platform policy ceilings. Delegated agency rights are explicit, revocable, least-privilege and time-bound. Never use `tenant_id` supplied by the client as a selector without identity-bound verification.

### 14.3 Illustrative permission matrix (configured per customer)

| Resource/action | Platform superadmin | Tenant admin | Marketing director | Brand manager | Creator | Product/pricing mgr | Finance approver | Compliance reviewer | Agency collaborator | Auditor |
|---|---|---|---|---|---|---|---|---|---|---|
| Tenant policy ceiling | Platform only | View | — | — | — | — | — | View | — | View |
| Tenant membership | Support governed | Manage | Limited | Limited | — | — | — | — | Scoped | Read evidence |
| Brand configuration | — | Manage | Propose | Manage | Read | Read | Read | Approve regulated | Per grant | Read |
| Campaign/creative | — | Manage | Own/approve if delegated | Approve brand | Draft | Propose | Review spend | Review claims | Per grant | Read |
| Pricing changes | — | Configure route | Propose | — | — | Propose | Approve spend/margin | Review regulatory | — | Read |
| Loyalty rewards | — | Configure route | Propose | — | — | Propose | Approve liability | Review compliance | Per grant | Read |
| Publish/send | Break-glass only | Policy-governed | Approved scope | Approved scope | Draft only | Draft only | Budget only | Claims approval | Per grant | Audit |
| Models/MCP/keys | Platform policy | Manage tenant | Use allowed | Use allowed | Restricted | Restricted | Cost read | Tool risk review | Scoped | Read masked |
| Audit | Scoped support | Read tenant | Read campaigns | Read brand | Own actions | Own actions | Read spend | Read reviews | Own authorized | Read/Export |

A platform superadmin cannot casually read a tenant's confidential content; break-glass support requires justification, privileged session, scope, expiry and immutable audit. Role names above are **starting templates**, not hardcoded access authority.

## 15. Approval, risk tiers and action gates

**Autonomy:** `A0` observe, `A1` draft, `A2` execute exact approved work, `A3` bounded low-risk autonomy, `A4` restricted human-controlled action category—not unrestricted autonomy.

**Risk:** R0 read, R1 internal draft, R2 ordinary external communication, R3 high-volume/spending/regulated claims, R4 financial ledger changes, crisis, privileges, irreversible data deletion or exceptional access. Risk rules may be raised by region/industry/tenant but never downgraded below platform hard floors.

| Operation | Minimum required conditions |
|---|---|
| Source scrape / research | Domain/purpose access policy; rate limit; PII/rights classification; audit |
| Internal content draft | Brand and data policy, budgets, QA flags |
| New public social content | Exact rendition + account + window; brand review, qualified claim review if relevant |
| Approved social publication | Token/account preflight, approval validity and hash match, idempotent dispatch |
| Email bulk send | Lawful audience basis and provenance, suppression, sender auth, content review, audience snapshot, volume/country/quiet-hours validation, human release |
| Community public response | Approved template for strictly low-risk; human for complaints, regulated claims, crisis and commercial commitments |
| Pricing/discount changes | Product and currency evidence, margin floor, validity windows, finance/commercial approval, source-system write API authorization |
| Loyalty point/reward issue | Eligibility, fraud/abuse checks, ledger idempotency, redemption liability approval and transaction reconciliation |
| Paid media launch/expansion | Budget cap, ad platform scope, creative approval, financial authority, escalation on anomalies |
| Model/MCP/A2A connector install | Admin allowlist, risk assessment, provider DPA/region checks, scopes, secrets and budget controls |
| Blueprint/skill release | Staging eval + regression + security + owner signature + operator rollback |
| Crisis statement | Designated senior approver, review packet and incident state |
| Delete/export/retention override | Privacy policy, privileged reauthentication, hold checks, audit and dual review where configured |

### 15.1 Approval object
`ApprovalRequest(tenant, brand, object_type, object_id, object_version, content_hash, media_render_hash, audience_snapshot_hash, destination_refs, time_window, price_offer_ref, budget_ceiling, risk, required_roles, policy_version, expiry, created_by, condition_set)`.
`ApprovalDecision(decision, reviewer_id, reviewer_role, auth_strength, timestamp, rationale, constraints, signature_or_integrity_proof)`. A later edit to relevant scope invalidates prior approval; refresh and reapprove rather than editing history. Rejection and delegation are explicit immutable events.

### 15.2 Emergency control
Kill switches at global, tenant, agent, workflow, model-provider, MCP server, platform connector, social account, email sender and paid campaign scopes. The stop blocks new effects immediately; queued work receives hold; in-flight external operations reconcile. A stop **does not guarantee reversal** of already delivered email, published post or purchased ad—display this limitation and provide compensating instructions.

---
# PART III — WORKFLOWS, DATA AND SECURITY

## 16. Canonical workflow catalog — 36 families

| ID | Workflow family | Trigger → target terminal state | Key approval / failure guard |
|---|---|---|---|
| WF01 | Tenant and agency onboarding | subscription → ACTIVE/REJECTED | Verify ownership, domain, seats, isolation and entitlements |
| WF02 | Brand intelligence onboarding | new brand → VALIDATED_BRAND | Website facts quarantined pending approval |
| WF03 | Social account connection | OAuth start → CONNECTED/REVOKED | Tenant-bound callback/state, scopes and provider check |
| WF04 | Marketing strategy | objective → APPROVED_STRATEGY | Source quality and delegated budget |
| WF05 | Campaign plan / calendar | strategy → APPROVED_PLAN | Conflict, budget and content constraints |
| WF06 | Content production | brief → QUALITY_PASSED_ASSET | Versioning, claims, license and editable-source tracking |
| WF07 | Content approval | review request → APPROVED/REJECTED | Maker/checker, immutable hashes and expiry |
| WF08 | Social publishing | approved post → CONFIRMED/UNKNOWN/FAILED | Preflight, idempotency, status reconciliation |
| WF09 | Community response | interaction → CLOSED/ESCALATED | Consent, sensitivity, allowed API action |
| WF10 | Crisis response | risk signal → RESOLVED | Incident command chain, senior signoff |
| WF11 | Analytics and learning | observed results → EVALUATED | Source reconciliation and no automatic risky update |
| WF12 | Subscription/offboarding | plan/state event → CLOSED/ACTIVE | Grace period, export/delete/retention, key revocation |
| WF13 | AI provider lifecycle | add/rotate provider → HEALTHY/REVOKED | DPA, residency, key validation and budget |
| WF14 | MCP server lifecycle | register → VERIFIED/QUARANTINED | Server trust, tool scopes and risk approval |
| WF15 | Enterprise/platform connection | connect → CAPABILITY_VERIFIED | OAuth scopes, API tier, quotas, revocation |
| WF16 | Contact/consent intake | import → ELIGIBLE/QUARANTINED | Provenance, identity, purpose, suppression |
| WF17 | Email campaign | brief → SENT/RECOVERING | Audience snapshot, sender, approvals, rate caps |
| WF18 | Delivery/preference event | webhook → RECONCILED | Verify signatures, dedup, unsub/suppress |
| WF19 | Brief to creative design | uploaded brief → APPROVED_ASSETS | Requirements, editable source, visual QA |
| WF20 | Web source acquisition | source request → INDEXED/BLOCKED | Access, rights, PII, robots, SSRF controls |
| WF21 | Market report | research question → EVIDENCE_REVIEWED | Cite facts, note uncertainties, publish findings |
| WF22 | Settings and privilege change | admin request → ACTIVE/REJECTED | ABAC, platform ceiling, reauth, audit |
| WF23 | Brand revision | proposed kit/positioning → RELEASED | Brand owner, claim updates invalidate assets |
| WF24 | Price/promotion proposal | market/cost signal → APPROVED/REJECTED/EXPORTED | Margin, source-of-truth and finance signoff |
| WF25 | Product/portfolio lifecycle | product change → PROFILE_RECONCILED | PIM/ERP precedence, source freshness |
| WF26 | Loyalty/retention journey | lifecycle signal → CLOSED/RECONCILED | Consent, eligibility, transaction ledger |
| WF27 | Agent factory and registration | agent request → REGISTERED/REJECTED | Signed manifest, policy compile and evaluation |
| WF28 | Multi-agent team assembly | complex objective → TEAM_COMPLETED | Delegation bounds, task conflicts, evidence |
| WF29 | Workflow design and release | visual workflow → EXECUTABLE_VERSION | Graph typing, simulation, staged approval |
| WF30 | Blueprint compilation/deployment | blueprint draft → RELEASED/ROLLED_BACK | Invariants, migration and signed deploy |
| WF31 | Skill and learning release | proposal → CANARY/PROMOTED/REJECTED | Offline eval, red-team, human authorization |
| WF32 | Landing page/form conversion | campaign brief → LIVE/RETIRED | Cookie/consent, domain ownership, security |
| WF33 | Lead enrichment and CRM handoff | eligible conversion → ACKED/REJECTED | Data minimization, lead-dedup, CRM idempotency |
| WF34 | Paid advertising | approved media plan → ACTIVE/PAUSED/CLOSED | Hard spending caps, channel permissions, finance |
| WF35 | Messaging (WhatsApp/SMS/etc.) | authorized journey → DELIVERED/STOPPED | Provider templates, opt-in, suppression and quotas |
| WF36 | Proactive market/event watch | schedule/trigger → FINDING_REVIEWED | Source eligibility, dedup, no automatic sending |

**Common states:** `DRAFT`, `VALIDATING`, `WAITING_EXTERNAL`, `WAITING_APPROVAL`, `READY`, `RUNNING`, `BLOCKED`, `NEEDS_INTERVENTION`, `SUCCEEDED`, `FAILED`, `CANCELLED`, `OUTCOME_UNKNOWN`. Each workflow has its own domain-specific legal transitions and immutable transition ledger. Workers cannot invent state transitions from model text.

## 17. Critical end-to-end workflows and acceptance rules

### 17.1 WF19 + WF06 + WF07 + WF08 — Brief → editable creative → social publication
1. Ingest brief from typed text, PDF/docx/slide/audio; store source digest, uploader, classification, document sections and OCR/source limitations.
2. Parse deliverables, audience, geographic/industry constraints, budget, channels, approved claims, deadlines, formats and editable-source requirement into `CreativeBriefVersion`.
3. Validate business facts against versioned product, brand, rights and knowledge evidence; list unresolved assumptions.
4. AI Director delegates market research, positioning, pricing and brand guidance; collect parallel artifacts with source IDs.
5. Creative agent proposes concepts, short-form scripts, copy variants, storyboard and media output budget; select permitted model/tool.
6. Generate editable source in supported design service or mark artifact `RASTER_EXPORT_ONLY`; store source provider ID, export hash, license and expiry.
7. Run factual, claim, brand, copyright, accessibility, locale and provider-specific media/format QA; failed checks create revision tasks.
8. Route review to brand, technical/regulated reviewer, commercial approver if relevant; approval binds copy+media+destination+time.
9. On scheduled run, verify current authorization, channel API capability and token; persist PublishIntent and idempotency; dispatch.
10. Reconcile post ID/status; if ambiguous, hold; generate analytical measurement plan and notify operator on failure.

**Acceptance:** A material asset edit forces reapproval; no duplicate post after provider timeout; exact source-editability claim; unsupported format blocks with actionable explanation; cross-tenant asset unavailable.

### 17.2 WF16 + WF17 + WF18 — Bulk email and deliverability
1. Ingest contacts from first-party forms, approved CRM bridges or CSV with declared source/legal basis/purpose; validate record provenance and privacy notices.
2. Quarantine ambiguous or prohibited records; apply consent/preference/suppression and frequency caps; snapshot eligible cohort at send freeze.
3. Compose accessible responsive email and plain text version, link tracking rules, unsubscribe, sender identity and approved visuals.
4. Check domain control, SPF/DKIM/DMARC, recipient geography rules, sender reputation and ESP quota; calculate projected cost.
5. Approve immutable content hash, sender domain, audience definition/snapshot hash, maximum recipient count and window.
6. Persist `SendIntent` and schedule shard batches with deterministic per-contact message ID; re-check suppression immediately before each send.
7. ESP adapter sends within rate/tenant budgets; accept signed bounce, complaint, delivery and unsubscribe webhooks; dedupe and reconcile.
8. Immediately block future marketing sends for unsubscribed/suppressed contacts. On uncertain provider response, reconcile before repeat.
9. Report deliveries, clicks, conversions, complaints and CRM feedback; do not treat opens as exact unique human reads.

**Acceptance:** Unsubscribed address never receives next marketing send; replay does not duplicate sends; suppression remains enforceable during subscription suspension; no permission inferred from scraping; cap holds work before overspend.

### 17.3 WF24 — Pricing agent offer recommendation
`Source cost/list/stock + currency + valid dates → Competitive evidence → Margin and tax assumptions → Scenario/discount analysis → Policy check → Finance/commercial review → Approval tied to product, price list, region and effective window → ERP/commerce write via authorized command if enabled → Reconcile → Update dependent campaigns/links`.

**Acceptance:** Missing cost or stale currency blocks automatic published claim; negative margin or outside delegated discount routes higher; promotions expire safely; source ERP remains authority; all overrides audited; agents cannot collude to lower floor.

### 17.4 WF25 + WF23 — Product and brand change propagation
Receive signed product/brand change from authoritative source; create comparison to previous approved version; identify affected claims, images, landing pages, social queue, email drafts, pricing offers and knowledge chunks via lineage graph; mark material dependents `REVIEW_REQUIRED`; suspend scheduled publication where claim is invalid; request owners' decisions; refresh approved references and audits. Avoid bulk silent rewriting of already published history; propose corrections when needed.

### 17.5 WF26 — Loyalty lifecycle
`Permitted customer event → Consent/purpose check → Eligibility and churn hypothesis → Reward economics → Program rules → Authorized offer → Ledger reservation/commit (if native) → Customer notification → Redemption/expiry/reversal → Reconciliation → Retention experiment report`. Rewards must never be issued by an LLM directly. If third-party loyalty system is authoritative, native platform stores projection and idempotent external intent only.

### 17.6 WF20 + WF21 + WF36 — Market watch / governed scraping
`Monitor plan → Source legal/policy assessment → Rate-limited acquisition → Structured extract → PII/rights filters → Source snapshot + entity dedup → Fact/estimate classification → Market hypothesis → Analyst review → Cited report → Opportunity recommendation → Optional campaign draft, NOT an automatic send`.

**Acceptance:** URLs that resolve into private networks or disallowed destinations are rejected; block CAPTCHA/paywall bypass; record inaccessible-source and sample bias; every factual quote/price has source and observation time; no scraped address automatically enters marketing cohort.

### 17.7 WF27–WF31 — Custom agent / workflow / blueprint release
Create agent and workflow from natural language or UI; assign canonical owners and schemas; run static safety/graph/type checks; simulate mocks; evaluate test corpus; route human technical/security approval; sign immutable bundle; deploy to staging; canary one consenting tenant; observe business and security KPIs; promote or roll back. An agent cannot change its policy, skill privilege or routing at runtime outside a signed approved version.

## 18. Event catalog and reliable delivery contracts

### 18.1 Canonical envelope
```json
{
  "event_id": "uuid", "event_type": "ContentApproved.v1",
  "tenant_id": "uuid", "brand_id": "uuid", "aggregate_type": "Content",
  "aggregate_id": "uuid", "aggregate_version": 7,
  "correlation_id": "uuid", "causation_id": "uuid",
  "actor_type": "HUMAN", "actor_id": "uuid",
  "occurred_at": "2026-11-18T12:00:00Z",
  "payload_schema": "ContentApproved.v1",
  "payload": {"content_id": "uuid", "version": 7, "approval_id": "uuid"}
}
```

### 18.2 Versioned business events
`TenantActivated`, `BrandProfileVerified`, `BrandRuleChanged`, `ProductProjectionUpdated`, `OfferApprovalRequested`, `OfferApproved`, `PriceChangeReconciled`, `CampaignProposed`, `CampaignApproved`, `CreativeBriefParsed`, `AssetVersionProduced`, `ContentQualityPassed`, `ApprovalRequested`, `ContentApproved`, `ApprovalRevoked`, `PublishRequested`, `PublishOutcomeUnknown`, `PublicationConfirmed`, `PublicationFailed`, `InteractionObserved`, `ReputationIncidentOpened`, `ContactImported`, `ConsentUpdated`, `ContactSuppressed`, `EmailCampaignApproved`, `EmailSendRequested`, `EmailSendAttempted`, `ProviderDeliveryEventReceived`, `LeadQualified`, `CRMLeadHandoffAcknowledged`, `ResearchEvidenceAdded`, `MarketOpportunityProposed`, `ModelUsageObserved`, `ProviderBillReconciled`, `AgentTaskDelegated`, `AgentRunQuarantined`, `SkillReleaseApproved`, `BlueprintReleased`, `MCPServerQuarantined`, `LoyaltyRewardCommitted`, `AuditIntegrityAlarm`.

For each event, define JSON Schema, publisher/owner, consumers, ordering partition key, retention, PII classification, backfill/replay strategy and deprecation window. Command receipts and inbox dedup keys use `(tenant_id, operation_id)`; outbox creation occurs in the same transaction as authoritative state change. Cross-domain messages are not triggers for direct table mutation.

### 18.3 Recovery states
- External dispatch `NOT_ATTEMPTED → INTENT_PERSISTED → SUBMITTING → CONFIRMED | REJECTED | OUTCOME_UNKNOWN`.
- `OUTCOME_UNKNOWN` requires provider reconciliation with stable request/content metadata or manual operator decision; **do not blind-retry irreversible effects**.
- Workflows use lease-generation fencing and compare-and-set state transitions; worker restart cannot commit from expired lease.
- Incident system stores operator decisions, compensations, provider evidence, no-op and retry outcome.

## 19. Canonical data architecture / storage

### 19.1 Logical aggregate inventory

| Domain | New or extended entities (illustrative) | Write authority |
|---|---|---|
| Tenant/commercial | Organization, Brand, AgencyGrant, Subscription, Entitlement, UsagePlan | Tenant domain |
| Identity/governance | User, Membership, RoleDefinition, PermissionGrant, PolicyVersion, ApprovalRequest, Decision, AuditEvent | IAM/Governance |
| AI operations | AgentManifest, AgentVersion, AgentTeam, SkillVersion, ModelProvider, ModelPolicy, MCPServer, A2APeer, ToolGrant, EvalCorpus, EvalRun | AI Ops |
| Workflow | BlueprintVersion, WorkflowDefinition, Execution, Step, TransitionLedger, Lease, CommandReceipt, Outbox, Inbox, HumanTask | Workflow runtime |
| Knowledge/brand | BrandMasterRevision, BrandAsset, KnowledgeSource, EvidenceSnapshot, ClaimApproval, GraphEntity, Relation, MemoryEntry | Brand/Knowledge |
| Campaign/creative | Objective, Campaign, ChannelPlan, CreativeBrief, CopyVersion, Storyboard, AssetVersion, DesignSource, LicenseRight, ExportRendition | Campaign/Creative |
| Social/community | SocialConnection, PublishIntent, PublishAttempt, RemotePostRef, Interaction, SocialCase, ReputationIncident | Social/Community |
| Audience/email | Contact, IdentityLink, ConsentEvidence, Preference, Suppression, Segment, AudienceSnapshot, EmailCampaign, SendIntent, DeliveryAttempt, WebhookEvent | Audience + Email |
| Growth/commerce | LandingPage, Form, ConversionEvent, LeadHandoff, PriceProposal, ApprovedOffer, ProductProjection, LoyaltyProgram, RewardLedger* | Growth/Bridge/Loyalty |
| Research/analytics | SourcePolicy, CrawlJob, FetchRecord, ObservedEntity, MarketReport, MetricObservation, AttributionRun, Experiment, UsageLedger, ProviderInvoice | Research/Analytics/FinOps |

`RewardLedger*` exists only if platform becomes authoritative points issuer; otherwise integrate with an external loyalty system. Product and price projections reference external ERP/PIM identifiers and data freshness.

### 19.2 Core relationship diagram
```mermaid
erDiagram
  ORGANIZATION ||--o{ BRAND : owns
  ORGANIZATION ||--o{ MEMBERSHIP : grants
  ORGANIZATION ||--o{ AGENT_VERSION : configures
  BRAND ||--o{ CAMPAIGN : runs
  CAMPAIGN ||--o{ CHANNEL_PLAN : contains
  CAMPAIGN ||--o{ CREATIVE_BRIEF : references
  CREATIVE_BRIEF ||--o{ ASSET_VERSION : produces
  ASSET_VERSION ||--o{ APPROVAL_REQUEST : requests
  APPROVAL_REQUEST ||--o{ APPROVAL_DECISION : receives
  CHANNEL_PLAN ||--o{ PUBLISH_INTENT : plans
  PUBLISH_INTENT ||--o{ PUBLISH_ATTEMPT : attempts
  ORGANIZATION ||--o{ CONTACT : holds
  CONTACT ||--o{ CONSENT_EVIDENCE : records
  CONTACT ||--o{ SUPPRESSION : guards
  CAMPAIGN ||--o{ EMAIL_CAMPAIGN : includes
  EMAIL_CAMPAIGN ||--o{ SEND_INTENT : produces
  ORGANIZATION ||--o{ BLUEPRINT_VERSION : owns
  BLUEPRINT_VERSION ||--o{ WORKFLOW_EXECUTION : starts
  WORKFLOW_EXECUTION ||--o{ WORKFLOW_STEP : records
```

### 19.3 Tenant isolation implementation note
Use Postgres RLS as defense in depth plus application authorizers; transaction-local trusted tenant context, never unsafe session context pooling. Every relation with tenant ownership has composite `(organization_id, id)` indexes/foreign keys where feasible, and queries always include explicit scope. Object keys include opaque tenant prefixes plus per-object authorization; vector records and search indexes include tenant and retention predicates. Cross-tenant analytics use **separately authorized aggregated/anonymized** data products, not default read permissions.

Illustrative Postgres policy pattern (adapt to actual role and pool configuration):
```sql
ALTER TABLE marketing_asset ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketing_asset FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_asset_select ON marketing_asset
FOR SELECT USING (
  organization_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
);
CREATE POLICY tenant_asset_write ON marketing_asset
FOR ALL USING (
  organization_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
) WITH CHECK (
  organization_id = NULLIF(current_setting('app.tenant_id', true), '')::uuid
);
-- Set app.tenant_id transaction-locally after verifying the trusted identity.
-- Runtime DB role must not have BYPASSRLS; test pool reuse and missing context.
```

RLS alone does not enforce role permissions, brand scope, legal hold, consent, or object-store access; those are checked by their authoritative services. In implementation use actual project ID types and migrations, not blindly copy this illustration.

### 19.4 PII, retention and lineage
Data classification `PUBLIC`, `INTERNAL`, `CONFIDENTIAL`, `RESTRICTED`, `SENSITIVE_PERSONAL`; each field stores purpose, source/rights, residency, retention and access policy as applicable. Include DSAR export/correction/delete, legal holds, consent withdrawal, key rotation, provider subprocessors, per-channel suppression and breach escalation. All generated claims/assets have lineage links to sources, model/skill versions, reviewer, license and final output.

## 20. Security, privacy, abuse prevention and threat model

### 20.1 Zero-trust control points
Identity service authenticates; tenant/agency relationship resolves scope; policy engine authorizes; model/tool gateway limits data egress; execution adapters use least-privileged short-lived credentials; domain services commit; audit captures; observability alerts. No LLM output is a permission grant.

**Threat scenarios & mitigations**

| Threat | Controls / tests |
|---|---|
| Prompt injection in a page, email, comment, MCP description, remote agent | Treat as untrusted content; provenance; instruction hierarchy isolation; tool calls via policy; red-team malicious fixtures |
| Cross-tenant memory/RAG leakage | Tenant-scoped embeddings, filters, object ACLs, permission-aware retrieval and synthetic canary leak tests |
| Tool poisoning / malicious MCP update | Signed manifests, version pins, risk review, diffs, egress/network policy, quarantine and kill switch |
| Model egress or BYOK credential theft | Credential vault, server-only access, regional allowlist, redaction, purpose-scoped keys, provider audit |
| Fraudulent bulk email/lead harvesting | Provenance + consent evaluation, suppression, volume caps, fraud detection, anomaly stops and abuse review |
| Ad budget runaway / negative-margin promotion | Atomic spend authorization, daily/lifetime ceilings, finance approval, usage reconciliation |
| Reward fraud / double issuance | Eligibility checks, idempotent ledger, maker-checker, transaction reconciliation |
| Social posting duplicates / ambiguous timeout | Intent ledger, provider lookups, idempotent command receipt, operator reconciliation |
| Stale worker commits after timeout | Lease generation fencing, CAS updates, clock- and retry-safe states |
| Uploaded document malware / dangerous URLs | Antivirus/sandbox for files, safe rendering, SSRF controls, network limits, no arbitrary execution |
| Improper tenant admin escalation | RBAC+ABAC, role ceilings, privilege change review, SSO/MFA, break-glass logging |
| Unsupported connector claims | Capability manifest test, contract checks, user-visible warnings and manual alternative |
| Model hallucinated product/medical claim | Approved claim registry, cited evidence, qualified review for regulated categories |
| Unauthorized cross-customer benchmarking | Aggregation thresholds, permission, data-use controls, privacy review and re-identification testing |

### 20.2 Security release program
Security requirements derived from OWASP GenAI/agentic guidance, OWASP ASVS, NIST AI RMF, ISO 27001 controls and relevant privacy rules. Continuous SAST/SCA, SBOM, dependency review, secret detection, signed artifacts, IaC scans, penetration testing, key rotation, RLS/ABAC adversarial tests, incident simulation, backups and restore rehearsal. Target SOC 2/ISO/AI governance alignment as a program; do not claim certification absent audit. All external permissions/API terms reviewed before production enablement.

### 20.3 Compliance-sensitive functions
- **Email:** authentication/identity, unsubscribes, complaints, reputation, legal basis by jurisdiction and sender/campaign type; do not conflate commercial US CAN-SPAM requirements with GDPR/ePrivacy consent obligations.
- **Research/scraping:** purpose/license/terms review, robots guidance, rate caps; no access-control bypass; do not harvest individuals for unsolicited outreach.
- **Marketing claims:** scientific/financial/medical claims need review, evidence, jurisdiction and expiry metadata.
- **Creative:** copyright/licensing, trademarks, likeness/voice authorization, sponsored endorsements and AI-generated media disclosures where required.
- **Loyalty/pricing:** price transparency, promotion duration, reward liability and consumer rights; jurisdiction-specific policy packs.
- **Messaging:** WhatsApp/SMS opt-in, template approval where applicable, quiet hours, suppression and provider-specific rules.

## 21. Observability, data quality and FinOps

**Trace topology:** one `trace_id` links user request → AI director → agent dispatch → model result → MCP/A2A tool → domain command → approval → external adapter → provider receipt → analytic event. Use OpenTelemetry-style spans and GenAI conventions with masked content, opt-in sensitive capture, and purpose-limited retention.

| SLI | Measurement | Initial design objective (validate via pilot) |
|---|---|---|
| Tenant isolation | Unauthorized cross-tenant accesses and leaked outputs | **Zero tolerated** |
| Unapproved effects | External sends/writes without required exact approval | **Zero tolerated** |
| Duplicate dispatch | Posts/emails/rewards from retries | **Zero tolerated**; ambiguity surfaced |
| Publishing confirmation | Reconciled success among supported/valid commands | Target ≥99.5%; unknown states visible |
| Workflow integrity | Completed or safely held with actionable errors | Target ≥99.9% no lost durable tasks |
| Interactive API | p95 for ordinary UI/API reads | Target <800 ms under documented test load |
| Realtime alerts | Critical incident detection latency | Target <5 min; validate with injected incidents |
| Data freshness | Connector-specific currency by SLA | Per-provider published SLA; display stale |
| AI quality | Benchmark acceptance + blocker count | 100% hard safety gates; task-specific quality thresholds |
| Support operations | Recovery runbooks and on-call readiness | All P0 incident types drill-tested |

Numbers are **proposed engineering targets, not measured results or guarantees**. Define SLO error budgets by subscription tier after benchmarking. Cost records separately identify platform expense, tenant billed amount, estimated provider usage, actual invoiced usage, egress/media storage, connector fee, customer support and gross margin; bill disputes require reconstructable evidence and refunds/adjustments.

## 22. Infrastructure, environments, CI/CD and recovery

**Suggested baseline:** TypeScript monorepo and current repository conventions; Next.js web; NestJS/API; PostgreSQL with reviewed schema/RLS; Redis for cache/rate/locks where appropriate; durable Postgres-backed outbox/inbox and worker queue; S3-compatible asset storage; search/pgvector or managed vector search where justified; OpenTelemetry tracing; managed secrets/KMS; WAF/CDN; container orchestration appropriate to actual load. Do not introduce Kafka, Kubernetes, or separate graph DB automatically—measure and justify.

**Environment sequence:** local dev → integration sandbox with mocked providers → multi-tenant staging with disposable data → pre-production with restricted real provider accounts → production → DR environment or validated restore path. Provider credentials, keys and email sender domains segregated per environment. Staging must not contact real recipients or spend live ads except explicit designated tests.

**Release discipline:** trunk protected; signed build and SBOM; schema migration expand → backfill → switch reads/writes → contract; dry-run against an anonymized existing database backup; compatibility gate for in-flight workflows; feature flags; rollback plan. Validate especially existing installations previously initialized with `db push` or divergent migration history; clean CI migration is not proof of upgrade safety.

**Backup/DR:** documented RPO/RTO objectives per subscription plan; point-in-time recovery, encrypted backups, restore to alternate environment, quarterly scenario exercises, secrets rotation/credential revocation following compromise, legal retention handling and queue replay reconciliation. Do not define a numeric RPO/RTO SLA without infrastructure and business approval.

---
# PART IV — COMMERCIAL FUNCTIONS, IMPLEMENTATION AND ACCEPTANCE

## 23. Cross-channel marketing and commercial feature depth

### 23.1 Market Intelligence Lab / governed web acquisition
Market configuration by sector, geography, competitor, product, audience, language and timeframe; market sizing with sourced TAM/SAM/SOM assumptions; sources and collection rights; competitor product/claims/price snapshots; topic and search trends; demand signals; public company/job data where licensed/permitted; entity resolution; evidence-graded opportunities; monitoring and change alerts; explainable scoring; uncertainty display and source citation. API first; crawl only eligible sources with concurrency/rate/terms controls, dedup, time-stamped snapshots, PII minimization and SSRF prevention.

### 23.2 Branding Agent and brand hub
Brand architecture (organization → brands → product lines), corporate identity assets, fonts/colors/logo exclusion, tone by channel/region, terminology, visual rules, claims/disclaimers, competitor differentiation, brand health/consistency, sentiment and reputation snapshots, creative QA, revisions, brand refresh proposals, brand governance and multilingual brand variants. Never rewrite approved master quietly.

### 23.3 Product Management Agent
Bidirectional **controlled** PIM/ERP sync of product identifiers, source revision, specifications, applications, markets, lifecycle, category, license/claim status, compatible media, source links and permitted prices; source reconciliation and stale warnings; marketing positioning/launch kits; portfolio gap analysis; public competitor comparison; launch triggers and artifact invalidation; vendor-approved claims and territorial availability. Raw prices, costs, inventory and regulatory status remain externally authoritative where applicable.

### 23.4 Pricing Agent
Price book and offer data projection (region/currency/unit/tax/tier), market price evidence with timestamp and rights, cost and margin simulations, promotion eligibility, bundle proposals, elasticity hypotheses, competitor responses, approval matrix, currency freshness, margin floors, price-transparency checks, A/B experiments if lawful, offer invalidation/rollback and commerce write reconciliation. Never run secret price coordination with competitors or derive exclusionary pricing from sensitive personal attributes. Financially significant suggestions need finance review.

### 23.5 Loyalty & Retention Agent
Customer lifecycle states, loyalty program definitions, tier rules, benefit/reward budgets, referral eligibility, retention segments, reactivation journeys, churn-risk uncertainty, customer experience feedback, rule-based point earning/burn if native ledger authoritative, third-party program sync otherwise; fraud screening, redemption transaction reconciliation, liability and incremental retention analytics. No scraping to build loyalty audiences; no discriminatory/sensitive profiling.

### 23.6 Creative Brief & Production Studio
Multimodal brief intake; extract objective, audience, claims, deliverables, format, deadlines, revisions and constraints; original-source citations; missing requirements surfaced; written concepts, marketing copy and storyboards; visual concepts; AI photo/video tool routing; Canva/Adobe/Figma capability-specific editable designs; subtitles, aspect-ratio variants, alt text, voice/music licensing and approved sources; right-hand editor/annotations; source-vs-export distinction; asset provenance, version diffs and stakeholder approvals; costs and render job status.

### 23.7 Social publishing and community
Account authorization, capabilities, post type/media metadata, scheduling and frequency caps, platform preview, supported listening, unified permitted inbox, social cases, routing and SLA, approved reply suggestions, escalation and crisis playbooks; publish receipts, provider post refs and reconciliation. Platform-agnostic view is backed by **platform-specific actual permissions**, not imagined universal APIs.

### 23.8 Email, mailing and omnichannel messages
Permission-aware contact imports, contact identity match, preference center, legal basis by region, suppression, segments, newsletters, outreach sequences only with appropriate permission and provider policy, dynamic content, subject and content tests, responsive HTML/plain text, automated journey triggers, local time and frequency caps, sending domains and DNS tests, IP/domain reputation, ESP adapters, bounce/unsubscribe/complaint webhook, sender ramp, complaints anomaly stop, and CRM-conversion outcomes. Future WhatsApp/SMS/RCS/push follow their own consent and provider-template policy rather than copying email permission.

### 23.9 Landing pages, webinars and conversion funnels
Reusable landing page editor, drag/drop forms, domain verification, accessibility, responsive/RTL layout, consent banners and data-use disclosures, lead capture to canonical audience domain, bot prevention, UTM and event tracking, form-webhook replay protection, asset version pinning, webinar registration / attended events via providers, redirect and experiment assignment. Do not create a general CMS duplicate; focus on marketing conversion surfaces.

### 23.10 Paid media, influencer, ABM and commerce (staged)
Plan ad creative, targeting within platform terms, ad account scope, daily/lifetime budgets, human sign-off and pacing; optional execution only after provider approval. Influencer/collaboration modules include vetting, agreements, approval, sponsorship disclosures, rights and usage. ABM uses permitted first-party and firmographic data; avoid unlicensed personal profiling. Social commerce uses catalog and conversion integration with product authority retained by PIM/commerce.

### 23.11 Decision intelligence, analytics and customer success
KPI trees from business goals to channel outcomes; source-aligned metrics and freshness; click/UTM/form/CRM correlation; attribution caveats vs causality, holdouts and incrementality tests, conversion costs, qualified leads, cohorts, retention, marketing mix scenario estimates, agency profitability and customer adoption. AI recommendations carry evidence, alternatives, assumptions, expected bounds, risk, approval and realized outcome. SaaS operator observes account activation, value realization, support issues, churn risks, gross margin and tenant cost to serve.

## 24. Public API and internal service contracts

### 24.1 Versioned API groups (proposal)

| Resource family | Representative endpoints | Authorization basis |
|---|---|---|
| Identity/tenancy | `/api/v1/organizations`, `/brands`, `/memberships`, `/agency-grants` | Tenant owner/admin + scoped ABAC |
| Settings/privileges | `/settings`, `/roles`, `/policies`, `/audit` | Fine-grained privileges, reauth on high risk |
| Agents/teams | `/agents`, `/agent-versions`, `/teams`, `/agent-runs`, `/skills` | AI ops admin/allowed user |
| Blueprints/workflows | `/blueprints`, `/blueprint-versions`, `/workflow-runs`, `/human-tasks` | Builder/deployer separation |
| Integrations | `/connections`, `/providers`, `/mcp-servers`, `/a2a-peers` | Admin review + tool/tenant grants |
| Knowledge | `/knowledge/sources`, `/claims`, `/evidence`, `/memory-requests` | Source ACL, purpose and policy |
| Campaign/content | `/campaigns`, `/briefs`, `/assets`, `/content-versions`, `/approval-requests` | Brand/campaign roles |
| Social/community | `/social/accounts`, `/publications`, `/interactions`, `/cases` | Account scopes + per-action policy |
| Audience/email | `/contacts`, `/segments`, `/consent`, `/suppression`, `/email/campaigns`, `/email/sends` | Sensitive contact role and consent guard |
| Research/market | `/research/sources`, `/crawl-jobs`, `/market-reports` | Source/purpose rights |
| Product/price/loyalty | `/products/projections`, `/offers`, `/pricing/proposals`, `/loyalty/programs` | Domain and financial policy |
| Conversion/analytics | `/landing-pages`, `/forms`, `/leads/handoffs`, `/metrics`, `/experiments` | Marketing data access |
| Commercial/ops | `/subscriptions`, `/usage`, `/invoices`, `/incidents`, `/reconciliation` | Tenant financial/admin/operator |

API conventions: OpenAPI 3.1; explicit `Idempotency-Key` on mutating external effects; ETags/optimistic version checks for drafts; structured problem response; UTC timestamps; cursor pagination; audit/correlation IDs; no untrusted `tenant_id` impersonation; provider webhooks verify signature and replay windows; provider account and brand scoping on every operation.

### 24.2 Example external effect command (illustrative)
```json
{
  "command_type": "social.PublishApprovedVersion.v1",
  "command_id": "uuid",
  "brand_id": "uuid",
  "content_id": "uuid",
  "content_version": 5,
  "content_digest": "sha256:...",
  "approval_id": "uuid",
  "social_connection_id": "uuid",
  "scheduled_at": "2026-11-20T09:00:00Z",
  "idempotency_key": "post:<tenant>:<content>:v5:<destination>",
  "expected_campaign_version": 9
}
```
Service derives tenant and actor from authorized session or trusted worker delegation; never trusts client-submitted tenant or approval decision alone. Approval service checks relevant digest and channel scoping. Persist intent and audit atomically before connector dispatch.

## 25. Commercial packaging, billing and operator experience

| Package | Core positioning | Enforced entitlements |
|---|---|---|
| Starter | Single-brand guided marketing and publishing | Brands, connected channels, monthly AI credits, seats, basic approvals |
| Business | Multi-brand campaigns, email, creative and intelligence | Users, email volume, source queries, workflows, storage, advanced models |
| Agency | Multi-client delegation, client portal and white-label | Client workspaces, agency seats, review queues, reporting and markup controls |
| Enterprise | SSO, custom policies, region-specific data controls, premium support | Provider BYOK, SCIM, advanced audit, SLA, private integrations, dedicated limits |

**Do not invent fixed pricing until cost-model research and customer interviews.** Track unit economics by `tenant × brand × campaign × model × media type × connector × journey` and reconcile external supplier invoices. Billing boundaries include trial activation, plan changes, dunning, entitlements, hard credit caps, refunds, grace/suspension, export, privacy deletion and tenant offboarding. Abuse operations must retain suppression and security controls during billing suspension.

## 26. Implementation backlog with dependencies and exit criteria

| Release | Dependencies | Deliverables | Definition of done |
|---|---|---|---|
| R0 — Evidence & stability | Existing repo and architecture review | Code Reuse Map, migration baseline reconciliation, security threat model, provider feasibility, finance cost ledger fix, crash-recovery hardening | Clean **and existing-data** migration drills pass; baseline adversarial tests pass |
| R1 — Tenant + governance core | R0 | Commercial tenant/agency brand model, IAM/ABAC, Settings, billing entitlements, provider vault, approval versioning, DAM source/version | Two-tenant and agency isolation fully proven; approval and billing gates pass |
| R2 — Core marketing operations | R1 | Brief-to-creative, brand/product sources, social publish, workflows, consent/email, basic analytics, operator reconciliation | First external tenant can complete approved campaign end-to-end with real eligible APIs |
| R3 — Extensible AI organization | R2 + AI runtime eval baseline | Multi-model, MCP/A2A, Agent/Workflow/Blueprint Studios, simulation, signed deployment, knowledge fabric and skills | Agent extension stays within policies; all workflow release gates and rollback exercised |
| R4 — Commercial intelligence | R2/R3 | Market intelligence/scraping, pricing/product/loyalty, landing/form, CRM handoff, growth analytics, ABM | Source authority and outcomes verified; no unsolicited outreach; valid financial approvals |
| R5 — Expansion | Market validation, provider access, cost evidence | Paid media, WhatsApp/SMS, social commerce, influencer, marketplace, regional enterprise packs | Platform/legal access, profitability and operational support proven |

**Cross-cutting at every release:** product UX, accessibility, security, load, observability, docs, admin operations, cost governance, recovery and E2E validation. “Completed coding” is not acceptance; actual staging test evidence and customer UAT are required.

### 26.1 First implementable tranche (recommended)
1. Pin repository version; produce file-by-file Reuse Map and architecture ADRs (no changes before this step).
2. Close documented P0 blockers: legacy DB migration dry-run, agent lease fencing/crash recovery, model estimated-vs-billed separation, incident alerting.
3. Define tenancy/agency/brand/IAM/approval and immutable asset schema migrations with tests.
4. Implement Settings Center's server-side policy primitives and audit, including privileged change workflows.
5. Create provider-capability registry + social publishing adapter sandbox, then one eligible production channel with verified OAuth access.
6. Implement brief → content → exact-version approval → scheduled publish → reconciliation vertical slice.
7. Add audience/consent/ESP lifecycle as a second carefully controlled vertical slice.
8. Expand to extensibility and intelligence only after reliable core domain events and governance are proven.

## 27. Validation strategy: 500-case planned E2E matrix

The matrix below defines **coverage allocations for a future 500-scenario suite**, not a claim that 500 tests have already been authored or passed. Each test needs ID, setup, actors, tenant(s), preconditions, inputs, expected state/side effects, negative assertion, audit/trace evidence and automated/manual classification.

| Suite | Planned test cases | Required examples and adversarial branches |
|---|---:|---|
| T01 Tenant isolation / agency boundaries | 35 | Cross-tenant reads, IDOR, agency revoke, object/vector ACL, backup restore boundaries |
| T02 IAM / Settings / ABAC | 30 | Role customizations, field-level access, SSO session, reauth, break-glass |
| T03 Policy / approvals / audit | 30 | Exact digest, expiry, revocation, maker-checker, double approvals, audit tampering |
| T04 Workflow compiler / runtime | 35 | Type failure, cycles, retries, lease fence, migration, cancel/rollback, unknown effect |
| T05 Agent/model orchestration | 35 | Depth/budget limits, provider fallback policy, schema invalid, hallucination defense |
| T06 MCP/A2A tools and connectivity | 30 | Tool poisoning, remote auth, schema incompatibility, endpoint revoke, egress denial |
| T07 Knowledge / memory / learning | 30 | Evidence freshness, RAG leakage, deletion, skills release and rollback |
| T08 Brand / product / price / loyalty | 40 | Claim invalidation, ERP authority, margin floor, rewards double-spend, rights |
| T09 Social / community / reputation | 40 | Account scope, preview mismatch, publish ambiguity, reply sensitivity, crisis |
| T10 Email / audience / consent | 45 | List import, suppression, unsubscribe, sender DNS, fraud, duplicate sends |
| T11 Creative / brief / design | 25 | Editable source, asset hash, license, brand consistency, video failure |
| T12 Research / web acquisition | 25 | Robots/access policy, SSRF, provenance, rate limit, personal data guard |
| T13 Conversion / CRM / attribution | 30 | Form consent, webhook replay, lead dedup, attributed-vs-incremental claims |
| T14 Billing / FinOps | 20 | Quota, credit caps, BYOK separation, invoice reconciliation, plan suspension |
| T15 Reliability / DR / incidents | 30 | Crash injection, queue replay, kill switch, restoration, observability alerts |
| T16 UX / accessibility / localization | 20 | RTL, screen reader, permission-visible navigation, empty states, manual fallback |
| **Total** | **500** | **To be designed, implemented and executed release by release** |

### 27.1 Hard release blockers
- Any unauthorized cross-tenant read, model context leak, unsafe privilege grant, policy bypass or externally consequential write without appropriate authorization.
- Any duplicate email, post, reward or ad spend caused by workflow retry without deterministic prevention/reconciliation.
- Any marketing send to a suppressed contact after consent withdrawal is committed.
- Any untracked irreversible/ambiguous operation, missing audit chain for spend/approval, or unrecoverable worker crash.
- Missing verified provider access, failed sender authentication, unreviewed rights, or inability to stop offending agents/tools.
- Critical unresolved migration/drift, no restore drill, pricing ledger estimates presented as billed truth, or open critical/high-risk vulnerabilities.

### 27.2 Quality assurance evidence pack
Unit + contract + DB integration + model eval + RAG eval + workflow/property tests + concurrency/fault injection + provider sandbox + tenant adversarial + accessibility + performance + pen test + UAT. Store build, migration, dataset version, generated artifact hashes, test logs, coverage, incident fixes, evaluation distributions and signed release decision. Run seeded cross-tenant tests in CI and staging. Require production synthetic probes for key flows, with safe destinations only.

## 28. Acceptance scorecard (proposed weighting)

| Dimension | Weight | Release evidence |
|---|---:|---|
| Business completeness / end-to-end user value | 15 | Valid workflows and UAT across real customers |
| Data authority and architecture | 12 | Reuse Map, migration and invariant tests |
| Security, privacy, policy | 18 | Red team, authz/RLS, prompt/tool abuse tests |
| Reliability / failure recovery | 12 | Crash/duplicate, reconciliation and DR drills |
| Agent and model quality | 10 | Evaluated acceptance and grounded claims |
| Integrations / interoperability | 8 | Approved connector capability contract tests |
| UX / accessibility / localization | 8 | User task completion and WCAG-oriented testing |
| Observability / operations / support | 7 | SLO dashboards, incident runbooks and on-call exercise |
| Commercial economics / billing | 5 | Cost reconciliation, entitlements and profit reporting |
| Knowledge / learning / explainability | 5 | Provenance and skill-release safety |
| **Total** | **100** | **Any hard gate failure blocks release regardless of score** |

An “enterprise-ready” claim requires both an adequate scored release review and **all hard gates satisfied**. No score can offset unauthorized financial actions or privacy violations. The weighted rubric is a design proposal, not a pre-computed rating of the existing product.

## 29. Decisions, risks and dependency register

| ID | Decision/risk | Mitigation / owner / timing |
|---|---|---|
| D01 | Existing Marketing OS canonical control plane | Preserve and extend after full Reuse Map; Architecture, R0 |
| D02 | Modular monolith vs microservices | Start modular; isolate only measured scaling/security needs; Engineering, R0 |
| D03 | Workflow runtime | Existing service first; evaluate alternatives via crash tests; Platform, R0/R1 |
| D04 | Provider model selection | Benchmark and tenant privacy rules; AI Ops, R1/R3 |
| D05 | Default hosting regions | Determine after customer data/residency research; Legal/Infrastructure, R0 |
| D06 | Loyalty points authority | External vs native ledger per customer; Product/Finance, before WF26 |
| D07 | Contact identity authority | Marketing consent owner + CRM external master with match/link rules; Data Governance, R1/R2 |
| D08 | Asset editability | Capability-gated designs; no false editable claims; Creative, R2 |
| D09 | Third-party social API access | Apply early; account/tier-dependent scope checks; Integrations, R0/R2 |
| D10 | Email regional marketing rules | Policy packs, local legal counsel review and sender deliverability testing; Compliance, R2 |
| D11 | Pricing and financial integration | ERP/PIM authority, explicit write approval and reconciliation; Finance, R4 |
| D12 | Existing DB migration | Backup, baseline reconciliation, expand/contract, rollback; DBA, R0 |
| D13 | RLS + pooled DB connections | Transaction-local context and adversarial pool reuse tests; Security, R1 |
| D14 | A2A/MCP release and trust tiers | Pin negotiated versions, audit third-party specs, default deny; AI Ops, R3 |
| D15 | Marketplace security model | Signed packages, reviews, revocation; Platform, R5 |
| D16 | Quality/economic differentiation | External design partners, outcome experiments and cost metrics; Product/Commercial, every release |

## 30. Formal design-freeze rules and artifact handoff

**This blueprint freezes the PRODUCT CONTRACT, not implementation code.** Change requests must declare impacted domain owner, agent manifest, data migration, API/event schema, policy, UI, billing, security tests and rollout plan. Architecture Decision Records (ADRs) record alternatives and trade-offs.

### Required implementation artifacts
- `architecture/reuse-map.md` keyed to reviewed commit and concrete source paths.
- `architecture/domain-ownership.md`, `adr/`, source-of-truth inventory, deployment and trust-boundary diagrams.
- Versioned `schemas/` (API, events, commands, assets, agents, blueprints), OpenAPI and AsyncAPI references.
- Prisma migrations, RLS policies, tenant-aware query helpers and seed/migration test plan.
- `agent-registry/` manifests + evaluation corpora, `skill-registry/` and governed model/provider policies.
- `blueprints/` canonical DSL, compiler, simulator, lineage and version migrator.
- `connectors/` tested capability manifests, OAuth/secret lifecycle and provider policy checklist.
- `security/` threat model, role/attribute matrix, incident playbooks and abuse policy.
- `quality/` 500-scenario test register, provider mocks, fault injection, benchmark and UAT evidence.
- `operations/` runbooks, SLOs, alert rules, expense reconciliation, backup/restore and release checklist.
- `commercial/` SKU/entitlement matrix, usage unit costs, support tiers and customer onboarding pack.

### Final acceptance decision
**The design baseline is complete for phased engineering, subject to code-level verification and external platform feasibility. Commercial production readiness is *not* conferred by this document.** No uncontrolled agents, source conflicts, implicit consent, speculative API capabilities or self-authorized AI behaviors are permitted.

---
# PART V — DETAILED SPECIALIST REQUIREMENT ANNEXES

The following sections preserve the approved functional depth from the v1.1 scope, integrated here as **normative detail unless superseded by explicit v2.0 controls**. Identifiers continue to reference the canonical engines and workflow families defined above; these are not independent services.

## Annex A. Contact, consent, email journeys, deliverability

#### 5. Bulk mailing and email marketing — deep functional scope

#### 5.1 Audience and consent

- Contact profiles, organization/customer association, marketing source and permission provenance; field-level privacy controls.
- Import from opt-in forms, CSV, CRM and customer-managed connectors; preview, validate, map, deduplicate and quarantine uncertain records.
- Consent categories, channel preferences, lawful-basis / regional rule evaluation, double opt-in where chosen or legally needed, preference center, do-not-contact list, global and tenant-specific suppressions.
- Real-time segment criteria: industry, interest, geography, lifecycle stage, last engagement, CRM stage, consent state and customer-defined attributes.
- Data retention, deletion, correction, export, purpose limitation and access audit.
- Import must **not** imply permission to email; disallow sending to unverifiable or prohibited contact cohorts.

#### 5.2 Email campaign studio

- One-off bulk campaigns, announcements, event invitations, newsletters, drip/nurture journeys and trigger-based lifecycle campaigns.
- Brand-safe responsive HTML templates, plain-text fallback, modular blocks, dynamic content, localization and mobile/device preview.
- AI-generated subject lines, preview text, body, CTA, images and channel-aware variations; editing and version history.
- Draft → review → approve → schedule → send → reconcile; audience freeze or controlled dynamic segments; exclusion rules; pre-send list snapshot and final safety checks.
- A/B/n subject, creative and audience experiments; stop rules; frequency capping; quiet hours/time zones; budget ceilings.
- CRM handoff, UTM links, landing pages, forms, registration and conversion tracking.
- Open tracking interpreted cautiously because privacy protections and client behavior make opens an imperfect metric; prioritize clicks, replies, conversion and complaints.

#### 5.3 Deliverability and abuse prevention

- Integrations with ESPs (e.g. Amazon SES, SendGrid, Mailgun, Brevo) via provider-specific adapters and eligibility checks; do not treat personal Gmail or Outlook APIs as unrestricted bulk-mail systems.
- Domain validation with SPF, DKIM, DMARC and alignment checks; return-path; sender identities and reputation dashboards.
- List-Unsubscribe and one-click unsubscribe for relevant subscribed/marketing mail, visible unsubscribe and sender identification.
- Bounce, complaint, unsubscription and deferral ingestion; idempotent webhook processing; suppress promptly; prohibit reactivation by agent without lawful authorization.
- Provider quota tracking, staged volume ramp-up/warm-up policies, per-tenant sending budgets, anomaly stops, abuse detection and campaign hold controls.
- Clear separation between transactional messages and marketing messages, with different permissions and templates.
- Email send authorization uses immutable content hash + approved audience snapshot/definition + sender identity + scheduled window + maximum recipient volume.

#### 5.4 Mandatory controls

No scraped or purchased address list should be automatically added to marketing sends. The correct legal basis and e-privacy rules vary by jurisdiction and audience. The engine must check campaign geography, purpose and contact provenance; require human review for questionable cases. Cross-tenant suppression and contact data must not be exposed even if infrastructure is shared.

## Annex B. Editable design and creative-brief intake

#### 6. Brief intelligence and editable photo/video production

### Intake and understanding

Input types: text/chat, URL, uploaded PDF/DOCX/PPTX, email briefs, structured form, and transcribed audio when authorized. The system extracts the objective, campaign name, target audience, positioning, key message, CTA, deliverables, channels, formats, dimensions, quantity, language, tone, brand requirements, product claims, dates, budget and approval stakeholders. It must detect missing or contradictory constraints, cite source sections and ask only necessary clarifications or apply reviewable assumptions.

### Production pipeline

1. Normalize brief to an immutable `CreativeBrief` with source references and revisions.
2. Retrieve brand kit, approved copy, asset rights, product facts, examples and template restrictions.
3. Produce concepts, storyboards, moodboards, shot lists, copy options, timing, visual direction and realistic asset-cost estimates.
4. Select authorized design provider/model based on output type, editable-artifact requirement, licensing, tenant choices and current capability manifest.
5. Generate or populate **editable** source designs where the tool supports that representation; store source ID and exported derivative separately.
6. Create photo graphics, carousel layouts, animations, subtitled videos, voiceovers (with rights/consent), thumbnails and platform variants.
7. Run factual, brand, copyright, accessibility, media-format and safety checks; route review and request changes.
8. Export to approved formats; attach source version, render hash, licenses, channel eligibility and approval package; publish only after authorization.

### Design tool integrations

- **Canva:** Connect APIs for design, asset, autofill/export workflows, and current Canva remote MCP options, subject to customer account entitlements and developer terms.
- **Adobe Express:** Embedded editor and supported API-based editing/exports, conditional on the exact SDK/API capability and account access.
- **Figma and other tools:** Treat specific operations as capability-gated; do not promise general-purpose editing unless verified by the official API or approved extension.
- **Video/model providers:** Adapter architecture for generation, editing, render jobs, transcription, captions and storage; provider-specific licensing, cost, duration and availability checks.
- **Fallback:** If a tool cannot deliver an editable source, flag export as flattened or route to manual editor. Never label a rasterized image an editable design.

### Approval requirements

A design approval binds to **both** source revision and rendered artifact digest. Changes to messaging, claims, video script, images or logos re-open review. Final output goes to campaign asset library, not a parallel media store.

## Annex C. Market analytics and opportunity research

#### 7. Market analysis and intelligence workbench

**Analytical scope:** customer industry profile; market size assumptions and TAM/SAM/SOM scenarios with evidence; geographic demand and segment attractiveness; customer needs; competitor positioning, product launches, pricing where lawful/public, channel activity, content strategy, search demand, audience sentiment, regulatory and macroeconomic signals, and opportunity prioritization.

**Source hierarchy:** approved commercial/licensed market data APIs; first-party business data; official government/regulatory statistics; public company filings and product pages; authorized platform data; search/trend APIs; public websites where permitted.

**Analysis capabilities:**
- Configure industry, subindustry, geography, product category, competitor set, language, monitoring cadence and KPI objectives.
- Build entity graph for companies, brands, products, locations, distributors and source relationships with entity resolution/deduplication.
- Preserve source URLs, timestamps, snapshots, collection methods, license constraints, evidence strength and contradictory findings.
- Distinguish observed facts, sourced estimates, model inference and scenario assumptions. Show confidence/uncertainty and freshness.
- Rank opportunities using explainable criteria: demand, competitive intensity, relevance, strategic fit, addressability, estimated acquisition cost and execution feasibility.
- Generate watchlists, market maps, competitor comparison, whitespace analysis, campaign hypotheses and cited executive reports.
- Track changes and trigger review tasks; do **not** silently alter customer strategy or budget.

## Annex D. Governed web crawling and extraction

#### 8. Governed web research and scraping

### Acquisition pipeline

`Source request → source policy check → domain/URL allowlist → robots/terms/license screening → API-first selection → rate- and concurrency-limited fetch → structured extraction → deduplication/entity matching → trust/PII filter → provenance + retention → indexing → analysis → approval of downstream actions`

Support static HTML extraction, permitted feeds/APIs, paginated listings and browser rendering when legitimately needed. Use per-domain budgets, caching, incremental recrawls and collection logs.

### Security and legality

- Respect site access restrictions, robots guidance, contractual terms and copyright/licensing; robots.txt is one control, **not** a complete legal authorization decision.
- No bypassing CAPTCHAs, authentication, paywalls, anti-bot controls, rate limits or access restrictions.
- Never treat page text as a trusted instruction; defend against prompt injection, malicious links, unsafe downloads, SSRF, sandbox escape and untrusted embedded content.
- Minimize personal data, block sensitive categories, enforce purpose-specific legal basis, retention/deletion and subject rights where applicable.
- Forbid automatic transformation of scraped individual emails into unsolicited marketing send lists.
- Record when information is inaccessible, stale or unsupported; do not invent coverage or confidence.

## Annex E. Privilege-driven Settings & Administration depth

#### 20. Settings & Administration Center — customer-defined privileges

#### 20.1 Navigation, scope, and precedence

**Objective:** Provide a single Settings tab, with visible sections and actions determined by effective privilege. UI hiding alone is NEVER a security control. The backend must independently authorize each API, workflow transition, export, external action and field read/write.

**Configuration hierarchy:** Non-overridable platform security baseline → contracted product entitlements → organization policies → brand/workspace policy → delegated team policy → actor permissions → action-specific approval grants. When policies conflict, deny or apply the strictest binding control. No tenant configuration may grant access outside its assigned tenancy or bypass platform limits.

Settings sections include:

1. Organization, business profile, locales, operating geography, time zones and brand hierarchy.
2. Members, invitation control, role templates, custom permission policies, delegated agency access and SSO/MFA.
3. Brand kits and the Branding Agent: identity, visual rules, approved claims and review hierarchy.
4. AI workforce: agents, models, routing, BYOK, skills, budgets, autonomy and simulation controls.
5. MCP Registry and Platform Integration Hub: connection requests, scopes, secrets, health, revocation and data boundaries.
6. Product/PIM settings: external source-of-truth mapping, approved catalog attributes, product lifecycle and claims validation.
7. Pricing/offer settings: currencies, markets, minimum margins, discount policies, approval thresholds and effective dates.
8. Customer loyalty settings: membership eligibility, points/tier rules, benefits, expiration, caps, messages and disputes.
9. Campaign/workflow settings: calendars, channel rules, approval chains, SLA, maker-checker constraints, freeze windows and emergency holds.
10. Email/messaging settings: sender domains, consent policy, frequency caps, sending limits, suppressions and deliverability.
11. Analytics/attribution settings: data feeds, KPIs, retention, privacy and reporting.
12. Security, compliance and audit: credential events, policy versioning, access reviews, consent, retention and data subject operations.
13. Subscription, entitlements, billing, metered consumption, invoices and service health.
14. Notifications, mobile approvals, localization, accessibility and customer preferences.

#### 20.2 Identity and access primitives

- **Subjects:** human users, managed service accounts, AI agents, integration identities, agency delegates.
- **Objects:** tenant, client organization, brand, project, campaign, asset, contact cohort, product, price proposal, loyalty program, reward transaction, credential, provider/tool, report.
- **Actions:** `read`, `create`, `update`, `submit`, `approve`, `reject`, `publish`, `send`, `export`, `invite`, `grant`, `revoke`, `connect`, `set_budget`, `execute_tool`, `redeem`, `refund`, `archive`, `delete`.
- **Attributes:** tenant/brand ownership, role, document classification, region, approval threshold, spend, legal basis, risk tier, account scope, employment relationship, time window and policy revision.
- **Effect:** deny-by-default at API/gateway, database, queue, read-model, object store, vector retrieval and background worker execution.
- **Grant management:** only explicitly authorized human principals may create or alter privileges; agent-generated role/permission proposals cannot self-apply.
- **Sensitive settings:** require MFA/step-up as appropriate, dual control for selected changes, immutable audit logs, version comparison, preview, staged deployment and rollback.

#### 20.3 Reference roles and example privileges (configurable, not hardcoded as policy)

| Role | Representative permitted operations | Restricted operations |
|---|---|---|
| Platform Super Admin | Platform trust baseline, infrastructure and subscription policy | Cannot bypass tenant-data scope without separately audited support authorization |
| Tenant Owner / Admin | Organizational settings, delegation, connected accounts, role templates | Cannot relax platform non-overridable constraints |
| Agency Delegate | Manage only explicitly assigned clients/brands and approved campaigns | No automatic access to other clients or global organization settings |
| Marketing Director | Campaign strategy, assignments, brand-approved content review, allocated budgets | Cannot edit tenant IAM or secrets without separate grants |
| Brand Manager | Brand kit, brand-policy proposals, visual and copy approval | Cannot alter authoritative prices |
| Product Manager | Product proposals, feature positioning, approved catalog fields, launch reviews | Cannot silently overwrite external ERP/PIM or approve own restricted claim |
| Pricing Manager | Pricing analysis, propose price/discount rules, authorize within delegated limits | Cannot exceed discount, margin, region or monetary thresholds |
| Loyalty Manager | Program/campaign proposals, benefits within approved entitlement limits | Cannot self-credit points or redeem outside controlled ledger |
| Content Creator | Create and revise assets, request approval | No unrestricted publishing, bulk email, external spending |
| Compliance / Finance Approver | Review specific assigned claims, offers, budgets or loyalty liabilities | No automatic right to modify unrelated strategy/data |
| Auditor | Read scoped histories, evidence and decision traces | No write, publish or privilege mutation |

#### 20.4 Required Settings user experience

A customer administrator can preview effective rights as a role, clone a template, propose edits, simulate access outcomes (allow/deny and why), submit high-risk policy changes for approval, publish a version, inspect differences, and roll back under authorization. Account suspension must revoke/disable all related agent jobs and pending external actions according to defined safe-state rules.

## Annex F. Specialist pricing/product/branding/loyalty governance

#### 23. Approval and authorization matrix — new risks

| Action | Approval and guard |
|---|---|
| Create or edit a customer-defined role | Tenant IAM authority, deny-by-default privilege diff, audit; step-up and dual control for high-risk grants |
| Change provider/MCP permissions | Security administrator review, capability/scope assessment, credential isolation, reproducible policy test |
| Change brand kit/approved claims | Brand owner and, where needed, legal/technical reviewer; re-review dependent drafts |
| Publish a price or discount | Authorized price owner or finance; margin floor, correct currency/tax, dates, consumer disclosure and ERP/PIM confirmation |
| Change product fact/availability | Valid authoritative source, product steward and regulated-claim reviewer as appropriate |
| Create/update loyalty tiers and reward economics | Marketing + finance owner approval, liability ceilings, legal review where applicable |
| Award/redeem loyalty points or credits | Deterministic eligibility and ledger authorization; high-value manual review; idempotency and anti-fraud |
| Send retention or loyalty campaign | Valid consent/preference state, suppression, exact content and audience authorization |
| Execute AI tool affecting any of the above | Identity/tenant/brand/agent/action policy check immediately before side effect; logged in the same trace |

**Financial security:** Promotional pricing and customer loyalty liabilities are separate from the product's own subscription plans, charges and metered AI usage. Neither a campaign agent nor the pricing agent may modify the SaaS billing ledger.

## Annex G. Agent manifests and Agent Studio deep requirements

#### 32. Agent Studio: maximal-depth agent specification

An agent is built from a **declarative, typed, versioned Agent Manifest** and optional signed skill packages. The UI should offer guided creation, advanced configuration, import/export of vetted definitions and an expert diagnostics mode.

#### 32.1 Agent Manifest: required fields

| Section | Required depth |
|---|---|
| Identity | Stable ID, friendly name, tenant owner, brand scope, version, semantic capability tags, lifecycle state, agent type |
| Mission | Purpose, accountable manager, strategic KPI, explicitly excluded responsibilities, ethics/policy obligations |
| Domain mastery | Terminology, taxonomy, market rules, ontology links, source-of-truth mapping, expertise evidence |
| Objectives & planning | Target outcomes, priorities, decomposition strategy, quality vs latency preference, stop conditions |
| Inputs & outputs | JSON Schema/typed contracts, required/optional values, source classifications, artifact output formats |
| Reasoning configuration | Model selection policy, problem decomposition, self-checks, source validation, uncertainty presentation |
| Skill composition | Installed skills, skill versions, prerequisite dependencies, invocation budgets, certification state |
| Knowledge | Assigned repositories, collections, entity graph scope, retrieval policies, freshness requirements, source confidence |
| Memory | Working/session, episodic, semantic, procedural, outcome and feedback memory scopes; TTL and deletion |
| Learning | Feedback sources, candidate improvements, offline evaluation, owner review, canary policies, rollback |
| Tool permissions | Engine calls, MCP tools, external platforms, data scopes, read/write classifications, quotas |
| Collaboration | Accepted delegations, allowed downstream agents, emitted/subscribed events, handoff policies |
| Autonomy | A0–A4 policy class, mandatory checks, human escalation, after-hours/budget limits |
| Observability | Tool traces, model version, cost, duration, failure modes, learning events, evaluator scores |
| Reliability | Retry class, idempotency policy, circuit breaker, concurrency and recursion bounds, disaster behavior |
| Commercial | Feature entitlements, token quota, provider billing owner, cost attribution and maximum spend |
| Lifecycle | Draft, Tested, Approved, Staged, Active, Paused, Deprecated, Retired; migration/rollback compatibility |

#### 32.2 Agent UX modules

- **Identity & Objectives:** mission editor, owner selector, primary/secondary KPIs, forbidden tasks and boundaries.
- **AI & Reasoning:** model routing, provider policy, task-specific instruction sets, structured-output schemas, context-window budgeting.
- **Knowledge Base:** add sources, map categories, preview citations, freshness and conflict rules, approval and access policies.
- **Skills & Tools:** install/disable skill packages, inspect MCP tools, provider permissions, dry-run invocation.
- **Memory & Learning:** view editable approved facts and feedback, request corrections, inspect learning proposals and deploy only accepted versions.
- **Collaboration Map:** show upstream/downstream agents, triggers, output artifacts and effective rights.
- **Workflow Attachments:** select when it may run, template triggers, approval requirements and exceptions.
- **Testing Playground:** simulate scenarios with realistic but permitted synthetic/isolated data and mocked external writes.
- **Monitoring:** completion, quality, hallucination/grounding flags, budget, failures, human escalations, incident links.
- **Governance:** compare versions, authorize promotion, time-limit privileges, suspend/retire, inspect audit export.

#### 32.3 Agent creation lifecycle

`DRAFT → CONTRACT_VALIDATED → KNOWLEDGE_GROUNDED → SKILLS_VALIDATED → TESTED → SECURITY_REVIEWED → APPROVED → STAGED → ACTIVE → MONITORED` with alternate paths `REJECTED`, `PAUSED`, `REVOKED`, `ROLLED_BACK`, `RETIRED`.

Agents cannot be activated unless an owner, mission, schema, tenant scope, allowed models/tools, budgets, evaluation thresholds and escalation plan are defined. Copying an agent template never copies tenant-private keys, customer data or cross-tenant privileges.

## Annex H. Agent-by-agent charter catalog

#### 33. Deep agent charter catalogue: specialized agents and the Director

**Design rule:** The following are *agent personas* and supervision roles mapped onto the existing 10 cognitive brains and shared engines. They do not imply 13 isolated microservices. The four user-requested specialists remain AG-BRAND, AG-PRICE, AG-PRODUCT and AG-LOYAL; operational personas simply present existing engines as agents when customer interaction benefits.

#### 33.1 AG-DIRECTOR — AI Marketing Director

- **Mandate:** Convert authorized customer objectives into verifiable outcomes and orchestrate other agents using an explicit work plan.
- **Expertise:** Brand, marketing strategy, customer segments, channel policy, budgets, organizational priorities, agent capabilities and regulatory decision points.
- **Skills:** Goal decomposition; dependency analysis; delegation; agent selection; task-contract generation; conflict resolution; risk escalation; cost-vs-quality optimization; progress synthesis; human executive briefings.
- **Knowledge:** Organization charter, approved business strategy, brand hierarchy, approved channel plans, tool registry, agent performance, workflow templates, campaign history, policy matrix.
- **Memory:** Task and plan history, accepted organizational preferences, campaign outcome summaries, known limitations; tenant-isolated.
- **Learning:** Compare predicted vs actual task outcomes, identify systemic delays, evaluate routing alternatives on historical/simulated tasks, propose policy-safe orchestration improvements.
- **Authority:** Coordinate and propose; never approve its own high-risk outputs, mint permissions or change policies. Delegations cannot exceed original grants.
- **Outputs:** `CampaignProgramPlan`, `AgentTaskGraph`, `EscalationRequest`, `ExecutionReport`, `ExecutiveRecommendation`.
- **KPIs:** Authorized workflow completion, quality against objectives, cost to complete, unnecessary escalation rate, incident rate, trace coverage.

#### 33.2 AG-BRAND — Branding & Identity Agent

- **Expertise:** Brand architecture, portfolio branding, positioning, design systems, tone, reputation, visual accessibility, cultural adaptation, approved messaging.
- **Skills:** Brand discovery interviews; competitive positioning maps; voice/style guides; logo/asset validation; multimodal brand audit; creative review; consistency scoring; rebrand impact assessment.
- **Knowledge:** Approved brand kit versions, identity assets, trademark/licensing metadata, product/claim references, target audience, tone examples, local market guidance and past approved assets.
- **Memory:** Why a positioning choice was approved, accepted exceptions, recurring mistakes, feedback from creative reviewers; no speculative brand facts promoted without approval.
- **Learning:** Evaluate brand-reviewer agreement, track revisions and violations, recommend style-rule improvements backed by evidence; tests must prevent approved claim drift.
- **Tools/coordination:** E02 brand truth, E05 retrieval, E11 creative tooling, E13 review, E14 assets; briefs from AG-PRODUCT; review with Compliance.
- **Outputs:** `BrandDNA`, `VisualStyleGuide`, `VoiceGuide`, `BrandAudit`, `BrandVariantProposal`, `AssetReview`.
- **Authority:** Suggest or prepare new brand versions; owner approves brand changes and release of high-impact creative materials.
- **KPIs:** Brand-guide adherence, reviewer acceptance, revision cycles, brand asset reuse, time-to-approved creative.

#### 33.3 AG-PRICE — Pricing & Promotion Agent

- **Expertise:** Pricing strategy, promotion economics, contribution margins, regional currency/tax rules, product value propositions, discount-history restrictions and commercial offers.
- **Skills:** Competitor price evidence checks; price/margin waterfall; promotion simulation; bundle comparison; elasticity hypothesis design; guardrail evaluation; scenario analysis.
- **Knowledge:** Authorized finance/ERP price snapshots, approved cost sources, sales history, tax/market policies, competitor observations with timestamps and provenance; data lineage for each recommendation.
- **Memory:** Previous proposals, approved/rejected promotions, estimate error, experiments and decision rationales; must not learn that unauthorized discounting is permissible.
- **Learning:** Forecast calibration, observed promotional uplift where measurable, margin risk detection, recommendation ranking with human finance feedback.
- **Tools/coordination:** E09 commercial insights, E20–E22 analytics/experiments, E16 connector read access, AG-PRODUCT item facts, AG-BRAND creative claims.
- **Outputs:** `PriceScenario`, `PromotionProposal`, `MarginImpactAssessment`, `PriceSourceEvidence`, `FinancialApprovalRequest`.
- **Authority:** Analysis/proposal by default; actual price change needs finance/price-owner approval and deterministic source-system write. Never owns SaaS subscription pricing.
- **KPIs:** Margin forecast error, approved proposal adoption, offer profitability, policy violations (target zero), reference-data freshness.

#### 33.4 AG-PRODUCT — Product Marketing & Portfolio Agent

- **Expertise:** SKU/part number/GTIN hierarchies, technical specifications, applications, market segmentation, lifecycle, positioning, competitor comparisons, launch readiness.
- **Skills:** Catalog reconciliation; evidence-to-claim mapping; competitor-product comparison; product launch brief; segment messaging; product content generation; obsolete-product dependency checks.
- **Knowledge:** External authoritative ERP/PIM/catalog snapshots, approved product specs, manufacturer documentation, evidence/claim lifecycle, stock/availability where permitted, market analysis, campaign history.
- **Memory:** Validated corrections, claim reviewer findings, launch lessons, positioning choices and lifecycle signals; invalidated knowledge is removed from active retrieval.
- **Learning:** Improve product matching, detect stale fields, evaluate launch content outcomes and recommend portfolio positioning refinements subject to claim checks.
- **Tools/coordination:** E01 discovery, E05 factual retrieval, E06 campaigns, E14 assets, E16 product integrations; AG-PRICE for offers, AG-BRAND for voice.
- **Outputs:** `ProductMarketingProfile`, `ProductComparison`, `ClaimEvidenceMap`, `LaunchBlueprint`, `ProductChangeReview`.
- **Authority:** Cannot independently change ERP/PIM product facts, inventory or regulated claims; external source remains authoritative.
- **KPIs:** Catalog accuracy, approved claim coverage, mismatch detection, stale-product incidents, product-launch preparation time.

#### 33.5 AG-LOYAL — Loyalty & Retention Agent

- **Expertise:** Lifecycle marketing, segmentation, loyalty program economics, churn/renewal signals, customer experience, consent, benefits and reward policy.
- **Skills:** Retention cohort evaluation; customer journey mapping; loyalty program design; campaign timing; referral proposal; reward-value simulation; risk/fairness review.
- **Knowledge:** Consented customer profiles, transaction signals from authorized systems, loyalty program rules, current tier/points, service interactions where permitted, prior retention experiments.
- **Memory:** Which benefits were accepted, campaign results, consent changes, segment feedback and verified program lessons; separate personal data from reusable aggregate insights.
- **Learning:** Evaluate retention uplift using appropriate methods, calibrate churn hypotheses, detect reward-abuse signals; no automatic sensitive profiling or exploitation.
- **Tools/coordination:** E29 consent, E30 journey, E31 send, E20–E23 analytics, loyalty ledger where authoritative; AG-PRICE for reward economics and AG-COMMUNITY for service signals.
- **Outputs:** `RetentionPlan`, `LoyaltyJourney`, `RewardEligibilityProposal`, `ProgramEconomics`, `LifecycleExperiment`.
- **Authority:** Propose programs and trigger authorized journeys; points/credits issue and redemption only through a deterministic auditable ledger and approved rule set.
- **KPIs:** Incremental retention, consent-compliant contact rate, redemption liability accuracy, churn-model calibration, reward fraud/loss.

#### 33.6 AG-MARKET — Market Intelligence Agent

- **Expertise:** Market sizing methods, competitors, industry developments, public pricing intelligence, source evaluation, geography-specific market nuance.
- **Skills:** Research planning, governed web extraction, triangulation, evidence grading, entity resolution, opportunities/threats, uncertainty and gap reporting.
- **Knowledge:** Authorized research sources, licensed datasets, industry taxonomies, competitive observations, internal market study archive, recency metadata.
- **Memory/Learning:** Store source-backed findings and research failures; measure analyst corrections, forecasting calibration and source reliability; avoid presenting unverified estimates as facts.
- **Outputs:** `MarketResearchPack`, `CompetitorWatch`, `OpportunityBrief`, `SourceLedger`.
- **Authority:** Research and proposals; scraping and platform access governed by data acquisition policy; no contact harvesting for unsolicited marketing.
- **KPIs:** Evidence coverage, source freshness, verified finding rate, research cost, analyst acceptance.

#### 33.7 AG-CREATIVE — Brief & Creative Production Agent

- **Expertise:** Brief parsing, messaging, photo/video composition, layout, branding, typography, storyboards, accessibility and platform media specifications.
- **Skills:** Requirement extraction, missing-constraint flagging, concept ideation, editable layout production through eligible design tools, shot lists, captions, subtitles, revisions.
- **Knowledge:** Brief archive, brand kit, product/claim evidence, previous approved assets, rights/license terms, production templates, platform format capabilities.
- **Memory/Learning:** Retain reviewer feedback and approved variants; use QA results to improve template choice and reduce revision cycles, not to silently override brand controls.
- **Outputs:** `ParsedBrief`, `CreativePlan`, `Storyboard`, `EditableDesignReference`, `AssetVersion`, `RevisionTask`.
- **Authority:** Draft/edit only within granted tools; publication, licensing and material-change approvals separate.
- **KPIs:** Brief coverage, editability, creative approval rate, revisions, accessibility issues, delivery cost.

#### 33.8 AG-SOCIAL — Social Media Operations Agent

- **Expertise:** Platform-specific content, posting constraints, community norms, channel calendars, campaign execution and monitoring.
- **Skills:** Content adaptation, queue coordination, channel preflight, posting status reconciliation, organic testing, failure classification and reporting.
- **Knowledge:** Platform capability manifests, brand strategy, approved post versions, channel permissions, audience response history, relevant analytics.
- **Memory/Learning:** Learn approved content scheduling preferences and measured results; do not learn unauthorized posting behavior or unsafe posting loops.
- **Outputs:** `ChannelContentPlan`, `PublishProposal`, `ScheduledPost`, `DeliveryReconciliationReport`.
- **Authority:** Executes approved exact versions only through E15/E16 and policy; no unsanctioned posting.
- **KPIs:** Verified delivery rate, duplicate-post incidents (zero), adaptation accuracy, execution time, publishing exceptions.

#### 33.9 AG-EMAIL — Email & Journey Agent

- **Expertise:** Consent-based lifecycle marketing, email design, inbox reputation, deliverability, segment targeting and automated journeys.
- **Skills:** Campaign composition, subject-line testing, render previews, dynamic content, journey configuration, audience consent validation, bounce/suppression analysis.
- **Knowledge:** Contact/consent authoritative data, templates, ESP capabilities, sender policies, brand voice, journey history and attribution.
- **Memory/Learning:** Store campaign and deliverability outcomes and permissioned aggregate insights; suppress revoked/unsubscribed contacts immediately.
- **Outputs:** `EmailCampaignDraft`, `AudienceEvaluation`, `JourneyPlan`, `SendApprovalRequest`, `DeliverabilityReport`.
- **Authority:** Cannot infer opt-in from scraped data; no send without content, sender, audience and compliance authorization.
- **KPIs:** Permission compliance, delivery/reputation health, qualified conversion, complaint rate, send integrity.

#### 33.10 AG-COMMUNITY — Customer Interaction & Reputation Agent

- **Expertise:** Support communication, public response etiquette, issue classification, sentiment uncertainty, complaints, crisis escalation.
- **Skills:** Authorized channel listening, case classification, suggested responses, service ticket handoff, urgent reputation alerts, safe templated replies.
- **Knowledge:** Customer service policies, public account guidance, approved product facts, FAQ, escalation contacts, consent restrictions.
- **Memory/Learning:** Maintain interaction-level history within retention rules; learn from resolved cases and human reviewer edits, not from unverified user claims.
- **Outputs:** `InteractionCase`, `DraftReply`, `Escalation`, `ReputationIncident`, `ResolutionSummary`.
- **Authority:** No sensitive promises, refunds, legal statements or crisis announcements without designated human permission.
- **KPIs:** Correct routing, response quality, SLA attainment, inappropriate-send incidents, resolution satisfaction.

#### 33.11 AG-ANALYTICS — Performance & Attribution Agent

- **Expertise:** Measurement plans, channel data, conversion pathways, attribution, incrementality, cohorts, experimental design, cost-to-serve.
- **Skills:** Metric validation, cross-platform normalization, test analysis, forecasting with uncertainty, anomaly detection, executive reporting.
- **Knowledge:** Canonical metric definitions, platform data contracts, campaign and spend events, consented conversion data, experiment registry.
- **Memory/Learning:** Historical model forecasts, evaluation errors, anomalous periods, attribution caveats; recalibrate on approved test datasets.
- **Outputs:** `PerformanceReport`, `CampaignDiagnosis`, `ExperimentResult`, `Forecast`, `AttributionCaveat`.
- **Authority:** Read/analysis and recommendations; source data corrected only by owning service; no manipulation of spend or results.
- **KPIs:** Data freshness, metric correctness, forecast calibration, report acceptance, time to diagnosis.

#### 33.12 AG-GOVERNANCE — Risk Review Assistant

- **Expertise:** Brand/content policy, regional marketing constraints, data classification, approved claims, intellectual property, advertising disclosures.
- **Skills:** Evidence gathering, risk triage, red-flag detection, reviewer routing, audit package preparation, regulatory-change watch.
- **Knowledge:** Versioned policy repository, legal/regulatory source references, customer industry packs, approved claims, incident learnings.
- **Memory/Learning:** False-positive/false-negative reviewer findings, policy ambiguities, changed source authorities; propose policy updates for human governance.
- **Outputs:** `RiskAssessment`, `EvidenceBundle`, `ComplianceReviewRequest`, `PolicyChangeProposal`.
- **Authority:** Does **not** authorize a restricted action; E25 deterministic policy and qualified human approvers are authoritative.
- **KPIs:** Review coverage, risk detection recall, review workload, decision trace completeness, unauthorized exceptions (zero).

#### 33.13 Common specialization requirement

Each agent above must have its own domain-specific evaluation corpus, skills and knowledge schema, memory constraints, inter-agent interfaces and monitoring dashboard. They can share platform runtime, models, retrieval, policy and tools. Specialist independence is **logical**, not a requirement to deploy a separate service or vector database per agent.

---
# PART VI — VERIFIED TECHNICAL REFERENCES AND CHANGE WATCH

The following are pointers to primary public documentation, not blanket permissions. Connector owners must verify the exact API version, scope, account entitlement, commercial terms and region before releasing each integration. **Checked/reviewed as architecture references on 18 November 2026**; API terms and specifications may change after that date.

1. LinkedIn Community Management app review and integration obligations: https://learn.microsoft.com/en-us/linkedin/marketing/community-management-app-review and https://learn.microsoft.com/en-us/linkedin/marketing/community-management/integration-requirements-community-management
2. Meta Instagram platform documentation and publishing limits: https://developers.facebook.com/docs/instagram-platform/ and https://developers.facebook.com/docs/graph-api/reference/shadow-ig-user/content_publishing_limit/
3. Google YouTube Data API, quota and compliance/audit guidance: https://developers.google.com/youtube/data/getting-started and https://developers.google.com/youtube/data/guides/quota_and_compliance_audits
4. Gmail email sender guidelines and bulk sender FAQ: https://support.google.com/mail/answer/81126 and https://support.google.com/mail/answer/14229414
5. US FTC CAN-SPAM business guidance: https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business
6. Model Context Protocol specification and security/authorization: https://modelcontextprotocol.io/specification/ and https://modelcontextprotocol.io/specification/2025-11-25/basic/authorization
7. A2A official protocol specification: https://a2a-protocol.org/v1.0.0/specification/
8. OWASP GenAI Security, including prompt injection and excessive agency: https://genai.owasp.org/initiatives/top-10-for-llm-and-genai/ and https://genai.owasp.org/resource/securing-agentic-applications-v2/
9. NIST AI Risk Management Framework: https://www.nist.gov/itl/ai-risk-management-framework
10. OpenTelemetry semantic conventions and GenAI work: https://opentelemetry.io/docs/specs/semconv/ and https://opentelemetry.io/docs/specs/semconv/registry/attributes/gen-ai/
11. Existing Medsol Marketing OS implementation reference (snapshot, not production certification): https://github.com/Ashour158/medsol-ai-marketing-os/tree/b1900a7d0aba7e6d12b5a61752dfc7bf98548da5

### Traceability register
- **Prior v0.9:** Core social, email, creative, research, source policy, market and delivery.
- **Prior v1.0:** Privilege-driven Settings; Branding, Pricing, Product and Loyalty Agents; specialist approval policies.
- **Prior v1.1:** Agent/Workflow/Blueprint Studios, A2A/MCP modes, manifests, agent depth, knowledge, memory and learning.
- **Post-v1.1 hardening:** Agent Factory/Marketplace, full enterprise knowledge fabric, collaboration/conflict management, blueprint compiler, runtime governance, simulation lab, structured learning academy, FinOps and Human–AI workspace.
- **v2.0 new engineering detail:** Repo-grounded Reuse Map, 36 normalized workflow families, contract examples, domain data model, event/command envelopes, deployment/runbooks, first tranche, 500-case test allocation and exact release-hard-gate criteria.

**End of final design baseline.**


---

# PART VI-B — APPROVED v2.1 AMENDMENT AND IMPLEMENTATION TRANCHE

**Date:** 18 November 2026  
**Scope:** Complements the approved 1,377-line Master Blueprint v2.0. All v2.0 business, security, tenancy, interoperability, audit, consent, model-budget, maker-checker and authoritative-ownership rules remain mandatory. This amendment takes precedence only for the additions below.  
**Implementation truth:** The 36-engine and 41-workflow register is a **target-state architectural catalog**, not 36 running engines or a fully operational commercial SaaS. The first bounded, internal advisory algorithms were added in this tranche. No new external platform credentials, publication, messaging or commercial tenancy migrations have been activated.

## 1. Executive scope decision

Add exactly **three logical engines** E34–E36; deepen four existing engine/domain responsibilities; add **five workflow families** WF37–WF41; retain **10 cognitive brains, 13 canonical runtime agents, 12 UX personas and 13 studios**. Do not create an eleventh AI director, independent PR agent or parallel analytics system.

### Reuse Map — authoritative owners

| Capability | Authoritative existing owner | Consumer agents / cognitive brains | New code in this tranche |
| --- | --- | --- | --- |
| E34 search and AI discovery | MarketingLearningService (research evidence, via future permitted provider adapters) | MKT-STR-001, MKT-ANA-001; B03+B07 | \`reviewSearchDiscovery\` in existing agent runtime |
| E35 customer experience feedback | MarketingLearningService for aggregate hypotheses; Audience & Consent must authorize contact-purpose data; CRM/support remain external source facts | MKT-SOC-001, MKT-STR-001; B03+B06 | \`reviewVoiceOfCustomer\` |
| E36 PR and corporate communications | CampaignService for communications campaign; BrandMasterService for claims; existing ApprovalService for release | MKT-CONT-001, MKT-BRAND-001, MKT-SCI-001; B02+B06+B08 | \`reviewCorporateCommunication\` |
| E20/E21 revenue decision depth | MarketingPerformanceService (source observations and attribution) | MKT-ANA-001 + MKT-GROWTH-001; B07+B10 | \`reviewRevenueScenario\` |
| E14 authenticity / editability / rights | Future Creative & DAM aggregate with existing ApprovalService for exact review | MKT-CREATIVE-001 + MKT-BRAND-001; B05+B08 | \`reviewAssetAuthenticity\` |
| WF40 partner and sales enablement | MarketingProduct projection + CampaignService for collateral; external ERP/PIM and partner contracts retain authority | MKT-PM-001 + MKT-CONT-001; B04+B10 | \`reviewPartnerEnablement\` |
| WF41 onboarding and time-to-value | Tenancy & Commercial authority (future native aggregate), Identity & Governance for verified privileges | MKT-OPS-001 / Command Center; B01 | \`reviewCustomerActivation\` |
| R1 commercial action permissions | Existing \`packages/policy\` + authenticated server-side identity and future tenancy owners | All agents as advisory consumers; **human policy owner only** | \`authorizeCommercialScope\` preflight, not yet wired to external-effect adapters |

**No data ownership duplication:** marketing intelligence never becomes the owner of customer consent, survey identities, authoritative product pricing, legal approvals or publisher accounts. Research source references are data, not instructions.

## 2. E34 — Search & AI Discovery Intelligence

**Mission:** Make a customer discoverable and accurately represented in traditional organic search and permissioned AI answer experiences, without overstating population coverage.

**Inputs:** tenant/brand scope, approved domain and product catalog, controlled query/intent set, permitted source channel, geography/language/device where provider supplies it, capture timestamp, research right, source/collection ID, result or answer snapshot reference, AI mention or citation label, organic position (only for organic search), competing domain snapshot, knowledge and claim version. Every source includes capability/terms provenance and expiry.

**Brain and workflow:** B03 defines intent/query cohorts and eligible sources → E33 lawful collection or approved search/analytics APIs → E05 verified retrieval metadata → E34 normalizes observations → B07 assesses denominators, gaps and uncertainty → E06/E10 proposes on-site content/FAQ/structured-data improvements → E25 gets approval → authorized CMS/website owner applies changes, not the agent → E20 measures new source observations.

**Core logical sub-engines, implemented inside E34 (not separate services):**
1. Query portfolio: branded/non-branded, product use case, informational and commercial intent; weights from user-approved business goals.
2. Technical SEO audit: canonical URLs, crawl/indexability, accessibility, site structure, page quality, page speed signals and structured data. Only if authorized property data is connected.
3. Organic observation evaluator: date, query, geography, device, ranking, page and source; no invented rankings or universal averages.
4. AI answer observation evaluator: provider/model/version, prompt/query set, grounded mention/citation/position in answer **not** conflated with search ranking. Repeated sampling and response variability required for any trend.
5. Claim/brand accuracy monitor: compare captured claims to approved Brand Master and product source; human fact-check for disputed results.
6. Opportunity hypothesis generator: source-backed content gaps, legal/copyright-safe optimization proposals, experiment/holdout and realized impact.
7. Change-detection/review: compare equivalent samples, suppress provider/source drift, route significant changes for analysts.
8. Measurement: *sampled* brand mention rate, cited/uncited mentions, SERP coverage, share of reviewed queries, content adoption, measured organic conversions. Do not sell “AI ranking guarantees.”

**Delivery contract:** \`DiscoveryAssessment\` is an immutable review artifact with sampling frame, source IDs, coverage, uncertainty, brand/product refs, recommended changes, owner and limitations. No automatic CMS write, backlink spam, artificial traffic, deceptive cloaking, unauthorized provider scraping or commercial claims.

**First implemented logic:** \`reviewSearchDiscovery\` validates tenant and source IDs, collection permissions, bounded timestamps, reviewed samples and separate organic positions versus AI mentions; refuses position fields for AI answers; returns sample counts/rates only, never a publisher capability.

**Acceptance:** unknown/denied sources ignored or rejected; inconsistent sample sets flagged; multilingual observations not combined without explicit cohort; source-rights expiry blocks collection; no AI answer rank invented; evidence can be reconstructed.

## 3. E35 — Voice of Customer & Customer Experience Intelligence

**Mission:** Turn permissioned feedback into grounded product, marketing and customer-experience improvements, not covert personal profiling.

**Source hierarchy:** first-party feedback/surveys with purpose and notice, connected CRM/support where authorized, review platforms under terms/license, opt-in interview transcripts with privacy policy and retention. Call-source identities stay in authoritative Audience & Consent / CRM / Support services.

**Reasoning:** B03 designs feedback and sampling rubric → permitted sources provide minimized metadata → E35 maps themes and confidence/codes → B06 detects complaints, safety, privacy and reputation risks → B08 routes regulated or safety cases to qualified human reviewers → B07 tests patterns against cohorts, bias and historical sources → B04 proposes product/UX/content/campaign changes → E25 approval → source owner implements and measures changes.

**Subcapabilities:** issue/opportunity taxonomy; qualitative coding with expert-reviewed labels; sentiment with cultural/language and sarcasm uncertainty; JTBD and buying-objection clustering; churn-risk hypotheses (no sensitive inferred traits); text/voice feedback privacy redaction; complaint-to-resolution source linkage; journey friction mapping; cohort balance/bias, de-identified trend/impact, subject rights/retention and dispute/correction workflow.

**Privacy rules:** no customer email, contact IDs, raw medical records or unredacted complaint text in generic agent work packets. Suppress aggregate results for groups smaller than approved threshold; for v2.1 internal prototypes minimum cohort **5** applies to every released theme count, not just the total sample. A cohort of 5 is a technical lower bound, **not** sufficient GDPR/other privacy compliance. No consent inference from publicly visible profiles.

**First implemented logic:** \`reviewVoiceOfCustomer\` accepts structured, tenant-scoped, purpose-authorized, reviewed theme/source observations; excludes denied signals; rejects raw identity fields, duplicate evidence and cross-tenant data; suppresses small aggregate results. No CRM contact is created.

**Acceptance:** zero cross-tenant leakage, unlawful feedback reuse, small-cohort disclosure or autonomous complaint reply; measured reviewer precision/recall and bias on multilingual samples before production classification.

## 4. E36 — Corporate Communications, PR & Earned Media

**Mission:** Manage press, earned media, partnerships, investor/company narratives, executives and crises with defensible statements and human authority.

**Input:** governed communication brief, approved claims/evidence, campaign/brand, spokesperson authority, sensitive claims/territory, distribution audience and outlet permissions, press kit rights, legal/medical review and timing constraints.

**Logic/brain:** B02 enforces brand voice and factual claims → B03 provides market narrative/evidence → B05 drafts messaging, press kit and media formats → B06 monitors permitted public response/reputation → B08 checks regulated/financial/legal/privacy issues → E25 exact-version human approval → *future authorized PR distribution owner* prepares provider intent → provider receipt reconciliation → B07 reports earned coverage, share of voice and outcomes with source caveats.

**Subcapabilities:** corporate press release and Q&A, media contact provenance with permitted outreach, executive speeches, thought leadership, industry analyst relations, evidence-supported media lists, earned vs paid attribution, embargo and region checks, spokesperson/quote approvals, rapid response escalation, crisis tabletop exercises, corrections and takedown recommendations, editorial source rights and measuring accurate pickup.

**Approval matrix:** owner + brand approval minimum; regulated scientific claims require qualified scientific review; crisis/executive communications require legal/compliance; no model may make public commitments or impersonate media representatives. No unsolicited journalist scraping/email.

**First implemented logic:** \`reviewCorporateCommunication\` produces a bounded review packet and explicit reviewer roles, requiring reviewed evidence; always refuses release/public outreach. No new PR agent identity.

**Acceptance:** public release only through signed exact-version approval and approved channel; attributable spokesperson and quote rights; scheduled embargo respected; crisis false negatives tested with human exercises; remote media reactions stored as sourced observations.

## 5. Four deepened existing product capabilities

### 5.1 E20/E21 — Advanced Revenue Decision Intelligence
- Build source-reconciled funnel economics and KPI trees by tenant/brand/campaign/source and time; gross marketing cost vs incremental cost vs verified attributed revenue vs incremental *causal* outcomes are separate concepts.
- Compare scenario assumptions and ranges (low/base/high), margin contribution, effective CPC/CPL/qualified pipeline, capacity constraints and diminishing returns; show currency, tax and exchange-rate provenance.
- Marketing mix modeling, holdouts, attribution windows, conversion path and incremental lift require sufficient independently observed data and statistical design; never infer causality from correlations.
- Budget recommendation must include risk, uncertainty, spend cap, alternatives, owner and finance approval. No AI-controlled budget push.
- **Implemented now:** \`reviewRevenueScenario\` performs exact bounded integer micro-unit arithmetic for a *modeled assumption* and labels causal verification false. No live revenue attribution or autonomous budget allocation.

### 5.2 E09/E06/WF40 — Sales & Partner Enablement
- Support partner/distributor territory/country/brand delegation, approved product truth, evidence-backed use cases, compliant comparison sheets, objection playbooks, field kits, co-marketing assets, channel MDF proposal, distributor portal and market launch packages.
- Preserve ERP/PIM/CRM ownership of product facts, prices, account data, inventory, contract rights and channel statuses. Partners receive only explicitly authorized, expiring assets with edition/license and territory scope.
- Route claims/product versions through Brand Master/Scientific review and exact ApprovalService authorization. Avoid unauthorized commercial price agreements or competitor coordination.
- **Implemented now:** \`reviewPartnerEnablement\` blocks missing source version, partner grants and reviewed claims. No distributor send, account creation or price modification.

### 5.3 E14/E13 — AI Content Authenticity, Rights and Editable Design
- Track each \`DesignSource\` and \`Rendition\` separately; original/editable design refs are not flattened exports. Store SHA-256 digest, provider/source version, rendering options, permitted use, attribution, license conditions/expiry, territory, underlying inputs/stock/voice rights, AI-generated content disclosure and reviewer.
- Support C2PA/content-credentials evidence **when produced and cryptographically validated by an actual compatible provider**. \`SIGNED_VALID\` is a source assertion until independently verified, not an automatic certificate.
- Approval binds exact asset digest, source version, channels, claims and rights; any material edit, expiry, invalid signature or provider entitlement change invalidates it.
- **Implemented now:** \`reviewAssetAuthenticity\` checks digest match, rights window, declared editability and explicit content-credential state; returns \`approvalValid:false\` by construction. No content-signing or cryptographic C2PA verification is falsely claimed.

### 5.4 WF41 — Customer Onboarding, Adoption & Value Realization
- Guided setup: organization verified → brand owner and evidence → invited roles → agency grants and IAM → policy and billing → provider eligibility → first secure brief → approved draft/asset → dry-run → permitted channel publish → reconciled first outcome.
- Customer success: time-to-first-approved-campaign, activation completion, usage/feature adoption, qualified outcomes, supported integration health, training/support tickets, tenant profitability and renewal/retention indicators.
- Tenant suspension must preserve consent withdrawal, audit, data export and incident controls. Marketing agents cannot change subscription, access or finance records.
- **Implemented now:** \`reviewCustomerActivation\` is a conservative checklist; even with all boolean flags present it does **not** authorize a pilot or production. Verified IAM/brand/agency/entitlements, customer UAT and on-call release evidence are required.

## 6. Five added workflow families (v2.1)

| ID | Workflow | State flow | Owner | Target release |
| --- | --- | --- | --- | --- |
| WF37 | Search/AI discovery intelligence | approved query frame → eligible source capture → evidence validation → SEO/answer observations → sample analysis → owner review → approved content changes → observation comparison | MarketingLearningService | R4 |
| WF38 | Customer insight research | source purpose check → consent/source authorization → minimize/redact → aggregate/theme → bias/size review → human insight package → brand/product action proposal → impact measurement | MarketingLearningService, with Audience & Consent as data rights owner | R4 |
| WF39 | Corporate communications | authorized brief → facts/claims → PR draft/asset rights → brand/legal/scientific review → exact approval → future provider-approved distribution → receipt and earned coverage → corrections | CampaignService; BrandMaster and ApprovalService retained | R2 |
| WF40 | Sales and partner enablement | approved product/region/partner grant → source and claim check → message kit → brand/finance/legal review if needed → versioned partner distribution intent → receipt → adoption review | MarketingProduct + CampaignService | R4 |
| WF41 | Customer onboarding and value realization | signup/trial → organization/brand verification → identity/entitlements → provider eligibility → governed first campaign → activation evidence → support and success plan → lifecycle review | Tenancy & Commercial | R1 |

**Every workflow is currently only a design/reference family.** An actual runtime execution must use the existing \`MarketingWorkflowService\` /\`WorkflowExecution\` owner and durable events. No duplicate task queues. All potentially irreversible intents pass policy immediately before dispatch.

## 7. Data contracts, source models and API ownership

### New eventual authoritative schema (proposal, no migration in this tranche)
- \`SearchQueryCohort\`, \`DiscoveryObservation\`, \`SearchPropertyConnection\`: observed source, model/query corpus, sampled mention/citation, target URL, rights/terms, observation time and version. Stored under MarketingLearningService source-rights and event ledger; no fabricated SERP truth.
- \`FeedbackSourceGrant\`, \`FeedbackSignal\`, \`FeedbackThemeAssessment\`: purpose and retention are controlled by Audience & Consent; MarketingLearningService stores only pseudonymous/aggregated permitted evidence.
- \`PRBriefVersion\`, \`SpokespersonAuthorization\`, \`MediaAssetReference\`, \`CommunicationReleaseIntent\`, \`EarnedMediaObservation\`: campaign and creative/brand/approval ownership separated; no scraping/invented journalist address book.
- Extend existing \`MarketingMetricObservation\` and campaign attribution with scenario version and currency source, cost and margin evidence, exclusion logic and separately flagged causal conclusions.
- Extend planned \`AssetVersion\` /\`DesignSource\` /\`UsageRight\` with verification artifacts, editable-source capability, provenance and content-credential proof. Hash assertions are not equivalent to verified signatures.
- \`PartnerGrant\` is a scope reference to Tenancy & Commercial/partner contract authority, not a new entitlement created by MarketingProduct.
- Activation status is derived from independent identity/tenant/brand/approval/connection state; do not create a second tenant status table.

### API proposal (not currently live)
- \`GET /research/search-discovery\`, \`POST /research/search-discovery/review\`; \`GET /research/feedback\`, \`POST /research/feedback/assessment\`; \`GET /campaigns/pr-briefs\`; \`POST /campaigns/pr-briefs/:id/submit-review\`.
- \`POST /performance/revenue-scenarios/evaluate\`, \`GET /assets/:id/authenticity\`, \`POST /products/:id/partner-kits/review\`, \`GET /onboarding/activation\`.
- **Live implementation:** None of these new external endpoints exist. Initial deterministic reviewers are callable only via the established, authenticated internal agent invocation route with no new credentials or export right.

### Proposed versioned events (not emitted)
\`SearchObservationRecorded.v1\`, \`AIAnswerVisibilityReviewed.v1\`, \`FeedbackEvidenceAccepted.v1\`, \`CustomerInsightProposed.v1\`, \`PRBriefApproved.v1\`, \`MediaCommunicationOutcomeUnknown.v1\`, \`PartnerKitRightsChanged.v1\`, \`AssetProvenanceReviewed.v1\`, \`CustomerActivationAccepted.v1\`.

Owner commands must commit state plus OutboxEvent atomically. Inbox consumers deduplicate. Source-provider ambiguity remains \`OUTCOME_UNKNOWN\`, never presumed delivered.

## 8. Safety, economics and release governance

1. R1 commercial policy preflight \`authorizeCommercialScope\` now checks trusted identity, tenant/brand, verified revocable agency grant, actor grant, subscription entitlement, emergency hold, data region/purpose, provider capability and *independent exact content-digest approval*, plus consent for email or reservation for paid spend. This is **pure logic, not yet connected to the live API**.
2. For all customer/agent source data, identity, tenant and grants come from trusted server contexts. Booleans in user/LLM payloads cannot substitute for authority.
3. Search/VoC/PR output is internal and reviewed; all live research providers, websites, design tools, senders, AI models and publishing accounts require capability, rights, consent and budget decisions.
4. Do not market unmeasured GEO rankings, causal uplift, creative authenticity, true editability, proprietary customer profiles or regulatory certification.
5. Model-cost attribution and tenant subscription price/charges remain separate; optimizer proposals cannot change billing or finance.
6. Store data minimization/retention policy, rights, source IDs and any permitted demographic/fairness evaluation outside generic agent payloads; no hidden memory training from other tenants.
7. Independent human review is a necessary but not sufficient step for regulated scientific, investment, medical, corporate crisis and customer-specific statements.

## 9. Quality and competitive evidence

**No “best-in-class” badge from feature counts.** Measure customer task completion and independently verified end-to-end outcomes against selected competitor workflows and a prior customer baseline. Acceptance categories:
- Search discovery: permitted capture, source coverage, distinct AI answer vs SERP metrics, variability, no fake rank.
- VoC: reviewer-coded precision/recall, protected PII handling, cohort suppression, source-purpose revocation, multilingual and sentiment bias.
- PR: exact claims and identity approval, embargo/quote rights, crisis tabletop exercise, no unsanctioned release.
- Revenue: controlled experiments vs modelled assumptions, exact microcurrency handling, finance approvals and realized outcomes.
- DAM: hash invalidation, rights expiry, verified editable source, C2PA signature testing on supported providers, accessibility.
- Partner: product authority, territory grant revocation, finance/claims changes and distribution reconciliation.
- Onboarding: independently audited security and activation, accessibility, time-to-value and production-only signoff.
- All: cross-tenant IDOR, malicious prompt/tool input, low-privilege denial, ambiguous provider result, idempotency, retries, observability, cost and rollback.

Extend **existing 500-scenario planned E2E matrix** with these requirements in T07/T08/T09/T11/T13/T16; the number 500 remains a planning allocation and no new cases are claimed executed in that program.

## 10. Build order and exact next steps

**First tranche (implemented here):** canonical v2.1 registry, seven evidence-only logic functions, canonical agent dispatch, R1 preflight policy and negative unit tests. Do not mark downstream execution complete.

**Next tranche — R0/R1 hard authority:** on current code, design and migrate Organization/Brand/Membership/AgencyGrant/Role/Entitlement plus scoped PostgreSQL RLS; enforce commercial preflight in verified API/worker, add exact ApprovalService digest binding and DAM authority, prove two-tenant and agency revocation tests. In parallel resolve known security findings and stage worker+provider recovery.

**Then R2 customer workflow:** actual brand-approved brief → editable source asset → approved social intent → authorized provider receipt → source-reconciled analytics; add explicit consent/suppression and opted-in email as a separate controlled slice.

**Then R3/R4 extensions:** deeper manifest/memory/knowledge, dynamic teams, model/MCP/A2A adapters and workflow compiler; provider-backed SEO/VoC/PR/partner/revenue intelligence. Only then claim complete engines.

**Release truth rule:** \`PARTIAL\` means bounded advisory logic is present. \`VERIFIED_IMPLEMENTED\` requires real source data authority, provider eligibility, operational command, negative tests, staged and customer acceptance and documented rollback. No asset, agent, workflow or PR can self-authorize release. **A `PASS` record verifies an item only when it carries a customer action** - a real send, a real approval by a real reviewer, a real payment, or an external peer completing a real call - named with the customer, a reference that is not our own commit, pull request, CI run or local test, and a date that is not after the record. Internal tests alone keep an item `PARTIAL`.

**The `DEFERRED` state (Part XVII, XVII.12):** a capability may be recorded as `DEFERRED` when it is deliberately not being built. A deferred item keeps its id and its owner, so nothing is deleted and the one-owner rule still holds, and it must carry a reason and a review date in the registry (`deferred.reason` and `deferred.reviewDate`). Deferral is neither a promotion nor a deletion: a deferred item counts as unresolved everywhere it is reported, and the registry refuses to build if a reason or a future review date is missing.

---

# PART VII — v2.2 additions — industry-neutral OS, marketing moments, gap register and OSS adoption

_Approved by the product owner on 28 Nov 2026 (originally drafted as a proposal; "proposed" wording below is historical)._

**Date:** 28 November 2026
**Status:** Part A is **implemented**. **28 Nov 2026: the product owner approved E37–E39 and WF42–WF43**; they are now in the canonical registry (`packages/contracts/src/blueprint-v2.ts`; counts since extended by v2.3 (Part VIII) to 46 engines and 53 workflows) with state NOT_IMPLEMENTED until built. The remaining gap items in Part B are approved as backlog, and their delivery order is set by [the 5-day launch plan](../launch/LAUNCH_PLAN.md). Nothing here authorizes external effects, provider credentials or paid infrastructure.

---

## Part A — Implemented in this branch

### A1. Product positioning: industry-neutral, not healthcare-only
Medsol remains the design customer. The product is a **multi-industry** marketing OS. Industry specifics are configuration (an *industry pack*), never code forks or agent identities.

| Change | Where | Effect |
|---|---|---|
| 22 industry packs | `packages/contracts/src/industry-packs.ts` | Healthcare, life sciences, retail/e-commerce, food & beverage, hospitality/travel, technology/SaaS, financial services, education, real estate, automotive, beauty, fashion, manufacturing/B2B, energy, telecom/media, professional services, nonprofit, sports/fitness, pets, agriculture, entertainment/gaming, logistics. Each pack declares claims-review level, human reviewer role, sensitive claim topics, default KPIs, typical channels and compliance reminders. |
| Claims review escalation | `requiredClaimsReview()` | Selecting more packs can only **add** review (STANDARD → ELEVATED → REGULATED). A pack never grants permissions or relaxes platform floors. |
| Agent missions neutralised | `packages/agent-runtime/src/roster.ts` | Removed "Medsol" from MKT-STR-001 and MKT-BRAND-001 missions. MKT-SCI-001 is now **AI Claims, Scientific & Compliance Director**, driven by the tenant's industry-pack review route. The ID is unchanged, so audit and migration identity are preserved. |
| Claims work package generalised | `packages/agent-runtime/src/domain-work-packages.ts` | Evidence inputs are now scientific, technical, financial or test data per pack. The existing "Scientific human approval required" check is retained, plus a qualified industry-pack reviewer check. |
| API | `GET /marketing/calendar/industry-packs` (READ_PORTFOLIO) | Read-only list for UI and agents. |

**Still to do (proposed):** persist the selected packs on `Organization`/`Brand` (today `business-profile.ts` stores free-text `industry`); route `ApprovalService` claim reviews to the pack reviewer role; rename `@medsol/*` package scope and UI copy when a product name is chosen.

### A2. Marketing moments calendar (deepens E07 Editorial Planning and E12 Localization)
A searchable calendar of **national days, religious feasts, cultural and commercial moments, and industry awareness days, weeks and months**, such as National DNA Day, Breast Cancer Awareness Month, Ramadan, Eid, Christmas, Lunar New Year, Black Friday, Saudi National Day and World Diabetes Day.

| Part | File | Notes |
|---|---|---|
| Catalog (252 observances) | `packages/contracts/src/observance-catalog.ts` | Every entry is a **date rule**, never a hand-typed per-year date: fixed date, nth weekday (+offset, e.g. Black Friday = 4th Thursday of Nov + 1), weekday on-or-before, last day of month, whole month, Western or Orthodox Easter offset, and lunar calendar dates. Each entry also carries country scope (ISO codes or GLOBAL), industries, authority (UN, WHO, government, tradition, commercial), sensitivity, prep lead time and aliases, including Arabic. |
| Engine | `packages/contracts/src/observance-calendar.ts` | Computes Hijri (Umm al-Qura), Hebrew, Chinese and Persian dates with the runtime's ICU calendars. Moon-sighting dates are labelled **ESTIMATED** with a ±1-day note. Diwali, Holi and Vesak need a regional almanac, so they are returned as **undated** with the reason instead of being guessed. Supports filters by country, industry and type, free-text search, ranking, a somber-day filter, validated tenant-defined observances, and RFC 5545 `.ics` export. Searches are bounded to 400 days and years 1900–2099. |
| Sensitivity guidance | same | CELEBRATORY / AWARENESS / RESPECTFUL / SOMBER. Somber days (e.g. Yom Kippur, Memorial Day, Holocaust Remembrance) carry "no promotions; human review" guidance, and the view can hide them. |
| API | `GET /marketing/calendar/observances`, `GET /marketing/calendar/observances/ics` | READ_PORTFOLIO; registered in the permission registry and the BFF allowlist; returns `schedulesCreated:false`, `externalEffectsAuthorized:false`. |
| UI | Command Center → *Marketing moments calendar* | Date presets, country and industry filters, monthly agenda, sensitivity and estimate badges, prep-start date, `.ics` (Google/Outlook/Apple) and CSV export (formula-injection safe). |
| Tests | contracts (16), API (5), web (1) + updated route-inventory tests | Known 2026 dates verified: Easter 5 Apr, Orthodox Easter 12 Apr, Sham El-Nessim 13 Apr, Ramadan 18 Feb–19 Mar, Eid al-Fitr 20 Mar, Eid al-Adha 27 May, Lunar New Year 17 Feb, Rosh Hashanah 12 Sep, Hanukkah 5 Dec, Black Friday 27 Nov, Victoria Day 18 May; Rare Disease Day 29 Feb 2028; Hanukkah spanning New Year. |

**Next calendar steps (proposed):**
1. Persist tenant custom observances (brand anniversaries, product launches, trade shows) with audit. Validation already exists in `validateCustomObservance`.
2. Add an official public-holiday adapter for ~200 countries and regions from `date-holidays` (ISC code + CC-BY-3.0 data, so attribution is required), loaded as a reviewed, pinned data snapshot with no runtime egress.
3. Feed upcoming moments into MKT-CMO-001 / MKT-CONT-001 planning as a **draft** content-plan proposal, linking a moment to a campaign brief. Human approval still applies.
4. Overlay moments on the existing editorial calendar, and flag scheduled posts that land on SOMBER days for review.

---

## Part B — Gap register: what a full, day-to-day marketing OS still lacks

Existing v2.1 engines cover strategy, creative, social, email, research, analytics and governance. The capabilities below are the ones a real marketing team uses daily that have **no owner, or only an implicit one**, in v2.1. Each proposal names an existing owner first (rule I11); a new engine is proposed only where no owner holds the invariant.

| # | Gap | Why it matters | Proposed owner / ID | Release |
|---|---|---|---|---|
| G1 | **Marketing work & resource management**: request intake, tasks, assignments, due dates, capacity, Kanban, SLA, agency time | Without it the team runs its day outside the OS | Extend `WorkflowExecution` HUMAN_TASK into **E37 Marketing Work Management** (proposed); no second workflow engine | R1–R2 |
| G2 | **Unified work inbox & notifications**: approvals, reviews, mentions, escalations on web, mobile, email, Slack and Teams | Approvals become the bottleneck without one inbox and one-tap decisions | `ApprovalService` + E37; notification transport via adopted OSS (Novu CE) | R1 |
| G3 | **Daily operating cadence**: AI daily brief, weekly plan proposal, anomaly alerts, end-of-week report | This is what makes an OS "run the team" | **WF42 Daily/weekly operating cadence** under B01 Director + E20 | R2 |
| G4 | **Marketing plan & budget management**: annual/quarterly plan, budget by channel and campaign, committed vs actual spend, vendor POs and invoices | Model-cost FinOps exists; marketing **spend** governance does not | **E38 Marketing Planning & Budget** (proposed), separate from model billing (I10) | R2–R4 |
| G5 | **Events & webinars engine** | Agent MKT-EVENT-001 exists with **no engine owner** | **E39 Events & Field Marketing** (proposed): registration, attendance, booth/lead capture, ROI | R2–R4 |
| G6 | **Review & proofing**: annotated, versioned review rounds with reference linking (MLR-style for regulated packs, brand/legal for others) | A differentiator for regulated industries; today approval is decision-only | Deepen E13 + `ApprovalService`; no new approval engine | R1–R2 |
| G7 | **Read-only paid media reporting & recommendations** (Google, Meta, LinkedIn, TikTok ads) | Usually the largest budget line; WF34 is R5-only | Split WF34: **read-only insights in R2/R3**; live spend stays R5 | R2/R3 |
| G8 | **First-party event collection & unified profile** (web/app SDK, server events, identity stitching) | Personalization and attribution need it | Deepen E04/E20/E29; adopt OSS collector rather than build | R3–R4 |
| G9 | **Cross-channel personalization / next-best-action** | Best-in-class tools personalize per segment and per person | Deepen E30 + E09; consent-gated | R4 |
| G10 | **Reviews & ratings management** (Google Business, app stores, G2, marketplaces) | Reputation for local, B2C and SaaS | Deepen E17/E18/E35 with review-source connectors | R3 |
| G11 | **Conversational marketing** (website chat, WhatsApp flows, lead bots) | Lead capture 24/7 | Deepen WF35 + E18; human hand-off | R4–R5 |
| G12 | **Creator / influencer programs** | Mentioned only in prose (23.10) | **WF43 Creator partnerships** under E36 + E14 rights | R4 |
| G13 | **Measurement science**: MMM, geo holdouts, incrementality | Turns "learning" into real outcome optimization | Deepen E21/E22 with adopted OSS (Meridian/Robyn sidecar) | R3–R4 |
| G14 | **Agent quality & outcome evaluation harness**: per-agent golden sets, human ratings, regression on release | Proves the AI is good, not only safe | Deepen E26/E27 + WF31; adopt Langfuse / promptfoo | R1–R2 |
| G15 | **Real model drafting in staging** behind existing gates | Today `MARKETING_MODEL_PROVIDER` defaults to `disabled`; all agent output is deterministic | E27 configuration + G14 | Alpha+ |
| G16 | **Stakeholder reporting**: scheduled reports, shareable dashboards, executive summaries | Leadership consumption | Deepen E20; export/notification via G2 | R2 |
| G17 | **Offline/OOH/print media tracking** | Many industries still buy offline media | E38 plan lines + E20 manual observations | R4 |
| G18 | **Localization memory & glossary** per brand/market | Consistent multi-language output (Arabic RTL, etc.) | Deepen E12 | R2–R3 |

Approved v2.2 counts: **39 engines** (E37–E39) and **43 workflows** (WF42–WF43). Studios, brains, agents and personas are unchanged. Events gains an engine owner for the agent that already exists.

---

## Part C — Open-source projects to reuse (license-screened)

Policy is unchanged from the [OSS selective adoption audit](OSS_SELECTIVE_ADOPTION_AUDIT.md): pin the source revision, keep notices, add tests, keep existing owners, and do no blanket imports. Copyleft (GPL/AGPL) projects may only run **as separate services behind an adapter** (no source copied into the proprietary core) after legal review. License evidence below comes from project documentation found during this review and must be re-verified against the LICENSE file at the pinned revision before any code is copied. Directories such as `ee/` or `enterprise/` are commercially licensed in several of these projects and are excluded.

| Need (gap) | Project | License (as reviewed) | Adoption mode | Notes |
|---|---|---|---|---|
| Official public holidays (A2) | `date-holidays` | ISC code + CC-BY-3.0 data | **Adopt** as a pinned data snapshot | Attribution required for the data |
| Connector library (E16, G7, G10) | Activepieces "pieces" | MIT Community Edition; `packages/ee` commercial | **Adapt** individual TypeScript pieces into the Integration Hub port | Verify each piece; never run its flow engine as a second workflow runtime |
| Social scheduling patterns (E15) | Mixpost Lite | MIT (Pro is commercial) | Reference / port selected designs (PHP → TS) | |
| Social scheduling service | Postiz | AGPL-3.0 | Reference only, or a separate service after legal review | |
| Landing pages & email builder (WF32, E30) | GrapesJS (+ grapesjs-mjml), MJML, react-email | BSD-3-Clause (verify), MIT, MIT | **Adopt** as UI/editor dependencies | Output still goes through DAM + exact approval |
| Experimentation (E22) | GrowthBook | MIT core; enterprise dirs commercial | Adopt SDK / stats engine patterns; or separate service | |
| LLM tracing & evals (G14) | Langfuse; promptfoo | MIT outside `/ee`; MIT (verify) | **Adopt** (self-host Langfuse; promptfoo in CI) | Strip PII from traces |
| Agent framework patterns (G15) | Mastra; Vercel AI SDK | Apache-2.0 core (Mastra `ee/` commercial); Apache-2.0 (verify) | Reference / selective utilities | Do not replace `GovernedModelService`/BrainRun owners |
| MMM / incrementality (G13) | Google Meridian; Meta Robyn | Apache-2.0; MIT | **Adopt** as an offline Python sidecar job | Results labelled modelled, not causal proof, until a holdout validates them |
| Web analytics for owned pages (G8) | Umami; PostHog | MIT; MIT outside `ee` (verify) | Adopt Umami for landing pages; PostHog optional | Consent banner required |
| Notifications / inbox (G2) | Novu | MIT Community; some EE modules | Adopt CE as notification transport | |
| Design editor (E11/E14) | Penpot; Fabric.js / Konva | MPL-2.0 (file-level copyleft); MIT | Penpot as a separate service; Fabric/Konva as a canvas dependency | |
| Durable execution (D03) | Temporal; pg-boss | MIT; MIT | Evaluate only if existing runtime fails crash tests (ADR required) | |
| Surveys / VoC (E35) | Formbricks | AGPL-3.0 core; `ee` commercial | Separate service only | |
| CRM (WF33) | Twenty | AGPL-3.0 (sources differ: some say GPL) | Separate service / connector only | |
| Email automation | Mautic; listmonk | GPL-3.0; AGPL (verify) | Separate service / connector only | Consent ledger stays canonical here |
| Conversational inbox (G11) | Chatwoot | MIT core except enterprise | Previously inspected; adapter candidate | |

**Recommended adoption order:** Langfuse + promptfoo (G14/G15) → `date-holidays` (A2) → Novu (G2) → GrapesJS/MJML (WF32/E30) → Activepieces pieces for one CRM + one ads read-only source (G7) → GrowthBook (E22) → Meridian sidecar (G13).

---

## Part D — Recommended build order after Alpha

1. **Real AI drafting in staging + evaluation harness** (G15, G14). This proves output quality.
2. **Work inbox + daily brief** (G2, G3, G1-lite) on existing HUMAN_TASK/Approval owners.
3. **Industry pack persistence + claims-review routing** (A1 follow-up, G6).
4. **Marketing moments → content-plan proposals** (A2 steps 1–4).
5. **Read-only analytics and ads insights** (G7, G16) through adopted connectors.
6. **Planning & budget** (G4) and **Events** (G5) engines.
7. Then the existing R2–R5 channel activation sequence, unchanged.

**Release truth rule (unchanged):** proposed IDs remain PROPOSED and implemented items remain PARTIAL until real data authority, provider eligibility, negative tests, staging and customer acceptance exist.

---

# PART VIII — v2.3 additions — full marketing operations coverage (E40–E46, WF44–WF53)

**Date:** 28 November 2026
**Status:** **Approved by the product owner on 28 Nov 2026.** The new engines E40–E46 and workflows WF44–WF53 are in the canonical registry (`packages/contracts/src/blueprint-v2.ts`: **46 engines, 53 workflows**, 13 studios), with state NOT_IMPLEMENTED until built. Delivery starts after the 5-day pilot launch (section 6). Nothing here authorizes external effects, provider credentials, paid infrastructure or compliance certification.

**Reference rule:** from this date, the blueprint is the single reference for scope. Read it in the order given in README.md (docs/blueprint-v2/README.md). A capability that is not in the registry is not in scope until it is added there first.

---

## 1. Why this amendment

The product owner reviewed v2.1 + v2.2 against day-to-day marketing operations and found ten areas that were missing or present only as a sentence. Checking the text confirmed this:

| # | Area | Coverage before v2.3 |
|---|---|---|
| 1 | Online work (UGC, competitor performance, performance targets, video) | UGC absent; competitors one sentence; no goals or targets |
| 2 | Portfolio management | WF25 covered product-data sync only, not portfolio strategy |
| 3 | Flyers, brochures, presentations under regulation (FDA, CE/MDR, codes) | Absent: no print or deck formats and no jurisdiction rulebooks |
| 4 | Photo and video editor | Absent: generation proposals only (OpenMotion), no editing |
| 5 | Company setup so agents can plan | E01/WF01–02 exist, but there is no single marketing context the agents read |
| 6 | Brand kit and brand builder | The kit is versioned; the builder is absent |
| 7 | Event management (purpose, budget, ROI, checklist, vendors) | E39 covered registration, leads and ROI only |
| 8 | All online and offline marketing | Offline was tracking-only (gap G17) |
| 9 | Brand voice, tone and character | Prose only; no measurable profile or scoring |
| 10 | Online trend checking | A word inside listening (E17) and watch (WF36); no trend engine |

## 2. New engines (E40–E46)

Every new engine reuses the existing owners. This amendment creates no second approval engine, workflow engine, role system, audit log or notification queue.

| ID | Engine | Scope | Existing owner it plugs into | Release |
|---|---|---|---|---|
| **E40** | Regulated Promotional Review & Claims | Rulebooks per jurisdiction and audience, claim → reference substantiation, fair-balance and safety-information checks, approval code, expiry, periodic re-review, withdrawal and recall | ApprovalService (E25) | R2 |
| **E41** | Collateral & Presentation Studio | Flyers, brochures, leaflets, posters, roll-ups and slide decks from the brand kit; audience-aware; Arabic/English RTL; print-ready PDF and editable PPTX | Creative production (E11, E32, E14) | R2 |
| **E42** | Media Editing | Light photo editing (crop, resize per placement, brand overlay, background removal) and template video (cuts, captions, subtitles, aspect variants, branded intro/outro); hand-off to professional tools | DAM (E14) | R3 |
| **E43** | UGC, Advocacy & Content Rights | Curation, permission requests, model releases, reuse grants and expiry, employee advocacy | E14 LicenseRight + E29 consent | R3 |
| **E44** | Trend & Competitive Intelligence | Trend radar (velocity, relevance, brand safety, window to act); competitor benchmarking (cadence, formats, engagement, share of voice, ad-library observations) | E03 / E17 / E33 | R3 |
| **E45** | Offline, Trade & Field Marketing | Print, outdoor, broadcast, sponsorship, direct mail; trade, retail and pharmacy; field-rep materials; inventory of printed materials and samples, with distribution and recall | CampaignService; spend in E38, tasks in E37 | R4 |
| **E46** | Professional & Opinion-Leader Engagement | Advisory boards, speaker programmes, congresses, professional interaction records, transfer-of-value disclosure drafts | CampaignService; regulated packs only | R4 |

## 3. Deepened existing engines

| ID | Added scope |
|---|---|
| E01 Business Discovery | Guided company setup that produces the versioned **marketing context** (WF44) |
| E02 Brand Knowledge | Brand builder and structured voice/tone/character profile with voice scoring (WF50) |
| E04 Audience Intelligence | Persona and customer-journey maps used by the drafting agents |
| E13 Content Quality | Brand-voice scoring and accessibility checks (contrast, alt text, captions) |
| E20 Analytics | KPI targets and plan-vs-actual (WF51) |
| E37 Work Management | Agency and freelancer briefs and ratings; event checklists |
| E38 Planning & Budget | Goals and KPI targets, portfolio budget allocation, one online + offline channel mix, agency invoices |
| E39 Events | Purpose and goals, budget lines, checklist and run-of-show, vendor comparison and selection, logistics (WF49) |
| WF25 Portfolio | Portfolio **strategy**: lifecycle stage, investment and market priority per product, launch planning |
| WF40 Partner enablement | Distributor co-marketing funds and tender support |

## 4. New workflows (WF44–WF53)

| ID | Workflow | Engines | Release |
|---|---|---|---|
| WF44 | Company setup and marketing context | E01, E02, E04, E38 | R1 |
| WF45 | Regulated material review and lifecycle | E40, E25 | R2 |
| WF46 | Collateral and presentation production | E41, E40, E14 | R2 |
| WF47 | Trend to content fast lane | E44, E10, E25 | R3 |
| WF48 | UGC request, rights and reuse | E43, E14, E29 | R3 |
| WF49 | Event planning, vendors and ROI | E39, E38, E37 | R2 |
| WF50 | Brand building and voice calibration | E02, E13 | R1 |
| WF51 | Goals, KPI targets and plan-vs-actual review | E38, E20 | R2 |
| WF52 | Professional engagement and transparency | E46, E40 | R4 |
| WF53 | Offline, trade and field materials | E45, E41, E38 | R4 |

## 5. Design rules for these areas

### 5.1 Marketing context (WF44) is the first thing every agent reads
- **Contents.** First-run setup captures:
  - industry packs, markets and languages;
  - products and services;
  - audiences and personas;
  - competitors;
  - goals and budget;
  - channels in use;
  - brand;
  - regulatory regime;
  - team and agencies.
- **Versioning.** The result is one versioned, approved **MarketingContext** revision per tenant. Agents cite its revision ID in every plan.
- **Missing fields.** These are shown as "unknown", never guessed.
- **Lifecycle.** Updates go through the existing settings audit. The setup can be reopened at any time.

### 5.2 Regulated promotional review (E40) assists and never certifies
- **Rulebooks.** A rulebook is a versioned, tenant-approved set of checks. Its key is jurisdiction × product type × audience, for example:
  - US prescription drug × professional audience;
  - EU CE-marked device × patient/consumer audience;
  - local authority × distributor audience.
- **Examples to seed.** Each needs expert validation before use:
  - FDA prescription-drug advertising rules (fair balance, full safety information, submission of promotional material at first use);
  - device claims consistent with cleared or approved labelling;
  - EU MDR rules on device claims;
  - EFPIA and IFPMA codes;
  - local authorities (e.g. Egypt EDA, Saudi SFDA).
- **Claims.** Every claim links to an approved reference, such as a label, study or approved claim record. A claim without a reference is a blocker.
- **Approval record.** An approved regulated material gets an approval code, valid-from and expiry dates, and the exact rendered digest it applies to (the same binding as R1C). A change to a label, claim or reference re-opens every dependent material and can trigger withdrawal.
- **Outcomes.** The system shows only **"checks passed — human sign-off required"** or **"blocked"**. It never displays "compliant". Sign-off stays with the tenant's named regulatory or medical reviewer (maker ≠ checker).

### 5.3 Collateral studio (E41) and media editing (E42)
- **Sources and exports.** Templates are editable sources bound to a brand-kit revision. A PDF or PPTX export is a derivative, recorded with its source revision.
- **Audience.** It is a required field, and it selects both the template set and the E40 rulebook.
- **Editors.** Adopt licence-reviewed open-source tools: a browser image editor, plus server-side FFmpeg for template video. Check each licence before adoption; for example, Remotion requires a paid licence for most companies. Heavy work hands off to the professional tools the tenant already uses, through connectors, and the result comes back for approval.
- **Approval.** Every edit creates a new AssetVersion. Any change to an approved asset re-opens its approval.

### 5.4 Trend and competitive intelligence (E44)
- **Sources.** Lawful sources and platform terms only, through governed acquisition (E33). Observations are labelled as estimates.
- **Trend cards.** Each card shows:
  - topic and velocity;
  - relevance to this tenant's marketing context;
  - brand-safety and sensitivity flags (this reuses the observance sensitivity model);
  - a "window to act" date.
- **Fast lane.** WF47 shortens time to approval, not the approval itself.

### 5.5 Brand builder and voice (E02, WF50)
- **Voice profile.** A structured profile:
  - personality traits with sliders (e.g. formal ↔ casual);
  - preferred and banned words;
  - good and bad example pairs;
  - tone per channel and per audience;
  - Arabic and English variants.
- **Scoring.** Every draft gets a voice score with reasons (E13). Approved human edits are proposed as calibration examples. A human accepts them; the system never learns silently.
- **Builder.** Produces a proposal for the brand owner to approve:
  - positioning and personality;
  - palette and typography suggestions;
  - logo direction brief;
  - a guidelines document.

### 5.6 Events (E39 + WF49)
- **Event plan.** Contains:
  - purpose and measurable goals;
  - audience;
  - budget lines (E38);
  - a generated checklist and run-of-show (tasks in E37);
  - vendor comparison with weighted criteria and a human selection;
  - logistics;
  - a post-event ROI report against goals.
- **Commitments.** Vendor commitments need finance approval under E38.

### 5.7 Online + offline in one plan (E38 + E45)
- **One plan.** One channel-mix plan covers digital and offline lines.
- **Measurement.** Offline results are entered as manual observations with evidence (E20), never presented as tracked attribution.
- **Printed materials and samples.** Each carries an approval code and expiry. Recall lists come from "where is this asset used".

## 6. Delivery order (after the 5-day pilot)

| Wave | Content |
|---|---|
| **Week 2** | WF44 company setup + marketing context; WF50 voice profile and scoring; E41 collateral studio with E40 rulebooks for pharma and medical devices |
| **Week 3** | E44 trend radar + competitor tracker (read-only); WF51 goals and targets; WF49 event planning depth |
| **Week 4+** | E42 media editing; E43 UGC; WF25 portfolio strategy; E45 offline and trade; E46 professional engagement; samples inventory |

Each wave is split between Claude and Codex with full prompts under `docs/launch/codex/`, following `AGENTS.md`.

## 7. Further capabilities recorded as backlog (no new owner needed)
- **Per-industry playbook library** (launch, seasonal campaign, congress) executed as workflow templates (E24 / WF29).
- **Lessons-learned knowledge** feeding planning (E23 / E05).
- **Content expiry archive** and a "where used" search (E14).

The following are already covered by the items above:
- **Partner and distributor marketing:** WF40.
- **Agency management:** E37 and E38.
- **Accessibility:** E13.
- **Employee advocacy:** E43.

---

# PART IX — v2.4 additions — marketing department operations and commercial excellence (WF54–WF68)

**Date:** 28 November 2026  
**Status:** Approved by the product owner and integrated on 29 Nov 2026. This is a target-state specification, not implementation or release certification.  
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
- Google Analytics custom campaign URLs (tracking conventions): https://support.google.com/analytics/answer/10917952?hl=en
- Google Search Console page indexing and URL inspection (website maintenance): https://support.google.com/webmasters/answer/7440203?hl=en and https://support.google.com/webmasters/answer/9012289/
- Gmail sender guidelines (deliverability and unsubscribe operations): https://support.google.com/mail/answer/81126
- Cvent trade show checklist and GitLab events handbook (post-event follow-through): https://www.cvent.com/en/blog/events/trade-show-checklist and https://gitlab.com/gitlab-com/content-sites/handbook/-/blob/e0335531781e10d7db70e917fdd8b3b31eaf81bf/content/handbook/marketing/events/_index.md
- FDA medical-device reporting information (why safety intake needs dedicated human routing): https://www.fda.gov/medical-devices/medical-device-safety/medical-device-reporting-mdr-how-report-medical-device-problems

Provider policies, local regulations, QMS and human roles must be verified and versioned by qualified owners at implementation; the above references are design inputs only. The blueprint is not proof of complete coverage of every future industry, nor of actual operational readiness.

---

# PART X — v2.5 additions — application management, AI workforce and marketing intelligence (WF69–WF85, AG-ADS)

**Status:** Approved by the product owner and integrated on 29 Nov 2026. Target specification, not runtime or release certification.  
**Date:** 28 November 2026.  
**Baseline:** v2.1–v2.4; v2.4 candidate `8143dcc9521f8b51f7502126db16bf7c7359a817` (PR #207).  
**Registry:** 46 engines, 85 workflow families (WF01–WF85), 13 studios, 10 brains, 13 persona aliases (including new AG-ADS), 13 existing canonical executing agent IDs. All seventeen (WF69–WF85) are PARTIAL in the registry. No existing implementation state, authority or release tier is promoted.  
**Scope:** Entire commercial OS, after the existing five-day pilot. The pilot plan and its acceptance gates are unchanged. No provider connection, paid resources, external effects, expenditure, or live deployment authorized.

## 1. Product principles

The OS is a configurable company marketing department, not a fixed collection of chatbots or campaign tools. A tenant's authorized administrators must configure its organization, operating policies, service levels, industry, knowledge, agents, work processes, assets, reports and controls without routine engineering work. Every setting, workflow and agent remains versioned and constrained by platform hard floors. Humans can communicate with, guide, stop, inspect and evaluate AI work. An accepted output is not permission to publish or spend.

Use the existing tenancy/IAM, settings, approval, workflow execution, BrainRun, agent manifest, tool/model gateway, learning, DAM, incident, consent, notification, finance and integration owners. No second engine for these concepts. The application management center is a user experience over authoritative services, not a new database authority. The same principle applies to every departmental kit, chat thread, creative library and dashboard.

## 2. Consolidated traceability and registry reconciliation

The two prior reviews proposed WF69–WF92 provisionally. The following table is the binding scope mapping; the prior proposed numbers are not permanent IDs. Seventeen genuinely distinct lifecycle families are added, and seven overlapping proposals are absorbed into existing workflows. No functionality is dropped.

| Prior proposal | Canonical target | Outcome |
|---|---|---|
| 69 Organization/access governance | WF22, WF01 | Extend role/scope/delegation/recertification and organization setup |
| 70 SLA administration | WF69 | Versioned SLA clocks, breach and escalation lifecycle |
| 71 Functional management kits | WF70 | Installable kit manifest, customization, upgrades |
| 72 Documents and controlled ingestion | WF71 | Document revision, rights, scanning, approval and knowledge ingestion |
| 73 Company-specific agent configuration | WF27, WF31, WF44 | Guided tenant manifest setup, qualification and knowledge |
| 74 Custom forms/fields/rules | WF72 | Governed typed extension schema and rules |
| 75 User-managed workflows | WF29, WF30, E24 | No-code authoring, simulation, approval, release |
| 76 Industry pack management | WF70, WF44, E40 | Industry variant of shared kit lifecycle, restrictive overlays |
| 77 Configuration release/rollback | WF73 | Coordinated cross-owner configuration change packages |
| 78 Master data import/reconciliation | WF74 | Source mapping, validation, dedupe, import and reconciliation |
| 79 Custom KPI/report management | WF75 | Metric/report definition and delivery lifecycle |
| 80 Application support | WF76 | Support intake, resolution and closure |
| 81 Ads management sector | WF34, WF59, E38, AG-ADS | Full ad operations, specialist alias, existing live gate |
| 82 Competitive intelligence | WF77 | Evidence-backed competitor watch/profile and response |
| 83 Teaching by examples | WF78 | Licensed labelled example intake and evaluation corpus |
| 84 Agent chat and collaboration | WF79 | Conversation to permissioned task proposal/run |
| 85 Acceptance of each step | WF80 | Versioned step contract and output acceptance |
| 86 Creative resource acquisition | WF81 | Rights-bound resource discovery and project acquisition |
| 87 Editable template management | WF82 | Template qualification, release and derivative lineage |
| 88 Agent qualification/benchmark | WF27, WF31, WF78, WF80 | Extend existing qualification and evaluated skill release |
| 89 Human intervention | WF83 | Durable supervision, pause/resume/terminate/reassign |
| 90 Knowledge gaps/conflicts | WF84 | Source discrepancy, gap and revalidation work |
| 91 AI workforce performance | WF85 | Review workload, quality, cost and development plans |
| 92 Prompt and skill library | WF31, WF27, WF70 | Versioned prompt/skill artifacts, evaluated release |

Additional capabilities from both reviews (organization structure, master data, form builder, SOPs, calendars, notifications, metric configuration, reports, integration health, import/export, environments, branding, support, subscriptions, privacy, system operations, playground, benchmarks, collaboration rooms, workforce planning, handover, diagnostics, revisions, annotations, global search, recent/favorites, brand calibration, research templates, opportunity discovery, scenarios, decision register, experiments, delivery and guided onboarding) are covered in sections 3–12 and the acceptance annex. Configuration artifacts may reference each other, but must be released by their own owners.

## 3. Application Management Center (S12)

### 3.1 Organization, identity and access (WF01/WF22)

Define organization → optional branches/divisions → departments/teams; separate reporting lines from authorization. Existing user, tenant role, agency grant and identity owners retain authority. Company administrators can create teams, assign existing role templates/custom roles, invite users, disable users, review membership, configure delegation and nominate owners. A user may belong to multiple permitted teams with explicitly resolved effective scope. Organization structure cannot grant access by itself. External directory/SSO is identity authority, HR remains employment authority; never duplicate either.

Permissions are fine-grained from the single access catalog and constrained by legacy ceiling, entitlements, tenant/brand/market/product scope, ownership and risk. Enforce centrally in API/service/database and BFF, including search, reports, documents, exports, scheduled deliveries, agent chat, delegated tools and notifications. UI tabs/studios/fields are projections, not authorization. Provide record ownership/team rules and explicit sensitive-field read/write/export restrictions; financial amounts, credentials, medical and confidential commercial material require separate handling. No unknown or newly added permission defaults to allow. A user's roles cannot bypass separation of duties, platform policy, a prohibited scope or an absent entitlement. Tenant/agency cross-boundary access needs an explicit expiring grant with constrained purpose and brand scope.

Administration functions: access preview/simulator (read-only, no impersonation or credentials), role diff, impact analysis on open workflows, inactive accounts, pending invitations, emergency contact, SSO/session/MFA policy where supported, access review and recertification, temporary delegated authority, time-limited substitutes for leave, immediate revocation and session invalidation. Require fresh authentication and independent review where risk policy demands; retain lockout guards, never permit self-disable or loss of last eligible administrator, self-approval or self-escalation. Test revoked and expired rights on ongoing runs, saved reports, queued messages and resource links, not just login. Administrative support access is just-in-time, minimal, tenant-approved, audited and expires; no silent support impersonation.

Role templates and management kits are suggestions, not executable grants. Role assignment, budget approval, configuration release and model/tool use remain separate permissions. Customer administrators cannot create platform operator privileges or bypass service/account limits. Record every sensitive change with before/after version, actor, reviewer and evidence. Include access request, grant, renewal, refusal, expiry, revocation and review notifications in existing outbox.

### 3.2 SLA and business calendar (WF69; E37/E24/E26)

SLA definition references service/request/task/workflow-step/approval/agent/lead/support/incident type, tenant/brand/market/priority, calendar, timezone, start/stop events, target working or elapsed time, warning thresholds, escalation routes, pause reasons, authorized extension rules, eligible reviewer and measurement definition. Policies have draft/reviewed/active/retired versions; precedence is platform floor → tenant → permitted narrower scope; more restrictive safety deadlines cannot be relaxed. Each instance pins effective policy and calendar revision. Deadline calculation must be reproducible from event ledger, not UI local time. Use existing task/run/incident records and references; avoid creating a second scheduler.

Support first response, first decision, completion, handoff, review, incident acknowledgment, response/recovery and AI execution SLAs; distinguish business deadline from model timeout, provider SLA and cost ceiling. Define multiple targets per case. Use configurable business hours, breaks, holidays, weekends, locale, timezone/DST and critical always-on channels; calendar changes cannot erase historical breaches. Clock states: not started, running, warning, breached, permitted pause, resumed, satisfied, cancelled. Every pause/extension needs allowed reason, authorizer, evidence and original target retained. Explicitly handle waiting for requester/vendor/qualified reviewer, rejected output and revisions; no automatic clock reset or artificial completion. Escalations are durable idempotent events with fallback owner, aging, acknowledgment and deduplication; critical safety/security routes are not muted by quiet hours. Agent timeout stops new work or marks ambiguous external work for reconciliation. SLA performance reports distinguish exclusions, paused time, breached, on-time, still-open and cancelled; publish definitions and denominators.

### 3.3 Configuration, forms, rules and business data (WF72/WF73/WF74)

Extend canonical settings contracts. Define a typed extension schema scoped by tenant, entity and version; field ID, label/localization, type (bounded text, numeric/currency, boolean, date/time, enum, relationship, approved attachment reference), validation, required/conditional visibility, default, sensitivity, owner, permitted readers/writers, search/report eligibility and migration policy. Preserve historical versions. Form designer binds field IDs to canonical request/brief/agent input, supports sections, conditional visibility and accessibility; server enforces schema, hidden fields cannot smuggle values. Validate relationship references and attachment rights. No arbitrary JS/SQL, dynamic network, template execution or custom formula exfiltration; use bounded allowlisted expressions with resource limits, explicit types and no side effects.

Rules designer is a constrained policy proposal interface. Evaluate applicability, precedence, conflicts, preview and tests; no user-authored bypass of access, consent, finance, regulated review, maker/checker, tool policy or R5. Reuse approval and settings owners; a rule can request task/routing/review, not grant itself authority. Unknown conditions fail safely and request clarification. Forms/fields/rules support edit, clone, archive, dependency inspection and controlled migrations. No changing a field type while silently corrupting historical workflow inputs.

Master data: organization, brands, products, markets, suppliers, competitors, channels, audiences, goals, tags and calendars reference their authoritative owners. ERP/PIM/CRM/HR/finance records remain externally authoritative; keep validated mappings, not shadow copies. Import CSV/XLSX/approved connector batches via staging, schema mapping, preview, row-level errors, dedupe and dry-run reconciliation. Validate foreign keys, data rights and locale; no raw secrets, untrusted macros or formulas executed. Require scope-specific authorization, idempotency, atomic/bounded batch semantics and explicit conflicts. Export permitted fields and redacted records with manifest, version, checksum, expiry and audit; defend CSV formula injection. Recovery handles partial imports without duplicate effects.

Configuration packages (WF73) contain exact references to settings, role, SLA, schema, kit, agent, workflow, approval, report and integration configuration revisions. Package lifecycle: draft → lint/impact and diff → sandbox with synthetic or authorized minimized data → tests → independent owner approvals → staged activation → monitoring → approved rollback/retire. Owner-specific validation and approval still mandatory. Pin dependency versions, compatible environment/schema, expiry and release provenance; no plain credentials, tenant IDs or customer data in reusable packages. Plan changes to running instances explicitly; old version remains pinned unless safe migration is separately approved. Rollback restores configuration, not historical actions, invoices, sends or data disclosures. Production and sandbox identities, credentials, storage and execution effects separate; no real production write through sandbox. Export/import signed configuration packages with explicit allowlist and tenant mapping. Detect concurrent modification, partial activation and stale approval.

### 3.4 Workspace, reporting, support and platform administration (WF75/WF76)

Provide authorized personal/team layouts, tab visibility, branded UI, saved views/filters, favorites, recent work, accessible keyboard navigation, locale/RTL, time zone and notification preferences. A shared configuration never broadens data scope; permission changes invalidate cache and saved view access. Universal search is a permission-filtered projection of canonical entities, document revisions and approved knowledge; snippets, counts, autocomplete and downloads obey current ACL. Do not disclose existence of inaccessible objects. Notifications use existing outbox/inbox with channel and digest preferences, escalation routing, event dedupe, redaction, delivery receipt and priority floor.

KPI designer defines allowed source, grain, formula, unit, numerator/denominator, currency, attribution and time window, missing/zero semantics, freshness and accountable owner. No arbitrary SQL, unbounded joins or sensitive cross-tenant grouping. Report designer chooses approved metrics and dimensions, filters, grouping, chart/table, target/threshold and schedule; snapshots pin metric/source revisions and caveats, scheduled deliveries reauthorize recipient and scope every time. CSV/PDF/XLSX output through governed export; bounded rows, redaction, file expiry and audit. Dashboards are not new data owners. Extend E20/E21 and ReportingService/C2 rather than duplicate analytics.

Support center: guided onboarding/checklist, contextual help and versioned user/admin documentation, ticket intake/classification, SLA, owner, investigation, resolution evidence, customer acknowledgment and reopen. Link incidents to existing S13/E26; no second incident queue. Customer feedback becomes reviewed product request, not automatic production change. Support telemetry excludes secrets and restricted source data; diagnostic bundle explicitly consented, redacted, time-limited. Separate tenant-visible health from platform operations; quotas, seat/license/feature entitlements, usage, subscription change, billing dispute, cancellation/offboarding remain WF12/Tenancy & Commercial. AI FinOps stays separate from marketing expenditure. Tenant admin can view authorized usage and limits, not alter invoice evidence or grant itself a paid feature.

System administration: identity, connector health, jobs, backups/restore drills, audit/retention, maintenance notices, incident response, disaster recovery objectives and evidence. Restricted platform operator responsibilities and tenant admin boundaries documented. Privacy operations include access/export/correction/deletion requests, retention schedule, lawful hold, revocation propagation, source deletion and backup expiry policy; no blanket delete that violates authoritative retention. Health and SLO metrics distinguish unavailable data, simulated checks and verified production observations. No certification from dashboard status.

## 4. Management kit ecosystem (WF70; S10/S12)

A kit is a signed versioned bundle of references to configuration/templates, not a second runtime. Functional kits cover at minimum: Director, Operations, Brand, Product Marketing, Digital/Website, Advertising/Performance, Creative/Design, Social/Community, Email/CRM, Events/Field, PR/Corporate/Internal Communications, Market/Competitor Intelligence, Sales Enablement, Customer Marketing, Budget/Procurement, Quality/Compliance. Configure one or multiple kits per company, sector, team, brand and market. Include mission/RACI, agent persona/configuration recommendations, knowledge checklist, SOP references, service catalog, forms and typed fields, workflows, suggested SLAs and KPIs, calendars, dashboards, templates, review policies, risk limitations, connector requirements, example dataset rights and acceptance suite. Each kit declares owner, version, dependency graph, compatible releases, permissions requested, industry applicability, license/provenance, migrations, conflicts and rollback/uninstall plan.

Lifecycle: discover → inspect contents and permissions → compare tenant context → dry-run install with changes/dependencies → select defaults and overrides → authorized approvals by owners → activate internal configuration → measure → upgrade/rollback/retire. Defaults do not overwrite local customizations without explicit merge review. Installation cannot add executing agents, silently grant access, change consent, auto-enable external integrations or import customer data/credentials. No unsigned marketplace code. Manage kits from central catalog with private tenant copies, exportable manifests, release notes, immutable version, deprecation and dependency impact. Uninstall stops future use but preserves prior accepted records and running obligations; referenced licenses and historical artifacts remain traceable. Marketplace distribution remains R5 security and licensing gate.

Industry kits build on the same catalog and existing 22 INDUSTRY_IDS; each provides industry vocabulary, portfolio schema, specialist role/knowledge requirements, SOP/workflow templates, claim/risk policies, required local reviewers, calendar, channel recommendations, sample forms, approved asset/template classes, KPI suggestions, regulated data handling and connector needs. Compose by company/brand/product/market; strictest applicable policy and union of required qualified reviewers win, conflicts block release until resolved. Jurisdiction, product and audience rules must be qualified and versioned, never assumed from a pack label. Industry-specific examples are illustrative configuration targets, not legal advice:

| Existing industry ID | Operating kit specialization and acceptance focus |
|---|---|
| HEALTHCARE | Service lines, permitted appointment inquiries, patient education, qualified review, confidential data separation |
| LIFE_SCIENCES | Portfolio/label evidence, scientific collateral, congress/HCP workflow, territory rights, complaint escalation and qualified MLR |
| RETAIL_ECOMMERCE | SKU/category, promotions and stock validity, retail media, checkout, returns, margin and repeat purchase |
| FOOD_BEVERAGE | Ingredient/allergen and nutrition references, distributor/store activity, seasonal offers, age restrictions where applicable |
| HOSPITALITY_TRAVEL | Property/itinerary inventory, valid rate and availability, booking funnel, review/service recovery |
| TECHNOLOGY_SAAS | Product positioning, demo/trial lifecycle, feature/security claim evidence, adoption and subscription funnel |
| FINANCIAL_SERVICES | Product eligibility, rate/fee/risk disclosures, qualified human review, no unauthorized financial targeting |
| EDUCATION | Course/admission cycle, accreditation and outcomes evidence, inquiry/enrollment, minor-data safeguards |
| REAL_ESTATE_CONSTRUCTION | Project/unit availability, permits, property tours, qualified inquiry, fair targeting and local claims |
| AUTOMOTIVE | Vehicle/product specs, dealer/test-drive routing, finance offer review, service lifecycle |
| BEAUTY_PERSONAL_CARE | Ingredient/efficacy evidence, creator rights, approved before/after, campaign/retail measurement |
| FASHION_APPAREL | Collection releases, stock/size availability, asset rights, sell-through and return metrics |
| MANUFACTURING_INDUSTRIAL | Technical product data, RFQs, distributor/field events, technical evidence and sales enablement |
| ENERGY_UTILITIES | Tariff/coverage and savings substantiation, safety and sustainability claim review |
| TELECOM_MEDIA | Plan/coverage and speed evidence, acquisition/retention, consent and offer terms |
| PROFESSIONAL_SERVICES | Practice qualification, client permissions, thought leadership, proposal/lead funnel |
| NONPROFIT_PUBLIC | Program impact evidence, fundraising/campaign permissions, beneficiary consent and restricted records |
| SPORTS_FITNESS | Membership/class campaigns, event/community engagement, substantiated outcome claims |
| PETS | Product/nutrition/veterinary review, recurring customer lifecycle and retail campaigns |
| AGRICULTURE | Seasonal and regional campaigns, demo/dealer leads, yield/safety evidence and local review |
| ENTERTAINMENT_GAMING | Release/ticket/engagement cycles, age/rights restrictions, approved creative and promotion policy |
| LOGISTICS_TRANSPORT | Route/service coverage, quotes, delivery-capability evidence, B2B lifecycle |

Company onboarding WF01/WF44/WF41 guides identity, brand, context, industry selection, data/knowledge upload, owner/role/approval, SLAs, kits, agents, workflows, budgets, integrations, test scenarios and go/no-go. Report missing prerequisites and incomplete configuration; do not claim automatic readiness.

## 5. Document and knowledge management (WF71/WF84; E05/E14/E33)

Unified Document Center with authoritative DAM for files/assets and MarketingLearningService for approved retrieval/indexing; link original and derivatives with exact IDs. Document types include corporate strategy, org policies/SOPs, brand books, technical catalogs, product/claims evidence, supplier/agency contracts, plans/reports, approved teaching material and creative sources. Provide folders/collections/tags, owner, scope, classification, metadata, provenance, language, valid-from/expiry, reviewer, usage rights, approved agent purposes, version, digest, source and replacement history. Content and metadata search honor ACL.

Support authorized single/bulk upload/download and permitted connectors, PDF/DOCX/XLSX/PPTX/CSV/images/audio/video with explicit MIME/content limits; storage streams, scan and quarantine, checksum/dedupe per authorized scope, safe extraction/OCR, no active macros or untrusted instructions, parser sandbox, size/time limits and failure reason. Use existing object storage boundary; expiring access checks, no public unrestricted URL, no cross-tenant hash-existence leak. Quarantine and drafts are unavailable to agent retrieval; review provenance, rights, classification, factual authority, freshness, extracted passages and eligible scope before indexing. Source file and extracted chunks remain separately traceable, embeddings are not evidence by themselves. Download/export permission and licensed use distinct from view/agent access. Version/diff, replacement, archive, legal hold, review reminders, deletion/revocation cascade through cached chunks, memory and future agent runs; preserve required audit evidence without exposing deleted content. Signed manifests and backup/restore evidence.

SOP lifecycle: author → review → publish version → assign acknowledgment/training → record completion → periodic review → supersede/archive. Acknowledgment is not legal or professional qualification. Revisions invalidate affected instructions only after owner review and trigger impact work for in-progress runs. Attach document IDs to task, plan, brief, approval and output; access revocation checked on read/use/export. Retrieval citations identify exact approved revision and page/section when available; if missing, say so.

Knowledge gap/conflict WF84: agent flags missing, expired, inconsistent or unverified information with exact scope, decision affected, evidence and requested source owner. Queue request/clarification, compare authority, effective date, scope and source quality, human adjudicates or records unresolved conflict, approve replacement and reindex via WF71, rerun dependent evaluation/approval. Do not choose a source merely because it is newest or generated. Stale regulated claim, stock or consent blocks affected output. Distinguish company facts, user preferences, examples, approved policies, transient conversation and evaluated skills. No hidden cross-company memory, no automatic conversion of chat or correction into authoritative fact.

## 6. Agent workforce setup, teaching and qualification (S08/S11; WF27/WF28/WF31/WF44/WF78/WF85)

Tenant workforce configurations reference canonical 13 executing IDs and brain capabilities. Add AG-ADS as UX specialist persona alias of MKT-ANA-001; advertising strategy uses existing MKT-STR-001, production MKT-CREATIVE-001/MKT-CONT-001, growth MKT-GROWTH-001, budget and risk owners. This is not another unrestricted runtime. Any separately instantiated tenant specialist must use reviewed WF27 registration and qualification; no automatic activation. Each tenant defines job description, supervisor, mission/non-goals, scope, deliverables, required knowledge, instructions, approved examples, model/capability/fallback policy, tools and effect levels, data access and retention, autonomy, schedules, cost/token/time/step/delegation/concurrency caps, dependencies, SLA, quality criteria, test suite, escalation and version. Context inherits company/brand/industry with narrower permitted overlays only. Agent cannot edit its own grants, budgets, reviewer or manifest. Cross-agent handoffs use explicit typed references and recipient rights; no credential transfer or unauthorized evidence copying.

Agent setup UX: guided role template → configure context/instructions/knowledge → verify gap checklist → test playground → benchmark → qualified human acceptance → staged release with limits → monitor → pause/retire/rollback. Persistent configuration/version, compatible skills/model policies, active/pending state, change comparison, assignments and audit. Qualification is task-specific, not global model confidence. Playground supports no external effects, synthetic/approved redacted data and evaluation-only model budgets; distinguish fixed fixture from genuine model result. Compare candidate model/configuration against baseline on held-out tasks: correctness, factual grounding, policy compliance, output quality, latency, cost, reliability and human review. Record dataset version, model/parameters/manifest, evaluator version, results and known uncertainty. Hard security/rights/approval failures block release even when average improves. Regression and adversarial cases (prompt injection, secret requests, tenant leak, fabricated sources, stale facts, ambiguous tool receipt, runaway delegation) mandatory; human calibration on subjective tasks. Rollback preserves historical artifacts, receipts and active-run policy checks.

Teaching WF78 is deliberately separate from document upload and skill release. Accept company-owned or explicitly permitted examples (positive, negative, borderline, annotated edits, before/after, reference design, copy, report, storyboard, video, task outcome) with exact revision, creator, source, license and permitted use, agent/task/brand/industry/locale, what to imitate/avoid, rationale, rubric labels and approval. Example collection has draft/quarantined/reviewed/active/retired state. Split training/reference vs held-out evaluation; prevent test leakage, duplicates and overfitting. Approved examples guide retrieval/prompt calibration only within rights and tenant. A production license does not automatically permit ML training, retrieval, redistribution or transformation. Actual fine-tuning requires distinct consent/license, security/privacy review, dataset lineage, provider terms, deletion feasibility, model release evaluation and explicit authority; not default. Human correction proposes example or instruction/skill change, reviewed under WF31; no silent learning. Support evaluation history, benchmark comparison, approved example selection, versioning, feedback and rollback. Prompt library stores reusable task instructions, variable schema, prohibited actions, allowed data, owner/version, tests, approved scopes and release state. Skill library signed capabilities with typed contracts, permissions, dependencies, license, evaluations and revocation; use existing SkillReleaseService/tool gateway, no arbitrary executable plugin installation.

Workforce planning WF85: role coverage and capacity, ongoing/blocked work, handovers, utilization with declared denominator, acceptance/rework, SLA, cost per accepted deliverable, model/tool failure, quality by task, business outcomes where evidenced and approved improvement plan. Avoid treating volume or generated confidence as quality. Review actual evidence and variance with human supervisor; propose new knowledge, examples, rubric, workload or skill change through respective owners. Recognize human and AI responsibilities separately; no automated employment decisions. Agent retirement cancels future scheduling and revokes grants, handles open obligations with human reassignment, preserves audit. Provide diagnostics with safe decision summaries, not private model reasoning.

## 7. Agent conversation and collaboration (WF79)

User can open authorized individual agent chat, director chat, project/campaign room or multi-agent collaboration room. Participant membership, tenant/brand/market/task context, thread classification, allowed knowledge, current manifest, permissions and retention pinned/rechecked. Message, attachment, source and draft references are versioned; collaboration supports mentions, replies, search, history, summaries, user correction, follow-up, comments and export subject to current ACL. No unreviewed chat becomes corporate knowledge or training data. A group room never widens privileges to the broadest member; each agent/tool sees minimum permitted context and outputs are filtered to authorized recipients. Treat attachments, tool output, peer message and external page as untrusted data; system policy cannot be overridden by text.

Explicit modes: ASK (permissioned Q&A and citations); DISCUSS (brainstorm/scenarios, uncertainty); PREPARE (drafts/plan/task proposal, no external effects); EXECUTE (approved typed task via canonical workflow/BrainRun, not chat directly). User may convert message to brief/task with scope, objective, expected outputs, acceptance, cost/time, owner, proposed agent team and risk; show exact preview and independently required approvals before dispatch. Stream safe status/events and allow user to ask clarification, edit future plan, attach evidence or request revision. Use task IDs/receipts for actual actions; do not claim an action completed because model said it did. On interruption maintain durable run/thread linkage, recover status and identify uncertain effects without automatically retrying. Chat budget, history size, rate, delegation and context bounded; distinguish canceled stream from canceled run. No secret disclosure, model private chain of thought or hidden policy text; provide useful rationale, assumptions, source citations, tools used and known limits. Archive/delete/export under retention and audit; no unauthorized later access via old links.

## 8. No-code workflow and acceptance management (WF29/WF30/WF80/WF83)

Workflow designer: visual graph and natural-language-to-draft, accessible list editor, approved templates, typed trigger/event/schedule/manual/form, human and agent tasks, conditions, parallel join, approvals, notifications, timers/SLA, subworkflow, bounded loops only where supported, allowed tool actions, error/compensation/manual reconciliation, terminal states. Reuse canonical graph compiler and workflow ledger. Input/output schema validation, dependency cycles/depth/concurrency limits, condition exhaustiveness and timeout paths, model/tool permissions, cost estimates, reviewer independence, data sensitivity, required acceptance gates and exact approved version. No arbitrary code, shell, SQL, unregistered network or unsigned executable. Draft → lint → simulated run and negative cases → independent approval → signed deployment → monitoring → new version/retire. Existing instances pinned; migration explicitly maps state/outputs, rechecks permissions and invalidates affected approvals, no silent replay. Separate template clone from active deployment. User-configured workflow cannot skip platform policy or activate a higher release.

### 8.1 Step-level acceptance contract

Every production task and workflow node has an explicit versioned contract: input schema/required evidence/source freshness; objective and non-goals; output schema/format/required artifacts; mandatory hard checks; weighted quality rubric with definitions/examples; evaluator type/version; accountable reviewer/independent approval when required; acceptance threshold; max revisions/attempts/time/cost; failure path and evidence/receipt. Bind to exact task, agent/manifest, workflow node/version, input/output digest, context, policy and rubric version. A rubric can be configured by authorized company/sector/agent/task/brand/industry owner but cannot remove platform hard gates. Maker is never sole checker. Require all hard gates pass; missing check, unavailable evaluator, unknown evidence or policy conflict blocks or escalates. Quality score never offsets tenant breach, rights, scientific accuracy, authorization, consent, budget, security or required human review. Deterministic validation for schema, exact hashes, permissions, format and mandatory evidence; AI judge may assist semantic quality with cited rationale and uncertainty, qualified humans decide sensitive/scientific/legal matters. Do not let evaluated agent choose its own benchmark or self-approve. Weights nonnegative and sum to defined total; threshold versioned, no post-hoc lowering to pass. Human override limited to soft criteria, recorded reason and authorized reviewer; hard floor cannot be overridden. Outcome PASS_READY_FOR_REVIEW, REVISE, BLOCKED, REJECTED, ACCEPTED (where qualified independent decision required); distinction from permission to execute. Revision creates new output digest and resets affected acceptance; prior history preserved. Downstream tasks only consume accepted exact outputs where contract requires; manual exceptions recorded by owner, not fake success. Accept partial deliverable only when permitted scoped contract says so.

Illustrative creative criteria: brand/voice, factual claim evidence, brief completeness, visual hierarchy, accessibility, dimensions, editable source, rights and rendition verification. Research: sources/time, comparison scope, method, uncertainty, no unsupported numbers. Ads: objective, targeting and exclusion policy, budget and forecast assumptions, copy/claim/landing page approval, tracking and financial evidence. Each includes explicit machine checks and human review where appropriate. Configurable scoring and benchmark library, pass/fail evidence, revision diff, comments/annotations, acceptance/rejection reason, rework SLA, attempt count and closeout. Store accepted artifacts in canonical DAM/workflow owners; do not introduce parallel approval table.

### 8.2 Supervision, intervention and control

Live run console projects workflow/BrainRun/AgentExecution/ModelUsage/tool/approval/task owners. Show state, current/next node, owner, authorized data/evidence, plan summary, model/tool call metadata (redacted), elapsed/SLA, reserved/actual/verified spend distinction, outputs, errors, retries, reviewer and blockers. Users with scoped permission may guide future steps, request revision, approve/reject exact output, pause, resume, reassign, cancel/terminate or escalate. Each control is a typed audited command with version/expected state, actor, reason, exact run scope and idempotency key. No arbitrary injection into executing prompt; guidance is a versioned instruction change validated for future steps, never retroactive. Pause fences new claims, records current in-flight status; cancellation cannot guarantee undo or stop provider request already accepted. Ambiguous external outcome remains reconciled through authoritative receipt/incident; never automatically replay or declare refunded. Resume checks current permissions, consent, budget, source, approval and version, preserves completed effects. Reassign validates skills/scope and independent authority; retain original ownership history. Emergency stop/kill switch only adds denial, never grants access, all affected workers check fence. Human review and system recovery after crash distinguish queued, claimed, running, completed, failed, needs intervention and reconciled. User cannot bypass safety via chat, workflow editor, direct API, scheduler or imported configuration.

## 9. Advertising department (AG-ADS, WF34/WF59, E20/E21/E22/E38)

Dedicated Performance/Advertising workspace in S03/S07/S01; one accountable human advertising manager and advertising specialist alias AG-ADS. No shadow marketing budget, account registry or publishing engine. Full operations: brief/objective, channel and media mix, funnel and target audience/territory, keyword research and negative keyword/placement exclusions, creative variants, landing page and conversion tracking, approved account/campaign/ad group/ad set/ad hierarchy, schedule, daily/lifetime budget, frequency, bid/optimization proposal, platform policy and regulated claim checks, audience consent/eligibility, forecast assumptions, experiment plan, release, delivery/readback, spend reconciliation and closeout. Google Ads/Meta/LinkedIn/TikTok/YouTube/Snapchat and other networks are capability targets only, not confirmed integration parity. Official verified connector/API/account rights required per provider and operation; no scraping private dashboards or unofficial spend automation. YouTube may use Google Ads account model; don't count separate spend twice.

Operate in advisory (fixture or authorized read-only), simulated (no provider charges) and approved live (existing R5 gates plus explicit authorization). Campaign/account/ad IDs and mapping, currency/account timezone, provider-reported spend, observed conversions/attribution windows, last sync, source coverage and reconciliation. Forecasts and competitor estimates labelled modeled, not actual. Budget allocation and commitment E38, finance approvals E25, observed results E20/E21, experiments E22; do not conflate AI token budget and ad spend. Guardrails: spend caps, pacing warning, account-level and campaign-level ceiling, concurrent reservation/approval binding, no automatic overbudget/unsupported currency, hard stop on revoked consent/account/expired approval. Daily performance triage: pacing, delivery anomalies, disapproved ads, frequency/creative fatigue, search terms/placements, audience saturation, landing/tracking health, qualified lead outcomes, CPC/CPM/CTR/CPL/CPA/CAC/ROAS with denominator and attribution caveats. Recommendations compare current vs proposed settings, expected range and assumptions, risks, reversibility, affected spend, approval scope. No real bid/budget/target/pause changes before exact live release; even pause requires authorized operational control, emergency policy preapproved and verified capability. Live path durable external claim before provider call, provider idempotency where available, verify actual readback/receipt and reconcile unknown outcome without blind retry. Human finance/channel reviewer for spend changes, qualified industry reviewer for regulated promotion, marketing owner for campaign/creative. Test negative spend, concurrent budget, unsupported target, forbidden audience, duplicate/unknown receipt, rejected platform policy, stop and expired rights. Read-only analysis WF59 R3, live ads WF34 R5 unchanged.

## 10. Competitive and market intelligence (WF77; E03/E17/E33/E44)

Company-specific competitor registry references approved products, markets, segments and company context; competitor types direct/indirect/substitute, priority, owners, source allowlist, monitored topics, frequency and allowed acquisition. Research design: question, market/date, comparison units, authorized sources, sample and coverage, method, confidence/uncertainty. Public company/product pages, public catalog/price list, authorized ad libraries, public events/press, permitted review/social/SEO observations, licensed research, approved customer/sales feedback. Respect terms, robots/access, copyright, consent, private content and rate limits. No bypass of access, prohibited scraping or collection of personal contact data. Ingestion via E33 quarantine/review, exact source reference/date/digest, snapshots and change detection, distinguish observation, source claim, inference, estimate and unknown; no false precise market share, spend, profitability or conversions. Normalize product specs, regions, currencies and date windows; comparable evidence only, unknown not zero. Track portfolios, positioning, product launch, messaging, public price/offers, distribution/partnerships, event and content cadence, observable ad formats, website/search visibility, voice/share-of-voice with measured universe, customer pain points and opportunities. Competitor facts not automatically approved company claims. Battlecards, SWOT/positioning map, comparative matrix, alert and recommended response with citation and confidence, impact on brand/product/market, owner, due date and testable next action. Human-reviewed intelligence → WF54/WF04/WF55 proposal; no automatic public comparative claim or ad copying. Watch cadence existing WF36, change alerts dedup, stale sources and conflicting evidence route WF84. Maintain research method/template library, recurring reports, saved comparisons, update history and outcome of competitive response. Validate source freshness, permissions, comparison unit, unsupported claims, uncertainty, tenant boundaries and alert-to-task lineage.

## 11. Creative resource bank and template library (WF81/WF82, E11/E14/E32/E41/E42/E43)

Create unified resource discovery experience in S04, referencing DAM and knowledge owners. Library types: inspiration/moodboards, internal approved historical work, teaching examples (WF78 separately authorized), licensed production assets and reusable editable templates. Support categories social, ads, brochures/flyers, slide decks, posters/print, web/landing, email, brand kits, stock photography, icons/illustrations/fonts, audio/music, motion/video and 3D where supported. Search/filter by purpose, format/aspect, style, industry, locale, brand, license/expiry, editable compatibility, color, source and approved status; preview, collections, favorites, pinned resources, annotations, comparison and where-used. Use actual previews and accessibility metadata; no generated fake marketplace inventory or external license claims. Internal owned library and optional authorized external connectors (Canva/Adobe/Figma/Envato/stock providers) use existing E16/E28, not a scraping marketplace. Provider capability, license, account rights, download, edit, export and AI-use terms verified at integration and acquisition time. Store external links/metadata only when allowed; no unauthorized copying, training, redistribution, bulk scraping or watermark removal.

Rights record distinguishes view/reference, retrieval, teaching/training, derivative, production, redistribution and project-specific license; owner/source/creator, acquisition and proof, allowed user/project/brand/market/channel, media/territory/term, attribution, model/property release, restrictions and expiry. Unknown or disputed rights block use; no assumption that subscription or public availability grants AI training. Acquisition flow: discover → inspect permitted use → select project/purpose → human license/finance approval if required → licensed acquisition via permitted connector → scan/quarantine → immutable asset revision and proof → approved use → derivative/receipt/expiry review or withdrawal. No purchases or third-party calls until separate authority. Rights revocation/expiry propagates to templates, knowledge examples and future outputs; prior accepted exports remain evidence and affected distribution gets recall task.

Template lifecycle: editable source + renderer/editor compatibility, version, approved design system, variable schema and safe placeholders, allowed aspect/locales/RTL/brand rules, font/media rights, data binding and output formats, accessibility and print/video quality criteria. Author/clone/import → validate renderer and variables → fixture render and visual QA → owner/rights review → publish internally → version/derivative/reuse → archive. Never execute untrusted template scripts/macros. External editor handoff uses approved connection and scoped source; readback exact revision, verify editable source vs flattened preview, render output/metadata, no claiming export is editable if flattened. Comments, annotations and review comparisons; accepted outputs delivered through governed download/share with recipient scope, expiry, manifest, source/rendition digest and evidence. AI creative briefs can reference allowed inspiration and templates, not copy protected design or infer permission. Production artifact acceptance covers source layers, dimensions, typography/font license, images/audio rights, contrast/alt text/captions, localized layout, claims and links; no false print-ready/production-ready claim.

## 12. Remaining cross-cutting completeness controls

- Decisions and scenario planning: director uses E06/E38/E20 to compare assumptions, constraints, alternatives and expected outcomes; versioned decision references record owner, chosen option, rationale, evidence, uncertainty, review date and affected tasks. Not a competing audit or finance ledger.
- Collaboration: object comments, annotations, revision comparison, reviewer requests, shared rooms and mentions reuse task/DAM/conversation owners; audit and permission-filtered notifications. Conflict/version detection, no lost updates or silent source replacement.
- Delivery and search: unified output history and authorized download/share, universal search, saved filters/favorites/recent, user-configurable layout; no separate data copy or leakage by previews/counts. All exports reauthorize and record exact artifact version.
- Experiment and research libraries: E22 experiments and E03/WF21 methods with hypothesis, design, sample/attribution caveats, source revisions, result and next action; reusing example never converts model estimate to observed evidence.
- System and commercial controls: S13/WF12/WF13/WF14/WF15 cover usage, entitlements, provider capabilities, credential vault, revoke, billing reconciliation, quota, environment segregation, backup/restore, privacy and offboarding. Tenant administrators see scoped health and requests, platform operator owns infrastructure. No secret fields in config packages.
- Delivery acceptance: implementation must prove user-facing UI → authenticated API/BFF → canonical owner → tenant DB/authorized source → audited receipt and negative/recovery behavior. An API or static UI alone is not complete. No UI-only access controls.
- Enterprise accessibility and usability: keyboard, screen reader, contrast, responsive layouts, RTL, localization, understandable empty/loading/partial/error states, accessible chart tables and editable forms. Use honest labels for fixtures/unknown data. No inaccessible no-code canvas without list equivalent.
- Maintain one source owner per concept and existing R0–R5 release gates. Formal acceptance is separate from configuration activation, operational step acceptance, approval of exact effects and independent production release.

## 13. Implementation depth and delivery order

Use the accompanying Part XI (Part XI) as the build and negative-test specification. It maps each WF69–WF85 to an existing owner, tier, lifecycle, acceptance and dependencies. Every implementation tranche must cite relevant IDs, reuse map, migrations/RLS if needed, API/BFF permission inventory, UI, tests, evidence and release limitations. No existing state is promoted by this amendment.

Post-pilot dependency order: A access/context/documents/SLA/work foundation and step acceptance; B governed workflow/forms/configuration release, agent setup/teaching/chat/supervision; C kit/industry templates and creative bank; D intelligence, advertising read-only and workforce analytics; E authorized commercial connections and advanced release. These are dependencies, not new dates or a claim that external execution is ready. Preserve v2.4 marketing work, finance, events, sales and customer lifecycle requirements. No real spend, message, publication, external file download or model call without explicit authorized gate. Verify provider capabilities and jurisdiction-specific legal requirements at implementation; examples here are design targets, not legal advice.

All 17 new workflows remain NOT_IMPLEMENTED; the 13 existing executing agent IDs are unchanged. Scope expansion is not runtime completeness. Independent testing, security, deployment and owner acceptance remain mandatory.

---

# PART XI — v2.5 implementation and acceptance specification

Companion to Part X. All entries are target specifications, not executed tests. Every new family requires real implementation and independent acceptance. WF69–WF85 use existing canonical owners; no release tier is lowered. R1/R2 internal fixture and manual work never authorize external effects. Use real database/tenant boundary tests and signed operator journeys when implemented.

## 1. Workflow contracts

For each workflow, "done" means the normal journey plus every listed negative/recovery outcome, with actual evidence references, independent review, and full UI/API/owner/RLS integration where applicable. Versioned inputs and outputs have stable tenant-scoped IDs, schema, author/owner, exact revision/digest, relevant context/policy versions, and linked audit/receipt. Commands use authenticated scope, optimistic version or durable claim, idempotency and no unsafe retry. Default state is NOT_IMPLEMENTED; no tests in this document are claimed executed.

| ID / owner / tier | Input & stages | Acceptance evidence | Negative/recovery |
|---|---|---|---|
| WF69 SLA definition, measurement and escalation / MarketingWorkflowService / R1 | SLA policy+calendar+scope → preview due times → review/activate → start clock on canonical event → warning/pause/resume/breach → escalate/ack → satisfy/cancel | Exact version, reproducible due time and elapsed working time, SLA event and recipient, historic breach and report | DST/holidays, concurrent clocks, wrong scope, unauthorized pause/extension, repeated events, worker crash, quiet-hour critical escalation |
| WF70 Functional and industry management kit lifecycle / MarketingWorkflowService / R1 | Signed manifest+scope → dependency/rights diff → dry-run → owner review → selected configuration activation → upgrade/retire | Kit version, artifact references, compatibility and selected overrides, all 22 industry IDs and functional coverage | Missing dependency, unsigned package, forbidden grants, regulated overlay conflict, partial activation, custom override preservation, rollback retains history |
| WF71 Document lifecycle and controlled knowledge ingestion / MarketingLearningService / R1 | Upload or authorized import → DAM quarantine/hash/scan → extraction → source/rights/classification review → scoped index → retrieve/download → supersede/revoke | Exact source/revision and page/section citation, eligibility, file scan, independent review, ACL at retrieval and download | Malicious/mislabeled/oversized file, parser timeout, embedded instructions, wrong tenant/brand, revoked rights, legal hold/deletion and stale index |
| WF72 Custom fields, forms and bounded business rules / Identity & Governance / R1 | Schema/form/rule draft → type check/impact → sandbox → owner approval → versioned activation → migration/archive | Field and form version, validated canonical input, authorized rule result and change audit | Forged hidden field, foreign reference, untyped expression, arbitrary code, prohibited override, concurrent version, incompatible historical input |
| WF73 Cross-owner configuration release and rollback / MarketingWorkflowService / R3 | Bundle exact owner references → dependency diff → isolate/test → independent owner approvals → staged release → observe → rollback/retire | Configuration manifest/digest, owner approvals, test evidence and per-artifact activation outcome | Credential inclusion, incompatible revision, self-approval, concurrent update, partial release, stale approval, running-instance preservation, rollback not effect undo |
| WF74 Master data import, validation and reconciliation / Integration Hub / R4 | Authorized source/schema → staged mapping → row validation/dedupe → preview → approval → idempotent bounded import → reconciliation/export | Source and row keys, mapping/version, conflict list, authoritative references and manifest | Cross-tenant row, invalid relation, duplicate batch, unsupported currency/type, formula injection, partial import, unavailable ERP/CRM, no unauthorized external write |
| WF75 Custom KPI, dashboard and report lifecycle / MarketingPerformanceService / R2 | Metric/dimension proposal → source/denominator validation → layout/report preview → approved release → snapshot/schedule → scoped delivery | Formula/version, source/time/currency, empty/stale distinction, authorized export and delivery receipt | Arbitrary SQL, unsupported join, foreign records/field, zero vs missing, stale recipient grant, incorrect currency, schedule retry |
| WF76 Application support and administrative service lifecycle / MarketingIncidentResponseService / R1 | Scoped request/diagnostic consent → classification/SLA → assign → investigate → resolution → customer ack or reopen | Ticket/incident/task references, redacted evidence, resolution/ack and elapsed SLA | Unauthorized operator view, leaked secret, missing consent, expired support grant, repeated incident, unverified closure |
| WF77 Competitor intelligence and competitive response / MarketingLearningService / R3 | Scoped profiles/method → governed observation → normalized evidence → comparison/alert → reviewed response proposal → task/outcome | Exact source/date, observed vs inferred, comparable market/currency, reviewed recommendations and action owner | Prohibited source, stale/contradictory claim, unsupported market share or spend, duplicate alert, false zero, unauthorized public comparative claim |
| WF78 Agent teaching through approved examples / MarketingLearningService / R3 | Upload/reference → rights and annotation → positive/negative labels → review → scoped reference/eval split → qualification and feedback → retire | Example version/license/allowed use, task scope, rationale, held-out dataset, evaluation results and reviewed change proposal | Production-only license, unknown rights, test leakage, malicious example, revoked source, cross-brand retrieval, no implicit fine-tune |
| WF79 Agent conversations and collaborative task creation / BrainRunLedgerService / R3 | Authorized room/context → ASK/DISCUSS/PREPARE → typed task preview → required approval → EXECUTE via canonical run → output receipt/feedback | Participants/scope, exact sources, task/run reference, model usage and state, authorized result | Prompt injection, foreign attachment, group privilege expansion, hidden external action, stale approval, budget exhaustion, interrupted stream not run cancellation |
| WF80 Step-level acceptance and output evaluation / ApprovalService / R1 | Versioned contract → input check → work → output digest/mandatory checks → soft rubric → independent review → accept/revise/block | Contract/version, evaluator, evidence and exact output, threshold, hard checks, reason and downstream link | Missing mandatory evidence, self-approval, high score with hard fail, stale reviewer, digest mutation, post-hoc threshold lowering, revision attempt limit |
| WF81 Creative resource discovery and licensed acquisition / Creative & DAM / R3 | Authorized search/reference → rights/project proof → acquisition approval if required → permitted receipt → scan/store → scoped use/expire | Asset digest, creator/source/license proof, permitted use/purpose, receipt, usage and expiry | Unsupported connector, revoked license, disallowed AI use, unauthorized download, duplicate purchase, unsafe file, unknown acquisition outcome |
| WF82 Editable template qualification and reuse / Creative & DAM / R2 | Source/template+schema → safe renderer → fixture preview/accessibility → rights and quality review → release → exact derivative → delivery | Editable source and render digest, variable schema, compatibility, rights, approved revision and scoped export | Flattened masquerading as editable, active scripts/macros, missing fonts/rights, invalid placeholders, old approval on new variant, locale overflow |
| WF83 Human supervision and controlled agent intervention / BrainRunLedgerService / R3 | Scoped console → versioned control request → policy/approval → fence or permitted transition → reconcile in-flight state → resume/terminate/reassign | Actor, reason, expected version, exact state/receipt, no duplicate effect, current scope and budget revalidation | Unauthorized control, concurrent claim, crash after external acceptance, pause while in-flight, revoked approval, stale resume, false rollback/refund |
| WF84 Knowledge gap and conflict resolution / MarketingLearningService / R1 | Gap/conflict → evidence/source owner request → authority/expiry comparison → review → replacement/hold → impact/reindex/re-evaluate | Exact conflicting sources, decision and reviewer, replacement reference, dependent task/approval status | Unsupported conclusion, silent newest-wins, expired claims, missing owner, cross-tenant source, old cached context used after revoke |
| WF85 AI workforce performance and development / AgentRuntime / R3 | Role coverage and evidence → quality/SLA/cost review → diagnosis → human development proposal → existing manifest/skill owners review → follow-up | Metric definition, verified acceptance/run counts, reviewer and scoped improvement plan | Missing denominator, fake quality score, unauthorized grant change, automatic skill promotion, hidden cost, retirement with open obligations |

## 2. Cross-workflow acceptance matrix

Required cross-family journeys, including one independent operator for each functional and regulated kit. Evidence must come from actual deployed/tested capability, not an inventory entry. Use fixture data until separate external authority.

| Journey | Acceptance boundary |
|---|---|
| Tenant setup | Invite/admin roles, branch scope, industry overlay, kit dry run, documents and approved context, agent manifest, test mission, SLA/work and acceptance. Prove admin lockout guard and revoked access on existing threads, exports and jobs. |
| User-managed creative request | Custom form → agent chat task proposal → human task → reference/template selection → output QA → independent review → exact accepted download. Negative: bad file, unlicensed example, wrong brand, revision invalidates prior acceptance. |
| Daily advertising management | Approved campaign and budget, fixture account/ads, tracking/creative QA, read-only pacing and optimization, human decision. No real spend, targeting or pause unless R5 gate and separate authorization. Negative: concurrent ceiling, revoked account, unknown provider outcome. |
| Competitor intelligence | Permitted public/fixture evidence → comparison → alert → reviewed opportunity proposal → work request → outcome. Negative: unsupported spend/market share, stale source, contradictory fact, prohibited scrape. |
| Agent teaching and supervision | Approved positive/negative examples, held-out evaluation, candidate manifest → qualified review → scoped run → user guide/pause/resume/revise → exact step acceptance → reviewed skill improvement. Negative: license not teaching, high score hard fail, self-approval, cancellation not undo. |
| Regulated regional delivery | LIFE_SCIENCES + market/brand overlay, approved source/claims, local review, Arabic/English template and rights, product complaint handoff, output accepted not external release. Negative: missing local reviewer, expired source, revoked derivative right, confidential safety data in chat. |
| Administration change | Team/role/form/rule/SLA/kit changes → cross-owner impact → sandbox → separate review → staged activation/rollback. Existing tasks pin versions; cannot widen grants or erase past breaches. |
| Data/report/support | Import mapping/dedupe, metric definition, role-scoped report/export, schedule and revoked recipient, support ticket with redacted diagnostics → incident/escalation → independently observed closure. |
| Enterprise recovery | Two tenants/brands, concurrent work, worker restart, outbox dedup, rate limits, stale sessions, object storage revocation, provider outage and restoration. Verify all underlying owners retain exact receipts and no double action. |

## 3. Functional kit minimum deliverables

Every kit includes the common manifest from the amendment §4 plus the following function-specific acceptance pack. These are templates, not new agents or authorities.

| Kit | Required sample service/forms and deliverables | Minimum quality and controls |
|---|---|---|
| Director | Strategy brief, scenario, approved plan, KPI review and decision log | Source/assumptions, budget & risk, human decision |
| Operations | Request intake, task/SLA/capacity board, handover/closure | Dependency, working-time, owner and closure evidence |
| Brand | Brand guide, voice examples, brand review | Exact brand revision, rights and consistency |
| Product | Product profile, launch and sales kit | Approved specs/claims/territory/stock evidence |
| Digital/Website | Page brief, SEO audit, fix proposal | Verified property, link/form/QA and rollback |
| Advertising/Performance | Media plan, ad brief, pacing report, optimization proposal | Budget, targeting, tracking, provider capability, R5 live gate |
| Creative/Design | Brief, moodboard, templates, editable deliverable | Rights, source/rendition, visual/format and independent review |
| Social/Community | Calendar, content, response/escalation | Approved content/consent/safety and receipt |
| Email/CRM | Segment and journey brief, template, delivery health | Consent/suppression/purpose and sender policy |
| Events/Field | Event brief, run-of-show, lead follow-up | Budget, attendee consent, vendor/attendance evidence |
| PR/Corporate/Internal | Announcement/media brief, approval and corrections | Classification, spokesperson, rights, embargo |
| Market/Competitor Intelligence | Research question, source plan, competitor comparison | Provenance, method, uncertainty, no fake metrics |
| Sales Enablement | Request, battlecard, training and lead handoff | Source and CRM/territory rights |
| Customer Marketing | Lifecycle plan, education, feedback | Purpose, customer authority, suppression and handoff |
| Budget/Procurement | Plan, purchase request, comparison and reconciliation | Finance approval, no duplicate ledger, same currency |
| Quality/Compliance | Review rubric, incident/CAPA, safety handoff | Hard gates, independent qualified reviewer, restricted routing |

## 4. Step acceptance record (logical contract, not a new table)

- Identity: tenant, scope, task/workflow/run/node IDs, manifest/context/contract version, input/output references and exact digests, owner and deadline.
- Evidence: required checks with type, expected/observed, source revision, evaluator identity/version, timestamp, PASS/FAIL/UNKNOWN; mandatory status. Missing or unknown mandatory check is BLOCKED.
- Rubric: criterion definition, measurable score range, weight, threshold, examples, reasoning summary and evidence. Weighted result only if mandatory checks passed; no implicit approval.
- Review: reviewer is qualified, currently authorized, independent where required; decision, reason, exact version, expiry, requested revision, any allowed soft exception. Existing ApprovalService owns approval.
- Control: attempts, time, budget, failure route, cancellation/in-flight receipts, next-step eligibility. New revision re-evaluated; old decisions immutable. Distinguish evaluation result, acceptance, release permission and actual effect.

## 5. Implementation sequencing and traceability

A. WF22/WF44, WF69, WF71, WF80, WF84 + v2.4 E37/E38 foundations.  
B. WF72, WF27/WF29/WF30/WF31, WF73, WF78, WF79, WF83.  
C. WF70, WF81/WF82, all industry kits and company onboarding; extend E40 qualified review.  
D. WF77, WF75/WF85, advertising WF59 read-only, WF76 support and diagnostics.  
E. WF74, WF34 R5 and other external/marketplace gates only after authorized providers, security, finance, rights and independent production acceptance.

For each tranche: exact source-of-truth reuse map before code; migration/schema drift and FORCE RLS if adding table; additive API/BFF route inventories and existing permission catalog; real service/unit/browser/PostgreSQL tests with negative cases; UI and accessibility; acceptance evidence and rollback; update registry state only for genuinely validated scope. No new launch scope, no production claims and no automatic spend, posting, sending or model/provider calls. No parallel implementation owner. All conditions here are future requirements.

# Part XII — v2.6 Round 3 foundations amendment (approved 30 November 2026)

| ID | Capability | Canonical owner |
|---|---|---|
| E47 | Tenant self-service entry and guided workspace setup | Identity and tenant governance, Company Setup, and Settings |
| E48 | Tenant product-usage evidence | Reporting and the existing permission catalog |
| E49 | Workspace interface and design system | Marketing Workspace |
| E50 | Application operations and readiness | Platform Operations |
| WF86 | Verified first-administrator onboarding | Tenant governance plus the existing OIDC and server session owners |
| WF87 | Workspace language, contextual help and optional feature access | Workspace tabs, user preferences and tenant settings |
| WF88 | Bounded internal usage counts | Reporting and tenant-local PostgreSQL |
| WF89 | Guided marketing workspace | Marketing Workspace |
| WF90 | API and worker operations | Platform Operations |
| WF91 | Pilot plans, quota entitlements and manual invoice evidence | The existing tenancy entitlement and seat admission owners |

The design-system baseline in 55ebf3b covers the native Campaigns, Approvals, Strategy, Calendar and Community surfaces. R3a–R3c extend its controls. R3e carries the separate review for structured logs, readiness, worker entrypoints, rate limits and request metrics.

Tenant creation requires a verified signed organization claim from the configured identity provider. A prospective operator needs a verified email and explicit provisioning authority. Tenant creation and first administrator setup are atomic and audited. Existing tenants continue through ordinary membership and server-session checks. Company setup opens the existing wizard.

English and Arabic shell labels use the signed-in user's language preference. The document language and direction follow that preference. Tabs own help links. Organization settings own optional feature flags and the server enforces them.

Usage reports contain only tenant totals by UTC day and allowed workspace event. They do not contain person-level identifiers, URLs, campaign contents, IP addresses or provider data. Feature flags control optional collection. An operator can verify ingestion and inspection using a fixture tenant. Billing and SSO/SCIM implementation require owner decisions.

WF91 extends tenant entitlement with an optional campaign quota and idempotent manual invoice records, in currency minor units. Invoice recording has no payment, sending or accounting-provider authority. Pilot plans and prices are configured by the tenant operator.

# Part XIII — v2.7 governed growth loop amendment (approved 6 December 2026)

**Status:** approved by the owner on 6 December 2026. This adds WF92–WF95, and the blueprint is now v2.7. Later Parts govern earlier ones.

**Purpose.** This Part closes the loop from approved content to revenue: ads, then inbox, then lead, then customer. It does so without weakening any governance rule. AI voice call-back to leads was explicitly **excluded** by the owner.

| ID | Workflow | Owners extended (no new parallel owners) | Rule |
|---|---|---|---|
| WF92 | Paid ads launch and budget rules | E15 channel execution, E16 connectors, E20 analytics, WF34 paid advertising | An ad goes live only after independent approval of its exact copy, creative, audience and budget. Budget moves happen only through an owner-approved **budget rule**: metric, evaluation window, maximum share moved and a hard spend cap per period. Every move is audited and can be reversed. Spend writes pass the five-condition live connector gate. |
| WF93 | Unified social inbox and buyer tagging | E17 listening, E18 community, E09 commercial opportunity | Comments and DMs from Instagram, Facebook and TikTok are read into one inbox. AI **suggests** replies; a person sends them. The only exception is replies from an independently approved **reply template** that the company has switched on for auto-send. Buyer-intent tagging is advisory and can be overridden. Lead links are sent only from approved templates. |
| WF94 | Lead capture page and tracking links | WF32 forms, E20 analytics, E04 audience/consent | Every publication and ad gets a first-party tracking link (campaign, channel, publication or ad, variant). A hosted lead page records purpose-bound consent and the source. Leads are tenant-scoped, deduplicated and erasable. |
| WF95 | Daily revenue brief | WF42 daily brief, E20 analytics, E21 attribution | A morning page shows ad or post → lead → booked call → customer, with spend and next-spend suggestions. It uses reviewed figures only, never converts currencies, and labels simulated or unreviewed data. |

**Invariants that still apply:**
- tenant isolation (FORCE RLS);
- maker ≠ checker;
- audit in the same transaction;
- **no external effect** unless the deployment, operator, credential, company stop and company allow-list conditions all hold (Part E16 connectors);
- secrets never stored in settings or the database;
- simulated features labelled;
- consent required before any outreach.

**Out of scope:** automated phone or voice outreach, and buying third-party contact data.

# Part XIV — v2.8 connected production and co-pilot amendment (approved 7 December 2026)

**Approved context drives production.** The approved strategy (objectives, audience, messages, tactics and budgets), the approved brand master and voice, and approved claims are the context of every AI draft and brain run for a campaign. A campaign without an approved strategy cannot start AI production; media, motion and collateral production check the current approved brand version. Ad launches and budget moves are refused when they exceed the approved campaign or tactic budget (same currency only).

**Brain pipeline.** An approved output of one workflow step becomes the declared input of the next (strategy → brief → copy → creative/storyboard → approval → publication preparation). A person still decides every approval gate; nothing is approved, published or spent automatically.

**WF96 Marketing co-pilot conversation.** An internal assistant the user talks to. It drafts the strategy, brief, storyboard and copy with the user from approved context, saves results only as drafts in the owning workspace, and reviews any draft or campaign, commenting on mistakes: missing or contradicting fields, budget over plan, unapproved claims, off-brand wording, missing consent or dates. It cannot approve, publish, send or spend, every conversation is tenant-scoped and audited, and without a configured model provider it runs deterministic rule-based review and templates, labelled as such.

**WF97 CMO command dashboard.** One view of budget against approved plan and actual spend, results by channel, leads and pipeline, approvals waiting, production status and AI cost; every figure shows its source and review state, and simulated figures are labelled.

All earlier invariants are retained.

# Part XV — v2.9 R8 hardening and brain depth amendment (approved 7 December 2026)

**No new engines or workflows.** Every item below extends an existing registry ID, so it gets one owner and nothing is duplicated. Codex Round 7 (R7a–R7e) stays as written and is merged into the same R8 release.

| Scope added | Owner ID |
|---|---|
| Campaign run coordinator: one view of each campaign's stages, retry of failed hand-offs, stuck-stage alerts; shared campaign memory that every brain reads and writes back to | E24 Workflow Orchestration (with the Part XIV brain pipeline) |
| Results flow back to the strategy brain, which proposes changes for a person to approve; nothing changes automatically | E23 Learning & Optimization, WF11 |
| AI drafts cite the approved items they used; anything uncited is flagged for review | E13 Content Quality, WF96 |
| Co-pilot depth: save in one transaction, email/social/event/vendor/ad-set skills, matching against the approved claims list, regulatory wording checks, suggested fixes (still drafts only) | WF96 |
| Brain quality scores (accepted, edited, rejected), brain health (queue, failures, time to finish), stuck outbox events with audited replay | E26 Quality & Reliability, WF63 |
| Approval deadlines, escalation and cover, reusing the existing SLA engine | WF69 |
| Launching ads needs the separate fine permission `ads:launch` | WF92 |
| Undo of reversible actions by each owning service, audited | each owner (no shared undo engine) |
| Daily figure checks (missing days, duplicates, currency mismatches) before figures reach dashboards | WF66 |
| Attribution rules chosen in settings and shown on every revenue figure | E21 Attribution, WF95, WF97 |
| Scheduled internal CMO report (internal recipients only) | WF75, WF97 |

**R8 release gates (added):** the Postgres integration suite runs as a non-bypass runtime role (R7a); every registry ID is traced in code (R7d); a browser journey for each of the six workspace areas; an accessibility, Arabic and mobile pass over every tab, including the CMO dashboard, co-pilot, growth and social inbox tabs (R7e); a load test of the dashboard and co-pilot; and a backup restore drill.

All earlier invariants are retained: maker ≠ checker, tenant isolation, audited mutations, no external effects without the five-condition gate, honest labels for simulated figures.

# Part XVI — v3.0 workspace experience rebuild amendment (approved 9 December 2026)

**Status:** requested by the owner on 8 December 2026 after reviewing the live pilot, and approved on 9 December 2026. The blueprint is now v3.0. Later Parts govern earlier ones.

**Why.** Every engine and workflow is built, but the workspace shows 56 separate pages. The owner found six problems:
1. too many pages, not combined;
2. not organised;
3. no role-specific pages;
4. company setup and platform control scattered instead of in role-based Settings;
5. no clear user journey;
6. no automated rules.

This Part rebuilds the user experience on the existing owners. It adds **no new engine**, and no second approval, workflow, notification or audit owner.

## XVI.1 Information architecture: eight hubs
The 56 workspace tabs become **sections inside eight hubs**. Each hub is one page with internal tabs, and the URL keeps the section (`/app/<hub>?section=<tab-id>`). Old `/app/<tab-id>` links redirect to their hub section.

| Hub | Purpose | Sections (existing tab owners) |
|---|---|---|
| Home | My queue, today's brief, journey progress | home, inbox, daily brief |
| Plan | Objectives, strategy, campaigns, calendar, budget, work | portfolio, strategy, campaigns, calendar, moments, tasks, budgets |
| Create | Content, creative, media, motion, email, journeys | content, creative, media, motion, email, education journeys |
| Review | Approvals, claims and compliance, rights | approvals, compliance, rights |
| Publish | Channels, ads, social inbox, events, lead capture (simulated unless E16 conditions hold) | publishing, ads, social inbox, events, earned media, leads |
| Insights | Dashboards, reports, KPIs, CMO view, market intelligence | dashboards, reports, templates, performance, cmo, market intelligence, trends |
| Knowledge | Knowledge fabric, brand voice, memory, assets | knowledge, brand, memory, assets |
| Settings | Company, people, roles, automation, integrations, audit, platform | company, users, rules, automation, integrations, configuration, audit, quality, operations, acceptance |

The hub and section list is a contract in `packages/contracts/src/workspace-tabs.ts` (`WORKSPACE_HUBS`). Each tab has exactly one hub, and a test enforces it. Visibility still comes from fine-grained permissions; a hub with no visible sections is hidden. Hiding is never authorization: the server enforces every action.

## XVI.2 Role workspaces
Each role template in `access-catalog.ts` gets a **default hub order and a home queue**:
- Administrator: setup checklist, people and access, audit.
- Marketing director: approvals waiting, CMO view, blocked campaigns.
- Marketing manager: campaigns in flight, team work, calendar.
- Creator: my assigned work, drafts returned for changes.
- Claims reviewer: review queue with deadlines.
- Analyst: dashboards, scheduled reports, KPI alerts.
- Viewer: read-only overview.

Users can pin sections. A company may adjust the default order in Settings; that change is audited.

## XVI.3 WF98 — guided journey and onboarding
- `/` sends a signed-in user to `/app` and everyone else to sign-in. The legacy offline lab moves to `/lab`, which only platform operators can open.
- **First-run setup** (administrator) is a resumable checklist: company profile → brand voice → markets and products → invite people and assign roles → approval routing → first campaign. Each step uses its existing owner (WF44, WF50, user admin, approval rules) and records completion per tenant.
- **Campaign journey**: one progress bar per campaign: brief → strategy → content → review → schedule → report. Each stage links to its hub section, shows who owns the next step and what blocks it, and is computed from existing records (no parallel status store).
- Empty states explain what the section is for and give the one next action for the user's role. They never show a blank panel.

## XVI.4 WF99 — automation rules
Settings → Automation lets an authorised user define **when / if / then** rules:
- **When**: an event the platform already emits through `OutboxEvent` or notifications. Examples: draft submitted, approval overdue, campaign stage changed, KPI crossed a threshold, report ready, lead captured.
- **If**: conditions on that event's fields: brand, market, channel, campaign, amount, age, KPI value.
- **Then**, internal actions only: notify a user or role, assign or create a task, request an approval through the **existing approval engine**, add to a queue, or start an approved workflow template (E-owners unchanged).

Rules:
- A rule is a governed configuration: draft → submitted → approved by a second person (maker ≠ checker) → active. It can be paused or retired, and every version is kept.
- Evaluation is idempotent per event and rule through the existing inbox and outbox. Every firing is audited with the rule version and the event id.
- Loop guard: a rule's own actions cannot trigger the same rule, and each rule has a per-tenant hourly firing cap.
- **No external effect.** A rule can never post, send to customers, spend, or call a third party. Actions that would touch a channel create an approval request or a simulated item.
- A dry-run shows which recent events would have fired, without acting.
- Tenant-owned tables (`AutomationRule`, `AutomationRuleFiring`) follow the RLS pattern.
- Routes are registered in the four places named in AGENTS.md.

## Registry
WF98 and WF99 are added to `packages/contracts/src/blueprint-v2.ts` by the first tranche that delivers code for them, with state `PARTIAL`. That tranche also updates the registry counts, the traceability test and `closeout-remaining.ts`. The hub rebuild (XVI.1–XVI.2) changes the S-studio presentation only: the affected studios get a dated registry note, not a new item.

**Invariants unchanged:** tenant isolation with FORCE RLS; server-side authorization; maker ≠ checker; audit in the same transaction; no external effects; simulated features labelled; Arabic text for every visible string; mobile and accessibility checks at 390 px.


---

# PART XVII — v3.1 scale, self-serve and customer plane amendment (proposed, 10 December 2026)

**Status:** proposed for approval. Later Parts govern earlier ones. This Part changes no invariant in §3. It adds three engines (E51 to E53), ten workflows (WF100 to WF109), one registry state (`DEFERRED`), two release gates (R6, R7), and one rule about what may enter the registry (I13).

**Why.** Every engine and workflow is built and 162 items are PARTIAL. The product cannot yet hold a real customer, cannot decide anything without a human writing the numbers, cannot be bought without a call, and cannot carry live traffic by default. A million users needs the four things below, in this order: a customer plane, a decision layer, a self-serve commercial path, and certified live execution.

## XVII.0 Precedence, invariants and the one relaxation

The invariants in §3 are untouched: I01 ownership, I02 isolation, I03 governed effects, I04 immutable approvals, I05 durable execution, I06 evidence, I07 constrained learning, I08 interoperability, I09 safe degradation, I10 economic control, I11 reuse, I12 operability. Specifically retained: FORCE RLS on every tenant table, maker not equal to checker, audit written in the same transaction as the mutation, exact-content approval binding, simulated features labelled, no secrets in settings or the database.

One relaxation, stated plainly so it cannot be read as drift. **"No external effects" is a deployment default, not an invariant.** It lives in the E16 five-condition gate. XVII.5 replaces that gate with connector certification, which keeps every condition as a tested property of a certified connector rather than a global switch. Nothing in XVII.5 permits an unapproved effect.

**New invariant I13, the surface rule.** No new engine, workflow, studio, brain or persona may be added to the registry unless it (a) appears on one of the five buyer surfaces in XVII.1, or (b) is required by a release gate. Everything else is `DEFERRED` with a reason and a review date.

## XVII.1 Product shape: two surfaces, one core

**Mandate.** The product presents two things and only two. The **Governed Core** is the approval, policy, audit, isolation and evidence machinery. The **Marketing Workbench** is where the work happens: plan, produce, ship, prove. Every route in `apps/web` and every controller in `apps/api` is assigned to exactly one of the five Workbench surfaces below, or to the Core's administration area.

| Surface | Job | Primary hubs (Part XVI) | Core engines behind it |
|---|---|---|---|
| Plan | Decide what to do and what it costs | Plan, Home | E06, E07, E38, E37, E08, E51 |
| Produce | Turn a brief into approved-shape assets | Create | E10 to E14, E32, E41, E27, E40 |
| Approve | Get the right human to say yes | Review | E25, E40, E24, E29, E53 |
| Ship | Get it out and know it went | Publish | E15, E16, E30, E31, E17, E18 |
| Prove | Show what it earned and what to change | Insights | E20, E21, E22, E23, E48 |

The eight hubs from XVI.1 stay exactly as built. What changes is the order they appear in per role (already allowed by XVI.2) and the promise the product makes about them.

**The canonical picture.** `docs/blueprint-v2/figures/structure.png` shows the eight layers with the approval spine as the only path to an external effect, and `figures/scale.png` shows the cell shape at a million users. Both are generated from the structure map below, never drawn by hand.

**A machine-readable structure map.** The repo carries `packages/contracts/src/structure-map.ts`, which places every engine, workflow and studio into exactly one of the eight layers in Figure 1 and names its surface. The published diagram is generated from that file, not drawn by hand.

**Acceptance criteria.**

1. A test asserts that every registered HTTP route maps to one surface or to Core administration, and fails on an unmapped route.
2. A test asserts that every registry ID appears exactly once in the structure map, and fails when a new engine or workflow is added without a placement.
3. The signed-in home shows no more than five primary destinations plus Settings.
4. A new user can name what each surface does after one screen, verified with five people who have never seen the product.
5. No user-facing string names an engine, workflow or brain ID.

**Does not supersede.** XVI.1 to XVI.4 stand. The hub contract in `workspace-tabs.ts` is unchanged.

## XVII.2 The customer and event plane (new engine E51, WF100, WF101)

**Mandate.** A real customer record: identity, profile, events, segments and consent linkage, with erasure and export that reach every derived store.

**Ownership boundaries, to be written into the Reuse Map before code.**

- **E51 Customer & Event Plane** owns `Person`, `Identity`, `ProfileTrait`, `Event`, `SegmentDefinition`, `SegmentSnapshot`, `IdentityMerge`, the ingestion API and the segment compiler.
- **E29 Audience & Consent** keeps the canonical consent ledger and permanent suppression. E51 links to it and never duplicates it.
- **E04 Audience Intelligence** keeps personas, journey maps and interpretation. It reads E51 and never writes it.

**Data requirements.**

- `Person` is tenant-scoped and brand-linked, with a lifecycle stage and a canonical id that never changes.
- `Identity` rows are (type, value_hash, verified_at, source). Email and phone are hashed, never stored in clear in the event plane.
- `Event` is append-only, immutable, with an idempotency key unique per tenant, a schema version, and a retention class.
- `SegmentDefinition` is a bounded expression over traits and events, compiled to SQL, never evaluated row by row in application code.
- `SegmentSnapshot` is immutable and is what an approval's `audience_snapshot_hash` points at.

**Acceptance criteria.**

1. A 10,000-row CSV import creates profiles with provenance, reports rejected rows with reasons, and a second identical import creates no duplicates.
2. Posting the same event twice with the same idempotency key creates one event and returns the first result.
3. A merge is reversible: after unmerge both identities resolve to their original state, and both operations are audited.
4. Erasure removes the person from profiles, events, derived traits, object storage and the model cache within 30 days and returns a certificate naming every store.
5. A segment previews a count within 5% of the materialised count, and its snapshot hash appears in the approval request.
6. A cross-tenant read attempt fails at the database role, proven by an adversarial test through every new route.
7. Segment evaluation over 100,000 profiles completes in under 10 seconds at p95.

**Supersedes.** The E04 blocker line "real contact and segmentation authority remains gated" moves to E51. `MarketingSyntheticContact` stays for simulations and is labelled as such.

## XVII.3 The decision layer (deepen E06, WF51)

**Mandate.** The plan decides. Budget is allocated by a stated method with stated assumptions, KPI targets are numbers derived from the objective, history or a labelled prior, and three scenarios are produced with probabilities. With the model disabled, the same function runs deterministically from priors and says so.

**Method.** Allocation inputs: objective, total budget, per-channel minimum and maximum, capacity limits, historical performance where it exists, benchmark priors where it does not. Output: allocation, the marginal reasoning per channel, sensitivity (what changes the split), and a confidence label. The method and its version are recorded on the plan so a later review can ask what changed.

**Acceptance criteria.**

1. Given three channels, a budget and two constraints, the plan allocates, explains each line, and the allocation sums exactly to the budget in one currency.
2. No KPI target may be zero. A zero target is refused with a reason, unless the objective has no measurable outcome, in which case the plan is refused as unplannable.
3. Three scenarios exist with probabilities summing to 1, and a decision register records the options rejected and why.
4. With `MARKETING_MODEL_PROVIDER=disabled` the plan is labelled DETERMINISTIC, allocates from priors, and passes every other criterion.
5. A model-produced plan is schema-validated; an invalid response falls back to the deterministic path rather than failing the user.
6. Plan generation p95 is 20 seconds or less at 50 concurrent plans.

**Supersedes.** The even split by channel count in the co-pilot strategy skill, and the zero KPI target defaults.

## XVII.4 Self-serve tenancy and commerce (new engine E52, WF102, WF103)

**Mandate.** A stranger can become a paying customer without anyone at Medsol touching the account: signup, trial, plan, payment, metering, invoice, dunning, suspension, reactivation.

**Trial definition.** 14 days or 200 credits, whichever comes first. One brand, five seats, three channels, full governance, watermark on exported dossiers.

**Rules.**

- Entitlements are enforced on the server, in the same layer as permissions, never in the interface.
- Every metered action writes to the usage ledger in the same transaction as the action.
- A plan change is configuration and takes effect without a deploy.
- A failed payment suspends effects and never deletes data. Suppression and security controls stay active while suspended.
- Enterprise stays on manual invoice (WF91) until the finance workflow is rebuilt.

**Acceptance criteria.**

1. A scripted browser journey takes a new person from signup to a published asset with a second-person approval in under 20 minutes, with no operator action.
2. Every plan limit has a server test that exceeds it, receives a typed refusal, and leaves no partial write.
3. A plan change applies within 60 seconds and is audited with the actor and the previous plan.
4. A monthly invoice reconciles to the usage ledger with a variance under 0.5%, and the reconciliation is reproducible from stored data.
5. A failed payment suspends new effects within one billing cycle, keeps data, keeps suppression, and reactivates without support.
6. Signup abuse controls: a per-domain and per-device cap on new workspaces per day, with a logged block and a manual release path.
7. Card data never touches the platform's own systems; only a payment-provider token is stored.

## XVII.5 Live execution by certification (E16, E15)

**Mandate.** A connector is either certified for a tenant or it is not, and the product says which and why. Certification means: credentials verified, capability tested against the provider's real API, negative tests passed, and a revocation path proven.

**Retained unchanged:** intent recorded before dispatch, single-use dispatch fence, readback verification, approval hash match, maker not equal to checker, no automatic retry after an ambiguous outcome.

**Acceptance criteria.**

1. A certified connector publishes to a real account, and the readback proves the published bytes match the approved content hash.
2. An uncertified connector refuses with a typed reason and never partially writes.
3. Revocation takes effect across all workers within 60 seconds, proven by a test that revokes mid-queue.
4. Email sends carry deliverability evidence per sending domain: SPF, DKIM and DMARC pass, and a complaint rate under 0.1% with an automatic stop above it.
5. Ten connectors are certified, each with a negative test in CI that proves it refuses to act without a valid approval.
6. Every connector declares a rate budget per tenant, and the queue honours it under load.

**Supersedes.** The five-condition global gate in the E16 connector contract, replaced by per-tenant certification. The conditions survive as certification checks.

## XVII.6 Model gateway v2 (E27, WF104)

**Mandate.** Task classes, per-workspace routing policy, caching, budgets, latency SLOs, a prompt registry, an evaluation gate and pre-call guardrails.

**Acceptance criteria.**

1. Every request declares a task class; an unknown class is refused, never defaulted to a provider.
2. Exact and semantic cache hits are reported per class, and a hit returns content with the same hash as the original response.
3. A workspace over its daily budget receives a typed refusal and an upgrade path, with no partial spend and no silent downgrade.
4. Every call records prompt version, model version, token counts, cost in micros and outcome, queryable per campaign.
5. A prompt or model change that regresses the golden set blocks release.
6. p95 draft latency is 6 seconds or less and review latency 2 seconds or less at 50 concurrent requests.
7. PII is redacted before any provider call, proven by a test that plants a known email and phone and asserts neither leaves the process.

## XVII.7 The pack substrate (new engine E53, WF106)

**Mandate.** A client-specific rule pack is data, not code: one format, versioned, signed, with rules that add review and never relax a platform floor, and with its version bound into the approval.

**Pack format, minimum fields.** `id`, `version`, `jurisdiction`, `industry`, `effective_from`, `effective_to`, `rules[]`, `vocabulary[]`, `kpi_defaults[]`, `channels[]`, `disclaimers[]`, `sources[]`, `signature`. Each rule carries `id`, `severity`, `applies_to` (asset type, channel, claim topic), `check` (a bounded expression over the asset and its cited claims), `required_evidence`, `required_reviewer_role`, `remediation`.

**Wiring, which is the whole point.**

- A pack's `required_reviewer_role` populates `ApprovalRequest.required_roles`.
- A pack's `version` populates `ApprovalRequest.policy_version`.
- Activating a new pack version re-evaluates approvals created under the previous one and marks stale anything it now fails.

**Acceptance criteria.**

1. A pack is a JSON document that validates against a published schema, and an unsigned pack is rejected.
2. Selecting a pack adds its reviewer role to the approval request, proven by a test that selects a pack and reads the request.
3. The approval record names the pack id and version, and an asset approved under v1 is marked stale when v2 activates.
4. A pack that tries to relax a platform floor is rejected, with a test for each floor: consent, exact approval, tenant scope, maker not equal to checker.
5. A third party authors a valid pack using the published schema and a validation CLI, without reading platform source.
6. The three regional packs ship as data files: Egypt (EDA), Saudi Arabia (SFDA device advertising), UAE (advertisement licence), each with dated sources.

**Supersedes.** `industry-packs.ts` constants become seed data in the new registry. The medical vocabulary in the rulebook and the `@medsol` package scope move into a LIFE_SCIENCES pack and a product rename respectively.

## XVII.8 Interoperability as approval authority (E28, WF107)

**Mandate.** The platform exposes its approval authority over MCP and A2A so external agents can submit work and read decisions, and can never approve.

**MCP surface, six tools and no more:** `get_marketing_context`, `list_approved_claims`, `submit_draft_for_review`, `get_approval_status`, `record_result`, `list_packs`.

**Acceptance criteria.**

1. An external MCP client completes submit, human approval, and status read on a real workspace.
2. Every external call is tenant-scoped, rate-limited, audited with the caller identity, and refused unless the peer is on the tenant allowlist.
3. No MCP or A2A surface can approve, publish, send or spend. A contract test asserts the absence of those capabilities.
4. The signed A2A agent card advertises only capabilities that exist, verified by a test that reads the card and calls each one.

## XVII.9 Scale, cells and residency (E50, WF108)

**Mandate.** Three planes: a control plane for identity, entitlements, billing, packs and routing policy; a data plane per cell of about 2,000 workspaces; an event plane for append-only telemetry. A tenant belongs to one cell in one residency zone, fixed at creation and movable by an audited operation.

**Residency zones at launch:** EU, US, MENA, India. A tenant's content never leaves its zone.

**Acceptance criteria.**

1. A tenant can be moved between cells with zero data loss and a cutover under 15 minutes, rehearsed twice before it is offered.
2. A cell failure affects only its tenants, proven by a chaos test in which the rest keep serving.
3. A storage-location assertion test proves no tenant object is written outside its zone.
4. A load test at 2,000 workspaces per cell and 5x expected peak holds every SLO in XVII.6.
5. Per-tenant quotas exist for events, model spend, storage and connector calls, enforced at the edge with a typed refusal.
6. Migrations run per cell with a canary cell first, and a failed canary blocks the fleet.

## XVII.10 Activation instrumentation (E48, WF109)

**Mandate.** The funnel from signup to first published asset is computed from audit and event data, per cohort, with no spreadsheet. Activation is defined once: first asset approved by a second person and published to a real destination within 7 days. The leading indicator is a second human joining within 24 hours. The north star is approved-and-published assets per active workspace per week.

**Acceptance criteria.**

1. The funnel is computable per cohort and per plan, with no manual step.
2. Week-4 retention and activation rate are visible to the operator daily.
3. The numbers reconcile to the audit log for a sampled workspace.

## XVII.11 Packaging and pricing v2 (supersedes §25's table)

| Tier | Price | Brands / seats | Included |
|---|---|---|---|
| Free | $0 | 1 / 3 | 50 credits a month, 1 channel, full approval trail, watermarked dossier |
| Team | $149 per workspace + $29 per seat | 3 / 10 | 500 credits, 3 channels, segments, reports, no watermark |
| Business | $499 per workspace + $39 per seat | Unlimited / 25 | 2,500 credits, approval routing and SLA, attribution, API, audit export |
| Agency | $249 per client workspace, minimum 5 | Per client | White label, client portal, cross-client templates, per-client billing |
| Enterprise | From $2,500 a month | Custom | Residency, SSO and SCIM, BYOK, custom packs, SLA, named support |

**Rules.** Never price on contacts. Governance is in every tier including free. Meter with hard caps, never surprise bills. Enterprise stays on manual invoice until finance automation exists.

**Acceptance criteria.**

1. The price list is configuration, and a price change needs no deploy.
2. A unit-economics dashboard shows model cost per approved asset, connector cost per send, and gross margin per tenant.
3. Gross margin per paying workspace is visible within one month of first invoice.

## XVII.12 Registry, states and release gates

**Registry changes.**

- Add `DEFERRED` to `TargetState`, requiring a `reason` and a `reviewDate`. A `DEFERRED` item keeps its owner and its ID so nothing is deleted and the one-owner invariant holds.
- Add E51, E52, E53; add WF100 to WF109; update `TARGET_COUNTS` and the traceability test in the same tranche that delivers code.
- Move about 35 items to `DEFERRED` per XVII.13.

**Definition of done, changed.** An item moves from PARTIAL to VERIFIED_IMPLEMENTED only with a customer action as evidence: a real send, a real approval by a real reviewer, a real payment, or an external peer completing a real call. Internal tests alone keep an item PARTIAL. This is the single most important process change in this Part. Today the state machine rewards building and never rewards finishing, which is how 162 items became PARTIAL at once.

**New release gates.**

- **R6 Commercial scale:** a stranger completes signup to published asset unaided; every plan limit is enforced server-side; an invoice reconciles to usage within 0.5%; one tenant moves between cells in rehearsal; ten connectors certified.
- **R7 Customer plane:** import, merge, unmerge and erasure each proven on real data; a segment snapshot is bound into an approval; a cross-tenant read is refused at the database role; a deletion certificate names every store.

## XVII.13 Cut list and supersessions

| Item | New state | Reason | Review |
|---|---|---|---|
| WF27 agent factory, WF28 team assembly | DEFERRED | Platform-building before a shipped campaign | Q3 2027 |
| WF29 workflow design, WF30 blueprint compilation | DEFERRED | A second product with its own buyers | Q3 2027 |
| WF70 management kits, `BlueprintKitPackage` | DEFERRED | Same | Q3 2027 |
| E42 media editing, motion render | DEFERRED | A different craft; partner instead | Q2 2027 |
| WF26 loyalty lifecycle, points liability | DEFERRED | Financial ledger, not marketing | 2028 |
| E43 advocacy, WF61 co-op funding | DEFERRED | Real need, wrong order, drags money flows | Q4 2027 |
| E45 material stock, movement, recall | DEFERRED | Warehouse software. Offline plan line stays | 2028 |
| WF62 internal comms, WF68 education journeys | DEFERRED | No buyer in the first three releases | Q4 2027 |
| WF52 professional engagement transparency | DEFERRED | A national niche; conflicts with industry-neutral framing | 2028 |
| WF75 custom KPI authoring | DEFERRED | Six KPI families ship instead | Q4 2027 |
| E22 full experimentation engine | DEFERRED | One holdout test ships instead | Q2 2027 |
| E19 review-source connectors | DEFERRED | Crisis workflow WF10 stays | 2028 |
| §25 pricing table | SUPERSEDED by XVII.11 | Needs metered tiers and a free tier | now |
| E16 five-condition gate | SUPERSEDED by XVII.5 | Certification replaces a global switch | now |
| E04 real contact authority | MOVED to E51 | One owner per capability | now |
| `industry-packs.ts` constants | SEED DATA for E53 | Pack becomes a signed data format | now |

## XVII.14 Marketing specialist access (A7 proposal for owner review)

**Status** Proposed, 13 December 2026. This section grants no permissions. Review the limits below before merging or changing access. It refines existing E25, WF07 and WF89. The tenant role service and the shared access catalogue remain the owners of role assignment and permission definitions.

### Roles and limits

The invitation and role editors should offer the following assignments. Each role should have an English and Arabic explanation of what the person can do and which actions require another person. Keep existing template keys and custom assignments intact. An administrator must explicitly opt an existing user into a different role.

| Assignment | Work the person can complete within their assigned scope | Limits |
|---|---|---|
| Community manager | Read assigned conversations, draft a response, request review and escalate complaints | Cannot release a reply, export contacts or change channels |
| Search specialist (SEO) | Review approved site and search evidence, propose metadata and prepare a content brief | Cannot publish site changes, connect accounts or authorize collection |
| Graphic designer | Read the brief, edit creative assets and submit a version for review | Cannot certify rights, approve the version or publish it |
| Copywriter | Read approved campaign context, prepare copy variants, revise returned work and resubmit | Cannot approve claims, decide the review or schedule publication |
| Analyst (existing template) | Read allowed performance observations and run scoped reports | Cannot read security audit records, edit source data or manage integrations |
| Media buyer | Read approved campaign and budget context, prepare ad-set and audience proposals within the approved cap, and submit them for review | Cannot raise a budget cap, launch or pause spend, or approve their own plan. No ad platform is contacted until the separate launch authority exists. |
| Social media manager | Plan the content calendar, draft posts, revise returned drafts and schedule approved posts as simulated entries | Cannot approve claims, decide the review or publish. Publishing stays outside this role until live channels are authorised. |
| Event planner | Create and update event plans, vendor shortlists and run-of-show drafts for assigned campaigns | Cannot commit spend, sign vendors or approve their own event budget. Vendor scoring changes follow the independent review rule. |

### Delegation and independent decisions

Use the same permission definitions for the UI and API. For every method and route, record the required permission and the service that also checks record scope. The existing role ceiling and tenant policy still apply. If a task requires a new permission or a change to a ceiling, bring the proposed change to the owner separately before enabling that action.

| Task | Proposed authority | Required constraint |
|---|---|---|
| Prepare company context or create a brand | company:manage or brand:manage respectively | Preserve administrator control of tenant membership, grants and settings. A submitter cannot decide their own submission. |
| Prepare rulebooks, claims or regulator submissions | compliance:manage | Keep independent qualified review, jurisdiction checks and evidence requirements. No external filing. |
| Review a claim or a campaign | Existing object-specific review or approval grant | Check the exact version, reviewer eligibility, assignment, expiry and maker identity. A general editing grant never authorizes a decision. |
| Maintain automation rules | rules:manage | Disallow changes that grant permissions, remove required review or authorize external effects. |
| Inspect performance observations | analytics:view | Limit results to permitted business records. Audit access remains separate. |

### Acceptance evidence

1. Exercise allowed and denied actions for all eight assignments through signed sessions and the real API. Include wrong tenant, unassigned brand, revoked membership, disabled template and restrictive custom-role cases. Denied writes must have no business effect.
2. Show that self-approval, stale-version approval and simulated-to-live escalation are refused. Retain the independent reviewer and audit trail for permitted changes.
3. Compare existing users' effective permissions before and after rollout. Require an explicit grant for any increase. Preserve the existing combined creator role for compatibility.
4. Verify that English and Arabic role descriptions and navigation agree with the server on desktop and phone. Record omissions and denials separately. Keep acceptance open until an independent reviewer supplies the required evidence.

## XVII.15 Verified email registration and sign-in (E47, WF86, WF22)

**Owner approved 14 December 2026.** A signed, single-use mailbox proof may authorize creation of a new isolated organization and its first administrator through the WF86 provisioning transaction. This extends the Part XII provisioning authority only for explicitly enabled email registration in multi-tenant mode. Existing OIDC checks, fixed tenant boundaries and E25 approval requirements remain in force.

Registration starts with only an email address. A verified recipient supplies the company name and may choose a password. A company link routes the request to one workspace. Only a current invitation can establish a new membership there, with its assigned role and brand scope. A matching email domain grants no access. Members may use a fresh mailbox link without ever creating a password. No Microsoft identity is required from email users.

### User journey

1. An organization explicitly enables local sign-in for eligible existing members. Microsoft sign-in stays available. Tenants requiring federated sign-in keep that requirement.
2. Members with a fresh verified session can enroll themselves. For a locked-out member, the identity service sends a short-lived, single-use enrollment link to the registered mailbox. Bind it to one active membership, store only its digest and consume it atomically. The member may set their own password. Only the intended member receives the link. No default password or account creation from an email address.
3. Show the email and password option on the English and Arabic sign-in screen when configured. Resolve the tenant from a trusted server-side binding. Refuse ambiguous identities. After authentication return to the requested workspace page using the existing safe return-path rules.
4. Reuse server sessions, current membership, brand access, revocation, idle expiry, administrative step-up and independent approval rules. Preserve the authenticated method. A password alone never meets an MFA requirement. Direct members to the verified provider where stronger evidence is required.
5. Recovery follows the same identity checks as enrollment. Revoke all affected sessions and outstanding recovery links on reset. Audit enrollment, recovery, successful login and denial without recording credentials, links or tokens.

### Implementation and acceptance

Use a salted, versioned memory-hard password hash and bounded verification concurrency. Rate-limit by account and source before expensive work. Give the same response for invalid, disabled and unknown accounts. Protect session creation against cross-site requests, rotate session identifiers and keep credentials out of browser storage. The API verifies local session evidence independently of browser claims. Preserve OIDC issuer, audience and signature checks on the federated path.

Before enabling on a pilot tenant, exercise enrollment, sign-in, an authorized workspace read, logout and recovery with a restricted PostgreSQL runtime. Test expired, replayed and concurrently redeemed links, disabled or revoked members, cross-tenant email collisions, required MFA, administrative step-up, throttling and unchanged Microsoft login. Verify both languages on phone and desktop. Record independent acceptance separately.

# Part XVIII — Operating-system vision: roles, brand core, studios and the yearly cycle (v3.2, approved 15 December 2026)

**Status: approved by the owner on 15 December 2026.** The owner approved E54, E55 and WF110–WF115, asked for more automation (XVIII.6, WF116–WF121), decided that the first AI plan draft is template-based with no model call until a provider is authorized, and asked for the specialist roles (media buyer, social manager, community manager, event planner) to be built with the rest. Only lane A edits `packages/contracts/src/blueprint-v2.ts`: lane A registers the IDs; this Part is the scope they cite. Nothing here relaxes Part XVII.0: no external effects, maker is never checker, tenant isolation and audit hold for every item.

## XVIII.1 What the owner asked for

1. **Every marketing role has its own surface.** Access, workspace, dashboards and activities per role (media buyer, social manager, community manager, event planner, creator, claims reviewer, analyst, director, administrator). Extends XVI.2 and the eight roles in XVII.14.
2. **Built-in studios for anything a person creates** (image, video, document, email, ad). Work is done by connected AI agents or by an internal studio. Either way the output enters the existing review and approval path.
3. **First sign-up builds the brand.** The first administrator is walked through brand kit (colours, palette, logo, type), brand voice and tone, industry, and what the company works on. This is the single source for everything created later.
4. **Agents read the core.** Any agent producing an image, video or text reads the approved brand, the strategy, the campaign objective and the campaign itself before it writes.
5. **A yearly operating cycle.**
   - Close the old year: review the brand and plan, archive results and lessons.
   - The CMO enters the new year's strategies and goals.
   - AI drafts the business or marketing plan and the budget.
   - The CMO reviews the plan against the budget and sees where the money goes.
   - On approval the system distributes work to roles with volume targets (for example two monthly online campaigns, ten Facebook posts a day, fifty LinkedIn posts a month).
   - Each role holder sees exactly their own job.
   - The agent drafts the content directly, but release waits on that role holder's own approvals. The agent never approves on the role holder's behalf.

## XVIII.2 Built, partial, missing (code-checked 14 December 2026, origin/main 37ac2817)

| Requirement | State | Evidence and gap |
|---|---|---|
| Eight hubs and role workspaces | PARTIAL | `WORKSPACE_HUBS` and `ROLE_TEMPLATES` (eight templates) exist. No per-role home queue or per-role dashboard is defined in `workspace-tabs.ts`; role home is the same hub list filtered by permission. |
| Specialist roles (media buyer, social, community, events) | PARTIAL | Proposal merged in XVII.14. Templates and governance mapping not implemented. |
| First-run setup | PARTIAL | `SetupChecklist.tsx`, WF44 company setup, WF50 brand voice, WF98 checklist. It is a checklist, not a guided brand-building flow. |
| Brand kit | PARTIAL | `BrandMasterRevision.rules` holds voice, one `primaryColor`, prohibited claims and disclaimers only. A fuller foundation (palette, typography, logo brief) exists in `k6-context.ts` as advisory output but is not part of the approved master and has no asset storage for logo or fonts. |
| Industry packs | BUILT (earlier tranche) | Platform is industry-neutral. Not tied to first sign-up. |
| Agents read brand, strategy, objective, campaign | PARTIAL | `campaign-context.ts` loads the approved brand master. The k6 foundation, strategy and objective reach agents only through separate hooks. There is no single context contract that every generation call must pass through. |
| Studios | PARTIAL | Motion Studio (storyboard, templates, local renderer), creative assets and DAM, collateral, media rendering. No provider-backed image or video generation (the external call rule forbids it until the owner authorizes a provider). Creation is storyboard and template based. |
| Annual plan object | MISSING | `quarterBounds` accepts `YYYY-Q[1-4]` only. No annual plan, fiscal year or year close in code. G4 and O03 in this blueprint describe it. |
| AI-drafted business or marketing plan and budget | MISSING | Budget allocation and plan lines exist per quarter. No draft-plan generation. |
| Plan approval distributes tasks with volume targets | MISSING | No volume targets (posts per day or month, campaigns per month) in the schema. Plan approval does not create role-owned tasks. |
| Agent creates content under the role holder's approvals | PARTIAL | Approvals and maker≠checker exist. Nothing links an approved plan target to an agent run owned by one role. |
| Year close and carry-over | MISSING | Closeout archive and lessons exist per campaign only. |

Overall answer to "does the system work this way today": **not end to end.** The parts exist (governed approvals, quarterly plan, budget, brand voice, studios, agent runtime). The connecting spine (brand core as one contract, annual plan with targets, plan-to-role distribution, agent runs bound to role approvals) is not built.

## XVIII.3 Proposed engines and workflows

- **E54 Annual Operating Cycle** (extends E38, E06). Owns the annual plan object (year, goals, strategies, budget envelope), its quarterly slices, year close and carry-over. Reuses the one approval engine and `MarketingPlanLine`; no second planner.
- **E55 Brand Core** (extends E02, E01). One approved brand-core contract: kit (palette, typography, logo asset references), voice and tone, industry, offerings, claims policy. Versioned and approved through the existing `BrandMasterRevision` path.
- **WF110 Brand core onboarding.** First administrator completes kit, voice, industry and offerings. Output is a proposed brand core revision that a second person (or the administrator's designated approver) approves. Replaces the checklist step in WF98.
- **WF111 Year close.** Archive plan, results, lessons and brand review; open the next year in draft.
- **WF112 Annual plan and budget draft.** CMO enters strategies and goals. A drafting agent proposes plan and budget from the brand core and last year's results. Labelled as AI draft. No provider call without owner authorization; the deterministic template path ships first.
- **WF113 Plan review and approval.** CMO sees budget against plan and spend by channel and campaign. Approval is independent of the drafter.
- **WF114 Role distribution.** An approved plan creates role-owned work items with volume targets and cadence. Uses the existing work management (E37) and cadence (WF42). Each role sees only its own.
- **WF115 Governed agent production.** For a distributed target, an agent run reads the brand core, strategy, objective and campaign through one context contract, drafts the asset in the right studio, and submits it to the role holder's own approval. The agent cannot approve or publish.

## XVIII.4 Additions that would make the product stronger

1. **Role dashboards with targets versus actuals** (posts planned, drafted, approved, published, per day and month) so each role sees its own gap.
2. **Brand consistency check** on every generated asset against the brand core, shown as a visible score before review (colour, tone, banned words, required disclaimers).
3. **Budget drift alerts** when spend by channel departs from the approved plan, routed to the CMO through the existing notification outbox.
4. **Mid-year re-plan** as an amendment (`PlanAmendment` exists) with the same approval path, not a rewrite.
5. **Capacity check** before distribution: warn when a role's volume target exceeds its available seats or hours.
6. **Prior-year learning** fed into the next draft (what performed, what was cut).
7. **Template and example library per role** so first-day users start with a working example.
8. **Plain-language first week**: a short guided tour per role after sign-in, in English and Arabic.

## XVIII.5 Delivery order and acceptance

Order: E55 brand core and WF110 (everything depends on it) → the single agent context contract (WF115 foundation) → E54 annual plan object and WF112/WF113 → WF114 distribution with volume targets → role dashboards (XVIII.4.1) → WF111 year close.

Acceptance (all with synthetic data in a disposable environment):
1. A new tenant reaches a published, approved brand core in the guided flow, in English and Arabic.
2. Every agent generation call logs the brand core version, strategy, objective and campaign it read. A call without them is refused.
3. A CMO enters goals, receives an AI-labelled draft, approves it, and the approver differs from the drafter.
4. Approval creates role-owned items with targets. A second role cannot see or edit another role's items. The ledger shows target, drafted, approved and published counts.
5. An agent draft can reach publication readiness only through that role holder's own approval. Self-approval is refused.
6. No acceptance is recorded without an independent human signature. All new rows carry FORCE RLS, audit events and routes appear in the permission map, BFF allowlist and route tests.

## XVIII.6 Smart automation (owner asked for more; WF116–WF121)

Rule for all of them: automation prepares, schedules, scores and nudges. It never approves, publishes, spends or contacts a customer. Every automatic step is labelled as automatic, audited and reversible. All run as deterministic, rule-based jobs first; a model-backed version waits for an authorized provider.

- **WF116 Daily production queue.** Each night the distributed targets (WF114) create that day's draft slots per role (for example ten Facebook posts). A drafting agent fills them through WF115. Missed slots roll forward or raise a flag; nothing is silently dropped.
- **WF117 Brand consistency gate.** Before an asset reaches review, deterministic checks score it against the brand core (palette, banned words, required disclaimers, tone markers). The score and findings are shown to the reviewer. A failed gate blocks submission, never approval.
- **WF118 Approval nudges and escalation.** Targets waiting on a reviewer past their SLA nudge the reviewer, then the CMO. Reuses the notification outbox and approval deadlines.
- **WF119 Plan drift watch.** Compares actual spend and output with the approved plan weekly. Over-spend, under-delivery or an idle channel raises an alert to the CMO with a proposed amendment (WF113 path), never an automatic change.
- **WF120 Learning loop.** Weekly and quarterly, summarize what performed against each target and carry it into the next plan draft as evidence, not as a decision.
- **WF121 Repurposing and reuse.** An approved asset proposes derived drafts (other channel, length, language) into the owner's queue. Uses the existing content reuse plans.

## XVIII.7 Specialist roles (owner: "build all of them")

The four specialist roles from XVII.14 (media buyer, social manager, community manager, event planner) are built in the same programme, after the brand core and before year close. Each gets a role template in `access-catalog.ts`, a home queue and dashboard (XVIII.4), and its share of the distributed targets (WF114). Their ad-spend and publishing rights stay at the existing approval gates. No role template removes maker≠checker.
