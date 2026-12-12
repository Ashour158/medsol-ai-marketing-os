// Blueprint: E21/WF95
"use client";
import {useEffect,useState} from "react";
import {SanctuaryCard,DataTable,HonestStatusBadge,ErrorBanner,LoadingState,InlineNotice} from "../../components/sanctuary";
import {usePilotMessages} from "../../lib/pilot-messages";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {briefTotals,cplText,rowLabel,spendText,type RevenueBrief,type RevenueRow} from "../../lib/revenue-brief";

/** v2.7 Part XIII WF95 revenue brief card for Home / Dashboards. Reviewed figures drive cost per lead; others are labelled. */
export default function RevenueBriefCard({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages(),allowed=can(session,"analytics:view");
 const [brief,setBrief]=useState<RevenueBrief|null>(null),[error,setError]=useState<string|null>(null);
 const load=()=>{setError(null);apiJson<RevenueBrief>("growth/revenue-brief").then(setBrief,(e:Error)=>setError(e.message));};
 useEffect(()=>{if(allowed)load();},[allowed]);
 if(!allowed)return null;
 const totals=brief?briefTotals(brief.rows):null;
 return <SanctuaryCard title={tr("Revenue")} subtitle={brief?tr("Last 30 days"):undefined} badge={<HonestStatusBadge kind="EXTERNAL_OFF"/>}>
  {error&&<ErrorBanner message={error} onRetry={load}/>}
  {!brief&&!error&&<LoadingState/>}
  {brief&&totals&&<>
   <p>{totals.visits} {tr("link visits")} · {totals.leads} {tr("leads")} · {totals.qualified} {tr("qualified")} · {totals.customers} {tr("customers")}</p>
   <DataTable<RevenueRow> status="ready" rows={brief.rows} rowKey={r=>r.key} emptyTitle={tr("No tracking links yet")} columns={[
    {key:"source",header:tr("Campaign or source"),render:r=>r.level==="CAMPAIGN"?<strong>{rowLabel(r)}</strong>:rowLabel(r)},
    {key:"spend",header:tr("Spend"),render:r=>r.level==="CAMPAIGN"||r.spend.length?spendText(r.spend):"—"},
    {key:"visits",header:tr("Visits"),align:"end",render:r=>r.visits},
    {key:"leads",header:tr("Leads"),align:"end",render:r=>r.leads+(r.simulatedLeads?" (+"+r.simulatedLeads+" "+tr("simulated")+")":"")},
    {key:"qualified",header:tr("Qualified"),align:"end",render:r=>r.qualified},
    {key:"opps",header:tr("Opportunities"),align:"end",render:r=>r.opportunities},
    {key:"customers",header:tr("Customers"),align:"end",render:r=>r.customers},
    {key:"cpl",header:tr("Cost per lead"),render:r=>cplText(r)},
    {key:"next",header:tr("Next spend"),render:r=>r.nextSpendSuggestion??"—"},
   ]}/>
   {brief.attribution&&<InlineNotice message={tr("Leads are credited by the attribution rule:")+" "+brief.attribution.label+" ("+tr("change it in Settings → Growth")+")."}/>}
   <InlineNotice message={tr("Booked calls are not tracked yet; opportunities are leads that reached the opportunity stage.")}/>
   <InlineNotice message={tr("Currencies are never converted. Unreviewed and simulated figures are labelled and excluded from cost per lead.")}/>
   {!brief.nextSpend.available&&<InlineNotice message={tr("No budget rule is connected, so there is no next-spend suggestion.")}/>}
  </>}
 </SanctuaryCard>;
}
