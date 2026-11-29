# Codex full prompt — blueprint close-out (paste everything below the line into Codex)
This single prompt contains every instruction for tranches Y1–Y5, and Y6 once its dependencies are approved. You do not need any other prompt file, but the repo files it names must be read.

---
You are working in `Ashour158/medsol-ai-marketing-os`.

**Goal:** close the internal gaps between the code and the v2.5 blueprint, so that:
- every registry ID is at least PARTIAL;
- every `Remaining:` item that needs no external party, no new dependency and no model key is built.

Claude works in parallel on K8 (cadence and notifications) and K9 (Workflow/Blueprint Studios). Claude also validates and merges your PRs.

## Read first (mandatory)
1. `AGENTS.md`.
2. `docs/closeout/PLAN.md`: scope, ownership, namespaces, migration prefixes and collision rules.
3. `docs/build24/COMMON.md`: the rules every tranche follows. They still apply in full.
4. `docs/blueprint-v2/MASTER_BLUEPRINT.md` (v2.5): the Parts named in your tranche file.
5. The registry entries for your IDs in `packages/contracts/src/blueprint-v2.ts`. Each `Remaining:` text is your scope.
6. Reference patterns:
   - your own X1/X2 code: `x1-work-planning-domain.ts` (`authorize`, `exact`, `assertVersion`), `x1-work-operations.ts` (`createStandaloneTask`);
   - `apps/api/src/approval.service.ts` (`createGovernedApproval` / `decideGovernedApproval`);
   - `apps/api/src/controllers/k6.controller.ts`;
   - `postgres-b24-k6.integration.test.ts`.

## Work order
| # | Tranche | Prompt file | Branch | Migration prefix |
|---|---|---|---|---|
| 1 | Y1 content lifecycle & localization | `Y1_CONTENT_LOCALIZATION.md` | `codex/co-y1-content-localization` | `2026113011xxxx` |
| 2 | Y2 administration & data depth | `Y2_ADMIN_DATA.md` | `codex/co-y2-admin-data` | `2026113012xxxx` |
| 3 | Y3 work, plans & finance depth | `Y3_WORK_PLANS_FINANCE.md` | `codex/co-y3-work-plans-finance` | `2026113013xxxx` |
| 4 | Y4 events, field & engagement handoffs | `Y4_EVENTS_FIELD_HANDOFFS.md` | `codex/co-y4-events-field-handoffs` | `2026113014xxxx` |
| 5 | Y5 intelligence, brand & quality depth | `Y5_INTELLIGENCE_BRAND_QUALITY.md` | `codex/co-y5-intelligence-brand-quality` | `2026113015xxxx` |
| 6 | Y6 rendering & media (**wait for dependency approval**) | `Y6_RENDERING_MEDIA.md` | `codex/co-y6-rendering-media` | `2026113016xxxx` |

**For each tranche:**
1. Run `git fetch origin claude/stoic-hawking-uj6x8o`.
2. Branch from it.
3. Implement the tranche.
4. Run the full check list.
5. Open a draft PR with base `claude/stoic-hawking-uj6x8o`, titled `Y<n>: <name>`.
6. Start the next tranche.

## Non-negotiables (any violation means the PR is rejected)
- **Checks before every push:**
  - `pnpm install --frozen-lockfile`;
  - `prisma generate`;
  - the package build;
  - `pnpm -r typecheck`;
  - the **full** `pnpm -r test`;
  - your PostgreSQL tests with `MARKETING_DB_INTEGRATION=1` on a fresh database;
  - every migration applied to a fresh database, then `prisma migrate diff --exit-code`.

  Paste the result lines into the PR. If you have no toolchain, follow the `[UNVALIDATED]` rule in COMMON.md, and never claim a check you did not run.
- **Tenancy:**
  - every new table gets FORCE RLS plus policies, `@@unique([organizationId,id])` and your migration prefix;
  - the tenant id comes only from `req.identity.organizationId`;
  - reject `organizationId` in a body or query with 400 (use `exact`).
- **Routes:**
  - put them in your own `apps/api/src/controllers/<tranche>.controller.ts`, with `@Controller()` and no prefix, `@Get`/`@Post` only;
  - use only your tranche's namespace;
  - add every route to `permissionForMarketingRoute`, the BFF allowlist and **both** route-inventory tests, with explicit `toContainEqual` lines;
  - counts start from **411 API / 407 BFF** (after Claude K8 and K9); add only your own routes. If Claude has merged more routes when you branch, start from the counts in your base.
- **Permissions:**
  - check fine permissions with `authorize(tx, identity, '<perm>')`;
  - use only permissions already in `access-catalog.ts`;
  - if you need a new permission or tab, list it in the PR and Claude adds it. Do not edit the catalog or tab files.
- **Mutations:**
  - every mutation writes an `AuditEvent` in the same transaction;
  - edits use `expectedVersion` and return 409 on a mismatch;
  - approvals go only through the governed helpers, so the maker is never the checker.
- **No external effects:**
  - no network calls, sending, posting, ad spend or third-party uploads;
  - every response carries `externalEffectsAuthorized:false`;
  - add **no dependencies**; Y6 adds only the packages its prompt names, after approval.
- **Web:**
  - one default component per screen in `apps/web/src/features/<area>/`, taking `{session}:{session:WorkspaceSession}` and calling `apiJson()`;
  - human labels, plus empty, loading and 403 states;
  - logic goes in `apps/web/src/lib/<area>.ts`, with tests;
  - say in the PR which tab each component belongs to. Claude mounts it.
- **Hooks:**
  - put them in `apps/api/src/<area>-agent-hooks.ts`, as `export const Y<n>_AGENT_HOOKS`;
  - validate them with `validateAgentHooks`;
  - cover every ID you deliver;
  - append one import and one spread in `agent-wiring.ts`.
- **Registry:**
  - update only your IDs: NOT_IMPLEMENTED or PARTIAL becomes PARTIAL, with the blocker `… Close-out Y<n> (30 Nov 2026): delivered …. Remaining: ….`;
  - in `blueprint-v2.test.ts`, append one line to `DELIVERED_PARTIAL`, and update the `NOT_IMPLEMENTED` expectation list if you delivered one of those IDs.
- **Evidence:** write `docs/closeout/evidence/Y<n>.md`.

## Lessons from X3–X6 (do not repeat)
1. **Readable code.** Keep lines at most 160 characters and one statement per line. Do not put whole functions or controllers on one line.
2. **No `import.meta` in API code or tests.** The API compiles to CommonJS. Use `resolve(process.cwd(),'src/…')`.
3. **Separate PostgreSQL test cases.** Each tranche needs separate cases, using `hydrateIdentityForTest` from `apps/api/src/test-helpers/hydrate-identity.ts`, for:
   - (a) happy path;
   - (b) permission denial, which returns 403 and names the permission;
   - (c) tenant B cannot read or change tenant A's rows;
   - (d) a stale `expectedVersion` returns 409;
   - (e) audit rows are written with the right action;
   - (f) the requester cannot decide their own approval, where approvals apply.

   One combined test is not enough.
4. **Shared blocks.**
   - Each shared-file block gets a header comment `// Close-out Y<n>`.
   - Each allowlist function ends with `);}` on its own line.
   - Do not reformat neighbouring blocks.
5. **Extend existing owners** (X1–X6, K6 and older services). Never create a second task, approval, budget, asset, notification or audit owner. If an owner's service must change, keep the change minimal and covered by a test.
6. **Dates.** Test data must not be dated in the future relative to the real clock.
7. **Generated files.** Do not commit `apps/web/next-env.d.ts` or `dist`.
8. **Honest status.** The UI and API label simulated or estimated data as such. Nothing claims compliance, certification, real provider results or `VERIFIED_IMPLEMENTED`.

## Done when
Every tranche PR is open and green, and lists:
- delivered IDs;
- routes (method, path, permission);
- tables;
- component → tab;
- requested new permissions or tabs, if any;
- hooks;
- test results;
- limitations.

## How to run
- **If your environment supports parallel tasks:**
  - start one task per tranche (Y1–Y5) with this same prompt;
  - add the line `Do only tranche Y<n>.` at the top of each.
- **Otherwise:** do Y1 → Y5 in order, one branch and one draft PR each.
- **Y6:** do it only if `docs/closeout/PLAN.md` §6.1 says the dependencies are approved. If it doesn't, skip Y6 and say so in your final message.
- **When you finish:** list every PR with its number, branch, delivered IDs and check results.

# Tranche specifications

## Y1 — Content lifecycle and localization (Codex)

The non-negotiables and lessons above apply.

| Field | Value |
|---|---|
| Branch | `codex/co-y1-content-localization` |
| Base | `claude/stoic-hawking-uj6x8o` |
| Migration prefix | `2026113011xxxx` |
| Route namespace | `/marketing/localization*`, `/marketing/templates*`, `/marketing/repurposing*`, `/marketing/copy-variants*` |
| Blueprint | Part III §16 (WF06/WF07), Part VI-B §5.3, Part VIII §5.3, Part IX §4.3 (WF60, WF67), Part X §4 and §8 (WF82), Annex B |

### IDs
- **New (NOT_IMPLEMENTED → PARTIAL):** WF60, WF67, WF82.
- **Deepen (stay PARTIAL):** E10, E12, E13.

### Owners to extend (never duplicate)
- Creative assets, revisions and approvals: `creative-asset.service.ts` and the existing `CreativeAssetRevision` approval path.
- Locale drafts and RTL rendering: the existing E12 code (search `locale`, `rtl` in `apps/api/src`).
- Rights: X3's `CreativeRightsRecord`.
- Regulated review: K6's `ComplianceService` (E40). Call its check; do not reimplement it.
- Approvals: the governed helpers.
- Tasks: `createStandaloneTask`.

### Scope
1. **WF60 Content repurposing and evergreen lifecycle**
   - **Derivative records.** A source asset version → derivative format (e.g. article → social post, deck → leaflet) with:
     - an exact source version pin;
     - the target market and channel;
     - per-market rights, checked against X3 rights scope and expiry;
     - a fresh approval (no inherited approval).
   - **Evergreen review cycle.** `reviewDueAt` plus a "still valid?" check, which returns keep / refresh / retire.
   - **Where-used list** for each source.
   - **Withdrawal.** Withdrawing a source marks every derivative `REVIEW_REQUIRED` and records the evidence.
2. **WF67 Localization and regional release**
   - **Locale variants** of an approved source, each with:
     - local claim and product rights (they must exist for that market);
     - RTL and accessibility checks (direction, text-length growth, contrast, alt text present);
     - independent translation review, where the reviewer is not the translator;
     - a version-bound regional release approval.
   - **No inherited approval.** An approved source does not approve its translation.
   - **Regulated industries.** If the tenant's industry needs claims review (`requiredClaimsReview`), the regional release also needs `claims:review`.
3. **WF82 Editable template qualification and reuse**
   - **Template record:**
     - source asset version;
     - editable slot definitions (text/image/colour, with max lengths);
     - brand revision pin;
     - compatible formats and locales.
   - **Qualification checks:**
     - every slot maps to a real layer;
     - no flattened source presented as editable;
     - no scripts or external URLs;
     - the brand revision is current.
   - **Qualification approval** goes through the governed path.
   - **Reuse** creates a new draft asset revision with lineage to the template. It never inherits the template's approval.
4. **E10 Copy variant lifecycle**
   - Variants are standalone (headline/body/CTA), with the states draft → review → approved → retired.
   - They are bound to a campaign and channel, with independent approval and version pins.
   - Experiment links reference the existing E22 owner by id only.
5. **E12/E13 depth**
   - **Independent translation review** record. The reviewer must differ from the translator. It covers a terminology-glossary check against the brand voice's preferred and banned terms (read K6 `BrandVoice`).
   - **Content quality checks, stored per revision:**
     - factual: every claim sentence links to an active `ClaimReference`, or is flagged;
     - accessibility: alt text, reading level, link text, contrast from existing data;
     - rights: every attached asset has an active grant (from X3).
   - All checks are advisory and labelled as such.

### Web (Claude mounts)
| Component | File | Target tab |
|---|---|---|
| `LocalizationRelease` | `features/localization/LocalizationRelease.tsx` | new tab `localization` (Claude adds it, group Create) |
| `TemplateLibrary` | `features/templates/TemplateLibrary.tsx` | new tab `templates` (Claude adds it, group Create) |
| `RepurposingBoard` | `features/repurposing/RepurposingBoard.tsx` | `creative` tab, placed below the creative studio |
| `CopyVariants` | `features/content/CopyVariants.tsx` | `content` tab |

### Permissions to use
- `creative:view`, `creative:edit`, `creative:approve`;
- `claims:review`;
- `collateral:view`, `collateral:edit`;
- `ugc:view`.

Request any others in the PR.

### Hooks (`content-lifecycle-agent-hooks.ts`)
Each hook is backed by a pure function:

| Hook | Agent | Trigger | IDs |
|---|---|---|---|
| Evergreen review proposals | Content | weekly | WF60 |
| Localization readiness gaps | Content | on request | WF67, E12 |
| Template fit suggestions | Creative | on request | WF82 |
| Copy variant proposals | Copy | on request | E10 |

### Notification types
Append only if none of the existing types fits:
- `content.review_due`;
- `localization.review_requested`.

Claude's K8 raises them.

### PostgreSQL test
`apps/api/src/postgres-co-y1.integration.test.ts`, with the six separate cases from the master prompt. Also cover:
- a translation approval is not inherited from the source;
- withdrawing a source flags its derivatives.

## Y2 — Administration and data depth (Codex)

The non-negotiables and lessons above apply.

| Field | Value |
|---|---|
| Branch | `codex/co-y2-admin-data` |
| Base | `claude/stoic-hawking-uj6x8o` |
| Migration prefix | `2026113012xxxx` |
| Route namespace | `/marketing/admin/kits*`, `/marketing/admin/imports*`, `/marketing/admin/subscription*`, `/marketing/admin/sla*`, `/marketing/knowledge/documents*`, `/marketing/support*` |
| Blueprint | Part X §3 (S12, WF69, WF72–WF76), §4 (WF70), §5 (WF71); Annex E |

### IDs (all stay PARTIAL, deepened)
WF70, WF74, WF12, WF69, WF71 (storage only; extraction of PDF/DOCX is Y6), WF76.

### Owners to extend
- Your X4 code: kits, imports, support, `MarketingConfigPackage`.
- Your X5 code: knowledge documents, plus `MarketingLearningService` for ingestion.
- `SettingsService`: settings stay authoritative.
- `wf69-sla-clock.ts`.
- The existing seat/budget reads.
- C1 users and roles: offboarding uses the existing user-disable path.

### Scope
1. **WF70 Management kit lifecycle**
   - **Install:** a transactional install of an approved kit.
     - It creates only owner-native records through owner services: tabs layout defaults, settings within `validateSettingsPatch`, approval rule templates, task templates.
     - It records an install manifest listing every created id.
   - **Upgrade:** diff the manifest against the new kit version, then apply the diff.
   - **Uninstall:** remove only records the kit created that are unchanged since install; changed records are reported, not deleted.
   - Install, upgrade and uninstall are each governed (requester ≠ approver) and audited.
2. **WF74 Master data import**
   - **Upload:** a CSV upload as text in the request body, at most 5 MB and 5,000 rows. Parse it yourself; **no new dependency**.
   - **Mapping:** a column-mapping step against the owner's import contract. Start with contacts (synthetic/consent owner), products (catalog owner) and events (X2).
   - **Validation:** a report of row errors, duplicates (normalized keys) and missing consent evidence.
   - **Commit:** an approved, batched commit (100 rows per transaction) through the owner service, idempotent on the batch id.
   - **Reconciliation:** created / updated / skipped / failed counts, plus row-level errors.
3. **WF12 Subscription and offboarding**
   - **Entitlement and seats:** a per-tenant entitlement record (plan name, seat limit, feature flags, all internal; no billing). Seat checks run when users are invited or enabled, and return a clear 409 when the limit is reached.
   - **Offboarding:**
     - a tenant data export: a JSON bundle of the tenant's own rows across the main owners, generated in the request and audited;
     - a deletion request that needs a second administrator's approval plus a waiting period;
     - **no actual deletion in this tranche**: record the approved request and the scheduled date.
4. **WF69 SLA working time**
   - **Business calendar:** working days, hours, holidays from the observance calendar, and time zone.
   - **Clock:** DST-correct elapsed working time.
   - **History:** historical deadlines are kept when the calendar changes.
   - **Exceptions:** authorized exceptions (pause or extend, with a reason, audited).
   - **Escalation:** an idempotent escalation key per object and threshold.
5. **WF71 Secure document storage**
   - **Storage:** store uploaded document bytes (at most 10 MB) with:
     - AES-256-GCM encryption using a key from env `MARKETING_DOC_STORAGE_KEY` (Node `crypto`; never logged, never in the DB);
     - a SHA-256 hash;
     - the MIME type checked against an allowlist (txt, md, csv, html, pdf, docx);
     - the `MARKETING_DOC_STORAGE_DIR` directory.
   - **Download:** an authorized, audited download.
   - **Text extraction:** for txt, md, csv and html only. PDF/DOCX extraction is Y6.
   - **Ingestion:** extracted text goes into the existing learning ingestion and review path.
6. **WF76 Support operator depth**
   - **Diagnostics bundle:** request id, recent audit actions for the object, worker health (from existing owners), and **no secrets**.
   - **SLA coverage:** the SLA clock applies to tickets.
   - **Notification state** for `support.updated` (Claude's K8 raises it).

### Web (Claude mounts)
| Component | Target tab |
|---|---|
| `KitLifecycle` | `configuration` |
| `ImportWizard` | `configuration` |
| `SubscriptionSeats` | `settings`, as a section |
| `BusinessCalendar` | `settings` |
| `DocumentVault` | `knowledge` |
| support depth | `support` |

### Permissions to use
- `config:view`, `config:manage`;
- `settings:view`, `settings:manage`;
- `users:manage`;
- `knowledge:view`, `knowledge:manage`;
- `support:view`, `support:manage`.

### Hooks (`admin-data-agent-hooks.ts`)
| Hook | Trigger | IDs |
|---|---|---|
| Import quality review | on request | WF74 |
| Kit drift check | weekly | WF70 |
| Seat usage warning | daily | WF12 |
| SLA breach forecast | daily | WF69 |

### PostgreSQL test
`postgres-co-y2.integration.test.ts`, with the six separate cases. Also cover:
- uninstall keeps changed records;
- an import batch is idempotent;
- a seat-limit 409;
- the encrypted file round-trips and its hash matches;
- the DST boundary is correct.

## Y3 — Work, plans and finance depth (Codex)

The non-negotiables and lessons above apply.

| Field | Value |
|---|---|
| Branch | `codex/co-y3-work-plans-finance` |
| Base | `claude/stoic-hawking-uj6x8o` |
| Migration prefix | `2026113013xxxx` |
| Route namespace | `/marketing/work*`, `/marketing/plans*`, `/marketing/goals*`, `/marketing/launches*` |
| Blueprint | Part IX §3 (daily operating model), §4.1–§4.2 (WF55, WF56), §5; Part VIII §5.7 |

### IDs (all stay PARTIAL, deepened)
E37, E38, WF51, WF54, WF55, WF56, WF65.

### Owners to extend
- Your X1 code: `x1-work-*`, plans, goals, launches.
- `MarketingWorkflowService` for HUMAN_TASK and DAG gates.
- `ApprovalService` governed helpers.
- Existing budget and procurement records.

Do not add a second task or budget owner.

### Scope
1. **E37 work depth**
   - **Gate reassignment:** reassign a signed DAG human gate to another eligible user. This is audited, keeps the gate's exact scope, and the new assignee must hold the permission.
   - **Recurring standalone work:** RRULE-style daily, weekly or monthly rules with an end date. Generation is idempotent per occurrence key.
   - **Service delivery acceptance:** the requester accepts or rejects delivered work, with a reason.
2. **WF54 request lineage**
   - An internal request links to the tasks it created (request → task ids).
   - Duplicate detection on the same requester, title and window.
   - Restart of a rejected request keeps its history.
3. **E38 planning depth**
   - **Amendments:** allocation amendments with before/after and a governed approval when the amount increases.
   - **Scenarios:** plan scenarios (copy, compare, promote one to current).
   - **Multi-currency:** amounts store currency plus a rate source and date. Totals convert only with a recorded rate and show "unconverted" otherwise. Never invent rates.
   - **Finance role separation:** the budget approver ≠ the requester, using `budget:manage` plus `approvals:decide`.
4. **WF51 KPI depth**
   - **History:** observation history per period, with no overwrite.
   - **Roll-ups:** hierarchical roll-ups (campaign → plan → goal).
   - **KPI definitions:** unit, direction, aggregation, and missing-vs-zero kept distinct.
   - **Monthly review:** a review record with a reviewer, notes and actions as X1 tasks.
5. **WF55 launch depth**
   - Per-territory stock/price "verified by + evidence" fields, entered manually and labelled as such.
   - Launch withdrawal, which flags dependent plans and tasks.
   - Evidence refresh when older than N days.
6. **WF56 procurement depth**
   - Partial deliveries against a purchase.
   - Multiple invoices and credits per purchase.
   - Amendments.
   - Three-way match (order, delivery, invoice) with a variance report.
   - Supplier and finance roles kept separate.
   - **No ERP calls:** "ERP readback" is a manual entry field marked unverified.
7. **WF65 closeout depth**
   - Reconcile receipts and obligations: open purchases, unpaid invoices, open tasks, unexpired rights.
   - An archive/handover package (JSON).
   - Governed learning ingestion: lessons are submitted to the existing learning review, never auto-applied.

### Web
Extend your existing `WorkHome`, `PlansAndBudget` and `GoalsAndKpis` components, keeping each file readable. Add `ProcurementDesk` (target tab `budget`) and `LaunchReadiness` (target tab `campaigns`, as a section).

### Permissions to use
- `tasks:view`, `tasks:manage`;
- `budget:view`, `budget:manage`;
- `approvals:decide`;
- `campaign:view`, `campaign:edit`.

### Hooks
Append them to `work-planning-agent-hooks.ts` with new ids:

| Hook | Trigger | IDs |
|---|---|---|
| Recurring work generator | daily | E37 |
| Budget variance explainer | weekly | E38, WF56 |
| KPI monthly review prep | monthly; use a weekly trigger and check the date inside | WF51 |
| Closeout checklist | on `CAMPAIGN_CLOSED` | WF65 |

### Notification types
Reuse these existing types:
- `task.assigned`;
- `task.overdue`;
- `budget.threshold`;
- `approval.requested`.

### PostgreSQL test
`postgres-co-y3.integration.test.ts`, with the six separate cases. Also cover:
- recurring generation is idempotent;
- an increase amendment needs an independent approver;
- no total is produced without a rate;
- a three-way-match variance is reported;
- closeout lists open obligations.

## Y4 — Events, field and engagement handoffs (Codex)

The non-negotiables and lessons above apply.

| Field | Value |
|---|---|
| Branch | `codex/co-y4-events-field-handoffs` |
| Base | `claude/stoic-hawking-uj6x8o` |
| Migration prefix | `2026113014xxxx` |
| Route namespace | `/marketing/events*`, `/marketing/field*`, `/marketing/engagements*`, `/marketing/creators*`, `/marketing/internal-comms*` |
| Blueprint | Part VIII §5.6–§5.7, Part IX §4.1, §4.4 |

### IDs (all stay PARTIAL, deepened)
E39, E45, E46, WF43, WF49, WF52, WF53, WF61, WF62.

Every one of these has the same remaining text: "integrated task/finance/CRM handoff, industry templates, operational acceptance".

### Owners to extend
- Your X2 code: events, field, engagements, co-funding.
- The existing creators (WF43) and internal-comms (WF62) owners.
- X1 tasks (`createStandaloneTask`) and plans/budget.
- X6 leads (synthetic, consent-bound) for the CRM side.
- `INDUSTRY_PACKS` in contracts.

### Scope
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

### Web
- Extend `EventsHome`, `FieldMarketing` and `ProfessionalEngagement` with a "Handoff" panel: generate tasks, link the budget, convert consented contacts, and show readiness.
- Add `HandoffTemplates`, with target tab `configuration` as a section.

### Permissions to use
- `events:view`, `events:manage`;
- `field:view`, `field:manage`;
- `engagements:view`, `engagements:manage`;
- `tasks:manage`;
- `budget:manage`;
- `leads:manage`.

The handoff checks every permission it touches.

### Hooks
Append them to `events-field-agent-hooks.ts`:

| Hook | Trigger | IDs |
|---|---|---|
| Post-event follow-up planner | on `EVENT_COMPLETED` | E39, WF49 |
| Field material reorder check | weekly | E45, WF53 |
| Transparency summary prep | monthly; use a weekly trigger and check the date inside | E46, WF52 |

### PostgreSQL test
`postgres-co-y4.integration.test.ts`, with the six separate cases. Also cover:
- the handoff is idempotent per version;
- a contact without consent is not converted;
- regulated packs add disclosure tasks;
- the acceptor differs from the organizer.

## Y5 — Intelligence, brand and quality depth (Codex)

The non-negotiables and lessons above apply.

| Field | Value |
|---|---|
| Branch | `codex/co-y5-intelligence-brand-quality` |
| Base | `claude/stoic-hawking-uj6x8o` |
| Migration prefix | `2026113015xxxx` |
| Route namespace | `/marketing/company*`, `/marketing/brand-voice*`, `/marketing/trends*`, `/marketing/competitors*`, `/marketing/quality*`, `/marketing/knowledge/conflicts*`, `/marketing/loyalty*` |
| Blueprint | Part VIII §5.1, §5.4–§5.5; Part IX §4.5–§4.6; Part X §5 (WF84), §10; Part V Annex F (loyalty) |

### IDs (all stay PARTIAL, deepened)
WF44, WF50, E44, WF66, WF84, WF63, WF64, WF26, E01.

### Owners to extend
These are Claude's K6 services. Extend them in place with small, tested changes, and do not change existing route behaviour:
- `k6-profiles.service.ts` (`GovernedProfileService`);
- `k6.service.ts` (CompanyBrand, Compliance, MarketIntel, Quality);
- `k6-context.ts`, `k6-intel.ts`, `k6-quality.ts`.

Also extend:
- `MarketingLearningService` and knowledge;
- the existing loyalty/retention synthetic owner (WF26): `apps/api/src/synthetic-loyalty.ts`;
- the incident owner: `marketing-incident-response.service.ts`;
- the community case owner: `social-community-case.service.ts`.

Claude's K8 reads K6 tables for cadence. Keep column names stable, and add only new columns or tables.

### Scope
1. **WF44 / E01 context import**
   - **Input:** pasted text, or a stored WF71 text document (by id, when Y2 has landed).
   - **Extraction:** deterministic, rule-based extraction (headings, key: value lines, lists) into a *proposed* marketing-context draft.
   - **Provenance:** each proposed field shows its source line.
   - **Review:** the administrator accepts or rejects each field, then the normal governed approval applies.
   - **No web fetching.**
   - **Stale-section reminders:** each section has a `lastReviewedAt`, and sections older than 180 days are flagged.
2. **WF50 brand voice depth**
   - **Learning from approved edits:** when a human edit to an AI draft is approved, record the before/after diff as a voice example. Proposals to add a preferred or banned term need governed approval; they are never applied automatically.
   - **Guidelines export:** HTML and Markdown documents, generated deterministically from the approved voice. PDF export is Y6.
   - **Per-brand voice:** a voice can be selected per brand. The API returns the voice for a brand id, and Claude wires it into the drafting UI.
3. **E44 trend baselines**
   - Rolling mean and standard deviation per subject from stored observations.
   - A z-score plus a minimum sample size before anything is labelled "rising".
   - Seasonality: compare with the same week last year when data exists, and say "insufficient history" otherwise.
   - All results are labelled as estimates from your own observations.
4. **WF66 metric reconciliation**
   - A metric-level comparison of two stored sources for the same metric, window and currency.
   - Tolerance rules.
   - Missing values are kept separate from zero.
   - A discrepancy is filed as a data-quality case (existing `QualityCase` kind `DATA_QUALITY`).
5. **WF84 knowledge conflicts**
   - Detect conflicting facts (same subject, different value) across approved knowledge sources.
   - Authority precedence: tenant-approved > reviewed import > observation.
   - The resolution is recorded by a reviewer, with no silent overwrite.
   - Revoked sources drop out of context.
   - Dependent drafts are flagged for review.
6. **WF63 quality depth**
   - Root-cause templates (5-whys and fishbone categories) on CAPA cases.
   - An effectiveness check scheduled N days after closure.
   - Links to incidents (existing incident owner) by id.
7. **WF64 safety procedure configuration**
   - A per-tenant safety procedure:
     - intake fields;
     - routing role;
     - the maximum time to forward;
     - restricted access.
   - Labelled "tenant procedure, not clinical or legal assessment".
   - Safety intake from community cases: a "possible safety signal" action on an existing community case creates a linked SAFETY quality case.
8. **WF26 loyalty ledger (synthetic)**
   - **Ledger:** points earned and redeemed per synthetic member, double-entry, with an outstanding-liability report.
   - **Rewards:** reward catalogue items need governed approval.
   - **Labelling:** no real customer data; everything is labelled synthetic.

### Web
- Extend `CompanySetup` (import panel, stale flags), `BrandVoice` (learned examples, export, per-brand voice), `TrendsCompetitors` (baselines) and `QualitySafety` (RCA, effectiveness, procedure). Keep each file readable.
- Add `KnowledgeConflicts` (target tab `knowledge`) and `LoyaltyLedger` (target tab `email`, as a section).

### Permissions to use
- `company:view`, `company:manage`;
- `brand:view`, `brand:manage`;
- `trends:view`, `trends:manage`;
- `quality:view`, `quality:manage`;
- `knowledge:view`, `knowledge:manage`;
- `email:view`, `email:manage` for loyalty.

### Hooks
Put them in a new file `intelligence-quality-agent-hooks.ts`, with ids distinct from the K6 hooks:

| Hook | Trigger | IDs |
|---|---|---|
| Context import review | on request | WF44, E01 |
| Voice learning digest | weekly | WF50 |
| Trend baseline refresh | daily | E44 |
| Reconciliation run | daily | WF66 |
| Knowledge conflict scan | weekly | WF84 |
| CAPA effectiveness check | daily | WF63 |

### PostgreSQL test
`postgres-co-y5.integration.test.ts`, with the six separate cases. Also cover:
- an imported field is not applied without approval;
- an edit-learned term needs approval;
- missing ≠ zero in reconciliation;
- precedence resolves a conflict;
- a safety action creates a linked case;
- ledger debits equal credits.

## Y6 — Rendering and media (Codex) — WAIT for dependency approval

**Do not start until the product owner has approved the dependencies below** (`docs/closeout/PLAN.md` §6.1). Add only the approved ones, with `pnpm add`, and never edit `pnpm-lock.yaml` by hand. If one is refused, leave its feature out and record it under `Remaining:`.

The non-negotiables and lessons above apply.

| Field | Value |
|---|---|
| Branch | `codex/co-y6-rendering-media` |
| Base | `claude/stoic-hawking-uj6x8o` |
| Migration prefix | `2026113016xxxx` |
| Route namespace | `/marketing/collateral*`, `/marketing/media*`, `/marketing/ugc*`, `/marketing/knowledge/documents/*/extract` |
| Blueprint | Part VIII §5.3 (E41/E42), Annex B, Part VI-B §5.3, Part X §5 |

### IDs (all stay PARTIAL, deepened)
E41, WF46, E42, WF81, E43, WF48, WF71 (extraction).

### Dependencies (proposed; approval required)
| Package | Licence | Use |
|---|---|---|
| `pdf-lib` | MIT | PDF export |
| `pptxgenjs` | MIT | PPTX export |
| `sharp` | Apache-2.0 | image render |
| `pdfjs-dist` | Apache-2.0 | PDF text extraction |
| `mammoth` | BSD-2 | DOCX text extraction |
| system `ffmpeg`, LGPL build | LGPL | video trim, called via `child_process.execFile` with fixed arguments; never a shell string |

Fonts: Noto Sans and Noto Sans Arabic (OFL), vendored under `apps/api/assets/fonts` together with their licence files.

### Scope
1. **E41/WF46 collateral export**
   - **Output:** your X3 collateral drafts render to PDF (print and digital) and PPTX from the structured content plus the pinned brand revision.
   - **Text:** Arabic RTL is shaped correctly.
   - **Print proof:** trim, bleed and safe-area marks, plus a proof watermark until the draft is approved.
   - **Output record:** a new DAM asset version with a hash and lineage (source draft version + brand revision).
   - **Regulated packs:** the release needs the E40 check result. Claude's K8 provides the seam; call `ComplianceService` through it.
2. **E42 media render**
   - **Images:** apply your validated X3 crop, rotate and placement recipes with `sharp`. The output is a **new AssetVersion** with provenance, and it re-opens approval.
   - **Video:** trim with `ffmpeg`. Enforce a file-size and duration cap and a timeout.
   - **Post-render QA:** dimensions, format, colour profile, and a hash check.
3. **E43/WF48/WF81 rights enforcement**
   - **Where-used:** a where-used index of asset → posts, collateral and derivatives.
   - **Attachment guard:** attaching an asset without an active, in-scope, unexpired grant is refused with a clear reason.
   - **Acquisition record:** an expiry sweep result, plus rights-bound acquisition records for licensed stock (manual licence evidence, no download from providers).
4. **WF71 extraction**
   - PDF and DOCX text extraction for stored documents.
   - A page and size cap.
   - The output goes into the existing learning review path.

### Tests
- Unit tests for render outputs: the PDF opens, has the expected page count and contains the text; the PPTX has the expected slide count; the image has the expected dimensions.
- `postgres-co-y6.integration.test.ts`, with the six separate cases. Also cover:
  - a new asset version is created and approval is re-opened;
  - an unlicensed attachment is refused;
  - expired rights are swept.

### Honest status
- Exports are internal files.
- Nothing is sent to a printer, vendor or platform.
- "Print proof" is not a vendor proof.
