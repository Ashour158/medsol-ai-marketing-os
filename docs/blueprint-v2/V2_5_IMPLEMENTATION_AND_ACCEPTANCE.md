# v2.5 implementation and acceptance specification

Companion to MASTER_BLUEPRINT_V2_5_AMENDMENT.md. All entries are target specifications, not executed tests. Every new family requires real implementation and independent acceptance. WF69–WF85 use existing canonical owners; no release tier is lowered. R1/R2 internal fixture and manual work never authorize external effects. Use real database/tenant boundary tests and signed operator journeys when implemented.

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
