// Blueprint: WF97
"use client";
import {useCallback,useEffect,useState} from "react";
import {usePilotMessages} from "../../lib/pilot-messages";
import {useMoney} from "../../lib/money";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {MetricStrip,PageHero,SanctuaryCard,SectionGrid,DataTable,HonestStatusBadge,EmptyState,LoadingState,ErrorBanner,FilterBar,type StatItem} from "../../components/sanctuary";
import {tableState} from "../../components/sanctuary/screen-state";
import {COORDINATION_PATH,HEALTH_LABELS,STAGE_LABELS,type CoordinationPortfolio} from "../../lib/production-pipeline";
import {AGE,DRAFT_SOURCE_LABELS,approvalHref,pctLabel,ageTone,budgetBars,cmoDashboardPath,figureBadge,formatMicros,isAvailable,trendPoints,type BudgetRow,type CmoDashboard,type Figure} from "../../lib/cmo-dashboard";

const REVIEW_LABEL:Record<string,string>={copy:"Copy awaiting review",creative:"Creative awaiting review",storyboards:"Storyboards awaiting review",drafts:"Content drafts awaiting review"};
function Badge({f}:{f:Pick<Figure<unknown>,"reviewState"|"simulated"|"source">}){
 const tr=usePilotMessages();
 return <span className={"sanc-pill "+(f.simulated?"sanc-pill-sim":"sanc-pill-neutral")} title={tr("Source")+": "+f.source}>{tr(figureBadge(f))}</span>;
}
function Bar({label,pct,tone,value}:{label:string;pct:number;tone:string;value:string}){
 return <div style={{display:"grid",gridTemplateColumns:"9rem 1fr 8rem",gap:"0.5rem",alignItems:"center"}}>
  <span>{label}</span>
  <span style={{background:"var(--surface-2,rgba(0,0,0,.06))",borderRadius:4,height:10,display:"block"}}><span style={{display:"block",height:10,borderRadius:4,width:pct+"%",background:tone}}/></span>
  <span style={{textAlign:"end"}}>{value}</span>
 </div>;
}
function BudgetCurrency({r}:{r:BudgetRow}){
 const money=useMoney();
 const tr=usePilotMessages(),b=budgetBars(r),m=(minor:number)=>money(minor,r.currency);
 return <SanctuaryCard title={r.currency} subtitle={b.utilisation===null?tr("No approved plan in this currency"):tr("Reviewed spend vs approved plan")+": "+b.utilisation+"%"}
  badge={r.labels.map(l=><span key={l} className="sanc-pill sanc-pill-warn">{tr(l)}</span>)}>
  <Bar label={tr("Approved plan")} pct={b.plan} tone="var(--tone-emerald)" value={m(r.approvedPlanMinor.value)}/>
  <Bar label={tr("Committed")} pct={b.committed} tone="var(--tone-sky,#3b82f6)" value={m(r.committedMinor.value+r.committedSimulatedMinor.value)}/>
  <Bar label={tr("Actual (reviewed)")} pct={b.actualReviewed} tone="var(--tone-violet,#7c3aed)" value={formatMicros(r.actualReviewedMicros.value,r.currency)}/>
  <Bar label={tr("Actual (unreviewed)")} pct={b.actualUnreviewed} tone="var(--tone-amber,#d97706)" value={formatMicros(r.actualUnreviewedMicros.value,r.currency)}/>
  <p className="ws-muted">
   <Badge f={r.approvedPlanMinor}/> <Badge f={r.committedMinor}/> {r.committedSimulatedMinor.value>0&&<Badge f={r.committedSimulatedMinor}/>} <Badge f={r.actualReviewedMicros}/> <Badge f={r.actualUnreviewedMicros}/> {r.actualSimulatedMicros.value!=="0"&&<Badge f={r.actualSimulatedMicros}/>}
  </p>
  <p className="ws-muted">{tr("Approved strategy tactics")}: {m(r.strategyPlannedMinor.value)}{r.strategyCapMinor.value!==null&&<> · {tr("Strategy cap")}: {m(r.strategyCapMinor.value)}</>}</p>
 </SanctuaryCard>;
}

/** Part XV (E24): campaigns whose production is stuck or whose hand-off failed, with the next action. */
function StuckProduction({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages();
 const [p,setP]=useState<CoordinationPortfolio|null>(null),[err,setErr]=useState<string|null>(null);
 useEffect(()=>{if(can(session,"campaign:view"))void apiJson<CoordinationPortfolio>(COORDINATION_PATH).then(setP).catch(e=>setErr(e instanceof Error?e.message:String(e)));},[session]);
 if(!can(session,"campaign:view"))return null;
 return <SanctuaryCard title={tr("Production needing attention")} subtitle={p?tr("Active campaigns checked")+": "+p.checked:undefined} actions={<a href="/app/campaigns">{tr("Open campaigns")}</a>}>
  {err?<ErrorBanner message={err}/>:!p?<LoadingState/>:!p.campaigns.length?<EmptyState title={tr("All active campaigns are on track.")}/>:
   <ul>{p.campaigns.map(c=>c.issues.map(i=><li key={c.campaignId+i.stage}><strong>{c.name}</strong> · {tr(STAGE_LABELS[i.stage])}: {tr(HEALTH_LABELS[i.health])} — {i.reason}{i.action?". "+i.action:""}</li>))}</ul>}
 </SanctuaryCard>;
}

export default function CmoDashboardScreen({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages();
 const [filters,setFilters]=useState<{from?:string;to?:string}>({});
 const [data,setData]=useState<CmoDashboard|null>(null),[error,setError]=useState<string|null>(null),[busy,setBusy]=useState(false);
 const load=useCallback(async()=>{setBusy(true);setError(null);try{setData(await apiJson<CmoDashboard>(cmoDashboardPath(filters)));}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}},[filters]);
 useEffect(()=>{void load();},[load]);
 if(!can(session,"dashboard:view"))return <EmptyState title={tr("Dashboard access required.")}/>;
 const hero=<PageHero title={tr("CMO command dashboard")} subtitle={tr("Budget, results, approvals, production and AI cost in one view. Every figure shows its source and review state; simulated figures are labelled.")}/>;
 if(!data)return <>{hero}{error?<ErrorBanner message={error} onRetry={()=>void load()}/>:<LoadingState/>}</>;
 /** The tables read the same fetch the screen does: busy while it runs, failed when it failed. */
 const tableSt=tableState({loading:busy,error,data,retry:()=>void load()});
 const approvalsWaiting=data.approvals.value.reduce((s,r)=>s+r.total,0),overdue=data.approvals.value.reduce((s,r)=>s+(r.bands[AGE[2]]??0),0);
 const waitingReview=data.production.awaitingReview.reduce((s,r)=>s+r.value,0);
 const trend=isAvailable(data.pipeline)?data.pipeline.trend.value:[];
 const channels=isAvailable(data.channels)?data.channels.value:[];
 const kpis:StatItem[]=[
  {id:"leads",label:tr("Leads"),value:trend.reduce((s,t)=>s+t.leads,0),sub:tr("Qualified")+": "+trend.reduce((s,t)=>s+t.qualified,0),spark:trend.map(t=>t.leads),href:"/app/leads",badge:tr("Recorded")},
  {id:"customers",label:tr("Customers"),value:trend.reduce((s,t)=>s+t.customers,0),sub:tr("Opportunities")+": "+trend.reduce((s,t)=>s+t.opportunities,0),href:"/app/growth",badge:tr("Recorded")},
  {id:"approvals",label:tr("Approvals waiting"),value:approvalsWaiting,sub:tr("Over 3 days")+": "+overdue,tone:overdue?"danger":"emerald",href:data.approvals.href,badge:tr("Pending review")},
  {id:"production",label:tr("Awaiting review"),value:waitingReview,sub:tr("Copy, creative, storyboards, drafts"),href:data.production.href,badge:tr("Pending review")},
  {id:"incidents",label:tr("Open incidents"),value:data.incidents.value.open,tone:data.incidents.value.open?"danger":"emerald",href:data.incidents.href,badge:tr("Recorded")},
  ...(isAvailable(data.ai)?[{id:"ai",label:tr("AI cost (estimate)"),value:"$"+data.ai.estimatedUsd.value.toFixed(2),sub:tr("Verified billing")+": $"+data.ai.verifiedBilledUsd.value.toFixed(2),href:data.ai.href,badge:tr("Estimate")}]:[]),
 ];
 return <>
  {hero}
  <p><HonestStatusBadge kind="INTERNAL"/> <HonestStatusBadge kind="EXTERNAL_OFF"/></p>
  <FilterBar>
   <label>{tr("From")} <input type="date" value={filters.from??data.filters.from} onChange={e=>setFilters({...filters,from:e.target.value})}/></label>
   <label>{tr("To")} <input type="date" value={filters.to??data.filters.to} onChange={e=>setFilters({...filters,to:e.target.value})}/></label>
   <button type="button" className="ui-button" disabled={busy} onClick={()=>void load()}>{tr("Refresh")}</button>
  </FilterBar>
  {error&&<ErrorBanner message={error} onRetry={()=>void load()}/>}
  <MetricStrip items={kpis} ariaLabel={tr("CMO key figures")}/>
  <SanctuaryCard title={tr("Budget vs plan vs actual")} subtitle={isAvailable(data.budget)?tr(data.budget.currencyNote):tr(data.budget.reason)} actions={<a href="/app/budget">{tr("Open plans & budget")}</a>}>
   {isAvailable(data.budget)?(data.budget.rows.length?<SectionGrid columns="2">{data.budget.rows.map(r=><BudgetCurrency key={r.currency} r={r}/>)}</SectionGrid>:<EmptyState title={tr("No approved budget, commitments or spend in this period.")}/>):null}
   {isAvailable(data.budget)&&data.budget.truncated&&<p className="ws-muted">{tr("Spend list truncated at 50,000 observations.")}</p>}
  </SanctuaryCard>
  <SectionGrid columns="2">
   <SanctuaryCard title={tr("Results by channel")} badge={isAvailable(data.channels)?<Badge f={data.channels}/>:null} actions={<a href="/app/growth">{tr("Open tracking & revenue")}</a>}>
    {isAvailable(data.channels)?<DataTable {...tableSt} rows={channels} rowKey={r=>r.channel} emptyTitle={tr("No tracked results yet.")} columns={[
     {key:"c",header:tr("Channel"),render:r=>r.channel},{key:"p",header:tr("Publications"),align:"end",render:r=>r.publications},
     {key:"v",header:tr("Link visits"),align:"end",render:r=>r.visits},{key:"l",header:tr("Leads"),align:"end",render:r=>r.leads+(r.simulatedLeads?" (+"+r.simulatedLeads+" "+tr("simulated")+")":"")},
     {key:"q",header:tr("Qualified"),align:"end",render:r=>r.qualified},{key:"o",header:tr("Opportunities"),align:"end",render:r=>r.opportunities},{key:"w",header:tr("Customers"),align:"end",render:r=>r.customers}]}/>
     :<p className="ws-muted">{tr(data.channels.reason)}</p>}
   </SanctuaryCard>
   <SanctuaryCard title={tr("Leads and pipeline trend")} badge={isAvailable(data.pipeline)?<Badge f={data.pipeline.trend}/>:null} actions={<a href="/app/leads">{tr("Open leads")}</a>}>
    {isAvailable(data.pipeline)?<svg viewBox="-4 -4 248 68" width="100%" height="90" role="img" aria-label={tr("Weekly leads")}>
     <polyline points={trendPoints(trend.map(t=>t.leads))} fill="none" stroke="var(--tone-emerald)" strokeWidth={2}/>
     <polyline points={trendPoints(trend.map(t=>t.qualified))} fill="none" stroke="var(--tone-violet,#7c3aed)" strokeWidth={2} strokeDasharray="4 3"/>
    </svg>:<p className="ws-muted">{tr(data.pipeline.reason)}</p>}
    {isAvailable(data.pipeline)&&<p className="ws-muted">{tr("Solid: leads · dashed: qualified, per week")}</p>}
   </SanctuaryCard>
   <SanctuaryCard title={tr("Approvals waiting")} badge={<Badge f={data.approvals}/>} actions={<a href={data.approvals.href}>{tr("Open approvals")}</a>}>
    <DataTable {...tableSt} rows={data.approvals.value} rowKey={r=>r.objectType} emptyTitle={tr("Nothing waiting for approval.")} columns={[
     {key:"t",header:tr("Type"),render:r=><a href={approvalHref(r)}>{r.objectType}</a>},
     ...AGE.map(a=>({key:a,header:tr(a),align:"end" as const,render:(r:typeof data.approvals.value[number])=>r.bands[a]??0})),
     {key:"m",header:tr("Mine to decide"),align:"end",render:r=>r.actionableByMe},
     {key:"o",header:tr("Oldest"),align:"end",render:r=><span className={"sanc-pill sanc-pill-"+ageTone(r.oldestHours)}>{r.oldestHours}h</span>}]}/>
    {data.approvals.truncated&&<p className="ws-muted">{tr("Showing the first pages of the inbox only.")}</p>}
   </SanctuaryCard>
   <StuckProduction session={session}/>
   <SanctuaryCard title={tr("Production status")} actions={<a href={data.production.href}>{tr("Open campaigns")}</a>}>
    <DataTable {...tableSt} rows={data.production.campaignsByPhase.value} rowKey={r=>r.status} emptyTitle={tr("No campaigns yet.")} columns={[
     {key:"s",header:tr("Campaign phase"),render:r=>r.status},{key:"n",header:tr("Campaigns"),align:"end",render:r=>r.count}]}/>
    <ul>{data.production.awaitingReview.map(r=><li key={r.kind}><a href={r.href}>{tr(REVIEW_LABEL[r.kind]??r.kind)}</a> — {r.value} <Badge f={r}/></li>)}</ul>
   </SanctuaryCard>
   <SanctuaryCard title={tr("AI usage and cost")} actions={<a href="/app/workforce">{tr("Open AI workforce")}</a>}>
    {isAvailable(data.ai)?<>
     <p>{tr("Estimated")}: ${data.ai.estimatedUsd.value.toFixed(2)} <Badge f={data.ai.estimatedUsd}/> · {tr("Verified billing")}: ${data.ai.verifiedBilledUsd.value.toFixed(2)} <Badge f={data.ai.verifiedBilledUsd}/></p>
     {data.ai.monthlyBudget.value?<Bar label={tr("Monthly AI budget")} pct={Math.min(100,Number(data.ai.monthlyBudget.value.limitMicros)>0?Math.round(Number(data.ai.monthlyBudget.value.spentMicros)/Number(data.ai.monthlyBudget.value.limitMicros)*100):0)} tone="var(--tone-emerald)"
      value={formatMicros(data.ai.monthlyBudget.value.spentMicros,"USD")+" / "+formatMicros(data.ai.monthlyBudget.value.limitMicros,"USD")}/>:<p className="ws-muted">{tr("No AI budget configured")}</p>}
    </>:<p className="ws-muted">{tr(data.ai.reason)}</p>}
   </SanctuaryCard>
   {data.aiQuality&&<SanctuaryCard title={tr("AI quality")} badge={<Badge f={data.aiQuality}/>} actions={<a href={data.aiQuality.href}>{tr("Open AI workforce")}</a>}>
    {!data.aiQuality.value.drafts.length?<p className="ws-muted">{tr("No drafts in this period.")}</p>:
    <table className="alpha-table"><thead><tr><th>{tr("Source")}</th><th>{tr("Kept as written")}</th><th>{tr("Edited")}</th><th>{tr("Discarded")}</th><th>{tr("Accepted")}</th></tr></thead><tbody>
     {data.aiQuality.value.drafts.map(d=><tr key={d.source}><td>{tr(DRAFT_SOURCE_LABELS[d.source]??d.source)}</td><td>{d.keptAsWritten}</td><td>{d.edited}</td><td>{d.discarded}</td><td>{pctLabel(d.acceptanceRate)}</td></tr>)}</tbody></table>}
    <p>{tr("Brain runs completed")}: {data.aiQuality.value.runs.completed} · {tr("needed a person")}: {data.aiQuality.value.runs.needsPerson} · {tr("success")}: {pctLabel(data.aiQuality.value.runs.successRate)}</p>
    {data.aiQuality.note&&<p className="ws-muted">{tr(data.aiQuality.note)}</p>}
   </SanctuaryCard>}
   <SanctuaryCard title={tr("Incidents")} badge={<Badge f={data.incidents}/>} actions={<a href={data.incidents.href}>{tr("Open operations")}</a>}>
    <p>{tr("Open incidents")}: {data.incidents.value.open}</p>
   </SanctuaryCard>
  </SectionGrid>
 </>;
}
