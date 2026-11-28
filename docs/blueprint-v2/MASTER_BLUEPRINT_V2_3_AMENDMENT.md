# Master Blueprint v2.3 — approved amendment: full marketing operations coverage

**Date:** 28 November 2026
**Status:** **Approved by the product owner on 28 Nov 2026.** The new engines E40–E46 and workflows WF44–WF53 are in the canonical registry (`packages/contracts/src/blueprint-v2.ts`: **46 engines, 53 workflows**, 13 studios), with state NOT_IMPLEMENTED until built. Delivery starts after the 5-day pilot launch (section 6). Nothing here authorizes external effects, provider credentials, paid infrastructure or compliance certification.

**Reference rule:** from this date, the blueprint is the single reference for scope. Read it in the order given in [README.md](README.md). A capability that is not in the registry is not in scope until it is added there first.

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
