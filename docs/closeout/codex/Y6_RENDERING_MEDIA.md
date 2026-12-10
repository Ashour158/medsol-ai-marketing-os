# Y6 — Rendering and media (Codex) — WAIT for dependency approval

**Do not start until the product owner has approved the dependencies below** (`docs/closeout/PLAN.md` §6.1). Add only the approved ones, with `pnpm add`, and never edit `pnpm-lock.yaml` by hand. If one is refused, leave its feature out and record it under `Remaining:`.

Follow `docs/closeout/codex/CODEX_MASTER.md` and `docs/build24/COMMON.md`.

| Field | Value |
|---|---|
| Branch | `codex/co-y6-rendering-media` |
| Base | `claude/stoic-hawking-uj6x8o` |
| Migration prefix | `2026113016xxxx` |
| Route namespace | `/marketing/collateral*`, `/marketing/media*`, `/marketing/ugc*`, `/marketing/knowledge/documents/*/extract` |
| Blueprint | Part VIII §5.3 (E41/E42), Annex B, Part VI-B §5.3, Part X §5 |

## IDs (all stay PARTIAL, deepened)
E41, WF46, E42, WF81, E43, WF48, WF71 (extraction).

## Dependencies (proposed; approval required)
| Package | Licence | Use |
|---|---|---|
| `pdf-lib` | MIT | PDF export |
| `pptxgenjs` | MIT | PPTX export |
| `sharp` | Apache-2.0 | image render |
| `pdfjs-dist` | Apache-2.0 | PDF text extraction |
| `mammoth` | BSD-2 | DOCX text extraction |
| system `ffmpeg`, LGPL build | LGPL | video trim, called via `child_process.execFile` with fixed arguments; never a shell string |

Fonts: Noto Sans and Noto Sans Arabic (OFL), vendored under `apps/api/assets/fonts` together with their licence files.

## Scope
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

## Tests
- Unit tests for render outputs: the PDF opens, has the expected page count and contains the text; the PPTX has the expected slide count; the image has the expected dimensions.
- `postgres-co-y6.integration.test.ts`, with the six separate cases. Also cover:
  - a new asset version is created and approval is re-opened;
  - an unlicensed attachment is refused;
  - expired rights are swept.

## Honest status
- Exports are internal files.
- Nothing is sent to a printer, vendor or platform.
- "Print proof" is not a vendor proof.
