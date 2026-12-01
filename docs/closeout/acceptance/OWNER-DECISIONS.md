# Owner decisions needed

> **Status, 30 Nov 2026:** the owner has **deferred every decision below for the pilot**. Every feature they unlock stays simulated and labelled (`externalEffectsAuthorized:false`) until the owner reopens a decision. Machine-readable record: `EXTERNAL_DECISION_STATES` and `LAUNCH_DECISIONS` in `packages/contracts/src/acceptance-records.ts`.

The code cannot make these decisions. Each one unlocks the items listed in `SUMMARY.md`. Until a decision is made, its features stay simulated and labelled as such (`externalEffectsAuthorized:false`).

| # | Decision | What we need from you | Unlocks |
|---|---|---|---|
| 1 | AI provider | A provider and model family, a key (added through the environment's secret store, never the repo), a monthly budget and the data-processing terms | Real drafting, agent replies, natural-language workflow drafting, AI-assisted features |
| 2 | First live channels | Which channels go live first (for example email ESP, LinkedIn, Meta, Google Ads, WhatsApp), the accounts, and who approves the first live send | Real publishing, email and ads; receipts and analytics from providers |
| 3 | Sources of record | Which CRM, analytics and finance systems hold the truth, and read access to them | Lead handoff, revenue attribution, reconciliation |
| 4 | Licensed data | Listening, competitor, trend and web-acquisition sources you hold licences for | Automatic market intelligence |
| 5 | Consent model and contacts | The legal basis per purpose and market, and an initial contact import approved by legal | Real audiences, email and messaging |
| 6 | New engines | Approval for: a TTS engine (voice-over), a segmentation model (background removal), OCR, an XLSX parser, and parsers for professional source formats (PSD/AI/INDD) | Those specific media and document features |
| 7 | Remote tools | Whether MCP/A2A tools and external editors may be called, and which ones | Remote tool steps in workflows, editor hand-off |
| 8 | Payments, inventory, accounting | The systems and the access to them | Settlements, invoices, purchase orders, physical stock sync |
| 9 | Professional sign-off | Named regulatory, legal, crisis and PR professionals for the market rulebooks | Formal MLR, crisis and earned-media sign-off |
| 10 | Commercial billing | Plans, entitlements and the billing provider | Customer onboarding, subscriptions, offboarding billing |
| 11 | Fonts and print | Licensed brand fonts and a print vendor for proofs | On-brand typography and print release |
| 12 | Chromium in the server image | See below | Motion Studio rendering in staging and production |

## Decision 12: Chromium for Motion Studio rendering

**Situation:**
- The Motion Studio renders videos by driving a headless Chromium through our own DevTools client; no browser-driver package is used.
- CI and development machines already have Chrome or Chromium.
- The staging image (`infra/staging/Dockerfile`, Ubuntu Noble) has none. Ubuntu's `chromium` apt package is only a stub that installs a snap, and snaps don't run in containers.
- Without Chromium, motion renders fail with a clear message, and everything else works.

**Options:**
1. **Pinned Chrome for Testing build (recommended).**
   - Download one exact version, for example `chrome-headless-shell-linux64` from Google's Chrome for Testing channel.
   - Verify its SHA-256 against a value we record in the Dockerfile.
   - Unpack it into the image and set `MARKETING_CHROMIUM_PATH`.
   - Pros: reproducible and small (~100 MB); we choose when to upgrade.
   - Cons: the image build downloads from Google's storage host, which the build network must allow; we take on security updates on our own schedule.
2. **Debian-based runtime image with Debian's `chromium` package.**
   - Pros: updates come through apt.
   - Cons: changes the base image away from Ubuntu Noble, which needs a security re-review of the image, and pulls in a larger dependency tree.
3. **Separate render service image.**
   - Run motion rendering as its own container, using the option-1 or option-2 base, with `MARKETING_MOTION_WORKER_ENABLED=true`. API containers set `MARKETING_MOTION_INLINE_RENDER=false`.
   - Pros: keeps the API image unchanged and isolates the browser.
   - Cons: one more service to run.

**Recommendation:** option 1, inside option 3. A dedicated render worker image with a pinned, checksum-verified Chrome for Testing build keeps the API image unchanged and isolates the browser.

**To proceed, we need:**
- your approval of the option;
- permission for the image build to download from `storage.googleapis.com` (Chrome for Testing);
- who owns monthly browser updates.

Nothing is downloaded until you approve.
