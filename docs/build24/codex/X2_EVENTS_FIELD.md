# Codex prompt X2 — Events, offline/field marketing & professional engagement (Build-24, round 1)

Copy everything below the line into Codex as its own task.

---

You are working in `Ashour158/medsol-ai-marketing-os`. You own Build-24 tranche **X2: events, field & professional engagement**.

Read first:
- `docs/build24/COMMON.md` (mandatory rules);
- `docs/build24/PLAN.md`;
- `AGENTS.md`;
- blueprint Parts VIII (E39, E45, E46; WF49, WF52, WF53; WF43 under VII and VIII) and IX (WF61, WF62 and the E39/E45/E46 deepening).

Branch: `codex/b24-x2-events-field`. Draft PR "X2: events, field & professional engagement", base `claude/stoic-hawking-uj6x8o`. Controller: `apps/api/src/controllers/x2-events-field.controller.ts`. Route namespaces: `/marketing/events*`, `/marketing/field*`, `/marketing/engagements*`, `/marketing/creators*`, `/marketing/internal-comms*`. Migration prefix `2026112912xxxx`.

## Deliver (registry IDs E39, E45, E46, WF43, WF49, WF52, WF53, WF61, WF62)

**E39 + WF49 Events and webinars** (tab `events`; permissions `events:view` / `events:manage`)
- **Event record:**
  - type (conference, congress, exhibition/booth, webinar, workshop, launch event, sponsorship, internal);
  - purpose and measurable goals (leads, meetings, attendance, pipeline);
  - audience;
  - venue or virtual flag;
  - dates and timezone;
  - status (`IDEA → PLANNED → CONFIRMED → LIVE → COMPLETED → REVIEWED`, plus `CANCELLED`).
- **Budget lines** for the event. Store them in this tranche, and mark each line with a `planLineId` reference field that X1/E38 will join later. Do not import X1 code.
- **Checklist and run-of-show generator:** a pure function that builds a dated checklist from event type and date, e.g. venue booking at T-90, promotion at T-30, logistics at T-7, and a run-of-show template. Human-editable afterwards. Items become tasks later through K7.
- **Vendor selection:**
  - vendors with category, quotes and weighted criteria (price, quality, experience, compliance, availability);
  - a pure scoring function with tests;
  - a human selects, with a reason;
  - the contract commitment needs approval through `ApprovalService`.
- **Registration and attendance (simulated capture):** registrants (name, email, company, consent flag required for marketing follow-up; no sending), waitlist and check-in. Leads captured only with consent.
- **ROI report:** cost versus goals and outcomes entered by humans, cost per lead/meeting, and 30/60/90-day follow-up tasks list.

**E45 + WF53 Offline, trade & field** (tab `field`; permissions `field:view` / `field:manage`)
- **Offline placements:** channel (print, OOH, broadcast, radio, sponsorship, direct mail, in-store, trade), market, dates, cost, proof of placement (reference text or file id), and manual results observations labelled "manual entry".
- **Printed materials and samples inventory:**
  - item with approval code and expiry date;
  - stock movements (received, distributed to rep/location, returned, destroyed) with quantities and a running balance; a negative balance is rejected;
  - distribution receipts.
- **Recall:** when an item is withdrawn or expired, generate a recall list of holders with quantities and track acknowledgements. Add notification type `material.recalled` (CRITICAL).
- **Trade/retail activities:** retailer or pharmacy, activity, display and photo-audit reference, and outcome.

**E46 + WF52 Professional & opinion-leader engagement** (tab `engagements`; permissions `engagements:view` / `engagements:manage`)
- Enabled only when the org's industry packs require REGULATED claims review. Use `requiredClaimsReview()` with the C3 setting `org.industryPacks`; otherwise return 403 with a clear message.
- **Engagement types:** advisory board, speaker programme, congress sponsorship, consultancy.
- Each engagement has professional (name, specialty, institution, country), purpose, deliverables, fair-market-value rate reference, compensation (minor units), status, and evidence that deliverables were received.
- Approval required before contracting: maker ≠ checker, with `claims:review` or `engagements:manage` as reviewer.
- **Transfer-of-value disclosure export:** a CSV per period, formula-safe, labelled "draft for compliance review". It is never submitted anywhere.

**WF43 Creator and influencer partnerships** (section in `events` or `field`; namespace `/marketing/creators*`)
- Creator vetting record (handle, platform, audience, brand-safety notes), agreement terms (deliverables, disclosure requirement `#ad`, usage rights and expiry), and approval.
- Content delivered is a reference; no posting.

**WF61 Supplier co-marketing and funding** (section in `field`)
- Joint plan with a partner, fund eligibility, delivery evidence, reimbursement claim, and status including dispute.
- Amounts in minor units; approval for claims.

**WF62 Internal and employer-brand communications** (section in `events`; namespace `/marketing/internal-comms*`)
- Brief, audience classification (all staff, team, managers, external candidates), message draft reference, independent review (approval) and feedback notes.
- Never sends; it is marked "ready to send by the owner".

## Agent hooks (`apps/api/src/events-field-agent-hooks.ts`, `X2_AGENT_HOOKS`)
At least:
- `x2-event-plan-checklist` (MKT-EVENT-001; B04, B05; ON_REQUEST);
- `x2-vendor-shortlist` (MKT-EVENT-001; B10; ON_REQUEST);
- `x2-event-roi-review` (MKT-ANA-001; B07; EVENT `EVENT_COMPLETED`);
- `x2-material-expiry-watch` (MKT-SCI-001; B08; DAILY);
- `x2-engagement-compliance-check` (MKT-SCI-001; B08; ON_REQUEST);
- `x2-creator-vetting` (MKT-SOC-001; B06; ON_REQUEST);
- `x2-coop-claim-check` (MKT-PM-001; B10; ON_REQUEST).

## Web
- `apps/web/src/features/events/EventsHome.tsx` (tab `events`): event list, event detail with checklist, vendors, registrants and ROI.
- `features/field/FieldMarketing.tsx` (tab `field`): placements, inventory, recall, trade, co-marketing.
- `features/engagements/ProfessionalEngagement.tsx` (tab `engagements`).

## Tests (in addition to COMMON)
- Checklist generator dates.
- Vendor scoring.
- Inventory balance cannot go negative.
- Recall list and acknowledgement.
- Engagement blocked for non-regulated orgs.
- Disclosure CSV formula safety.
- Consent required for event leads.
- Approval maker ≠ checker.
- Cross-tenant denial.
