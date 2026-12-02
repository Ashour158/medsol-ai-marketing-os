"use client";
import {usePilotMessages} from "../../lib/pilot-messages";
import {friendlyError} from "../../lib/k6";
import {useEffect,useState} from 'react';
import {apiJson,can,type WorkspaceSession} from '../../lib/workspace-session';
import RecordSummary from "../shared/RecordSummary";
import {previewLabel} from "../../lib/structured-form";
import {formatMicros,formatMoney,humanize,percentOf,portfolioReturn,type PortfolioResultRow} from "../../lib/ui-format";
import {chartRows,executiveSnapshot,reorder,sortRows,validLayout,type Widget,type DashboardValue} from '../../lib/dashboards';
import {BarChart,LineChart} from './charts';
type Layout={dashboardId:string;title:string|null;shared:boolean;version:number;widgets:Widget[]};
type Payload={organizationId:string;asOf:string;widgets:Record<string,DashboardValue>;tasksSource?:string};
const tabs=['executive','campaigns','approvals','workload','ai-usage','custom-kpis'];
const summaryFields=new Set(['campaigns','approvals','incidents','notifications']);
function Table({value}:{value:unknown}){
 const tr=usePilotMessages();const [sort,setSort]=useState(''),[desc,setDesc]=useState(false);const rows=Array.isArray(value)?value.filter((v):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v)):[];const keys=[...new Set(rows.flatMap(r=>Object.keys(r)))];return rows.length?<div style={{overflowX:'auto'}}><table><thead><tr>{keys.map(k=><th key={k}><button type="button" onClick={()=>{setDesc(sort===k?!desc:false);setSort(k);}}>{previewLabel(k)}{sort===k?(desc?' ↓':' ↑'):''}</button></th>)}</tr></thead><tbody>{sortRows(rows,sort,desc).map((r,i)=><tr key={i}>{keys.map(k=><td key={k}><RecordSummary value={r[k]}/></td>)}</tr>)}</tbody></table></div>:<p>{tr("No records in this period.")}</p>;}
function WidgetCard({w,d}:{w:Widget;d:DashboardValue|undefined}){
 const tr=usePilotMessages(),title=tr(w.title);return <article className="alpha-card"><h3>{title}</h3>{!d?<p>{tr("Unavailable or not authorized.")}</p>:<>{d.simulated&&<span className="alpha-pill">{tr("Simulated")}</span>}{d.scope&&<p>{tr(d.scope)}</p>}{w.type==='bar'?<BarChart title={title} rows={chartRows(d.value)}/>:w.type==='line'?<LineChart title={title} rows={chartRows(d.value)}/>:w.type==='table'||w.type==='list'?<Table value={d.value}/>:<dl>{Object.entries((d.value??{}) as Record<string,unknown>).map(([k,v])=><div key={k}><dt>{tr(previewLabel(k))}</dt><dd className="alpha-stat"><RecordSummary value={v}/></dd></div>)}</dl>}<small>{tr("Source:")} {tr(d.source)}{d.truncated?tr(" · Bounded result; more records exist."):''}</small></>}</article>;}
export default function DashboardsHome({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages();
 const [tab,setTab]=useState('executive'),[from,setFrom]=useState(''),[to,setTo]=useState(''),[brand,setBrand]=useState(''),[catalog,setCatalog]=useState<Omit<Widget,'id'>[]>([]),[layouts,setLayouts]=useState<Layout[]>([]),[widgets,setWidgets]=useState<Widget[]>([]),[data,setData]=useState<Record<string,Payload>>({}),[error,setError]=useState(''),[busy,setBusy]=useState(false),[custom,setCustom]=useState(false),[add,setAdd]=useState(''),[revision,setRevision]=useState(0);
 const [title,setTitle]=useState(''),[brands,setBrands]=useState<{id:string;name:string}[]>([]);
 const allowed=can(session,'dashboard:view'),budget=can(session,'budget:view'),manage=can(session,'dashboard:manage');
 useEffect(()=>{setBrands([]);setBrand('');},[session.organizationId,session.userId]);
 useEffect(()=>{let live=true;setData({});setLayouts([]);setCatalog([]);setError('');if(allowed)apiJson<{catalog:Omit<Widget,'id'>[];layouts:Layout[];brands?:{id:string;name:string}[]}>('dashboards/layouts').then(r=>{if(live){setCatalog(r.catalog);setLayouts(r.layouts);setBrands(r.brands??[]);}}).catch(e=>{if(live)setError(friendlyError(e));});return()=>{live=false;};},[session.organizationId,session.userId,allowed,revision]);
 useEffect(()=>{const own=layouts.find(l=>l.dashboardId===tab&&!l.shared),shared=layouts.find(l=>l.dashboardId===tab&&l.shared);setTitle(own?.title??shared?.title??'');setWidgets((own?.widgets??shared?.widgets??catalog.filter(w=>w.source===tab).map((w,i)=>({...w,id:'default-'+i}))).filter(w=>budget||w.source!=='ai-usage'&&w.field!=='cost'));},[tab,catalog,layouts,budget]);
 useEffect(()=>{let live=true;if(!allowed)return;const params=new URLSearchParams();if(from)params.set('from',from);if(to)params.set('to',to);if(brand)params.set('brandId',brand);const sources=[...new Set([...(tabs.includes(tab)?[tab]:[]),...widgets.map(w=>w.source)])].filter(s=>s!=='ai-usage'||budget);setBusy(true);setError('');setData({});Promise.all(sources.map(async s=>[s,await apiJson<Payload>('dashboards/'+s+(params.size?'?'+params.toString():''))] as const)).then(entries=>{if(live)setData(Object.fromEntries(entries));}).catch(e=>{if(live)setError(friendlyError(e));}).finally(()=>{if(live)setBusy(false);});return()=>{live=false;};},[session.organizationId,session.userId,allowed,budget,tab,from,to,brand,widgets,revision]);
 // Close-out Z5b
 async function save(shared:boolean){
  setError('');
  try{
   if(!validLayout(widgets,catalog))throw Error('Invalid layout');
   const layout=layouts.find(row=>row.dashboardId===tab&&row.shared===shared);
   await apiJson('dashboards/layouts'+(shared?'/shared':''),{method:'POST',body:{
    dashboardId:tab,widgets,expectedVersion:layout?.version??0,...(tab.startsWith('custom-')?{title}:{}),
   }});
   setCustom(false);
   setRevision(value=>value+1);
  }catch(e){setError(friendlyError(e));}
 }
 const visibleWidgets=tab==='executive'&&!custom&&!layouts.some(layout=>layout.dashboardId===tab)
  ?widgets.filter(widget=>!summaryFields.has(widget.field)):widgets;
 const named=layouts.filter(layout=>layout.title).filter((layout,index,all)=>
  all.findIndex(other=>other.dashboardId===layout.dashboardId)===index);
 function createDashboard(){
  setTab('custom-'+crypto.randomUUID());
  setCustom(true);
 }
 if(!allowed)return <p>{tr("Dashboard viewing permission required.")}</p>;
 return <section><h2>{tr("Dashboards")}</h2><nav aria-label={tr("Dashboard views")}>{tabs.filter(t=>(t!=='ai-usage'||budget)&&(t!=='custom-kpis'||can(session,'reports:view'))).map(t=><button key={t} aria-pressed={tab===t} onClick={()=>{setTab(t);setCustom(false);}}>{tr(humanize(t))}</button>)}
  {named.map(layout=><button key={layout.dashboardId} aria-pressed={tab===layout.dashboardId}
   onClick={()=>{setTab(layout.dashboardId);setCustom(false);}}>{layout.title}</button>)}
  <button onClick={createDashboard}>{tr("New dashboard")}</button>
 </nav><div className="alpha-card"><label>{tr("From")}<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>{tr("To")}<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label><label>{tr("Brand")}<select value={brand} onChange={event=>setBrand(event.target.value)}>
  <option value="">{tr("All tenant brands")}</option>{brands.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}
 </select></label><p>{tr("Current approvals, seven-day runs and upcoming moments use their named periods. Costs and incidents may be tenant-wide.")}</p><button onClick={()=>setRevision(r=>r+1)}>{tr("Refresh")}</button><button onClick={()=>setCustom(v=>!v)}>{tr("Customize")}</button></div>{error&&<p role="alert">{error}</p>}{busy&&<div className="ui-skeleton-list" role="status" aria-label={tr("Loading dashboard")}><div/><div/></div>}
 {tab==='executive'&&data.executive&&<><CmoSummary widgets={data.executive.widgets}/>{can(session,'campaign:view')&&<PortfolioMoney/>}</>}
 {custom&&<div className="alpha-card"><h3>{tr("Layout editor")}</h3>
  {tab.startsWith('custom-')&&<label>{tr("Dashboard name")}<input value={title} maxLength={100} onChange={event=>setTitle(event.target.value)}/></label>}
  <select aria-label={tr("Add widget")} value={add} onChange={e=>setAdd(e.target.value)}><option value="">{tr("Select widget")}</option>{catalog.filter(w=>budget||w.source!=='ai-usage'&&w.field!=='cost').map(w=><option key={w.source+':'+w.field} value={w.source+':'+w.field}>{w.title}</option>)}</select><button disabled={!add||widgets.length>=24} onClick={()=>{const w=catalog.find(w=>w.source+':'+w.field===add);if(w)setWidgets(old=>[...old,{...w,id:crypto.randomUUID()}]);}}>{tr("Add")}</button><ol>{widgets.map((w,i)=><li key={w.id}>{w.title}<button onClick={()=>setWidgets(old=>reorder(old,i,-1))} disabled={i===0}>{tr("Up")}</button><button onClick={()=>setWidgets(old=>reorder(old,i,1))} disabled={i===widgets.length-1}>{tr("Down")}</button><button onClick={()=>setWidgets(old=>old.filter(v=>v.id!==w.id))}>{tr("Remove")}</button></li>)}</ol><button disabled={tab.startsWith('custom-')&&title.trim().length<3} onClick={()=>void save(false)}>{tr("Save my layout")}</button>{manage&&<button disabled={tab.startsWith('custom-')&&title.trim().length<3} onClick={()=>void save(true)}>{tr("Save tenant default")}</button>}</div>}
 {data[tab]?.tasksSource&&<p>{tr("Task engine not yet available. Workload counts recorded approvals and campaign creation only.")}</p>}{data[tab]&&<p>{tr("As of")} {new Date(data[tab]!.asOf).toLocaleString()}</p>}<div className="alpha-grid">{visibleWidgets.map(w=><WidgetCard key={w.id} w={w} d={data[w.source]?.widgets[w.field]}/>)}</div>{!widgets.length&&!busy&&<p className="ui-empty">{tr("Add widgets to customize this dashboard.")}</p>}</section>;
}

type CurrencyBudget={currency:string;plannedMinor:number;committedMinor:number;actualMinor:number};
type CurrencyResults={currency:string;spendMicros:string|null;revenueMicros:string|null;returnOnSpend:number|null};
type Portfolio={campaigns:PortfolioResultRow[];budgetsByCurrency?:CurrencyBudget[];resultsByCurrency?:CurrencyResults[];totals:{currency:string;plannedMinor:number;committedMinor:number;actualMinor:number}|null;mixedBudgetCurrencies:boolean};
/** E06/WF65 money for the CMO: approved budget against spend, and reported results (not attribution). */
function PortfolioMoney(){
 const tr=usePilotMessages();
 const [p,setP]=useState<Portfolio|null>(null),[error,setError]=useState("");
 useEffect(()=>{apiJson<Portfolio>("campaigns/portfolio").then(setP).catch(e=>setError(friendlyError(e)));},[]);
 if(error)return <p role="alert">{error}</p>;
 if(!p)return <div className="ui-skeleton-line" aria-busy="true"/>;
 const r=portfolioReturn(p.campaigns);
 const budgets=p.budgetsByCurrency??(p.totals?[p.totals]:[]);
 const reported=p.resultsByCurrency??(r.currency?[{currency:r.currency,spendMicros:r.spendMicros,revenueMicros:r.revenueMicros,returnOnSpend:r.returnOnSpend}]:[]);
 return <section className="alpha-card"><h3>{tr("Budget and results")}</h3>
  <div className="ui-stats">
   <div className="ui-stat"><span>{tr("Live campaigns")}</span><strong>{r.live}</strong></div>
   <div className="ui-stat"><span>{tr("Reported leads")}</span><strong>{r.leads??tr("No reviewed results")}</strong></div>
   {budgets.map(total=><div key={total.currency} className="ui-stat">
    <span>{tr("Approved budget")} · {total.currency}</span><strong>{formatMoney(total.plannedMinor,total.currency)}</strong>
    <small>{tr("Spent")} {formatMoney(total.actualMinor,total.currency)} · {percentOf(total.actualMinor,total.plannedMinor)??0}{tr("% of budget")}</small>
    <small>{tr("Committed")} {formatMoney(total.committedMinor,total.currency)}</small>
   </div>)}
   {reported.map(total=><div key={total.currency} className="ui-stat">
    <span>{tr("Reported revenue")} · {total.currency}</span><strong>{formatMicros(total.revenueMicros,total.currency)}</strong>
    <small>{tr("Reported spend")} {formatMicros(total.spendMicros,total.currency)}</small>
    {total.returnOnSpend!==null&&<small>{tr("Reported revenue per spend")} {total.returnOnSpend.toFixed(2)}×</small>}
   </div>)}
  </div>
  {!budgets.length&&<p className="ui-muted">{tr("No approved budget")}</p>}
  <p className="ui-muted">{tr("Results are reviewed, reported figures. Amounts stay in their original currency.")}</p>
  {reported.some(t=>t.returnOnSpend!==null)&&<p className="ui-hint">{tr("Revenue per spend uses matched campaigns only: a campaign counts when it reports both spend and revenue in the same currency, so one campaign’s revenue is never divided by another’s spend.")}</p>}
 </section>;
}
function CmoSummary({widgets}:{widgets:Record<string,DashboardValue>}){
 const tr=usePilotMessages();
 const values=executiveSnapshot(widgets);
 const cards=[
  {label:tr("Campaigns in period"),value:values.campaigns},
  {label:tr("Waiting for approval"),value:values.pending},
  {label:tr("Overdue approvals"),value:values.overdue},
  {label:tr("Open incidents"),value:values.incidents},
  {label:tr("Unread notifications"),value:values.notifications},
 ];
 return <section className="alpha-card">
  <h3>{tr("Executive summary")}</h3>
  {widgets.campaigns?.truncated&&<p>{tr("Campaign total is limited to the available report records.")}</p>}
  <div className="alpha-grid">{cards.map(card=><article key={card.label} className="alpha-stat">
   <span>{card.label}</span>
   <strong>{card.value===null?tr("Unavailable"):card.value.toLocaleString()}</strong>
  </article>)}</div>
 </section>;
}
