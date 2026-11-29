# Y5 — Intelligence, brand and quality depth (Codex)

Follow `docs/closeout/codex/CODEX_MASTER.md` and `docs/build24/COMMON.md`.

| Field | Value |
|---|---|
| Branch | `codex/co-y5-intelligence-brand-quality` |
| Base | `claude/stoic-hawking-uj6x8o` |
| Migration prefix | `2026113015xxxx` |
| Route namespace | `/marketing/company*`, `/marketing/brand-voice*`, `/marketing/trends*`, `/marketing/competitors*`, `/marketing/quality*`, `/marketing/knowledge/conflicts*`, `/marketing/loyalty*` |
| Blueprint | Part VIII §5.1, §5.4–§5.5; Part IX §4.5–§4.6; Part X §5 (WF84), §10; Part V Annex F (loyalty) |

## IDs (all stay PARTIAL, deepened)
WF44, WF50, E44, WF66, WF84, WF63, WF64, WF26, E01.

## Owners to extend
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

## Scope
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

## Web
- Extend `CompanySetup` (import panel, stale flags), `BrandVoice` (learned examples, export, per-brand voice), `TrendsCompetitors` (baselines) and `QualitySafety` (RCA, effectiveness, procedure). Keep each file readable.
- Add `KnowledgeConflicts` (target tab `knowledge`) and `LoyaltyLedger` (target tab `email`, as a section).

## Permissions to use
- `company:view`, `company:manage`;
- `brand:view`, `brand:manage`;
- `trends:view`, `trends:manage`;
- `quality:view`, `quality:manage`;
- `knowledge:view`, `knowledge:manage`;
- `email:view`, `email:manage` for loyalty.

## Hooks
Put them in a new file `intelligence-quality-agent-hooks.ts`, with ids distinct from the K6 hooks:

| Hook | Trigger | IDs |
|---|---|---|
| Context import review | on request | WF44, E01 |
| Voice learning digest | weekly | WF50 |
| Trend baseline refresh | daily | E44 |
| Reconciliation run | daily | WF66 |
| Knowledge conflict scan | weekly | WF84 |
| CAPA effectiveness check | daily | WF63 |

## PostgreSQL test
`postgres-co-y5.integration.test.ts`, with the six separate cases. Also cover:
- an imported field is not applied without approval;
- an edit-learned term needs approval;
- missing ≠ zero in reconciliation;
- precedence resolves a conflict;
- a safety action creates a linked case;
- ledger debits equal credits.
