"use client";
import type {TabLayout,VisibleTab} from "@medsol/contracts";
import {IntegrationsOverview} from "../../features/settings";
import type {ResolvedSession} from "../../lib/workspace-shell";
import ObservanceCalendarStudio from "../observance-calendar-studio";
import CreativeGovernanceStudio from "../creative-governance-studio";
import CampaignPublicationStudio from "../campaign-publication-studio";
import SyntheticEmailStudio from "../synthetic-email-studio";
import IntegrationGovernanceStudio from "../integration-governance-studio";
import CampaignReadinessBoard from "../campaign-readiness-board";
import OperationsConsole from "../operations-console";
import MarketIntelligenceStudio from "../market-intelligence-studio";
import KnowledgeFabricStudio from "../knowledge-fabric-studio";
import MemoryGraphStudio from "../memory-graph-studio";
import PerformanceConsole from "../performance-console";
import HomeTab from "./home-tab";
import TabManagement from "./tab-management";
import {FEATURE_TABS} from "./feature-tabs";

/** Maps a managed tab to its owning component. Feature tranches register in feature-tabs.tsx. */
type Props={tab:VisibleTab;session:ResolvedSession;layout:TabLayout;layoutVersion:number;onLayoutSaved:()=>void};
const CLASSIC:Record<string,{panel:string;what:string}>={
 campaigns:{panel:"portfolio",what:"campaign portfolio, objectives and campaign creation"},
 strategy:{panel:"strategy",what:"strategy intake and AI-assisted briefs"},
 approvals:{panel:"approvals",what:"the human approval queue"},
 agents:{panel:"agent-brain",what:"AI agents, brain plans and runs"},
 workflows:{panel:"workflow-studio",what:"workflow and blueprint studios"},
 journey:{panel:"journey",what:"the end-to-end campaign journey"},
 acceptance:{panel:"acceptance",what:"release acceptance evidence"}
};
const PENDING:Record<string,{tranche:string;what:string}>={
 tasks:{tranche:"X1 (build-24)",what:"Team requests, tasks, assignments and SLAs"},
 budget:{tranche:"X1 (build-24)",what:"Marketing plans, budgets, spend and purchase commitments"},
 goals:{tranche:"X1 (build-24)",what:"Goals, KPI targets and plan-vs-actual reviews"},
 events:{tranche:"X2 (build-24)",what:"Events and webinars: purpose, budget, checklist, vendors and ROI"},
 field:{tranche:"X2 (build-24)",what:"Offline, trade and field marketing, printed materials and samples"},
 engagements:{tranche:"X2 (build-24)",what:"Professional and opinion-leader engagements with disclosure records"},
 collateral:{tranche:"X3 (build-24)",what:"Flyers, brochures, leaflets and presentations from your brand kit"},
 media:{tranche:"X3 (build-24)",what:"Photo and video editing that creates new approved versions"},
 ugc:{tranche:"X3 (build-24)",what:"User-generated content, permissions and reuse rights"},
 configuration:{tranche:"X4 (build-24)",what:"Management kits, custom fields and forms, imports, configuration releases"},
 support:{tranche:"X4 (build-24)",what:"Application help desk and administrative requests"},
 workforce:{tranche:"X5 (build-24)",what:"AI workforce: conversations, teaching, supervision and performance"},
 ads:{tranche:"X6 (build-24)",what:"Advertising accounts and paid-media recommendations (no spend)"},
 web:{tranche:"X6 (build-24)",what:"Website maintenance and optimization"},
 leads:{tranche:"X6 (build-24)",what:"Lead lifecycle and sales feedback"}
};
/** Heading and one-line orientation for older studios that open on collapsed sections. */
function TabIntro({title,text,simulation}:{title:string;text:string;simulation?:boolean}){
 return <section className="alpha-card" style={{marginBottom:12}}><h2 style={{marginTop:0}}>{title}{simulation&&<span className="alpha-pill" style={{marginLeft:8}}>Simulation</span>}</h2><p className="alpha-subtle" style={{margin:0}}>{text}</p></section>;
}
export default function TabContent({tab,session,layout,layoutVersion,onLayoutSaved}:Props){
 const identity={userId:session.userId,organizationId:session.organizationId,email:session.email,role:session.role};
 const Feature=FEATURE_TABS[tab.id];
 if(Feature)return <Feature session={session}/>;
 switch(tab.id){
  case "home":return <HomeTab session={session} layout={layout}/>;
  case "tab-management":return <TabManagement session={session} layout={layout} version={layoutVersion} onSaved={onLayoutSaved}/>;
  case "calendar":return <ObservanceCalendarStudio identity={identity}/>;
  case "creative":return <><TabIntro title="Creative studio" text="Creative assets with exact, version-bound approvals. Open a section below to work with assets, revisions and approvals."/><CreativeGovernanceStudio identity={identity}/></>;
  case "social":return <><TabIntro title="Social publishing" text="Prepare and reconcile approved posts. Simulation: no provider is connected, so nothing is posted." simulation/><CampaignPublicationStudio identity={identity}/></>;
  case "email":return <><TabIntro title="Email & journeys" text="Consent-checked audiences and email journeys. Simulation: nothing is sent to customers." simulation/><SyntheticEmailStudio identity={identity}/></>;
  case "integrations":return <><IntegrationsOverview session={session}/><IntegrationGovernanceStudio identity={identity}/></>;
  case "readiness":return <CampaignReadinessBoard identity={identity} onNavigate={id=>{window.location.href="/#"+id;}} onOpenCampaign={()=>{window.location.href="/#journey";}}/>;
  case "operations":return <OperationsConsole identity={identity} onRunSelected={()=>{window.location.href="/#agent-brain";}}/>;
  case "market-intelligence":return <MarketIntelligenceStudio identity={identity}/>;
  case "knowledge":return <><KnowledgeFabricStudio identity={identity}/><MemoryGraphStudio identity={identity}/></>;
  case "performance":return <PerformanceConsole enabled={true}/>;
 }
 const classic=CLASSIC[tab.id];
 if(classic)return <section className="alpha-card">
  <h2>{tab.label}</h2>
  <p>This workspace runs in the Classic Command Center while it moves into the new shell. It covers {classic.what}.</p>
  <a href={"/#"+classic.panel} style={{display:"inline-block",padding:"10px 14px",background:"#124d83",color:"#fff",borderRadius:8,textDecoration:"none",fontWeight:700}}>Open {tab.label}</a>
 </section>;
 const pending=PENDING[tab.id];
 return <section className="alpha-card">
  <h2>{tab.label}</h2>
  <p>{pending?pending.what+".":"This workspace is being prepared."}</p>
  <p className="alpha-subtle">{pending?"Scheduled in tranche "+pending.tranche+" of the launch plan.":""}</p>
 </section>;
}
