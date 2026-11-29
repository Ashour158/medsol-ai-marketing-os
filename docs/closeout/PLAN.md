# Close-out plan: from Build-24 to the full v2.5 blueprint

Owner: product owner. Prepared by Claude on 29 Nov 2026, after X3–X6 were integrated at `fe221b91`.
Reference: `docs/blueprint-v2/MASTER_BLUEPRINT.md` (v2.5) and the registry `packages/contracts/src/blueprint-v2.ts`.

## 1. Where we are

| Measure | Now |
|---|---|
| Registry items (46 engines, 85 workflows, 13 studios) | 144 |
| PARTIAL | 137 |
| NOT_IMPLEMENTED | 7: WF28, WF60, WF67, WF75, WF82, S09, S10 |
| VERIFIED_IMPLEMENTED | 0 |
| API / BFF routes | 404 / 400 |
| Tenant tables with FORCE RLS | 96 / 96 |
| Workspace tabs still on placeholders | 0 |

## 2. What "reaching the blueprint" means

The blueprint's own **release truth rule** (Part VI-B §10) defines the two states:
- **`PARTIAL`** means bounded advisory logic is present.
- **`VERIFIED_IMPLEMENTED`** needs all of: real source data authority, provider eligibility, operational command, negative tests, staged and customer acceptance, and a documented rollback.

Code alone therefore cannot make anything `VERIFIED_IMPLEMENTED`. The plan targets three levels, in order:

| Level | Meaning | Who unblocks it |
|---|---|---|
| **L1 — Internally complete** | Every ID is at least PARTIAL. Every "Remaining:" item that needs no external party, new dependency or model key is built. | Claude + Codex (this plan, waves 1–2) |
| **L2 — Real outputs** | Real PDF/PPTX, image and video renders. Document extraction. Live AI responses, evaluation and cost telemetry. | Product owner approves the named dependencies (§6) and provides an AI provider key |
| **L3 — Verified** | Staged and customer acceptance, real provider accounts (R2–R5), legal consent, pen test, restore drill. The registry moves to `VERIFIED_IMPLEMENTED` one ID at a time. | Product owner: server, Entra, pilot users, provider and legal access |

## 3. Gap inventory (from the registry `Remaining:` text)

**A. Not implemented (7)**
- WF28 multi-agent team assembly
- WF60 content repurposing and evergreen lifecycle
- WF67 localization and regional release
- WF75 custom KPI/dashboard/report lifecycle
- WF82 editable template qualification
- S09 Workflow Studio
- S10 Blueprint Studio

**B. Internal depth: buildable now, no external party**
- Cadence and notifications:
  - WF42 scheduled cadence;
  - delivery of every new notification type;
  - WF45 re-review notices;
  - WF47 fast-lane SLA;
  - WF64 link to community intake;
  - WF66 scheduled runs;
  - WF76 support SLA;
  - E43 rights-expiry sweep;
  - WF57 lead SLA;
  - the E40 ↔ collateral (X3) seam.
- Department operations:
  - E37 gate reassignment and recurring work;
  - E38 amendments, scenarios and multi-currency;
  - WF51 KPI history and roll-ups;
  - WF54 request→task lineage;
  - WF55 withdrawal and evidence refresh;
  - WF56 partial deliveries, multiple invoices and credits;
  - WF65 closeout reconciliation and learning ingestion.
- Events, field and engagement (E39, E45, E46, WF43, WF49, WF52, WF53, WF61, WF62):
  - the integrated task → budget → lead handoff;
  - industry templates.
- Administration:
  - WF70 transactional kit install, upgrade and uninstall;
  - WF72 custom values on object saves, layouts and bounded rules;
  - WF73 staged cross-owner apply and rollback;
  - WF74 CSV upload, mapping and batched commit;
  - WF12 entitlement, seats, offboarding export and deletion approval;
  - WF69 working time and DST;
  - WF71 secure file storage (no new dependency);
  - WF76 operator diagnostics.
- Content:
  - E10 copy variant lifecycle;
  - E12 independent translation review;
  - E13 factual, accessibility and rights checks;
  - E43/WF48 where-used and attachment enforcement;
  - WF81 rights-bound reuse guard.
- Intelligence, brand and quality:
  - WF44 import from pasted or uploaded text, plus stale-section reminders;
  - WF50 learning from approved edits, a guidelines export, and per-brand voice in drafting;
  - E44 statistical baselines;
  - WF66 metric reconciliation;
  - WF84 authority precedence and conflicts;
  - WF63 root-cause templates and effectiveness checks;
  - WF64 tenant safety procedure configuration;
  - WF26 internal loyalty/reward liability ledger (synthetic).
- Orchestration:
  - WF83 active run fencing, step controls and recovery;
  - WF80 evaluator uncertainty and scoped exceptions;
  - S08 runtime Agent Studio depth.

**C. Needs an approved dependency (L2)**
- E41/WF46: PDF and PPTX export, print proof, licensed fonts.
- E42: a real image render as a new AssetVersion, and video trim.
- WF71: PDF and DOCX text extraction.

**D. Needs an AI provider key (L2)**
- E27: one live gateway provider.
- WF79: governed model replies.
- WF78: runtime evaluation.
- WF85: telemetry and cost.
- WF13: provider tests.
- E05: optional embeddings.

**E. Needs real providers and legal access (L3, R2–R5).** Dependency adapters exist; live use stays behind release gates.
- Social OAuth and publishing (E15/E16, WF03, WF08).
- ESP, DNS and consent (E29–E31, WF16–WF18).
- CRM (E09, WF33, WF57).
- Read-only ad insights (WF59), then spend (WF34, R5).
- Crawling (E33, WF20, WF58).
- WhatsApp and SMS (WF35, R5).

**F. Verification (L3).**
- Permission-denial DB tests for each tranche. X1–X6 have one combined test each.
- Accessibility audit.
- Load smoke test.
- Backup and restore drill.
- Pen test.
- UAT.
- Staged acceptance.
- The registry truth audit.

## 4. Division of work

Codex works the vertical tranches in its own namespaces. Claude owns the cross-cutting core:
- the notification sweep, brain and agent runtime;
- the workflow engine;
- the shared catalog, tab and settings files;
- all merges and validation.

### Wave 1 — start now (L1)

| Tranche | Owner | IDs | Scope | Namespace | Migration prefix |
|---|---|---|---|---|---|
| **Y1** content lifecycle & localization | Codex | WF60, WF67, WF82 (new) · E10, E12, E13 | Repurposing/evergreen with per-market rights and withdrawal; localization release with no inherited approval; template qualification; copy variants; translation and quality reviews | `/marketing/localization*`, `/marketing/templates*`, `/marketing/repurposing*`, `/marketing/copy-variants*` | `2026113011xxxx` |
| **Y2** administration & data depth | Codex | WF70, WF74, WF12, WF69, WF71 (storage), WF76 | Kit install, upgrade and uninstall; CSV import commit; seats and offboarding; working-time SLA; secure local file storage; operator diagnostics | `/marketing/admin/kits*`, `/marketing/admin/imports*`, `/marketing/admin/subscription*`, `/marketing/admin/sla*`, `/marketing/knowledge/documents*`, `/marketing/support*` | `2026113012xxxx` |
| **Y3** work, plans & finance depth | Codex | E37, E38, WF51, WF54, WF55, WF56, WF65 | Gate reassignment, recurring work, amendments/scenarios/multi-currency, KPI history and roll-ups, request lineage, launch withdrawal, invoices and credits, closeout | `/marketing/work*`, `/marketing/plans*`, `/marketing/goals*`, `/marketing/launches*` | `2026113013xxxx` |
| **Y4** events, field & engagement handoffs | Codex | E39, E45, E46, WF43, WF49, WF52, WF53, WF61, WF62 | One integrated task → budget → lead handoff across all X2 objects; industry templates from `INDUSTRY_PACKS`; operational checklists | `/marketing/events*`, `/marketing/field*`, `/marketing/engagements*`, `/marketing/creators*`, `/marketing/internal-comms*` | `2026113014xxxx` |
| **Y5** intelligence, brand & quality depth | Codex | WF44, WF50, E44, WF66, WF84, WF63, WF64, WF26, E01 | Context import from authorized text; voice learning and guideline export; trend baselines; metric reconciliation; knowledge conflicts; RCA and effectiveness; safety procedure config; synthetic loyalty ledger | `/marketing/company*`, `/marketing/brand-voice*`, `/marketing/trends*`, `/marketing/competitors*`, `/marketing/quality*`, `/marketing/knowledge/conflicts*`, `/marketing/loyalty*` | `2026113015xxxx` |
| **K8** cadence & notifications | Claude | WF42, WF45, WF47, WF57, WF64, WF66, WF76, E37 (delivery), E40 (X3 seam), E43 (expiry) | Extend `cadenceSignals` with X1–X6 signals; raise every new notification type through the K2 sweep and the daily brief; wire the regulated check into collateral release | shared | `2026113020xxxx` |
| **K9** studios & orchestration | Claude | S09, S10, WF28 (new) · WF83, WF80, WF29, WF30, S08 | Workflow Studio and Blueprint Studio over the signed DAG; user-defined agent teams within the 13 canonical agents; run fencing, step controls and recovery | `/marketing/studio*` (the existing `GET /marketing/workflows/:id` would shadow `/marketing/workflows/*`) | `2026113021xxxx` |

### Wave 2 — after the product-owner decisions in §6 (L1 remainder + L2)

| Tranche | Owner | IDs | Scope | Gate |
|---|---|---|---|---|
| **K10** configuration & reporting | Claude | WF75 (new) · WF72, WF73, S12 | Custom KPI/dashboard/report lifecycle on the C2/K2 owners; custom field values on owner saves; staged cross-owner apply/rollback | none (cross-owner, so Claude) |
| **Y6** rendering & media | Codex | E41, WF46, E42, WF81, E43, WF48, WF71 (extraction) | PDF/PPTX export and print proof; image render to a new AssetVersion; video trim; where-used and attachment enforcement; PDF/DOCX text extraction | dependencies approved (§6.1) |
| **K11** live AI | Claude | E27, WF79, WF78, WF85, WF13, E05 | One live provider through the existing gateway; governed replies; evaluation; cost telemetry; budget caps; kill switch | AI key and authorization (§6.2) |

### Wave 3 — verification and activation (L3)

| Tranche | Owner | Scope |
|---|---|---|
| **K12** release readiness | Claude | Separate permission-denial DB tests for X1–X6 and Y1–Y6; accessibility audit; load smoke test; backup and restore drill; staging runbook; registry truth audit; blueprint update in place |
| **Y7** provider adapters (R2 first) | Codex | One social channel and one ESP adapter, each with contract tests on recorded fixtures, disabled until §6.3 is decided. Then CRM and read-only ad insights (R4). Spend and messaging stay R5. |
| **Pilot / UAT** | Product owner | Server, Entra, pilot users; their acceptance moves IDs to `VERIFIED_IMPLEMENTED` |

### Running order and speed
1. **Codex:** run Y1–Y5 as five **parallel** Codex tasks. They don't share namespaces or migration prefixes, and each branches from `claude/stoic-hawking-uj6x8o`.
2. **Claude:**
   - start K8, then K9;
   - validate and merge each Codex PR as it arrives, in order Y3, Y4, Y1, Y2, Y5 (Y3 and Y4 touch the most shared X1/X2 owners);
   - then K10.
3. **Wave 2** starts on your answers to §6; Y6 and K11 can run in parallel.
4. **Biggest accelerator:** give the Codex environment internet access (`registry.npmjs.org`, `github.com`), pnpm and a PostgreSQL 16 service. X3–X6 arrived `[UNVALIDATED]` because Codex could not run anything. With a toolchain, Codex can fix its own failures, and merges get much faster.

## 5. Collision rules (unchanged from Build-24, plus lessons from X3–X6)
- **Ownership.** Codex never edits:
  - `access-catalog.ts`, `workspace-tabs.ts`, `agent-hooks.ts`;
  - `feature-tabs.tsx`, `tab-content.tsx`;
  - `agent-cadence.ts`, `marketing-brain.ts`, `domain-engines.ts`.

  If a tranche needs a new permission or tab, its PR lists it, and Claude adds it during the merge.
- **Shared files.** Route registry, BFF allowlist, inventory tests, schema, registry and `agent-wiring.ts` take **additive blocks only**:
  - one comment-headed block per tranche;
  - closing tokens on their own line;
  - counts from the 411 API / 407 BFF base (after K8 and K9).
- **Readable code.** Keep lines at most 160 characters and one statement per line. X3–X6 put whole functions on single lines, which makes review and merges harder.
- **Tests.**
  - API tests must not use `import.meta`; the API build is CommonJS. Use `resolve(process.cwd(),'src/…')`.
  - Each PostgreSQL tranche test has **separate** cases for: happy path, permission denial (403), cross-tenant denial, version conflict (409), audit row, and maker ≠ checker.
  - One combined case is not enough.
- **Release truth.** Registry blockers keep `Delivered … Remaining: …`. Never set `VERIFIED_IMPLEMENTED`.

## 6. Decisions needed from the product owner

> **6.1 decided (29 Nov 2026):** the product owner approved the dependencies, and Y6 rendering was built with them. The installed versions are pinned:
> - `pdf-lib` 1.17.1 and `@pdf-lib/fontkit` 1.1.1 (the companion pdf-lib needs to embed fonts);
> - `pptxgenjs` 4.0.1;
> - `sharp` 0.35.5;
> - `pdfjs-dist` 4.10.38;
> - `mammoth` 1.13.0;
> - system `ffmpeg`, which the production image must provide;
> - Noto Sans and Noto Sans Arabic (OFL), vendored in `apps/api/assets/fonts`.

1. **Dependencies for Y6 and the Y2 extraction.** Each licence must be screened before adoption.

   | Need | Proposed package | Licence |
   |---|---|---|
   | PDF | `pdf-lib` | MIT |
   | PPTX | `pptxgenjs` | MIT |
   | Image render | `sharp` | Apache-2.0 |
   | Video trim | system `ffmpeg`, LGPL build, called as a child process | LGPL |
   | PDF text | `pdfjs-dist` | Apache-2.0 |
   | DOCX text | `mammoth` | BSD-2 |
   | CSV | `papaparse` | MIT; optional, as Y2 can parse CSV itself |
   | Fonts | Noto Sans and Noto Sans Arabic | OFL |
2. **AI provider and key (K11).** Which provider and model? What monthly cap? May prompts include tenant content? Until this is answered, model calls stay simulated.
3. **First real channels (Y7, R2).** Which social network and which ESP first? Who holds the accounts, and when may posting or sending be enabled? Until then, adapters ship disabled.
4. **Codex toolchain.** Can the Codex environment get network access, pnpm and PostgreSQL? (§4, step 4.)
5. **Pilot.** Staging server, Entra tenant and pilot users. These are needed for any `VERIFIED_IMPLEMENTED` move.

## 7. Done criteria
- **L1:**
  - 0 NOT_IMPLEMENTED;
  - every `Remaining:` line lists only C/D/E/F items (dependency, model key, provider or acceptance);
  - CI green;
  - RLS census 100 %;
  - K5 journeys extended to cover every new screen.
- **L2:** real renders, extraction and live AI pass their tests on staging, with cost caps and the kill switch exercised.
- **L3:** per ID, as defined by the release truth rule. The blueprint is updated in place; there are no new versioned files.
