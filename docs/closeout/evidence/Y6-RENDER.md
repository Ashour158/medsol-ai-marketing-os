# Close-out Y6 rendering and media, with approved packages (Claude, 29 Nov 2026)

Codex's Y6 commit delivered media proposal eligibility and audited cancellation. This tranche adds real outputs, now that the product owner approved the dependencies.

## Packages
| Package | Version | Licence |
|---|---|---|
| `pdf-lib` | 1.17.1 | MIT |
| `@pdf-lib/fontkit` | 1.1.1 | MIT |
| `pptxgenjs` | 4.0.1 | MIT |
| `sharp` | 0.35.5 | Apache-2.0 |
| `pdfjs-dist` | 4.10.38 | Apache-2.0 |
| `mammoth` | 1.13.0 | BSD-2 |
| system `ffmpeg` | 6.1 in this image | LGPL; production must install it |
| Noto Sans and Noto Sans Arabic, regular and bold | vendored with `OFL.txt` | OFL |

`@pdf-lib/fontkit` is the companion pdf-lib needs to embed fonts. All versions are pinned exactly and are at least two weeks old.

## Delivered
- **Collateral export (E41, WF46):** `POST /marketing/collateral/:id/render` produces a PDF or PPTX.
  - Drafts can only export as **proofs**: a watermark plus trim, bleed and safe-area marks.
  - Only approved collateral exports clean.
  - In regulated tenants, the E40 rulebook is **re-checked at export**.
  - Files are stored **encrypted**, using the Y2 storage key in a separate `rendered/` folder, with digest, source digest and version lineage.
  - Downloads are audited: `GET /marketing/renders`, `GET /marketing/renders/:id`.
- **Media rendering (E42):** `POST /marketing/media/edit-proposals/:id/render`.
  - Applies the X3 recipe (rotate, crop, preset size, caption) with `sharp` and runs post-render QA on dimensions, format, size and digest.
  - Saves the result as a **new DAM revision with no approval**, so it needs its own review.
  - The asset version and proposal status are fenced.
  - Lineage (proposal → source revision → output) is kept in the render record, because the database reserves the rendition-parent columns for layered sources.
  - A raster cap matches the database's 1 MB limit, with palette fallback.
  - The ffmpeg **trim engine** is built and tested, but video proposals are refused because the DAM stores no video sources yet.
- **Rights enforcement (E43, WF48, WF81):**
  - `POST /marketing/ugc/:id/attach` allows a use only inside the grant's status, expiry, channels and territories, and checks that the target exists in the tenant.
  - `GET /marketing/ugc/:id/where-used` lists where a grant is used.
  - `POST /marketing/ugc/expiry-sweep` expires grants and flags their uses `REVIEW_REQUIRED`.
- **Document extraction (WF71):** Y2's vault ingest now extracts PDF (up to 200 pages) and DOCX text. Scanned PDFs are refused, because OCR is not enabled.
- **Tables:** `RenderedArtifact` (immutable: read and insert only) and `RightsAttachment`, both FORCE RLS, in migration `20261130160000_y6_rendering_media`.
- **Routes:** 7 new, now **518 API / 514 BFF**.
- **Screens:** *Exports* on the Collateral tab, *Render edits* on the Media tab, *Where rights are used* on the UGC tab.

## Tests
- **`media-render.test.ts` (8 tests):** the PDF text reads back, and the proof watermark appears only on proofs; Arabic glyphs; pagination; the PPTX has one slide per group; the photo matches its preset and refuses background removal; the ffmpeg trim duration passes QA; DOCX extraction works.
- **`postgres-co-y6-render.integration.test.ts` (4 cases):** proof-only drafts; final export of approved collateral; encrypted round-trip by digest; permission (403), cross-tenant and stale-version refusals; regulated export blocked without a rulebook; photo render to a new unapproved revision; video refused; re-render refused; rights scope, expiry and duplicate checks; where-used; expiry sweep flags uses; audit rows.
- **`apps/web/src/lib/y6-rendering.test.ts`.**

## Limitations
- Arabic text is shaped through fontkit and right-aligned, but complex bidi layout still needs visual proof review.
- "Print proof" is not a vendor proof.
- There is no video upload in the DAM yet, no background removal, and no OCR.
