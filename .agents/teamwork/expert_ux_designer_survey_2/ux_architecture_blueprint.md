# MedSol Marketing OS — Sanctuary UX Architecture & 52-Tab Journey Blueprint

> **Author:** Principal Product & UX Designer / Information Architect (`ux_designer_survey_2`)
> **Design System:** Design 1 — **Sanctuary** (Warm Botanical Editorial, Harmonized 6-Tone Palette, Light & Dark parity, EN + Arabic RTL)
> **Scope:** Complete shell refinements, shared Sanctuary UI primitive library, CSS/token hardening, radical copy reduction, and all **52 canonical workspace tabs** (`packages/contracts/src/workspace-tabs.ts`).
> **Product Integrity:** Preserves all 52 canonical tab IDs, server-side RBAC, `exactOptionalPropertyTypes`, maker ≠ checker enforcement, honest status indicators (`externalEffectsAuthorized:false`), zero new runtime npm packages, and pure testable logic in `apps/web/src/lib/*.ts`.

---

## Executive Audit Summary — Why the Current 52 Tabs Feel Basic & Fragmented

A code-level audit of `apps/web/src/app/**`, `apps/web/src/features/**`, `design-system.css`, `workspace-shell.tsx`, and `workspace-journey.ts` uncovered five root causes behind the user's feedback (*"looks very basic, not eye friendly, remove much wordings, organize the user journey"*):

1. **Four Incompatible Visual Eras:**
   - **Legacy Inline-Style Studios** (`performance-console.tsx`, `operations-console.tsx`, `campaign-readiness-board.tsx`, `creative-governance-studio.tsx`, `synthetic-email-studio.tsx`, `market-intelligence-studio.tsx`, `knowledge-fabric-studio.tsx`, `memory-graph-studio.tsx`, `integration-governance-studio.tsx`) hardcode `#124d83` buttons, `#f8fafc` panels, and `#cbd5e1` borders inline — breaking Dark Mode and clashing with Sanctuary.
   - **Composite Multi-Module Form Walls** (`knowledge` stacks 5 full studios vertically; `budget` stacks 10 sections; `tasks`, `events`, `field`, `collateral`, `email`, `integrations`, `configuration`, `users`, `settings`, `agents`, `workforce` dump multiple open forms directly onto the canvas).
   - **Unstyled K6–K9 Forms** (`CompanySetup`, `BrandVoice`, `RegulatedReview`, `TrendsCompetitors`, `QualitySafety`, `BrainWiring`, `WorkflowStudio`, `BlueprintStudio`, `MotionStudio`, `ReportsCenter`, `TabManagement`) use plain `alpha-card` / `ws-form` blocks with no KPI strip or visual rhythm.
   - **Dark-Mode Gaps in `design-system.css`:** Earlier rules hardcode `#eef2f8` on `.ui-column`, `#eef2f7` on `.ui-badge` / `.ui-count`, `#fafcff` on `tbody tr:hover td`, and `#fff` on `.ws-form input` (`globals.css`) — overridden only under `@media (prefers-color-scheme:dark)`, **not** under `html[data-theme="dark"]`.
2. **Severe Journey Imbalance & Misplaced Mental Models:**
   - `govern` currently holds **15 tabs** in one flat list; `create` holds **12 tabs**; `measure` holds only **4**.
   - `trends` sits at the end of *Create & Review* instead of *Measure & Insights*.
   - `readiness` (pre-launch blocker board) sits in *Measure* instead of *Approve & Publish* beside `approvals`.
   - `journey` (single-campaign end-to-end walker) sits in *Create* instead of *Strategy & Plan* beside `campaigns` and `strategy`.
   - `knowledge` sits in *Governance* instead of *Measure & Insights* beside `market-intelligence`.
3. **52-Item Always-Open Sidebar Fatigue:** All 6 `<details open>` groups render 52 links vertically at once, causing heavy scrolling and visual clutter.
4. **Triple-Redundant Headers & Walls of Text:** `WorkspaceShell` displays the tab title in the sticky header AND in the Journey Ribbon, then each tab prints another `<h2>` plus a 25–55 word disclaimer paragraph before any useful data appears. Internal tranche codes (`R3-H`, `R3-I`, `R2`) leak into headings.
5. **Dead Route Shadowing:** In `apps/web/src/app/app/tab-content.tsx`, `case "calendar"` is unreachable because `FEATURE_TABS.calendar` (`CalendarWorkspace`) intercepts it first.

---

## Section 1: User Journey & Information Architecture (IA)

### 1.1 The Refined 6-Journey Model (with Calm Sub-Stages)

Keep the **6 canonical Journey IDs** (`today`, `plan`, `create`, `ship`, `measure`, `govern`) and their **6 matching botanical tones** so all existing tests (`workspace-journey.test.ts`) and mental anchors stay intact, while rebalancing tab placement and introducing lightweight **Sub-Groups** inside journeys with ≥ 6 tabs.

| Step | Journey ID | English Label | Arabic Label | Botanical Tone | Tab Count | Sub-Groups (EN / AR) |
| :--- | :--- | :--- | :--- | :--- | :---: | :--- |
| **01** | `today` | Today | اليوم | **Emerald** | **5** | *(flat — 5 items)* |
| **02** | `plan` | Strategy & Plan | الاستراتيجية والتخطيط | **Warm Ochre** | **10** | **Foundations** (`الأساسيات`: 3) · **Campaigns** (`الحملات`: 4) · **Live & Field** (`الميدان والفعاليات`: 3) |
| **03** | `create` | Create & Review | الإبداع والمراجعة | **Sage Teal** | **10** | **Brand & Copy** (`العلامة والمحتوى`: 3) · **Visual & Motion** (`الاستوديو المرئي`: 4) · **Rights & Compliance** (`الحقوق والامتثال`: 3) |
| **04** | `ship` | Approve & Publish | الموافقات والنشر | **Terracotta Coral** | **8** | **Sign-off & Readiness** (`الموافقات والجاهزية`: 2) · **Channels & Demand** (`القنوات والعملاء`: 6) |
| **05** | `measure` | Measure & Insights | القياس والرؤى | **Dusty Slate** | **5** | **Performance** (`الأداء`: 2) · **Intelligence & Knowledge** (`الذكاء والمعرفة`: 3) |
| **06** | `govern` | AI & Governance | الذكاء والحوكمة | **Botanical Plum** | **14** | **AI Studio** (`استوديو الذكاء`: 4) · **Access & Workspace** (`الإدارة والإعدادات`: 7) · **Safety & Ops** (`السلامة والعمليات`: 3) |

**Exact Tab Reassignments (4 surgical moves that fix the human flow):**
1. `journey` (`create` → `plan` / Campaigns): Sits immediately after `campaigns` and `strategy` so marketers move seamlessly from portfolio board → campaign strategy → single-campaign journey walker.
2. `readiness` (`measure` → `ship` / Sign-off & Readiness): Sits immediately after `approvals` as the pre-launch gate check before publishing to channels.
3. `trends` (`create` → `measure` / Intelligence & Knowledge): Sits directly before `market-intelligence` so market signals, competitors, and evidence live in one calm insight hub.
4. `knowledge` (`govern` → `measure` / Intelligence & Knowledge): Sits directly after `market-intelligence` as the curated evidence, vault, and memory base that feeds AI agents.

### 1.2 Exact `workspace-journey.ts` Data Contract Additions

Extend `apps/web/src/lib/workspace-journey.ts` (pure TypeScript, testable in Vitest) without breaking existing exports (`JOURNEY_STAGES`, `LIFECYCLE_STEPS`, `groupTabsByJourney`, `journeyForTab`, `nextLifecycleStep`, `searchWorkspaces`, `unmappedWorkspaceTabIds`):

```ts
export interface JourneySubGroup {
  id: string;
  label: string;
  labelAr: string;
  tabIds: readonly string[];
}

export interface JourneyStage {
  id: JourneyId;
  step: string;
  label: string;
  labelAr: string;
  tone: JourneyTone;
  tabIds: readonly string[];
  subGroups?: readonly JourneySubGroup[];
}

export interface TabHandoff {
  /** Primary natural next tab in the user's workflow. */
  nextTabId: string;
  /** Short 2–4 word action label (e.g. "Review approvals", "Check readiness"). */
  nextLabel: string;
  nextLabelAr: string;
  /** Optional 1–2 closely related companion tabs (shown in subtle footer or command hints). */
  relatedTabIds?: readonly string[];
}

/**
 * Resolves the best contextual next workspace tab the current user can actually access.
 * Priority: explicit TAB_HANDOFFS[tabId] -> fallback to nextLifecycleStep(tabId, visible).
 */
export function nextContextualStep(
  tabId: string,
  visible: readonly VisibleTab[],
): { id: string; label: string; labelAr: string; tone: JourneyTone } | null;

/** Groups a JourneyGroup's visible tabs into its defined sub-groups (omitting empty ones). */
export function subGroupsForJourney(
  group: JourneyGroup,
): readonly { id: string; label: string; labelAr: string; tabs: VisibleTab[] }[];
```

### 1.3 Shell & Navigation UX Refinements (`workspace-shell.tsx`)

1. **Smart Auto-Collapse Sidebar (70% less vertical noise):**
   - Only **Pinned**, **01 Today**, and the **active journey containing `tabId`** are expanded by default (`open` state controlled via React state initialized from `currentJourney.id`, not hardcoded `<details open>`).
   - Typing anything into `.ui-nav-filter` automatically expands all matching journeys so search results are always visible immediately.
   - Inside expanded journeys with `subGroups`, render subtle 10px uppercase sub-group labels (`.sanc-subgroup-label`) with `margin-block: 10px 3px` — zero extra nesting depth, maximum scannability.
2. **Active Sidebar Pill Matches Journey Tone:**
   - Instead of every active sidebar link turning Emerald regardless of journey, set `--journey-color` and `--journey-soft` on each `.sanc-journey` container so an active tab inside **Plan** highlights in Warm Ochre tint (`--tone-ochre-soft` + crisp 3px inset-inline-start accent bar in `--tone-ochre`), **Create** in Sage Teal, **Publish** in Terracotta Coral, **Measure** in Dusty Slate, **Govern** in Botanical Plum, and **Today** in Emerald!
   - *Design rationale:* Directly fulfills *"slightly more colorful (not much) and use only matching colors"* while giving immediate spatial orientation (*"I am in the Coral publishing phase"*).
3. **Eliminate Triple Header Redundancy:**
   - **Top Sticky Shell Header (`.alpha-header`):** Brand mark (`M`) + workspace brand label (`MedSol`) + compact global tools (`⌘K Jump`, `Inbox` with dot, `Theme` sun/moon toggle, `EN/AR` pill, user avatar pill, `Sign out`). Remove the duplicate `<h1>` tab title from `.alpha-header` (or keep it strictly as compact context on mobile) so the page's single editorial `PageHero` owns the `<h1>` / display title! *Wait — check accessibility/tests:* Keep one `<h1 className="sanc-shell-title">` in `.alpha-header` at a sleek `1.05rem` weight 650 (acting as breadcrumb title) OR make `.alpha-header` carry the brand title (`MedSol Marketing OS`) and let each workspace `PageHero` render `<h2>` cleanly without repeating the Journey Ribbon title. **Recommended (lowest test churn, cleanest visual hierarchy):** Keep `.alpha-header` compact with brand + active tab title (`1.08rem`), simplify `.sanc-journey-bar` to show **`03 · Create & Review`** pill + **Honest Status pill** + **`Next: Approvals →`** chip (removing the repeated bold tab name in the ribbon!), and give each tab a clean `PageHero` with `<h2>` + max 8-word subtitle + primary CTA.
4. **Journey Ribbon (`sanc-journey-bar`) Upgrade:**
   - Left (`inset-inline-start`): Colored Journey Step Pill (`03 · Create & Review`), optional sub-group tag (`Visual & Motion`), and standardized compact Maturity/Honest-Status badge (`Simulation`, `Internal`, `Beta`) with hover tooltip.
   - Right (`inset-inline-end`): Subtle `Help` ghost link (when enabled) + **Contextual Next Step Chip** powered by `nextContextualStep(tabId, tabs)` tinted in the destination journey's botanical tone (`Next: Check readiness →`).
   - Mirror the arrow icon (`<IconArrow/>`) automatically in RTL via `html[dir="rtl"] .sanc-dir-icon { transform: scaleX(-1); }`.
5. **Command Palette (`⌘K`) Upgrade:**
   - Add keyboard ArrowUp / ArrowDown / Enter navigation and display **Sub-group + Journey tone dot** beside each result, plus quick-jump chips for the 6 journeys when the query is empty.
6. **Clean Up `TabManagement` (`app/app/tab-management.tsx`):**
   - Group rows by the **6 Sanctuary Journeys** (using `JOURNEY_STAGES`) instead of legacy 8-group `GROUP_ORDER`, showing each journey's colored dot and pill while still persisting the exact canonical `TabLayout` contract (`validateTabLayout`).

---

## Section 2: Harmonized 6-Tone Sanctuary Color System

Sanctuary uses a warm alabaster daylight canvas (`#FAF7F1`) and deep botanical forest-charcoal dark canvas (`#131816`) paired with **6 low-glare, nature-derived tones** calibrated to coexist on the same screen without visual vibration.

### 2.1 Master Botanical Tone Matrix (Light + Dark Mode Parity)

| Journey / Semantic Role | Tone Name | Light Primary (`--tone-*`) | Light Soft Surface (`--tone-*-soft`) | Light Ink on Soft (`--*-ink`) | Dark Primary (`--tone-*`) | Dark Soft Surface (`--tone-*-soft`) | Dark Ink on Soft (`--*-ink`) | Primary Usage |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **01 Today / Primary Brand** | **Emerald** | `#1D6B59` | `#E4F3EE` | `#124A35` | `#5EBA9F` | `#18322A` | `#A5E8C4` | Primary CTAs, Home, Dashboards, Healthy/Approved states |
| **02 Strategy & Plan** | **Warm Ochre** | `#C2842A` | `#FBF3E2` | `#7D5112` | `#E5B15E` | `#322614` | `#F8D59A` | Plans, Budgets, Goals, Calendar, Warnings / Pending review |
| **03 Create & Review** | **Sage Teal** | `#2A8276` | `#E4F4F1` | `#145249` | `#4BC2B2` | `#13312D` | `#9AE6DC` | Brand, Content, Creative, Media, Motion, Localization |
| **04 Approve & Publish** | **Terracotta Coral** | `#C86548` | `#FCEEE8` | `#8A3B24` | `#E58E72` | `#36211A` | `#F7BFA9` | Approvals, Readiness, Social, Email, Ads, High-attention queues |
| **05 Measure & Insights** | **Dusty Slate** | `#4C648B` | `#EBF0F8` | `#2E4161` | `#8AA5D4` | `#1C273A` | `#BFD2F2` | Performance, Reports, Trends, Knowledge, Simulation/Read-only badges |
| **06 AI & Governance** | **Botanical Plum** | `#625484` | `#F0EDF7` | `#423561` | `#A697CC` | `#262038` | `#D1C7EB` | AI Studio, Workflows, Users, Rules, Settings, Audit, Ops |

### 2.2 Semantic & Honest-Status Token Mapping

| Meaning | Badge Variant | Light Pill BG / Text | Dark Pill BG / Text | Compact Copy (EN / AR) |
| :--- | :--- | :--- | :--- | :--- |
| **Live / Verified / Approved** | `ok` | `#E6F4EC` / `#124A35` | `#162F22` / `#A5E8C4` | `Live` / `مباشر` · `Approved` / `معتمد` |
| **Pending / Needs Review / Internal** | `warn` | `#FDF3E2` / `#7A490D` | `#322614` / `#F9D69B` | `In review` / `قيد المراجعة` · `Internal only` / `داخلي فقط` |
| **Blocked / Overdue / Rejected / High Risk (R3–R4)** | `danger` | `#FDEEEF` / `#7D2730` | `#361A1E` / `#FBC0C6` | `Blocked` / `موقوف` · `Overdue` / `متأخر` |
| **Simulation / External Effects Off** | `sim` | `#EBF0F8` / `#2E4161` | `#1C273A` / `#BFD2F2` | `Simulation · No external send` / `محاكاة · دون إرسال خارجي` |
| **Advisory / AI Proposal** | `plum` | `#F0EDF7` / `#423561` | `#262038` / `#D1C7EB` | `AI proposal · Review required` / `مقترح ذكاء · يتطلب مراجعة` |
| **Beta / Preview** | `teal` | `#E4F4F1` / `#145249` | `#13312D` / `#9AE6DC` | `Beta` / `تجريبي` |

### 2.3 Color Restraint Rules ("Slightly More Colorful, Not Much")
- **Surface rule:** 88% of viewport stays calm neutral (`--canvas` `#FAF7F1` / `#131816` and `--surface` `#FFFFFF` / `#1B221F`).
- **Accent rule:** Color appears ONLY on:
  1. Top 3px KPI card accent bar (`.sanc-kpi::before`),
  2. Soft-tinted status/journey/category pills (`.sanc-pill-*`),
  3. Subtle tinted card header icon badges (28px rounded square in `--tone-*-soft` with `--tone-*` stroke),
  4. Active sidebar pill and active sub-tab pill,
  5. Data visualizations (`charts.tsx` 6-tone palette).
- **Never** flood full cards, tables, or forms with heavy saturated fills.
- **Contrast Guarantee:** Every ink-on-soft pairing above meets WCAG AA (≥ 4.5:1) in both Light and Dark themes. Primary buttons use `#FFFFFF` text on `#1D6B59` in Light mode (6.1:1) and `#101A17` text on `#5EBA9F` in Dark mode (8.4:1).

---

## Section 3: Shared Sanctuary UI Primitives & CSS Specification

Create a lightweight, zero-dependency shared primitive kit under **`apps/web/src/components/sanctuary/`** (exported from `apps/web/src/components/sanctuary/index.ts`), plus complementary CSS additions appended to the Sanctuary section of **`apps/web/src/app/design-system.css`**.

### 3.1 Component Directory Structure

```text
apps/web/src/components/sanctuary/
  index.ts            // Barrel exports
  PageHero.tsx        // Compact editorial page header + status pill + actions
  MetricStrip.tsx     // Responsive KPI row with botanical top-bar accent & optional sparkline
  SanctuaryCard.tsx   // Calm card container + SectionGrid + SplitPane
  SubTabPills.tsx     // Horizontal pill switcher (unifies composite multi-module tabs)
  FilterBar.tsx       // Search + filter bar + quick filter chips
  DataTable.tsx       // Responsive Sanctuary table + EntityList + StatusPill + HonestStatusBadge
  FeedbackStates.tsx  // EmptyState + LoadingState + ErrorBanner + InlineNotice
  ActionDrawer.tsx    // Collapsible inline create/edit panel + CompactForm + ConfirmBar
```

### 3.2 Exact TypeScript Prop Contracts (`exactOptionalPropertyTypes`-safe)

```ts
import type { ReactNode } from "react";
import type { JourneyTone } from "../../lib/workspace-journey";

export type StatusTone = "emerald" | "ochre" | "teal" | "coral" | "slate" | "plum" | "ok" | "warn" | "danger" | "sim" | "neutral";

/** 1. PageHero — Replaces verbose H2 + 40-word lead paragraphs across all 52 tabs. */
export interface PageHeroProps {
  title: string;
  /** Optional concise 1-line context — STRICT MAX 10 words. */
  subtitle?: string | undefined;
  /** Journey botanical tone used for subtle accent bar / kicker dot. */
  tone?: JourneyTone | undefined;
  /** Optional kicker (e.g. "03 · Create" or entity code). */
  kicker?: string | undefined;
  /** Standardized compact honest-status badge (e.g. Simulation / Internal / Review required). */
  honestStatus?: HonestStatusKind | undefined;
  /** Optional custom status pill next to title. */
  badge?: ReactNode | undefined;
  /** Primary & secondary actions aligned to inline-end. */
  actions?: ReactNode | undefined;
}

export type HonestStatusKind =
  | "SIMULATION"        // "Simulation · No external send"
  | "INTERNAL"          // "Internal records only"
  | "REVIEW_REQUIRED"   // "Human review required"
  | "ADVISORY"          // "Advisory only"
  | "DRY_RUN"           // "Dry-run · Not applied"
  | "EXTERNAL_OFF";     // "External effects off"

/** 2. MetricStrip & StatCard — Harmonized botanical KPI strip. */
export interface StatItem {
  id: string;
  label: string;
  value: string | number;
  sub?: string | undefined;
  tone?: JourneyTone | "danger" | undefined;
  href?: string | undefined;
  spark?: readonly number[] | undefined;
  badge?: string | undefined;
}
export interface MetricStripProps {
  items: readonly StatItem[];
  ariaLabel?: string | undefined;
}

/** 3. SanctuaryCard, SectionGrid & SplitPane */
export interface SanctuaryCardProps {
  title?: string | undefined;
  subtitle?: string | undefined;
  tone?: JourneyTone | undefined;
  badge?: ReactNode | undefined;
  actions?: ReactNode | undefined;
  /** Collapsible secondary card when true. */
  collapsible?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  children: ReactNode;
  className?: string | undefined;
}
export interface SectionGridProps {
  columns?: "auto" | "2" | "3" | undefined;
  children: ReactNode;
}
export interface SplitPaneProps {
  /** "wide-start" = 1.45fr / 1fr; "wide-end" = 320px / 1fr (studio nav + editor); "equal" = 1fr / 1fr */
  ratio?: "wide-start" | "wide-end" | "equal" | undefined;
  start: ReactNode;
  end: ReactNode;
}

/** 4. SubTabPills — Replaces stacked 3–10 section form walls with calm single-view tabs. */
export interface SubTabOption {
  id: string;
  label: string;
  count?: number | undefined;
  tone?: JourneyTone | undefined;
  badge?: string | undefined;
}
export interface SubTabPillsProps {
  items: readonly SubTabOption[];
  activeId: string;
  onChange: (id: string) => void;
  ariaLabel: string;
}

/** 5. FilterBar & SearchBar */
export interface FilterBarProps {
  search?: {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    ariaLabel?: string | undefined;
  } | undefined;
  children?: ReactNode | undefined; // Select filters / chips
  end?: ReactNode | undefined;      // Timestamp, result count, or reset button
}

/** 6. StatusPill, HonestStatusBadge, DataTable & EntityList */
export interface StatusPillProps {
  label: string;
  tone?: StatusTone | undefined;
  title?: string | undefined;
  dot?: boolean | undefined;
}
export interface HonestStatusBadgeProps {
  kind: HonestStatusKind;
  /** Optional custom concise label override (≤ 5 words). */
  label?: string | undefined;
  /** Optional full explanation exposed via hover tooltip / aria-label (never printed as a paragraph). */
  detail?: string | undefined;
}
export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: "start" | "end" | undefined;
  render: (row: T) => ReactNode;
}
export interface DataTableProps<T> {
  columns: readonly DataTableColumn<T>[];
  rows: readonly T[];
  rowKey: (row: T, index: number) => string;
  emptyTitle?: string | undefined;
  emptyAction?: ReactNode | undefined;
  caption?: string | undefined;
}
export interface EntityListProps {
  children: ReactNode;
  ariaLabel?: string | undefined;
}

/** 7. Feedback States */
export interface EmptyStateProps {
  title: string;
  /** Concise 1-line hint, max 12 words. */
  hint?: string | undefined;
  tone?: JourneyTone | undefined;
  action?: ReactNode | undefined;
}
export interface LoadingStateProps {
  variant?: "cards" | "list" | "table" | undefined;
  count?: number | undefined;
  label?: string | undefined;
}
export interface ErrorBannerProps {
  message: string;
  onRetry?: (() => void) | undefined;
  retryLabel?: string | undefined;
}
export interface InlineNoticeProps {
  message: string;
  tone?: "ok" | "warn" | "info" | "danger" | undefined;
  action?: ReactNode | undefined;
}

/** 8. ActionDrawer (inline collapsible create/edit surface), CompactForm & ConfirmBar */
export interface ActionDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  tone?: JourneyTone | undefined;
  children: ReactNode;
}
export interface CompactFormProps {
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  submitLabel: string;
  busy?: boolean | undefined;
  disabled?: boolean | undefined;
  cancelLabel?: string | undefined;
  onCancel?: (() => void) | undefined;
  children: ReactNode;
}
export interface ConfirmBarProps {
  summary: string;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean | undefined;
  busy?: boolean | undefined;
  onConfirm: () => void;
  onCancel: () => void;
}
```

### 3.3 Exact CSS Additions & Dark/RTL Fixes for `apps/web/src/app/design-system.css`

Append the following rules to the end of `apps/web/src/app/design-system.css` (and remove any reliance on inline `#124d83` / `#f8fafc` styles across legacy screens):

```css
/* ==========================================================================================
 * SANCTUARY PRIMITIVES + DARK MODE & RTL HARDENING
 * ========================================================================================== */

/* 1. Dark-mode parity fixes for older ui-* / ws-form / alpha-* classes under data-theme="dark" */
html[data-theme="dark"] .ui-column { background: var(--surface-2); border: 1px solid var(--line); }
html[data-theme="dark"] .ui-badge,
html[data-theme="dark"] .ui-count,
html[data-theme="dark"] .ui-tag { background: var(--surface-2); color: var(--ink-2); }
html[data-theme="dark"] .ui-badge-sim,
html[data-theme="dark"] .ui-tag-simulation { background: var(--sim-50); color: var(--sim-ink); }
html[data-theme="dark"] .ui-tag-internal { background: var(--warn-50); color: var(--warn-ink); }
html[data-theme="dark"] .ui-tag-beta { background: var(--accent-50); color: var(--accent-ink); }
html[data-theme="dark"] .ui-chip-on { background: var(--brand) !important; color: #101A17 !important; border-color: var(--brand) !important; }
html[data-theme="dark"] .ui-lessons li,
html[data-theme="dark"] .ui-fieldset,
html[data-theme="dark"] pre,
html[data-theme="dark"] th { background: var(--surface-2); color: var(--ink-2); }
html[data-theme="dark"] .ws-form input:not([type=checkbox]),
html[data-theme="dark"] .ws-form select,
html[data-theme="dark"] .ws-form textarea { background: var(--surface); color: var(--ink); border-color: var(--line-2); }
html[data-theme="dark"] .ui-skeleton-grid > div,
html[data-theme="dark"] .ui-skeleton-list > div,
html[data-theme="dark"] .ui-skeleton-line {
  background: linear-gradient(90deg, var(--surface-2) 0, var(--hover) 40%, var(--surface-2) 80%);
  background-size: 800px 100%;
}
html[data-theme="dark"] .ui-toast-ok { background: var(--ok-50); border-color: color-mix(in srgb, var(--ok) 35%, transparent); color: var(--ok-ink); }
html[data-theme="dark"] .ui-toast-error { background: var(--danger-50); border-color: color-mix(in srgb, var(--danger) 35%, transparent); color: var(--danger-ink); }

/* 2. Botanical Tone-Scoped Sidebar Journeys & Sub-Groups */
.sanc-journey[data-tone="emerald"] { --j-accent: var(--tone-emerald); --j-soft: var(--tone-emerald-soft); --j-ink: var(--ok-ink); }
.sanc-journey[data-tone="ochre"]   { --j-accent: var(--tone-ochre);   --j-soft: var(--tone-ochre-soft);   --j-ink: var(--ochre-ink); }
.sanc-journey[data-tone="teal"]    { --j-accent: var(--tone-teal);    --j-soft: var(--tone-teal-soft);    --j-ink: var(--accent-ink); }
.sanc-journey[data-tone="coral"]   { --j-accent: var(--tone-coral);   --j-soft: var(--tone-coral-soft);   --j-ink: var(--coral-ink); }
.sanc-journey[data-tone="slate"]   { --j-accent: var(--tone-slate);   --j-soft: var(--tone-slate-soft);   --j-ink: var(--slate-ink); }
.sanc-journey[data-tone="plum"]    { --j-accent: var(--tone-plum);    --j-soft: var(--tone-plum-soft);    --j-ink: var(--plum-ink); }

.sanc-journey .sanc-journey-list a[aria-current="page"],
.sanc-journey .sanc-journey-list a[aria-current="location"] {
  background: var(--j-soft, var(--brand-50)) !important;
  color: var(--j-ink, var(--brand-600)) !important;
  font-weight: 650 !important;
  box-shadow: inset 3px 0 0 var(--j-accent, var(--brand)) !important;
}
html[dir="rtl"] .sanc-journey .sanc-journey-list a[aria-current="page"],
html[dir="rtl"] .sanc-journey .sanc-journey-list a[aria-current="location"] {
  box-shadow: inset -3px 0 0 var(--j-accent, var(--brand)) !important;
}
.sanc-subgroup-label {
  font-size: .64rem; font-weight: 700; text-transform: uppercase; letter-spacing: .09em;
  color: var(--faint); padding-inline: 10px; margin-block: 8px 2px;
}

/* 3. PageHero (Compact Workspace Header) */
.sanc-page-hero {
  display: flex; align-items: flex-end; justify-content: space-between; gap: 14px; flex-wrap: wrap;
  padding: 16px 20px; border-radius: var(--radius);
  background: var(--surface); border: 1px solid var(--line); box-shadow: var(--shadow);
  border-inline-start: 4px solid var(--hero-accent, var(--brand));
}
.sanc-page-hero-main { min-inline-size: 0; flex: 1 1 280px; }
.sanc-page-hero-top { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.sanc-page-hero h2 { margin: 0; font-size: 1.32rem; font-weight: 700; letter-spacing: -.02em; color: var(--ink); }
.sanc-page-hero-sub { margin: 4px 0 0; font-size: .86rem; color: var(--muted); max-inline-size: 58ch; }
.sanc-page-hero-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }

/* 4. SanctuaryCard & Layout Grids */
.sanc-card {
  background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius);
  box-shadow: var(--shadow); padding: 18px 20px; min-inline-size: 0;
}
.sanc-card-head {
  display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
  margin-block-end: 12px;
}
.sanc-card-title { margin: 0; font-size: 1.02rem; font-weight: 700; color: var(--ink); display: flex; align-items: center; gap: 8px; }
.sanc-card-sub { margin: 2px 0 0; font-size: .8rem; color: var(--muted); }
.sanc-grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); gap: 16px; }
.sanc-grid-3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); gap: 14px; }
.sanc-split-studio { display: grid; grid-template-columns: minmax(250px, 320px) minmax(0, 1fr); gap: 16px; align-items: start; }

/* 5. ActionDrawer & ConfirmBar */
.sanc-drawer {
  background: var(--surface); border: 1px solid var(--line-2); border-radius: var(--radius);
  border-block-start: 3px solid var(--drawer-accent, var(--brand));
  padding: 16px 20px; box-shadow: var(--shadow);
}
.sanc-drawer-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-block-end: 12px; }
.sanc-confirm-bar {
  display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
  padding: 12px 16px; border-radius: var(--radius-sm);
  background: var(--warn-50); border: 1px solid color-mix(in srgb, var(--warn) 35%, transparent); color: var(--warn-ink);
}
.sanc-confirm-bar-danger {
  background: var(--danger-50); border-color: color-mix(in srgb, var(--danger) 35%, transparent); color: var(--danger-ink);
}

/* 6. Honest Status Pill & Compact Semantic Pills */
.sanc-pill-ok     { background: var(--ok-50);     color: var(--ok-ink); }
.sanc-pill-warn   { background: var(--warn-50);   color: var(--warn-ink); }
.sanc-pill-danger { background: var(--danger-50); color: var(--danger-ink); }
.sanc-pill-sim    { background: var(--sim-50);    color: var(--sim-ink); }
.sanc-pill-neutral { background: var(--surface-2); color: var(--ink-2); }
.sanc-honest-badge {
  display: inline-flex; align-items: center; gap: 5px;
  padding: 3px 10px; border-radius: 999px; font-size: .72rem; font-weight: 650;
  white-space: nowrap; cursor: help;
}

/* 7. EntityList & Quiet Empty States */
.sanc-entity-list { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
.sanc-entity-row {
  display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap;
  padding: 13px 16px; border-radius: 14px;
  background: var(--surface); border: 1px solid var(--line);
  transition: border-color .14s ease, box-shadow .14s ease;
}
.sanc-entity-row:hover { border-color: var(--line-2); box-shadow: var(--shadow); }
.sanc-empty {
  text-align: center; padding: 34px 20px; border-radius: var(--radius);
  border: 1px dashed var(--line-2); background: var(--surface);
  display: grid; justify-items: center; gap: 6px;
}
.sanc-empty h3 { margin: 0; font-size: 1rem; color: var(--ink); }
.sanc-empty p { margin: 0; font-size: .84rem; color: var(--muted); max-inline-size: 42ch; }

/* 8. Logical RTL Mirroring */
html[dir="rtl"] .sanc-dir-icon { transform: scaleX(-1); }
html[dir="rtl"] .sanc-page-hero,
html[dir="rtl"] .sanc-card,
html[dir="rtl"] .sanc-entity-row { text-align: start; }

@media (max-width: 960px) {
  .sanc-split-studio { grid-template-columns: minmax(0, 1fr); }
}
```

---

## Section 4: Radical Wording-Reduction & Microcopy Guidelines

Every single tab must pass the **3-Second Scan Test**: a marketer should understand *where they are, what needs attention, and what button to click* within 3 seconds — with zero paragraphs to read.

### 4.1 The Seven Copy Laws

1. **No Instructional Paragraphs:** Delete every 2–4 sentence intro paragraph explaining how the feature works or reiterating system architecture.
2. **8-Word Subtitle Ceiling:** `PageHero.subtitle` is optional and NEVER exceeds 8 words (or omitted entirely when the title is obvious, e.g., *Dashboards*, *Approvals*, *Reports*).
3. **Honest Status = Pill, Not Paragraph:** Never repeat `"No live posting, email sending, ad spend, or external network calls..."` in prose. Use `<HonestStatusBadge kind="SIMULATION" />` (`Simulation · No external send`) with full compliance text tucked into the `title` tooltip / `aria-label`.
4. **Zero Internal Engineering Jargon:** Strip tranche codes (`R3-H`, `R3-I`, `R2`, `K10`, `X1`, `E16`, `MKT-SPECIALIST-` hints) from user-facing headings.
5. **Action-First Verbs (1–3 Words):** Replace `"Capture current closeout evidence"` → `"Record closeout"`; `"Submit for independent review"` → `"Submit for approval"`; `"Record independent decision"` → `"Submit decision"`; `"Create draft allocation"` → `"New allocation"`.
6. **Compact Empty States:** Max 1 heading (3–5 words) + 1 short action prompt (≤ 8 words) + 1 primary button. Never write `"No X yet — ask your marketing administrator to..."` when a clean `"No service types"` + CTA suffices.
7. **Bilingual EN + Arabic Parity:** Every new label and microcopy string goes through `usePilotMessages()` (`tr(...)`) or `SHELL_MESSAGES`, using concise Arabic equivalents (`محاكاة`, `داخلي فقط`, `جديد`, `إرسال للموافقة`) that never wrap awkwardly in RTL pills.

### 4.2 Concrete Before → After Microcopy Transformations

| Screen | Before (Current Codebase Bloat) | After (Sanctuary Radical Clarity) |
| :--- | :--- | :--- |
| `content` | *"Draft social posts, emails, search ads, blog outlines and full plans for marketing moments. Every draft is internal: it is checked for length, tone and risky claims, and must be reviewed and approved by people before any use."* (38 words) | Subtitle: `AI & template drafts` · Badge: `Human review required` |
| `compliance` | *"Checks run against your organization's approved rulebooks. Passing them means 'ready for a human reviewer', never 'compliant': sign-off stays with your named regulatory or medical reviewer."* (27 words) | Subtitle: `Rulebook pre-checks & MLR rounds` · Badge: `Human sign-off required` |
| `workflows` | *"Design workflows from agent, human and approval steps. Every agent result passes a human review. Releases need an offline signature and a second administrator; runs happen inside..."* (31 words) | Subtitle: `Agent & approval workflow builder` · Badge: `Simulation` |
| `budget` | *"Internal allocations and manual evidence. No payments, ERP orders or external launches are executed."* (14 words + 10 stacked forms) | Subtitle: `Allocations, purchasing & closeout` · Badge: `Internal only` + 4 Sub-Tab Pills |
| `email` | *"Test permissioned audience snapshots, withdrawals, complaints and email eligibility without live contacts, mailboxes or ESP credentials. All recipients are synthetic..."* (28 words) | Subtitle: `Audiences, education & loyalty` · Badge: `Simulation · No external send` |
| `knowledge` | *"R3-H · Governed Knowledge & Agent Learning — Curate tenant-specific evidence with immutable source digests and human review. Search combines PostgreSQL full-text..."* (40+ words across 5 stacked studios) | Title: `Knowledge & memory` · Subtitle: `Documents, vault & agent memory` · 4 Sub-Tab Pills |
| `ads` | *"Deterministic fixture data. No live ad accounts, spend or campaign changes. Approved recommendations are not applied."* (16 words) | Subtitle: `Pacing, fatigue & recommendations` · Badge: `Simulation · No ad spend` |
| `tab-management` | *"Choose which workspaces your organization uses, their order and names, and which tabs each role sees first. People only see tabs their role permits; turning a tab off here never grants access. Home, Inbox, Users & roles, Settings and this page are locked on."* (44 words) | Subtitle: `Visibility, order & role pins` · Badge: `Admin only` |
| `quality` | *"Paste a comment, message or email that mentions a side effect, injury or product problem. The system only screens keywords and routes it to your quality owner..."* (30 words) | Subtitle: `Safety signals & CAPA cases` · Badge: `Triage routing only` |
| `market-intelligence` | *"Intelligence is assembled exclusively from existing tenant-owned, human-reviewed LearningSignals and eligible source documents. Source-host diversity and observation recency..."* (45+ words) | Subtitle: `Reviewed evidence & topic watches` · Badge: `Reviewed signals only` |

---

## Section 5: Complete 52-Tab UX Redesign Matrix

Every single one of the **52 canonical workspace tabs** is mapped below. Engineers should implement each tab using its assigned **Journey Tone**, **UX Archetype**, **Sub-Tab Pills** (for composite tabs), **Copy Reduction**, **Honest-Status Badge**, and **Contextual Next Step**.

### Legend — 6 UX Archetypes
- **Command**: Hero + KPI strip + visual charts / split summary cards
- **Planner**: PageHero + KPI strip + FilterBar + Kanban / Calendar / Cards + `+ New` ActionDrawer
- **Studio**: PageHero + SubTabPills (if multi-module) + SplitPane (navigator/controls + live preview/editor)
- **Queue**: PageHero + KPI counters + FilterBar + scannable EntityList + decision/action bar
- **Channel**: PageHero + HonestStatusBadge + SubTabPills + KPI strip + controlled channel actions
- **Ledger**: PageHero + KPI strip + SubTabPills + DataTable / clean structured cards + ConfirmBar

---

### Journey 01 — Today (`today` · Emerald `#1D6B59`) — 5 Tabs

| # | Tab ID | Sub-Group | Archetype | Key Visual & Layout Upgrade | Specific Copy Reductions | Honest-Status Badge | Next Step → |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `home` | — | Command | Keep Sanctuary Hero + 3 KPIs + 6-Step Lifecycle Stepper + Split Priorities/Moments; add quick-filter pill on priorities & remove redundant greeting boilerplate. | Keep ultra-minimal (≤ 5 words per card). | None (`LIVE`) | `dashboards` (Open dashboards) |
| 2 | `dashboards` | — | Command | **Visual benchmark.** Keep 8 views (`sanc-dash-nav`), SVG charts, KPI sparklines; refine Customize editor into `ActionDrawer`. | Strip verbose "Add widgets to customize..." → `"No widgets yet"`. | Per-widget `Simulated` pill | `campaigns` (Open campaigns) |
| 3 | `inbox` | — | Queue | `PageHero` + `SubTabPills` (**Notifications** · **My Sessions** — stops stacking `MySessions` at bottom); move Preferences into `ActionDrawer`; add unread/all toggle chips. | Cut 18-word lead `"· updates from approvals, AI runs..."` → `"Unread"` KPI pill only. | None (`LIVE`) | `approvals` (Review approvals) |
| 4 | `tasks` | — | Planner | **Major de-clutter:** `PageHero` + 4 KPIs (Open, In review, Overdue, Requests) + `SubTabPills` (**Board** · **Requests** · **Capacity & Rollover** · **Service Catalog** · **Weekly Plan**); collapse all create forms into `+ New task` / `+ New request` `ActionDrawer`. | Cut `"Human tasks and independent acceptance..."` → subtitle `"Tasks, intake & capacity"`. | `Beta` (shell) | `campaigns` (View campaigns) |
| 5 | `support` | — | Queue | `PageHero` + `SubTabPills` (**Guides** · **My Requests / Queue** · **Diagnostics**) combining `SupportDesk` + `SupportDepth`; move Raise Request into `+ New ticket` `ActionDrawer`. | Cut `"Get help with a task or report a problem..."` → `"Guides & tickets"`. | `Beta` | `home` (Back to Home) |

---

### Journey 02 — Strategy & Plan (`plan` · Warm Ochre `#C2842A`) — 10 Tabs

| # | Tab ID | Sub-Group | Archetype | Key Visual & Layout Upgrade | Specific Copy Reductions | Honest-Status Badge | Next Step → |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 6 | `company` | Foundations | Ledger | `PageHero` + `SubTabPills` (**Profile** · **Products & Audiences** · **Competitors & Channels** · **Import Context** · **Agency Clients**) so 6 long form sections become clean tabbed cards. | Cut `"Marketing context for agents. Leave unknown fields blank."` → `"Organization marketing profile"`. | `Beta` | `goals` (Set goals & KPIs) |
| 7 | `goals` | Foundations | Ledger | `PageHero` + KPI strip (Active goals, On track, Off track, Custom KPIs) + `SubTabPills` (**Quarterly Objectives** · **Goals & KPIs** · **Custom KPIs** · **KPI Depth**); move create forms into `ActionDrawer`. | Cut `"Manual observed results only. Off-track proposals..."` → `"Objectives & KPI targets"`. | `INTERNAL` (`Internal records only`) | `budget` (Plan budgets) |
| 8 | `budget` | Foundations | Ledger | **Major de-clutter (currently 10 stacked sections!):** `PageHero` + Currency KPI strip with `StackedBudgetBar` + `SubTabPills` (**Allocations** · **Procurement & POs** · **Launches & Portfolio** · **Closeout & Settlement**); collapse every create form behind `+ New` `ActionDrawer`. | Cut `"Internal allocations and manual evidence. No payments, ERP orders..."` → `"Allocations, purchasing & closeout"`. | `INTERNAL` (`Internal only · No payouts`) | `campaigns` (Open campaigns) |
| 9 | `campaigns` | Campaigns | Planner | Upgrade `CampaignsBoard`: replace `ui-stats` with `MetricStrip` (Ochre/Emerald/Coral/Teal accents), fix dark-mode `.ui-column` styling, wrap create form in `ActionDrawer`, add stage count pills. | Already concise (`"Proposal to close-out."`) — trim long inline form hints. | None (`LIVE`) | `strategy` (Write strategy) |
| 10 | `strategy` | Campaigns | Ledger | `PageHero` + campaign selector in `FilterBar` + structured 2-column `SanctuaryCard` layout (Positioning & Audiences | Tactics, Budget & Scenarios) + inline approval status bar. | Cut 25-word lead `"Write the plan behind each campaign..."` → `"Campaign positioning & tactics"`. | `INTERNAL` (`Planned only · No spend`) | `journey` (Walk campaign journey) |
| 11 | `journey` | Campaigns | Planner | **Reassigned from Create.** `PageHero` + campaign picker in `FilterBar` + horizontal Sanctuary stage stepper (`Objective → Strategy → Creative → Approval → Publish → Learn`) with color-coded stage cards. | Cut `"Walk one campaign through every stage..."` → `"End-to-end campaign stages"`. | `SIMULATION` (`Simulation · No external send`) | `calendar` (Check calendar) |
| 12 | `calendar` | Campaigns | Planner | `PageHero` + `SubTabPills` (**Editorial Schedule** · **Moments & Observances**) unifying `EditorialCalendarStudio` + `ObservanceCalendarStudio` (remove legacy inline `#124d83` styles in both!). *(Also remove dead `case "calendar"` in `tab-content.tsx`.)* | Cut `"See what is scheduled, fix clashes..."` → `"Schedule & awareness moments"`. | None (`LIVE`) | `content` (Draft content) |
| 13 | `events` | Live & Field | Planner | **Major de-clutter:** `PageHero` + KPI strip (Events, Registered, Waitlist, Consented leads) + `SubTabPills` (**Events** · **Creators** · **Internal Comms** · **Handoffs**); move New Event / Vendor / Attendee forms into `ActionDrawer` & `<details>`. | Cut 22-word lead `"Planning and internal evidence only. Registration uses synthetic..."` → `"Events, creators & comms"`. | `SIMULATION` (`Synthetic registration`) | `field` (Field marketing) |
| 14 | `field` | Live & Field | Planner | `PageHero` + KPI strip (Placements, Inventory, Observations, Co-funding) + `SubTabPills` (**Placements** · **Inventory & Recall** · **Trade Observations** · **Co-funding & Invoices** · **Handoffs**). | Cut `"Manual evidence and inventory only. No placement, payment..."` → `"Offline & trade execution"`. | `INTERNAL` (`Internal records only`) | `engagements` (Professional engagement) |
| 15 | `engagements` | Live & Field | Ledger | `PageHero` + KPI strip (Engagements, Pending review, Disclosures) + `FilterBar` + clean `EntityList` cards + `+ Draft engagement` `ActionDrawer`. | Cut 25-word regulated-pack prose → `"HCP engagements & disclosures"`. | `REVIEW_REQUIRED` (`Approval required`) | `brand` (Check brand voice) |

---

### Journey 03 — Create & Review (`create` · Sage Teal `#2A8276`) — 10 Tabs

| # | Tab ID | Sub-Group | Archetype | Key Visual & Layout Upgrade | Specific Copy Reductions | Honest-Status Badge | Next Step → |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 16 | `brand` | Brand & Copy | Studio | `PageHero` + `SubTabPills` (**Voice & Character** · **Claim Policy** · **Voice Evidence** · **Try Scorer**); upgrade `ws-form` into clean `SplitPane` with color/tone chips. | Cut 28-word lead `"Describe how the brand sounds. Every new AI..."` → `"Voice rules & claim guardrails"`. | `Beta` | `templates` (Browse templates) |
| 17 | `templates` | Brand & Copy | Studio | `PageHero` + `FilterBar` + `SectionGrid` (3-col visual template cards with layer badges & quick preview) + `+ New template` `ActionDrawer`. | Cut `"Only the existing structured renderer's real text..."` → `"Reusable brand templates"`. | `INTERNAL` (`Structured layers only`) | `content` (Open Content studio) |
| 18 | `content` | Brand & Copy | Studio | `PageHero` (with AI model/budget pill) + `SubTabPills` (**AI & Template Drafts** · **Copy Variants**) + `SplitPane` (Drafts list | Editor & quality flags) + `+ New draft` `ActionDrawer`. | Cut 38-word lead + bottom disclaimer → `"AI & template drafts"`. | `REVIEW_REQUIRED` (`Human review required`) | `creative` (Open Creative studio) |
| 19 | `creative` | Visual & Motion | Studio | **Legacy studio overhaul:** Replace raw inline styles in `CreativeGovernanceStudio` with Sanctuary tokens; unify `CreativeGovernanceStudio` + `RepurposingBoard` under `SubTabPills` (**Assets & Revisions** · **Repurposing** · **Series & Translation**). | Remove internal DAM comment prose & raw `sha256:` helper walls; concise 2-word field labels. | `INTERNAL` (`Internal DAM · No upload`) | `collateral` (Build collateral) |
| 20 | `collateral` | Visual & Motion | Studio | `PageHero` + `SubTabPills` (**Drafts & Decks** · **Regulated Check** · **Exports**) unifying `CollateralStudio` + `RegulatedCollateralCheck` + `CollateralExports`; `SplitPane` editor + live slide preview card. | Cut `"Editable structured drafts bound to..."` → `"Presentations & sales collateral"`. | `INTERNAL` (`Preview only`) | `media` (Edit media) |
| 21 | `media` | Visual & Motion | Studio | `PageHero` + `SubTabPills` (**Edit Proposals** · **Render Queue**) unifying `MediaEditor` + `MediaRenders`; `SplitPane` (controls | live placement outline preview). | Cut `"Save an edit recipe for a current asset revision..."` → `"Photo & video edit recipes"`. | `Beta` | `motion` (Open Motion studio) |
| 22 | `motion` | Visual & Motion | Studio | `PageHero` + `SubTabPills` (**Storyboards** · **Renders** · **Licensed Music**); replace raw `ws-form` with `SplitPane` storyboard builder & scene cards. | Cut 29-word lead `"Build short product and launch videos..."` → `"Storyboard video builder"`. | `INTERNAL` (`Server render · No posting`) | `localization` (Localize assets) |
| 23 | `localization` | Rights & Compliance | Studio | `PageHero` + `FilterBar` (market/language) + clean `SanctuaryCard` wrapper around `ContentLifecyclePanel` with locale status pills & release readiness chips. | Concise subtitle `"Regional adaptation & release"`. | `Beta` | `ugc` (Verify UGC rights) |
| 24 | `ugc` | Rights & Compliance | Queue | `PageHero` + `SubTabPills` (**Rights Library** · **Acquisition** · **Advocacy** · **Rights Usage**) unifying `UgcRights` + `RightsAcquisition` + `AdvocacyProgrammes` + `RightsUsage`; collapse create forms into `ActionDrawer`. | Cut `"Manual rights evidence only. Nothing is fetched..."` → `"Licensed UGC & usage rights"`. | `INTERNAL` (`Manual rights evidence`) | `compliance` (Regulated review) |
| 25 | `compliance` | Rights & Compliance | Queue | `PageHero` + KPI strip (Materials, Open MLR comments, Rulebooks) + `SubTabPills` (**Materials & MLR** · **Claim References** · **Rulebooks**); replace raw inline styles in `RegulatedReview` & `MlrRounds`. | Cut 30-word rulebook disclaimer → `"Rulebook checks & MLR rounds"`. | `REVIEW_REQUIRED` (`Sign-off stays with reviewer`) | `approvals` (Go to Approvals) |

---

### Journey 04 — Approve & Publish (`ship` · Terracotta Coral `#C86548`) — 8 Tabs

| # | Tab ID | Sub-Group | Archetype | Key Visual & Layout Upgrade | Specific Copy Reductions | Honest-Status Badge | Next Step → |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 26 | `approvals` | Sign-off & Readiness | Queue | `PageHero` + KPI strip (Waiting for me, High risk R3–R4, Expiring soon) + `SubTabPills` (**Pending Queue** · **Approval Cover**); replace `<fieldset>` filters with `.sanc-filter-bar`; elevate batch decision panel into sticky `ConfirmBar`. | Keep ultra-crisp `"Maker ≠ checker decisions"`; trim repetitive card field prefixes. | None (`LIVE`) | `readiness` (Check readiness) |
| 27 | `readiness` | Sign-off & Readiness | Planner | **Reassigned from Measure & Legacy overhaul:** Strip all inline `#124d83` styles from `CampaignReadinessBoard`; add `PageHero`, `MetricStrip` (Ready, Blocked, Pending review), `FilterBar`, clean `DataTable` with blocker pills & direct Fix links. | Strip technical `"Authoritative tenant campaign listing..."` error wording; subtitle `"Pre-launch blockers by campaign"`. | None (`LIVE`) | `social` (Open Social) |
| 28 | `social` | Channels & Demand | Channel | **Major overhaul:** Remove outer `<details>` wrapper in `SocialPublishing`; add `PageHero` + `SubTabPills` (**Publication Queue** · **Editorial Calendar** · **Discussion Triage**); replace raw preflight walls with visual gate checklist & `ActionDrawer` for planning/simulation. | Strip `"R2 publication sandbox and reconciliation"` → `"Social publishing"`. | `SIMULATION` (`Simulation · No external post`) | `community` (Monitor community) |
| 29 | `community` | Channels & Demand | Queue | `PageHero` + clean `SanctuaryCard` styling inside `SocialDiscussionTriageLab` (strip legacy inline styles); add sentiment/safety pill badges & quick route-to-Quality CTA. | Cut `"Sort incoming comments and messages..."` → `"Comments, replies & safety routing"`. | `SIMULATION` (`Simulation · Manual intake`) | `email` (Email journeys) |
| 30 | `email` | Channels & Demand | Channel | **Legacy overhaul + de-stack:** Replace inline styles in `SyntheticEmailStudio`; unify `SyntheticEmailStudio` + `EducationJourneys` + `LoyaltyLedger` under `SubTabPills` (**Email Lab** · **Education Journeys** · **Loyalty Ledger**). | Cut 28-word synthetic disclaimer → `"Audiences, education & loyalty"`. | `SIMULATION` (`Simulation · No email sent`) | `ads` (Advertising) |
| 31 | `ads` | Channels & Demand | Channel | `PageHero` + 4-card `MetricStrip` (Spend vs Plan with bar, CTR, Conversions, Qualified leads) + status chips (Fatigue / Budget) + `+ New recommendation` `ActionDrawer` + clean proposal `EntityList`. | Cut `"Deterministic fixture data. No live ad accounts..."` → `"Pacing, fatigue & recommendations"`. | `SIMULATION` (`Fixture data · No ad spend`) | `web` (Website checks) |
| 32 | `web` | Channels & Demand | Channel | `PageHero` + `MetricStrip` (Pages checked, Issues, Ready) + `+ Run HTML check` `ActionDrawer` + clean `EntityList` with pass/warn pills. | Cut `"Static checks on supplied HTML only..."` → `"Landing page & HTML checks"`. | `SIMULATION` (`Static checks · No crawl`) | `leads` (Leads pipeline) |
| 33 | `leads` | Channels & Demand | Queue | `PageHero` + KPI strip (Total leads, Qualified, Ready for CRM) + `FilterBar` + clean `EntityList` cards + `+ Record lead` `ActionDrawer`. | Cut `"Simulation records only, synthetic .test..."` → `"Lead scoring & CRM handoff"`. | `SIMULATION` (`Synthetic leads · No CRM call`) | `performance` (Measure results) |

---

### Journey 05 — Measure & Insights (`measure` · Dusty Slate `#4C648B`) — 5 Tabs

| # | Tab ID | Sub-Group | Archetype | Key Visual & Layout Upgrade | Specific Copy Reductions | Honest-Status Badge | Next Step → |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 34 | `performance` | Performance | Command | **Legacy overhaul + de-stack:** Strip inline `#124d83`/`#f8fafc` styles from `PerformanceConsole` and its 4 sub-studios; use `PageHero` + `SubTabPills` (**Measured KPIs** · **Revenue Scenarios** · **Conversion Lab** · **Experiments** · **Pricing**) + `MetricStrip` (CTR, Click-to-Lead, Qualification, Pending reviews) + `BarChart`. | Trim verbose reconciliation disclaimers into `HonestStatusBadge` tooltip; subtitle `"Reviewed campaign KPIs & labs"`. | `INTERNAL` (`Internal & synthetic labs`) | `reports` (Generate reports) |
| 35 | `reports` | Performance | Ledger | `PageHero` + `SubTabPills` (**Run & Export** · **Scheduled** · **Workspace Usage**); replace inline `#124d83` Run button & raw inputs with `.sanc-filter-bar` + `MetricStrip` for report summaries + Sanctuary `DataTable`. | Cut `"Read-only reports from the system of record..."` → `"Exportable & scheduled reports"`. | `INTERNAL` (`Internal records`) | `dashboards` (Executive dashboards) |
| 36 | `trends` | Intelligence & Knowledge | Ledger | **Reassigned from Create.** `PageHero` + `SubTabPills` (**Trend Radar** · **Competitor Benchmark** · **Review Queue** · **Baselines**); collapse Record Observation into `ActionDrawer`; add trend velocity bar visuals. | Cut `"Built only from observations your team records..."` → `"Observed trends & competitors"`. | `INTERNAL` (`Team-recorded · No scraping`) | `market-intelligence` (Market intelligence) |
| 37 | `market-intelligence` | Intelligence & Knowledge | Ledger | **Legacy overhaul:** Strip inline styles from `MarketIntelligenceStudio`; add `PageHero` + `SubTabPills` (**Evidence Briefs** · **Topic Watches**) + `MetricStrip` (Reviewed signals, Distinct hosts, Active watches). | Cut 45-word `"Intelligence is assembled exclusively..."` prose → `"Evidence briefs & topic watches"`. | `INTERNAL` (`Reviewed signals only`) | `knowledge` (Knowledge & memory) |
| 38 | `knowledge` | Intelligence & Knowledge | Ledger | **Reassigned from Govern + Major de-stack (currently 5 stacked studios!):** `PageHero` + `SubTabPills` (**Documents** · **Encrypted Vault** · **Conflicts** · **Knowledge Fabric** · **Memory Graph**); strip inline styles & `"R3-H"` / `"R3-I"` jargon from `KnowledgeFabricStudio` & `MemoryGraphStudio`. | Strip `"R3-H · Governed Knowledge..."` and `"R3-I · Agent Memory..."` → `"Documents, vault & agent memory"`. | `REVIEW_REQUIRED` (`Human-curated evidence`) | `agents` (Configure AI agents) |

---

### Journey 06 — AI & Governance (`govern` · Botanical Plum `#625484`) — 14 Tabs

| # | Tab ID | Sub-Group | Archetype | Key Visual & Layout Upgrade | Specific Copy Reductions | Honest-Status Badge | Next Step → |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 39 | `agents` | AI Studio | Studio | **De-stack 3 modules:** `PageHero` + KPI strip (13 Agents, 10 Brains, Active teams) + `SubTabPills` (**Brain Wiring & Runs** · **Agent Teams** · **Service Levels**) unifying `BrainWiring` + `TeamBuilder` + `AgentSla`. | Cut `"The 13 AI agents and their 10 brains use these engines..."` → `"Agent brains, teams & SLAs"`. | `ADVISORY` (`Proposals only · Human review`) | `workforce` (AI workforce) |
| 40 | `workforce` | AI Studio | Studio | **De-stack 5 sections:** `PageHero` + `SubTabPills` (**Profiles & Teaching** · **Conversations** · **Run Supervision** · **Recorded Runtime** · **Runtime Studio**); collapse forms into `ActionDrawer`; render runtime metrics as `MetricStrip`. | Cut `"Simulation profiles only — no new executing agents..."` & long supervision paragraph → `"Agent profiles, supervision & runtime"`. | `SIMULATION` (`Simulation profiles`) | `workflows` (Workflow studio) |
| 41 | `workflows` | AI Studio | Studio | `PageHero` + runtime status pills (Execution on/off, Signer status) + `SplitPane` (Drafts & Releases list | `WorkflowCanvas` & editor) + `+ New workflow` `ActionDrawer`. | Cut 31-word `"Design workflows from agent, human..."` → `"Agent & approval workflow builder"`. | `SIMULATION` (`Offline signed runs`) | `blueprints` (Blueprint studio) |
| 42 | `blueprints` | AI Studio | Studio | `PageHero` + `SubTabPills` (**Lineage & Versions** · **Compare** · **Signed Packages & Import**); replace raw `ws-form` blocks with clean Sanctuary cards and diff pills. | Cut 25-word lead `"Every workflow and team definition..."` → `"Version lineage & portable kits"`. | `SIMULATION` (`Recompiled on import`) | `users` (Manage access) |
| 43 | `users` | Access & Workspace | Ledger | **De-stack 3 modules:** `PageHero` + `SubTabPills` (**Users** · **Roles & Permissions** · **Org Structure**) unifying `UsersAdmin` + `RolesAdmin` + `OrgStructure`; move Invite User into `+ Invite user` `ActionDrawer`. | Cut `"Invite teammates, choose what they can do..."` → `"Users, roles & org structure"`. | None (`LIVE`) | `rules` (Approval rules) |
| 44 | `rules` | Access & Workspace | Ledger | `PageHero` + `DataTable` / `EntityList` of approval rules with risk & amount threshold pills + `+ New rule` `ActionDrawer`. | Cut `"Decide who must approve what..."` → `"Risk & amount approval routing"`. | None (`LIVE`) | `settings` (Workspace settings) |
| 45 | `settings` | Access & Workspace | Ledger | **De-stack 3 modules:** `PageHero` + `SubTabPills` (**Company / Brand / Personal** · **Business Calendar** · **Subscription & Seats**); replace button row with Sanctuary pill switcher; keep sticky Save bar & `ConfirmBar` for risky security changes. | Cut 18-word lead → `"Defaults, calendar & seats"`. | None (`LIVE`) | `integrations` (Integrations) |
| 46 | `integrations` | Access & Workspace | Ledger | **Legacy overhaul + de-stack:** Strip inline styles from `IntegrationGovernanceStudio`; unify `IntegrationsOverview` + `ConnectionsCenter` + `IntegrationGovernanceStudio` under `SubTabPills` (**Live Connectors** · **Destinations & Governance** · **Capability Catalog**); use `.sanc-connector-grid` cards from `DashboardsHome`. | Cut `"Simulated capability catalog only. No credentials..."` → `"Connectors, destinations & status"`. | `EXTERNAL_OFF` (`External effects off`) | `tab-management` (Configure navigation) |
| 47 | `tab-management` | Access & Workspace | Ledger | `PageHero` + Role pin selector in `FilterBar` + Sanctuary `DataTable` grouped by the **6 Sanctuary Journeys** (colored dots & pills!) + sticky unsaved-changes Save/Discard bar. | Cut 44-word lead paragraph → `"Workspace visibility, order & pins"`. | None (`LIVE`) | `configuration` (Configuration & kits) |
| 48 | `configuration` | Access & Workspace | Ledger | **Major de-stack (5 modules!):** `PageHero` + `SubTabPills` (**Starter Kits** · **Custom Fields** · **Releases & Canary** · **Import Wizard** · **Field Values**) unifying `ConfigurationCenter` + `KitLifecycle` + `ImportWizard` + `ConfigReleaseControls` + `CustomFieldValues`. | Cut `"Review proposals without changing policy..."` → `"Kits, custom fields & releases"`. | `DRY_RUN` (`Dry-run & governed releases`) | `audit` (Inspect audit trail) |
| 49 | `audit` | Access & Workspace | Ledger | `PageHero` + `.sanc-filter-bar` (actor, action, date range) + clean Sanctuary `DataTable` with actor/action/timestamp pills & expandable JSON diff `<details>`. | Keep minimal (`"Immutable activity log"`). | None (`LIVE`) | `quality` (Quality & safety) |
| 50 | `quality` | Safety & Ops | Queue | `PageHero` + KPI strip (Overdue acks, Open signals, Active CAPAs) + `SubTabPills` (**Safety Signals & Cases** · **CAPA & Depth** · **Reconciliation**) + `+ Report signal` `ActionDrawer`. | Cut 30-word keyword screening paragraph → `"Safety signals & CAPA cases"`. | `ADVISORY` (`Keyword triage · Owner review`) | `operations` (Operations console) |
| 51 | `operations` | Safety & Ops | Command | **Legacy overhaul:** Strip ALL inline `#124d83` / `#f8fafc` styles from `OperationsConsole`; use `PageHero` + Health status banner + 6-card `MetricStrip` + `SubTabPills` (**Fleet & Incidents** · **Brand & Skills** · **Performance**) + clean incident triage table. | Trim verbose `"Live tenant-scoped controls · approval and publishing..."` → `"System health, workers & incidents"`. | None (`LIVE`) | `acceptance` (Release acceptance) |
| 52 | `acceptance` | Safety & Ops | Command | Polish `ReleaseAcceptanceView` in `tab-content.tsx` to use `PageHero` + `MetricStrip` + Sanctuary `SectionGrid` cards with emerald/ochre/coral status pills. | Trim `"Independent pilot verification & owner decision ledger."` → `"Pilot go/no-go checklist"`. | None (`LIVE`) | `home` (Return to Home) |

---

## Section 6: Implementation Guardrails & Sequencing for Engineering Team

### 6.1 Non-Negotiable Technical Constraints
1. **No new npm packages.** All icons remain crisp inline thin-stroke SVGs (`strokeWidth={1.8}`); all charts use `apps/web/src/features/dashboards/charts.tsx`.
2. **Preserve all 52 canonical tab IDs** in `packages/contracts/src/workspace-tabs.ts` and never weaken RBAC, route allowlists, or `validateTabLayout`.
3. **`exactOptionalPropertyTypes` compliance:** Every optional prop in `apps/web/src/components/sanctuary/*.tsx` must include `| undefined` when forwarded conditionally, or omit undefined keys.
4. **Pure logic tests:** Keep all new journey helpers (`subGroupsForJourney`, `nextContextualStep`, `TAB_HANDOFFS`) in `apps/web/src/lib/workspace-journey.ts` and expand `apps/web/src/lib/workspace-journey.test.ts` to assert:
   - All 52 tabs map to exactly one of the 6 journeys and (where defined) one sub-group.
   - Every `TAB_HANDOFFS[id].nextTabId` exists in `WORKSPACE_TABS` and never loops to itself.
   - `nextContextualStep` never leaks a forbidden/disabled tab.
5. **Preserve existing DOM accessibility & test hooks:** Keep `role="alert"`, `role="status"`, `aria-label`, `aria-current="page"`, `aria-pressed`, `aria-expanded`, and existing form field `name` attributes intact so all 247+ web tests and K5 Playwright E2E flows pass cleanly.

### 6.2 Recommended Parallel Execution Batches
- **Wave 1 (Foundation — Must Land First):**
  1. `apps/web/src/app/design-system.css` (Section 3.3 Dark Mode & Sanctuary primitive CSS).
  2. `apps/web/src/components/sanctuary/*` (Section 3.1–3.2 shared UI primitives).
  3. `apps/web/src/lib/workspace-journey.ts` + `workspace-journey.test.ts` (Section 1.1–1.2 refined 52-tab placement, sub-groups, contextual handoffs).
  4. `apps/web/src/app/app/workspace-shell.tsx` + `home-tab.tsx` + `tab-content.tsx` (smart auto-collapse sidebar, tone-tinted active link, sub-group labels, RTL arrow mirroring, contextual next-step chip, dead `case "calendar"` cleanup).
- **Wave 2 (Parallel Tab Redesign — Split Cleanly by Journey):**
  - **Track A (Journeys 01 & 02 — 15 tabs):** `home`, `dashboards`, `inbox`, `tasks`, `support` + `company`, `goals`, `budget`, `campaigns`, `strategy`, `journey`, `calendar`, `events`, `field`, `engagements`.
  - **Track B (Journey 03 — 10 tabs):** `brand`, `templates`, `content`, `creative`, `collateral`, `media`, `motion`, `localization`, `ugc`, `compliance`.
  - **Track C (Journeys 04 & 05 — 13 tabs):** `approvals`, `readiness`, `social`, `community`, `email`, `ads`, `web`, `leads` + `performance`, `reports`, `trends`, `market-intelligence`, `knowledge`.
  - **Track D (Journey 06 — 14 tabs):** `agents`, `workforce`, `workflows`, `blueprints`, `users`, `rules`, `settings`, `integrations`, `tab-management`, `configuration`, `audit`, `quality`, `operations`, `acceptance`.
- **Wave 3 (Verification):**
  - `pnpm -r typecheck`, `pnpm -r test`, `pnpm --filter @medsol/web build`, and Playwright visual/functional sweep across Light, Dark, and Arabic RTL (`dir="rtl"`) across all 6 journeys.
