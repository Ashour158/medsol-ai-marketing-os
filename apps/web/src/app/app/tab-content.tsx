"use client";
import type {TabLayout,VisibleTab} from "@medsol/contracts";
import {IntegrationsOverview} from "../../features/settings";
import type {ResolvedSession} from "../../lib/workspace-shell";
import ObservanceCalendarStudio from "../observance-calendar-studio";
import CreativeGovernanceStudio from "../creative-governance-studio";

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
const NATIVE_WORKSPACES:Readonly<Record<string,string>>={
 portfolio:"campaigns",journey:"journey",creative:"creative",social:"social",email:"email",
 "agent-brain":"agents","workflow-studio":"workflows","moments-calendar":"calendar",
 approvals:"approvals",strategy:"strategy",performance:"performance","readiness-board":"readiness",
 operations:"operations",integrations:"integrations"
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
  case "creative":return <><TabIntro title="Creative studio" text="Creative assets with exact, version-bound approvals. Open a section below to work with assets, revisions and approvals."/><CreativeGovernanceStudio identity={identity} managed/><div style={{marginTop:16}}><RepurposingBoard session={session}/></div></>;
  case "email":return <><TabIntro title="Email & journeys" text="Consent-checked audiences and email journeys. Simulation: nothing is sent to customers." simulation/><SyntheticEmailStudio identity={identity}/><div style={{marginTop:16}}><EducationJourneys session={session}/></div><div style={{marginTop:16}}><LoyaltyLedger session={session}/></div></>;
  case "integrations":return <><IntegrationsOverview session={session}/><div style={{margin:"16px 0"}}><ConnectionsCenter session={session}/></div><IntegrationGovernanceStudio identity={identity}/></>;
  case "readiness":return <CampaignReadinessBoard identity={identity} onNavigate={id=>{window.location.assign("/app/"+(NATIVE_WORKSPACES[id]??"journey"));}} onOpenCampaign={id=>{window.location.assign("/app/journey?campaign="+encodeURIComponent(id));}}/>;
  case "operations":return <OperationsConsole identity={identity} onRunSelected={id=>{window.location.assign("/app/agents?run="+encodeURIComponent(id));}}/>;
  case "market-intelligence":return <MarketIntelligenceStudio identity={identity}/>;
  case "knowledge":return <><div style={{marginBottom:16}}><KnowledgeDocuments session={session}/><DocumentVault session={session}/><KnowledgeConflicts session={session}/></div><KnowledgeFabricStudio identity={identity}/><MemoryGraphStudio identity={identity}/></>;
  case "performance":return <PerformanceConsole enabled={true}/>;
 }
 return <section className="ui-card"><h2>{tab.label}</h2><p className="ui-empty">This workspace is being prepared.</p></section>;
}
