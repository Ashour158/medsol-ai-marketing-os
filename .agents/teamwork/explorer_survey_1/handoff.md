# Step 0 Survey Handoff — Frontend 52-Tab Inventory & Sanctuary Foundation Audit

> **Core Finding:** All **52 / 52** governed workspace tabs in `WORKSPACE_TABS` are accounted for (**41** in `feature-tabs.tsx`, **11** in `tab-content.tsx`, plus **1 dead shadowed switch case**). Only **3 tabs** (`home`, `dashboards`, `acceptance`) currently use the Sanctuary design system; **49 tabs** remain on legacy layers, including **10 tabs** backed by hardcoded light-only inline-styled `app/*-studio.tsx` files (breaking dark mode & RTL), **5 tabs** using an undefined `.ws-panel` class, and **5 active cross-tab component duplications**. Critically, an uncommitted edit in `workspace-shell.tsx:233-234` broke the **K5-3 Playwright assertion** (`"You don't have access"`) and must be fixed immediately.

Full tab-by-tab inventory: `/home/antigravity/Ashour158/medsol-ai-marketing-os/.agents/teamwork/explorer_survey_1/tab_inventory.md`

---

## 1. Observation

### 1.1 Exact Count Verification (52 / 52 Tabs Accounted For)
- `packages/contracts/src/workspace-tabs.ts:25-78` defines **`WORKSPACE_TABS` with 52 entries** across 8 legacy contract groups (`Home`: 5, `Plan`: 9, `Create`: 12, `Publish`: 6, `Measure`: 3, `Intelligence`: 7, `Admin`: 7, `Operate`: 3).
- `apps/web/src/lib/workspace-journey.ts:19-44` maps **all 52 tabs** into **6 Sanctuary journeys** (verified by `workspace-journey.test.ts:9-14`):
  - `01 today` (emerald): **5** (`home`, `dashboards`, `inbox`, `tasks`, `support`)
  - `02 plan` (ochre): **9** (`company`, `campaigns`, `strategy`, `budget`, `goals`, `calendar`, `events`, `field`, `engagements`)
  - `03 create` (teal): **12** (`brand`, `content`, `creative`, `collateral`, `media`, `motion`, `templates`, `localization`, `ugc`, `compliance`, `journey`, `trends`)
  - `04 ship` (coral): **7** (`approvals`, `social`, `community`, `email`, `ads`, `web`, `leads`)
  - `05 measure` (slate): **4** (`performance`, `reports`, `readiness`, `market-intelligence`)
  - `06 govern` (plum): **15** (`agents`, `workforce`, `knowledge`, `workflows`, `blueprints`, `users`, `rules`, `settings`, `integrations`, `tab-management`, `configuration`, `audit`, `operations`, `quality`, `acceptance`)
  - Sum: `5 + 9 + 12 + 7 + 4 + 15 = 52`.
- **Mounting split:**
  - `apps/web/src/app/app/feature-tabs.tsx:121-174` mounts **41** tabs via `FEATURE_TABS` (every component receives `{session: WorkspaceSession}`).
  - `apps/web/src/app/app/tab-content.tsx:70-83` mounts **11** tabs via `switch (tab.id)`: `home`, `tab-management`, `creative`, `email`, `integrations`, `readiness`, `operations`, `market-intelligence`, `knowledge`, `performance`, `acceptance`.
  - **Dead code observed:** `tab-content.tsx:73` (`case "calendar": return <ObservanceCalendarStudio identity={identity}/>;`) is unreachable because `FEATURE_TABS["calendar"]` (`CalendarWorkspace`) returns first at line 68–69.
  - **Special tab:** `acceptance` (`workspace-tabs.ts:77`) has `defaultEnabled: false` and renders `ReleaseAcceptanceView` inline in `tab-content.tsx:34-64`.
  - **Unmounted legacy studios:** 14 `apps/web/src/app/*.tsx` files are imported **only** by `apps/web/src/app/page.tsx` (classic Command Center `/`) and never mounted in `/app/[tab]`.

### 1.2 Existing Sanctuary CSS Tokens & Classes Inventory
Loaded in `apps/web/src/app/layout.tsx:3-4` (`globals.css` then `design-system.css`). No `apps/web/src/components/` directory exists; shared React primitives live in `apps/web/src/features/shared/` (`ConfirmDialog.tsx`, `WorkspaceFields.tsx`, `StructuredJson.tsx`, `MoneyInput.tsx`, `RecordSummary.tsx`).

**Sanctuary Tokens (`design-system.css:378-465`, Light `:root` / `html[data-theme="light"]` & Dark `html[data-theme="dark"]` / `prefers-color-scheme:dark`):**
- **Neutrals & surfaces:** `--ink`, `--ink-2`, `--muted`, `--faint`, `--canvas` (`#FAF7F1` / `#131816`), `--surface` (`#FFFFFF` / `#1B221F`), `--surface-2` (`#F3EFE7` / `#232C28`), `--hover`, `--line`, `--line-2`, `--border`, `--text`, `--header-bg`, `--sidebar-bg`
- **Primary & 6 harmonized botanical tones (+ `-50` / `-ink` / `-soft` variants):**
  - Emerald (`--brand`, `--brand-600`, `--brand-50`, `--brand-100`, `--tone-emerald`, `--tone-emerald-soft`)
  - Sage Teal (`--accent`, `--accent-50`, `--accent-ink`, `--tone-teal`, `--tone-teal-soft`)
  - Terracotta Coral (`--coral`, `--coral-50`, `--coral-ink`, `--tone-coral`, `--tone-coral-soft`)
  - Warm Ochre (`--ochre`, `--ochre-50`, `--ochre-ink`, `--tone-ochre`, `--tone-ochre-soft`)
  - Dusty Slate (`--slate`, `--slate-50`, `--slate-ink`, `--tone-slate`, `--tone-slate-soft`)
  - Botanical Plum (`--plum`, `--plum-50`, `--plum-ink`, `--tone-plum`, `--tone-plum-soft`)
- **Semantic status:** `--ok`/`--ok-50`/`--ok-ink`, `--warn`/`--warn-50`/`--warn-ink`, `--danger`/`--danger-50`/`--danger-ink`, `--sim`/`--sim-50`/`--sim-ink`
- **Geometry, spacing, type & focus:** `--radius` (18px), `--radius-sm` (12px), `--radius-xs` (9px), `--space-1..8` (4px scale), `--text-xs..2xl`, `--leading` (1.55), `--measure` (72ch), `--shadow`, `--shadow-lg`, `--focus`, `--ring`, `--focus-ring`, `--font`, `--font-display` (serif editorial)

**Sanctuary Classes (`design-system.css:528-719`):**
- **Navigation & shell:** `.sanc-journey`, `.sanc-journey-dot`, `.sanc-tone-{emerald|ochre|teal|coral|slate|plum}`, `.sanc-journey-count`, `.sanc-journey-list`, `.sanc-cmd-trigger`, `.sanc-kbd`, `.sanc-icon-btn`, `.sanc-cmd-backdrop`, `.sanc-cmd-dialog`, `.sanc-cmd-head`, `.sanc-cmd-list`, `.sanc-cmd-item`
- **Journey ribbon & pills:** `.sanc-journey-bar`, `.sanc-crumb`, `.sanc-step-tag`, `.sanc-next-link`, `.sanc-pill-{emerald|ochre|teal|coral|slate|plum}`
- **Editorial & KPIs:** `.sanc-hero`, `.sanc-display`, `.sanc-kpi-grid`, `.sanc-kpi` (uses `--kpi-accent`), `.sanc-kpi-top`, `.sanc-kpi-label`, `.sanc-kpi-value`, `.sanc-kpi-foot`, `.sanc-kpi-sub`
- **Lifecycle & layout:** `.sanc-stepper`, `.sanc-step-card`, `.sanc-step-num`, `.sanc-step-title`, `.sanc-split` (1.45fr / 1fr), `.sanc-split-equal`
- **Sub-tabs & filters:** `.sanc-dash-nav`, `.sanc-dash-tab` (`[aria-pressed=true]`), `.sanc-filter-bar`, `.sanc-filter-fields`
- **Data visuals & cards:** `.sanc-bars`, `.sanc-bar-head`, `.sanc-bar-label`, `.sanc-bar-val`, `.sanc-bar-track`, `.sanc-bar-fill`, `.sanc-ring-wrap`, `.sanc-ring-meta`, `.sanc-connector-grid`, `.sanc-connector-card`

**Reusable Legacy `ui-*` Classes (`design-system.css:70-371`):**
- `.ui-page`, `.ui-page-head`, `.ui-lead`, `.ui-actions`, `.ui-card`, `.ui-search`, `.ui-btn`, `.ui-btn-primary`, `.ui-btn-danger`, `.ui-btn-ghost`, `.ui-badge` (+ `-sim`, `-live`, `-review`, `-risk-r3/r4`), `.ui-count`, `.ui-chips`, `.ui-chip`, `.ui-chip-on`, `.ui-muted`, `.ui-hint`, `.ui-toast`, `.ui-toast-ok`, `.ui-toast-error`, `.ui-feedback`, `.ui-feedback-error`, `.ui-empty`, `.ui-skeleton-grid`, `.ui-skeleton-list`, `.ui-board`, `.ui-column`, `.ui-tile`, `.ui-list`, `.ui-list-item`, `.ui-form-grid`, `.ui-form-stack`, `.ui-form-end`, `.ui-fieldset`, `.ui-row`, `.ui-subgrid`, `.ui-select`, `.ui-table-wrap`, `.ui-confirm-dialog`.
- **Missing/broken CSS rules observed:**
  1. `.ws-panel` — used by 6 components (`AdvertisingMonitor`, `WebsiteMaintenance`, `LeadsPipeline`, `EducationJourneys`, `AiWorkforce`, `KnowledgeDocuments`) — **0 CSS rules defined**.
  2. `.ws-content-grid` — used by `ContentStudio.tsx:113` — only has a `@media(max-width:720px)` rule (`globals.css:14`), **0 desktop grid rule**.
  3. `.sr-only` — used by `RegulatedReview.tsx:97` — **0 CSS rules defined**.
  4. `.ui-column` (`design-system.css:116`) hardcodes `#eef2f8` (cool slate blue) instead of `var(--surface-2)`; `.ui-badge` & `.ui-count` (`:89,:94`) hardcode `#eef2f7`; `tbody tr:hover td` (`:34`) hardcodes `#fafcff`; `.alpha-notice` (`:61`) has old light teal overrides superseded only partially at `:293`.

### 1.3 Critical Playwright E2E Regression & Selector Observations
1. **ACTIVE BUG in working tree (`workspace-shell.tsx:233-234` vs `k5-launch-acceptance.pw.ts:133`):**
   - `k5-launch-acceptance.pw.ts:133`: `await expect(page.locator('section[role=alert]')).toContainText("You don't have access");`
   - Current `workspace-shell.tsx:233-234`: `<section className="alpha-card" role="alert"><h2>{access.label}</h2><p className="alpha-subtle">Requires <code>{access.permission}</code>.</p></section>`
   - **Will FAIL K5-3** until `"You don't have access"` is restored in that alert copy!
2. **Exact K5-1..K5-6 heading & nav assertions (`apps/web/e2e/k5-launch-acceptance.pw.ts`):**
   - Nav landmark: `getByRole('navigation', {name: 'Workspaces'})` with links starting with `Dashboards`, `Settings`, `Audit trail`, `Users & roles`, `Approval rules`, `Integrations`.
   - Required visible headings: `home` (`/Home/`), `dashboards` (`/^Dashboards$/`), `settings` (`/Settings center/`), `audit` (`/Audit activity/`), `users` (`/Users|users/`), `integrations` (`/Integrations|integration/i`), `calendar` (`/Marketing moments|Calendar|calendar/i`), `content` (`/Content/`), `inbox` (`/Inbox|Notifications/`), `reports` (`/Reports/`), `company` (`/Company setup/`), `brand` (`/Brand & voice/`), `compliance` (`/Regulated review/`), `trends` (`/Trends & competitors/`), `quality` (`/Quality & safety/`), `agents` (`/AI agents and brains/`).
   - **K5-6:** Every tab link in `nav` must render `.alpha-content` and a visible `.alpha-content :is(h2,h3)` within 8s, with zero 5xx responses and zero `pageerror`s.
3. **Exact K5-pilot assertions (`apps/web/e2e/k5-pilot-onboarding.pw.ts:46-66`):**
   - On `/app/company`: `heading[level=2]` exact `"Company setup"`, labels exact `"Company name"` and `"What you do"`, buttons exact `"Save draft"`, `"Submit for approval"`, `/^Approve version \d+$/`, status alerts `"Draft saved."`, `"Sent for approval."`, `"Approved. Agents now use this version."`.
4. **Exact `marketing-journey.pw.ts` assertions on `offline-campaign-journey-studio.tsx` (via `/`):**
   - Preserving exact button/heading/textbox accessible names in `offline-campaign-journey-studio.tsx` (e.g., `"Create objective"`, `"Load durable cross-engine timeline"`, `"Generate and verify internal flattened raster draft"`, `"Campaign brief (reviewed as unverified instructions)"`) is mandatory if that file is restyled.

---

## 2. Logic Chain

1. **Why 49 tabs look inconsistent despite Sanctuary CSS being loaded:**
   - Observation 1.2 shows Sanctuary tokens only style `sanc-*`, `alpha-*`, and `ui-*` generically.
   - Meanwhile, 11 mounted legacy studios in `apps/web/src/app/*-studio.tsx` hardcode inline light-mode hex values (`#fff`, `#f8fafc`, `#124d83`, `#cbd5e1` — up to 36 hex literals per file in `operations-console.tsx`), completely bypassing `:root` and `html[data-theme="dark"]` tokens.
   - Five newer feature screens use `.ws-panel` (0 CSS rules), and `feature-tabs.tsx` wraps `UsersAndRoles` and `ApprovalRules` in legacy `.ws-form` which overrides `ui-form-grid` and `ui-fieldset`.
   - Many multi-capability tabs (`budget` with 8 modules, `knowledge` with 6 modules, `configuration` with 5 modules, `tasks`, `events`, `field`, `quality`, `social`, `workforce`) stack every form and table linearly on one mega-scroll instead of using Sanctuary's calm sub-tab bar (`.sanc-dash-nav` / `.sanc-dash-tab`) and collapsible creation panels.
   - Five components are mounted redundantly across two tabs (`LiveConnectorsCard` twice on `integrations`, `CampaignStrategy` on `budget`, `EditorialCalendarStudio` & `SocialDiscussionTriageLab` on `social`, `PerformanceConsole` on `operations`), compounding cognitive load and pulling legacy inline styles into cleaner tabs.
2. **Why a Foundation-first → Disjoint Parallel Workers milestone plan is required:**
   - Shared files (`design-system.css`, `workspace-shell.tsx`, `tab-content.tsx`, `feature-tabs.tsx`, `workspace-journey.ts`, `features/shared/*`) are touched by multiple tabs; editing them concurrently across workers would cause merge conflicts and inconsistent component APIs.
   - Once **Milestone 1 (Foundation & Shared Primitives)** lands reusable Sanctuary components (e.g. `WorkspaceHeader`, `SubTabBar`, `StatusPill`, `KpiStrip`, `CollapsibleActionCard`) + CSS fixes (`.ws-panel`, `.sr-only`, `.ws-content-grid`, dark-mode token cleanup) + the K5-3 fix + `feature-tabs.tsx`/`tab-content.tsx` cleanup, all remaining 49 tabs partition cleanly into **strictly disjoint directory/file ownership groups** that parallel Workers can execute concurrently with zero file overlap!

---

## 3. Caveats

- **Read-only survey:** No tests (`pnpm -r test`, `pnpm -r typecheck`, Playwright) were executed during this step; git status metrics rely on `ORIGINAL_REQUEST.md` + direct source inspection.
- **Classic Command Center (`apps/web/src/app/page.tsx`):** The 14 legacy studio files imported exclusively by `/` (`app/page.tsx`) were identified via import-graph scan and marked out-of-scope for `/app/[tab]` redesign, except for the 11 legacy studios actively mounted in `/app/[tab]` (some of which, like `offline-campaign-journey-studio.tsx`, are shared with `/` and require keeping `marketing-journey.pw.ts` accessible names intact).
- **Arabic translation dictionary (`packages/contracts/src/pilot-messages.ts`):** We verified which TSX files import `usePilotMessages` (20/52 tabs), not whether every individual English string has a matching Arabic key in `pilot-messages.ts`. Workers adding `usePilotMessages` or changing strings should check/extend `packages/contracts/src/pilot-messages.ts` in a dedicated contracts coordination step (or keep dictionary ownership serialized to avoid conflicts).
- **Sub-studios inside `performance` and `journey`:** `offline-revenue-scenario-studio.tsx`, `synthetic-conversion-lab.tsx`, `synthetic-experiment-studio.tsx`, `synthetic-pricing-studio.tsx`, `persistent-layered-design-studio.tsx`, and `synthetic-channel-plan-studio.tsx` were audited via static scan (hex/inline-style/RTL counts) rather than line-by-line prose review; their exact line counts and hex counts are recorded in `tab_inventory.md`.

---

## 4. Conclusion

### 4.1 Immediate Must-Fix Pre-Flight Items (Milestone 1 — Foundation)
1. **Fix K5-3 regression in `apps/web/src/app/app/workspace-shell.tsx:233-234`:** Restore `"You don't have access"` text in the `access.state === "FORBIDDEN"` alert so `k5-launch-acceptance.pw.ts:133` passes.
2. **Clean CSS gaps in `apps/web/src/app/design-system.css`:**
   - Replace residual light-only hex in `.ui-column` (`#eef2f8` → `var(--surface-2)`), `.ui-badge` / `.ui-count` (`#eef2f7` → `var(--surface-2)`), `tbody tr:hover td` (`#fafcff` → `var(--hover)`).
   - Add `.sr-only` utility, desktop `.ws-content-grid` (`display:grid; grid-template-columns:minmax(260px,0.9fr) minmax(0,1.4fr); gap:16px`), and alias `.ws-panel` to `.ui-page` as a safety net.
   - Add Sanctuary sub-tab bar (`.sanc-tabs` / `.sanc-tab` or generalize `.sanc-dash-nav` / `.sanc-dash-tab`), `.sanc-section-head`, `.sanc-toolbar`, `.sanc-card-header`, and RTL-safe directional icon utilities.
   - Replace hardcoded hex in `apps/web/src/lib/k6.ts` (`OUTCOME_STYLE`) with semantic CSS classes (`sanc-pill-emerald`, `sanc-pill-coral`, `sanc-pill-ochre`).
3. **Create reusable Sanctuary UI primitives in `apps/web/src/features/shared/`:**
   - `SanctuaryPage.tsx` (or `WorkspacePrimitives.tsx`): `PageHeader` (concise title + single-line lead + optional Simulation/Internal badge + action slot), `SubTabs` (accessible `tablist` styled with Sanctuary pills, optional URL hash sync so `#quarterly-objectives` works!), `KpiStrip`, `EmptyState`, `DisclosureCard` (collapsible creation/advanced forms so tabs open calm and scannable).
4. **Fix shell & routing defects:**
   - Remove dead `case "calendar"` in `tab-content.tsx:73`.
   - Remove outer `<div className="ws-form">` wrappers in `feature-tabs.tsx:64,113` (`UsersAndRoles`, `ApprovalRules`).
   - Fix `home-tab.tsx:118-119` Arabic label lookup (`ar ? t.labelAr : t.label`) and RTL directional arrows (`→`).
   - Fix `SupportDepth.tsx:15` so non-managers do not see a red `role="alert"`.
   - Coordinate UX Designer review on `workspace-journey.ts` (optional journey refinement) and `tab-management.tsx` (group by 6 Sanctuary journeys + fix RTL).

### 4.2 Recommended Disjoint Milestone Grouping (Parallel Worker Tracks)
After Milestone 1 (Shared Foundation) completes, **6 parallel Frontend Workers** can redesign all remaining 49 tabs with **100% disjoint file ownership** (no two workers touch the same file!):

| Worker Track | Tabs Covered (Count) | Strictly Owned Directories / Files | Key UX Priorities |
|---|---|---|---|
| **Track A — Today & Core Ops** | `inbox`, `tasks`, `support` (3 tabs + polish `home`/`dashboards` RTL arrows) | `features/notifications/**`, `features/work/**`, `features/support/**`, `features/organization/MySessions.tsx` | Sub-tab `tasks` (4 sub-tabs), card `MySessions`, silence `SupportDepth` alert for viewers, clean `BriefIntake` hex/RTL |
| **Track B — Strategy, Campaigns & Planning** | `company`, `campaigns`, `strategy`, `budget`, `goals`, `calendar` (6 tabs) | `features/company/**`, `features/campaigns/{CampaignsBoard,CampaignPhase,StrategyWorkspace,CalendarWorkspace}.tsx`, `features/planning/**`, `features/configuration-k10/CustomKpis.tsx`, `features/organization/AgencyClients.tsx`, `app/editorial-calendar-studio.tsx`, `app/observance-calendar-studio.tsx` | Sub-tab `budget` (5 sub-tabs) & remove duplicate `CampaignStrategy`; sub-tab `goals` (preserve `#quarterly-objectives`); strip all 23 hex colors from Calendar studios; **preserve K5-pilot exact labels in `CompanySetup`** |
| **Track C — Events, Field & Brand/Compliance** | `events`, `field`, `engagements`, `brand`, `compliance`, `trends` (6 tabs) | `features/events/**`, `features/field/**`, `features/engagements/**`, `features/brand/**`, `features/compliance/**`, `features/trends/**` | Sub-tab `events`, `field`, `brand`; fix `compliance` dark-mode check pills & RTL margins; collapsible creation drawers |
| **Track D — Content, Creative & Media Studios** | `content`, `creative`, `collateral`, `media`, `motion`, `templates`, `localization`, `ugc`, `journey` (9 tabs) | `features/content/**`, `features/repurposing/**`, `features/collateral/**`, `features/media/**`, `features/motion/**`, `features/templates/**`, `features/localization/**`, `features/ugc/**`, `features/rendering/**`, `features/campaigns/JourneyWorkspace.tsx`, `app/creative-governance-studio.tsx`, `app/offline-campaign-journey-studio.tsx`, `app/persistent-layered-design-studio.tsx`, `app/synthetic-channel-plan-studio.tsx` | Uncollapse & restyle `CreativeGovernanceStudio` (strip 18 hex); split-pane `ContentStudio`; sub-tab `collateral` & `ugc`; restyle `offline-campaign-journey-studio` (**preserving `marketing-journey.pw.ts` accessible labels!**) |
| **Track E — Approve, Publish & Measure** | `approvals`, `social`, `community`, `email`, `ads`, `web`, `leads`, `performance`, `reports`, `readiness`, `market-intelligence` (11 tabs) | `features/approvals/**`, `features/organization/ApprovalCover.tsx`, `features/social/**`, `features/campaigns/CommunityWorkspace.tsx`, `features/education/**`, `features/loyalty/**`, `features/ads/**`, `features/web/**`, `features/leads/**`, `features/reports/**`, `app/social-discussion-triage-lab.tsx`, `app/synthetic-email-studio.tsx`, `app/performance-console.tsx`, `app/offline-revenue-scenario-studio.tsx`, `app/synthetic-{conversion-lab,experiment-studio,pricing-studio}.tsx`, `app/campaign-readiness-board.tsx`, `app/market-intelligence-studio.tsx` | Remove duplicate Calendar & Community from `SocialPublishing`; uncollapse `SyntheticEmailStudio`; replace unstyled `.ws-panel` on `ads`/`web`/`leads`/`EducationJourneys`; strip 113+ hex colors from `community`, `performance` (+4 labs), `readiness`, `market-intelligence`; auto-load `performance`/`readiness`/`market-intelligence` |
| **Track F — AI, Admin & Governance** | `agents`, `workforce`, `knowledge`, `workflows`, `blueprints`, `users`, `rules`, `settings`, `integrations`, `tab-management`, `configuration`, `audit`, `operations`, `quality` (14 tabs) | `features/wiring/**`, `features/workforce/**`, `features/studio/**`, `features/knowledge/**`, `features/knowledge-docs/**`, `features/admin-access/**`, `features/organization/{OrgStructure,AgentSla}.tsx`, `features/settings/**`, `features/integrations/**`, `features/configuration/**`, `features/configuration-k10/{ConfigReleaseControls,CustomFieldValues,OwnerRecordFields}.tsx`, `features/quality/**`, `app/knowledge-fabric-studio.tsx`, `app/memory-graph-studio.tsx`, `app/integration-governance-studio.tsx`, `app/operations-console.tsx`, `app/app/tab-management.tsx` | Deduplicate `LiveConnectorsCard` on `integrations`; remove duplicate `PerformanceConsole` from `operations`; sub-tab `agents`, `workforce`, `knowledge`, `users`, `settings`, `configuration`, `quality`; Sanctuary-theme `WorkflowCanvas` SVG; redesign bare `AuditViewer`; strip 100+ hex & RTL bugs from `knowledge-fabric`, `memory-graph`, `integration-governance`, `operations-console`; **preserve K5-1 & K5-5 exact headings** |

*Note on shared cross-cutting files:* Only **one** owner should modify `apps/web/src/app/design-system.css`, `apps/web/src/app/app/feature-tabs.tsx`, `apps/web/src/app/app/tab-content.tsx`, `apps/web/src/lib/k6.ts`, and `packages/contracts/src/pilot-messages.ts` (Milestone 1 Foundation + Final Integration/Polish pass). Note also `features/events/HandoffPanel.tsx` and `X2Fields.tsx` are imported across tracks — Track C owns `features/events/**`, so Tracks A/D/E/F should NOT edit `X2Fields.tsx` or `HandoffPanel.tsx` (any shared `WorkspaceFields.tsx` styling improvements go in Milestone 1!).

### 4.3 Technical Constraints & Gotchas Checklist for Every Worker
- **TypeScript strictness (`tsconfig.base.json`):** `strict: true`, `noUncheckedIndexedAccess: true`, `exactOptionalPropertyTypes: true`. Never pass `prop={maybeUndefined}` to an optional prop `prop?: string`; conditionally spread `{...(val !== undefined ? {prop: val} : {})}` or type `prop?: string | undefined`.
- **Vitest cannot parse JSX in tests (`AGENTS.md`):** Pure testable logic MUST stay in `apps/web/src/lib/*.ts` (no `.tsx` imports in vitest tests).
- **Zero new runtime dependencies:** Do NOT add icon libraries, chart libraries, or CSS frameworks — use inline thin-stroke SVGs (`stroke="currentColor"`, `aria-hidden="true"`) and Sanctuary CSS classes in `design-system.css`.
- **API calls & tenant isolation:** Use `apiJson()` from `apps/web/src/lib/workspace-session.ts` for BFF calls (`/api/marketing/...`). Never pass or read tenant IDs from query/body.
- **Authorization & honest status:** Server RBAC is authoritative; keep `externalEffectsAuthorized: false` / `Simulation` / `Internal` indicators accurate and visible without verbose legal essays.
- **Maker ≠ checker & `ConfirmDialog`:** Never remove self-approval guards (`createdBy !== session.userId`) or `useConfirmDialog()` confirmations; never introduce browser `window.alert`/`window.confirm`/`window.prompt`.
- **RTL & Dark mode:** Never use hardcoded hex colors in TSX (`#fff`, `#124d83`, `#9b1c1c`, etc.) or physical CSS properties (`marginLeft`, `paddingLeft`, `borderLeft`, `align="left"`, `textAlign:"left"`). Always use CSS variables (`var(--surface)`, `var(--danger-ink)`, etc.) and logical properties (`marginInlineStart`, `paddingInlineStart`, `borderInlineStart`, `textAlign:"start"`).

---

## 5. Verification Method

1. **Re-verify 52-tab inventory & static UX hygiene:**
   ```bash
   # Verify 52 tabs in contract + 0 unmapped tabs in journey
   pnpm --filter @medsol/web test -- src/lib/workspace-journey.test.ts

   # Scan all mounted TSX files for remaining hardcoded hex, unstyled ws-panel, or physical RTL props
   node -e '
   const fs=require("fs"),path=require("path");
   const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):e.name.endsWith(".tsx")?[path.join(d,e.name)]:[]);
   for(const f of [...walk("apps/web/src/features"),...walk("apps/web/src/app/app")]){
     const s=fs.readFileSync(f,"utf8");
     const hex=(s.match(/#[0-9a-fA-F]{3,8}\b/g)||[]).length;
     const rtl=(s.match(/\b(marginLeft|marginRight|paddingLeft|paddingRight|borderLeft|borderRight|align="left"|align="right")/g)||[]).length;
     const wsp=/\bws-panel\b/.test(s);
     if(hex||rtl||wsp) console.log(f,{hex,rtl,wsp});
   }'
   ```
2. **Full monorepo build, typecheck & unit tests (from `AGENTS.md`):**
   ```bash
   pnpm --filter './packages/**' build
   pnpm -r typecheck
   pnpm -r test
   pnpm --filter @medsol/web build
   ```
3. **K5 Playwright E2E verification (after implementation):**
   - `apps/web/playwright.k5-launch.config.ts` (`k5-launch-acceptance.pw.ts` including K5-3 forbidden text and K5-6 52-tab smoke walk, plus `MARKETING_K5_PILOT=1` for `k5-pilot-onboarding.pw.ts`).
   - Invalidation condition: If any new tab is added to `WORKSPACE_TABS` or any `feature-tabs.tsx`/`tab-content.tsx` entry changes, re-run the import-graph and 52-tab count verification above.
