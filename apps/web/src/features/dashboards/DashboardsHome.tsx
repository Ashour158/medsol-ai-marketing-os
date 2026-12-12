"use client";
import {usePilotLanguage,usePilotMessages} from "../../lib/pilot-messages";
import {friendlyError} from "../../lib/k6";
import {useEffect,useState,type CSSProperties} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {ActionDrawer,EmptyState,ErrorBanner,PageHero} from "../../components/sanctuary";
import RecordSummary from "../shared/RecordSummary";
import {previewLabel} from "../../lib/structured-form";
import {formatMicros, percentOf, portfolioReturn, type PortfolioResultRow} from "../../lib/ui-format";
import {useMoney} from "../../lib/money";
import {DASHBOARD_VIEWS,approvalHealthPercent,chartRows,executiveSnapshot,phaseFunnel,reorder,sortRows,utilizationBands,validLayout,type Widget,type DashboardValue} from "../../lib/dashboards";
import {connectorState,STATE_LABEL,type LiveConnectorsResponse} from "../../lib/live-connectors";
import {formatDuration,onTimeLabel,type AgentSlaRow} from "../../lib/organization";
import {BarChart,LineChart,RingGauge,Sparkline,StackedBudgetBar} from "./charts";

type HiddenWidget={id:string;hidden:true;size?:Widget["size"]};
type Layout={dashboardId:string;title:string|null;shared:boolean;version:number;widgets:(Widget|HiddenWidget)[]};
type Payload={organizationId:string;asOf:string;widgets:Record<string,DashboardValue>;tasksSource?:string};
type CurrencyBudget={currency:string;plannedMinor:number;committedMinor:number;actualMinor:number};
type CurrencyResults={currency:string;spendMicros:string|null;revenueMicros:string|null;returnOnSpend:number|null};
type PortfolioCampaign=PortfolioResultRow&{id?:string;name?:string;status?:string;budget?:{currency:string;plannedMinor:number;committedMinor:number;actualMinor:number}|null};
type Portfolio={campaigns:PortfolioCampaign[];budgetsByCurrency?:CurrencyBudget[];resultsByCurrency?:CurrencyResults[];totals:CurrencyBudget|null;mixedBudgetCurrencies:boolean};
type SlaPayload={currency:string;days:number;targetMinutes:number;agents:(AgentSlaRow&{name:string|null})[];budget:{limitMicros?:string;reservedMicros?:string;spentMicros?:string;enabled?:false}|null};

const summaryFields=new Set(["campaigns","approvals","incidents","notifications"]);

function Table({value}:{value:unknown}){
 const tr=usePilotMessages();
 const [sort,setSort]=useState(""),[desc,setDesc]=useState(false);
 const rows=Array.isArray(value)?value.filter((v):v is Record<string,unknown>=>!!v&&typeof v==="object"&&!Array.isArray(v)):[];
 const keys=[...new Set(rows.flatMap(r=>Object.keys(r)))];
 return rows.length?<div className="ui-table-wrap"><table><thead><tr>{keys.map(k=><th key={k}><button type="button" style={{border:0,background:"transparent",padding:0,minHeight:"auto",fontWeight:700}} onClick={()=>{setDesc(sort===k?!desc:false);setSort(k);}}>{previewLabel(k)}{sort===k?(desc?" ↓":" ↑"):""}</button></th>)}</tr></thead><tbody>{sortRows(rows,sort,desc).map((r,i)=><tr key={i}>{keys.map(k=><td key={k}><RecordSummary value={r[k]}/></td>)}</tr>)}</tbody></table></div>:<p className="alpha-subtle">{tr("No records in this period.")}</p>;
}

function WidgetCard({w,d}:{w:Widget;d:DashboardValue|undefined}){
 const tr=usePilotMessages(),title=tr(w.title);
 return <article className="alpha-card" style={{margin:0,...(w.size==="wide"?{gridColumn:"1 / -1"}:{})}}>
  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,marginBlockEnd:10}}>
   <h3 style={{margin:0,fontSize:"1rem"}}>{title}</h3>
   {d?.simulated&&<span className="sanc-step-tag sanc-pill-slate">{tr("Simulated")}</span>}
  </div>
  {!d?<p className="alpha-subtle">{tr(w.field.startsWith("kpi-")?"You lack access to this source":"Unavailable")}</p>:<>
   {w.type==="bar"?<BarChart title={title} rows={chartRows(d.value)}/>
    :w.type==="line"?<LineChart title={title} rows={chartRows(d.value)}/>
    :w.type==="table"||w.type==="list"?<Table value={d.value}/>
    :<div className="sanc-kpi-grid">{Object.entries((d.value??{}) as Record<string,unknown>).map(([k,v])=><div key={k} className="alpha-stat"><span>{tr(previewLabel(k))}</span><strong style={{fontSize:"1.2rem"}}><RecordSummary value={v}/></strong></div>)}</div>}
   {d.truncated&&<p className="ui-hint">{tr("Bounded result")}</p>}
  </>}
 </article>;
}

export default function DashboardsHome({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages(),ar=usePilotLanguage()==="ar";
 const [tab,setTab]=useState("executive"),[from,setFrom]=useState(""),[to,setTo]=useState(""),[brand,setBrand]=useState("");
 const [catalog,setCatalog]=useState<Omit<Widget,"id">[]>([]),[layouts,setLayouts]=useState<Layout[]>([]),[widgets,setWidgets]=useState<Widget[]>([]);
 const storedLayout=layouts.find(l=>l.dashboardId===tab&&!l.shared)??layouts.find(l=>l.dashboardId===tab&&l.shared);
 const hasHidden=storedLayout?.widgets.some(w=>"hidden" in w)??false;
 const [data,setData]=useState<Record<string,Payload>>({}),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const [custom,setCustom]=useState(false),[add,setAdd]=useState(""),[revision,setRevision]=useState(0),[title,setTitle]=useState("");
 const [brands,setBrands]=useState<{id:string;name:string}[]>([]);
 const [portfolio,setPortfolio]=useState<Portfolio|null>(null);
 const [connectors,setConnectors]=useState<LiveConnectorsResponse|null>(null);
 const [sla,setSla]=useState<SlaPayload|null>(null);

 const allowed=can(session,"dashboard:view");
 const budget=can(session,"budget:view");
 const manage=can(session,"dashboard:manage");
 const canCampaigns=can(session,"campaign:view");
 const canReports=can(session,"reports:view");
 const canWorkforce=can(session,"workforce:view");
 const canIntegrations=can(session,"integrations:view");

 useEffect(()=>{setBrands([]);setBrand("");},[session.organizationId,session.userId]);
 useEffect(()=>{
  let live=true;setData({});setLayouts([]);setCatalog([]);setError("");
  if(allowed)apiJson<{catalog:Omit<Widget,"id">[];layouts:Layout[];brands?:{id:string;name:string}[]}>("dashboards/layouts")
   .then(r=>{if(live){setCatalog(r.catalog);setLayouts(r.layouts);setBrands(r.brands??[]);}})
   .catch(e=>{if(live)setError(friendlyError(e));});
  return()=>{live=false;};
 },[session.organizationId,session.userId,allowed,revision]);

 useEffect(()=>{
  if(!allowed)return;
  let live=true;
  if(canCampaigns&&(tab==="executive"||tab==="campaigns"||tab==="budget")){
   apiJson<Portfolio>("campaigns/portfolio").then(p=>{if(live)setPortfolio(p);}).catch(()=>undefined);
  }
  if(canIntegrations&&tab==="channels"){
   apiJson<LiveConnectorsResponse>("integrations/live-connectors").then(c=>{if(live)setConnectors(c);}).catch(()=>undefined);
  }
  if(canWorkforce&&tab==="ai-usage"){
   apiJson<SlaPayload>("agents/sla?days=30").then(s=>{if(live)setSla(s);}).catch(()=>undefined);
  }
  return()=>{live=false;};
 },[allowed,canCampaigns,canIntegrations,canWorkforce,tab,revision,session.organizationId]);

 useEffect(()=>{
  const own=layouts.find(l=>l.dashboardId===tab&&!l.shared),shared=layouts.find(l=>l.dashboardId===tab&&l.shared);
  setTitle(own?.title??shared?.title??"");
  const view=DASHBOARD_VIEWS.find(v=>v.id===tab);
  const src=view?.apiSource??tab;
  const fallback=src?catalog.filter(w=>w.source===src&&!(src==="custom-kpis"&&w.field.startsWith("kpi-"))).map((w,i)=>({...w,id:"default-"+i})):[];
  setWidgets((own?.widgets??shared?.widgets??fallback).filter((w):w is Widget=>!("hidden" in w)));
 },[tab,catalog,layouts,budget]);

 useEffect(()=>{
  let live=true;if(!allowed)return;
  const params=new URLSearchParams();
  if(from)params.set("from",from);if(to)params.set("to",to);if(brand)params.set("brandId",brand);
  const view=DASHBOARD_VIEWS.find(v=>v.id===tab);
  const baseSources=view?.apiSource?[view.apiSource]:tab==="channels"?["executive"]:[];
  const sources=[...new Set([...baseSources,...widgets.map(w=>w.source)])].filter(s=>s!=="ai-usage"||budget);
  if(!sources.length){setData({});setBusy(false);return;}
  setBusy(true);setError("");
  Promise.all(sources.map(async s=>[s,await apiJson<Payload>("dashboards/"+s+(params.size?"?"+params.toString():""))] as const))
   .then(entries=>{if(live)setData(Object.fromEntries(entries));})
   .catch(e=>{if(live)setError(friendlyError(e));})
   .finally(()=>{if(live)setBusy(false);});
  return()=>{live=false;};
 },[session.organizationId,session.userId,allowed,budget,tab,from,to,brand,widgets,revision]);

 async function save(shared:boolean){
  setError("");
  try{
   if(hasHidden||!validLayout(widgets,catalog))throw Error("Invalid layout");
   const layout=layouts.find(row=>row.dashboardId===tab&&row.shared===shared);
   await apiJson("dashboards/layouts"+(shared?"/shared":""),{method:"POST",body:{
    dashboardId:tab,widgets,expectedVersion:layout?.version??0,...(tab.startsWith("custom-")?{title}:{}),
   }});
   setCustom(false);setRevision(v=>v+1);
  }catch(e){setError(friendlyError(e));}
 }

 const visibleViews=DASHBOARD_VIEWS.filter(v=>{
  if(v.id==="ai-usage")return budget;
  if(v.id==="custom-kpis")return canReports;
  if(v.id==="budget")return canCampaigns||budget;
  if(v.id==="channels")return canIntegrations||allowed;
  return true;
 });
 const visibleWidgets=tab==="executive"&&!custom&&!layouts.some(l=>l.dashboardId===tab)
  ?widgets.filter(w=>!summaryFields.has(w.field)):tab==="budget"||tab==="channels"?[]:widgets;
 const named=layouts.filter(l=>l.title).filter((l,i,all)=>all.findIndex(o=>o.dashboardId===l.dashboardId)===i);

 if(!allowed)return <section className="alpha-card"><p>{tr("Dashboard viewing permission required.")}</p></section>;

 return <div className="ui-page">
  <PageHero
   title={tr("Dashboards")}
   tone="emerald"
   actions={<>
    <button type="button" className="ui-btn" onClick={()=>setRevision(r=>r+1)}>{tr("Refresh")}</button>
    <button type="button" className="ui-btn" aria-expanded={custom} disabled={hasHidden||tab.startsWith("custom-")&&!manage} onClick={()=>setCustom(v=>!v)}>{tr("Customize")}</button>
    {manage&&<button type="button" className="ui-btn ui-btn-primary" onClick={()=>{setTab("custom-"+crypto.randomUUID());setCustom(true);}}>{tr("New dashboard")}</button>}
   </>}
  />

  <nav className="sanc-dash-nav" aria-label={tr("Dashboard views")}>
   {visibleViews.map(v=><button key={v.id} type="button" className="sanc-dash-tab" aria-pressed={tab===v.id} onClick={()=>{setTab(v.id);setCustom(false);}}>
    <span className={"sanc-journey-dot sanc-tone-"+v.tone} aria-hidden="true"/>
    <span>{ar?v.labelAr:v.label}</span>
   </button>)}
   {named.map(l=><button key={l.dashboardId} type="button" className="sanc-dash-tab" aria-pressed={tab===l.dashboardId} onClick={()=>{setTab(l.dashboardId);setCustom(false);}}>{l.title}</button>)}
  </nav>

  <div className="sanc-filter-bar">
   <div className="sanc-filter-fields">
    <label>{tr("From")}<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label>
    <label>{tr("To")}<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label>
    <label>{tr("Brand")}<select value={brand} onChange={e=>setBrand(e.target.value)}>
     <option value="">{tr("All brands")}</option>
     {brands.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}
    </select></label>
   </div>
   {data[tab]&&<span className="alpha-subtle">{tr("As of")} {new Date(data[tab]!.asOf).toLocaleTimeString()}</span>}
  </div>

  {error&&<ErrorBanner message={error} onRetry={()=>setRevision(r=>r+1)} retryLabel={tr("Refresh")}/>}
  {busy&&<div className="ui-skeleton-grid" role="status" aria-label={tr("Loading dashboard")}><div/><div/><div/></div>}

  <ActionDrawer open={custom} onClose={()=>setCustom(false)} title={tr("Layout editor")} tone="emerald">
   <div className="ui-form-grid">
    {tab.startsWith("custom-")&&<label>{tr("Dashboard name")}<input value={title} maxLength={100} onChange={e=>setTitle(e.target.value)}/></label>}
    <label>{tr("Add widget")}<select aria-label={tr("Add widget")} value={add} onChange={e=>setAdd(e.target.value)}>
     <option value="">{tr("Select widget")}</option>
     {catalog.filter(w=>budget||w.source!=="ai-usage"&&w.field!=="cost").map(w=><option key={w.source+":"+w.field} value={w.source+":"+w.field}>{tr(w.title)}</option>)}
    </select></label>
    <div className="ui-form-end">
     <button type="button" className="ui-btn" disabled={!add||widgets.length>=24} onClick={()=>{const w=catalog.find(x=>x.source+":"+x.field===add);if(w)setWidgets(old=>[...old,{...w,id:crypto.randomUUID()}]);}}>{tr("Add")}</button>
     <button type="button" className="ui-btn ui-btn-primary" disabled={tab.startsWith("custom-")&&title.trim().length<3} onClick={()=>void save(false)}>{tr("Save my layout")}</button>
     {manage&&<button type="button" className="ui-btn" disabled={tab.startsWith("custom-")&&title.trim().length<3} onClick={()=>void save(true)}>{tr("Save tenant default")}</button>}
    </div>
   </div>
   <ol className="sanc-entity-list">{widgets.map((w,i)=><li key={w.id} className="sanc-entity-row">
    <span style={{flex:1}}>{tr(w.title)}</span>
    <div style={{display:"flex",alignItems:"center",gap:6,flexWrap:"wrap"}}>
     <label>{tr("Widget size")}<select value={w.size??"standard"} onChange={e=>{
      const size=e.target.value==="wide"?"wide":"standard";
      setWidgets(old=>old.map(widget=>widget.id===w.id?{...widget,size}:widget));
     }}>
      <option value="standard">{tr("Standard width")}</option>
      <option value="wide">{tr("Full width")}</option>
     </select></label>
     <button type="button" className="ui-btn" onClick={()=>setWidgets(old=>reorder(old,i,-1))} disabled={i===0}>{tr("Up")}</button>
     <button type="button" className="ui-btn" onClick={()=>setWidgets(old=>reorder(old,i,1))} disabled={i===widgets.length-1}>{tr("Down")}</button>
     <button type="button" className="ui-btn ui-btn-danger" onClick={()=>setWidgets(old=>old.filter(v=>v.id!==w.id))}>{tr("Remove")}</button>
    </div>
   </li>)}</ol>
  </ActionDrawer>

  {tab==="executive"&&data.executive&&<ExecutivePanel widgets={data.executive.widgets} portfolio={portfolio} showPortfolio={canCampaigns}/>}
  {tab==="campaigns"&&portfolio&&<CampaignsFunnelPanel portfolio={portfolio}/>}
  {tab==="budget"&&<BudgetFinancePanel portfolio={portfolio}/>}
  {tab==="ai-usage"&&sla&&<AgentSlaPanel sla={sla}/>}
  {tab==="channels"&&<ChannelsConnectorsPanel connectors={connectors} publications={data.executive?.widgets.publications}/>}

  {(visibleWidgets.length>0||hasHidden)&&<div className="sanc-split-equal">
   {(hasHidden?storedLayout!.widgets:visibleWidgets).map(w=>"hidden" in w?
    <article key={w.id} className="alpha-card" style={w.size==="wide"?{gridColumn:"1 / -1"}:undefined}>
     <p>{tr("You lack access to this source")}</p>
    </article>:<WidgetCard key={w.id} w={w} d={data[w.source]?.widgets[w.field]}/>)}
  </div>}
  {!visibleWidgets.length&&!hasHidden&&tab!=="budget"&&tab!=="channels"&&!busy&&<EmptyState title={tr("No widgets yet")} tone="emerald"/>}
 </div>;
}

function ExecutivePanel({widgets,portfolio,showPortfolio}:{widgets:Record<string,DashboardValue>;portfolio:Portfolio|null;showPortfolio:boolean}){
 const tr=usePilotMessages();
 const values=executiveSnapshot(widgets);
 const health=approvalHealthPercent(values.pending,values.overdue);
 const campaignSeries=chartRows(widgets.campaigns?.value).map(r=>r.value);
 const cards=[
  {label:tr("Campaigns"),value:values.campaigns,tone:"var(--tone-emerald)",spark:campaignSeries},
  {label:tr("Waiting approval"),value:values.pending,tone:"var(--tone-coral)"},
  {label:tr("Overdue"),value:values.overdue,tone:values.overdue&&values.overdue>0?"var(--danger)":"var(--tone-teal)"},
  {label:tr("Open incidents"),value:values.incidents,tone:"var(--tone-ochre)"},
  {label:tr("Unread inbox"),value:values.notifications,tone:"var(--tone-slate)"},
 ];
 return <>
  <div className="sanc-kpi-grid">
   {cards.map(c=><article key={c.label} className="sanc-kpi" style={{"--kpi-accent":c.tone} as CSSProperties}>
    <span className="sanc-kpi-label">{c.label}</span>
    <div className="sanc-kpi-foot">
     <span className="sanc-kpi-value">{c.value===null?tr("No data"):c.value.toLocaleString()}</span>
     {c.spark&&c.spark.length>=2&&<Sparkline values={c.spark} color={c.tone}/>}
    </div>
   </article>)}
  </div>
  <div className="sanc-split">
   {showPortfolio&&portfolio?<PortfolioMoneyCard portfolio={portfolio}/>:<section className="alpha-card" style={{margin:0}}><h3>{tr("Budget and results")}</h3><p className="alpha-subtle">{tr("Loading…")}</p></section>}
   <section className="alpha-card" style={{margin:0,display:"grid",alignContent:"center"}}>
    <RingGauge percent={health} label={tr("Approval SLA health")} sub={values.pending===null?tr("Unavailable"):`${values.overdue??0} ${tr("overdue of")} ${values.pending} ${tr("pending")}`} color={health!==null&&health<80?"var(--tone-coral)":"var(--tone-emerald)"}/>
   </section>
  </div>
 </>;
}

function PortfolioMoneyCard({portfolio}:{portfolio:Portfolio}){
 const money=useMoney();
 const tr=usePilotMessages();
 const r=portfolioReturn(portfolio.campaigns);
 const budgets=portfolio.budgetsByCurrency??(portfolio.totals?[portfolio.totals]:[]);
 const reported=portfolio.resultsByCurrency??(r.currency?[{currency:r.currency,spendMicros:r.spendMicros,revenueMicros:r.revenueMicros,returnOnSpend:r.returnOnSpend}]:[]);
 return <section className="alpha-card" style={{margin:0}}>
  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,marginBlockEnd:12,flexWrap:"wrap"}}>
   <h3 style={{margin:0}}>{tr("Budget & reviewed results")}</h3>
   <span className="sanc-step-tag sanc-pill-ochre">{tr("Original currency")}</span>
  </div>
  <div className="sanc-kpi-grid">
   <div className="alpha-stat"><span>{tr("Live campaigns")}</span><strong>{r.live}</strong></div>
   <div className="alpha-stat"><span>{tr("Reviewed leads")}</span><strong>{r.leads??tr("No data")}</strong></div>
   {budgets.map(total=>{const b=utilizationBands(total.committedMinor,total.actualMinor,total.plannedMinor);return <div key={total.currency} className="alpha-stat" style={{gap:6}}>
    <span>{tr("Approved")} · {total.currency}</span>
    <strong>{money(total.plannedMinor,total.currency)}</strong>
    <StackedBudgetBar spentPct={b.spentPct} committedExtraPct={b.committedExtraPct} overThreshold={b.overThreshold}/>
    <small className="alpha-subtle">{tr("Spent")} {money(total.actualMinor,total.currency)} ({percentOf(total.actualMinor,total.plannedMinor)??0}%)</small>
   </div>;})}
   {reported.map(total=><div key={"r-"+total.currency} className="alpha-stat">
    <span>{tr("Reported revenue")} · {total.currency}</span>
    <strong>{formatMicros(total.revenueMicros,total.currency)}</strong>
    <small className="alpha-subtle">{total.returnOnSpend!==null?`${total.returnOnSpend.toFixed(2)}× ${tr("return")}`:tr("No data")}</small>
   </div>)}
  </div>
 </section>;
}

function CampaignsFunnelPanel({portfolio}:{portfolio:Portfolio}){
 const tr=usePilotMessages();
 const funnel=phaseFunnel(portfolio.campaigns);
 return <section className="alpha-card" style={{margin:0}}>
  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBlockEnd:12}}>
   <h3 style={{margin:0}}>{tr("Campaign lifecycle funnel")}</h3>
   <a href="/app/campaigns" className="sanc-next-link">{tr("Campaign board")} <span className="sanc-dir-icon" aria-hidden="true">→</span></a>
  </div>
  <BarChart title={tr("Campaign lifecycle funnel")} rows={funnel}/>
 </section>;
}

function BudgetFinancePanel({portfolio}:{portfolio:Portfolio|null}){
 const money=useMoney();
 const tr=usePilotMessages();
 if(!portfolio)return <section className="alpha-card"><p className="alpha-subtle">{tr("Loading…")}</p></section>;
 const budgets=portfolio.budgetsByCurrency??(portfolio.totals?[portfolio.totals]:[]);
 const rows=portfolio.campaigns.filter(c=>c.budget);
 return <div className="ui-page">
  <div className="sanc-kpi-grid">
   {budgets.map(total=>{const b=utilizationBands(total.committedMinor,total.actualMinor,total.plannedMinor);return <article key={total.currency} className="sanc-kpi" style={{"--kpi-accent":b.overThreshold?"var(--danger)":"var(--tone-ochre)"} as CSSProperties}>
    <div className="sanc-kpi-top"><span className="sanc-kpi-label">{total.currency} {tr("Approved plan")}</span>{b.overThreshold&&<span className="sanc-step-tag sanc-pill-coral">≥ 90%</span>}</div>
    <span className="sanc-kpi-value">{money(total.plannedMinor,total.currency)}</span>
    <StackedBudgetBar spentPct={b.spentPct} committedExtraPct={b.committedExtraPct} overThreshold={b.overThreshold}/>
    <span className="sanc-kpi-sub">{tr("Committed")} {money(total.committedMinor,total.currency)} · {tr("Spent")} {money(total.actualMinor,total.currency)}</span>
   </article>;})}
   {!budgets.length&&<article className="alpha-card"><p className="alpha-subtle">{tr("No approved budget")}</p></article>}
  </div>
  <section className="alpha-card" style={{margin:0}}>
   <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBlockEnd:12}}>
    <h3 style={{margin:0}}>{tr("Campaign budgets")}</h3>
    <a href="/app/budget" className="sanc-next-link">{tr("Plans & budget")} <span className="sanc-dir-icon" aria-hidden="true">→</span></a>
   </div>
   {rows.length?<div className="ui-table-wrap"><table><thead><tr><th>{tr("Campaign")}</th><th>{tr("Currency")}</th><th>{tr("Planned")}</th><th>{tr("Committed")}</th><th>{tr("Spent")}</th><th>{tr("Utilization")}</th></tr></thead><tbody>
    {rows.map((c,i)=>{const b=c.budget!;const u=utilizationBands(b.committedMinor,b.actualMinor,b.plannedMinor);return <tr key={c.id??i}>
     <td><strong>{c.name??c.id??"—"}</strong></td><td>{b.currency}</td><td>{money(b.plannedMinor,b.currency)}</td><td>{money(b.committedMinor,b.currency)}</td><td>{money(b.actualMinor,b.currency)}</td>
     <td style={{minInlineSize:120}}><StackedBudgetBar spentPct={u.spentPct} committedExtraPct={u.committedExtraPct} overThreshold={u.overThreshold}/></td>
    </tr>;})}
   </tbody></table></div>:<p className="alpha-subtle">{tr("No campaign budget lines yet.")}</p>}
  </section>
 </div>;
}

function AgentSlaPanel({sla}:{sla:SlaPayload}){
 const tr=usePilotMessages();
 return <section className="alpha-card" style={{margin:0}}>
  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,marginBlockEnd:12,flexWrap:"wrap"}}>
   <h3 style={{margin:0}}>{tr("Agent service levels")} ({sla.days}d)</h3>
   <span className="sanc-step-tag sanc-pill-plum">{tr("Target:")} {sla.targetMinutes}m</span>
  </div>
  {sla.budget&&"limitMicros" in sla.budget&&sla.budget.limitMicros&&<p className="alpha-subtle" style={{marginBlockEnd:10}}>
   {tr("Est. spend:")} <strong>{formatMicros(sla.budget.spentMicros??"0",sla.currency)}</strong> / {formatMicros(sla.budget.limitMicros,sla.currency)}
  </p>}
  {sla.agents.length?<div className="ui-table-wrap"><table><thead><tr><th>{tr("Agent")}</th><th>{tr("Runs")}</th><th>{tr("On time")}</th><th>{tr("Typical")}</th><th>{tr("p95")}</th><th>{tr("Failed")}</th></tr></thead><tbody>
   {sla.agents.map(a=><tr key={a.agentId}><td><strong>{a.name??a.agentId}</strong></td><td>{a.runs}</td><td>{onTimeLabel(a)}</td><td>{formatDuration(a.p50Ms)}</td><td>{formatDuration(a.p95Ms)}</td><td>{a.failed}</td></tr>)}
  </tbody></table></div>:<p className="alpha-subtle">{tr("No agent runs in this period.")}</p>}
 </section>;
}

function ChannelsConnectorsPanel({connectors,publications}:{connectors:LiveConnectorsResponse|null;publications:DashboardValue|undefined}){
 const tr=usePilotMessages();
 const rows=connectors?.connectors??[];
 return <div className="ui-page">
  <section className="alpha-card" style={{margin:0}}>
   <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8,marginBlockEnd:12,flexWrap:"wrap"}}>
    <h3 style={{margin:0}}>{tr("Live connectors")}</h3>
    <div style={{display:"flex",gap:8,alignItems:"center"}}>
     <span className={"sanc-step-tag "+(connectors?.externalEffectsAuthorized?"sanc-pill-emerald":"sanc-pill-slate")}>
      {connectors?.externalEffectsAuthorized?tr("External effects on"):tr("Switched off")}
     </span>
     <a href="/app/integrations" className="sanc-next-link">{tr("Integrations")} <span className="sanc-dir-icon" aria-hidden="true">→</span></a>
    </div>
   </div>
   {rows.length?<div className="sanc-connector-grid">
    {rows.map(c=>{const st=connectorState(c);const pill=st==="LIVE"?"sanc-pill-emerald":st==="READY"?"sanc-pill-ochre":"sanc-pill-slate";return <article key={c.id} className="sanc-connector-card">
     <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:8}}>
      <strong style={{fontSize:".88rem"}}>{c.name}</strong>
      <span className={"sanc-step-tag "+pill}>{STATE_LABEL[st]}</span>
     </div>
     <div style={{display:"flex",gap:6,flexWrap:"wrap",fontSize:".75rem",color:"var(--muted)"}}>
      <code>{c.id}</code><span>·</span><span>{c.effect}</span><span>·</span><span>{c.blocks.length?`${c.blocks.length} gate${c.blocks.length>1?"s":""}`:"Clear"}</span>
     </div>
    </article>;})}
   </div>:<p className="alpha-subtle">{tr("Connector status requires integrations:view.")}</p>}
  </section>
  {publications&&<section className="alpha-card" style={{margin:0}}>
   <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBlockEnd:12}}>
    <h3 style={{margin:0}}>{tr("Publications")}</h3>
    {publications.simulated&&<span className="sanc-step-tag sanc-pill-slate">{tr("Simulated")}</span>}
   </div>
   <BarChart title={tr("Publications")} rows={chartRows(publications.value)}/>
  </section>}
 </div>;
}
