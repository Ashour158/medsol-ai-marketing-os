# Codex prompt X6 — Integrations & channels, simulation-first (Build-24, round 2)

Copy everything below the line into Codex as its own task.

---

You are working in `Ashour158/medsol-ai-marketing-os`. You own Build-24 tranche **X6: integrations & channels**.

Read first:
- `docs/build24/COMMON.md` (mandatory rules);
- `docs/build24/PLAN.md`;
- `AGENTS.md`;
- blueprint Parts IX (WF57, WF58, WF59, WF68) and X (advertising department and AG-ADS, provider lifecycle WF13, integration admin WF15), plus the R2/R5 release gates in Part II/III;
- the existing owners: `PlatformIntegrationHubService`, `GovernedToolRegistryService`, the R2C OAuth vault foundation, `GovernedModelService`, the provider adapters in `packages/agent-runtime/src/*-adapter.ts`, the email/messaging services and `CampaignPublicationService`.

Branch: `codex/b24-x6-integrations`. Draft PR "X6: integrations & channels (simulation)", base `claude/stoic-hawking-uj6x8o`. Controller: `apps/api/src/controllers/x6-integrations.controller.ts`. Route namespaces: `/marketing/connections*`, `/marketing/leads*`, `/marketing/web*`, `/marketing/ads*`, `/marketing/education*`, `/marketing/ai-providers*`. Migration prefix `2026112917xxxx`.

**Absolute rule for this tranche:**
- No outbound network call of any kind: no OAuth redirects to real providers and no API calls.
- Every connector has an adapter interface with exactly one implementation, `SIMULATION`, which returns deterministic fixtures labelled `simulated:true`.
- Real adapters are **not** written in this tranche; they need the product owner's per-provider approval and credentials later.
- Every response carries `externalEffectsAuthorized:false`.
- Tokens are never stored; the vault seam stays as in R2C.

## Deliver (registry IDs WF03, WF13, WF15, WF57, WF58, WF59, WF68; AG-ADS wiring)

**WF03 Social account connection + WF15 Enterprise platform connection** (tab `integrations`; `integrations:view` / `integrations:manage`)
- **Connection lifecycle:** `REQUESTED → SIMULATED_CONNECTED → DEGRADED → REVOKED`, plus `EXPIRED`.
- **Capabilities** per provider (read insights, publish, ads read, CRM read/write…) taken from a typed provider catalog: LinkedIn, Meta (Facebook/Instagram), X, TikTok, YouTube, Google Ads, Meta Ads, LinkedIn Ads, Google Analytics, Search Console, HubSpot, Salesforce, Microsoft Dynamics, Mailchimp/SendGrid, WhatsApp Business and website CMS (WordPress).
- **Health checks:** simulated, with quota counters, last sync, field mapping (for CRM) and revoke.
- Connecting requires `integrations:manage` plus an approval (CRITICAL permission).
- Extend `PlatformIntegrationHubService`; do not create a parallel hub.

**WF13 AI provider lifecycle** (section in `integrations`, namespace `/marketing/ai-providers*`)
- The company model policy: allowed providers and models (from the existing provider-neutral router config), the monthly budget (existing `ModelBudget`), playground budget, health status, a fallback order with **no silent reroute** (a fallback needs an explicit policy flag), and revoke.
- Benchmark runs use the existing simulation provider only.
- Keys stay in environment/vault, never in the DB.

**WF57 Lead lifecycle and sales feedback** (tab `leads`; `leads:view` / `leads:manage`)
- Lead record: source, consent evidence (required for marketing follow-up), account dedupe (normalized email/domain/company) and stage (`INQUIRY → MQL → SAL → SQL → OPPORTUNITY → WON/LOST/RECYCLED`).
- Owner routing rules and SLA via the WF69 clock.
- CRM handoff simulated (records "would send" payload, status `SIMULATED_ACKNOWLEDGED`), plus sales feedback entry.
- Event leads from X2 consented registrants can be imported by reference id.

**WF58 Website maintenance and optimization** (tab `web`; `web:view` / `web:manage`)
- Owned URL inventory (entered or imported by CSV).
- Checks run on **stored page snapshots only**: pasted HTML or a fixture; no crawling. The checks cover broken internal links, missing title/meta/alt, form presence, indexing hints and **claims flags** (reuse the K3 quality-gate claim patterns).
- A fix proposal becomes a task, needs owner QA approval, and records a readback note. Rollback note.

**WF59 Paid-media performance optimization + AG-ADS** (tab `ads`; `ads:view` / `ads:manage`)
- Read-only simulated account data: campaigns, daily spend, impressions, clicks, conversions and lead quality.
- **Pacing** (spend vs plan from E38 by `planLineId` when present), **creative fatigue** (CTR decay rule) and **anomaly flags**.
- Change **proposals** only (budget shift, pause candidate, creative test). A proposal is an approval request; **nothing is ever applied** (WF34/R5 stays locked).
- A daily read-only monitoring summary feeds the AG-ADS persona (alias of MKT-ANA-001).

**WF68 Customer education and lifecycle marketing** (tab `email` section, namespace `/marketing/education*`)
- Post-sale education journeys: steps (content reference, delay, condition on consent and segment), adoption milestones and feedback capture.
- Built on the existing email/journey owner in simulation; no sending.

## Agent hooks (`apps/api/src/integrations-agent-hooks.ts`, `X6_AGENT_HOOKS`)
At least:
- `x6-connection-health-watch` (MKT-OPS-001; B01; DAILY);
- `x6-ads-daily-monitor` (MKT-ANA-001; B07, B10; DAILY), which is the AG-ADS persona hook;
- `x6-lead-sla-watch` (MKT-GROWTH-001; B07; EVENT `LEAD_SLA_BREACH`);
- `x6-website-findings` (MKT-GROWTH-001; B03; WEEKLY);
- `x6-education-journey-review` (MKT-CRM-001; B07; ON_REQUEST);
- `x6-ai-provider-health` (MKT-OPS-001; B01; DAILY).

## Web
- `features/integrations/ConnectionsCenter.tsx`: Claude places it in the `integrations` tab above the existing studio.
- `features/leads/LeadsPipeline.tsx` (tab `leads`).
- `features/web/WebsiteMaintenance.tsx` (tab `web`).
- `features/ads/AdvertisingMonitor.tsx` (tab `ads`).
- `features/education/EducationJourneys.tsx` (section in `email`).
- Every screen shows a visible **"Simulated data — no provider connected"** banner.

## Tests (in addition to COMMON)
- A test fails if any adapter module imports `fetch`, `http`, `https`, `net` or `undici`. Write it as a static source scan.
- Connection requires approval; revoke works.
- No silent model fallback.
- Lead consent required, dedupe works, the stage machine holds and SLA breach fires.
- Website checks run on fixtures with claims flags.
- Ads proposals create approvals and never change data.
- Every response has `externalEffectsAuthorized:false`.
- Cross-tenant denial.
