# Codex prompt X3 — Creative production, media editing & content rights (Build-24, round 1)

Copy everything below the line into Codex as its own task.

---

You are working in `Ashour158/medsol-ai-marketing-os`. You own Build-24 tranche **X3: creative production & rights**.

Read first:
- `docs/build24/COMMON.md` (mandatory rules);
- `docs/build24/PLAN.md`;
- `AGENTS.md`;
- blueprint Parts VIII (E41, E42, E43; WF46, WF48; section 5.3), IX (WF60, WF67 and the E41/E42/E43 deepening) and X (WF81, WF82, resource and template libraries).

Branch: `codex/b24-x3-creative-rights`. Draft PR "X3: creative production & rights", base `claude/stoic-hawking-uj6x8o`. Controller: `apps/api/src/controllers/x3-creative.controller.ts`. Route namespaces: `/marketing/collateral*`, `/marketing/media*`, `/marketing/ugc*`, `/marketing/templates*`, `/marketing/localization*`. Migration prefix `2026112913xxxx`.

**Allowed new dependencies (this prompt explicitly allows them):**
- `pdf-lib` (MIT) for PDF export;
- `pptxgenjs` (MIT) for editable PPTX export;
- `sharp` (Apache-2.0) for server-side image operations.

Add them to `apps/api` only, with `pnpm add`. Confirm the Docker build in `infra/staging/Dockerfile` still builds. If `sharp` cannot build in that image, drop it, and keep image operations as a recorded edit recipe applied in the browser canvas instead. Video uses the system `ffmpeg` binary only when `MARKETING_MEDIA_FFMPEG_PATH` is set; otherwise video edits are saved as a render specification with status `RENDER_PENDING_NO_ENGINE`.

## Deliver (registry IDs E41, E42, E43, WF46, WF48, WF60, WF67, WF81, WF82)

**E41 + WF46 Collateral & presentation studio** (tab `collateral`; permissions `collateral:view` / `collateral:edit`)
- **Template library:** formats flyer A4/A5/Letter, tri-fold brochure, leaflet, poster, roll-up and 16:9 slide deck. Each template has a variable schema (headline, body, bullets, images by asset id, logo, colors and fonts from the brand kit, footer/legal text, reference list) and LTR/RTL layout.
- **Brand kit:** read the existing brand master/brand services; do not create a parallel brand store. K6 adds the voice profile.
- **Collateral document:** template, audience (`PROFESSIONAL`, `PATIENT_CONSUMER`, `DISTRIBUTOR`, `TENDER`, `INTERNAL`, `GENERAL`), language, market and filled variables. Versioned with `expectedVersion`.
- **Export:**
  - print-ready PDF (pdf-lib, with bleed/crop marks option and embedded fonts where licence allows; otherwise standard fonts);
  - editable PPTX (pptxgenjs).
  - The export is stored as a derivative linked to the document version and its digest.
- **Regulated gate:**
  - if the org's industry packs require REGULATED review (`requiredClaimsReview`), export for external use is blocked until an approval exists for that exact version digest;
  - create it through `ApprovalService` with reviewer permission `claims:review`;
  - the document carries status `REGULATED_REVIEW_REQUIRED`;
  - **leave a clearly named seam `regulatedChecks(document)`** that currently returns `[]`. Claude's K6 plugs E40 rulebook checks into it.
- Internal-draft export stays allowed, watermarked "DRAFT – NOT APPROVED".

**E42 Media editing** (tab `media`; view `creative:view`, edit `media:edit`)
- **Photo:**
  - crop, resize to placement presets (Instagram 1:1/4:5/9:16, LinkedIn 1.91:1, X 16:9, A4 print 300 dpi), rotate;
  - brand overlay (logo position, frame color from the brand kit) and text overlay;
  - every edit creates a **new asset version** with an edit recipe JSON and the source version id; the original is never overwritten.
  - Background removal: a recipe step `BACKGROUND_REMOVAL` with status `REQUIRES_ENGINE` (no AI provider call).
- **Video:**
  - trim (in/out), captions/subtitles (SRT upload or typed), aspect variants and branded intro/outro, as a render spec;
  - render with ffmpeg only when configured;
  - output is a new version.
- **Approval:** a change to an approved asset re-opens approval (reuse the existing creative approval binding).

**E43 + WF48 UGC, advocacy & content rights** (tab `ugc`; permissions `ugc:view` / `ugc:manage`)
- **UGC item:** source platform, creator handle, URL reference (stored, never fetched), captured-at, and description.
- Statuses: `DISCOVERED → PERMISSION_REQUESTED → GRANTED → IN_USE → EXPIRED`, plus `DECLINED` and `WITHDRAWN`.
- **Rights record:** scope (channels, territories, duration), expiry, model release reference, minor flag (blocks use unless guardian consent is recorded), and evidence text.
- **Reuse guard:** an item cannot be attached to collateral or posts unless `GRANTED` and unexpired. A daily expiry check raises notification types `rights.expiring` / `rights.expired`.
- **Employee advocacy:** a list of approved posts that employees may share (reference only; no posting), with share-intent tracking marked simulated.

**WF60 Content repurposing and evergreen lifecycle**
- Content pillars and recurring series.
- Derivative creation from an approved source asset/draft records lineage (source id + digest).
- Freshness review dates; retire with a reason.

**WF67 Localization and regional release**
- Translation request (source document, target locales), glossary per brand (term → approved translation, do-not-translate list) and translation memory entries (source, target, approved by).
- Local reviewer approval per locale.
- The release is bound to the exact localized version.

**WF81 Creative resource discovery and licensed acquisition**
- Resource library entries (owned, or licensed with licence type, source, purpose and expiry); proof reference.
- External discovery is out of scope (no network): entries are added manually or by import, labelled with their source.
- Withdrawal on licence expiry.

**WF82 Editable template qualification and reuse**
- Template qualification checklist: variables defined, render test passed (run an export in a test), rights reviewed (approval) and version published.
- Local variants derive from a parent template.

## Agent hooks (`apps/api/src/creative-rights-agent-hooks.ts`, `X3_AGENT_HOOKS`)
At least:
- `x3-collateral-draft-fill` (MKT-CREATIVE-001; B05; ON_REQUEST);
- `x3-placement-variants` (MKT-CREATIVE-001; B05; ON_REQUEST);
- `x3-rights-expiry-watch` (MKT-BRAND-001; B02; DAILY);
- `x3-repurpose-suggestions` (MKT-CONT-001; B05, B09; WEEKLY);
- `x3-localization-glossary-check` (MKT-CONT-001; B02; ON_REQUEST);
- `x3-regulated-export-gate` (MKT-SCI-001; B08; EVENT `COLLATERAL_EXPORT_REQUESTED`).

## Web
- `features/collateral/CollateralStudio.tsx` (tab `collateral`): template picker, variable form with live HTML preview, export buttons, and status/approval badge.
- `features/media/MediaEditor.tsx` (tab `media`): canvas preview of the recipe and the version list.
- `features/ugc/UgcRights.tsx` (tab `ugc`).
- Keep template rendering logic in `apps/web/src/lib/collateral-layout.ts` with tests (shared layout maths for preview).

## Tests (in addition to COMMON)
- PDF and PPTX export produce valid files: PDF header `%PDF`, page count; PPTX is a zip containing `ppt/presentation.xml`.
- RTL layout flag.
- Regulated export blocked without approval of that exact digest; a change after approval re-blocks.
- Media edit creates a new version and keeps the source.
- UGC reuse is blocked unless granted and unexpired; the minor flag blocks.
- Glossary enforcement function.
- Cross-tenant denial.
