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
import KnowledgeDocuments from "../../features/knowledge-docs/KnowledgeDocuments";
import ConnectionsCenter from "../../features/integrations/ConnectionsCenter";
import EducationJourneys from "../../features/education/EducationJourneys";
import DocumentVault from "../../features/knowledge/DocumentVault";
import KnowledgeConflicts from "../../features/knowledge-docs/KnowledgeConflicts";
import RepurposingBoard from "../../features/repurposing/RepurposingBoard";
import LoyaltyLedger from "../../features/loyalty/LoyaltyLedger";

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
/** Tabs registered in workspace-tabs.ts whose screen has not landed yet. */
const PENDING:Record<string,{tranche:string;what:string}>={};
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
  case "creative":return <><TabIntro title="Creative studio" text="Creative assets with exact, version-bound approvals. Open a section below to work with assets, revisions and approvals."/><CreativeGovernanceStudio identity={identity}/><div style={{marginTop:16}}><RepurposingBoard session={session}/></div></>;
  case "social":return <><TabIntro title="Social publishing" text="Prepare and reconcile approved posts. Simulation: no provider is connected, so nothing is posted." simulation/><CampaignPublicationStudio identity={identity}/></>;
  case "email":return <><TabIntro title="Email & journeys" text="Consent-checked audiences and email journeys. Simulation: nothing is sent to customers." simulation/><SyntheticEmailStudio identity={identity}/><div style={{marginTop:16}}><EducationJourneys session={session}/></div><div style={{marginTop:16}}><LoyaltyLedger session={session}/></div></>;
  case "integrations":return <><IntegrationsOverview session={session}/><div style={{margin:"16px 0"}}><ConnectionsCenter session={session}/></div><IntegrationGovernanceStudio identity={identity}/></>;
  case "readiness":return <CampaignReadinessBoard identity={identity} onNavigate={id=>{window.location.href="/#"+id;}} onOpenCampaign={()=>{window.location.href="/#journey";}}/>;
  case "operations":return <OperationsConsole identity={identity} onRunSelected={()=>{window.location.href="/#agent-brain";}}/>;
  case "market-intelligence":return <MarketIntelligenceStudio identity={identity}/>;
  case "knowledge":return <><div style={{marginBottom:16}}><KnowledgeDocuments session={session}/><DocumentVault session={session}/><KnowledgeConflicts session={session}/></div><KnowledgeFabricStudio identity={identity}/><MemoryGraphStudio identity={identity}/></>;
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
