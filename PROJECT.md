# Project: MedSol AI Marketing OS — Sanctuary 52-Tab UX Redesign & User Journey Organization

> **Status:** Active (Step 0 Survey Complete → Decomposed into M1–M6 + Parallel E2E Testing Track)
> **Original Request:** `/home/antigravity/Ashour158/medsol-ai-marketing-os/.agents/teamwork/ORIGINAL_REQUEST.md`
> **UX Architecture Blueprint (Principal UX Designer):** `/home/antigravity/Ashour158/medsol-ai-marketing-os/.agents/teamwork/expert_ux_designer_survey_2/ux_architecture_blueprint.md`
> **52-Tab Technical Inventory:** `/home/antigravity/Ashour158/medsol-ai-marketing-os/.agents/teamwork/explorer_survey_1/tab_inventory.md`
> **Constraints, Contracts & Playwright Spec:** `/home/antigravity/Ashour158/medsol-ai-marketing-os/.agents/teamwork/spec_miner_survey_3/constraints_and_tests.md`

---

## Architecture

### System Overview
- **Monorepo:** pnpm workspaces (`apps/web` Next.js App Router + BFF proxy, `apps/api` NestJS + Prisma/PostgreSQL, `packages/contracts` pure shared contracts).
- **Design System:** Design 1 — **Sanctuary** (Warm Botanical Editorial, 6 harmonized matching tones: Emerald `#1D6B59`, Warm Ochre `#C2842A`, Sage Teal `#2A8276`, Terracotta Coral `#C86548`, Dusty Slate `#4C648B`, Botanical Plum `#625484`; Light + Dark `html[data-theme]` parity; English + Arabic RTL `dir="rtl"` logical CSS; strict CSP `default-src 'self'` with zero external fonts/CDNs; zero new runtime npm packages).
- **Information Architecture (6 Balanced Journeys with Sub-Stages):**
  1. `01 today` (**Emerald**, 5 tabs): `home`, `dashboards`, `inbox`, `tasks`, `support`
  2. `02 plan` (**Warm Ochre**, 10 tabs — *Foundations / Campaigns / Live & Field*): `company`, `goals`, `budget`, `campaigns`, `strategy`, `journey`, `calendar`, `events`, `field`, `engagements`
  3. `03 create` (**Sage Teal**, 10 tabs — *Brand & Copy / Visual & Motion / Rights & Compliance*): `brand`, `templates`, `content`, `creative`, `collateral`, `media`, `motion`, `localization`, `ugc`, `compliance`
  4. `04 ship` (**Terracotta Coral**, 8 tabs — *Sign-off & Readiness / Channels & Demand*): `approvals`, `readiness`, `social`, `community`, `email`, `ads`, `web`, `leads`
  5. `05 measure` (**Dusty Slate**, 5 tabs — *Performance / Intelligence & Knowledge*): `performance`, `reports`, `trends`, `market-intelligence`, `knowledge`
  6. `06 govern` (**Botanical Plum**, 14 tabs — *AI Studio / Access & Workspace / Safety & Ops*): `agents`, `workforce`, `workflows`, `blueprints`, `users`, `rules`, `settings`, `integrations`, `tab-management`, `configuration`, `audit`, `quality`, `operations`, `acceptance`
- **Shared Primitive Layer (`apps/web/src/components/sanctuary/`):**
  Zero-dependency, `exactOptionalPropertyTypes`-safe, RTL-logical React primitives (`PageHero`, `MetricStrip`, `SanctuaryCard`, `SectionGrid`, `SplitPane`, `SubTabPills`, `FilterBar`, `DataTable`, `EntityList`, `StatusPill`, `HonestStatusBadge`, `EmptyState`, `LoadingState`, `ErrorBanner`, `InlineNotice`, `ActionDrawer`, `CompactForm`, `ConfirmBar`) backed by hardened CSS tokens in `apps/web/src/app/design-system.css`.

### Mandatory Reconciliations (UX Blueprint × K5 / Legacy Playwright Invariants)
Every milestone MUST obey these reconciled rules:
1. **Live K5-3 Bug Fix (M1):** Restore `"You don't have access"` inside `FORBIDDEN` `<section role="alert">` in `apps/web/src/app/app/workspace-shell.tsx` (`k5-launch-acceptance.pw.ts:133`).
2. **Sidebar Default Open State vs K5-1 (M1):** Keep `<details class="sanc-journey" open>` **open by default** so `K5-1` immediately sees `Dashboards`, `Settings`, `Audit trail`, `Users & roles`, `Approval rules`, and `Integrations` links in `<nav aria-label="Workspaces">`. Achieve calm UX via sub-group labels (`.sanc-subgroup-label`), tone-tinted active sidebar pills, compact rhythm, instant filter search, `⌘K` palette, and an optional manual `"Collapse all / Expand all"` toggle pill.
3. **K5 Heading Contracts (All Milestones):**
   - `PageHero` MUST render an `<h2>` inside `.alpha-content` so **every single one of the 52 tabs** satisfies `K5-6` (`.alpha-content :is(h2,h3)` visible within 8s).
   - Preserve exact K5-checked heading regexes on all 16 tested tabs: `home` (`/Home/`), `dashboards` (`/^Dashboards$/`), `settings` (`/Settings center/`), `audit` (`/Audit activity/`), `users` (`/Users|users/`), `integrations` (`/Integrations|integration/i`), `calendar` (`/Marketing moments|Calendar|calendar/i`), `content` (`/Content/`), `inbox` (`/Inbox|Notifications/`), `reports` (`/Reports/`), `company` (`/Company setup/`), `brand` (`/Brand & voice/`), `compliance` (`/Regulated review/`), `trends` (`/Trends & competitors/`), `quality` (`/Quality & safety/`), `agents` (`/AI agents and brains/`).
   - On `/app/company` (`K5-pilot`): keep `"Company setup"` (`<h2>` exact), `"Company name"`, `"What you do"`, `"Save draft"`, `"Submit for approval"`, `/^Approve version \d+$/`, and status texts `"Draft saved."`, `"Sent for approval."`, `"Approved. Agents now use this version."` immediately visible on the default active sub-tab (`Profile`)!
4. **Dual-Surface Shared Studios (`/` Command Center × `/app/[tab]`):**
   - Shared `apps/web/src/app/*-studio.tsx` components (`ObservanceCalendarStudio`, `CreativeGovernanceStudio`, `SyntheticEmailStudio`, `IntegrationGovernanceStudio`, `CampaignReadinessBoard`, `OperationsConsole`, `MarketIntelligenceStudio`, `KnowledgeFabricStudio`, `MemoryGraphStudio`, `PerformanceConsole`, `OfflineCampaignJourneyStudio`, `PersistentLayeredDesignStudio`, `SocialDiscussionTriageLab`) + `CampaignPublicationStudio` (`SocialPublishing.tsx`) are mounted on BOTH `/` and `/app/[tab]`.
   - Accept an optional `variant?: "workspace" | "command-center"` (default `"command-center"`) prop when behavior differs (e.g., uncollapsing `<details>` or removing duplicated child embeds in `/app/[tab]`), while **preserving 100% of ARIA roles, accessible names, `<summary>` texts, button names, element IDs (`#market-intelligence`, `#conversion-lab`, `#readiness-board`, `#journey`), and `role="status"`/`role="alert"` messages** required by all 9 `/` Playwright suites (`test:browser`, `r3y`, `t1d`–`t4a`).
5. **Non-Negotiable `AGENTS.md` Rules:**
   - Zero new runtime npm packages; zero external CDN fonts/assets (CSP `default-src 'self'`).
   - Do NOT mutate canonical tab `id`s, `path`s, `TabGroup` union, `groupTabs()`, `BRAND_SCOPED_TAB_IDS`, locked tabs, `labelAr`, `helpHref`, API routes (643), BFF routes (634), or FORCE RLS (50-table floor).
   - Strict TS (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`); pure testable web logic in `apps/web/src/lib/*.ts` (no JSX in Vitest); rebuild `packages/**` whenever `packages/contracts` changes.
   - Radical copy reduction (max 8-word subtitle, zero 25–55 word prose walls, zero internal tranche codes in `/app/[tab]` headings) while keeping honest status (`Simulation`, `Internal`, `Beta`, `externalEffectsAuthorized:false`) visibly and accurately labelled via `<HonestStatusBadge />`.
   - Zero hardcoded light-only hex colors (`#fff`, `#f8fafc`, `#124d83`, etc.), zero undefined `.ws-panel`, zero physical RTL CSS (`marginLeft`, `paddingLeft`, `borderLeft`, `align="left"`) in redesigned workspace components.

---

## Feature Inventory

Every Survey feature & all **52 / 52 canonical workspace tabs** assigned a Milestone (ZERO unassigned):

| # | Feature / Tab ID | Description | Milestone | Source |
|---:|---|---|---|---|
| 1 | `foundation:css-tokens` | Harden `design-system.css` (dark-mode fixes for `.ui-*`/`.ws-form`, add `.sr-only`, desktop `.ws-content-grid`, `.ws-panel` alias, `.sanc-*` primitives, RTL logical properties) + `lib/k6.ts` semantic classes | M1 | survey (UX + Explorer) |
| 2 | `foundation:sanctuary-kit` | Build zero-dep `apps/web/src/components/sanctuary/*` (`PageHero`, `MetricStrip`, `SanctuaryCard`, `SectionGrid`, `SplitPane`, `SubTabPills`, `FilterBar`, `DataTable`, `EntityList`, `StatusPill`, `HonestStatusBadge`, `EmptyState`, `LoadingState`, `ErrorBanner`, `InlineNotice`, `ActionDrawer`, `CompactForm`, `ConfirmBar`) | M1 | survey (UX) |
| 3 | `foundation:journey-ia` | Refine `workspace-journey.ts` (+ tests): 4 mental-model moves (`journey`→plan, `readiness`→ship, `trends`/`knowledge`→measure), `subGroups`, `TAB_HANDOFFS`, `nextContextualStep`, `subGroupsForJourney`, custom order support | M1 | survey (UX + Spec) |
| 4 | `foundation:shell-k5-fix` | Upgrade `workspace-shell.tsx` (fix K5-3 `"You don't have access"`, keep default-open journeys + collapse-all toggle, sub-group labels, tone-tinted active pills, streamlined journey ribbon + contextual next step, `⌘K` keyboard nav + journey chips), clean `feature-tabs.tsx` & `tab-content.tsx` (remove dead `case "calendar"` & `.ws-form` collisions, wire thin wrappers for composite tabs), extend `pilot-messages.ts` | M1 | survey (UX + Explorer + Spec) |
| 5 | Tab 01: `home` | Polish `home-tab.tsx` (fix Arabic quick-jump & journey labels, `.sanc-dir-icon` RTL arrows, ultra-minimal copy) | M1 | survey (all 3) |
| 6 | Tab 02: `dashboards` | Polish `DashboardsHome.tsx` + `charts.tsx` (RTL `.sanc-dir-icon`, Customize `ActionDrawer`, i18n chart labels, visual benchmark) | M1 | survey (all 3) |
| 7 | Tab 52: `acceptance` | Upgrade `ReleaseAcceptanceView` in `tab-content.tsx` with `PageHero`, `MetricStrip`, `SectionGrid`, Sanctuary status pills | M1 | survey (UX + Explorer) |
| 8 | Tab 03: `inbox` | Redesign `NotificationsInbox` + `MySessions` with `PageHero`, `SubTabPills` (Notifications · Sessions), `ActionDrawer` preferences, tone-colored severity pills (preserve K5-2 `/Inbox\|Notifications/`) | M2 | survey (all 3) |
| 9 | Tab 04: `tasks` | De-stack `WorkHome` + `BriefIntake` + `WorkDepth` + `WorkRollover` into `PageHero`, `MetricStrip`, `SubTabPills` (Board · Requests · Capacity & Rollover · Catalog · Weekly Plan) + `ActionDrawer`; strip hex/RTL bugs | M2 | survey (all 3) |
| 10 | Tab 05: `support` | Redesign `SupportDesk` + `SupportDepth` with `PageHero`, `SubTabPills` (Guides · Tickets · Diagnostics), `ActionDrawer`, silence non-manager red `role="alert"` | M2 | survey (all 3) |
| 11 | Tab 06: `company` | Redesign `CompanySetup` + `ContextImportPanel` + `AgencyClients` with `PageHero` (`<h2>Company setup</h2>`), `SubTabPills` (Profile default · Products & Audiences · Competitors & Channels · Import · Agency Clients); preserve ALL K5-pilot labels/buttons/statuses on default tab | M2 | survey (all 3) |
| 12 | Tab 07: `goals` | De-stack `GoalsAndKpis` + `KpiDepth` + `QuarterlyPlanning` + `CustomKpis` with `PageHero`, `MetricStrip`, `SubTabPills` preserving `#quarterly-objectives`, `ActionDrawer` | M2 | survey (all 3) |
| 13 | Tab 08: `budget` | De-stack 8-module `PlansAndBudget` mega-scroll into `PageHero`, `MetricStrip`/`StackedBudgetBar`, `SubTabPills` (Allocations · Procurement & POs · Portfolio & Launches · Scenarios & FX · Closeout), `ActionDrawer`; remove duplicate `<CampaignStrategy>` (link to `/app/strategy`) | M2 | survey (all 3) |
| 14 | Tab 09: `campaigns` | Elevate `CampaignsBoard` + `CampaignPhase` with `PageHero`, `MetricStrip`, dark-safe Sanctuary Kanban columns, `ActionDrawer` create form | M2 | survey (all 3) |
| 15 | Tab 10: `strategy` | Redesign `StrategyWorkspace` + `CampaignStrategy` + `StrategyForm` + `MediaFlights` with `PageHero`, `FilterBar`, structured 2-col `SanctuaryCard` layout; remove duplicate header copy | M2 | survey (all 3) |
| 16 | Tab 11: `journey` | Redesign `JourneyWorkspace` + restyle `offline-campaign-journey-studio`, `persistent-layered-design-studio`, `synthetic-channel-plan-studio` (strip 41 hex & RTL bugs; preserve ALL `marketing-journey.pw.ts` & `t4a` selectors) | M2 | survey (all 3) |
| 17 | Tab 12: `calendar` | Redesign `CalendarWorkspace` + restyle `editorial-calendar-studio` & `observance-calendar-studio` (strip 23 hex & RTL bugs, `SubTabPills`, auto-load observances; preserve K5-2 `/Marketing moments\|Calendar\|calendar/i`) | M2 | survey (all 3) |
| 18 | Tab 13: `events` | De-stack `EventsHome` + `HandoffPanel` + `X2Fields` with `PageHero`, `MetricStrip`, `SubTabPills` (Events · Creators · Internal Comms · Handoffs), `ActionDrawer` | M2 | survey (all 3) |
| 19 | Tab 14: `field` | De-stack `FieldMarketing` + `SupplierInvoiceLinks` with `PageHero`, `MetricStrip`, `SubTabPills` (Placements · Inventory & Recall · Trade · Co-Funding · Handoffs), `ActionDrawer` | M2 | survey (all 3) |
| 20 | Tab 15: `engagements` | Redesign `ProfessionalEngagement` with `PageHero`, `MetricStrip`, `FilterBar`, `EntityList`, `ActionDrawer`, `HonestStatusBadge` | M2 | survey (all 3) |
| 21 | Tab 16: `brand` | Redesign `BrandVoice` + `VoiceEvidencePanel` + `BrandClaimPolicy` with `PageHero` (preserve K5-5 `/Brand & voice/`), `SubTabPills` (Voice & Character · Claim Policy · Evidence · Scorer), `SplitPane`, strip `#075985`/`#ccd` | M3 | survey (all 3) |
| 22 | Tab 17: `templates` | Redesign `TemplateLibrary` with `PageHero`, `FilterBar`, 3-col `SectionGrid`, `ActionDrawer`, `HonestStatusBadge` | M3 | survey (all 3) |
| 23 | Tab 18: `content` | Redesign `ContentStudio` + `CopyVariants` with `PageHero` (preserve K5-2 `/Content/`), `SubTabPills` (AI & Template Drafts · Copy Variants), working desktop `SplitPane`, `ActionDrawer` | M3 | survey (all 3) |
| 24 | Tab 19: `creative` | Redesign `CreativeWorkspace` + restyle `creative-governance-studio` (strip 18 hex, uncollapse in workspace mode, preserve `/` `t4a` selectors) + `RepurposingBoard` / `ContentLifecyclePanel` / `ContentSeriesPlans` under `SubTabPills` | M3 | survey (all 3) |
| 25 | Tab 20: `collateral` | De-stack `CollateralStudio` + `RegulatedCollateralCheck` + `CollateralExports` with `PageHero`, `SubTabPills` (Drafts & Decks · Regulated Check · Exports), `SplitPane` | M3 | survey (all 3) |
| 26 | Tab 21: `media` | Redesign `MediaEditor` + `MediaRenders` with `PageHero`, `SubTabPills` (Edit Proposals · Render Queue), `SplitPane` | M3 | survey (all 3) |
| 27 | Tab 22: `motion` | Redesign `MotionStudio` with `PageHero`, `SubTabPills` (Storyboards · Renders · Licensed Music), `SplitPane`, fix unlabelled file/select inputs & `.ui-table-wrap` | M3 | survey (all 3) |
| 28 | Tab 23: `localization` | Redesign `LocalizationRelease` + `TranslationMemory` with `PageHero`, `FilterBar`, `SanctuaryCard`, locale status pills | M3 | survey (all 3) |
| 29 | Tab 24: `ugc` | De-stack `UgcRights` + `RightsAcquisition` + `AdvocacyProgrammes` + `RightsUsage` with `PageHero`, `SubTabPills`, `ActionDrawer` | M3 | survey (all 3) |
| 30 | Tab 25: `compliance` | Redesign `RegulatedReview` + `MlrRounds` with `PageHero` (preserve K5-5 `/Regulated review/`), `MetricStrip`, `SubTabPills`, semantic Sanctuary pills (zero light hex / RTL margins) | M3 | survey (all 3) |
| 31 | Tab 26: `approvals` | Redesign `ApprovalsInbox` + `ApprovalCover` with `PageHero`, `MetricStrip`, `SubTabPills` (Pending Queue · Approval Cover), `FilterBar`, `ConfirmBar` | M4 | survey (all 3) |
| 32 | Tab 27: `readiness` | Overhaul `CampaignReadinessBoard` (strip 22 hex, auto-load, `PageHero`, `MetricStrip`, `FilterBar`, `DataTable`; preserve `#readiness-board`, `'Refresh campaign readiness'`, `'Resume campaign'`) | M4 | survey (all 3) |
| 33 | Tab 28: `social` | Overhaul `SocialPublishing` (`PageHero`, `SubTabPills`, remove duplicate `EditorialCalendarStudio` & `SocialDiscussionTriageLab` in workspace mode, remove outer `<details>` in workspace mode while keeping `/` `<summary>` `'Campaign-to-Publication Sandbox'` intact) | M4 | survey (all 3) |
| 34 | Tab 29: `community` | Redesign `CommunityWorkspace` + restyle `social-discussion-triage-lab` (strip 12 hex & RTL bugs; preserve region `'Human-governed social discussion and crisis triage'`) | M4 | survey (all 3) |
| 35 | Tab 30: `email` | Overhaul `EmailWorkspace` + restyle `synthetic-email-studio` (uncollapse in workspace mode, strip `align="left"`) + `EducationJourneys` + `LoyaltyLedger` under `SubTabPills`, remove `.ws-panel` | M4 | survey (all 3) |
| 36 | Tab 31: `ads` | Redesign `AdvertisingMonitor` replacing undefined `.ws-panel` with `PageHero`, 4-card `MetricStrip`, `ActionDrawer`, `EntityList`, `HonestStatusBadge` | M4 | survey (all 3) |
| 37 | Tab 32: `web` | Redesign `WebsiteMaintenance` replacing undefined `.ws-panel` with `PageHero`, `MetricStrip`, `ActionDrawer`, `EntityList`, `HonestStatusBadge` | M4 | survey (all 3) |
| 38 | Tab 33: `leads` | Redesign `LeadsPipeline` replacing undefined `.ws-panel` with `PageHero`, `MetricStrip`, `FilterBar`, `ActionDrawer`, `EntityList`, `HonestStatusBadge` | M4 | survey (all 3) |
| 39 | Tab 34: `performance` | Overhaul `performance-console` + 4 sub-studios (`offline-revenue-scenario`, `synthetic-pricing`, `synthetic-conversion-lab`, `synthetic-experiment`) stripping 62 hex & RTL bugs, auto-load, `PageHero`, `MetricStrip`, `SubTabPills` (preserve `#conversion-lab` for `r3y`) | M4 | survey (all 3) |
| 40 | Tab 35: `reports` | Redesign `ReportsCenter` + `WorkspaceUsageReport` (preserve K5-2 `/Reports/`, strip `#124d83`/`#b91c1c`/`align="left"`, `SubTabPills`, `MetricStrip`, `DataTable`) | M4 | survey (all 3) |
| 41 | Tab 36: `trends` | Redesign `TrendsCompetitors` + `TrendReviewQueue` + `TrendBaselines` (preserve K5-5 `/Trends & competitors/`, strip `#9b1c1c`, `SubTabPills`, `ActionDrawer`) | M4 | survey (all 3) |
| 42 | Tab 37: `market-intelligence` | Overhaul `market-intelligence-studio` (strip 17 hex, auto-load, `PageHero`, `MetricStrip`, `SubTabPills`; preserve `#market-intelligence` & `r3y` accessible button/filter names) | M4 | survey (all 3) |
| 43 | Tab 38: `knowledge` | De-stack 6-panel `KnowledgeWorkspace` (`KnowledgeDocuments`, `DocumentVault`, `KnowledgeStudio`, `KnowledgeConflicts`, `knowledge-fabric-studio`, `memory-graph-studio`) into `PageHero` + `SubTabPills`; strip 44 hex, `.ws-panel`, `align="left"`, preserve `t1f` region `'R3-H knowledge and learning fabric'` | M4 | survey (all 3) |
| 44 | Tab 39: `agents` | De-stack `BrainWiring` + `BrainRuns` + `TeamBuilder` + `AgentSla` with `PageHero` (preserve K5-5 `/AI agents and brains/`), `MetricStrip`, `SubTabPills`, strip `#9b1c1c` | M5 | survey (all 3) |
| 45 | Tab 40: `workforce` | Overhaul `AiWorkforce` + `RuntimeStudio` replacing undefined `.ws-panel` with `PageHero`, `MetricStrip`, `SubTabPills` (5 clean sub-views), `ActionDrawer` | M5 | survey (all 3) |
| 46 | Tab 41: `workflows` | Redesign `WorkflowStudio` + `WorkflowCanvas` (strip 10 SVG hex for dark-mode Sanctuary tokens!) + `StudioParts` with `PageHero`, `SplitPane`, `ActionDrawer` | M5 | survey (all 3) |
| 47 | Tab 42: `blueprints` | Redesign `BlueprintStudio` + `SignedKitPackages` with `PageHero`, `SubTabPills` (Lineage · Compare · Signed Packages & Import), clean Sanctuary cards | M5 | survey (all 3) |
| 48 | Tab 43: `users` | De-stack `UsersAdmin` + `RolesAdmin` + `OrgStructure` with `PageHero` (preserve K5-1 `/Users\|users/`), `SubTabPills`, `+ Invite user` `ActionDrawer` | M5 | survey (all 3) |
| 49 | Tab 44: `rules` | Redesign `RulesAdmin` with `PageHero`, `EntityList`/`DataTable` risk/amount threshold pills, `+ New rule` `ActionDrawer` | M5 | survey (all 3) |
| 50 | Tab 45: `settings` | De-stack `SettingsCenter` + `BusinessCalendar` + `SubscriptionSeats` + `PortableTenantArchive` with `PageHero` (preserve K5-1 `/Settings center/`), `SubTabPills`, `ConfirmBar` | M5 | survey (all 3) |
| 51 | Tab 46: `integrations` | Deduplicate `LiveConnectorsCard` (rendered twice!) + overhaul `IntegrationsWorkspace` (`IntegrationsOverview`, `ConnectionsCenter`, `integration-governance-studio` stripping 16 hex & uncollapsing in workspace mode) under `SubTabPills`; preserve K5-1 `/Integrations\|integration/i` | M5 | survey (all 3) |
| 52 | Tab 47: `tab-management` | Redesign `tab-management.tsx` grouping rows by the 6 Sanctuary journeys (colored dots & pills), `PageHero`, `FilterBar`, `DataTable`, fix `align="left"`/`marginLeft:6`, preserve `validateTabLayout` | M5 | survey (all 3) |
| 53 | Tab 48: `configuration` | De-stack 5-module `ConfigurationCenter` + `KitLifecycle` + `ImportWizard` + `ConfigReleaseControls` + `CustomFieldValues` + `OwnerRecordFields` into `PageHero`, `SubTabPills`, `HonestStatusBadge` | M5 | survey (all 3) |
| 54 | Tab 49: `audit` | Redesign bare `AuditViewer` with `PageHero` (preserve K5-1 `/Audit activity/`), `FilterBar` (proper labels), Sanctuary `DataTable` + expandable JSON diff | M5 | survey (all 3) |
| 55 | Tab 50: `quality` | De-stack `QualitySafety` + `QualityDepth` + `ReconciliationSchedules` + `ReconciliationSources` with `PageHero` (preserve K5-5 `/Quality & safety/`), `MetricStrip`, `SubTabPills`, `ActionDrawer`, strip `#9b1c1c` & `SEV` hex | M5 | survey (all 3) |
| 56 | Tab 51: `operations` | Overhaul `operations-console` stripping 36 hex & 8 RTL bugs, removing duplicate `<PerformanceConsole>` in workspace mode (link to `/app/performance`), adding `PageHero`, `MetricStrip`, `SubTabPills` | M5 | survey (all 3) |
| 57 | `e2e:sanctuary-suite` | Opaque-box 4-tier E2E test suite (`TEST_INFRA.md` + Sanctuary 52-tab Playwright suite covering Light/Dark/RTL/Mobile/RBAC/Honest-Status/Journeys + K5 Docker runner + `TEST_READY.md`) | E2E Track | survey (Spec) |
| 58 | `final:e2e-and-tier5` | Final Milestone: Phase 1 pass 100% E2E Tiers 1–4 (unit + build + `test:browser` + K5 real-stack + 52-tab Sanctuary suite); Phase 2 Tier-5 white-box adversarial coverage & visual/hygiene hardening | M6 | survey (all 3) |

**Cross-check verified:** 58 / 58 items (including all 52 / 52 canonical workspace tabs) assigned to a Milestone. Zero unassigned.

---

## Milestones

| # | Name | Scope | Dependencies | Status | Sub-Orchestrator Conv ID |
|---|------|-------|-------------|--------|--------------------------|
| E2E | E2E Testing Track | Opaque-box 4-tier E2E test infrastructure & suite (`TEST_INFRA.md`, Sanctuary 52-tab Playwright suite + K5 Docker Postgres harness, `TEST_READY.md`) | none | IN_PROGRESS | `d9de1abb3b89ba9ff6183664e604a28b` |
| M1 | Sanctuary Foundation, Shell & Journey IA | `design-system.css` hardening, `components/sanctuary/*` kit, `workspace-journey.ts` (+ tests), `workspace-shell.tsx` (incl. K5-3 fix), `home-tab.tsx`, `DashboardsHome.tsx`/`charts.tsx`, `tab-content.tsx` (`acceptance` + composite wrappers), `feature-tabs.tsx`, `lib/k6.ts`, `features/shared/*`, `pilot-messages.ts` | none | IN_PROGRESS | `cd6eb4ca56d45501df0384c4be6fa7fd` |
| M2 | Journeys 01 Today & 02 Strategy & Plan (13 tabs) | `inbox`, `tasks`, `support`, `company`, `goals`, `budget`, `campaigns`, `strategy`, `journey`, `calendar`, `events`, `field`, `engagements` | M1 | PLANNED | — |
| M3 | Journey 03 Create & Review (10 tabs) | `brand`, `templates`, `content`, `creative`, `collateral`, `media`, `motion`, `localization`, `ugc`, `compliance` | M1 | PLANNED | — |
| M4 | Journeys 04 Approve & Publish + 05 Measure & Insights (13 tabs) | `approvals`, `readiness`, `social`, `community`, `email`, `ads`, `web`, `leads`, `performance`, `reports`, `trends`, `market-intelligence`, `knowledge` | M1 | PLANNED | — |
| M5 | Journey 06 AI & Governance (13 tabs) | `agents`, `workforce`, `workflows`, `blueprints`, `users`, `rules`, `settings`, `integrations`, `tab-management`, `configuration`, `audit`, `quality`, `operations` | M1 | PLANNED | — |
| M6 | Final Milestone — E2E Pass (Tiers 1–4) & Adversarial Hardening (Tier 5) | Phase 1: Pass 100% E2E Tiers 1–4 (monorepo checks + `test:browser` + real-stack K5 + 52-tab Sanctuary suite). Phase 2: Tier-5 white-box Challenger-initiated hardening until zero gaps. | M2, M3, M4, M5, `TEST_READY.md` | PLANNED | — |

---

## Interface Contracts

### `apps/web/src/components/sanctuary/index.ts` ↔ All Feature Tabs (M2–M5)
- Exports (`exactOptionalPropertyTypes`-safe, all optional props accept `| undefined`):
  - `PageHero` (`title`, `subtitle?`, `tone?`, `kicker?`, `honestStatus?`, `badge?`, `actions?`) — **MUST render `<h2>{title}</h2>`** so every tab satisfies K5-6.
  - `MetricStrip` (`items: readonly StatItem[]`, `ariaLabel?`)
  - `SanctuaryCard` (`title?`, `subtitle?`, `tone?`, `badge?`, `actions?`, `collapsible?`, `defaultOpen?`, `children`, `className?`), `SectionGrid` (`columns?: "auto"|"2"|"3"`), `SplitPane` (`ratio?: "wide-start"|"wide-end"|"equal"`, `start`, `end`)
  - `SubTabPills` (`items: readonly SubTabOption[]`, `activeId`, `onChange`, `ariaLabel`, `hashPrefix?`)
  - `FilterBar` (`search?`, `children?`, `end?`)
  - `DataTable`, `EntityList`, `StatusPill`, `HonestStatusBadge` (`kind: "SIMULATION"|"INTERNAL"|"REVIEW_REQUIRED"|"ADVISORY"|"DRY_RUN"|"EXTERNAL_OFF"`, `label?`, `detail?`)
  - `EmptyState`, `LoadingState`, `ErrorBanner`, `InlineNotice`
  - `ActionDrawer` (`open`, `onClose`, `title`, `tone?`, `children`), `CompactForm`, `ConfirmBar`

### `apps/web/src/lib/workspace-journey.ts` ↔ `WorkspaceShell` & `TabManagement`
- Preserves all existing exports (`JOURNEY_STAGES`, `LIFECYCLE_STEPS`, `groupTabsByJourney`, `journeyForTab`, `nextLifecycleStep`, `searchWorkspaces`, `resolveThemeMode`, `unmappedWorkspaceTabIds`).
- Adds `JourneySubGroup`, `TabHandoff`, `TAB_HANDOFFS`, `subGroupsForJourney(group)`, `nextContextualStep(tabId, visible)`.
- Invariants verified by `workspace-journey.test.ts`: 52/52 tabs mapped with 0 unmapped, 6 exact journey IDs, `journeyForTab("acceptance").id === "govern"`, every `TAB_HANDOFFS[id].nextTabId` valid & non-self-looping, `nextContextualStep` never returns a forbidden/hidden tab.

### `apps/web/src/app/app/tab-content.tsx` ↔ Composite Workspace Wrappers (M1 creates thin delegating files; M3/M4/M5 own their upgrades)
- `creative` → `apps/web/src/features/repurposing/CreativeWorkspace.tsx` (owned by M3)
- `email` → `apps/web/src/features/education/EmailWorkspace.tsx` (owned by M4)
- `knowledge` → `apps/web/src/features/knowledge/KnowledgeWorkspace.tsx` (owned by M4)
- `integrations` → `apps/web/src/features/integrations/IntegrationsWorkspace.tsx` (owned by M5)
- `tab-content.tsx` passes `variant="workspace"` to direct legacy studios (`readiness`, `operations`, `market-intelligence`, `performance`) so M4/M5 can customize workspace presentation without touching `tab-content.tsx` or breaking `/` Command Center!

### `apps/web/src/app/app/feature-tabs.tsx` ↔ Composite Feature Tab Entry Points
- M1 ensures `feature-tabs.tsx` delegates cleanly to feature-owned entry components (removing colliding `.ws-form` wrappers on `UsersAndRoles`/`ApprovalRules`, extracting or keeping single-file delegates in each milestone's owned folder) so M2–M5 NEVER need to edit `feature-tabs.tsx`.

---

## Code Layout

| Area | Path | Owner Milestone |
|---|---|---|
| Sanctuary CSS & Tokens | `apps/web/src/app/design-system.css` | M1 |
| Shared Sanctuary UI Kit | `apps/web/src/components/sanctuary/*.tsx` & `index.ts` | M1 |
| Journey IA & Shell | `apps/web/src/lib/workspace-journey.ts`, `workspace-journey.test.ts`, `apps/web/src/lib/k6.ts`, `apps/web/src/app/app/{workspace-shell,home-tab,tab-content,feature-tabs}.tsx`, `apps/web/src/features/dashboards/**`, `apps/web/src/features/shared/**`, `packages/contracts/src/pilot-messages.ts` | M1 |
| Today & Plan Tabs (13) | `apps/web/src/features/{notifications,work,support,company,planning,events,field,engagements}/**`, `apps/web/src/features/organization/{MySessions,AgencyClients}.tsx`, `apps/web/src/features/campaigns/{CampaignsBoard,CampaignPhase,StrategyWorkspace,CalendarWorkspace,JourneyWorkspace}.tsx`, `apps/web/src/features/configuration-k10/CustomKpis.tsx`, `apps/web/src/app/{editorial-calendar-studio,observance-calendar-studio,offline-campaign-journey-studio,persistent-layered-design-studio,synthetic-channel-plan-studio}.tsx` | M2 |
| Create & Review Tabs (10) | `apps/web/src/features/{brand,templates,content,repurposing,collateral,rendering,media,motion,localization,ugc,compliance}/**`, `apps/web/src/app/creative-governance-studio.tsx` | M3 |
| Publish & Measure Tabs (13) | `apps/web/src/features/{approvals,social,education,loyalty,ads,web,leads,reports,trends,knowledge,knowledge-docs}/**`, `apps/web/src/features/organization/ApprovalCover.tsx`, `apps/web/src/features/campaigns/CommunityWorkspace.tsx`, `apps/web/src/app/{campaign-readiness-board,social-discussion-triage-lab,synthetic-email-studio,performance-console,offline-revenue-scenario-studio,synthetic-pricing-studio,synthetic-conversion-lab,synthetic-experiment-studio,market-intelligence-studio,knowledge-fabric-studio,memory-graph-studio}.tsx` | M4 |
| AI & Governance Tabs (13) | `apps/web/src/features/{wiring,studio,workforce,admin-access,settings,integrations,configuration,quality}/**`, `apps/web/src/features/organization/{AgentSla,OrgStructure}.tsx`, `apps/web/src/features/configuration-k10/{ConfigReleaseControls,CustomFieldValues,OwnerRecordFields}.tsx`, `apps/web/src/app/{integration-governance-studio,operations-console}.tsx`, `apps/web/src/app/app/tab-management.tsx` | M5 |
| E2E Testing Track Files | `TEST_INFRA.md`, `TEST_READY.md`, `apps/web/e2e/sanctuary-*.pw.ts`, `apps/web/e2e/fixtures/sanctuary-*.mjs`, `apps/web/playwright.sanctuary.config.ts`, `scripts/e2e/run-k5-docker.mjs` | E2E Track |

## Canonical Verification Commands
```bash
pnpm --filter './packages/**' build
pnpm -r typecheck
pnpm -r test
pnpm --filter @medsol/web build
pnpm --filter @medsol/web test:browser
```
