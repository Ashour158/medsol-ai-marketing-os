# Master Blueprint v2.2 — proposed amendment: industry-neutral OS, marketing moments, gap register and OSS adoption

**Date:** 28 November 2026
**Status:** Part A is **implemented**. **28 Nov 2026: the product owner approved E37–E39 and WF42–WF43**; they are now in the canonical registry (`packages/contracts/src/blueprint-v2.ts`; counts since extended by [v2.3](MASTER_BLUEPRINT_V2_3_AMENDMENT.md) to 46 engines and 53 workflows) with state NOT_IMPLEMENTED until built. The remaining gap items in Part B are approved as backlog, and their delivery order is set by [the 5-day launch plan](../launch/LAUNCH_PLAN.md). Nothing here authorizes external effects, provider credentials or paid infrastructure.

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
