# Y1 — Content lifecycle and localization (Codex)

Follow `docs/closeout/codex/CODEX_MASTER.md` (non-negotiables and lessons) and `docs/build24/COMMON.md`.

| Field | Value |
|---|---|
| Branch | `codex/co-y1-content-localization` |
| Base | `claude/stoic-hawking-uj6x8o` |
| Migration prefix | `2026113011xxxx` |
| Route namespace | `/marketing/localization*`, `/marketing/templates*`, `/marketing/repurposing*`, `/marketing/copy-variants*` |
| Blueprint | Part III §16 (WF06/WF07), Part VI-B §5.3, Part VIII §5.3, Part IX §4.3 (WF60, WF67), Part X §4 and §8 (WF82), Annex B |

## IDs
- **New (NOT_IMPLEMENTED → PARTIAL):** WF60, WF67, WF82.
- **Deepen (stay PARTIAL):** E10, E12, E13.

## Owners to extend (never duplicate)
- Creative assets, revisions and approvals: `creative-asset.service.ts` and the existing `CreativeAssetRevision` approval path.
- Locale drafts and RTL rendering: the existing E12 code (search `locale`, `rtl` in `apps/api/src`).
- Rights: X3's `CreativeRightsRecord`.
- Regulated review: K6's `ComplianceService` (E40). Call its check; do not reimplement it.
- Approvals: the governed helpers.
- Tasks: `createStandaloneTask`.

## Scope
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

## Web (Claude mounts)
| Component | File | Target tab |
|---|---|---|
| `LocalizationRelease` | `features/localization/LocalizationRelease.tsx` | new tab `localization` (Claude adds it, group Create) |
| `TemplateLibrary` | `features/templates/TemplateLibrary.tsx` | new tab `templates` (Claude adds it, group Create) |
| `RepurposingBoard` | `features/repurposing/RepurposingBoard.tsx` | `creative` tab, placed below the creative studio |
| `CopyVariants` | `features/content/CopyVariants.tsx` | `content` tab |

## Permissions to use
- `creative:view`, `creative:edit`, `creative:approve`;
- `claims:review`;
- `collateral:view`, `collateral:edit`;
- `ugc:view`.

Request any others in the PR.

## Hooks (`content-lifecycle-agent-hooks.ts`)
Each hook is backed by a pure function:

| Hook | Agent | Trigger | IDs |
|---|---|---|---|
| Evergreen review proposals | Content | weekly | WF60 |
| Localization readiness gaps | Content | on request | WF67, E12 |
| Template fit suggestions | Creative | on request | WF82 |
| Copy variant proposals | Copy | on request | E10 |

## Notification types
Append only if none of the existing types fits:
- `content.review_due`;
- `localization.review_requested`.

Claude's K8 raises them.

## PostgreSQL test
`apps/api/src/postgres-co-y1.integration.test.ts`, with the six separate cases from the master prompt. Also cover:
- a translation approval is not inherited from the source;
- withdrawing a source flags its derivatives.
