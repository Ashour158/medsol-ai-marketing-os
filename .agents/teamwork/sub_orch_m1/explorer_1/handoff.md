# Explorer 1 Handoff — M1 Sanctuary CSS Hardening, Primitive Kit, `lib/k6.ts`, `features/shared/*`, & `pilot-messages.ts`

> **Explorer:** `explorer_m1_css_kit` (Read-Only Analysis)
> **Scope:** `apps/web/src/app/design-system.css`, `apps/web/src/components/sanctuary/*`, `apps/web/src/lib/k6.ts` (+ `k6.test.ts`), `apps/web/src/features/shared/*`, `packages/contracts/src/pilot-messages.ts`
> **Constraints verified:** `strict`, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, zero new runtime dependencies, strict CSP (`default-src 'self'`), K5-6 `<h2>` contract, Light/Dark (`html[data-theme="dark"]` AND `@media (prefers-color-scheme:dark) { html:not([data-theme="light"]) }`), EN + Arabic RTL (`dir="rtl"`), mobile 390px overflow safety (`scrollWidth <= 392`).

---

## 1. `apps/web/src/app/design-system.css` & `globals.css` Audit + Exact Hardening Plan

*(Do NOT edit `globals.css` — `layout.tsx:3-4` loads `globals.css` then `design-system.css`, so all overrides cleanly live at the bottom of `apps/web/src/app/design-system.css` under a new `/* SANCTUARY PRIMITIVES + DARK MODE & RTL HARDENING */` section after line 720.)*

### 1.1 Exact Bugs & Specificity Traps Discovered (with Line Numbers)

| # | File & Line | Existing Rule | Defect | Exact Fix in `design-system.css` |
|---:|---|---|---|---|
| 1 | `globals.css:18` vs `design-system.css:482` | `.ws-form input:not([type=checkbox]),.ws-form select,.ws-form textarea{background:#fff}` `(0,2,1)` vs `html[data-theme="dark"] :is(button,input,select,textarea)` `(0,1,2)` | **White-on-white unreadable inputs in Dark Mode** because `:not([type=checkbox])` gives higher specificity! Also stays cool `#fff` in Sanctuary light mode. | Override unconditionally with token + higher specificity: `.ws-form input:not([type=checkbox]),.ws-form select,.ws-form textarea { background: var(--surface); color: var(--ink); border-color: var(--line-2); }` (works for light, `data-theme="dark"`, AND OS dark!). |
| 2 | `globals.css:23-24` vs `design-system.css:66,483` | `.ws-form button{background:#fff}` and `.ws-form button:first-of-type:not(td button){background:var(--brand);color:#fff}` | Non-submit first buttons inside `.ws-form` miss dark-mode text override (`line 483` only targets `button[type=submit]`), giving white text on `#5EBA9F` mint! Regular `.ws-form button` stays `#fff` in dark mode. | Set `.ws-form button { background: var(--surface); color: var(--ink); border-color: var(--line-2); }` and in BOTH `html[data-theme="dark"]` AND `@media (prefers-color-scheme:dark) { html:not([data-theme="light"]) ... }` set `.ws-form button[type=submit], .ws-form button:first-of-type:not(td button) { color: #101A17 !important; }`. |
| 3 | `design-system.css:485` & `520-526` | `html[data-theme="dark"] .alpha-sidebar a[aria-current=page]{color:#101A17!important}` `(0,3,2)` & `.alpha-sidebar a[aria-current=page] .ui-tag{background:rgba(255,255,255,.22);color:#fff}` | **CRITICAL SPECIFICITY TRAP!** When active sidebar links switch to tone-tinted soft backgrounds (`--j-soft`, e.g. `#18322A` in dark, `#E4F3EE` in light), line 485 `(0,3,2)` beats `.sanc-journey .sanc-journey-list a[aria-current="page"]` `(0,3,1)` and forces near-black `#101A17` text onto dark `#18322A`! And line 526 forces white `.ui-tag` text onto light pale mint `#E4F3EE`! | **Remove line 485** (or override with higher specificity `html[data-theme="dark"] .sanc-journey .sanc-journey-list a[aria-current="page"], html[data-theme="dark"] .sanc-journey .sanc-journey-list a[aria-current="location"] { color: var(--j-ink, var(--brand-600)) !important; }`) AND override `.sanc-journey .sanc-journey-list a[aria-current="page"] .ui-tag, .sanc-journey .sanc-journey-list a[aria-current="location"] .ui-tag { background: color-mix(in srgb, var(--j-accent, var(--brand)) 15%, transparent); color: var(--j-ink, var(--brand-600)); }`. |
| 4 | `design-system.css:34,484` | `tbody tr:hover td{background:#fafcff}` | Cool light-blue `#fafcff` remains in Light Mode (and OS dark mode without `data-theme="dark"`). | Set `tbody tr:hover td { background: var(--hover); }` unconditionally (automatically warm alabaster hover in light, forest charcoal hover in dark!). |
| 5 | `design-system.css:25,28` | `button:hover:not(:disabled){border-color:#c4cfdd}`, `input:hover,select:hover,textarea:hover{border-color:#c4cfdd}` | Hardcoded cool blue-grey `#c4cfdd` in light & dark modes. | Set `button:hover:not(:disabled), input:hover, select:hover, textarea:hover { border-color: var(--line-2); }`. |
| 6 | `design-system.css:83` | `.ui-btn-danger{color:var(--danger);border-color:#f3c7c9}` | Hardcoded light-pink border `#f3c7c9` looks glaring in Dark Mode. | Set `.ui-btn-danger { border-color: color-mix(in srgb, var(--danger) 38%, transparent); }`. |
| 7 | `design-system.css:89,94,116,150` | `.ui-badge{background:#eef2f7}`, `.ui-count{background:#eef2f7}`, `.ui-column{background:#eef2f8}`, `.ui-tag{background:#eef2f7}` | Hardcoded cool light-only hexes! Overridden ONLY in `@media (prefers-color-scheme:dark)` (line 237), NOT under `html[data-theme="dark"]`, and clashes with Sanctuary warm alabaster in light mode. | Set `.ui-column { background: var(--surface-2); border: 1px solid var(--line); }` and `.ui-badge, .ui-count, .ui-tag { background: var(--surface-2); color: var(--ink-2); }` unconditionally, then preserve semantic tag overrides `.ui-badge-sim, .ui-tag-simulation`, `.ui-tag-internal`, `.ui-tag-beta`, `.ui-badge-live`, `.ui-badge-review`, `.ui-badge-risk-r3/r4` right below! |
| 8 | `design-system.css:97-98,238` | `.ui-chip-on{background:var(--ink)!important;color:#fff!important;border-color:var(--ink)!important}` | In `html[data-theme="dark"]`, `--ink` is `#EFECE5` + `color:#fff` = **unreadable white-on-alabaster**! Line 238 only covered `@media (prefers-color-scheme:dark)`. | Under BOTH `html[data-theme="dark"]` AND `@media (prefers-color-scheme:dark) { html:not([data-theme="light"]) ... }`: `.ui-chip-on { background: var(--brand) !important; color: #101A17 !important; border-color: var(--brand) !important; }` and `.ui-chip-on .ui-count { background: rgba(16, 26, 23, .18); color: #101A17; }`. |
| 9 | `design-system.css:104-105,324` | `.ui-toast-ok{border-color:#bfe8cf;color:#14532d}`, `.ui-toast-error{border-color:#f6c8ca;color:#7f1d1d}` | Line 324 fixes `color`, NOT `border-color`, leaving glaring light borders in Dark Mode. | `.ui-toast-ok { background: var(--ok-50); border-color: color-mix(in srgb, var(--ok) 35%, transparent); color: var(--ok-ink); }` and `.ui-toast-error { background: var(--danger-50); border-color: color-mix(in srgb, var(--danger) 35%, transparent); color: var(--danger-ink); }`. |
| 10 | `design-system.css:111,173` | `.ui-skeleton-grid>div,.ui-skeleton-list>div` (`#eef2f7`/`#f7f9fc`) and `.ui-skeleton-line` (`#eef2f7`/`#f8fafc`) | Blinding white shimmer bars in Dark Mode! | Replace gradient unconditionally with `background: linear-gradient(90deg, var(--surface-2) 0, var(--hover) 40%, var(--surface-2) 80%); background-size: 800px 100%;` (token-driven = both Light & Dark!). |
| 11 | `design-system.css:182` | `.ui-budget-committed{background:#c7d2fe}` | Cool indigo light hex clashes with Sanctuary ochre/emerald palette. | `.ui-budget-committed { background: color-mix(in srgb, var(--tone-ochre) 55%, transparent); }`. |
| 12 | `globals.css:2` (`pre`) & `design-system.css:137` (`.ui-fieldset`) | `pre{background:#f6f8fb}` (only fixed in `@media (prefers-color-scheme:dark)` line 236) | `pre` stays bright `#f6f8fb` in `html[data-theme="dark"]`! | Unconditionally set `pre { background: var(--surface-2); color: var(--ink); border-color: var(--line); }` and `.ui-fieldset { background: var(--surface-2); color: var(--ink); border-color: var(--line); }`. |
| 13 | `design-system.css:349,352` & `594` | `.ui-steps li::before{color:#fff}` (line 352 only covers OS dark), `.sanc-next-link:hover{background:var(--brand);color:#fff}` | Poor contrast white-on-mint (`2.4:1`) in `html[data-theme="dark"]`! | Apply `color: #101A17` in BOTH `html[data-theme="dark"]` AND `@media (prefers-color-scheme:dark) { html:not([data-theme="light"]) ... }` for `.ui-steps li::before`, `.sanc-next-link:hover`, `.sanc-dash-tab[aria-pressed=true]`, `.sanc-subtab[aria-selected="true"]`, `.ui-btn-primary`, `.ui-btn-primary:hover:not(:disabled)`. |
| 14 | `design-system.css:569` | `.sanc-pill-emerald{background:var(--tone-emerald-soft);color:var(--tone-emerald)}` | Works (5.6:1), but switching `color` to `var(--ok-ink)` (`#124A35` / `#A5E8C4`, 8.6:1 / 10.6:1) aligns with UX Blueprint §2.1 and all other `.sanc-pill-*` classes. | `.sanc-pill-emerald { background: var(--tone-emerald-soft); color: var(--ok-ink); }`. |
| 15 | **Missing class:** `.sr-only` | Used in `RegulatedReview.tsx:97` (`<span className="sr-only">Actions</span>`); needed in `charts.tsx` & `DataTable.tsx` | **Completely undefined!** Screen-reader text renders visibly in the table header! | Add standard `.sr-only` rule (`position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0`). |
| 16 | **Missing desktop rule:** `.ws-content-grid` | `globals.css:14` has `@media(max-width:720px){.ws-content-grid{grid-template-columns:minmax(0,1fr)!important}}`, used in `ContentStudio.tsx:113` | No desktop `display: grid` rule — stacks vertically on desktop! | Add `.ws-content-grid { display: grid; grid-template-columns: minmax(250px, 320px) minmax(0, 1fr); gap: 16px; align-items: start; }` + `@media (max-width: 900px) { .ws-content-grid { grid-template-columns: minmax(0, 1fr); } }`. |
| 17 | **Missing class:** `.ws-panel` | Used in 6 feature screens (`AiWorkforce`, `AdvertisingMonitor`, `WebsiteMaintenance`, `KnowledgeDocuments`, `LeadsPipeline`, `EducationJourneys`) | Completely undefined in CSS. | Add `.ws-panel { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); box-shadow: var(--shadow); padding: 18px 20px; display: flex; flex-direction: column; gap: 12px; min-inline-size: 0; }`. |
| 18 | `design-system.css:192-194` (`.ui-confirm-dialog`) & `106` (`.ui-empty` inside `.ui-fieldset`) | `.ui-confirm-dialog` lacks `box-shadow: var(--shadow-lg)`; `.ui-fieldset .ui-empty` has 48px vertical padding | Dialog feels flat; nested JSON fieldsets waste vertical space. | Add `.ui-confirm-dialog { box-shadow: var(--shadow-lg); }` and `.ui-fieldset .ui-empty { padding: 14px 12px; }`. |

### 1.2 Exact New CSS Rules to Append to `apps/web/src/app/design-system.css`

Organize cleanly at the end of `apps/web/src/app/design-system.css` into 10 compact blocks:
1. **Token-driven dark/light parity overrides** (fixing items #1–#18 above, plus `@media (prefers-color-scheme:dark) { html:not([data-theme="light"]) ... }` parity for `#101A17` ink-on-mint rules and dark backdrop radial gradient).
2. **DRY Botanical Tone Scope (`[data-tone]`)**:
   ```css
   [data-tone="emerald"] { --t-accent: var(--tone-emerald); --t-soft: var(--tone-emerald-soft); --t-ink: var(--ok-ink); }
   [data-tone="ochre"]   { --t-accent: var(--tone-ochre);   --t-soft: var(--tone-ochre-soft);   --t-ink: var(--ochre-ink); }
   [data-tone="teal"]    { --t-accent: var(--tone-teal);    --t-soft: var(--tone-teal-soft);    --t-ink: var(--accent-ink); }
   [data-tone="coral"]   { --t-accent: var(--tone-coral);   --t-soft: var(--tone-coral-soft);   --t-ink: var(--coral-ink); }
   [data-tone="slate"]   { --t-accent: var(--tone-slate);   --t-soft: var(--tone-slate-soft);   --t-ink: var(--slate-ink); }
   [data-tone="plum"]    { --t-accent: var(--tone-plum);    --t-soft: var(--tone-plum-soft);    --t-ink: var(--plum-ink); }
   [data-tone="danger"]  { --t-accent: var(--danger);       --t-soft: var(--danger-50);         --t-ink: var(--danger-ink); }
   ```
3. **Sidebar Enhancements (Tone-scoped active pills, Sub-groups, Collapse/Expand All, `⌘K` chips & active keyboard item)**:
   - `.sanc-nav-bar { display: flex; align-items: center; gap: 6px; margin-block-end: 6px; }`
   - `.sanc-nav-toggle { flex: none; min-block-size: 32px; padding: 4px 9px; border-radius: 999px; font-size: .72rem; font-weight: 650; color: var(--muted); background: var(--surface-2); border: 1px solid var(--line); cursor: pointer; }`
   - `.sanc-nav-toggle:hover { color: var(--ink); background: var(--hover); }`
   - `.sanc-subgroup-label { font-size: .64rem; font-weight: 700; text-transform: uppercase; letter-spacing: .09em; color: var(--faint); padding-inline: 10px; margin-block: 8px 2px; }`
   - `.sanc-journey .sanc-journey-list a[aria-current="page"], .sanc-journey .sanc-journey-list a[aria-current="location"]` using `background: var(--t-soft, var(--brand-50)) !important; color: var(--t-ink, var(--brand-600)) !important; font-weight: 650 !important; box-shadow: inset 3px 0 0 var(--t-accent, var(--brand)) !important;` + dark-mode explicit specificity rule + RTL `inset -3px 0 0` + `.ui-tag` contrast fix inside active link.
   - `.sanc-next-link[data-tone] { background: var(--t-soft, var(--brand-50)); color: var(--t-ink, var(--brand-600)); }` and `.sanc-next-link[data-tone]:hover { background: var(--t-accent, var(--brand)); color: #fff; }` (+ dark `#101A17`).
   - `.sanc-cmd-chips { display: flex; gap: 6px; flex-wrap: wrap; padding: 8px 12px; border-block-end: 1px solid var(--line); }`
   - `.sanc-cmd-item[aria-selected="true"] { background: var(--brand-50); color: var(--brand-600); }`
4. **`PageHero` (`.sanc-page-hero*`)**:
   - `border-inline-start: 4px solid var(--t-accent, var(--brand)); min-inline-size: 0; max-inline-size: 100%;`
   - `.sanc-page-hero-kicker` (flex inline-flex with 7px dot in `var(--t-accent)`, `font-size: .72rem`, uppercase, `letter-spacing: .08em`, `color: var(--t-ink, var(--muted))`)
   - `.sanc-page-hero h2` (`margin: 0; font-size: 1.32rem; font-weight: 700; letter-spacing: -.02em; color: var(--ink);`)
   - `.sanc-page-hero-sub` (`margin: 4px 0 0; font-size: .86rem; color: var(--muted); max-inline-size: 58ch;`)
   - `.sanc-page-hero-actions` (`display: flex; align-items: center; gap: 8px; flex-wrap: wrap;`)
5. **`MetricStrip` extensions**:
   - `a.sanc-kpi { text-decoration: none; color: inherit; }`
   - `.sanc-kpi[data-tone] { --kpi-accent: var(--t-accent); }`
   - `.sanc-kpi-badge { font-size: .68rem; font-weight: 700; padding: 2px 7px; border-radius: 999px; background: var(--t-soft, var(--surface-2)); color: var(--t-ink, var(--ink-2)); }`
6. **`SanctuaryCard`, `SectionGrid`, `SplitPane`**:
   - `.sanc-card`, `.sanc-card-head`, `.sanc-card-head-main`, `.sanc-card-title`, `.sanc-card-dot`, `.sanc-card-sub`, `.sanc-card-actions`, `.sanc-card-body`
   - Collapsible `<details className="sanc-card sanc-card-collapsible">`: hide legacy `::before` triangle or style a clean inline-end chevron, zero layout jump.
   - `.sanc-grid-auto { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr)); gap: 16px; }`
   - `.sanc-grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); gap: 16px; }`
   - `.sanc-grid-3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); gap: 14px; }`
   - `.sanc-split-studio { display: grid; grid-template-columns: minmax(250px, 320px) minmax(0, 1fr); gap: 16px; align-items: start; }`
7. **`SubTabPills` (`.sanc-subtabs`, `.sanc-subtab`, `.sanc-subtab-count`)**:
   - Rounded frosted pill bar matching `.sanc-dash-nav`, tone-aware `[aria-selected="true"]`, dark-mode `#101A17` ink on active pill, mobile-safe `flex-wrap: wrap; max-inline-size: 100%;`.
8. **`DataTable`, `EntityList`, `StatusPill`, `HonestStatusBadge`, `RecordSummary`**:
   - `.sanc-table-wrap` (`overflow-x: auto; max-inline-size: 100%; border: 1px solid var(--line); border-radius: var(--radius-sm); background: var(--surface);`)
   - `.sanc-table` (`width: 100%; border-collapse: separate; border-spacing: 0; font-size: .85rem;`) + `th.sanc-col-end, td.sanc-col-end { text-align: end; }` + `tbody tr:last-child td { border-block-end: 0; }`
   - `.sanc-entity-list`, `.sanc-entity-row`
   - `.sanc-pill`, `.sanc-pill-dot`, `.sanc-pill-ok`, `.sanc-pill-warn`, `.sanc-pill-danger`, `.sanc-pill-sim`, `.sanc-pill-neutral`
   - `.sanc-honest-badge` (compact pill + `cursor: help` + subtle 1px `color-mix` border)
   - `.sanc-kv-list` (`display: grid; gap: 6px; margin: 0;`) with `.sanc-kv-list > div { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; padding-block: 4px; border-block-end: 1px solid var(--line); }`, `.sanc-kv-list dt { font-size: .76rem; font-weight: 650; color: var(--muted); }`, `.sanc-kv-list dd { margin: 0; font-size: .84rem; color: var(--ink); }` and `.sanc-kv-ul { margin: 0; padding-inline-start: 18px; display: grid; gap: 2px; }`.
9. **`FeedbackStates` (`EmptyState`, `LoadingState`, `ErrorBanner`, `InlineNotice`)**:
   - `.sanc-empty`, `.sanc-empty-icon`, `.sanc-empty h3`, `.sanc-empty p`, `.sanc-empty-actions`
   - `.sanc-skeleton-table` (stacked skeleton rows)
   - `.sanc-error-banner` (flex space-between, `--danger-50`, `--danger-ink`, `border-inline-start: 4px solid var(--danger)`, `border-radius: var(--radius-sm)`, `padding: 10px 14px`)
   - `.sanc-notice` + `.sanc-notice-ok`, `.sanc-notice-warn`, `.sanc-notice-info`, `.sanc-notice-danger`
10. **`ActionDrawer`, `CompactForm`, `ConfirmBar` + RTL & 390px Responsive Rules**:
   - `.sanc-drawer`, `.sanc-drawer-head`, `.sanc-drawer-title`, `.sanc-confirm-bar`, `.sanc-confirm-bar-danger`, `.sanc-confirm-actions`
   - `html[dir="rtl"] .sanc-dir-icon { display: inline-block; transform: scaleX(-1); }`
   - `html[dir="rtl"] :is(.sanc-page-hero, .sanc-card, .sanc-entity-row, .sanc-drawer, .sanc-filter-bar) { text-align: start; }`
   - `@media (max-width: 960px) { .sanc-split-studio { grid-template-columns: minmax(0, 1fr); } }`
   - `@media (max-width: 600px) { .sanc-page-hero, .sanc-card, .sanc-drawer { padding: 14px; } .sanc-filter-bar { padding: 10px 12px; } }`

---

## 2. File-by-File Blueprint for `apps/web/src/components/sanctuary/`

All files use `"use client";`, zero external packages, zero circular imports (`MetricStrip` imports ONLY pure `smoothLinePath` from `../../lib/dashboards`, NEVER `features/dashboards/charts.tsx`), and strict `exactOptionalPropertyTypes` (`prop?: T | undefined`) + `noUncheckedIndexedAccess` safety.

### 2.1 `apps/web/src/components/sanctuary/PageHero.tsx`
- **Exports:** `PageHero`, `type PageHeroProps`
- **Imports:** `type { ReactNode } from "react"`, `type { JourneyTone } from "../../lib/workspace-journey"`, `{ HonestStatusBadge, type HonestStatusKind } from "./DataTable"`
- **Props (`PageHeroProps`):**
  ```ts
  export interface PageHeroProps {
    title: string;
    subtitle?: string | undefined;
    tone?: JourneyTone | undefined;
    kicker?: string | undefined;
    honestStatus?: HonestStatusKind | undefined;
    badge?: ReactNode | undefined;
    actions?: ReactNode | undefined;
  }
  ```
- **DOM & Contracts:**
  - Renders `<header className="sanc-page-hero" data-tone={tone}>`.
  - **K5-6 MANDATORY:** Renders `<h2>{title}</h2>` directly inside `.sanc-page-hero-top` (never `<h1>` or `<h4>`!).
  - Optional `kicker`: `<div className="sanc-page-hero-kicker"><span className={"sanc-journey-dot sanc-tone-" + (tone ?? "emerald")} aria-hidden="true" />{kicker}</div>`.
  - Optional `honestStatus`: renders `<HonestStatusBadge kind={honestStatus} />` right beside `<h2>` inside `.sanc-page-hero-top`.
  - Optional `badge`: renders `{badge}` inside `.sanc-page-hero-top`.
  - Optional `subtitle`: `<p className="sanc-page-hero-sub">{subtitle}</p>`.
  - Optional `actions`: `<div className="sanc-page-hero-actions">{actions}</div>`.

### 2.2 `apps/web/src/components/sanctuary/MetricStrip.tsx`
- **Exports:** `MetricStrip`, `type StatItem`, `type MetricStripProps`
- **Imports:** `{ useId } from "react"`, `{ smoothLinePath } from "../../lib/dashboards"`, `type { JourneyTone } from "../../lib/workspace-journey"`
- **Props:**
  ```ts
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
  ```
- **Inline `MiniSparkline` (zero circular deps, CSP-safe):**
  - Renders only when `values.length >= 2`.
  - Uses `useId().replace(/:/g, "")` for unique `<linearGradient id>`.
  - Guards `first = pts[0]`, `last = pts[pts.length - 1]` with `if (!first || !last) return null;` (`noUncheckedIndexedAccess`-safe!).
  - Color uses `var(--t-accent, var(--tone-emerald))` so it automatically picks up the card's `data-tone`!
- **DOM:**
  - Returns `null` if `items.length === 0`.
  - Renders `<div className="sanc-kpi-grid" role="list" aria-label={ariaLabel}>` (or `<section>` when `ariaLabel` is present).
  - Each item renders as `<a href={item.href} className="sanc-kpi" data-tone={item.tone ?? "emerald"} role="listitem">` when `item.href` is set, else `<div className="sanc-kpi" data-tone={item.tone ?? "emerald"} role="listitem">`.
  - Inside card: `.sanc-kpi-top` (`label` + optional `.sanc-kpi-badge`), `.sanc-kpi-value` (`typeof item.value === "number" ? item.value.toLocaleString() : item.value`), and `.sanc-kpi-foot` (`item.sub` + optional `<MiniSparkline>`).

### 2.3 `apps/web/src/components/sanctuary/SanctuaryCard.tsx`
- **Exports:** `SanctuaryCard`, `SectionGrid`, `SplitPane`, `type SanctuaryCardProps`, `type SectionGridProps`, `type SplitPaneProps`
- **Props:**
  ```ts
  export interface SanctuaryCardProps {
    title?: string | undefined;
    subtitle?: string | undefined;
    tone?: JourneyTone | undefined;
    badge?: ReactNode | undefined;
    actions?: ReactNode | undefined;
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
    ratio?: "wide-start" | "wide-end" | "equal" | undefined;
    start: ReactNode;
    end: ReactNode;
  }
  ```
- **DOM Details:**
  - When `collapsible === true`: renders `<details className={"sanc-card sanc-card-collapsible" + (className ? " " + className : "")} data-tone={tone} open={defaultOpen ?? false}>` with `<summary className="sanc-card-summary">`, title `<h3>` (or `<span>` inside `<summary>` — note: `<span className="sanc-card-title">` inside `<summary>` is valid HTML5 whereas `<h3>` inside `<summary>` is allowed in HTML5.2+ and satisfies heading structure; using `<h3 className="sanc-card-title" style={{ display: "inline-flex" }}>` keeps screen-reader hierarchy clean!), optional `badge`, optional `actions`, then `<div className="sanc-card-body">{children}</div>`.
  - When `collapsible` is false/undefined: renders `<section className={"sanc-card" + (className ? " " + className : "")} data-tone={tone}>` with optional `.sanc-card-head` (only when `title || subtitle || badge || actions`) and `{children}`.
  - `SectionGrid`: maps `columns`: `"2" → "sanc-grid-2"`, `"3" → "sanc-grid-3"`, default `"auto" → "sanc-grid-auto"`.
  - `SplitPane`: maps `ratio`: `"wide-end" → "sanc-split-studio"` (`320px / 1fr`), `"equal" → "sanc-split-equal"`, default `"wide-start" → "sanc-split"` (`1.45fr / 1fr`). Wraps `start` and `end` in `<div style={{ minInlineSize: 0 }}>` to prevent grid blowout on 390px mobile!

### 2.4 `apps/web/src/components/sanctuary/SubTabPills.tsx`
- **Exports:** `SubTabPills`, `type SubTabOption`, `type SubTabPillsProps`
- **Props:**
  ```ts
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
    /** When defined (e.g. "" for exact `#quarterly-objectives`, or "tab-" for `#tab-foo`), syncs with window.location.hash on mount, hashchange, and click. */
    hashPrefix?: string | undefined;
  }
  ```
- **URL Hash Sync Behavior (crucial for `/app/goals#quarterly-objectives` from `CampaignsBoard.tsx:90` & `GoalsAndKpis.tsx:14`!):**
  - Inside `useEffect` (guarded by `if (hashPrefix === undefined || typeof window === "undefined") return;`):
    - Helper `applyHash()`: reads `window.location.hash.slice(1)`. If `raw.startsWith(hashPrefix)`, computes `candidate = raw.slice(hashPrefix.length)`. If `items.some(i => i.id === candidate)` and `candidate !== activeId`, calls `onChange(candidate)`.
    - Calls `applyHash()` once on mount and registers `window.addEventListener("hashchange", applyHash)` with cleanup.
  - On pill click / keyboard activation: calls `onChange(item.id)` and, if `hashPrefix !== undefined && typeof window !== "undefined"`, calls `window.history.replaceState(null, "", "#" + hashPrefix + item.id)` (non-destructive, doesn't pollute history stack).
- **Accessibility & RTL Keyboard Navigation:**
  - Container: `<div className="sanc-subtabs" role="tablist" aria-label={ariaLabel}>`.
  - Buttons: `type="button"`, `role="tab"`, `aria-selected={isActive}`, `tabIndex={isActive ? 0 : -1}`, `data-tone={item.tone}`.
  - `onKeyDown`: supports `ArrowRight` / `ArrowLeft` (respecting `document.documentElement.dir === "rtl"`!), `Home`, `End` to cycle focus and activate tabs cleanly!

### 2.5 `apps/web/src/components/sanctuary/FilterBar.tsx`
- **Exports:** `FilterBar`, `type FilterBarProps`
- **Props:**
  ```ts
  export interface FilterBarProps {
    search?: {
      value: string;
      onChange: (value: string) => void;
      placeholder: string;
      ariaLabel?: string | undefined;
    } | undefined;
    children?: ReactNode | undefined;
    end?: ReactNode | undefined;
  }
  ```
- **DOM:**
  - Renders `<div className="sanc-filter-bar">` containing:
    - `<div className="sanc-filter-fields">`:
      - When `search` is provided: `<input type="search" className="ui-search" value={search.value} onChange={e => search.onChange(e.target.value)} placeholder={search.placeholder} aria-label={search.ariaLabel ?? search.placeholder} />`
      - `{children}`
    - When `end` is provided: `<div className="sanc-filter-end">{end}</div>`.

### 2.6 `apps/web/src/components/sanctuary/DataTable.tsx`
- **Exports:** `StatusPill`, `HonestStatusBadge`, `DataTable`, `EntityList`, `type StatusTone`, `type StatusPillProps`, `type HonestStatusKind`, `type HonestStatusBadgeProps`, `type DataTableColumn`, `type DataTableProps`, `type EntityListProps`
- **Imports:** `type { ReactNode } from "react"`, `{ usePilotMessages } from "../../lib/pilot-messages"`, `{ EmptyState } from "./FeedbackStates"`
- **`StatusPill`:**
  - Maps `tone ?? "neutral"` directly to `sanc-pill sanc-pill-${tone}` (`emerald`, `ochre`, `teal`, `coral`, `slate`, `plum`, `ok`, `warn`, `danger`, `sim`, `neutral`).
  - Optional `dot` renders `<span className="sanc-pill-dot" aria-hidden="true" />`.
  - Renders `<span className={"sanc-pill sanc-pill-" + (tone ?? "neutral")} title={title}>`.
- **`HonestStatusBadge`:**
  - Uses `const tr = usePilotMessages();` so every badge is automatically bilingual EN + Arabic!
  - Lookup table (`HONEST_META: Record<HonestStatusKind, { tone: StatusTone; label: string; detail: string }>`):
    - `SIMULATION`: `{ tone: "sim", label: "Simulation · No external send", detail: "Simulated environment only. External effects are disabled (externalEffectsAuthorized: false)." }`
    - `INTERNAL`: `{ tone: "warn", label: "Internal records only", detail: "Internal operational records only. No external transactions, posting, or delivery occur." }`
    - `REVIEW_REQUIRED`: `{ tone: "plum", label: "Human review required", detail: "Generated or proposed content requires independent human review and approval before use." }`
    - `ADVISORY`: `{ tone: "slate", label: "Advisory only", detail: "Advisory guidance only. No automatic changes are applied." }`
    - `DRY_RUN`: `{ tone: "teal", label: "Dry-run · Not applied", detail: "Preview calculation only. Nothing is persisted or executed externally." }`
    - `EXTERNAL_OFF`: `{ tone: "sim", label: "External effects off", detail: "Live external posting, sending, and ad spend remain switched off (externalEffectsAuthorized: false)." }`
  - Renders `<span className={"sanc-pill sanc-honest-badge sanc-pill-" + meta.tone} title={resolvedDetail} aria-label={resolvedLabel + " — " + resolvedDetail}><span className="sanc-pill-dot" aria-hidden="true" />{resolvedLabel}</span>` where `resolvedLabel = label ?? tr(meta.label)` and `resolvedDetail = detail ?? tr(meta.detail)`.
- **`DataTable<T>`:**
  - If `rows.length === 0`: renders `<EmptyState title={emptyTitle ?? tr("No records yet")} action={emptyAction} />`.
  - Otherwise wraps `<table className="sanc-table">` inside `<div className="sanc-table-wrap">`.
  - Optional `caption`: `<caption className="sr-only">{caption}</caption>` (accessible without visual clutter!).
  - Column alignment uses logical class `col.align === "end" ? "sanc-col-end" : undefined` (ZERO physical `align="left"` / `align="right"`!).
  - Uses `scope="col"` on every `<th>`.
- **`EntityList`:**
  - Renders `<ul className="sanc-entity-list" aria-label={ariaLabel}>{children}</ul>`.

### 2.7 `apps/web/src/components/sanctuary/FeedbackStates.tsx`
- **Exports:** `EmptyState`, `LoadingState`, `ErrorBanner`, `InlineNotice`, `type EmptyStateProps`, `type LoadingStateProps`, `type ErrorBannerProps`, `type InlineNoticeProps`
- **Imports:** `type { ReactNode } from "react"`, `{ usePilotMessages } from "../../lib/pilot-messages"`, `type { JourneyTone } from "../../lib/workspace-journey"`
- **`EmptyState`:**
  - `<div className="sanc-empty" data-tone={tone}><h3>{title}</h3>{hint && <p>{hint}</p>}{action && <div className="sanc-empty-actions">{action}</div>}</div>`
- **`LoadingState`:**
  - Uses `tr("Loading…")` default for `label`.
  - Renders `<div role="status" aria-label={label ?? tr("Loading…")} className={variant === "cards" ? "ui-skeleton-grid" : variant === "table" ? "sanc-skeleton-table" : "ui-skeleton-list"}>` with `Array.from({ length: count ?? 3 })` `<div aria-hidden="true" />` items.
- **`ErrorBanner`:**
  - Renders `<div role="alert" className="sanc-error-banner"><span>{message}</span>{onRetry && <button type="button" className="ui-btn ui-btn-ghost" onClick={onRetry}>{retryLabel ?? tr("Try again")}</button>}</div>`.
- **`InlineNotice`:**
  - Renders `<div role={tone === "danger" ? "alert" : "status"} className={"sanc-notice sanc-notice-" + (tone ?? "info")}><span>{message}</span>{action}</div>`.

### 2.8 `apps/web/src/components/sanctuary/ActionDrawer.tsx`
- **Exports:** `ActionDrawer`, `CompactForm`, `ConfirmBar`, `type ActionDrawerProps`, `type CompactFormProps`, `type ConfirmBarProps`
- **Imports:** `type { FormEvent, ReactNode } from "react"`, `{ usePilotMessages } from "../../lib/pilot-messages"`, `type { JourneyTone } from "../../lib/workspace-journey"`
- **`ActionDrawer`:**
  - Returns `null` when `!open`.
  - Renders `<section className="sanc-drawer" data-tone={tone} aria-label={title}>` with `.sanc-drawer-head` (`<h3 className="sanc-drawer-title">{title}</h3>` + `<button type="button" className="ui-btn ui-btn-ghost" onClick={onClose} aria-label={tr("Close")}>{tr("Close")}</button>`) and `{children}`.
- **`CompactForm`:**
  - Renders `<form className="ui-form-stack sanc-compact-form" onSubmit={onSubmit} aria-busy={busy}>` with `<div className="ui-form-grid">{children}</div>` and `<div className="ui-form-end">` containing optional Cancel button (`ui-btn ui-btn-ghost`) + Submit button (`ui-btn ui-btn-primary`, `disabled={busy || disabled}`).
- **`ConfirmBar`:**
  - Renders `<div role="alert" className={"sanc-confirm-bar" + (danger ? " sanc-confirm-bar-danger" : "")}><span>{summary}</span><div className="sanc-confirm-actions"><button type="button" className="ui-btn ui-btn-ghost" disabled={busy} onClick={onCancel}>{cancelLabel}</button><button type="button" className={danger ? "ui-btn ui-btn-danger" : "ui-btn ui-btn-primary"} disabled={busy} onClick={onConfirm}>{confirmLabel}</button></div></div>`.

### 2.9 `apps/web/src/components/sanctuary/index.ts`
Barrel re-export of every component and type from all 8 files above:
- `PageHero`, `type PageHeroProps`
- `MetricStrip`, `type StatItem`, `type MetricStripProps`
- `SanctuaryCard`, `SectionGrid`, `SplitPane`, `type SanctuaryCardProps`, `type SectionGridProps`, `type SplitPaneProps`
- `SubTabPills`, `type SubTabOption`, `type SubTabPillsProps`
- `FilterBar`, `type FilterBarProps`
- `StatusPill`, `HonestStatusBadge`, `DataTable`, `EntityList`, `type StatusTone`, `type StatusPillProps`, `type HonestStatusKind`, `type HonestStatusBadgeProps`, `type DataTableColumn`, `type DataTableProps`, `type EntityListProps`
- `EmptyState`, `LoadingState`, `ErrorBanner`, `InlineNotice`, `type EmptyStateProps`, `type LoadingStateProps`, `type ErrorBannerProps`, `type InlineNoticeProps`
- `ActionDrawer`, `CompactForm`, `ConfirmBar`, `type ActionDrawerProps`, `type CompactFormProps`, `type ConfirmBarProps`

---

## 3. `apps/web/src/lib/k6.ts` & `OUTCOME_STYLE` Audit + Dark-Mode Fix

### Exact Caller Inventory (verified via `rg`)
- **Only 1 caller** of `OUTCOME_STYLE` across the entire repo: `apps/web/src/features/compliance/RegulatedReview.tsx:6, 73-74`:
  ```tsx
  const s = OUTCOME_STYLE[r.outcome] ?? OUTCOME_STYLE.FAIL!;
  <span style={{ background: s.bg, color: s.fg, borderRadius: 6, padding: "1px 8px", fontSize: ".75rem", fontWeight: 700, marginRight: 8 }}>{s.text}</span>
  ```
- `apps/web/src/lib/k6.test.ts` (15 lines) tests `statusLabel`, `label`, `friendlyError`, `splitList`, `moneyLabel` — does not assert literal hex on `OUTCOME_STYLE`.

### Exact Recommended Change in `apps/web/src/lib/k6.ts:29-30`
Replace hardcoded light-only hex with Sanctuary semantic CSS variables + add a pure `outcomeTone` helper (for M3 `RegulatedReview` `<StatusPill>` migration):
```ts
export const OUTCOME_STYLE: Record<string, { bg: string; fg: string; text: string; tone: "ok" | "danger" | "warn" }> = {
  PASS: { bg: "var(--ok-50)", fg: "var(--ok-ink)", text: "Pass", tone: "ok" },
  FAIL: { bg: "var(--danger-50)", fg: "var(--danger-ink)", text: "Fail", tone: "danger" },
  NEEDS_HUMAN: { bg: "var(--warn-50)", fg: "var(--warn-ink)", text: "Reviewer must check", tone: "warn" },
};
export function outcomeTone(outcome: string): "ok" | "danger" | "warn" {
  return OUTCOME_STYLE[outcome]?.tone ?? "danger";
}
```
- **Why this is ideal:**
  1. Preserves `{ bg, fg, text }` shape 100% — `RegulatedReview.tsx:73-74` works unchanged and immediately renders with high-contrast Sanctuary Light & Dark tokens (`#E6F4EC`/`#124A35` in light, `#162F22`/`#A5E8C4` in dark, etc.)!
  2. Adds `tone` + `outcomeTone()` for clean `<StatusPill tone={outcomeTone(r.outcome)} label={...} />` usage in M3.
  3. Add 1 unit test in `apps/web/src/lib/k6.test.ts` verifying `OUTCOME_STYLE` uses CSS tokens (`/^var\(--/`) and `outcomeTone("PASS"|"FAIL"|"NEEDS_HUMAN"|"UNKNOWN")`.

---

## 4. `apps/web/src/features/shared/*` Full Audit (All 5 Files)

| File | Lines | Hardcoded Hex / RTL Bugs? | Concrete M1 Polish (100% Backward-Compatible) |
|---|---:|---|---|
| `ConfirmDialog.tsx` | 83 | None | 1) Line 7: type optional props with `| undefined` (`exactOptionalPropertyTypes`-safe). 2) Line 72: wrap `{tr(options.reason)}` so known Arabic keys translate automatically while preserving unknown text. 3) Line 75: change `className="ui-feedback-error"` → `className="ui-feedback ui-feedback-error"` so error alert gets proper padding & border-radius. |
| `MoneyInput.tsx` | 32 | None | Line 24: add `className="alpha-subtle"` to `<span>({currency || "select a currency"})</span>` so currency hint recedes cleanly in Light & Dark. Keep all props & validation identical. |
| `RecordSummary.tsx` | 15 | None (bare browser `<dl>`/`<dd>` indents 40px) | Add `"use client";`, `usePilotMessages()`, translate `"Unavailable"`, `"Yes"`, `"No"`, `"None"`, `"More details available in the exported record"`, and add `className="sanc-kv-list"` on `<dl>` and `className="sanc-kv-ul"` on `<ul>` (styled with logical RTL properties & subtle dividers in `design-system.css`). Verified all 4 callers (`DashboardsHome`, `SupportDepth`, `HandoffPanel`, `ConnectionsCenter`) are `"use client"`. |
| `StructuredJson.tsx` | 86 | None (uses oversized `.ui-empty` inside nested `<fieldset>`) | 1) Line 80: `<p role="status" className="sanc-notice sanc-notice-ok">` instead of bare `<p>`. 2) Line 82: secondary toggle uses `className="ui-btn ui-btn-ghost"`. 3) CSS rule `.ui-fieldset .ui-empty { padding: 14px 12px; }` calms empty sub-fieldsets without touching callers. |
| `WorkspaceFields.tsx` | 61 | None | Keep all exported signatures (`LoadingList`, `Feedback`, `Submit`, `Field`, `Area`, `Select`) 100% identical (heavily imported across M2–M5). Line 16: use `usePilotMessages()` for `"Reload"` and default `"Loading workspace"` + add `className="sanc-error-banner"` (or keep `ui-feedback ui-feedback-error` styled cleanly with flex space-between in `design-system.css`). |

---

## 5. `packages/contracts/src/pilot-messages.ts` — Exact Append-Only EN→AR Keys

### Critical Rules Verified
- `packages/contracts/src/pilot-messages.test.ts` asserts exact Arabic for `"Company setup"`, `"Review due"`, `"Today"`, `"Simulated publications"`, fallback for unknown keys & `"constructor"`, and all 8 `GUIDES` (`home`, `company`, `campaigns`, `strategy`, `approvals`, `calendar`, `dashboards`, `inbox`) with `steps.length === 2`. **DO NOT modify any existing key or guide!**
- Always run `pnpm --filter './packages/**' build` after editing `packages/contracts/src/pilot-messages.ts` before running `pnpm --filter @medsol/contracts test` (Vitest runs both `src/*.test.ts` and `dist/*.test.js` = 32 files, 178 tests).
- **Duplicate-Key Check Complete:** The following keys ALREADY exist in `AR` and MUST NOT be duplicated: `"None"` (L89), `"Confirm"` (L210), `"Reload"` (L342), `"Simulation"` (L433), `"Yes"` (L737), `"No"` (L738), `"Reset"` (L749), `"Remove"` (L839), `"Campaigns"` (L878), `"Close"` (L881), `"Nothing here"` (L908), `"Next"` (L909), `"Open"` (L910), `"Add"` (L947), `"Unavailable"` (L1009), `"All"` (L1028), `"Customize"` (L1057), `"Loading…"` (L1091), `"Search"` (L1142), `"Approved"` (L1177), `"Rejected"` (L1178), `"Cancel"` (L1262), `"Actions"` (L1264), `"Edit"` (L1265), `"Status"` (L1337), `"Active"` (L1343), `"Create"` (L1405), `"No data"` (L1435).

### Exact NEW Keys to Append Before Closing `};` (line 1440) of `AR` in `packages/contracts/src/pilot-messages.ts`

```ts
 // Sanctuary M1 primitives, honest-status badges, journey sub-groups & shell controls
 "Simulation · No external send":"محاكاة · دون إرسال خارجي",
 "Internal records only":"سجلات داخلية فقط",
 "Human review required":"يتطلب مراجعة بشرية",
 "Advisory only":"استشاري فقط",
 "Dry-run · Not applied":"تشغيل تجريبي · غير مطبّق",
 "External effects off":"التأثيرات الخارجية متوقفة",
 "Simulated environment only. External effects are disabled (externalEffectsAuthorized: false).":"بيئة محاكاة فقط. التأثيرات الخارجية معطّلة (externalEffectsAuthorized: false).",
 "Internal operational records only. No external transactions, posting, or delivery occur.":"سجلات تشغيلية داخلية فقط. لا معاملات خارجية ولا نشر ولا إرسال.",
 "Generated or proposed content requires independent human review and approval before use.":"يتطلب المحتوى المقترح مراجعة واعتمادًا بشريًا مستقلًا قبل الاستخدام.",
 "Advisory guidance only. No automatic changes are applied.":"إرشاد استشاري فقط. لا تُطبَّق أي تغييرات تلقائيًا.",
 "Preview calculation only. Nothing is persisted or executed externally.":"معاينة حسابية فقط. لا يُحفَظ أو يُنفَّذ شيء خارجيًا.",
 "Live external posting, sending, and ad spend remain switched off (externalEffectsAuthorized: false).":"يبقى النشر والإرسال والإنفاق الإعلاني المباشر متوقفًا (externalEffectsAuthorized: false).",
 "Collapse all":"طي الكل",
 "Expand all":"توسيع الكل",
 "Try again":"أعد المحاولة",
 "No records yet":"لا توجد سجلات بعد",
 "Loading workspace":"جارٍ تحميل مساحة العمل",
 "Label":"التسمية",
 "Value":"القيمة",
 "data":"البيانات",
 "Pass":"ناجح",
 "Fail":"فشل",
 "Reviewer must check":"يلزم فحص المراجع",
 "Release acceptance":"قبول الإصدار",
 "Readiness gates & sign-off checklist":"بوابات الجاهزية وقائمة الاعتماد",
 "More details available in the exported record":"تتوفر تفاصيل إضافية في السجل المُصدَّر",
 // Refined Journey 05 & Sub-Group Labels
 "Measure & Insights":"القياس والرؤى",
 "Foundations":"الأساسيات",
 "Live & Field":"الميدان والفعاليات",
 "Brand & Copy":"العلامة والمحتوى",
 "Visual & Motion":"الاستوديو المرئي",
 "Rights & Compliance":"الحقوق والامتثال",
 "Sign-off & Readiness":"الموافقات والجاهزية",
 "Channels & Demand":"القنوات والعملاء",
 "Performance":"الأداء",
 "Intelligence & Knowledge":"الذكاء والمعرفة",
 "AI Studio":"استوديو الذكاء",
 "Access & Workspace":"الإدارة والإعدادات",
 "Safety & Ops":"السلامة والعمليات",
 // Shell & Command Palette
 "Jump to journey":"الانتقال إلى رحلة",
 "Customize dashboard":"تخصيص لوحة المعلومات",
 "Approve":"الموافقة",
```

*(Note: Verify `apps/web/src/lib/workspace-language.ts` — keep `SHELL_MESSAGES` untouched so `workspace-language.test.ts` stays 100% green, and route all new Sanctuary strings through `pilotMessage` / `usePilotMessages()`!)*

---

## 6. Verification Checklist for M1 Worker (CSS + Sanctuary Kit + `k6` + `shared` + `pilot-messages`)

1. Run `flock /tmp/medsol-web-build.lock pnpm --filter './packages/**' build` after editing `packages/contracts/src/pilot-messages.ts`.
2. Run `pnpm --filter @medsol/contracts test` — verify all 32 suites / 178+ tests pass (zero duplicate-key or missing-translation errors).
3. Run `pnpm --filter @medsol/web typecheck` — verify zero `exactOptionalPropertyTypes` or `noUncheckedIndexedAccess` errors across all 9 new `components/sanctuary/*` files and updated `k6.ts` / `features/shared/*`.
4. Run `pnpm --filter @medsol/web test` — verify 247+ tests pass including `k6.test.ts` and `workspace-language.test.ts`.
5. Run `flock /tmp/medsol-web-build.lock pnpm --filter @medsol/web build` — verify Next.js production bundle compiles cleanly with CSS and `"use client"` boundaries intact.
6. Confirm zero hardcoded light-only hex colors in any new Sanctuary component or CSS rule, zero physical `left`/`right` properties in new Sanctuary CSS/TSX, and `PageHero` renders `<h2>` so K5-6 passes on every tab.
