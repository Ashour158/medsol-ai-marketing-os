# Y4 — Events, field and engagement handoffs (Codex)

Follow `docs/closeout/codex/CODEX_MASTER.md` and `docs/build24/COMMON.md`.

| Field | Value |
|---|---|
| Branch | `codex/co-y4-events-field-handoffs` |
| Base | `claude/stoic-hawking-uj6x8o` |
| Migration prefix | `2026113014xxxx` |
| Route namespace | `/marketing/events*`, `/marketing/field*`, `/marketing/engagements*`, `/marketing/creators*`, `/marketing/internal-comms*` |
| Blueprint | Part VIII §5.6–§5.7, Part IX §4.1, §4.4 |

## IDs (all stay PARTIAL, deepened)
E39, E45, E46, WF43, WF49, WF52, WF53, WF61, WF62.

Every one of these has the same remaining text: "integrated task/finance/CRM handoff, industry templates, operational acceptance".

## Owners to extend
- Your X2 code: events, field, engagements, co-funding.
- The existing creators (WF43) and internal-comms (WF62) owners.
- X1 tasks (`createStandaloneTask`) and plans/budget.
- X6 leads (synthetic, consent-bound) for the CRM side.
- `INDUSTRY_PACKS` in contracts.

## Scope
1. **One handoff module (`events-field-handoff.ts`), used by all nine IDs.** From an approved X2/creator/comms object:
   - **Tasks:** generate X1 tasks from a checklist template, with owners, due dates relative to the object date, and lineage back to the object.
   - **Budget:** create or link a budget line in the plan, and record committed versus actual through the existing owners.
   - **Leads:** turn captured attendees, contacts or HCP interactions into X6 leads, **only** with recorded consent evidence. Use the existing normalized dedupe. No CRM write: the CRM is the X6 simulated acknowledgement.
   - **Idempotency:** the handoff is idempotent on (object id, version).
   - **Readiness view:** one view per object showing tasks done, budget used and leads created.
2. **Industry templates**
   - **Checklist templates** per object type and industry pack, as data in the API module:
     - event: conference booth, webinar, symposium;
     - field: sampling, merchandising, trade promotion;
     - engagement: advisory board, speaker programme;
     - creator: product seeding;
     - internal comms: town hall.
   - **Regulated packs** (healthcare, pharma, financial) add transparency/disclosure tasks and claims-review gates. Read `requiredClaimsReview`.
   - **Selection:** templates are chosen by the tenant's industry, and an administrator can override the choice.
3. **Operational acceptance**
   - **Post-object acceptance record:** delivered as planned / with deviations / cancelled, plus deviations and their owner. The acceptor must differ from the organizer.
   - **Transparency (WF52):** for engagements, a transfer-of-value summary per professional, labelled "internal record, not a regulatory filing".
   - **Co-funding (WF61):** a settlement links to the procurement invoices from Y3 by id when present, and stays optional if Y3 hasn't landed.

## Web
- Extend `EventsHome`, `FieldMarketing` and `ProfessionalEngagement` with a "Handoff" panel: generate tasks, link the budget, convert consented contacts, and show readiness.
- Add `HandoffTemplates`, with target tab `configuration` as a section.

## Permissions to use
- `events:view`, `events:manage`;
- `field:view`, `field:manage`;
- `engagements:view`, `engagements:manage`;
- `tasks:manage`;
- `budget:manage`;
- `leads:manage`.

The handoff checks every permission it touches.

## Hooks
Append them to `events-field-agent-hooks.ts`:

| Hook | Trigger | IDs |
|---|---|---|
| Post-event follow-up planner | on `EVENT_COMPLETED` | E39, WF49 |
| Field material reorder check | weekly | E45, WF53 |
| Transparency summary prep | monthly; use a weekly trigger and check the date inside | E46, WF52 |

## PostgreSQL test
`postgres-co-y4.integration.test.ts`, with the six separate cases. Also cover:
- the handoff is idempotent per version;
- a contact without consent is not converted;
- regulated packs add disclosure tasks;
- the acceptor differs from the organizer.
