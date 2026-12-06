# MedSol AI Marketing OS — Complete 52-Tab Technical Inventory

> **Verified directly from source files** on `2026-12-06` against `packages/contracts/src/workspace-tabs.ts` (52 tabs), `apps/web/src/lib/workspace-journey.ts` (6 journeys), `apps/web/src/app/app/feature-tabs.tsx` (41 mounted entries), and `apps/web/src/app/app/tab-content.tsx` (11 active switch cases + 1 dead unreachable case).

---

## Executive Metrics Summary

| Metric | Verified Count | Notes |
|---|---:|---|
| **Authoritative `WORKSPACE_TABS` count** | **52** | `packages/contracts/src/workspace-tabs.ts:25-78` |
| **Mounted via `FEATURE_TABS` (`feature-tabs.tsx`)** | **41** | All take `{session: WorkspaceSession}` |
| **Mounted via `TabContent` `switch` (`tab-content.tsx`)** | **11** | `home`, `tab-management`, `creative`, `email`, `integrations`, `readiness`, `operations`, `market-intelligence`, `knowledge`, `performance`, `acceptance` |
| **Dead / shadowed switch cases** | **1** | `tab-content.tsx:73` (`case "calendar": ObservanceCalendarStudio`) is shadowed by `FEATURE_TABS.calendar` (`CalendarWorkspace`) |
| **Already using Sanctuary (`sanc-*`) classes** | **3** | `home`, `dashboards`, `acceptance` (+ shell `workspace-shell.tsx`, `onboarding/page.tsx`) |
| **Legacy `ui-*` / `alpha-*` / `ws-form` (no `sanc-*`)** | **44** | Mix of clean `ui-page` screens, dense `ws-form` screens, and bare `<section>` / `alpha-card` blocks |
| **Using unstyled `.ws-panel` class** | **5** | `ads`, `web`, `leads`, `workforce`, `knowledge` (`KnowledgeDocuments`), plus `EducationJourneys` on `email` — `.ws-panel` has **zero CSS rules** in `globals.css` or `design-system.css` |
| **Heavy inline-styled legacy studios (`app/*.tsx`) mounted in `/app/[tab]`** | **11 files across 10 tabs** | Hardcoded `#fff`, `#124d83`, `#cbd5e1`, `#f8fafc`, `#64748b` break Dark Mode completely |
| **Tabs with `usePilotMessages` / `usePilotLanguage` i18n** | **20 / 52** | 32 tabs are English-only (zero `usePilotMessages`) |
| **Cross-tab duplicate mounts found** | **5 major** | See § Duplication & Dead-Code Register below |

---

## Master 52-Tab Verification Table

**Styling State Key:**
- `SANCTUARY` — Uses `sanc-*` tokens/components & theme-aware variables.
- `UI-CLEAN` — Uses `ui-page` / `ui-card` / `ui-form-*`, minimal/no inline hex, inherits Sanctuary tokens decently, needs Sanctuary visual elevation & copy tightening.
- `LEGACY-MIX` — Mixes `alpha-card`, `ws-form`, bare `<section>`, or inline hex/styles.
- `UNSTYLED-WS-PANEL` — Uses `.ws-panel` (undefined in CSS!) + bare `<article>` lists.
- `HARDCODED-STUDIO` — Legacy `apps/web/src/app/*-studio.tsx` with hardcoded light hex (`#fff`, `#124d83`, `#cbd5e1`, `#f8fafc`) that break dark mode & RTL.

| # | Tab ID | Journey | Contract Group | Maturity | Mount | Primary File(s) & Lines | Styling State | Verbosity | i18n | Dark / RTL / A11y Risks |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `home` | `today` | Home | LIVE | `tab-content` | `app/app/home-tab.tsx` (141) | `SANCTUARY` | Low | Yes | Clean; `→` arrow literal in RTL |
| 2 | `dashboards` | `today` | Home | LIVE | `feature-tabs` | `features/dashboards/DashboardsHome.tsx` (362), `charts.tsx` (106) | `SANCTUARY` | Low | Yes | Clean; `charts.tsx` has English-only `"No data"`/`Label`/`Value`, `→` arrows |
| 3 | `inbox` | `today` | Home | LIVE | `feature-tabs` (`InboxTab`) | `features/notifications/NotificationsInbox.tsx` (107), `features/organization/MySessions.tsx` (19) | `UI-CLEAN` | Low-Med | Yes | `MySessions` is a bare `<section>` with unstyled `<ul>` and `marginTop:16` |
| 4 | `tasks` | `today` | Home | BETA | `feature-tabs` | `features/work/WorkHome.tsx` (36), `BriefIntake.tsx` (50), `WorkDepth.tsx` (54), `WorkRollover.tsx` (48), `X1Fields.tsx` (46) | `LEGACY-MIX` | High | No | 6 stacked forms/cards on one scroll; `BriefIntake` has `#9b1c1c`, `#cbd5e1`, `marginLeft:4` |
| 5 | `support` | `today` | Home | BETA | `feature-tabs` (`SupportTab`) | `features/support/SupportDesk.tsx` (23), `SupportDepth.tsx` (28) | `UI-CLEAN` | Med | Yes | `SupportDepth` shows red `role="alert"` permission box to non-managers even when user has `support:view` |
| 6 | `company` | `plan` | Plan | BETA | `feature-tabs` (`CompanyTab`) | `features/company/CompanySetup.tsx` (122), `ContextImportPanel.tsx` (67), `features/organization/AgencyClients.tsx` (35) | `LEGACY-MIX` | Med | Yes | `ws-form` inline-block labels/fieldsets; `AgencyClients` bare `<section>` with `marginTop:16`. **K5-pilot asserts exact labels!** |
| 7 | `campaigns` | `plan` | Plan | LIVE | `feature-tabs` | `features/campaigns/CampaignsBoard.tsx` (115), `CampaignPhase.tsx` (24) | `UI-CLEAN` | Low | Yes | Good Kanban board (`ui-board`), inherits Sanctuary tokens; could adopt `sanc-kpi` stats |
| 8 | `strategy` | `plan` | Plan | LIVE | `feature-tabs` | `features/campaigns/StrategyWorkspace.tsx` (37), `features/planning/CampaignStrategy.tsx` (68), `StrategyForm.tsx` (76), `MediaFlights.tsx` (107) | `UI-CLEAN` | Med | Yes | `CampaignStrategy` also duplicated inside `PlansAndBudget`! Nested `ui-fieldset` depth |
| 9 | `budget` | `plan` | Plan | BETA | `feature-tabs` | `features/planning/PlansAndBudget.tsx` (45) + 7 subcomponents: `PlanDepth` (127), `ProcurementDesk` (34), `PurchaseOrderAmendments` (45), `LaunchReadiness` (30), `ProductPortfolio` (92), `CampaignSettlementEvidence` (52), **`CampaignStrategy` (68)** | `LEGACY-MIX` | High | Partial | **Massive 8-section mega-scroll** (~493 lines of dense forms across 1 page!); embeds `CampaignStrategy` (duplicates `strategy` tab!) |
| 10 | `goals` | `plan` | Plan | BETA | `feature-tabs` (`GoalsTab`) | `features/planning/GoalsAndKpis.tsx` (16), `KpiDepth.tsx` (46), `QuarterlyPlanning.tsx` (85), `features/configuration-k10/CustomKpis.tsx` (79) | `LEGACY-MIX` | Med-High | Partial | 4 distinct domains stacked vertically without sub-tabs; `CustomKpis` uses `ws-form` + raw `marginTop:16`, no i18n |
| 11 | `calendar` | `plan` | Plan | LIVE | `feature-tabs` | `features/campaigns/CalendarWorkspace.tsx` (22), `app/editorial-calendar-studio.tsx` (80), `app/observance-calendar-studio.tsx` (127) | `HARDCODED-STUDIO` | High | Yes | **Dark mode broken:** 23 hardcoded hex colors (`#124d83`, `#cbd5e1`, `#f1f5f9`, `#fef3c7`, `#b91c1c`), `marginLeft:8` RTL bug; shadowed dead case in `tab-content.tsx:73` |
| 12 | `events` | `plan` | Plan | BETA | `feature-tabs` | `features/events/EventsHome.tsx` (42), `HandoffPanel.tsx` (49), `X2Fields.tsx` (23) | `LEGACY-MIX` | High | Partial | 4 unrelated mega-cards stacked (Events + Vendors + Creator Partnerships + Internal Comms + Handoffs); `HandoffPanel` no i18n |
| 13 | `field` | `plan` | Plan | BETA | `feature-tabs` | `features/field/FieldMarketing.tsx` (25), `SupplierInvoiceLinks.tsx` (37), `features/events/HandoffPanel.tsx` (49) | `LEGACY-MIX` | High | Partial | 5 dense sections stacked (Placements, Inventory/Recall, Trade, Co-funding, Handoffs); bare `<section>` root |
| 14 | `engagements` | `plan` | Plan | BETA | `feature-tabs` | `features/engagements/ProfessionalEngagement.tsx` (22), `features/events/HandoffPanel.tsx` (49) | `LEGACY-MIX` | Med | No | Bare `<section>` root, inline forms on every card, no i18n |
| 15 | `brand` | `create` | Create | BETA | `feature-tabs` | `features/brand/BrandVoice.tsx` (90), `VoiceEvidencePanel.tsx` (44), `BrandClaimPolicy.tsx` (85) | `LEGACY-MIX` | Med-High | Yes | `ws-form` layout, swatch border `#ccd`, `BrandClaimPolicy` uses `#075985` default; 3 separate stacked modules |
| 16 | `content` | `create` | Create | LIVE | `feature-tabs` (`ContentTab`) | `features/content/ContentStudio.tsx` (156), `CopyVariants.tsx` (32) | `UI-CLEAN` | Med | Yes | `ContentStudio` uses `.ws-content-grid` (not defined outside mobile media query — renders stacked!); `CopyVariants` bare `<section>` below |
| 17 | `creative` | `create` | Create | LIVE | `tab-content` | `app/creative-governance-studio.tsx` (268), `features/repurposing/RepurposingBoard.tsx` (7) → `ContentLifecyclePanel.tsx` (101) + `ContentSeriesPlans.tsx` (39) | `HARDCODED-STUDIO` | High | No | **Dark mode broken:** `CreativeGovernanceStudio` wrapped in collapsed `<details>` with `background:"#fff"`, `#124d83`, `#dbe4ed`, `#64748b`; `ContentLifecyclePanel` has `#142c47`/`#ffffff` defaults |
| 18 | `collateral` | `create` | Create | BETA | `feature-tabs` (`CollateralTab`) | `features/collateral/CollateralStudio.tsx` (17), `RegulatedCollateralCheck.tsx` (64), `features/rendering/CollateralExports.tsx` (40) | `LEGACY-MIX` | Med-High | No | 3 stacked blocks; `CollateralStudio` bare `<section>` root; `RegulatedCollateralCheck` + `CollateralExports` mix `ui-card` + `ws-form`; no i18n |
| 19 | `media` | `create` | Create | BETA | `feature-tabs` (`MediaTab`) | `features/media/MediaEditor.tsx` (87), `features/rendering/MediaRenders.tsx` (29) | `LEGACY-MIX` | Med | No | `MediaEditor` bare `<section>` root + raw `border:"1px solid currentColor"` outline box; no i18n |
| 20 | `motion` | `create` | Create | BETA | `feature-tabs` | `features/motion/MotionStudio.tsx` (180) | `UI-CLEAN` | Med-High | Yes | Single `ui-card`, good step indicator (`MOTION_STEPS`), verbose 3-sentence intro; unlabelled `<input type="file">` in `TrackUpload` |
| 21 | `templates` | `create` | Create | BETA | `feature-tabs` | `features/templates/TemplateLibrary.tsx` (48) | `LEGACY-MIX` | Med | No | Bare `<section>` root, inline forms on every template card, no i18n |
| 22 | `localization` | `create` | Create | BETA | `feature-tabs` | `features/localization/LocalizationRelease.tsx` (7) → `ContentLifecyclePanel.tsx` (101) + `TranslationMemory.tsx` (37) | `LEGACY-MIX` | Med | No | Bare `<section>` root, shares `ContentLifecyclePanel` with `creative`, no i18n |
| 23 | `ugc` | `create` | Create | BETA | `feature-tabs` (`UgcTab`) | `features/ugc/UgcRights.tsx` (15), `RightsAcquisition.tsx` (40), `AdvocacyProgrammes.tsx` (49), `features/rendering/RightsUsage.tsx` (46) | `LEGACY-MIX` | Med-High | No | 4 stacked modules without sub-tabs; bare `<section>` root; no i18n |
| 24 | `compliance` | `create` | Create | BETA | `feature-tabs` | `features/compliance/RegulatedReview.tsx` (118), `MlrRounds.tsx` (83) | `LEGACY-MIX` | High | No | Has 4 sub-tabs (good!), but uses `ws-form`, hardcoded `#9b1c1c`, `OUTCOME_STYLE` light-only hex (`#e6f4ea`/`#fdecea`/`#fff4e5`), `marginLeft:6`, `marginRight:8`, `paddingLeft:16` (RTL issues), `.sr-only` class (not defined in CSS!) |
| 25 | `journey` | `create` | Create | SIMULATION | `feature-tabs` | `features/campaigns/JourneyWorkspace.tsx` (19), `app/offline-campaign-journey-studio.tsx` (727), `persistent-layered-design-studio.tsx` (144), `synthetic-channel-plan-studio.tsx` (33) | `HARDCODED-STUDIO` | High | No | **Dark mode broken:** 41 hardcoded hex colors across 3 legacy studios, 73 inline style objects, 6 RTL physical props. **Tested by `marketing-journey.pw.ts` via `/`!** |
| 26 | `trends` | `create` | Intelligence | BETA | `feature-tabs` | `features/trends/TrendsCompetitors.tsx` (69), `TrendReviewQueue.tsx` (47), `TrendBaselines.tsx` (18) | `LEGACY-MIX` | Med | No | `ws-form` wrapper, hardcoded `#9b1c1c`, 4 stacked sections, no i18n |
| 27 | `approvals` | `ship` | Create | LIVE | `feature-tabs` (`ApprovalsTab`) | `features/approvals/ApprovalsInbox.tsx` (145), `features/organization/ApprovalCover.tsx` (30) | `UI-CLEAN` | Low-Med | Yes | Clean `ui-page` + `ui-list`, good keyboard focus management; `ApprovalCover` is bare `<section>` with unstyled `<form>` |
| 28 | `social` | `ship` | Publish | SIMULATION | `feature-tabs` | `features/social/SocialPublishing.tsx` (383) — **also embeds `EditorialCalendarStudio` (80) & `SocialDiscussionTriageLab` (203)** | `LEGACY-MIX` | High | Partial | Wrapped in `<details className="ui-card" open>`, 8 nested R2/R2E-C/R2F/R2F-C/R2F-D lab cards, verbose disclaimers, **duplicates `calendar` & `community` tabs at bottom!** |
| 29 | `community` | `ship` | Publish | SIMULATION | `feature-tabs` | `features/campaigns/CommunityWorkspace.tsx` (14), `app/social-discussion-triage-lab.tsx` (203) | `HARDCODED-STUDIO` | High | No | **Dark mode broken:** 12 hardcoded hex (`#124d83`, `#475569`, `#cbd5e1`, `#fff`, `#991b1b`, `#92400e`), `marginLeft:8` RTL bug; manual brandId text input instead of selector |
| 30 | `email` | `ship` | Publish | SIMULATION | `tab-content` | `app/synthetic-email-studio.tsx` (324), `features/education/EducationJourneys.tsx` (13), `features/loyalty/LoyaltyLedger.tsx` (19) | `LEGACY-MIX` | High | Partial | `SyntheticEmailStudio` is collapsed `<details>` by default (!), 4 `align="left"` RTL issues, embeds Loyalty section duplicating `LoyaltyLedger`; `EducationJourneys` uses unstyled `.ws-panel` |
| 31 | `ads` | `ship` | Publish | SIMULATION | `feature-tabs` | `features/ads/AdvertisingMonitor.tsx` (21) | `UNSTYLED-WS-PANEL` | Med | Partial | Uses undefined `.ws-panel`; fixture KPIs rendered as raw `<p>` text instead of stat cards |
| 32 | `web` | `ship` | Publish | SIMULATION | `feature-tabs` | `features/web/WebsiteMaintenance.tsx` (12) | `UNSTYLED-WS-PANEL` | Low-Med | No | Uses undefined `.ws-panel`; bare `<article>` list; no i18n |
| 33 | `leads` | `ship` | Publish | SIMULATION | `feature-tabs` | `features/leads/LeadsPipeline.tsx` (26) | `UNSTYLED-WS-PANEL` | Med | No | Uses undefined `.ws-panel`; bare `<article>` list with inline stage forms; no i18n |
| 34 | `performance` | `measure` | Measure | INTERNAL | `tab-content` | `app/performance-console.tsx` (204) + 4 sub-studios: `offline-revenue-scenario-studio.tsx` (119), `synthetic-pricing-studio.tsx` (41), `synthetic-conversion-lab.tsx` (295), `synthetic-experiment-studio.tsx` (65) | `HARDCODED-STUDIO` | High | No | **Dark mode broken:** 62 hardcoded hex colors across 5 files (`#f8fafc`, `#fff`, `#124d83`, `#cbd5e1`), `textAlign:"right"` / `align="left"` RTL bugs; **entire component duplicated inside `operations`**! |
| 35 | `reports` | `measure` | Measure | INTERNAL | `feature-tabs` | `features/reports/ReportsCenter.tsx` (103), `WorkspaceUsageReport.tsx` (32) | `LEGACY-MIX` | Med | Partial | Hardcoded `#124d83` Run button, `#b91c1c` error, `align="left"` RTL bug on `<th>`; `WorkspaceUsageReport` has no i18n |
| 36 | `readiness` | `measure` | Measure | LIVE | `tab-content` | `app/campaign-readiness-board.tsx` (221) | `HARDCODED-STUDIO` | High | No | **Dark mode broken:** 22 hardcoded hex colors (`#fff`, `#f8fafc`, `#124d83`, `#dce5ed`, `#fca5a5`, `#e2e8f0`), 30 inline style objects; manual "Refresh" required to load anything |
| 37 | `market-intelligence` | `measure` | Intelligence | LIVE | `tab-content` | `app/market-intelligence-studio.tsx` (242) | `HARDCODED-STUDIO` | High | No | **Dark mode broken:** 17 hardcoded hex (`#fff`, `#124d83`, `#dbe4ed`, `#cbd5e1`, `#475569`), 40 inline styles; manual "Refresh" click required to load; very verbose disclaimers |
| 38 | `agents` | `govern` | Intelligence | LIVE | `feature-tabs` (`AgentsTab`) | `features/wiring/BrainWiring.tsx` (39), `BrainRuns.tsx` (47), `features/studio/TeamBuilder.tsx` (62), `features/organization/AgentSla.tsx` (28) | `LEGACY-MIX` | Med | Partial | 4 stacked panels; `BrainWiring` uses `ws-form` + `#9b1c1c`; `AgentSla` bare `<section>` (also shown in Dashboards `ai-usage` view). **K5-5 asserts `/AI agents and brains/` heading!** |
| 39 | `workforce` | `govern` | Intelligence | BETA | `feature-tabs` | `features/workforce/AiWorkforce.tsx` (58), `RuntimeStudio.tsx` (97) | `UNSTYLED-WS-PANEL` | High | No | `AiWorkforce` uses undefined `.ws-panel` + 5 uncarded subsections (Profiles, Conversations, Supervision, Runtime, Sim Performance) + `RuntimeStudio`; no i18n |
| 40 | `knowledge` | `govern` | Intelligence | LIVE | `tab-content` | `features/knowledge-docs/KnowledgeDocuments.tsx` (14), `features/knowledge/DocumentVault.tsx` (46) + `KnowledgeStudio.tsx` (53), `features/knowledge-docs/KnowledgeConflicts.tsx` (24), `app/knowledge-fabric-studio.tsx` (261), `app/memory-graph-studio.tsx` (277) | `HARDCODED-STUDIO` | High | No | **6 massive stacked panels (675 lines!)** combining unstyled `.ws-panel` + `alpha-card` + 2 hardcoded white studios (44 hex colors, 78 inline styles, 8 `align="left"` RTL bugs); raw `<pre>JSON</pre>` dumps |
| 41 | `workflows` | `govern` | Intelligence | SIMULATION | `feature-tabs` | `features/studio/WorkflowStudio.tsx` (180), `WorkflowCanvas.tsx` (68), `StudioParts.tsx` (55) | `LEGACY-MIX` | High | No | Bare `<section>` root, `ws-form`, `WorkflowCanvas` has 10 hardcoded hex (`#fff`, `#0f172a`, `#cbd5e1`, `#2563eb`, `#475569`) breaking dark mode |
| 42 | `blueprints` | `govern` | Intelligence | SIMULATION | `feature-tabs` | `features/studio/BlueprintStudio.tsx` (74), `SignedKitPackages.tsx` (95), `StudioParts.tsx` (55) | `LEGACY-MIX` | Med-High | No | Bare `<section>` root, `ws-form` + `alpha-card`, no i18n |
| 43 | `users` | `govern` | Admin | LIVE | `feature-tabs` (`UsersAndRoles`) | `features/admin-access/UsersAdmin.tsx` (46), `features/organization/OrgStructure.tsx` (53), `features/admin-access/RolesAdmin.tsx` (32) | `UI-CLEAN` | Med | Yes | Wrapped in `<div className="ws-form">` in `feature-tabs.tsx:64` which collides with `ui-form-stack`/`ui-card` rules! `OrgStructure` bare `<section>` with `marginTop:16` |
| 44 | `rules` | `govern` | Admin | LIVE | `feature-tabs` (`ApprovalRules`) | `features/admin-access/RulesAdmin.tsx` (39) | `UI-CLEAN` | Med | Yes | Wrapped in `<div className="ws-form">` in `feature-tabs.tsx:113` colliding with `ui-page`/`ui-card`; clean sentence builder + live preview |
| 45 | `settings` | `govern` | Admin | LIVE | `feature-tabs` (`SettingsTab`) | `features/settings/SettingsCenter.tsx` (38), `BusinessCalendar.tsx` (50), `SubscriptionSeats.tsx` (95), `PortableTenantArchive.tsx` (42) | `LEGACY-MIX` | Med | Partial | `SettingsCenter` clean `ui-page` + i18n, but `BusinessCalendar`, `SubscriptionSeats`, `PortableTenantArchive` are `alpha-card` with no i18n & verbose descriptions. **K5-1 asserts `/Settings center/`!** |
| 46 | `integrations` | `govern` | Admin | SIMULATION | `tab-content` | `features/settings/IntegrationsOverview.tsx` (20), `features/integrations/ConnectionsCenter.tsx` (24), `LiveConnectorsCard.tsx` (18), `app/integration-governance-studio.tsx` (172) | `HARDCODED-STUDIO` | High | Partial | **`LiveConnectorsCard` rendered TWICE** (once in `IntegrationsOverview`, once in `ConnectionsCenter`)! `IntegrationGovernanceStudio` collapsed `<details>` with 16 hardcoded hex (`#fff`, `#145287`, `#a11b30`) |
| 47 | `tab-management` | `govern` | Admin | LIVE | `tab-content` | `app/app/tab-management.tsx` (54) | `LEGACY-MIX` | Med | No | Groups by old 8 `GROUP_ORDER` instead of 6 journeys! `align="left"`/`marginLeft:6` RTL bugs, inline styles, no i18n |
| 48 | `configuration` | `govern` | Admin | BETA | `feature-tabs` (`ConfigurationTab`) | `features/configuration/ConfigurationCenter.tsx` (170), `KitLifecycle.tsx` (29), `ImportWizard.tsx` (49), `features/configuration-k10/ConfigReleaseControls.tsx` (42), `CustomFieldValues.tsx` (43) | `LEGACY-MIX` | High | No | **5 massive stacked panels (333 lines)** on one scroll without sub-tabs; bare `<section>` root; `marginTop:16`, no i18n |
| 49 | `audit` | `govern` | Admin | LIVE | `feature-tabs` | `features/settings/AuditViewer.tsx` (14) | `LEGACY-MIX` | Low | No | Bare `<section>` + unstyled `<form>` with raw lowercase field labels (`from`, `to`, `actor`, `type`) and unstyled buttons! **K5-1 asserts `/Audit activity/`!** |
| 50 | `operations` | `govern` | Operate | LIVE | `tab-content` | `app/operations-console.tsx` (245) — **also embeds `PerformanceConsole` (204) + its 4 sub-studios!** | `HARDCODED-STUDIO` | High | No | **Worst dark-mode/RTL offender:** 36 hardcoded hex (`#fff`, `#f8fafc`, `#124d83`, `#fff8f8`, `#fffcf4`, `#a12b2b`), 72 inline styles, 8 RTL bugs (`borderLeft`, `marginLeft`, `textAlign:"left"`); **duplicates `performance`, `brand` master, and `knowledge` intake!** |
| 51 | `quality` | `govern` | Operate | BETA | `feature-tabs` | `features/quality/QualitySafety.tsx` (79), `QualityDepth.tsx` (52), `ReconciliationSchedules.tsx` (48), `ReconciliationSources.tsx` (13) | `LEGACY-MIX` | High | No | `ws-form`, hardcoded `#9b1c1c` + `SEV` hex (`#52667b`, `#8a4b00`, `#b3261e`, `#7f1d1d`), 8 stacked sections without sub-tabs, no i18n |
| 52 | `acceptance` | `govern` | Operate | LIVE | `tab-content` (`ReleaseAcceptanceView`) | `app/app/tab-content.tsx:34-64` (31) | `SANCTUARY` | Low | No | Already uses `sanc-kpi-grid`, `sanc-split-equal`, `sanc-step-tag`; `defaultEnabled: false`; English-only |

---

## Per-Journey Detailed Breakdown

### Journey 01 — Today (`today`, Tone: Emerald, 5 Tabs)

1. **`home`** — `apps/web/src/app/app/home-tab.tsx` (141 lines)
   - **Export/Mount:** `default function HomeTab({session, layout}: {session: ResolvedSession; layout: TabLayout})` mounted via `tab-content.tsx:71`.
   - **Styling:** `SANCTUARY` — `sanc-hero`, `sanc-display`, `sanc-kpi-grid`, `sanc-kpi`, `sanc-stepper`, `sanc-step-card`, `sanc-split`, `sanc-step-tag`.
   - **Copy Verbosity:** Low (already tightened).
   - **Functional Surface:** `GET /api/marketing/brief/daily`, `GET /api/marketing/calendar/observances` (next 21 days); 3 KPI cards, 6-step lifecycle stepper, today's priorities queue, quick jump grid, upcoming moments list.
   - **Issues:** Literal `→` arrow in link text (`home-tab.tsx:128`) does not flip in RTL; `quick.map` uses `t.label` without `ar ? t.labelAr : t.label` (`home-tab.tsx:118`) and `j.label` instead of `j.labelAr` (`home-tab.tsx:119`).

2. **`dashboards`** — `apps/web/src/features/dashboards/DashboardsHome.tsx` (362 lines) + `charts.tsx` (106 lines)
   - **Export/Mount:** Named export `DashboardsHome` via `features/dashboards/index.ts`, mounted via `feature-tabs.tsx:129`.
   - **Styling:** `SANCTUARY` — `sanc-dash-nav`, `sanc-dash-tab`, `sanc-filter-bar`, `sanc-kpi-grid`, `sanc-kpi`, `sanc-split`, `sanc-split-equal`, `sanc-bars`, `sanc-ring-wrap`, `sanc-connector-grid`, SVG `BarChart`, `LineChart`, `Sparkline`, `RingGauge`, `StackedBudgetBar`.
   - **Copy Verbosity:** Low.
   - **Functional Surface:** 8 views (`executive`, `campaigns`, `budget`, `approvals`, `operations`, `ai-usage`, `channels`, `custom-kpis`) + custom user/shared layouts. Calls `dashboards/layouts`, `dashboards/layouts[/shared]` (POST), `dashboards/<source>`, `campaigns/portfolio`, `integrations/live-connectors`, `agents/sla?days=30`. Honest-status badges: `Simulated`, `Original currency`, `Switched off` / `External effects on`.
   - **Issues:** `charts.tsx` has un-translated `"No data"`, `"Label"`, `"Value"`; `→` literal arrows at lines 275, 299, 338; heavy inline flex styles (37 `style={{` in `DashboardsHome.tsx`).

3. **`inbox`** — `NotificationsInbox.tsx` (107 lines) + `MySessions.tsx` (19 lines)
   - **Export/Mount:** Composed in `feature-tabs.tsx:109-111` (`InboxTab`).
   - **Styling:** `UI-CLEAN` for `NotificationsInbox` (`ui-page`, `ui-page-head`, `ui-list`, `ui-list-item`, `ui-badge`); bare unstyled `<section style={{marginTop:16}}>` with raw `<ul>` in `MySessions`.
   - **Copy Verbosity:** Low-Med. Verbose lead (`NotificationsInbox.tsx:61`: `"· updates from approvals, AI runs, incidents, marketing moments and scheduled reports"`), hint (`:72`).
   - **Functional Surface:** `GET notifications`, `POST notifications/read`, `GET/POST notifications/preferences`, `GET me/sessions`, `POST me/sessions/:id/revoke`. Day-grouped list, unread filter, collapsible preferences fieldset with daily brief UTC hour selector, active sessions revocation.
   - **Issues:** `MySessions` lacks card styling & `ui-btn` class; `NotificationsInbox` severity badges all render identical neutral `.ui-badge` instead of tone-colored pills (ignores `SEVERITY_STYLE` tone); `InboxTab` fragment `<><NotificationsInbox/><MySessions/></>` loses `ui-page` gap between them.

4. **`tasks`** — `WorkHome.tsx` (36), `BriefIntake.tsx` (50), `WorkDepth.tsx` (54), `WorkRollover.tsx` (48), `X1Fields.tsx` (46) + `OwnerRecordFields.tsx`
   - **Export/Mount:** `default function WorkHome({session})` via `feature-tabs.tsx:144`.
   - **Styling:** `LEGACY-MIX`. Bare `<section>` root, 6+ `alpha-card` blocks stacked vertically, 6-column Kanban board using raw inline `gridTemplateColumns:"repeat(auto-fit,minmax(240px,1fr))"`. `BriefIntake` uses `ws-form`, hardcoded `#9b1c1c`, `#cbd5e1`, `marginLeft:4`.
   - **Copy Verbosity:** High. Long dense forms exposed directly (Service catalog, Create team task with 11 fields, Weekly capacity, Rollover, Recurring rules, Request delivery, Gate reassignment).
   - **Functional Surface:** `GET/POST work`, `work/weekly-plan`, `work/requests`, `work/requests/intake`, `work/requests/:id/triage`, `work/catalog`, `work/tasks`, `work/tasks/:id/edit`, `work/tasks/:id/transition`, `work/tasks/:id/decide`, `work/capacity`, `work/recurrence`, `work/recurrence/:id/action`, `work/requests/:id/delivery`, `work/gates/:id/reassign`.
   - **Issues:** Severe visual overload — needs sub-tabs (`My Board`, `Requests & Briefs`, `Capacity & Planning`, `Recurring & SLA`); no i18n; `BriefIntake` RTL `marginLeft:4` and hardcoded error red `#9b1c1c`; unclassed buttons (`Triage to task`, `Show team board`, `Generate due occurrences`).

5. **`support`** — `SupportDesk.tsx` (23) + `SupportDepth.tsx` (28)
   - **Export/Mount:** Composed in `feature-tabs.tsx:82-84` (`SupportTab`).
   - **Styling:** `UI-CLEAN` (`ui-page`, `ui-card`, `ui-empty`, `ui-btn`).
   - **Copy Verbosity:** Med (`SupportDesk.tsx:18,21` privacy-safe diagnostic hint).
   - **Functional Surface:** `GET/POST support`, `POST support/:id/action` (ASSIGN/RESOLVE/ACKNOWLEDGE/REOPEN), `GET support/:id/diagnostics`, `POST support/:id/sla-exception` (PAUSE/RESUME/EXTEND). Contextual `?from=<tab>` guide + task guides catalog.
   - **Issues:** `SupportDepth.tsx:15` renders `<p role="alert">Support manager permission required.</p>` as a bright red alert banner for regular users with `support:view`! Should return `null` when `!allowed`. Fragment root loses `ui-page` vertical spacing.

---

### Journey 02 — Strategy & Plan (`plan`, Tone: Ochre, 9 Tabs)

6. **`company`** — `CompanySetup.tsx` (122) + `ContextImportPanel.tsx` (67) + `AgencyClients.tsx` (35)
   - **Export/Mount:** Composed in `feature-tabs.tsx:101-103` (`CompanyTab`).
   - **Styling:** `LEGACY-MIX`. Root `<div className="ws-form">` with 7 `<section>` blocks; inline `minWidth:"min(100%,520px)"` overrides; `AgencyClients` is bare `<section style={{marginTop:16}}>`.
   - **Copy Verbosity:** Med.
   - **Functional Surface:** `GET/POST company/context`, `POST company/context/:id/submit`, `POST company/context/:id/decide` (maker≠checker + ConfirmDialog), `GET company/context/review-dates`, `POST company/context/import/preview`, `POST company/context/import/save`, `GET tenancy/agency-clients`, `POST tenancy/agency-clients/:id/accept`, `GET tenancy/clients/:c/brands/:b/campaigns`.
   - **Issues:** **CRITICAL K5-PILOT COMPATIBILITY:** `k5-pilot-onboarding.pw.ts` asserts exact heading `h2 "Company setup"`, labels `"Company name"` & `"What you do"`, buttons `"Save draft"`, `"Submit for approval"`, `/^Approve version \d+$/`, and status texts `"Draft saved."`, `"Sent for approval."`, `"Approved. Agents now use this version."`! `ws-form` inline-block labels look cramped vs `ui-form-grid`. Multi-select `<select multiple size={6}>` for Industries/Channels/Regimes is awkward UX.

7. **`campaigns`** — `CampaignsBoard.tsx` (115) + `CampaignPhase.tsx` (24)
   - **Export/Mount:** `default function CampaignsBoard({session})` via `feature-tabs.tsx:168`.
   - **Styling:** `UI-CLEAN` (`ui-page`, `ui-page-head`, `ui-stats`, `ui-board`, `ui-column`, `ui-tile`, `ui-budget-bar`, `ui-checklist`).
   - **Copy Verbosity:** Low (lead already tightened to `"Proposal to close-out."`).
   - **Functional Surface:** `GET campaigns`, `GET objectives`, `GET campaigns/portfolio`, `POST campaigns`, `POST campaigns/transition`. Search bar, collapsible create form, 5-stage Kanban board, inline budget bars, reviewed results, phase next-action & gate checklist.
   - **Issues:** Uses older `ui-stats`/`ui-stat` rather than Sanctuary `sanc-kpi-grid`/`sanc-kpi`; `ui-column` uses cool blue-grey `#eef2f8` in light mode (line 116 of `design-system.css`) which clashes slightly with Sanctuary alabaster `#FAF7F1`.

8. **`strategy`** — `StrategyWorkspace.tsx` (37) + `CampaignStrategy.tsx` (68) + `StrategyForm.tsx` (76) + `MediaFlights.tsx` (107)
   - **Export/Mount:** `default function StrategyWorkspace({session})` via `feature-tabs.tsx:169`.
   - **Styling:** `UI-CLEAN` + `ws-form` inside `CampaignStrategy`.
   - **Copy Verbosity:** Med. Lead (`StrategyWorkspace.tsx:26`): 2-sentence explanation; `CampaignStrategy.tsx:41` repeats the same description right below!
   - **Functional Surface:** `GET campaigns`, `GET campaigns/portfolio`, `POST learning/knowledge`, `GET/POST campaigns/:id/strategy`, `submit`, `decide` (ConfirmDialog). Lessons from past close-outs + structured strategy editor (Audiences, Key messages, Tactics + Media flights/placements, Scenarios, Decisions, Risks) + JSON toggle + readiness checks.
   - **Issues:** Duplicate description header between `StrategyWorkspace` and `CampaignStrategy`; **`CampaignStrategy` is also mounted at the bottom of `PlansAndBudget.tsx:43`**, duplicating the entire `strategy` tab inside `budget`! Hardcoded English strings inside `StrategyWorkspace.tsx:20,31-32`.

9. **`budget`** — `PlansAndBudget.tsx` (45) + `PlanDepth.tsx` (127) + `ProcurementDesk.tsx` (34) + `PurchaseOrderAmendments.tsx` (45) + `LaunchReadiness.tsx` (30) + `ProductPortfolio.tsx` (92) + `CampaignSettlementEvidence.tsx` (52) + `CampaignStrategy.tsx` (68)
   - **Export/Mount:** `default function PlansAndBudget({session})` via `feature-tabs.tsx:145`.
   - **Styling:** `LEGACY-MIX` — bare `<section>` root with 10+ stacked `alpha-card` blocks, inline `display:"flex"` stat rows, unclassed `<button>` elements.
   - **Copy Verbosity:** High. Overwhelming single-page wall of 8 different sub-modules (Annual Allocations, Portfolio Summary, Purchases & Quotes, Product Launches, Campaign Closeouts + Settlement Evidence, Allocation Amendments/Scenarios/FX Rates/FX Preview, Procurement Reconciliation + PO Amendments, Territorial Launch Evidence, Product Portfolio + Market Entitlements, AND duplicated Campaign Strategy!).
   - **Functional Surface:** Calls `plans`, `plans/lines`, `plans/purchases`, `launches`, `plans/closeouts`, `plans/finance-depth`, `plans/amendments`, `plans/scenarios`, `plans/exchange-rates`, `plans/fx-preview`, `launches/readiness`, `plans/portfolio`, `campaigns/:id/strategy`. Honest-status notice: no payments/ERP orders.
   - **Issues:** **Prime candidate for Sanctuary sub-tabs** (e.g., `Allocations`, `Purchases & Reconciliation`, `Scenarios & FX`, `Product Portfolio & Launches`, `Closeouts`) AND removing the duplicate `<CampaignStrategy>` mount (replace with link to `/app/strategy`). `CampaignSettlementEvidence` lacks i18n.

10. **`goals`** — `GoalsAndKpis.tsx` (16) + `KpiDepth.tsx` (46) + `QuarterlyPlanning.tsx` (85) + `CustomKpis.tsx` (79)
    - **Export/Mount:** Composed in `feature-tabs.tsx:72-74` (`GoalsTab`).
    - **Styling:** `LEGACY-MIX` — `GoalsAndKpis` bare `<section>` + `alpha-card`, `QuarterlyPlanning` `ui-page` + `ui-card`, `CustomKpis` `alpha-card` + `ws-form` + `marginTop:16`.
    - **Copy Verbosity:** Med-High (`CustomKpis.tsx:33-34` verbose subtitle; 4 full sections stacked vertically).
    - **Functional Surface:** `GET/POST goals`, `goals/kpis`, `goals/kpis/:id/observe`, `goals/kpis/:id/corrective`, `goals/history`, `goals/rollup`, `goals/monthly-review`, `objectives/quarterly`, `objectives`, `objectives/quarterly/rollover`, `objectives/:id/review`, `kpis/custom`, `kpis/custom/:id/history|submit|decide|retire`.
    - **Issues:** Anchor `#quarterly-objectives` is linked from `CampaignsBoard.tsx:90` and `GoalsAndKpis.tsx:14` — must remain reachable! Needs Sanctuary sub-tabs (`Objectives & Quarterly`, `KPI Targets & Reviews`, `Custom KPIs`). `CustomKpis` has zero i18n and raw `<button>` without `.ui-btn`.

11. **`calendar`** — `CalendarWorkspace.tsx` (22) + `app/editorial-calendar-studio.tsx` (80) + `app/observance-calendar-studio.tsx` (127)
    - **Export/Mount:** `default function CalendarWorkspace({session})` via `feature-tabs.tsx:171`. (**Dead code:** `tab-content.tsx:73` `case "calendar"` is unreachable.)
    - **Styling:** `HARDCODED-STUDIO` — Wrapper uses `ui-page` + `ui-chips` tablist, but BOTH children use raw inline light-mode styles (`#124d83` blue buttons, `background:"white"`, `#cbd5e1` borders, `#f1f5f9` / `#fef3c7` badges, `#475569` text, `SENSITIVITY_COLOR` hardcoded hex).
    - **Copy Verbosity:** High (`editorial-calendar-studio.tsx:50,76` and `observance-calendar-studio.tsx:70` have 3-sentence legalistic paragraphs).
    - **Functional Surface:** `GET publications/editorial-calendar/brands`, `GET publications/editorial-calendar`, `POST publications/reschedules`, `POST publications/reschedules/propose`, `GET calendar/industry-packs`, `GET calendar/observances`, `GET calendar/observances/ics`, CSV export, links to `/app/content?plan=...`.
    - **Issues:** **Dark mode broken** in both child studios; `editorial-calendar-studio.tsx:70` has `marginLeft:8` RTL bug; `observance-calendar-studio.tsx:116` has literal `→` arrow; `ObservanceCalendarStudio` does not auto-load on mount (requires clicking Search).

12. **`events`** — `EventsHome.tsx` (42) + `HandoffPanel.tsx` (49) + `X2Fields.tsx` (23) + `OwnerRecordFields.tsx`
    - **Export/Mount:** `default function EventsHome({session})` via `feature-tabs.tsx:148`.
    - **Styling:** `LEGACY-MIX` — bare `<section>`, `alpha-card` blocks, raw `<fieldset>` inside `<details>`.
    - **Copy Verbosity:** High — 5 distinct workflows stacked vertically (New Event form with 14 fields, Event cards with embedded Checklist/Vendors/Synthetic Registration/Manual Outcomes, Creator Partnerships, Internal Communications, Operational Handoffs).
    - **Functional Surface:** `events`, `events/:id/transition|schedule|vendors|registrations|outcomes`, `events/vendors/:id/*`, `events/registrations/:id/action`, `creators/*`, `internal-comms/*`, `events/handoffs/*`. Honest-status notice: synthetic `.test`/`.invalid` addresses only.
    - **Issues:** Needs Sanctuary sub-tabs (`Events`, `Creator Partnerships`, `Internal Comms`, `Handoffs`) and modal/collapsible "New event" drawer; `HandoffPanel` lacks i18n and has unclassed `<button>`.

13. **`field`** — `FieldMarketing.tsx` (25) + `SupplierInvoiceLinks.tsx` (37) + `HandoffPanel.tsx` (49)
    - **Export/Mount:** `default function FieldMarketing({session})` via `feature-tabs.tsx:149`.
    - **Styling:** `LEGACY-MIX` — bare `<section>`, 5 dense `alpha-card` blocks.
    - **Copy Verbosity:** High (`FieldMarketing.tsx:16`, plus forms always expanded inside every placement, stock item, recall, and co-funding claim!).
    - **Functional Surface:** `field`, `field/placements/*`, `field/stock/*`, `field/recalls/:id/acknowledge`, `field/trade`, `field/cofund/*`, `field/cofund/:id/invoices`, `field/handoffs/*`. Honest-status notice: manual evidence/inventory only.
    - **Issues:** Needs Sanctuary sub-tabs (`Offline Placements`, `Inventory & Recalls`, `Trade Observations`, `Co-Funding`, `Handoffs`) and collapsible creation/action forms.

14. **`engagements`** — `ProfessionalEngagement.tsx` (22) + `HandoffPanel.tsx` (49) + `OwnerRecordFields.tsx`
    - **Export/Mount:** `default function ProfessionalEngagement({session})` via `feature-tabs.tsx:150`.
    - **Styling:** `LEGACY-MIX` — bare `<section>` + `alpha-card`.
    - **Copy Verbosity:** Med (`ProfessionalEngagement.tsx:16`).
    - **Functional Surface:** `engagements`, `engagements/:id/submit|decide|contract|delivery`, `engagements/disclosure` (CSV download), `engagements/handoffs/*`, `engagements/transparency-summary`.
    - **Issues:** Zero i18n (`usePilotMessages` not imported); creation form always open above list.

---

### Journey 03 — Create & Review (`create`, Tone: Teal, 12 Tabs)

15. **`brand`** — `BrandVoice.tsx` (90) + `VoiceEvidencePanel.tsx` (44) + `BrandClaimPolicy.tsx` (85)
    - **Export/Mount:** `default function BrandVoice({session})` via `feature-tabs.tsx:134`.
    - **Styling:** `LEGACY-MIX` — `ws-form`, inline `minWidth`, swatch `#ccd` border, `BrandClaimPolicy` uses `#075985` default color string.
    - **Copy Verbosity:** Med-High (7 sections stacked: Header, Character sliders, Words/Examples, Brand Builder, Try-It Scorer, Approval actions, VoiceEvidencePanel, BrandClaimPolicy).
    - **Functional Surface:** `brand-voice`, `brand-voice/score`, `brand-voice/foundation`, `brand-voice/:id/submit|decide`, `brand-voice/guidelines`, `brand-voice/examples/*`, `brand-voice/term-proposal`, `brand/policies/*`, `compliance/branded-claims/*`.
    - **Issues:** Needs Sanctuary sub-tabs (`Voice & Tone`, `Brand Foundation`, `Guidelines & Examples`, `Policies & Claims`); unclassed buttons inside `VoiceEvidencePanel` and `BrandClaimPolicy`; K5-5 asserts `/Brand & voice/` heading.

16. **`content`** — `ContentStudio.tsx` (156) + `CopyVariants.tsx` (32)
    - **Export/Mount:** Composed in `feature-tabs.tsx:76-78` (`ContentTab`).
    - **Styling:** `UI-CLEAN` — `ContentStudio` uses `alpha-card`, `ui-card`, `ui-subgrid`, `ui-list`, `ui-chip`, `ui-stage-*`; `CopyVariants` bare `<section>` below.
    - **Copy Verbosity:** Med (`ContentStudio.tsx:86,151`; `CopyVariants.tsx:14`).
    - **Functional Surface:** `ai/status`, `drafts`, `drafts/generate`, `calendar/plan-proposals` (via `?plan=` query param from Calendar!), `drafts/:id/revise`, `drafts/:id/archive`, clipboard copy; `copy-variants`, `copy-variants/:id/action`.
    - **Issues:** `.ws-content-grid` in `ContentStudio.tsx:113` has NO desktop grid CSS rule (only `@media(max-width:720px)` in `globals.css:14`!), so the drafts list and editor render stacked instead of split-pane! `ContentStudio` has partial i18n (many labels/buttons remain hardcoded English).

17. **`creative`** — `app/creative-governance-studio.tsx` (268) + `RepurposingBoard.tsx` (7) → `ContentLifecyclePanel.tsx` (101) + `ContentSeriesPlans.tsx` (39)
    - **Export/Mount:** Mounted in `tab-content.tsx:74` inside `<div className="ui-page">`.
    - **Styling:** `HARDCODED-STUDIO` + `LEGACY-MIX`. `CreativeGovernanceStudio` is wrapped in a **collapsed `<details>`** with `background:"#fff"`, `#124d83` buttons, `#dbe4ed`/`#e2e8f0`/`#cbd5e1` borders, `#0f172a`/`#64748b` text!
    - **Copy Verbosity:** High (`creative-governance-studio.tsx:112-115,185,197,219-220,238-242`).
    - **Functional Surface:** `assets`, `tenancy/brands`, `assets/:id`, `assets/:id/revisions`, `assets/revisions/:id/layered-preview|offline-preview|rights-review|submit-approval`, `media/evidence/:id/verify-offline`, `assets/approvals/:id`; `repurposing/*`, `repurposing/source/:id/withdraw`, `repurposing/series/*`.
    - **Issues:** **Dark mode completely broken** in `CreativeGovernanceStudio`; starts collapsed as `<details>` (user sees only a summary line + Repurposing below!); `CreativeGovernanceStudio` calls raw `fetch()` instead of `apiJson()` and checks legacy `identity.role` instead of fine permissions; no i18n.

18. **`collateral`** — `CollateralStudio.tsx` (17) + `RegulatedCollateralCheck.tsx` (64) + `CollateralExports.tsx` (40)
    - **Export/Mount:** Composed in `feature-tabs.tsx:97-99` (`CollateralTab`).
    - **Styling:** `LEGACY-MIX` — bare `<section>` + `alpha-card` in `CollateralStudio`, `ui-card` + `ws-form` in `RegulatedCollateralCheck` & `CollateralExports`.
    - **Copy Verbosity:** Med-High (`CollateralStudio.tsx:13`, `RegulatedCollateralCheck.tsx:34,59`, `CollateralExports.tsx:25-26`).
    - **Functional Surface:** `collateral`, `collateral/:id/submit|decide|render`, `collateral/:id/compliance-check`, `renders`, `renders/:id` (PDF/PPTX download).
    - **Issues:** 3 stacked sections need Sanctuary sub-tabs (`Studio & Drafts`, `Regulated Check`, `Exports`); no i18n; unclassed buttons in `RegulatedCollateralCheck` & `CollateralExports`.

19. **`media`** — `MediaEditor.tsx` (87) + `MediaRenders.tsx` (29)
    - **Export/Mount:** Composed in `feature-tabs.tsx:86-88` (`MediaTab`).
    - **Styling:** `LEGACY-MIX` — bare `<section>` in `MediaEditor`, `ui-card` in `MediaRenders`; raw inline outline box `style={{maxWidth:250,border:"1px solid currentColor",aspectRatio:...}}`.
    - **Copy Verbosity:** Med (`MediaRenders.tsx:22-23`).
    - **Functional Surface:** `media/edit-proposals`, `media/edit-proposals/:id/cancel`, `media/edit-proposals/:id/render`.
    - **Issues:** Both components fetch `media/edit-proposals` independently; raw `<ul>` lists; no i18n; unclassed buttons.

20. **`motion`** — `MotionStudio.tsx` (180)
    - **Export/Mount:** `default function MotionStudio({session})` via `feature-tabs.tsx:126`.
    - **Styling:** `UI-CLEAN` — `ui-card`, `ui-fieldset`, `ui-actions`, `ui-btn`, `ui-badge`; mixes `ws-form` on project picker row.
    - **Copy Verbosity:** Med-High (`MotionStudio.tsx:60-62` 3-sentence intro; `:171` music upload instructions).
    - **Functional Surface:** `motion`, `motion/projects`, `motion/projects/:id/compile|submit|decide|render|captions/:loc.:fmt`, `renders/:id` (video preview/download), `motion/tracks` (audio upload). Polls every 4s while render active.
    - **Issues:** Unlabelled `<input type="file">` and `<select>` in `TrackUpload`; `<table>` for translations lacks `.ui-table-wrap`; mixed i18n coverage.

21. **`templates`** — `TemplateLibrary.tsx` (48)
    - **Export/Mount:** `default function TemplateLibrary({session})` via `feature-tabs.tsx:166`.
    - **Styling:** `LEGACY-MIX` — bare `<section>`, `alpha-card` per item, raw forms always visible on each card.
    - **Copy Verbosity:** Med (`TemplateLibrary.tsx:16`).
    - **Functional Surface:** `templates`, `templates/:id/action` (SUBMIT, DECIDE, REUSE, RETIRE).
    - **Issues:** No i18n; creation form always expanded; Reuse + Retire forms rendered simultaneously on every approved template card.

22. **`localization`** — `LocalizationRelease.tsx` (7) → `ContentLifecyclePanel.tsx` (101) + `TranslationMemory.tsx` (37)
    - **Export/Mount:** `default function LocalizationRelease({session})` via `feature-tabs.tsx:165`.
    - **Styling:** `LEGACY-MIX` — bare `<section>`, `alpha-card`, shared `ContentLifecyclePanel` (also used by `creative`).
    - **Copy Verbosity:** Med (`ContentLifecyclePanel.tsx:40-41`).
    - **Functional Surface:** `localization`, `localization/:id/action`, `localization/memory`, `localization/memory/:id`, `products`.
    - **Issues:** No i18n; `ContentLifecyclePanel` renders 16-field derivative creation form always open above items; text/background color defaults `#142c47`/`#ffffff` are plain text inputs rather than color pickers.

23. **`ugc`** — `UgcRights.tsx` (15) + `RightsAcquisition.tsx` (40) + `AdvocacyProgrammes.tsx` (49) + `RightsUsage.tsx` (46)
    - **Export/Mount:** Composed in `feature-tabs.tsx:89-91` (`UgcTab`).
    - **Styling:** `LEGACY-MIX` — bare `<section>` + `alpha-card` + `ui-card` + `ws-form`.
    - **Copy Verbosity:** Med-High (4 separate sections stacked without sub-tabs).
    - **Functional Surface:** `ugc`, `ugc/:id/grant|submit|decide|withdraw|where-used|attach`, `ugc/expiry-sweep`, `ugc/acquisitions/*`, `ugc/advocacy/*`, `repurposing`.
    - **Issues:** Needs Sanctuary sub-tabs (`Rights Library`, `Where Used`, `Acquisitions`, `Employee Advocacy`); no i18n; `RightsUsage` has unclassed buttons and raw `<ul>`.

24. **`compliance`** — `RegulatedReview.tsx` (118) + `MlrRounds.tsx` (83)
    - **Export/Mount:** `default function RegulatedReview({session})` via `feature-tabs.tsx:135`.
    - **Styling:** `LEGACY-MIX` — `ws-form`, has 4 sub-tabs (Materials, Claim references, Rulebooks, Regulator submissions), but uses hardcoded `#9b1c1c`, `OUTCOME_STYLE` light-only hex badges (`#e6f4ea`, `#fdecea`, `#fff4e5` from `lib/k6.ts:29-30`), inline `marginLeft:6`, `marginRight:8`, `paddingLeft:16`.
    - **Copy Verbosity:** High (`RegulatedReview.tsx:41,90,104`; `MlrRounds.tsx:28,63`).
    - **Functional Surface:** `compliance/materials/*`, `compliance/claims/*`, `compliance/rulebooks/*`, `compliance/sweep`, `compliance/materials/:id/annotations`, `compliance/annotations/:id/action`, `compliance/submissions/*`. Uses `ConfirmDialog`.
    - **Issues:** **Dark mode broken on check badges** (`OUTCOME_STYLE` light hex + `#9b1c1c`); **RTL bugs** (`marginLeft:6`, `marginRight:8`, `paddingLeft:16`); uses `.sr-only` (`RegulatedReview.tsx:97`) which is NOT defined in CSS; no i18n; K5-5 asserts `/Regulated review/`.

25. **`journey`** — `JourneyWorkspace.tsx` (19) + `app/offline-campaign-journey-studio.tsx` (727) + `persistent-layered-design-studio.tsx` (144) + `synthetic-channel-plan-studio.tsx` (33)
    - **Export/Mount:** `default function JourneyWorkspace({session})` via `feature-tabs.tsx:170`.
    - **Styling:** `HARDCODED-STUDIO` — Wrapper is `ui-page`, but `OfflineCampaignJourneyStudio` (727 lines!) + its 2 children have 41 hardcoded hex colors (`#124d83`, `#475569`, `#cbd5e1`, `#e2e8f0`, `#fff`, `#f8fafc`), 73 inline style objects, and 6 RTL physical props.
    - **Copy Verbosity:** High (long multi-stage simulation rehearsal with dense disclaimers).
    - **Functional Surface:** Full offline campaign lifecycle (`journeys/:id`, `tenancy/brands`, `brand/active`, `objectives`, `workflows`, `brain/runs`, `assets/offline-raster`, `assets/revisions/*`, `publications/*`, `email/simulations`, `learning/*`, `persistent-layered-design-studio`, `synthetic-channel-plan-studio`). Honest-status: `Simulation` badge + `offlineSimulationOnly: true`.
    - **Issues:** **Dark mode completely broken**; **IMPORTANT:** `marketing-journey.pw.ts` tests `OfflineCampaignJourneyStudio` via `/` (`app/page.tsx`) using exact button & heading strings — preserve all interactive labels/aria-names when restyling! No i18n.

26. **`trends`** — `TrendsCompetitors.tsx` (69) + `TrendReviewQueue.tsx` (47) + `TrendBaselines.tsx` (18)
    - **Export/Mount:** `default function TrendsCompetitors({session})` via `feature-tabs.tsx:136`.
    - **Styling:** `LEGACY-MIX` — `ws-form`, `alpha-grid`, `alpha-stat`, `alpha-card`, hardcoded `#9b1c1c`.
    - **Copy Verbosity:** Med (`TrendsCompetitors.tsx:26`, `TrendBaselines.tsx:11`).
    - **Functional Surface:** `trends`, `competitors`, `trends/observations`, `trends/fast-lane`, `work/trend-reviews`, `work/trend-reviews/decide`, `trends/baselines`.
    - **Issues:** Hardcoded `#9b1c1c` error/safety colors break dark mode contrast; no i18n; 4 stacked sections; K5-5 asserts `/Trends & competitors/`.

---

### Journey 04 — Approve & Publish (`ship`, Tone: Coral, 7 Tabs)

27. **`approvals`** — `ApprovalsInbox.tsx` (145) + `ApprovalCover.tsx` (30)
    - **Export/Mount:** Composed in `feature-tabs.tsx:105-108` (`ApprovalsTab`).
    - **Styling:** `UI-CLEAN` for `ApprovalsInbox` (`ui-page`, `ui-fieldset`, `ui-list`, `ui-list-item`, `ui-badge`); bare unstyled `<section style={{marginTop:16}}>` in `ApprovalCover`.
    - **Copy Verbosity:** Low-Med (`ApprovalsInbox.tsx:76` already shortened to `"Independent decisions (maker ≠ checker)."`).
    - **Functional Surface:** `GET approvals/pending` (filtered by view/objectType/brandId/risk/age + cursor pagination), `POST approvals/decide` (single + batch with inline confirmation panel), `GET campaigns/portfolio` (missing-strategy warning), `GET/POST approvals/delegations`, `POST approvals/delegations/:id/revoke`.
    - **Issues:** `ApprovalCover` needs `ui-card` + `ui-form-grid` + `ui-btn` styling; `ApprovalsInbox` risk badges all use neutral `.ui-badge` instead of risk-colored tones (`ui-badge-risk-r3`/`sanc-pill-coral`).

28. **`social`** — `SocialPublishing.tsx` (383) — *currently also embeds `EditorialCalendarStudio` (80) & `SocialDiscussionTriageLab` (203)*
    - **Export/Mount:** `default function SocialPublishing({session})` via `feature-tabs.tsx:122` (wraps `CampaignPublicationStudio`).
    - **Styling:** `LEGACY-MIX` — `ui-card` wrapped inside `<details className="ui-card" open>`, step bar (`JOURNEY_STEPS`), 8 nested governance/simulation `<section className="ui-card">` blocks + 2 embedded legacy hardcoded studios at bottom!
    - **Copy Verbosity:** High — heavy internal engineering codes in visible headings (`R2`, `R2E-C`, `R2F`, `R2F-C`, `R2F-D`) and long paragraphs (`SocialPublishing.tsx:208-212,267-270,283-286,296-301,321-326`).
    - **Functional Surface:** `campaigns`, `publications`, `publications/creative-choices`, `publications/:id`, `reconciliation`, `release-readiness`, `dispatch-reservation`, `dispatch-reservation/expire`, `dispatch-hold`, `simulate`, `cancel`, `performance`, `WorkflowApprovalRecovery`, CSV export.
    - **Issues:** **Major duplication:** embeds `EditorialCalendarStudio` (already on `calendar`!) and `SocialDiscussionTriageLab` (already on `community`!), pulling their broken dark-mode inline styles onto `social` too! Replace with clean Sanctuary sub-tabs (`Prepare & Dry-Run`, `Provider Simulation Lab`, `Release Controls & Holds`, `Evidence`) and links to Calendar & Community.

29. **`community`** — `CommunityWorkspace.tsx` (14) + `app/social-discussion-triage-lab.tsx` (203)
    - **Export/Mount:** `default function CommunityWorkspace({session})` via `feature-tabs.tsx:172`.
    - **Styling:** `HARDCODED-STUDIO` — `CommunityWorkspace` uses `ui-page`, but `SocialDiscussionTriageLab` uses 12 hardcoded hex colors (`#124d83`, `#475569`, `#cbd5e1`, `#e2e8f0`, `#fff`, `#991b1b`, `#92400e`), 27 inline styles, `marginLeft:8` RTL bug.
    - **Copy Verbosity:** High (`social-discussion-triage-lab.tsx:88-93,130,152,197-198`).
    - **Functional Surface:** `POST social/discussions/triage-preview`, CSV export, `GET/POST social/cases`, `POST social/cases/:id/transition`, `POST approvals/decide`. Honest-status: `Simulation` badge + synthetic-only provenance checks.
    - **Issues:** **Dark mode broken**; manual raw text input for `Community case brand ID` (instead of brand selector); `marginLeft:8` RTL bug; raw `fetch()` instead of `apiJson()`; no i18n.

30. **`email`** — `app/synthetic-email-studio.tsx` (324) + `features/education/EducationJourneys.tsx` (13) + `features/loyalty/LoyaltyLedger.tsx` (19)
    - **Export/Mount:** Mounted in `tab-content.tsx:75` inside `<div className="ui-page">`.
    - **Styling:** `LEGACY-MIX` — `SyntheticEmailStudio` uses `ui-card`/`ui-select`/`ui-btn` (good!), **BUT** its outer element is a **collapsed `<details className="ui-card">`** so the main Email studio is hidden on page load! `EducationJourneys` uses unstyled `.ws-panel`. `LoyaltyLedger` uses `alpha-card`.
    - **Copy Verbosity:** High (`synthetic-email-studio.tsx:95-100,103,122,166,223,298,310`).
    - **Functional Surface:** `tenancy/brands`, `campaigns`, `audience/synthetic-contacts`, `consent`, `email/simulations`, `audience/message-rehearsals` (WhatsApp/SMS), `audience/loyalty`, `WorkflowApprovalRecovery`, CSV export; `education/preview`; `loyalty/ledger`, `loyalty/rewards/*`.
    - **Issues:** Collapsed `<details>` hides the primary workspace on arrival! `SyntheticEmailStudio` has 4 `<th align="left">` RTL bugs; embeds a "Fictional loyalty account" card right above `LoyaltyLedger` (confusing overlap); `EducationJourneys` unstyled `.ws-panel` + no i18n; `LoyaltyLedger` no i18n.

31. **`ads`** — `AdvertisingMonitor.tsx` (21)
    - **Export/Mount:** `default function AdvertisingMonitor({session})` via `feature-tabs.tsx:161`.
    - **Styling:** `UNSTYLED-WS-PANEL` — root `<section className="ws-panel">` (no CSS rules!). Fixture metrics displayed as plain `<p>` lines.
    - **Copy Verbosity:** Med (`AdvertisingMonitor.tsx:17`).
    - **Functional Surface:** `GET ads`, `POST ads/proposals`, `POST ads/proposals/:id/submit|decide`, `GET campaigns`. Honest-status: deterministic fixture data, no live ad accounts.
    - **Issues:** Unstyled container & proposal cards; fixture KPIs should be Sanctuary `sanc-kpi-grid` stat cards with `Simulated` badge; partial i18n.

32. **`web`** — `WebsiteMaintenance.tsx` (12)
    - **Export/Mount:** `default function WebsiteMaintenance({session})` via `feature-tabs.tsx:162`.
    - **Styling:** `UNSTYLED-WS-PANEL` — root `<section className="ws-panel">` (no CSS rules!), bare `<article>` list.
    - **Copy Verbosity:** Low-Med (`WebsiteMaintenance.tsx:9`).
    - **Functional Surface:** `GET web`, `POST web/snapshots`, `POST web/snapshots/:id/task`. Honest-status: static checks on supplied HTML only, no crawling/publishing.
    - **Issues:** Unstyled container & snapshot cards; no i18n; missing `ui-empty` when no snapshots exist.

33. **`leads`** — `LeadsPipeline.tsx` (26) + `OwnerRecordFields.tsx`
    - **Export/Mount:** `default function LeadsPipeline({session})` via `feature-tabs.tsx:163`.
    - **Styling:** `UNSTYLED-WS-PANEL` — root `<section className="ws-panel">` (no CSS rules!), bare `<article>` list with unclassed `<button>`s.
    - **Copy Verbosity:** Med (`LeadsPipeline.tsx:14`).
    - **Functional Surface:** `GET/POST leads`, `POST leads/:id/action` (MOVE, HANDOFF, FEEDBACK, REVOKE_CONSENT). Honest-status: simulation `.test`/`.invalid` records only.
    - **Issues:** Unstyled container; two creation forms stacked ungrouped; lead cards lack stage badges & card framing; no i18n; missing `ui-empty` state.

---

### Journey 05 — Measure & Learn (`measure`, Tone: Slate, 4 Tabs)

34. **`performance`** — `app/performance-console.tsx` (204) + `offline-revenue-scenario-studio.tsx` (119) + `synthetic-pricing-studio.tsx` (41) + `synthetic-conversion-lab.tsx` (295) + `synthetic-experiment-studio.tsx` (65)
    - **Export/Mount:** Mounted in `tab-content.tsx:81` (`<PerformanceConsole enabled={true}/>`). **Also duplicated at `operations-console.tsx:240`!**
    - **Styling:** `HARDCODED-STUDIO` — 62 hardcoded hex colors across 5 files (`#f8fafc`, `#fff`, `#124d83`, `#cbd5e1`, `#dbe4ed`, `#64748b`, `#991b1b`, `#166534`), 93 inline style objects, `textAlign:"right"` / `align="left"` RTL bugs.
    - **Copy Verbosity:** High — 5 dense studios stacked vertically with long legal disclaimers (`performance-console.tsx:109-110,121,133,149-151`).
    - **Functional Surface:** `campaigns`, `performance/observations`, `performance/campaigns/:id`, `performance/ingest`, `performance/review`, CSV export, plus 4 synthetic modeling labs (Revenue scenarios, Pricing, Conversion funnel, Experiments).
    - **Issues:** **Dark mode completely broken** across all 5 files; requires manual click of `"Refresh evidence"` before campaign dropdown even populates! Needs Sanctuary sub-tabs (`Measured KPIs & Review`, `Import Evidence`, `Revenue & Pricing Labs`, `Conversion & Experiments`); raw `fetch()`; no i18n.

35. **`reports`** — `ReportsCenter.tsx` (103) + `WorkspaceUsageReport.tsx` (32)
    - **Export/Mount:** `default function ReportsCenter({session})` via `feature-tabs.tsx:124`.
    - **Styling:** `LEGACY-MIX` — `alpha-card` + hardcoded inline button `background:"#124d83"`, hardcoded error `#b91c1c`, `align="left"` on `<th>` (`ReportsCenter.tsx:89`).
    - **Copy Verbosity:** Med (`ReportsCenter.tsx:65`).
    - **Functional Surface:** `GET reports`, `GET reports/:id`, CSV export, print/PDF (`window.print()`), `GET/POST reports/schedules`, `POST reports/schedules/:id/disable`, `GET workspace/usage` (pilot activation funnel + daily tab opens).
    - **Issues:** Hardcoded `#124d83` button clashes with Sanctuary emerald; `align="left"` RTL bug; `WorkspaceUsageReport` lacks i18n; unclassed secondary buttons.

36. **`readiness`** — `app/campaign-readiness-board.tsx` (221)
    - **Export/Mount:** Mounted in `tab-content.tsx:77` with `onNavigate` & `onOpenCampaign` callbacks.
    - **Styling:** `HARDCODED-STUDIO` — 22 hardcoded hex colors (`#fff`, `#f8fafc`, `#124d83`, `#dce5ed`, `#cbd5e1`, `#475569`, `#64748b`, `#b91c1c`, `#fca5a5`, `#e2e8f0`), 30 inline style objects.
    - **Copy Verbosity:** High (`campaign-readiness-board.tsx:117-121,133-135,213-217`).
    - **Functional Surface:** `GET campaigns`, `GET journeys/:id` (bounded fan-out of 4, 25/page up to 100), JSON snapshot export, state filter (`ALL`, `INCOMPLETE`, `BLOCKED`, `UNKNOWN`, `SIMULATION_COMPLETE`), progress bar + missing-gate links.
    - **Issues:** **Dark mode completely broken**; starts empty until user clicks `"Refresh campaign readiness"`; raw `fetch()`; no i18n.

37. **`market-intelligence`** — `app/market-intelligence-studio.tsx` (242)
    - **Export/Mount:** Mounted in `tab-content.tsx:79` (`<MarketIntelligenceStudio identity={identity}/>`).
    - **Styling:** `HARDCODED-STUDIO` — 17 hardcoded hex colors (`#fff`, `#124d83`, `#dbe4ed`, `#cbd5e1`, `#475569`, `#64748b`, `#b91c1c`, `#e2e8f0`), 40 inline style objects.
    - **Copy Verbosity:** High (`market-intelligence-studio.tsx:93-99,105,134-146,175-178,210-211`).
    - **Functional Surface:** `GET learning/trends`, `GET/POST learning/watches`, `POST learning/watches/:id/transition`, session-only baseline watch diff, 2 CSV exports.
    - **Issues:** **Dark mode completely broken**; starts empty until user clicks `"Refresh reviewed market intelligence"`; raw `fetch()`; checks legacy `identity.role` instead of permissions; no i18n.

---

### Journey 06 — AI & Governance (`govern`, Tone: Plum, 15 Tabs)

38. **`agents`** — `BrainWiring.tsx` (39) + `BrainRuns.tsx` (47) + `TeamBuilder.tsx` (62) + `AgentSla.tsx` (28)
    - **Export/Mount:** Composed in `feature-tabs.tsx:93-95` (`AgentsTab`).
    - **Styling:** `LEGACY-MIX` — `BrainWiring` (`ws-form`, `#9b1c1c`), `BrainRuns` (`ui-card`), `TeamBuilder` (`alpha-card` + `ws-form` + `marginTop:16`), `AgentSla` (bare `<section style={{marginTop:16}}>`).
    - **Copy Verbosity:** Med (`BrainWiring.tsx:17`, `TeamBuilder.tsx:34-35`, `AgentSla.tsx:17`).
    - **Functional Surface:** `GET brain/wiring`, `GET brain/runs`, `GET brain/runs/:id` (reads `?run=` query param from Operations!), `GET studio`, `POST studio/drafts` (TEAM), `POST studio/drafts/:id/compile`, `GET agents/sla?days=...`.
    - **Issues:** 4 stacked modules need Sanctuary sub-tabs (`Agents & Brains`, `Activity Runs`, `Team Builder`, `Service Levels`); `BrainWiring` hardcoded `#9b1c1c`; `AgentSla` uncarded; **K5-5 asserts `/AI agents and brains/` heading**!

39. **`workforce`** — `AiWorkforce.tsx` (58) + `RuntimeStudio.tsx` (97)
    - **Export/Mount:** `default function AiWorkforce({session})` via `feature-tabs.tsx:159`.
    - **Styling:** `UNSTYLED-WS-PANEL` — `AiWorkforce` uses undefined `.ws-panel` + raw uncarded `<article>` / `<div>` blocks for 5 sections; `RuntimeStudio` uses `alpha-card`.
    - **Copy Verbosity:** High (`AiWorkforce.tsx:22,32`; 6 distinct functional zones stacked vertically).
    - **Functional Surface:** `workforce`, `workforce/performance`, `workforce/profiles/*`, `workforce/examples/*`, `workforce/threads/*`, `studio/teams/from-conversation`, `workforce/messages/:id/confirm`, `workforce/runs/:id/cancel|control`, `agents/workforce-runtime`, `agents/runtime-studio/*` (dispatch policy, skill canaries, evaluations, teaching retention).
    - **Issues:** Needs Sanctuary sub-tabs (`Profiles & Teaching`, `Conversations`, `Run Supervision`, `Runtime & Canaries`); unstyled `.ws-panel`; no i18n.

40. **`knowledge`** — `KnowledgeDocuments.tsx` (14) + `DocumentVault.tsx` (46) + `KnowledgeStudio.tsx` (53) + `KnowledgeConflicts.tsx` (24) + `app/knowledge-fabric-studio.tsx` (261) + `app/memory-graph-studio.tsx` (277)
    - **Export/Mount:** Mounted in `tab-content.tsx:80` inside `<div className="ui-page">` (`DocumentVault` also mounts `KnowledgeStudio`).
    - **Styling:** `HARDCODED-STUDIO` + `UNSTYLED-WS-PANEL` + `LEGACY-MIX`. **6 stacked components (675 lines!)** mixing `.ws-panel`, `alpha-card`, and two legacy white studios with **44 hardcoded hex colors**, **78 inline style objects**, and **8 `<th align="left">` RTL bugs**.
    - **Copy Verbosity:** High (`knowledge-fabric-studio.tsx:79-84,87,103,185-188`; `memory-graph-studio.tsx:79-84,119-122,196-201`).
    - **Functional Surface:** `knowledge/documents/*`, `knowledge/documents/vault/*`, `knowledge/studio`, `knowledge/conflicts/*`, `learning/knowledge/*` (quarantine, business profile, synthetic feedback, search, review/promote/revoke), `learning/graph/*`, `learning/memories/*`, `learning/knowledge/agent-context-preview|feedback|evaluate`.
    - **Issues:** **Dark mode broken** in Fabric & Memory Graph studios; **8 RTL `align="left"` bugs**; raw `<pre>{JSON.stringify(last, null, 2)}</pre>` dumps exposed to users; desperately needs Sanctuary sub-tabs (`Documents & Vault`, `Library & Conflicts`, `Knowledge Fabric & Search`, `Memory & Graph`); no i18n.

41. **`workflows`** — `WorkflowStudio.tsx` (180) + `WorkflowCanvas.tsx` (68) + `StudioParts.tsx` (55)
    - **Export/Mount:** `default function WorkflowStudio({session})` via `feature-tabs.tsx:141`.
    - **Styling:** `LEGACY-MIX` — bare `<section>` root, `alpha-card` + `ws-form`, and `WorkflowCanvas.tsx` has **10 hardcoded SVG hex colors** (`#fff`, `#0f172a`, `#cbd5e1`, `#475569`, `#2563eb`, `#b45309`, `#047857`, `#64748b`).
    - **Copy Verbosity:** High (`WorkflowStudio.tsx:55-56,59-60`; 4 dense sections: Drafts, Step table + SVG Canvas + Edge text editor, Releases, Runs & Supervision).
    - **Functional Surface:** `studio`, `brain/wiring`, `studio/runs`, `studio/drafts`, `studio/drafts/:id/compile`, `architecture/deployments/*`, `architecture/runs`, `studio/runs/:id/control|steps|migrate`.
    - **Issues:** **Dark mode broken on SVG canvas** (`fill="#fff"`, `fill="#0f172a"`, `border:"1px solid #cbd5e1"`); should map node colors to Sanctuary tokens (`--surface`, `--ink`, `--tone-slate`, `--tone-ochre`, `--tone-emerald`, `--tone-teal`); unclassed buttons; no i18n.

42. **`blueprints`** — `BlueprintStudio.tsx` (74) + `SignedKitPackages.tsx` (95) + `StudioParts.tsx` (55)
    - **Export/Mount:** `default function BlueprintStudio({session})` via `feature-tabs.tsx:142`.
    - **Styling:** `LEGACY-MIX` — bare `<section>` root + `alpha-card` + `ws-form`.
    - **Copy Verbosity:** Med-High (`BlueprintStudio.tsx:42-43`).
    - **Functional Surface:** `studio`, `studio/compile`, `studio/drafts`, JSON package export/import, version diff; `studio/kit-packages/*` (compile manifest, import signed kit, isolated sandbox, create draft).
    - **Issues:** Unclassed buttons; 4 stacked sections; no i18n.

43. **`users`** — `UsersAdmin.tsx` (46) + `OrgStructure.tsx` (53) + `RolesAdmin.tsx` (32)
    - **Export/Mount:** Composed in `feature-tabs.tsx:63-65` (`UsersAndRoles`) wrapped in `<div className="ws-form">`.
    - **Styling:** `UI-CLEAN` (for `UsersAdmin` & `RolesAdmin`), **sabotaged by outer `<div className="ws-form">` in `feature-tabs.tsx:64`** (which forces `inline-flex` labels and `calc(50% - 12px)` fieldsets over `ui-page`/`ui-form-grid`!). `OrgStructure` is a bare `<section style={{marginTop:16}}>` with unclassed buttons.
    - **Copy Verbosity:** Med (`UsersAdmin.tsx:34` 3-sentence invitation hint).
    - **Functional Surface:** `admin/users`, `admin/roles`, `tenancy/brands`, `admin/users/invite`, `admin/users/:id/brands|role|enable|disable|sessions/revoke|invitation/resend|invitation/revoke|reporting`, `admin/org-structure`, `admin/org-units/*`, `admin/roles/:id/update|disable`. Uses `ConfirmDialog`.
    - **Issues:** Remove outer `ws-form` wrapper in `feature-tabs.tsx:64` and organize into Sanctuary sub-tabs (`Teammates`, `Org Structure`, `Roles & Permissions`); style `OrgStructure` with `ui-card`/`ui-btn`; K5-1 asserts `/Users|users/` heading.

44. **`rules`** — `RulesAdmin.tsx` (39)
    - **Export/Mount:** Composed in `feature-tabs.tsx:112-114` (`ApprovalRules`) wrapped in `<div className="ws-form">`.
    - **Styling:** `UI-CLEAN` (`ui-page`, `ui-card`, `ui-form-stack`, `ui-badge`, `ui-btn`), again **colliding with outer `<div className="ws-form">` in `feature-tabs.tsx:113`**!
    - **Copy Verbosity:** Med (`RulesAdmin.tsx:25,37`).
    - **Functional Surface:** `admin/rules`, `admin/rules/:id/update`, `admin/roles`, live plain-language rule sentence & matching-scenario preview (`requiredApprovalSteps`).
    - **Issues:** Remove outer `ws-form` wrapper in `feature-tabs.tsx:113`; add `ui-form-grid` to the 12-field rule builder form so fields lay out in 2–3 balanced columns instead of a narrow single stack.

45. **`settings`** — `SettingsCenter.tsx` (38) + `BusinessCalendar.tsx` (50) + `SubscriptionSeats.tsx` (95) + `PortableTenantArchive.tsx` (42)
    - **Export/Mount:** Composed in `feature-tabs.tsx:79-81` (`SettingsTab`).
    - **Styling:** `LEGACY-MIX` — `SettingsCenter` is clean `ui-page` + `ui-card` + scope tabs + i18n, but the 3 appended sections (`BusinessCalendar`, `SubscriptionSeats`, `PortableTenantArchive`) are `alpha-card` with unclassed buttons and zero i18n.
    - **Copy Verbosity:** Med (`SubscriptionSeats.tsx:26,38`, `PortableTenantArchive.tsx:31`).
    - **Functional Surface:** `admin/settings/schema`, `tenancy/brands`, `admin/settings`, `admin/settings/update` (ConfirmDialog on risky changes, dispatches `workspace-preferences-changed`), `admin/sla/calendar`, `admin/subscription/*` (entitlements, manual invoices, bounded export, offboarding/deletion, portable gzip archive).
    - **Issues:** Needs Sanctuary sub-tabs (`General & Preferences`, `SLA Calendar`, `Subscription & Seats`, `Tenant Archive`); **K5-1 asserts `/Settings center/` heading**!

46. **`integrations`** — `IntegrationsOverview.tsx` (20) + `ConnectionsCenter.tsx` (24) + `LiveConnectorsCard.tsx` (18) + `app/integration-governance-studio.tsx` (172)
    - **Export/Mount:** Mounted in `tab-content.tsx:76` inside `<div className="ui-page">`.
    - **Styling:** `HARDCODED-STUDIO` + `UI-CLEAN`. `IntegrationGovernanceStudio` is a collapsed `<details>` with 16 hardcoded hex colors (`#fff`, `#145287`, `#dbe4ed`, `#cbd5e1`, `#a11b30`, `#92400e`).
    - **Copy Verbosity:** High (`IntegrationsOverview.tsx:14`, `ConnectionsCenter.tsx:16`, `LiveConnectorsCard.tsx:13`, `integration-governance-studio.tsx:66-70,148-152`).
    - **Functional Surface:** `admin/integrations-overview`, `integrations/live-connectors`, `connections/*`, `ai-providers`, `ai-providers/benchmark`, `integrations`, `integrations/catalog`, `integrations/:id/health|suspend|revoke`, `media/evidence`, `media/evidence/:id/revoke`. Honest-status: `SIMULATION` banner (`externalEffectsAuthorized: false`).
    - **Issues:** **BUG/DUPLICATION:** `LiveConnectorsCard` is rendered **TWICE** on this tab (at `IntegrationsOverview.tsx:18` AND `ConnectionsCenter.tsx:16`)! **Dark mode broken** in `IntegrationGovernanceStudio`; raw `fetch()`; K5-1 asserts `/Integrations|integration/i`.

47. **`tab-management`** — `apps/web/src/app/app/tab-management.tsx` (54)
    - **Export/Mount:** Mounted in `tab-content.tsx:72` (`<TabManagement session={session} layout={layout} version={layoutVersion} onSaved={onLayoutSaved}/>`).
    - **Styling:** `LEGACY-MIX` — `alpha-card` with inline `cell` styles, `align="left"`/`align="center"`, `marginLeft:6`, raw `<input>` inline border styling.
    - **Copy Verbosity:** Med (`tab-management.tsx:28` 3-sentence intro).
    - **Functional Surface:** `POST /api/marketing/workspace/layout` (optimistic version lock). Enable/disable, display name override, reorder within group, per-role pins (up to 8), validation via `validateTabLayout`.
    - **Issues:** Still groups rows by old 8 `GROUP_ORDER` (`Home`, `Plan`, `Create`, `Publish`, `Measure`, `Intelligence`, `Admin`, `Operate`) instead of the 6 Sanctuary journeys (or showing Journey pills alongside group); 4 RTL bugs (`align="left"`, `marginLeft:6`); raw `fetch()` instead of `apiJson()`; no i18n.

48. **`configuration`** — `ConfigurationCenter.tsx` (170) + `KitLifecycle.tsx` (29) + `ImportWizard.tsx` (49) + `ConfigReleaseControls.tsx` (42) + `CustomFieldValues.tsx` (43)
    - **Export/Mount:** Composed in `feature-tabs.tsx:67-70` (`ConfigurationTab`).
    - **Styling:** `LEGACY-MIX` — bare `<section>` root + 9 stacked `alpha-card` sections across 5 components, `ws-form`, `marginTop:16`, unclassed buttons.
    - **Copy Verbosity:** High — enormous single scroll covering Starter Kits, Kit Lifecycle, Custom Fields Definition + Preview, Custom Field Values, Config Release Proposals + Apply/Canary/Rollback, Master Data Validation + Import Wizard, Subscription Usage.
    - **Functional Surface:** `admin/kits`, `admin/kits/preview`, `admin/kits/installations/*`, `admin/fields`, `admin/forms/preview`, `admin/releases/*`, `admin/imports/*`, `custom-fields/:type/*`.
    - **Issues:** Desperately needs Sanctuary sub-tabs (`Starter Kits`, `Custom Fields`, `Config Releases`, `Data Imports`); `ConfigurationCenter` & `ConfigReleaseControls` both fetch `admin/kits` separately; no i18n.

49. **`audit`** — `AuditViewer.tsx` (14)
    - **Export/Mount:** Named export `AuditViewer` via `features/settings/index.ts`, mounted via `feature-tabs.tsx:131`.
    - **Styling:** `LEGACY-MIX` (virtually unstyled!) — bare `<section>`, unstyled `<form>`, raw lowercase field labels (`from`, `to`, `actor`, `type`), unstyled buttons, raw `<table>`.
    - **Copy Verbosity:** Low.
    - **Functional Surface:** `GET admin/audit` (filtered by from/to/actor/type + cursor pagination), `GET admin/audit/export` (CSV up to 10k rows).
    - **Issues:** Visually barest tab in the entire app — needs `ui-page`, `ui-page-head`, `sanc-filter-bar`, `ui-card`, `ui-table-wrap`, `ui-btn`, proper capitalized/translated labels (`From`, `To`, `Actor`, `Event type`), empty state; no i18n; **K5-1 asserts `/Audit activity/` heading**!

50. **`operations`** — `app/operations-console.tsx` (245) — *currently also embeds `PerformanceConsole` (204) + its 4 sub-studios!*
    - **Export/Mount:** Mounted in `tab-content.tsx:78` (`<OperationsConsole identity={identity} onRunSelected={...}/>`).
    - **Styling:** `HARDCODED-STUDIO` — **Worst offender in the repo:** 36 hardcoded hex colors (`#fff`, `#f8fafc`, `#124d83`, `#cbd5e1`, `#e0e7ef`, `#fff8f8`, `#fffcf4`, `#a12b2b`, `#166534`, `#92400e`, `#a11919`, `#fff0f0`), 72 inline style objects, **8 RTL physical bugs** (`borderLeft`, `marginLeft:8/10`, `textAlign:"left"`).
    - **Copy Verbosity:** High — sprawling legacy command center with 10+ sections including manual "Refresh operational snapshot" button (loads nothing until clicked!).
    - **Functional Surface:** `command-center`, `command-center/incidents/:kind`, `acknowledge`, `brand/active`, `brand/revisions`, `brand/propose`, `brand/decide`, `learning/signals`, `learning/discover`, `learning/verify`, `learning/proposals`, `learning/skills/evaluate|decide`, `agents`, PLUS entire `PerformanceConsole`.
    - **Issues:** **Dark mode completely broken**; **RTL broken**; **duplicates `performance` tab** (line 240), Brand Master editing (`brand` tab), and research intake (`knowledge` tab); raw `fetch()`; checks legacy `identity.role` instead of `operations:view`; no i18n.

51. **`quality`** — `QualitySafety.tsx` (79) + `QualityDepth.tsx` (52) + `ReconciliationSchedules.tsx` (48) + `ReconciliationSources.tsx` (13)
    - **Export/Mount:** `default function QualitySafety({session})` via `feature-tabs.tsx:137`.
    - **Styling:** `LEGACY-MIX` — `ws-form`, `alpha-grid`, `alpha-stat`, `alpha-card`, hardcoded `#9b1c1c` and `SEV` hex (`#52667b`, `#8a4b00`, `#b3261e`, `#7f1d1d`).
    - **Copy Verbosity:** High (`QualitySafety.tsx:43`, `QualityDepth.tsx:42`; 8 stacked sections: Summary, Safety Intake, Open CAPA, Overdue Safety, Cases, Metric Reconciliation, Daily Schedules, Root Cause/Effectiveness/Safety Procedure/Community Flag).
    - **Functional Surface:** `quality/cases/*`, `quality/safety-intake`, `quality/data-checks`, `quality/operations`, `quality/reconciliation`, `work/reconciliation-schedules`, `quality/cases/:id/root-cause|effectiveness`, `quality/safety-procedure/*`, `quality/community/:id/safety`. Uses `ConfirmDialog`.
    - **Issues:** Needs Sanctuary sub-tabs (`Cases & Safety`, `Metric Reconciliation`, `CAPA & Procedures`); dark-mode contrast broken on `SEV` & `#9b1c1c`; unclassed buttons; no i18n; K5-5 asserts `/Quality & safety/`.

52. **`acceptance`** — `ReleaseAcceptanceView` inline in `apps/web/src/app/app/tab-content.tsx:34-64` (31 lines)
    - **Export/Mount:** Inline component in `tab-content.tsx:82`. Note: `defaultEnabled: false` in `workspace-tabs.ts:77` (hidden until enabled in Tabs & navigation).
    - **Styling:** `SANCTUARY` — `ui-page`, `ui-page-head`, `sanc-kpi-grid`, `sanc-kpi`, `sanc-split-equal`, `sanc-step-tag`, `sanc-pill-*`, `alpha-card`, `alpha-status-list`.
    - **Copy Verbosity:** Low.
    - **Functional Surface:** Pure contract read from `@medsol/contracts` (`goNoGo()`, `PILOT_CRITICAL`, `ACCEPTANCE_RECORDS`, `LAUNCH_DECISIONS`) — zero API calls.
    - **Issues:** English-only (no `usePilotMessages`); inline in `tab-content.tsx` (could stay or extract cleanly).

---

## Duplication, Dead-Code & Unmounted Legacy Register

### 1. Active Cross-Tab Duplications (UX Clutter & Conflicting Ownership)
| Duplicated Component | Primary Owner Tab | Also Mounted On (Duplicate) | Recommendation |
|---|---|---|---|
| `LiveConnectorsCard` | `integrations` (`IntegrationsOverview.tsx:18`) | `integrations` (`ConnectionsCenter.tsx:16`) — **rendered twice on the same page!** | Remove duplicate mount from `ConnectionsCenter.tsx` |
| `CampaignStrategy` | `strategy` (`StrategyWorkspace.tsx:34`) | `budget` (`PlansAndBudget.tsx:43`) | Remove from `PlansAndBudget.tsx`, replace with concise link to `/app/strategy` |
| `EditorialCalendarStudio` | `calendar` (`CalendarWorkspace.tsx:19`) | `social` (`SocialPublishing.tsx:378`) | Remove from `SocialPublishing.tsx`, link to `/app/calendar` |
| `SocialDiscussionTriageLab` | `community` (`CommunityWorkspace.tsx:11`) | `social` (`SocialPublishing.tsx:380`) | Remove from `SocialPublishing.tsx`, link to `/app/community` |
| `PerformanceConsole` | `performance` (`tab-content.tsx:81`) | `operations` (`operations-console.tsx:240`) | Remove from `operations-console.tsx`, link to `/app/performance` |

### 2. Dead / Unreachable Code in `/app/[tab]`
- `apps/web/src/app/app/tab-content.tsx:73`: `case "calendar": return <ObservanceCalendarStudio identity={identity}/>;` is **completely unreachable** because `FEATURE_TABS["calendar"]` (`CalendarWorkspace`) intercepts it at line 68–69 (and `CalendarWorkspace` already mounts both `EditorialCalendarStudio` and `ObservanceCalendarStudio`).

### 3. Legacy `apps/web/src/app/*.tsx` Files Only Used by Classic Command Center (`/`, `app/page.tsx`)
These 14 files are **NOT** mounted in `/app/[tab]` (verified by import graph scan); they are only imported by `apps/web/src/app/page.tsx` (the legacy Alpha Command Center) or its sub-studios:
- `agent-release-studio.tsx` (211), `alpha-brain-map.tsx` (29), `alpha-executive-dashboard.tsx` (38), `blueprint-virtual-studio.tsx` (155), `customer-delivery-dossier-studio.tsx` (202) + `customer-activation-review-studio.tsx` (27), `governed-tool-registry-studio.tsx` (127), `offline-dag-studio.tsx` (296) + `offline-dag-graph-editor.tsx` (152) + `offline-dag-run-inspector.tsx` (175), `offline-specialist-studio.tsx` (159), `offline-subscription-studio.tsx` (58), `offline-team-assembly-studio.tsx` (43), `provider-contract-trial-studio.tsx` (169), `r3-release-acceptance-studio.tsx` (112), `workspace-navigation.tsx` (21).
- **Note:** `marketing-journey.pw.ts` tests `/` (`app/page.tsx`) + `offline-campaign-journey-studio.tsx`, so do NOT delete or break `app/page.tsx` or `offline-campaign-journey-studio.tsx` button/heading contracts!
