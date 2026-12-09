"use client";
import {ACCEPTANCE_RECORDS,LAUNCH_DECISIONS,PILOT_CRITICAL,goNoGo,type TabLayout,type VisibleTab} from "@medsol/contracts";
import {EmptyState,MetricStrip,PageHero,SanctuaryCard,SectionGrid,StatusPill} from "../../components/sanctuary";
import {usePilotMessages} from "../../lib/pilot-messages";
import type {ResolvedSession} from "../../lib/workspace-shell";
import CreativeWorkspace from "../../features/repurposing/CreativeWorkspace";
import EmailWorkspace from "../../features/education/EmailWorkspace";
import IntegrationsWorkspace from "../../features/integrations/IntegrationsWorkspace";
import ReadinessWorkspace from "../../features/approvals/ReadinessWorkspace";
import OperationsWorkspace from "../../features/quality/OperationsWorkspace";
import MarketIntelligenceWorkspace from "../../features/trends/MarketIntelligenceWorkspace";
import KnowledgeWorkspace from "../../features/knowledge/KnowledgeWorkspace";
import PerformanceWorkspace from "../../features/reports/PerformanceWorkspace";
import HomeTab from "./home-tab";
import TabManagement from "./tab-management";
import {FEATURE_TABS} from "./feature-tabs";

type Props={tab:VisibleTab;session:ResolvedSession;layout:TabLayout;layoutVersion:number;pinnedSections:readonly string[];onLayoutSaved:()=>void};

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
    tone:c.ok?"emerald":"coral",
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

export default function TabContent({tab,session,layout,layoutVersion,pinnedSections,onLayoutSaved}:Props){
 const tr=usePilotMessages();
 const Feature=FEATURE_TABS[tab.id];
 if(Feature)return <Feature session={session}/>;
 switch(tab.id){
  case "home":return <HomeTab session={session} layout={layout} pinnedSections={pinnedSections}/>;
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
 return <section className="ui-card"><h2>{tab.label}</h2><EmptyState title={tr("Unavailable")}/></section>;
}
