# Final code plan — finishing everything buildable in-house (Z1–Z8)

**Date:** 29 Nov 2026. **Base:** `claude/stoic-hawking-uj6x8o` at `7b475f46` (CI green).

**Where we are:** all 144 registry items are `PARTIAL`; none is `COMPLETE`. This plan was made by reading every item's `Remaining:` text and sorting it into three buckets:

| Bucket | What it means | Who closes it |
|---|---|---|
| **A. Internal code** | No outside party, no secret, no new package | Claude + Codex, tranches Z1–Z8 below |
| **B. External / decision-gated** | Needs a provider account, key, legal sign-off, real customers, spend or a new package | The owner decides; we build only the seam |
| **C. Acceptance only** | Code exists; someone other than the builder must sign off | Pilot users / QA, using `docs/closeout/acceptance/` (prepared in Z8) |

The rules in `AGENTS.md` and `docs/build24/COMMON.md` apply unchanged:
- no new runtime packages;
- FORCE RLS on every tenant table;
- every route goes in the permission registry, the BFF allowlist and both inventory tests;
- mutations are audited in the same transaction;
- maker ≠ checker;
- no external effects;
- honest status flags.

When a tranche finishes, it updates its registry blockers as: `Close-out Z<n> (date): delivered … Remaining: …`.

## Ownership split

Claude takes the tranches that touch the shared engines it built: the runtime and orchestration, media and rights, and integration. Codex takes the tranches that sit on its own Y-series owners. The two sides never edit the same service file. The shared files are `main.ts`, `schema.prisma`, the route tests and the registry. Their merge rule stays: add both sides' lines and sum the route counts.

| # | Tranche | Owner | Registry IDs | Migration prefix | Route namespace |
|---|---|---|---|---|---|
| Z1 | Media finish | **Claude** | E42, E41, E12, WF67, WF82, WF46 | `2026120101xxxx` | `marketing/motion/*`, `marketing/media/*` |
| Z2 | Runtime orchestration | **Claude** | E24, S09, WF29, WF83, WF80, WF28, WF79 | `2026120102xxxx` | `marketing/studio/*`, `marketing/runs/*` |
| Z3 | Rights & content integrity | **Claude** | E43, E13, WF48, WF60, WF84, WF45, WF81 | `2026120103xxxx` | `marketing/ugc/*`, `marketing/knowledge/conflicts/*` |
| Z4 | Work cadence & SLA | **Codex** | E37, WF42, WF54, WF63, WF69, WF76, WF66, WF47, WF64 | `2026120104xxxx` | `marketing/work/*`, `marketing/sla/*` |
| Z5 | Configuration & data depth | **Codex** | WF70, WF72, WF73, WF74, WF75, WF44, WF71, S10, S11 | `2026120105xxxx` | `marketing/admin/*`, `marketing/custom-fields/*`, `marketing/kpis/*` |
| Z6 | Brand, regulated & planning depth | **Codex** | E02, WF23, WF50, E40, E38, WF56, WF61, WF65, WF12, WF55, WF25 | `2026120106xxxx` | `marketing/brand-voice/*`, `marketing/compliance/*`, `marketing/plans/*` |
| Z7 | Agent learning & workforce | **Codex** | E23, WF31, WF78, WF85, WF27, WF30, S08 | `2026120107xxxx` | `marketing/agents/*`, `marketing/learning/*` |
| Z8 | Integration, hardening & acceptance pack | **Claude** | All (registry sweep), E26, S01 | `2026120108xxxx` | none (tests, docs, ops) |

**Order and parallelism:**
- Z1–Z3 (Claude) run in parallel with Z4–Z7 (Codex).
- Claude validates and merges each Codex PR as it lands, using the Y-series procedure: fresh database, drift, RLS census, full suites, K5.
- Z8 runs last.

## Tranche scope (bucket A only)

### Z1 — Media finish (Claude)
- **Captions:** subtitle and caption burn-in for Motion Studio renders and trimmed videos.
  - Captions are part of the storyboard (per shot or as a timed track) and go through the same review.
  - They are rendered in the in-house page as an overlay, so no new packages are needed.
  - Every caption passes the reading-time rule.
- **SRT/VTT export** of the same captions, as an internal file in the render store.
- **Arabic and complex-bidi verification (E41):**
  - a test corpus of mixed Arabic, Latin and numbers;
  - render-and-extract checks for PDF, PPTX and motion frames.
- **Localized rendition QA (E12, WF67):**
  - one approved storyboard or collateral item, plus its approved localizations, produces per-locale renders;
  - QA checks that the text fits (no overflow) and that the right direction is used.
- **Editable template image slots (WF82):** image slots in editable templates are filled from approved DAM revisions, and the production renderer acceptance tests are run.
- **Dedicated render worker:**
  - motion and media jobs are claimed by the existing worker-lease pattern instead of in-process `setImmediate`;
  - the API only queues jobs.
- **Excluded (bucket B):** voice-over (needs a TTS engine or model), background removal (needs a segmentation model or package), licensed brand fonts, vendor print proof.

### Z2 — Runtime orchestration (Claude)
- **Effectful Workflow Studio node types behind release gates (E24, S09):**
  - domain command (calls an existing owner service through an allowlist);
  - schedule / wait-until;
  - bounded loop over a list.
  - Every effect stays internal. MCP/A2A nodes stay metadata-only.
- **Runtime enforcement (WF29, WF80):**
  - step SLA and acceptance criteria are enforced at run time;
  - mandatory gates cannot be overridden;
  - scoped exceptions require a governed approval.
- **Per-step supervision (WF83):**
  - skip, retry and reassign within a run, each audited and maker-checker where it changes outcome;
  - brain-run parity;
  - a worker-recovery drill test.
- **In-flight runs (WF29):** move a running workflow to a new released version or retire it, with an explicit mapping and audit.
- **Teams (WF28):**
  - runtime handover-payload validation against each agent's declared contract;
  - permissioned parallel branches.
- **Conversations (WF79):** group threads (many participants, ACL, audit). Model responses stay behind the existing governed-model gate, which is bucket B until a key exists.
- **Visual canvas for the Workflow Studio (S09):**
  - drag nodes and connect edges;
  - the canvas edits the same validated graph JSON;
  - pure layout logic goes in `lib/`.

### Z3 — Rights & content integrity (Claude)
- **Attachment enforcement on every publishing path (E43, E13):**
  - every path that can release an asset must check its rights attachments first: publications, email, social, ads, field, collateral export and motion final;
  - a shared `assertRightsClear(tx, org, assetRevisionIds, channel, territory)` lives in one owner and is called from each path;
  - a test lists every release path and proves each one calls it.
- **Asset-wide attachment guard:** an expired or withdrawn right blocks every revision that uses it.
- **Repurposing (WF60):**
  - a scheduled evergreen and expiry sweep through the existing cadence worker;
  - where-used across multiple assets;
  - content-series scheduling as internal plans only.
- **Knowledge conflicts (WF84):**
  - explicit conflict resolution and replacement between knowledge sources;
  - when a source is replaced, dependent drafts are flagged for revalidation.
- **Regulated withdrawal (WF45):** withdrawing a regulated material automatically flags its field stock (X2/Y4 owner) for recall review.
- **Advocacy programme records (WF48):**
  - employees share approved posts as internal records;
  - permission requests stay human-sent, which is bucket B.
- **Creative resources (WF81):** rights-bound acquisition records for internal and approved sources only. No stock-provider calls.

### Z4 — Work cadence & SLA (Codex)
- Automatic cadence for marketing work (E37): recurring tasks, rollover and overdue escalation run through the existing K8 cadence worker.
- Per-user digest scheduling (WF42), delivered in-app. Email delivery of the digest is bucket B.
- An end-to-end reassignment-and-recurrence rehearsal test (WF54).
- Quality items (WF63): reopen, corrective follow-up scheduling and operational acceptance hooks.
- SLA (WF69):
  - automatic observance-calendar selection by market;
  - pause-aware cadence (business calendar, holidays);
  - full cross-owner escalation through the existing notification queue.
- Support desk (WF76): full cadence integration.
- Measurement (WF66): scheduled reconciliation of internal sources.
- Trend fast-lane (WF47): expedited reviewer routing and SLA.
- Safety (WF64): restricted specialist routing applied to every native intake surface (forms, community cases, support, field reports).

### Z5 — Configuration & data depth (Codex)
- Custom field values inside each owner's own save form, layouts, and bounded expression rules (WF72). Expressions are interpreted by a small evaluator; there is no `eval`.
- Cross-owner configuration packages beyond organization settings, with staged and canary application (WF73, S10).
- Master-data import (WF74): approved updates to existing records, full import, and a load test of at least 10k rows.
- Dashboards (WF75):
  - user-defined dashboards beyond the catalogued widgets;
  - a recipient ACL per KPI;
  - historical KPI snapshots.
- Industry and function kits (WF70): approved version upgrade when the catalog advances, native layout and rule defaults, and full uninstall reconciliation.
- Company setup (WF44): per-section historical review timestamps, plus extraction of CSV and XLSX through the existing parser path.
- Documents (WF71): richer formats with existing packages only. OCR is bucket B.
- Knowledge Studio (S11): integrated releases, imports, KPI subscriptions and offboarding view.

### Z6 — Brand, regulated & planning depth (Codex)
- Brand-specific policy and claim lineage (E02, WF23): each claim links to its source evidence and brand version.
- Brand voice (WF50):
  - per-brand drafting UI selection;
  - exact brand-version pinning on drafts;
  - revalidation when the brand changes.
- Regulated review (E40):
  - MLR annotation rounds;
  - regulator-submission tracking as internal records;
  - export gating wired to the Y6 renderers.
  - Qualified validation of each market rulebook is bucket C.
- Planning and finance:
  - a persisted, approved exchange-rate table (E38) as a manual authority, not a feed;
  - governed purchase-order amendments (WF56);
  - detailed invoice linkage (WF61);
  - settlement evidence records (WF65).
- Full portable tenant export (WF12). Actual deletion stays bucket B.
- Launch and portfolio:
  - authoritative internal source sync for launches (WF55);
  - full portfolio lifecycle (WF25).

### Z7 — Agent learning & workforce (Codex)
- Skill runtime rollout and rollback (E23, WF31): staged per tenant, with automatic rollback when the safety tests fail.
- Agent teaching (WF78): runtime evaluation, retention and promotion. There is no automatic fine-tuning.
- Workforce analytics (WF85): runtime telemetry, evaluation and internal cost accounting from the existing model-budget ledger.
- Agent factory (WF27): runtime tool and model policies enforced at dispatch.
- Blueprint packages (WF30): signed kit and reference dependency compilation, plus an isolated test environment (a tenant sandbox).
- Agent Studio (S08) runtime surface.
- Natural-language drafting stays behind the model gate, which is bucket B.

### Z8 — Integration, hardening & acceptance pack (Claude)
- **Registry sweep:** every blocker is rewritten so that its `Remaining:` text names only bucket B and C items.
- **E26 SRE drills as tests:**
  - backup and restore rehearsal;
  - worker-crash recovery;
  - lease takeover;
  - outbox replay.
- **Operations:**
  - a Chromium layer for the staging image, using a documented, pinned, reviewed Chromium build that the owner must approve (bucket B decision, prepared here);
  - `MARKETING_CHROMIUM_PATH` documentation.
- **Acceptance pack in `docs/closeout/acceptance/`:**
  - one checklist per engine, workflow and surface, with steps, expected result, evidence to capture and a sign-off line;
  - a pilot script for each persona (admin, manager, creator, reviewer, viewer).
- **Final full validation and release notes.**

## Bucket B — needs an owner decision (we build only the seam)
| Decision | Unblocks |
|---|---|
| AI provider + API key | E05/E27 live model, WF13, WF79 replies, WF30/WF78 natural-language drafting, E42 voice-over |
| First live channels (social / email ESP / ads / SMS-WhatsApp) + accounts | E15, E16, WF03, WF08, WF17, WF18, WF34, WF35, WF59, S05, S06 |
| CRM / analytics / finance sources | E09, E20, E21, WF33, WF57, E35, WF38, WF11, S07 |
| Licensed data sources (listening, competitors, trends, web acquisition) | E17, E33, E44, WF20, WF36, WF77, E03, E34, WF37 |
| Legal consent model and real contacts | E29, WF16, E04, WF32 |
| New packages: segmentation model (background removal), OCR engine, TTS | E42, WF71 |
| Pinned Chromium build in the image | Motion rendering in staging and production |
| Payments, billing, inventory, accounting integrations | WF12 billing, WF26, WF45/WF53 inventory, E46/WF52 payments, E38 accounting |
| Professional credentials (crisis, regulatory, PR sign-off) | E18, E19, WF10, E36, WF39 |

## Bucket C — acceptance
Every item's final `independent acceptance` (61 blockers) is closed by pilot users running the Z8 checklists and signing them off. Only after that can an item move from `PARTIAL` to `COMPLETE`. The registry tests already forbid self-certification.

## Definition of done for the code
1. Every `Remaining:` line names only bucket B or C work.
2. CI is green, with RLS 100% and K5 passing.
3. The acceptance pack exists for every ID.
4. The owner has the bucket B decision list.
