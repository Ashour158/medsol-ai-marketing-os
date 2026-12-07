# Explorer 2 Handoff — M1 Journey IA, Workspace Shell, Home & Dashboards

**Explorer:** `explorer_m1_journey_shell`
**Scope (Read-Only Audit Complete):**
1. `apps/web/src/lib/workspace-journey.ts` & `apps/web/src/lib/workspace-journey.test.ts` (cross-checked against `packages/contracts/src/workspace-tabs.ts` & `apps/web/src/lib/workspace-shell.ts/.test.ts`)
2. `apps/web/src/app/app/workspace-shell.tsx`
3. `apps/web/src/app/app/home-tab.tsx`
4. `apps/web/src/features/dashboards/DashboardsHome.tsx`, `apps/web/src/features/dashboards/charts.tsx`, `apps/web/src/lib/dashboards.ts`, `apps/web/src/lib/dashboards.test.ts`
5. Append-only EN→AR keys needed in `packages/contracts/src/pilot-messages.ts` & CSS coordination notes for Explorer 1 (`apps/web/src/app/design-system.css`).

---

## 1. `apps/web/src/lib/workspace-journey.ts` & `workspace-journey.test.ts`

### 1.1 Contract Verification (`packages/contracts/src/workspace-tabs.ts` & `workspace-shell.ts`)
- Confirmed **52 canonical tab IDs** in `WORKSPACE_TABS` (lines 25–78):
  - 5 locked (`locked: true`): `home`, `inbox`, `users`, `settings`, `tab-management`
  - 1 default-disabled (`defaultEnabled: false`): `acceptance` (default admin layout renders 51 tabs; `acceptance` still mapped to `govern`)
  - 4 brand-scoped (`BRAND_SCOPED_TAB_IDS`, line 112): `campaigns`, `content`, `approvals`, `inbox`
- **DO NOT touch** `packages/contracts/src/workspace-tabs.ts` or `apps/web/src/lib/workspace-shell.ts` (`groupTabs()`, `GROUP_ORDER`, `tabAccess()`, `moveTab()` are locked by `workspace-shell.test.ts:17–46`).
- All 6 `LIFECYCLE_STEPS` (`company`, `campaigns`, `content`, `approvals`, `social`, `dashboards`) remain unchanged and in their exact same journeys after the 4 moves.

### 1.2 Exact Refined `JOURNEY_STAGES` (4 Mental-Model Moves + Sub-Groups, 52/52 Bijection)

Moves from current `workspace-journey.ts:19–44`:
1. `journey`: `create` → `plan` (sub-group `campaigns`)
2. `readiness`: `measure` → `ship` (sub-group `signoff-readiness`)
3. `trends`: `create` → `measure` (sub-group `intelligence-knowledge`)
4. `knowledge`: `govern` → `measure` (sub-group `intelligence-knowledge`)
5. Label polish on `measure`: `"Measure & Insights"` / `"القياس والرؤى"` (verified zero tests assert `"Measure & Learn"`).

Exact data definitions (exact counts: `5 + 10 + 10 + 8 + 5 + 14 = 52`):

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
  subGroups?: readonly JourneySubGroup[] | undefined;
}
```

| Journey ID | Step | Label (EN / AR) | Tone | Count | Sub-Groups (`id` / EN / AR / `tabIds`) |
|---|---|---|---|---:|---|
| `today` | `01` | Today / اليوم | `emerald` | **5** | *(none — flat)*: `["home","dashboards","inbox","tasks","support"]` |
| `plan` | `02` | Strategy & Plan / الاستراتيجية والتخطيط | `ochre` | **10** | 1. `foundations` · Foundations / الأساسيات (`["company","goals","budget"]`, 3)<br>2. `campaigns` · Campaigns / الحملات (`["campaigns","strategy","journey","calendar"]`, 4)<br>3. `live-field` · Live & Field / الميدان والفعاليات (`["events","field","engagements"]`, 3) |
| `create` | `03` | Create & Review / الإبداع والمراجعة | `teal` | **10** | 1. `brand-copy` · Brand & Copy / العلامة والمحتوى (`["brand","templates","content"]`, 3)<br>2. `visual-motion` · Visual & Motion / الاستوديو المرئي (`["creative","collateral","media","motion"]`, 4)<br>3. `rights-compliance` · Rights & Compliance / الحقوق والامتثال (`["localization","ugc","compliance"]`, 3) |
| `ship` | `04` | Approve & Publish / الموافقات والنشر | `coral` | **8** | 1. `signoff-readiness` · Sign-off & Readiness / الموافقات والجاهزية (`["approvals","readiness"]`, 2)<br>2. `channels-demand` · Channels & Demand / القنوات والعملاء (`["social","community","email","ads","web","leads"]`, 6) |
| `measure` | `05` | Measure & Insights / القياس والرؤى | `slate` | **5** | 1. `performance` · Performance / الأداء (`["performance","reports"]`, 2)<br>2. `intelligence-knowledge` · Intelligence & Knowledge / الذكاء والمعرفة (`["trends","market-intelligence","knowledge"]`, 3) |
| `govern` | `06` | AI & Governance / الذكاء والحوكمة | `plum` | **14** | 1. `ai-studio` · AI Studio / استوديو الذكاء (`["agents","workforce","workflows","blueprints"]`, 4)<br>2. `access-workspace` · Access & Workspace / الإدارة والإعدادات (`["users","rules","settings","integrations","tab-management","configuration","audit"]`, 7)<br>3. `safety-ops` · Safety & Ops / السلامة والعمليات (`["quality","operations","acceptance"]`, 3) |

For every stage with `subGroups`, `stage.tabIds` MUST equal `stage.subGroups.flatMap(sg => sg.tabIds)` in exact order.

Also build a module-level lookup map:
```ts
const TAB_TO_SUBGROUP = new Map<string, JourneySubGroup>();
for (const stage of JOURNEY_STAGES) {
  for (const sg of stage.subGroups ?? []) {
    for (const id of sg.tabIds) TAB_TO_SUBGROUP.set(id, sg);
  }
}

export function subGroupForTab(tabId: string): JourneySubGroup | null {
  return TAB_TO_SUBGROUP.get(tabId) ?? null;
}
```

### 1.3 Complete 52-Entry `TAB_HANDOFFS` Table (Verified Against UX Blueprint §5)

```ts
export interface TabHandoff {
  nextTabId: string;
  nextLabel: string;
  nextLabelAr: string;
  relatedTabIds?: readonly string[] | undefined;
}
```

All 52 entries (100% valid canonical IDs, zero self-loops, concise EN & AR labels):

```ts
export const TAB_HANDOFFS: Readonly<Record<string, TabHandoff>> = {
  // 01 Today (5)
  home: { nextTabId: "dashboards", nextLabel: "Open dashboards", nextLabelAr: "افتح لوحات المعلومات", relatedTabIds: ["approvals", "calendar"] },
  dashboards: { nextTabId: "campaigns", nextLabel: "Open campaigns", nextLabelAr: "افتح الحملات", relatedTabIds: ["reports", "budget"] },
  inbox: { nextTabId: "approvals", nextLabel: "Review approvals", nextLabelAr: "راجع الموافقات", relatedTabIds: ["tasks"] },
  tasks: { nextTabId: "campaigns", nextLabel: "View campaigns", nextLabelAr: "عرض الحملات", relatedTabIds: ["calendar"] },
  support: { nextTabId: "home", nextLabel: "Back to Home", nextLabelAr: "العودة للرئيسية" },

  // 02 Strategy & Plan (10)
  company: { nextTabId: "goals", nextLabel: "Set goals & KPIs", nextLabelAr: "حدد الأهداف والمؤشرات", relatedTabIds: ["brand"] },
  goals: { nextTabId: "budget", nextLabel: "Plan budgets", nextLabelAr: "خطط الميزانيات", relatedTabIds: ["campaigns"] },
  budget: { nextTabId: "campaigns", nextLabel: "Open campaigns", nextLabelAr: "افتح الحملات", relatedTabIds: ["strategy", "dashboards"] },
  campaigns: { nextTabId: "strategy", nextLabel: "Write strategy", nextLabelAr: "اكتب الاستراتيجية", relatedTabIds: ["journey", "readiness"] },
  strategy: { nextTabId: "journey", nextLabel: "Walk campaign journey", nextLabelAr: "تتبع رحلة الحملة", relatedTabIds: ["calendar"] },
  journey: { nextTabId: "calendar", nextLabel: "Check calendar", nextLabelAr: "راجع التقويم", relatedTabIds: ["readiness"] },
  calendar: { nextTabId: "content", nextLabel: "Draft content", nextLabelAr: "اكتب المحتوى", relatedTabIds: ["social"] },
  events: { nextTabId: "field", nextLabel: "Field marketing", nextLabelAr: "التسويق الميداني", relatedTabIds: ["calendar"] },
  field: { nextTabId: "engagements", nextLabel: "Professional engagement", nextLabelAr: "المشاركة المهنية", relatedTabIds: ["events"] },
  engagements: { nextTabId: "brand", nextLabel: "Check brand voice", nextLabelAr: "راجع نبرة العلامة", relatedTabIds: ["compliance"] },

  // 03 Create & Review (10)
  brand: { nextTabId: "templates", nextLabel: "Browse templates", nextLabelAr: "تصفح القوالب", relatedTabIds: ["content"] },
  templates: { nextTabId: "content", nextLabel: "Open Content studio", nextLabelAr: "افتح استوديو المحتوى", relatedTabIds: ["creative"] },
  content: { nextTabId: "creative", nextLabel: "Open Creative studio", nextLabelAr: "افتح الاستوديو الإبداعي", relatedTabIds: ["compliance", "approvals"] },
  creative: { nextTabId: "collateral", nextLabel: "Build collateral", nextLabelAr: "أنشئ العروض والمواد", relatedTabIds: ["media", "approvals"] },
  collateral: { nextTabId: "media", nextLabel: "Edit media", nextLabelAr: "حرر الوسائط", relatedTabIds: ["compliance"] },
  media: { nextTabId: "motion", nextLabel: "Open Motion studio", nextLabelAr: "افتح استوديو الحركة", relatedTabIds: ["creative"] },
  motion: { nextTabId: "localization", nextLabel: "Localize assets", nextLabelAr: "وطّن المحتوى", relatedTabIds: ["ugc"] },
  localization: { nextTabId: "ugc", nextLabel: "Verify UGC rights", nextLabelAr: "تحقق من حقوق المحتوى", relatedTabIds: ["compliance"] },
  ugc: { nextTabId: "compliance", nextLabel: "Regulated review", nextLabelAr: "المراجعة التنظيمية", relatedTabIds: ["approvals"] },
  compliance: { nextTabId: "approvals", nextLabel: "Go to Approvals", nextLabelAr: "انتقل للموافقات", relatedTabIds: ["readiness"] },

  // 04 Approve & Publish (8)
  approvals: { nextTabId: "readiness", nextLabel: "Check readiness", nextLabelAr: "تحقق من الجاهزية", relatedTabIds: ["social"] },
  readiness: { nextTabId: "social", nextLabel: "Open Social", nextLabelAr: "افتح النشر الاجتماعي", relatedTabIds: ["approvals"] },
  social: { nextTabId: "community", nextLabel: "Monitor community", nextLabelAr: "تابع المجتمع", relatedTabIds: ["calendar", "performance"] },
  community: { nextTabId: "email", nextLabel: "Email journeys", nextLabelAr: "رحلات البريد", relatedTabIds: ["quality"] },
  email: { nextTabId: "ads", nextLabel: "Advertising", nextLabelAr: "الإعلانات", relatedTabIds: ["leads"] },
  ads: { nextTabId: "web", nextLabel: "Website checks", nextLabelAr: "فحوصات الموقع", relatedTabIds: ["performance"] },
  web: { nextTabId: "leads", nextLabel: "Leads pipeline", nextLabelAr: "العملاء المحتملون", relatedTabIds: ["performance"] },
  leads: { nextTabId: "performance", nextLabel: "Measure results", nextLabelAr: "قياس النتائج", relatedTabIds: ["reports"] },

  // 05 Measure & Insights (5)
  performance: { nextTabId: "reports", nextLabel: "Generate reports", nextLabelAr: "أنشئ التقارير", relatedTabIds: ["dashboards"] },
  reports: { nextTabId: "dashboards", nextLabel: "Executive dashboards", nextLabelAr: "لوحات المعلومات", relatedTabIds: ["performance"] },
  trends: { nextTabId: "market-intelligence", nextLabel: "Market intelligence", nextLabelAr: "معلومات السوق", relatedTabIds: ["knowledge"] },
  "market-intelligence": { nextTabId: "knowledge", nextLabel: "Knowledge & memory", nextLabelAr: "المعرفة والذاكرة", relatedTabIds: ["trends"] },
  knowledge: { nextTabId: "agents", nextLabel: "Configure AI agents", nextLabelAr: "إعداد وكلاء الذكاء", relatedTabIds: ["market-intelligence"] },

  // 06 AI & Governance (14)
  agents: { nextTabId: "workforce", nextLabel: "AI workforce", nextLabelAr: "فريق الذكاء الاصطناعي", relatedTabIds: ["workflows"] },
  workforce: { nextTabId: "workflows", nextLabel: "Workflow studio", nextLabelAr: "استوديو سير العمل", relatedTabIds: ["agents"] },
  workflows: { nextTabId: "blueprints", nextLabel: "Blueprint studio", nextLabelAr: "استوديو المخططات", relatedTabIds: ["agents"] },
  blueprints: { nextTabId: "users", nextLabel: "Manage access", nextLabelAr: "إدارة الصلاحيات", relatedTabIds: ["workflows"] },
  users: { nextTabId: "rules", nextLabel: "Approval rules", nextLabelAr: "قواعد الموافقة", relatedTabIds: ["settings"] },
  rules: { nextTabId: "settings", nextLabel: "Workspace settings", nextLabelAr: "إعدادات مساحة العمل", relatedTabIds: ["approvals"] },
  settings: { nextTabId: "integrations", nextLabel: "Integrations", nextLabelAr: "التكاملات", relatedTabIds: ["tab-management"] },
  integrations: { nextTabId: "tab-management", nextLabel: "Configure navigation", nextLabelAr: "تخصيص التنقل", relatedTabIds: ["settings"] },
  "tab-management": { nextTabId: "configuration", nextLabel: "Configuration & kits", nextLabelAr: "الإعداد وحزم العمل", relatedTabIds: ["settings"] },
  configuration: { nextTabId: "audit", nextLabel: "Inspect audit trail", nextLabelAr: "راجع سجل التدقيق", relatedTabIds: ["settings"] },
  audit: { nextTabId: "quality", nextLabel: "Quality & safety", nextLabelAr: "الجودة والسلامة", relatedTabIds: ["operations"] },
  quality: { nextTabId: "operations", nextLabel: "Operations console", nextLabelAr: "العمليات والحوادث", relatedTabIds: ["audit"] },
  operations: { nextTabId: "acceptance", nextLabel: "Release acceptance", nextLabelAr: "قبول الإصدار", relatedTabIds: ["performance", "home"] },
  acceptance: { nextTabId: "home", nextLabel: "Return to Home", nextLabelAr: "العودة للرئيسية", relatedTabIds: ["operations"] },
};
```

### 1.4 Exact New & Updated Helper Functions in `workspace-journey.ts`

1. **`groupTabsByJourney(tabs)` — Custom Admin Ordering Support (lines 86–109):**
   - Currently hard-sorts by `TAB_ORDER`, ignoring `t.order` even when an admin explicitly reordered tabs via `TabManagement` (`moveTab`).
   - Fix: detect custom ordering per journey (`items.some(t => t.order !== t.defaultOrder)`):
     ```ts
     const hasCustomOrder = items.some(t => t.order !== t.defaultOrder);
     items.sort((a, b) =>
       hasCustomOrder
         ? (a.order - b.order) || ((TAB_ORDER.get(a.id) ?? 999) - (TAB_ORDER.get(b.id) ?? 999))
         : (TAB_ORDER.get(a.id) ?? 999) - (TAB_ORDER.get(b.id) ?? 999),
     );
     ```
   - Behavior:
     - Default layout (`defaultTabLayout()`): `t.order === t.defaultOrder` for every tab → uses curated Sanctuary IA order (`TAB_ORDER`). Zero regression to `workspace-journey.test.ts`.
     - Customized layout (e.g., `moveTab(layout, "strategy", -1)`): `hasCustomOrder === true` → honors admin's `t.order`!

2. **`subGroupsForJourney(group: JourneyGroup)`:**
   ```ts
   export interface JourneySubGroupView {
     id: string;
     label: string;
     labelAr: string;
     tabs: VisibleTab[];
   }

   export function subGroupsForJourney(group: JourneyGroup): readonly JourneySubGroupView[] {
     if (group.id === "pinned") return [];
     const stage = JOURNEY_STAGES.find(s => s.id === group.id);
     if (!stage?.subGroups?.length) return [];
     const assigned = new Set<string>();
     const out: JourneySubGroupView[] = [];
     for (const sg of stage.subGroups) {
       const ids = new Set(sg.tabIds);
       for (const id of sg.tabIds) assigned.add(id);
       const tabs = group.tabs.filter(t => ids.has(t.id));
       if (tabs.length) out.push({ id: sg.id, label: sg.label, labelAr: sg.labelAr, tabs });
     }
     const remaining = group.tabs.filter(t => !assigned.has(t.id));
     if (remaining.length) out.push({ id: "other", label: "Other", labelAr: "أخرى", tabs: remaining });
     return out;
   }
   ```
   - Because `group.tabs` is already sorted (curated default or admin custom `t.order`), `group.tabs.filter(...)` preserves both default curated order AND admin reordering within each sub-group, omits empty sub-groups (e.g., for restricted roles or active search filters), and safely catches any future unmapped tab appended to `govern`.

3. **`nextContextualStep(tabId, visible)` (strictly permission-safe + prototype-safe):**
   ```ts
   export interface ContextualNextStep {
     id: string;
     label: string;
     labelAr: string;
     tone: JourneyTone;
   }

   export function nextContextualStep(
     tabId: string,
     visible: readonly VisibleTab[],
   ): ContextualNextStep | null {
     const visibleIds = new Set(visible.map(t => t.id));
     const handoff = Object.hasOwn(TAB_HANDOFFS, tabId) ? TAB_HANDOFFS[tabId] : undefined;
     if (handoff && handoff.nextTabId !== tabId && visibleIds.has(handoff.nextTabId)) {
       return {
         id: handoff.nextTabId,
         label: handoff.nextLabel,
         labelAr: handoff.nextLabelAr,
         tone: journeyForTab(handoff.nextTabId).tone,
       };
     }
     const fallback = nextLifecycleStep(tabId, visible);
     if (!fallback || fallback.id === tabId || !visibleIds.has(fallback.id)) return null;
     return {
       id: fallback.id,
       label: fallback.label,
       labelAr: fallback.labelAr,
       tone: fallback.tone,
     };
   }
   ```
   - Prototype-safe (`Object.hasOwn(TAB_HANDOFFS, tabId)` — safe for `"constructor"`, `"toString"`).
   - Never returns a tab missing from `visible` (forbidden, disabled, or brand-scoped out).
   - Example: on `operations` under default layout (`acceptance` disabled), `"acceptance"` is not in `visible` → safely falls back to `nextLifecycleStep("operations", visible)`. When `acceptance` IS enabled in layout, returns `"acceptance"`.

4. **`searchWorkspaces(tabs, query)` (lines 124–132):**
   - Extend searchable fields to include `sg?.label` and `sg?.labelAr` (via `subGroupForTab(t.id)`) so searching `"foundations"`, `"visual"`, `"ai studio"`, `"الأساسيات"` works in `⌘K`. Keep `q.length > 80` returning `[]`.

### 1.5 Exact New Unit Tests in `apps/web/src/lib/workspace-journey.test.ts`
Keep all 4 existing tests intact and add:
1. **Rebalanced journey placement & sub-group bijection:**
   - Assert exact counts per journey: `today: 5, plan: 10, create: 10, ship: 8, measure: 5, govern: 14`.
   - Assert the 4 moves: `journeyForTab("journey").id === "plan"`, `journeyForTab("readiness").id === "ship"`, `journeyForTab("trends").id === "measure"`, `journeyForTab("knowledge").id === "measure"`.
   - Assert for every stage with `subGroups`: `stage.subGroups.flatMap(sg => sg.tabIds)` equals `stage.tabIds` (exact 100% bijection, zero duplicates, non-empty `label` and `labelAr`).
   - Assert `subGroupsForJourney(todayGroup)` returns `[]` and `subGroupsForJourney(pinnedGroup)` returns `[]`.
   - Assert `subGroupsForJourney(planGroup)` returns 3 non-empty sub-groups (`foundations`, `campaigns`, `live-field`) and omits empty sub-groups when given a filtered/viewer tab subset.
2. **52-entry `TAB_HANDOFFS` & permission-safe `nextContextualStep`:**
   - Assert `Object.keys(TAB_HANDOFFS).sort()` equals `WORKSPACE_TABS.map(t => t.id).sort()` (all 52 covered).
   - Assert every `TAB_HANDOFFS[id]` has valid `nextTabId` in `WORKSPACE_TABS`, `nextTabId !== id` (zero self-loops), non-empty `nextLabel` and `nextLabelAr`, and every `relatedTabIds` entry (if present) is valid and `!== id`.
   - Assert `nextContextualStep("approvals", all)` → `id === "readiness"`, `tone === "coral"`.
   - Assert RBAC/hidden-tab fallback:
     - When `readiness` is removed from `visible`, `nextContextualStep("approvals", withoutReadiness)` falls back to `nextLifecycleStep("approvals", withoutReadiness)` (`"social"`) and NEVER returns `"readiness"`.
     - For brand-scoped user (`["approvals","campaigns","content","inbox"]`), `nextContextualStep("approvals", scoped)` returns `null` (never leaks `"readiness"`, `"social"`, or `"dashboards"`).
     - For `operations` with default layout (`acceptance` disabled), `nextContextualStep("operations", all)` never returns `"acceptance"` (returns visible fallback `"company"`).
     - Prototype safety: `nextContextualStep("constructor", all)` does not crash and returns a visible step or `null`.
3. **Custom admin tab ordering (`moveTab`) honored by `groupTabsByJourney`:**
   - Run `const custom = moveTab(defaultTabLayout(), "strategy", -1);`
   - Group `visibleTabs(adminPerms, custom, "org-admin")` via `groupTabsByJourney`.
   - Assert inside `plan` group (and inside `campaigns` sub-group from `subGroupsForJourney`), `strategy` appears BEFORE `campaigns`!
   - Under `defaultTabLayout()`, assert `campaigns` appears BEFORE `strategy` (curated default order).
4. **Sub-group bilingual search:**
   - `searchWorkspaces(all, "Foundations").some(t => t.id === "budget") === true`
   - `searchWorkspaces(all, "الأساسيات").some(t => t.id === "company") === true`

---

## 2. `apps/web/src/app/app/workspace-shell.tsx` (Line-by-Line Plan)

### 2.1 Imports (line 7)
Update import from `../../lib/workspace-journey`:
```tsx
import {
  groupTabsByJourney,
  journeyForTab,
  nextContextualStep,
  resolveThemeMode,
  searchWorkspaces,
  subGroupForTab,
  subGroupsForJourney,
  type ThemeMode,
} from "../../lib/workspace-journey";
```
Also import `Fragment` from `"react"` (line 3) for keyed sub-group fragments.

### 2.2 `IconArrow` RTL Mirroring (line 23)
Add `className="sanc-dir-icon"` to the `<svg>`:
```tsx
function IconArrow(){return <svg className="sanc-dir-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>;}
```

### 2.3 New State for Sidebar Collapse & Command Palette Keyboard Nav (lines 32–36)
Add:
```tsx
const [cmdIndex, setCmdIndex] = useState(0);
const [collapsedIds, setCollapsedIds] = useState<ReadonlySet<string>>(() => new Set());
```
- **Default state of `collapsedIds` is EMPTY `new Set()`** → every `<details className="sanc-journey">` renders **open by default** on initial load!
- This strictly preserves **K5-1** (`k5-launch-acceptance.pw.ts:64–65`: `Dashboards`, `Settings`, `Audit trail`, `Users & roles`, `Approval rules`, `Integrations` links all immediately visible in `<nav aria-label="Workspaces">`) and **K5-6** (`nav.locator('a[href^="/app/"]')` count > 30).

### 2.4 Keyboard Shortcut & Reset Handling (lines 48–58)
- Line 52: when toggling `⌘K`/`Ctrl+K`, also call `setCmdIndex(0)`.
- Line 175: when clicking `.sanc-cmd-trigger`, also call `setCmdIndex(0)`.

### 2.5 CRITICAL K5-3 Bug Fix (lines 233–234)
- **Current (BROKEN in K5-3 `k5-launch-acceptance.pw.ts:133`):**
  ```tsx
  {access.state==="FORBIDDEN"&&<section className="alpha-card" role="alert"><h2>{access.label}</h2>
   <p className="alpha-subtle">Requires <code>{access.permission}</code>.</p></section>}
  ```
- **Required Fix (restores exact `"You don't have access"` string):**
  ```tsx
  {access.state==="FORBIDDEN"&&<section className="alpha-card" role="alert"><h2>{access.label}</h2>
   <p className="alpha-subtle">{ar?"ليست لديك صلاحية الوصول إلى مساحة العمل هذه.":"You don't have access to this workspace."} {ar?"يتطلب:":"Requires"} <code>{access.permission}</code>.</p></section>}
  ```
- Also keep `DISABLED` (line 235) and `UNKNOWN` (line 236) localized concisely (`ar?"معطّل من قِبل المسؤول.":"Disabled by administrator."`, `ar?"غير موجود":"Not found"`).

### 2.6 Sidebar Upgrade — Default-Open, Manual Collapse/Expand All, Auto-Expand on Filter, `data-tone`, `.sanc-subgroup-label` (lines 193–212)
Compute above the JSX return (after `journeyGroups`):
```tsx
const filterQuery = navFilter.trim().toLowerCase();
const filtering = filterQuery.length > 0;
const allCollapsed = journeyGroups.length > 0 && journeyGroups.every(g => collapsedIds.has(g.id));
function toggleAllJourneys() {
  setCollapsedIds(allCollapsed ? new Set() : new Set(journeyGroups.map(g => g.id)));
}
function toggleJourney(id: string) {
  if (filtering) return;
  setCollapsedIds(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
}
```
Render inside `<nav id="ws-nav" aria-label="Workspaces" ...>`:
1. Compact sidebar tools row:
   ```tsx
   <div className="sanc-nav-tools">
     <input className="ui-nav-filter ui-search" type="search" placeholder={words.find} aria-label={words.find} value={navFilter} onChange={e => setNavFilter(e.target.value)} />
     {journeyGroups.length > 1 && !filtering && (
       <button
         type="button"
         className="sanc-nav-toggle"
         aria-pressed={allCollapsed}
         onClick={toggleAllJourneys}
       >
         {allCollapsed ? (ar ? "توسيع الكل" : "Expand all") : (ar ? "طي الكل" : "Collapse all")}
       </button>
     )}
   </div>
   ```
2. For each `group` in `journeyGroups`:
   - Filter `items` matching `t.label`, `t.labelAr`, `t.id`, and sub-group label (`subGroupForTab(t.id)`).
   - If `!items.length` return `null`.
   - Compute `const isOpen = filtering || !collapsedIds.has(group.id);`
   - Compute `const subGroups = subGroupsForJourney({ ...group, tabs: items });`
   - Render controlled `<details>` with `data-tone={group.tone}` and `onClick={e => { e.preventDefault(); toggleJourney(group.id); }}` on `<summary>` (avoids React `<details onToggle>` mount race condition!):
     ```tsx
     <details
       key={group.id}
       open={isOpen}
       data-tone={group.tone}
       className="sanc-journey"
       role="group"
       aria-labelledby={"ws-nav-" + group.id}
     >
       <summary id={"ws-nav-" + group.id} onClick={e => { e.preventDefault(); toggleJourney(group.id); }}>
         <span className={"sanc-journey-dot sanc-tone-" + group.tone} aria-hidden="true" />
         <span>{ar ? group.labelAr : group.label}</span>
         <span className="sanc-journey-count">{items.length}</span>
       </summary>
       <div className="sanc-journey-list">
         {subGroups.length > 0
           ? subGroups.map(sg => (
               <Fragment key={sg.id}>
                 <div className="sanc-subgroup-label">{ar ? sg.labelAr : sg.label}</div>
                 {sg.tabs.map(t => (
                   <a key={t.id} href={t.path} aria-current={t.id === tabId ? "page" : undefined}>
                     <span>{title(t)}</span>
                     {t.maturity !== "LIVE" && <span className={"ui-tag ui-tag-" + t.maturity.toLowerCase()} title={hint[t.maturity]}>{maturity[t.maturity]}</span>}
                   </a>
                 ))}
               </Fragment>
             ))
           : items.map(t => (
               <a key={t.id} href={t.path} aria-current={t.id === tabId ? "page" : undefined}>
                 <span>{title(t)}</span>
                 {t.maturity !== "LIVE" && <span className={"ui-tag ui-tag-" + t.maturity.toLowerCase()} title={hint[t.maturity]}>{maturity[t.maturity]}</span>}
               </a>
             ))}
       </div>
     </details>
     ```

### 2.7 Streamlined `.sanc-journey-bar` (lines 153–154 & 219–230)
Compute (replacing line 154):
```tsx
const currentJourney = current ? journeyForTab(current.id) : null;
const currentSubGroup = current ? subGroupForTab(current.id) : null;
const nextStep = current ? nextContextualStep(current.id, tabs) : null;
```
Render (lines 219–230 — removes duplicate `<strong>{title(current)}</strong>` since `.alpha-header` already renders `<h1>{title(current)}</h1>` and each tab's `PageHero` renders `<h2>`):
```tsx
{current && currentJourney && current.id !== "home" && (
  <div className="sanc-journey-bar ws-no-print">
    <div className="sanc-crumb">
      <span className={"sanc-step-tag sanc-pill-" + currentJourney.tone}>
        {currentJourney.step} · {ar ? currentJourney.labelAr : currentJourney.label}
      </span>
      {currentSubGroup && (
        <span className="sanc-subcrumb">{ar ? currentSubGroup.labelAr : currentSubGroup.label}</span>
      )}
      {current.maturity !== "LIVE" && (
        <span className={"ui-tag ui-tag-" + current.maturity.toLowerCase()} style={{ margin: 0 }} title={hint[current.maturity]}>
          {maturity[current.maturity]}
        </span>
      )}
    </div>
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      {preferences.helpEnabled && session.permissions.includes("support:view") && (
        <a className="ui-btn ui-btn-ghost" style={{ minHeight: 30, padding: "3px 9px" }} href={current.helpHref}>
          {words.help}
        </a>
      )}
      {nextStep && (
        <a className={"sanc-next-link sanc-pill-" + nextStep.tone} href={"/app/" + nextStep.id}>
          <span>{ar ? "التالي:" : "Next:"} {ar ? nextStep.labelAr : nextStep.label}</span>
          <IconArrow />
        </a>
      )}
    </div>
  </div>
)}
```
- **Preserve `.alpha-header` line 169 `<h1>{current ? title(current) : words.workspace}</h1>`** untouched — required by `K5-1` (`openTab(page, 'home', /Home/)`).

### 2.8 Command Palette (`⌘K`) Upgrade (lines 239–254)
Compute active index safely:
```tsx
const activeCmdIdx = cmdMatches.length ? Math.min(cmdIndex, cmdMatches.length - 1) : -1;
const journeyChips = journeyGroups.filter(g => g.id !== "pinned");
```
Keyboard navigation on `<input ref={cmdInput} ...>`:
```tsx
onChange={e => { setCmdQuery(e.target.value); setCmdIndex(0); }}
onKeyDown={e => {
  if (e.key === "ArrowDown") {
    e.preventDefault();
    if (cmdMatches.length) setCmdIndex(i => (i + 1) % cmdMatches.length);
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    if (cmdMatches.length) setCmdIndex(i => (i - 1 + cmdMatches.length) % cmdMatches.length);
  } else if (e.key === "Enter" && activeCmdIdx >= 0) {
    const hit = cmdMatches[activeCmdIdx];
    if (hit) {
      e.preventDefault();
      setCmdOpen(false);
      window.location.assign(hit.path);
    }
  }
}}
aria-activedescendant={activeCmdIdx >= 0 && cmdMatches[activeCmdIdx] ? "sanc-cmd-opt-" + cmdMatches[activeCmdIdx]!.id : undefined}
```
Render 6 journey quick-jump chips when `!cmdQuery.trim()` (immediately below `.sanc-cmd-head`):
```tsx
{!cmdQuery.trim() && journeyChips.length > 0 && (
  <div className="sanc-cmd-chips" aria-label={ar ? "الرحلات" : "Journeys"}>
    {journeyChips.map(g => (
      <button
        key={g.id}
        type="button"
        className="sanc-cmd-chip"
        onClick={() => { setCmdQuery(ar ? g.labelAr : g.label); setCmdIndex(0); cmdInput.current?.focus(); }}
      >
        <span className={"sanc-journey-dot sanc-tone-" + g.tone} aria-hidden="true" />
        <span>{ar ? g.labelAr : g.label}</span>
      </button>
    ))}
  </div>
)}
```
Render results list with sub-group + tone dot + active highlight:
```tsx
<div className="sanc-cmd-list" role="listbox" aria-label={words.find}>
  {cmdMatches.map((t, idx) => {
    const j = journeyForTab(t.id);
    const sg = subGroupForTab(t.id);
    const active = idx === activeCmdIdx;
    return (
      <a
        key={t.id}
        id={"sanc-cmd-opt-" + t.id}
        href={t.path}
        role="option"
        aria-selected={active}
        data-active={active ? "true" : undefined}
        className={"sanc-cmd-item" + (active ? " sanc-cmd-item-active" : "")}
        onMouseEnter={() => setCmdIndex(idx)}
        onClick={() => setCmdOpen(false)}
      >
        <span>
          <strong>{title(t)}</strong>{" "}
          <span className="alpha-subtle">
            · {ar ? j.labelAr : j.label}{sg ? ` / ${ar ? sg.labelAr : sg.label}` : ""}
          </span>
        </span>
        <span className={"sanc-journey-dot sanc-tone-" + j.tone} aria-hidden="true" />
      </a>
    );
  })}
  {!cmdMatches.length && <p className="alpha-subtle" style={{ textAlign: "center", padding: 16 }}>{ar ? "لا توجد نتائج" : "No matching workspace"}</p>}
</div>
```

---

## 3. `apps/web/src/app/app/home-tab.tsx` (Line-by-Line Plan)

### 3.1 Exact Bugs & Polish Items Found
1. **Import `usePilotLanguage` (line 2):**
   - Change `import {usePilotMessages} from "../../lib/pilot-messages";` → `import {usePilotLanguage,usePilotMessages} from "../../lib/pilot-messages";`
   - Inside `HomeTab` (line 12): `const tr = usePilotMessages(), ar = usePilotLanguage() === "ar";`
2. **Lifecycle Stepper Arabic Label (line 87):**
   - Currently: `<span className="sanc-step-title">{tr(s.label)}</span>`
   - Better: `<span className="sanc-step-title">{ar ? s.labelAr : s.label}</span>` (uses authoritative `LifecycleStep.labelAr` directly).
3. **Arabic Quick-Jump & Journey Label Bug (lines 117–120):**
   - **Current (BUG — shows English in Arabic RTL):**
     ```tsx
     {quick.map(t=>{const j=journeyForTab(t.id);return <a key={t.id} href={t.path} className="alpha-stat" style={{textDecoration:"none"}}>
      <strong style={{fontSize:".95rem"}}>{t.label}</strong>
      <span style={{display:"inline-flex",alignItems:"center",gap:6}}><span className={"sanc-journey-dot sanc-tone-"+j.tone}/>{j.label}</span>
     </a>;})}
     ```
   - **Fix:**
     ```tsx
     {quick.map(t=>{const j=journeyForTab(t.id);return <a key={t.id} href={t.path} className="alpha-stat" style={{textDecoration:"none"}}>
      <strong style={{fontSize:".95rem"}}>{ar?t.labelAr:t.label}</strong>
      <span style={{display:"inline-flex",alignItems:"center",gap:6}}><span className={"sanc-journey-dot sanc-tone-"+j.tone} aria-hidden="true"/>{ar?j.labelAr:j.label}</span>
     </a>;})}
     ```
4. **Literal `→` Arrow (line 128):**
   - **Current:** `<a href="/app/calendar" style={{fontSize:".82rem",fontWeight:600}}>{tr("Calendar")} →</a>`
   - **Fix:** `<a href="/app/calendar" style={{fontSize:".82rem",fontWeight:600}}>{tr("Calendar")} <span className="sanc-dir-icon" aria-hidden="true">→</span></a>`
5. **Optional Priority Quick-Filter Pill (lines 94–112, per UX Blueprint §5 Row 1):**
   - Add `const [priorityFilter, setPriorityFilter] = useState<string>("all");`
   - When `activeSections.length > 1`, show a compact chip row (`All` + each `s.id` with `s.title`) above the priority cards so users can isolate a single queue in one click; compute `const shownSections = priorityFilter === "all" ? activeSections : activeSections.filter(s => s.id === priorityFilter);`.
6. **Logical CSS hygiene (lines 51, 59, 79, 95, 114, 126):**
   - Replace `marginTop`/`marginBottom` with `marginBlockStart`/`marginBlockEnd` (no horizontal physical properties exist).
7. **K5-1 & K5-6 Invariants Preserved:**
   - `K5-1`: `workspace-shell.tsx:169` renders `<h1>Home & daily brief</h1>` matching `/Home/`.
   - `K5-6`: `home-tab.tsx:49` renders `<h2 className="sanc-display">{tr("Welcome,")} {firstName}</h2>` inside `.alpha-content`.

---

## 4. `DashboardsHome.tsx`, `charts.tsx`, `lib/dashboards.ts` & `lib/dashboards.test.ts`

### 4.1 `apps/web/src/lib/dashboards.ts` & `dashboards.test.ts`
- **No changes required** to `lib/dashboards.ts` or `lib/dashboards.test.ts`!
- All 8 `DASHBOARD_VIEWS` (`executive`, `campaigns`, `approvals`, `budget`, `workload`, `ai-usage`, `channels`, `custom-kpis`) already carry both `label` and `labelAr`, and all pure helpers (`phaseFunnel`, `approvalHealthPercent`, `utilizationBands`, `smoothLinePath`, `executiveSnapshot`, `validLayout`, `reorder`, `scale`, `chartRows`, `sortRows`) pass `dashboards.test.ts` cleanly.

### 4.2 `apps/web/src/features/dashboards/DashboardsHome.tsx` (Line-by-Line Plan)
1. **Imports (lines 2–13):**
   - Import `usePilotLanguage` alongside `usePilotMessages` from `../../lib/pilot-messages`.
   - Import `{ ActionDrawer, EmptyState, ErrorBanner, PageHero }` from `../../components/sanctuary` (created by Explorer 1 / Worker).
2. **Page Header with `PageHero` — Preserving K5-1 `/^Dashboards$/` (lines 143–152):**
   - Replace lines 143–152 `<div className="ui-page-head">...<h2>{tr("Dashboards")}</h2>...</div>` with:
     ```tsx
     <PageHero
       title={tr("Dashboards")}
       tone="emerald"
       actions={
         <>
           <button type="button" className="ui-btn" onClick={() => setRevision(r => r + 1)}>{tr("Refresh")}</button>
           <button type="button" className="ui-btn" aria-expanded={custom} onClick={() => setCustom(v => !v)}>{tr("Customize")}</button>
           <button type="button" className="ui-btn ui-btn-primary" onClick={() => { setTab('custom-' + crypto.randomUUID()); setCustom(true); }}>{tr("New dashboard")}</button>
         </>
       }
     />
     ```
   - Verified: `PageHero` renders `<h2>{title}</h2>` → exact text `"Dashboards"` matching `K5-1` (`/^Dashboards$/`) and `K5-6` (`.alpha-content :is(h2,h3)`).
3. **Bilingual Dashboard View Tabs (line 157):**
   - Change `<span>{tr(v.label)}</span>` → `<span>{ar ? v.labelAr : v.label}</span>` (uses authoritative `DashboardViewMeta.labelAr` for all 8 views).
4. **Error Banner (line 174):**
   - Replace `{error && <p role="alert">{error}</p>}` with `{error && <ErrorBanner message={error} onRetry={() => setRevision(r => r + 1)} retryLabel={tr("Refresh")} />}` (preserves `role="alert"`).
5. **Customize Layout Editor Upgraded to `ActionDrawer` (lines 177–197):**
   - Wrap lines 177–197 inside `<ActionDrawer open={custom} onClose={() => setCustom(false)} title={tr("Layout editor")} tone="emerald">...</ActionDrawer>`:
     - Keep every existing accessible label & button (`Dashboard name`, `Add widget`, `Select widget`, `Add`, `Save my layout`, `Save tenant default`, `Up`, `Down`, `Remove`).
     - Style the widget list with `className="sanc-entity-list"` and each `<li>` with `className="sanc-entity-row"` (with compact padding) so it matches Sanctuary card rhythm in Light, Dark, and RTL modes.
6. **Concise Empty State Copy (line 206, per UX Blueprint §5 Row 2):**
   - Replace `{!visibleWidgets.length && tab !== 'budget' && tab !== 'channels' && !busy && <p className="ui-empty">{tr("Add widgets to customize this dashboard.")}</p>}` with:
     ```tsx
     {!visibleWidgets.length && tab !== 'budget' && tab !== 'channels' && !busy && (
       <EmptyState title={tr("No widgets yet")} tone="emerald" />
     )}
     ```
7. **Wrap ALL 3 Literal `→` Arrows in `.sanc-dir-icon`:**
   - **Line 275** (`CampaignsFunnelPanel`): `<a href="/app/campaigns" className="sanc-next-link">{tr("Campaign board")} <span className="sanc-dir-icon" aria-hidden="true">→</span></a>`
   - **Line 299** (`BudgetFinancePanel`): `<a href="/app/budget" className="sanc-next-link">{tr("Plans & budget")} <span className="sanc-dir-icon" aria-hidden="true">→</span></a>`
   - **Line 338** (`ChannelsConnectorsPanel`): `<a href="/app/integrations" className="sanc-next-link">{tr("Integrations")} <span className="sanc-dir-icon" aria-hidden="true">→</span></a>`
8. **Logical CSS hygiene:**
   - Line 304: `minWidth: 120` → `minInlineSize: 120`.
   - Keep `marginBottom` → `marginBlockEnd` where touched.

### 4.3 `apps/web/src/features/dashboards/charts.tsx` (Line-by-Line Plan)
1. **Localizing `"No data"`, `"Label"`, `"Value"`, `"data"`, `"Unavailable"` cleanly (`exactOptionalPropertyTypes`-safe):**
   - Import `usePilotMessages` from `../../lib/pilot-messages` (remember `usePilotMessages()` safely defaults to `"en"` outside `<PilotMessageProvider>`).
   - Define optional `ChartLabels` prop so callers stay pure/override-capable while automatically localizing inside `PilotMessageProvider`:
     ```ts
     export interface ChartLabels {
       empty?: string | undefined;
       labelHeader?: string | undefined;
       valueHeader?: string | undefined;
       captionSuffix?: string | undefined;
     }
     type Props = {
       title: string;
       rows: readonly { label: string; value: number }[];
       labels?: ChartLabels | undefined;
     };
     ```
   - **`DataTable` (lines 8–14):**
     - Replace inline `style={{position:'absolute',width:1,height:1,overflow:'hidden',clip:'rect(0,0,0,0)'}}` with `className="sr-only"` (added in `design-system.css` by Explorer 1).
     - Line 10: `<caption>{title} {labels?.captionSuffix ?? tr("data")}</caption>`
     - Line 11: `<thead><tr><th>{labels?.labelHeader ?? tr("Label")}</th><th>{labels?.valueHeader ?? tr("Value")}</th></tr></thead>`
   - **`BarChart` (lines 16–33):**
     - Line 18: `if (!rows.length) return <p className="alpha-subtle" style={{ margin: 0 }}>{labels?.empty ?? tr("No data")}</p>;`
     - Line 31: `<DataTable title={title} rows={rows} labels={labels} />`
   - **`LineChart` (lines 35–69):**
     - Line 37: `if (!rows.length) return <p className="alpha-subtle" style={{ margin: 0 }}>{labels?.empty ?? tr("No data")}</p>;`
     - Line 67: `<DataTable title={title} rows={rows} labels={labels} />`
   - **`RingGauge` (lines 85–98):**
     - Add optional `unavailableLabel?: string | undefined` prop.
     - Line 90: `const unavail = unavailableLabel ?? tr("Unavailable");` → `aria-label={`${label}: ${percent === null ? unavail : clamped + '%'}`}`
2. **RTL Logical Border-Radius Fix in `StackedBudgetBar` (lines 100–105):**
   - **Current (physical LTR corners invert on inner seam in RTL):**
     - Line 102: `borderRadius: committedExtraPct > 0 ? '999px 0 0 999px' : '999px'`
     - Line 103: `borderRadius: '0 999px 999px 0'`
   - **Fix (logical start/end radii — works identically in LTR and Arabic RTL):**
     - Line 102 (spent bar):
       ```tsx
       style={{
         width: spentPct + '%',
         background: overThreshold ? 'var(--danger)' : 'var(--tone-emerald)',
         borderStartStartRadius: 999,
         borderEndStartRadius: 999,
         borderStartEndRadius: committedExtraPct > 0 ? 0 : 999,
         borderEndEndRadius: committedExtraPct > 0 ? 0 : 999,
       }}
       ```
     - Line 103 (committed bar):
       ```tsx
       style={{
         width: committedExtraPct + '%',
         background: 'var(--tone-ochre)',
         borderStartStartRadius: spentPct > 0 ? 0 : 999,
         borderEndStartRadius: spentPct > 0 ? 0 : 999,
         borderStartEndRadius: 999,
         borderEndEndRadius: 999,
       }}
       ```

---

## 5. Cross-File Coordination Notes (For Worker & Explorer 1)

### 5.1 Append-Only EN→AR Keys for `packages/contracts/src/pilot-messages.ts`
Checked against existing `AR` map — **DO NOT duplicate** `"No data"` (line 1435), `"Unavailable"` (line 1009), `"Close"` (line 881), `"All"` (line 1028), `"Executive"` (line 1229), or `"Custom KPIs"` (line 1249).
Append ONLY these missing keys right before line 1440 (`};`):
```ts
 "Label":"التسمية",
 "Value":"القيمة",
 "data":"بيانات",
 "No widgets yet":"لا توجد عناصر بعد",
 "Collapse all":"طي الكل",
 "Expand all":"توسيع الكل",
 "Next:":"التالي:",
```
Remember: after editing `packages/contracts/src/pilot-messages.ts`, MUST run `pnpm --filter './packages/**' build` before `pnpm --filter @medsol/contracts test` and `pnpm --filter @medsol/web typecheck`!

### 5.2 Critical CSS Specificities & Classes Needed in `apps/web/src/app/design-system.css`
Coordinate these exact rules with Explorer 1's CSS patch:
1. **`.sanc-dir-icon` MUST be `display: inline-block`:**
   `transform: scaleX(-1)` has NO effect on `display: inline` spans (`<span className="sanc-dir-icon">→</span>`). Use:
   ```css
   .sanc-dir-icon { display: inline-block; vertical-align: middle; }
   html[dir="rtl"] .sanc-dir-icon { transform: scaleX(-1); }
   ```
2. **Dark-mode sidebar active link specificity trap (`design-system.css:485` & `526`):**
   - Existing line 485 (`html[data-theme="dark"] .alpha-sidebar a[aria-current=page] { color: #101A17 !important; }`) has specificity `(0,3,2)` — HIGHER than `.sanc-journey .sanc-journey-list a[aria-current="page"]` `(0,3,1)`!
   - Existing line 526 (`.alpha-sidebar a[aria-current=page] .ui-tag { background: rgba(255,255,255,.22); color: #fff; }`) would make `.ui-tag` white-on-pale-tint when the active link uses `--j-soft`!
   - Fix: scope tone active rule as `.alpha-sidebar .sanc-journey .sanc-journey-list a[aria-current="page"]` + `html[data-theme="dark"] .alpha-sidebar .sanc-journey .sanc-journey-list a[aria-current="page"]` (or remove old line 485 & update line 526 to use `var(--j-ink, var(--brand-600))` on `color-mix(in srgb, var(--j-accent, var(--brand)) 16%, transparent)`).
3. **New shell helper classes used by `workspace-shell.tsx`:**
   - `.sanc-nav-tools` (`display: flex; flex-direction: column; gap: 6px; margin-block-end: 6px;`)
   - `.sanc-nav-toggle` (subtle compact pill button aligned inline-end, `font-size: .72rem; padding: 3px 9px; border-radius: 999px; border: 1px solid var(--line); background: transparent; color: var(--muted); cursor: pointer; align-self: flex-end;`)
   - `.sanc-subcrumb` (`font-size: .78rem; font-weight: 600; color: var(--muted);`)
   - `.sanc-next-link.sanc-pill-*`: ensure hover state keeps readable contrast (e.g., subtle filter/border-color change instead of forcing `--brand` on ochre/coral/plum chips, or tone-scoped `--next-accent`).
   - `.sanc-cmd-chips` (`display: flex; flex-wrap: wrap; gap: 6px; padding: 8px 14px; border-block-end: 1px solid var(--line);`)
   - `.sanc-cmd-chip` (compact pill button with `.sanc-journey-dot`, `background: var(--surface-2); border: 1px solid var(--line); border-radius: 999px; padding: 4px 10px; font-size: .76rem; color: var(--ink-2); display: inline-flex; align-items: center; gap: 6px; cursor: pointer;`)
   - `.sanc-cmd-item-active, .sanc-cmd-item[data-active="true"]` (`background: var(--brand-50); color: var(--brand-600);`)

---

## 6. Verification Checklist (Post-Implementation)
1. `flock /tmp/medsol-web-build.lock pnpm --filter './packages/**' build`
2. `pnpm --filter @medsol/contracts test` (178+ tests — `pilot-messages.test.ts`, `launch-contracts.test.ts`, `build24-catalog.test.ts`)
3. `pnpm --filter @medsol/web typecheck` (verifies `exactOptionalPropertyTypes` & `noUncheckedIndexedAccess` across all modified files)
4. `pnpm --filter @medsol/web test` (verifies `workspace-journey.test.ts`, `workspace-shell.test.ts`, `dashboards.test.ts`, `workspace-language.test.ts`, `organization.test.ts`, and all 65+ suites)
5. `flock /tmp/medsol-web-build.lock pnpm --filter @medsol/web build`
6. `pnpm --filter @medsol/web test:browser` (51 Chromium tests)
7. Manual/E2E spot-checks:
   - K5-3: `section[role=alert]` on forbidden `/app/settings` contains `"You don't have access"`.
   - K5-1: All 6 `<details class="sanc-journey">` open by default; `Dashboards`, `Settings`, `Audit trail`, `Users & roles`, `Approval rules`, `Integrations` links immediately visible; `/app/home` matches `/Home/`, `/app/dashboards` matches `/^Dashboards$/`.
   - Light + Dark (`html[data-theme="dark"]`) + Arabic RTL (`dir="rtl"`): tone-tinted active sidebar pill legible (including `.ui-tag`), all arrows mirrored via `.sanc-dir-icon`, quick-jump & dashboard labels in Arabic, `⌘K` ArrowDown/ArrowUp/Enter works cleanly.
