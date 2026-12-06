# Explorer 3 Handoff — Milestone M1 Routing, `tab-content.tsx`, `feature-tabs.tsx` & Thin Workspace Wrappers

> **Scope:** `apps/web/src/app/app/tab-content.tsx`, `apps/web/src/app/app/feature-tabs.tsx`, `ReleaseAcceptanceView` (`acceptance` tab), and the **21 new thin delegating `*Workspace.tsx` entrypoints** (8 for `tab-content.tsx`, 13 for `feature-tabs.tsx`) plus direct mounting of `RulesAdmin` (eliminating `ApprovalRules` and both colliding `<div className="ws-form">` wrappers).
>
> **Goal:** Give Milestones M2–M5 100% independent control over every one of their tabs **without ever touching `tab-content.tsx` or `feature-tabs.tsx`**, while M1 touches **ZERO** existing `apps/web/src/app/*-studio.tsx` or M2–M5 feature files and preserves **100% runtime parity** and **52/52 tab bijection**.

---

## 1. Reference & Import Verification (Read-Only Audit)

### 1.1 All Consumers of `tab-content.tsx` & `feature-tabs.tsx`
Verified via `rg -n "tab-content|feature-tabs|FEATURE_TABS|TabContent" apps/ packages/`:
- `apps/web/src/app/app/workspace-shell.tsx:9,232` — **sole consumer** of `TabContent`:
  ```tsx
  <PilotMessageProvider language={preferences.language}>
    <TabContent tab={access.tab} session={session} layout={layout} layoutVersion={version} onLayoutSaved={()=>void refresh()}/>
  </PilotMessageProvider>
  ```
- `apps/web/src/app/app/tab-content.tsx:17,68` — **sole consumer** of `FEATURE_TABS`.
- **Zero** unit tests or Playwright files import directly from `tab-content.tsx` or `feature-tabs.tsx`.
- **Zero** other files reference `NATIVE_WORKSPACES`, `ReleaseAcceptanceView`, or any of the 14 inline composite functions (`UsersAndRoles`, `ConfigurationTab`, `GoalsTab`, `ContentTab`, `SettingsTab`, `SupportTab`, `MediaTab`, `UgcTab`, `AgentsTab`, `CollateralTab`, `CompanyTab`, `ApprovalsTab`, `InboxTab`, `ApprovalRules`).

### 1.2 Filename Collision Check
Verified via `ls -la` across all 20 target feature directories:
- **None** of the 21 proposed `*Workspace.tsx` files currently exist. Every one is a clean **NEW** file under M1's `SCOPE.md` §5.

### 1.3 Session Type & `tsconfig` Compatibility
- `ResolvedSession extends WorkspaceSession` (`apps/web/src/lib/workspace-shell.ts:8`).
- Passing `session: ResolvedSession` from `TabContent` to any component taking `{session}:{session:WorkspaceSession}` is strictly assignable under `strict: true`, `exactOptionalPropertyTypes: true`, `noUncheckedIndexedAccess: true` (`tsconfig.base.json`).
- **CRITICAL CATCH vs `PROJECT.md:152`:** None of `CampaignReadinessBoard`, `OperationsConsole`, `MarketIntelligenceStudio`, or `PerformanceConsole` currently accept a `variant?: "workspace" | "command-center"` prop — and M1 is **STRICTLY FORBIDDEN** from editing `apps/web/src/app/*-studio.tsx` / `campaign-readiness-board.tsx` / `operations-console.tsx` / `performance-console.tsx`. Passing `variant="workspace"` in M1 would fail `tsc --noEmit`! Instead, M1 creates the thin delegating `*Workspace.tsx` wrappers (`ReadinessWorkspace`, `OperationsWorkspace`, `MarketIntelligenceWorkspace`, `PerformanceWorkspace`) with existing exact props; M4/M5 will later add `variant?: "workspace" | "command-center"` to their studios and pass it from their owned `*Workspace.tsx` files without touching `tab-content.tsx`.

---

## 2. Complete 52-Tab Bijection Audit (Zero Gaps, Zero Duplicates, Zero Dead Code)

Programmatically verified against `packages/contracts/src/workspace-tabs.ts` lines 25–78 (**52 tabs**):
- **`FEATURE_TABS` (`feature-tabs.tsx`):** **41** unique tab IDs
- **`TabContent` `switch` (`tab-content.tsx`):** **11** unique tab IDs
- **Overlap:** `[]` (0) — after deleting dead unreachable `case "calendar"` from `tab-content.tsx:73`
- **Missing:** `[]` (0)
- **Extra:** `[]` (0)
- **Total Mounted:** **52 / 52**

### 2.1 Dead Code Removal in `tab-content.tsx`
- **Line 5:** `import ObservanceCalendarStudio from "../observance-calendar-studio";` → **DELETE**
- **Line 73:** `case "calendar":return <ObservanceCalendarStudio identity={identity}/>;` → **DELETE**
- **Why verified safe:** `FEATURE_TABS.calendar` (`feature-tabs.tsx:171`) resolves at `tab-content.tsx:68–69` *before* the `switch`, mounting `CalendarWorkspace` (`apps/web/src/features/campaigns/CalendarWorkspace.tsx`), which already renders both `EditorialCalendarStudio` and `ObservanceCalendarStudio`.

### 2.2 Colliding `.ws-form` Wrapper Removals in `feature-tabs.tsx`
1. **`UsersAndRoles` (`feature-tabs.tsx:63–65`):**
   - Current: `<div className="ws-form"><UsersAdmin session={session}/><OrgStructure session={session}/><div style={{marginTop:16}}><RolesAdmin session={session}/></div></div>`
   - Problem: `.ws-form` imposes legacy inline-block label/input rules that collide with `UsersAdmin` and `RolesAdmin` (both render `<section className="ui-page">` with `ui-form-stack` / `ui-form-grid` / `ui-card`).
   - Fix in NEW `apps/web/src/features/admin-access/UsersWorkspace.tsx`: Replace `<div className="ws-form">` with `<div className="ui-page">` and drop the raw `style={{marginTop:16}}` wrapper around `<RolesAdmin>` (`.ui-page` already supplies flex column `gap`).
   - K5-1 / K5-6 verified: `UsersAdmin.tsx:23` renders `<h2>{tr("Users & roles")}</h2>` (matches `/Users|users/` and `.alpha-content :is(h2,h3)`).
2. **`ApprovalRules` (`feature-tabs.tsx:112–114`):**
   - Current: `function ApprovalRules({session}:{session:WorkspaceSession}){ return <div className="ws-form"><RulesAdmin session={session}/></div>; }`
   - Verified `RulesAdmin.tsx:25` already returns `<section className="ui-page"><header className="ui-page-head"><h2>{tr("Approval rules")}</h2>...`.
   - Fix: **DELETE** `ApprovalRules` entirely and mount `rules: RulesAdmin` directly in `FEATURE_TABS`! Zero extra wrapper file needed; M5 owns `RulesAdmin.tsx` directly.

---

## 3. Exact Specification of All 21 NEW Thin Delegating `*Workspace.tsx` Files

Every new file:
- Starts with `"use client";`
- Exports `default function <Name>Workspace({session}:{session:WorkspaceSession})`
- Lives at `apps/web/src/features/<folder>/<Name>Workspace.tsx` (depth 2 below `apps/web/src/`, so `../../lib/...`, `../../app/...`, `./...`, `../<peer>/...`)
- Preserves **exact current runtime JSX and props** (except removing the colliding `.ws-form` in `UsersWorkspace`) so zero existing tests or K5 selectors change in M1.

### Group A — 8 Wrappers for `tab-content.tsx` (`switch` cases)

#### 1. `apps/web/src/features/repurposing/CreativeWorkspace.tsx` (Owner: M3, tab: `creative`)
Verified child prop signatures:
- `CreativeGovernanceStudio` (`apps/web/src/app/creative-governance-studio.tsx:31`): `{identity:Identity|null;managed?:boolean}` where `Identity={userId:string;organizationId:string;email:string;role:string}`
- `RepurposingBoard` (`./RepurposingBoard.tsx:4`): `{session:WorkspaceSession}`
```tsx
"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import CreativeGovernanceStudio from "../../app/creative-governance-studio";
import RepurposingBoard from "./RepurposingBoard";

export default function CreativeWorkspace({session}:{session:WorkspaceSession}){
 const identity={userId:session.userId,organizationId:session.organizationId,email:session.email,role:session.role};
 return <div className="ui-page"><CreativeGovernanceStudio identity={identity} managed/><RepurposingBoard session={session}/></div>;
}
```

#### 2. `apps/web/src/features/education/EmailWorkspace.tsx` (Owner: M4, tab: `email`)
Verified child prop signatures:
- `SyntheticEmailStudio` (`apps/web/src/app/synthetic-email-studio.tsx:34`): `{identity:{organizationId:string;userId:string;role:string}|null}`
- `EducationJourneys` (`./EducationJourneys.tsx:7`): `{session:WorkspaceSession}`
- `LoyaltyLedger` (`../loyalty/LoyaltyLedger.tsx:7`): `{session:WorkspaceSession}`
```tsx
"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import SyntheticEmailStudio from "../../app/synthetic-email-studio";
import EducationJourneys from "./EducationJourneys";
import LoyaltyLedger from "../loyalty/LoyaltyLedger";

export default function EmailWorkspace({session}:{session:WorkspaceSession}){
 const identity={userId:session.userId,organizationId:session.organizationId,email:session.email,role:session.role};
 return <div className="ui-page"><SyntheticEmailStudio identity={identity}/><EducationJourneys session={session}/><LoyaltyLedger session={session}/></div>;
}
```

#### 3. `apps/web/src/features/knowledge/KnowledgeWorkspace.tsx` (Owner: M4, tab: `knowledge`)
Verified child prop signatures:
- `KnowledgeDocuments` (`../knowledge-docs/KnowledgeDocuments.tsx:6`): `{session:WorkspaceSession}`
- `DocumentVault` (`./DocumentVault.tsx:12`): `{session:WorkspaceSession}`
- `KnowledgeConflicts` (`../knowledge-docs/KnowledgeConflicts.tsx:7`): `{session:WorkspaceSession}`
- `KnowledgeFabricStudio` (`apps/web/src/app/knowledge-fabric-studio.tsx:22`): `{identity:{userId:string;organizationId:string;role:string}|null}`
- `MemoryGraphStudio` (`apps/web/src/app/memory-graph-studio.tsx:15`): `{identity:{userId:string;organizationId:string;role:string}|null}`
```tsx
"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import KnowledgeDocuments from "../knowledge-docs/KnowledgeDocuments";
import DocumentVault from "./DocumentVault";
import KnowledgeConflicts from "../knowledge-docs/KnowledgeConflicts";
import KnowledgeFabricStudio from "../../app/knowledge-fabric-studio";
import MemoryGraphStudio from "../../app/memory-graph-studio";

export default function KnowledgeWorkspace({session}:{session:WorkspaceSession}){
 const identity={userId:session.userId,organizationId:session.organizationId,email:session.email,role:session.role};
 return <div className="ui-page"><KnowledgeDocuments session={session}/><DocumentVault session={session}/><KnowledgeConflicts session={session}/><KnowledgeFabricStudio identity={identity}/><MemoryGraphStudio identity={identity}/></div>;
}
```

#### 4. `apps/web/src/features/integrations/IntegrationsWorkspace.tsx` (Owner: M5, tab: `integrations`)
Verified child prop signatures:
- `IntegrationsOverview` (`../settings` barrel -> `IntegrationsOverview.tsx:8`): `{session:WorkspaceSession}`
- `ConnectionsCenter` (`./ConnectionsCenter.tsx:10`): `{session:WorkspaceSession}`
- `IntegrationGovernanceStudio` (`apps/web/src/app/integration-governance-studio.tsx:17`): `{identity:{userId:string;organizationId:string;role:string}|null}`
- K5-1 verified: `IntegrationsOverview` / `ConnectionsCenter` preserve `/Integrations|integration/i` heading.
```tsx
"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import {IntegrationsOverview} from "../settings";
import ConnectionsCenter from "./ConnectionsCenter";
import IntegrationGovernanceStudio from "../../app/integration-governance-studio";

export default function IntegrationsWorkspace({session}:{session:WorkspaceSession}){
 const identity={userId:session.userId,organizationId:session.organizationId,email:session.email,role:session.role};
 return <div className="ui-page"><IntegrationsOverview session={session}/><ConnectionsCenter session={session}/><IntegrationGovernanceStudio identity={identity}/></div>;
}
```

#### 5. `apps/web/src/features/approvals/ReadinessWorkspace.tsx` (Owner: M4, tab: `readiness`)
Verified child prop signatures:
- `CampaignReadinessBoard` (`apps/web/src/app/campaign-readiness-board.tsx:26`): `{identity:{userId:string;organizationId:string;email:string;role:string}|null;onNavigate?:(id:string)=>void;onOpenCampaign?:(id:string)=>void}`
- Moves `NATIVE_WORKSPACES` cleanly from `tab-content.tsx:27–32` (sole usage was `case "readiness"`).
```tsx
"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import CampaignReadinessBoard from "../../app/campaign-readiness-board";

const NATIVE_WORKSPACES:Readonly<Record<string,string>>={
 portfolio:"campaigns",journey:"journey",creative:"creative",social:"social",email:"email",
 "agent-brain":"agents","workflow-studio":"workflows","moments-calendar":"calendar",
 approvals:"approvals",strategy:"strategy",performance:"performance","readiness-board":"readiness",
 operations:"operations",integrations:"integrations"
};

export default function ReadinessWorkspace({session}:{session:WorkspaceSession}){
 const identity={userId:session.userId,organizationId:session.organizationId,email:session.email,role:session.role};
 return <CampaignReadinessBoard identity={identity} onNavigate={id=>{window.location.assign("/app/"+(NATIVE_WORKSPACES[id]??"journey"));}} onOpenCampaign={id=>{window.location.assign("/app/journey?campaign="+encodeURIComponent(id));}}/>;
}
```

#### 6. `apps/web/src/features/trends/MarketIntelligenceWorkspace.tsx` (Owner: M4, tab: `market-intelligence`)
Verified child prop signatures:
- `MarketIntelligenceStudio` (`apps/web/src/app/market-intelligence-studio.tsx:27`): `{identity:{userId:string;organizationId:string;role:string}|null}`
```tsx
"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import MarketIntelligenceStudio from "../../app/market-intelligence-studio";

export default function MarketIntelligenceWorkspace({session}:{session:WorkspaceSession}){
 const identity={userId:session.userId,organizationId:session.organizationId,email:session.email,role:session.role};
 return <MarketIntelligenceStudio identity={identity}/>;
}
```

#### 7. `apps/web/src/features/reports/PerformanceWorkspace.tsx` (Owner: M4, tab: `performance`)
Verified child prop signatures:
- `PerformanceConsole` (`apps/web/src/app/performance-console.tsx:29`): `{enabled:boolean}`
```tsx
"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import PerformanceConsole from "../../app/performance-console";

export default function PerformanceWorkspace({session:_session}:{session:WorkspaceSession}){
 return <PerformanceConsole enabled={true}/>;
}
```

#### 8. `apps/web/src/features/quality/OperationsWorkspace.tsx` (Owner: M5, tab: `operations`)
Verified child prop signatures:
- `OperationsConsole` (`apps/web/src/app/operations-console.tsx:22`): `{identity:{userId:string;organizationId:string;email:string;role:string}|null;onRunSelected:(id:string)=>void}`
```tsx
"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import OperationsConsole from "../../app/operations-console";

export default function OperationsWorkspace({session}:{session:WorkspaceSession}){
 const identity={userId:session.userId,organizationId:session.organizationId,email:session.email,role:session.role};
 return <OperationsConsole identity={identity} onRunSelected={id=>{window.location.assign("/app/agents?run="+encodeURIComponent(id));}}/>;
}
```

---

### Group B — 13 Wrappers for `feature-tabs.tsx` (Composite Multi-Module Tabs)

Every wrapper extracts the exact inline function from `feature-tabs.tsx:63–111` into its owning milestone's feature folder:

#### 9. `apps/web/src/features/notifications/InboxWorkspace.tsx` (Owner: M2, tab: `inbox`, replaces `InboxTab` lines 109–111)
```tsx
"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import NotificationsInbox from "./NotificationsInbox";
import {MySessions} from "../organization";

export default function InboxWorkspace({session}:{session:WorkspaceSession}){
 return <><NotificationsInbox session={session}/><MySessions session={session}/></>;
}
```

#### 10. `apps/web/src/features/support/SupportWorkspace.tsx` (Owner: M2, tab: `support`, replaces `SupportTab` lines 82–84)
```tsx
"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import SupportDesk from "./SupportDesk";
import SupportDepth from "./SupportDepth";

export default function SupportWorkspace({session}:{session:WorkspaceSession}){
 return <><SupportDesk session={session}/><SupportDepth session={session}/></>;
}
```

#### 11. `apps/web/src/features/company/CompanyWorkspace.tsx` (Owner: M2, tab: `company`, replaces `CompanyTab` lines 101–103)
- **K5-pilot preserved:** `CompanySetup` remains mounted immediately with identical DOM and labels.
```tsx
"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import CompanySetup from "./CompanySetup";
import {AgencyClients} from "../organization";

export default function CompanyWorkspace({session}:{session:WorkspaceSession}){
 return <><CompanySetup session={session}/><AgencyClients session={session}/></>;
}
```

#### 12. `apps/web/src/features/planning/GoalsWorkspace.tsx` (Owner: M2, tab: `goals`, replaces `GoalsTab` lines 72–74)
```tsx
"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import GoalsAndKpis from "./GoalsAndKpis";
import CustomKpis from "../configuration-k10/CustomKpis";

export default function GoalsWorkspace({session}:{session:WorkspaceSession}){
 return <><GoalsAndKpis session={session}/><CustomKpis session={session}/></>;
}
```

#### 13. `apps/web/src/features/content/ContentWorkspace.tsx` (Owner: M3, tab: `content`, replaces `ContentTab` lines 76–78)
```tsx
"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import ContentStudio from "./ContentStudio";
import CopyVariants from "./CopyVariants";

export default function ContentWorkspace({session}:{session:WorkspaceSession}){
 return <><ContentStudio session={session}/><CopyVariants session={session}/></>;
}
```

#### 14. `apps/web/src/features/collateral/CollateralWorkspace.tsx` (Owner: M3, tab: `collateral`, replaces `CollateralTab` lines 97–99)
```tsx
"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import CollateralStudio from "./CollateralStudio";
import RegulatedCollateralCheck from "./RegulatedCollateralCheck";
import CollateralExports from "../rendering/CollateralExports";

export default function CollateralWorkspace({session}:{session:WorkspaceSession}){
 return <><CollateralStudio session={session}/><RegulatedCollateralCheck session={session}/><CollateralExports session={session}/></>;
}
```

#### 15. `apps/web/src/features/media/MediaWorkspace.tsx` (Owner: M3, tab: `media`, replaces `MediaTab` lines 86–88)
```tsx
"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import MediaEditor from "./MediaEditor";
import MediaRenders from "../rendering/MediaRenders";

export default function MediaWorkspace({session}:{session:WorkspaceSession}){
 return <><MediaEditor session={session}/><MediaRenders session={session}/></>;
}
```

#### 16. `apps/web/src/features/ugc/UgcWorkspace.tsx` (Owner: M3, tab: `ugc`, replaces `UgcTab` lines 89–91)
```tsx
"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import UgcRights from "./UgcRights";
import RightsUsage from "../rendering/RightsUsage";

export default function UgcWorkspace({session}:{session:WorkspaceSession}){
 return <><UgcRights session={session}/><RightsUsage session={session}/></>;
}
```

#### 17. `apps/web/src/features/approvals/ApprovalsWorkspace.tsx` (Owner: M4, tab: `approvals`, replaces `ApprovalsTab` lines 105–108)
- Preserves exact permission check (`!session.brandScoped && (can(session,'campaign:approve') || can(session,'creative:approve') || can(session,'approvals:decide'))`).
```tsx
"use client";
import {can,type WorkspaceSession} from "../../lib/workspace-session";
import ApprovalsInbox from "./ApprovalsInbox";
import {ApprovalCover} from "../organization";

export default function ApprovalsWorkspace({session}:{session:WorkspaceSession}){
 const approver=!session.brandScoped&&(can(session,"campaign:approve")||can(session,"creative:approve")||can(session,"approvals:decide"));
 return <><ApprovalsInbox session={session}/>{approver&&<ApprovalCover session={session}/>}</>;
}
```

#### 18. `apps/web/src/features/wiring/AgentsWorkspace.tsx` (Owner: M5, tab: `agents`, replaces `AgentsTab` lines 93–95)
- **K5-5 preserved:** `BrainWiring` renders `/AI agents and brains/` heading.
```tsx
"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import BrainWiring from "./BrainWiring";
import TeamBuilder from "../studio/TeamBuilder";
import {AgentSla} from "../organization";

export default function AgentsWorkspace({session}:{session:WorkspaceSession}){
 return <><BrainWiring session={session}/><TeamBuilder session={session}/><AgentSla session={session}/></>;
}
```

#### 19. `apps/web/src/features/admin-access/UsersWorkspace.tsx` (Owner: M5, tab: `users`, replaces `UsersAndRoles` lines 63–65)
- **Removes colliding `<div className="ws-form">` and inline `marginTop:16`**; uses clean `<div className="ui-page">`.
- **K5-1 preserved:** `UsersAdmin` renders `<h2>{tr("Users & roles")}</h2>`.
```tsx
"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import UsersAdmin from "./UsersAdmin";
import RolesAdmin from "./RolesAdmin";
import {OrgStructure} from "../organization";

export default function UsersWorkspace({session}:{session:WorkspaceSession}){
 return <div className="ui-page"><UsersAdmin session={session}/><OrgStructure session={session}/><RolesAdmin session={session}/></div>;
}
```

#### 20. `apps/web/src/features/settings/SettingsWorkspace.tsx` (Owner: M5, tab: `settings`, replaces `SettingsTab` lines 79–81)
- Note: `PortableTenantArchive` is already rendered inside `SubscriptionSeats.tsx:81` — do NOT double-mount it here.
- **K5-1 preserved:** `SettingsCenter` renders `/Settings center/`.
```tsx
"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import SettingsCenter from "./SettingsCenter";
import BusinessCalendar from "./BusinessCalendar";
import SubscriptionSeats from "./SubscriptionSeats";

export default function SettingsWorkspace({session}:{session:WorkspaceSession}){
 return <><SettingsCenter session={session}/><BusinessCalendar session={session}/><SubscriptionSeats session={session}/></>;
}
```

#### 21. `apps/web/src/features/configuration/ConfigurationWorkspace.tsx` (Owner: M5, tab: `configuration`, replaces `ConfigurationTab` lines 67–70)
```tsx
"use client";
import type {WorkspaceSession} from "../../lib/workspace-session";
import ConfigurationCenter from "./ConfigurationCenter";
import KitLifecycle from "./KitLifecycle";
import ImportWizard from "./ImportWizard";
import ConfigReleaseControls from "../configuration-k10/ConfigReleaseControls";
import CustomFieldValues from "../configuration-k10/CustomFieldValues";

export default function ConfigurationWorkspace({session}:{session:WorkspaceSession}){
 return <><ConfigurationCenter session={session}/><KitLifecycle session={session}/><ImportWizard session={session}/><ConfigReleaseControls session={session}/><CustomFieldValues session={session}/></>;
}
```

---

## 4. Exact Edits to `apps/web/src/app/app/tab-content.tsx`

### 4.1 Imports & Cleanup
- Remove direct imports of all 10 legacy studio files (`ObservanceCalendarStudio`, `CreativeGovernanceStudio`, `SyntheticEmailStudio`, `IntegrationGovernanceStudio`, `CampaignReadinessBoard`, `OperationsConsole`, `MarketIntelligenceStudio`, `KnowledgeFabricStudio`, `MemoryGraphStudio`, `PerformanceConsole`) and the 7 composite sub-modules (`IntegrationsOverview`, `KnowledgeDocuments`, `ConnectionsCenter`, `EducationJourneys`, `DocumentVault`, `KnowledgeConflicts`, `RepurposingBoard`, `LoyaltyLedger`).
- Remove `NATIVE_WORKSPACES` (moved into `ReadinessWorkspace.tsx`) and local `const identity = ...` inside `TabContent` (each studio wrapper builds its own `identity`).
- Import the 8 thin workspace wrappers:
  - `CreativeWorkspace` from `../../features/repurposing/CreativeWorkspace`
  - `EmailWorkspace` from `../../features/education/EmailWorkspace`
  - `IntegrationsWorkspace` from `../../features/integrations/IntegrationsWorkspace`
  - `ReadinessWorkspace` from `../../features/approvals/ReadinessWorkspace`
  - `OperationsWorkspace` from `../../features/quality/OperationsWorkspace`
  - `MarketIntelligenceWorkspace` from `../../features/trends/MarketIntelligenceWorkspace`
  - `KnowledgeWorkspace` from `../../features/knowledge/KnowledgeWorkspace`
  - `PerformanceWorkspace` from `../../features/reports/PerformanceWorkspace`
- Import Sanctuary primitives & i18n for `ReleaseAcceptanceView`:
  - `{MetricStrip,PageHero,SanctuaryCard,SectionGrid,StatusPill}` from `../../components/sanctuary`
  - `{usePilotMessages}` from `../../lib/pilot-messages`

### 4.2 Sanctuary Upgrade for `ReleaseAcceptanceView` (`acceptance` tab)
Preserves `ACCEPTANCE_RECORDS`, `LAUNCH_DECISIONS`, `PILOT_CRITICAL`, `goNoGo()` from `@medsol/contracts`, satisfies K5-6 (`PageHero` renders `<h2>`), and matches UX Blueprint Row 52:
```tsx
function ReleaseAcceptanceView(){
 const tr=usePilotMessages();
 const status=goNoGo();
 const verifiedIds=new Set(ACCEPTANCE_RECORDS.filter(r=>r.verdict==="PASS").map(r=>r.id));
 return <div className="ui-page">
  <PageHero
   title={tr("Release acceptance")}
   subtitle={tr("Pilot go/no-go checklist")}
   tone="plum"
   badge={<StatusPill label={status.ready?tr("Ready"):tr("Not ready")} tone={status.ready?"emerald":"coral"} dot/>}
  />
  <MetricStrip
   ariaLabel={tr("Release acceptance checks")}
   items={status.checks.map(c=>({
    id:c.id,
    label:c.id,
    value:c.ok?tr("Pass"):tr("Open"),
    sub:c.detail,
    tone:c.ok?"emerald":"coral"
   }))}
  />
  <SectionGrid columns="2">
   <SanctuaryCard title={`${tr("Pilot-critical path")} (${PILOT_CRITICAL.length})`} tone="plum">
    <ul className="alpha-status-list">
     {PILOT_CRITICAL.map(id=><li key={id}>
      <strong>{id}</strong>
      <StatusPill label={verifiedIds.has(id)?tr("Verified"):tr("Pending sign-off")} tone={verifiedIds.has(id)?"emerald":"ochre"}/>
     </li>)}
    </ul>
   </SanctuaryCard>
   <SanctuaryCard title={`${tr("Owner launch decisions")} (${LAUNCH_DECISIONS.length})`} tone="plum">
    <ul className="alpha-status-list">
     {LAUNCH_DECISIONS.map(d=><li key={d.id} title={d.note??d.decision}>
      <span><strong>{d.id}</strong></span>
      <StatusPill label={d.state} tone={d.state==="DECIDED"?"emerald":d.state==="DEFERRED"?"slate":"ochre"}/>
     </li>)}
    </ul>
   </SanctuaryCard>
  </SectionGrid>
 </div>;
}
```
> **i18n note for `packages/contracts/src/pilot-messages.ts`:** Append EN→AR entries for `"Release acceptance"`, `"Pilot go/no-go checklist"`, `"Release acceptance checks"`, `"Pilot-critical path"`, `"Owner launch decisions"`, `"Ready"`, `"Not ready"`, `"Pass"`, `"Open"`, `"Verified"`, `"Pending sign-off"` (if not already present — check for duplicates before appending to avoid TS duplicate object key errors!).

### 4.3 Final `TabContent` `switch` (Exact 11 Cases + Fallback)
```tsx
export default function TabContent({tab,session,layout,layoutVersion,onLayoutSaved}:Props){
 const Feature=FEATURE_TABS[tab.id];
 if(Feature)return <Feature session={session}/>;
 switch(tab.id){
  case "home":return <HomeTab session={session} layout={layout}/>;
  case "tab-management":return <TabManagement session={session} layout={layout} version={layoutVersion} onSaved={onLayoutSaved}/>;
  case "creative":return <CreativeWorkspace session={session}/>;
  case "email":return <EmailWorkspace session={session}/>;
  case "integrations":return <IntegrationsWorkspace session={session}/>;
  case "readiness":return <ReadinessWorkspace session={session}/>;
  case "operations":return <OperationsWorkspace session={session}/>;
  case "market-intelligence":return <MarketIntelligenceWorkspace session={session}/>;
  case "knowledge":return <KnowledgeWorkspace session={session}/>;
  case "performance":return <PerformanceWorkspace session={session}/>;
  case "acceptance":return <ReleaseAcceptanceView/>;
 }
 return <section className="ui-card"><h2>{tab.label}</h2><p className="ui-empty">Unavailable.</p></section>;
}
```

---

## 5. Exact Edits to `apps/web/src/app/app/feature-tabs.tsx`

- **Remove** all 14 inline composite wrapper functions (`UsersAndRoles`, `ConfigurationTab`, `GoalsTab`, `ContentTab`, `SettingsTab`, `SupportTab`, `MediaTab`, `UgcTab`, `AgentsTab`, `CollateralTab`, `CompanyTab`, `ApprovalsTab`, `InboxTab`, `ApprovalRules`) and the unused `can` import + all child sub-module imports (`UsersAdmin`, `RolesAdmin`, `OrgStructure`, `ApprovalCover`, `MySessions`, `AgentSla`, `AgencyClients`, `NotificationsInbox`, `ApprovalsInbox`, `ContentStudio`, `CopyVariants`, `SettingsCenter`, `BusinessCalendar`, `SubscriptionSeats`, `CompanySetup`, `BrainWiring`, `TeamBuilder`, `GoalsAndKpis`, `CustomKpis`, `CollateralStudio`, `RegulatedCollateralCheck`, `CollateralExports`, `MediaEditor`, `MediaRenders`, `UgcRights`, `RightsUsage`, `ConfigurationCenter`, `KitLifecycle`, `ImportWizard`, `ConfigReleaseControls`, `CustomFieldValues`, `SupportDesk`, `SupportDepth`).
- **Keep** `RulesAdmin` from `../../features/admin-access`, `DashboardsHome` from `../../features/dashboards`, `AuditViewer` from `../../features/settings`, and all 25 direct single-component feature imports.
- **Import** the 13 new thin `*Workspace` entrypoints.
- **Final `FEATURE_TABS` map (exact 41 entries):**

| Tab ID | Component | Source Path | Owner Milestone |
|---|---|---|---|
| `social` | `SocialPublishing` | `../../features/social/SocialPublishing` | M4 |
| `inbox` | `InboxWorkspace` | `../../features/notifications/InboxWorkspace` | M2 |
| `reports` | `ReportsCenter` | `../../features/reports/ReportsCenter` | M4 |
| `content` | `ContentWorkspace` | `../../features/content/ContentWorkspace` | M3 |
| `motion` | `MotionStudio` | `../../features/motion/MotionStudio` | M3 |
| `users` | `UsersWorkspace` | `../../features/admin-access/UsersWorkspace` | M5 |
| `rules` | `RulesAdmin` | `../../features/admin-access` | M5 |
| `dashboards` | `DashboardsHome` | `../../features/dashboards` | M1 |
| `settings` | `SettingsWorkspace` | `../../features/settings/SettingsWorkspace` | M5 |
| `audit` | `AuditViewer` | `../../features/settings` | M5 |
| `company` | `CompanyWorkspace` | `../../features/company/CompanyWorkspace` | M2 |
| `brand` | `BrandVoice` | `../../features/brand/BrandVoice` | M3 |
| `compliance` | `RegulatedReview` | `../../features/compliance/RegulatedReview` | M3 |
| `trends` | `TrendsCompetitors` | `../../features/trends/TrendsCompetitors` | M4 |
| `quality` | `QualitySafety` | `../../features/quality/QualitySafety` | M5 |
| `agents` | `AgentsWorkspace` | `../../features/wiring/AgentsWorkspace` | M5 |
| `workflows` | `WorkflowStudio` | `../../features/studio/WorkflowStudio` | M5 |
| `blueprints` | `BlueprintStudio` | `../../features/studio/BlueprintStudio` | M5 |
| `tasks` | `WorkHome` | `../../features/work/WorkHome` | M2 |
| `budget` | `PlansAndBudget` | `../../features/planning/PlansAndBudget` | M2 |
| `goals` | `GoalsWorkspace` | `../../features/planning/GoalsWorkspace` | M2 |
| `events` | `EventsHome` | `../../features/events/EventsHome` | M2 |
| `field` | `FieldMarketing` | `../../features/field/FieldMarketing` | M2 |
| `engagements` | `ProfessionalEngagement` | `../../features/engagements/ProfessionalEngagement` | M2 |
| `collateral` | `CollateralWorkspace` | `../../features/collateral/CollateralWorkspace` | M3 |
| `media` | `MediaWorkspace` | `../../features/media/MediaWorkspace` | M3 |
| `ugc` | `UgcWorkspace` | `../../features/ugc/UgcWorkspace` | M3 |
| `configuration` | `ConfigurationWorkspace` | `../../features/configuration/ConfigurationWorkspace` | M5 |
| `support` | `SupportWorkspace` | `../../features/support/SupportWorkspace` | M2 |
| `workforce` | `AiWorkforce` | `../../features/workforce/AiWorkforce` | M5 |
| `ads` | `AdvertisingMonitor` | `../../features/ads/AdvertisingMonitor` | M4 |
| `web` | `WebsiteMaintenance` | `../../features/web/WebsiteMaintenance` | M4 |
| `leads` | `LeadsPipeline` | `../../features/leads/LeadsPipeline` | M4 |
| `localization` | `LocalizationRelease` | `../../features/localization/LocalizationRelease` | M3 |
| `templates` | `TemplateLibrary` | `../../features/templates/TemplateLibrary` | M3 |
| `campaigns` | `CampaignsBoard` | `../../features/campaigns/CampaignsBoard` | M2 |
| `strategy` | `StrategyWorkspace` | `../../features/campaigns/StrategyWorkspace` | M2 |
| `journey` | `JourneyWorkspace` | `../../features/campaigns/JourneyWorkspace` | M2 |
| `calendar` | `CalendarWorkspace` | `../../features/campaigns/CalendarWorkspace` | M2 |
| `community` | `CommunityWorkspace` | `../../features/campaigns/CommunityWorkspace` | M4 |
| `approvals` | `ApprovalsWorkspace` | `../../features/approvals/ApprovalsWorkspace` | M4 |

---

## 6. Verification Checklist for M1 Worker & Reviewer

1. **Sanctuary primitive contract alignment:** Verify `PageHero`, `MetricStrip`, `SanctuaryCard`, `SectionGrid`, `StatusPill` exported from `apps/web/src/components/sanctuary/index.ts` match the props used in `ReleaseAcceptanceView` (and `PageHero` renders `<h2>`).
2. **Duplicate i18n key check:** Before adding any `ReleaseAcceptanceView` keys to `packages/contracts/src/pilot-messages.ts`, check with `rg` so no duplicate property key exists in `AR`, then rebuild packages with `flock /tmp/medsol-web-build.lock pnpm --filter './packages/**' build`.
3. **52-tab completeness check:** Confirm `Object.keys(FEATURE_TABS)` has 41 unique keys, `TabContent` `switch` has 11 unique cases, intersection is empty, and union equals all 52 `WORKSPACE_TABS` IDs.
4. **Forbidden file guard:** Confirm `git diff --name-only` contains ZERO edits to `apps/web/src/app/*-studio.tsx`, `campaign-readiness-board.tsx`, `operations-console.tsx`, `performance-console.tsx`, `tab-management.tsx`, or any existing feature file outside `dashboards/` and `shared/`.
5. **Typecheck, unit tests, build & browser suite:**
   - `flock /tmp/medsol-web-build.lock pnpm --filter './packages/**' build`
   - `pnpm --filter @medsol/contracts test`
   - `pnpm --filter @medsol/web typecheck`
   - `pnpm --filter @medsol/web test`
   - `flock /tmp/medsol-web-build.lock pnpm --filter @medsol/web build`
   - `pnpm --filter @medsol/web test:browser`
