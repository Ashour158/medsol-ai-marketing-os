"use client";
import type {TabLayout,VisibleTab} from "@medsol/contracts";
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
 dashboards:{tranche:"C2 (Day 2)",what:"Executive, campaign, approvals, workload and AI-usage dashboards"},
 users:{tranche:"C1 (Day 1)",what:"User invitations, role assignment and custom roles"},
 rules:{tranche:"C1 (Day 1)",what:"Approval rules by budget, risk, channel, country and regulated claims"},
 settings:{tranche:"C3 (Day 3)",what:"Organization, brand, AI, approval, notification and safety settings"},
 audit:{tranche:"C3 (Day 3)",what:"Searchable audit trail with CSV export"},
 inbox:{tranche:"K2 (Day 2)",what:"Notification inbox, preferences and alerts"},
 reports:{tranche:"K2 (Day 2)",what:"Report catalog, exports and scheduled reports"},
 tasks:{tranche:"E37 (after launch core)",what:"Team requests, tasks, assignments and SLAs"},
 budget:{tranche:"E38 (after launch core)",what:"Marketing plans, budgets and spend tracking"}
};
export default function TabContent({tab,session,layout,layoutVersion,onLayoutSaved}:Props){
 const identity={userId:session.userId,organizationId:session.organizationId,email:session.email,role:session.role};
 const Feature=FEATURE_TABS[tab.id];
 if(Feature)return <Feature session={session}/>;
 switch(tab.id){
  case "home":return <HomeTab session={session} layout={layout}/>;
  case "tab-management":return <TabManagement session={session} layout={layout} version={layoutVersion} onSaved={onLayoutSaved}/>;
  case "calendar":return <ObservanceCalendarStudio identity={identity}/>;
  case "creative":return <CreativeGovernanceStudio identity={identity}/>;
  case "social":return <CampaignPublicationStudio identity={identity}/>;
  case "email":return <SyntheticEmailStudio identity={identity}/>;
  case "integrations":return <IntegrationGovernanceStudio identity={identity}/>;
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
