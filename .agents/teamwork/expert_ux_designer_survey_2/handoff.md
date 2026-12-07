# UX Designer Handoff — Sanctuary 52-Tab Redesign (`ux_designer_survey_2`)

## Deliverables
- **Authoritative UX & Design System Blueprint:** `/home/antigravity/Ashour158/medsol-ai-marketing-os/.agents/teamwork/expert_ux_designer_survey_2/ux_architecture_blueprint.md`
- **This Executive Handoff:** `/home/antigravity/Ashour158/medsol-ai-marketing-os/.agents/teamwork/expert_ux_designer_survey_2/handoff.md`

*(Zero repository source, CSS, config, or test files were modified.)*

---

## Key Architectural & UX Decisions

1. **Balanced 6-Journey Information Architecture with Sub-Stages (All 52 Canonical Tabs Preserved):**
   - Kept the 6 canonical journey IDs (`today`, `plan`, `create`, `ship`, `measure`, `govern`) and 6 matching botanical tones (`emerald`, `ochre`, `teal`, `coral`, `slate`, `plum`) for full compatibility with existing contracts and tests.
   - **4 surgical mental-model moves:**
     - `journey` → `02 Strategy & Plan` (right beside `campaigns` & `strategy`)
     - `readiness` → `04 Approve & Publish` (pre-launch gate check right beside `approvals`)
     - `trends` → `05 Measure & Insights` (right beside `market-intelligence`)
     - `knowledge` → `05 Measure & Insights` (curated evidence & memory hub right after `market-intelligence`)
   - **Sub-Groups inside large journeys** eliminate flat 12–15 link walls (`Plan`: Foundations / Campaigns / Live & Field; `Create`: Brand & Copy / Visual & Motion / Rights & Compliance; `Publish`: Sign-off & Readiness / Channels & Demand; `Measure`: Performance / Intelligence & Knowledge; `Govern`: AI Studio / Access & Workspace / Safety & Ops).
   - **Per-Tab Contextual Handoff Graph (`TAB_HANDOFFS` + `nextContextualStep`)** replaces the generic 6-step fallback in the top Journey Ribbon while remaining strictly permission-aware.

2. **Calm, Slightly Colorful Shell & Dark-Mode Parity:**
   - **Smart Auto-Collapse Sidebar:** Opens only `Pinned`, `01 Today`, and the active journey (or all matching journeys during search), cutting sidebar clutter by ~70%.
   - **Journey-Tinted Active Sidebar Pill:** Each journey's active link uses its own harmonized botanical soft tint + 3px inset-inline-start accent bar.
   - **Dark-Mode CSS Fixes:** Fixes legacy `.ui-column`, `.ui-badge`, `.ui-count`, `.ui-tag`, `.ui-fieldset`, `.ui-skeleton-*`, `.ws-form` inputs, and strips inline `#124d83` / `#f8fafc` styles across legacy `apps/web/src/app/*-studio.tsx` & `*-console.tsx` screens.
   - **Dead Code Cleanup Noted:** Removes unreachable `case "calendar"` in `apps/web/src/app/app/tab-content.tsx` (already intercepted by `FEATURE_TABS.calendar`).

3. **Shared Sanctuary UI Primitives (`apps/web/src/components/sanctuary/`):**
   - Zero-dependency, `exactOptionalPropertyTypes`-safe, RTL-logical component kit: `PageHero`, `MetricStrip`, `SanctuaryCard` / `SectionGrid` / `SplitPane`, `SubTabPills`, `FilterBar`, `DataTable` / `EntityList` / `StatusPill` / `HonestStatusBadge`, `EmptyState` / `LoadingState` / `ErrorBanner` / `InlineNotice`, and `ActionDrawer` / `CompactForm` / `ConfirmBar`.
   - **De-stacking Composite Form Walls:** Every multi-module tab (`budget`, `tasks`, `events`, `field`, `knowledge`, `email`, `integrations`, `configuration`, `users`, `settings`, `agents`, `workforce`, `creative`, `collateral`, `social`, `performance`, `ugc`, `compliance`, `inbox`, `support`, `company`, `goals`, `brand`, `media`, `motion`, `approvals`, `reports`, `trends`, `market-intelligence`, `blueprints`, `quality`, `operations`, `calendar`) uses `SubTabPills` + collapsible `ActionDrawer` forms so users see **1 calm view at a time**.

4. **Radical Copy Reduction + Honest Status Integrity:**
   - Enforces an **8-word subtitle ceiling**, deletes 25–55 word instructional disclaimers, strips internal tranche codes (`R3-H`, `R3-I`, `R2`), and standardizes honest-status disclosures (`externalEffectsAuthorized:false`, simulation/internal/review-required flags) into compact `<HonestStatusBadge />` pills with hover tooltips and EN/AR parity.

---

## Recommended Engineering Rollout
1. **Wave 1 (Foundation):** Land `design-system.css` additions, `apps/web/src/components/sanctuary/*`, updated `workspace-journey.ts` (+ unit tests), and `workspace-shell.tsx` / `home-tab.tsx` / `tab-content.tsx`.
2. **Wave 2 (Parallel Redesign Across 4 Tracks):**
   - Track A: Journeys `01 Today` + `02 Plan` (15 tabs)
   - Track B: Journey `03 Create` (10 tabs)
   - Track C: Journeys `04 Publish` + `05 Measure` (13 tabs)
   - Track D: Journey `06 Govern` (14 tabs)
3. **Wave 3 (Verification):** `pnpm -r typecheck`, `pnpm -r test`, `pnpm --filter @medsol/web build`, and Playwright Light / Dark / Arabic RTL visual & interactive checks.
