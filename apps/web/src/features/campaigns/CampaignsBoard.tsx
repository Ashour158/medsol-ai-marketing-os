"use client";
import {loopHref,searchItem} from "../../lib/daily-loop";
import {canAddObjective,objectiveError} from "../../lib/launch-preferences";
import {loopError} from "../../lib/desk";

import {campaignCode} from "../../lib/organization";
import {usePilotLanguage,usePilotMessages} from "../../lib/pilot-messages";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import CampaignPhase from "./CampaignPhase";
import ProductionPipelinePanel from "../pipeline/ProductionPipelinePanel";
import {activeObjectives,campaignObjectiveHint,PLANNING_LINK} from "../../lib/planning-guidance";
import {CAMPAIGN_STAGES, formatMicros, humanize, percentOf, relativeTime, stageOf} from "../../lib/ui-format";
import {useMoney} from "../../lib/money";
import type {Phase} from "./CampaignPhase";

type Campaign={id:string;code:string;name:string;status:string;riskLevel:string;version:number;objectiveId:string;updatedAt:string};
type Objective={id:string;name:string;status:string};
type Money={currency:string;plannedMinor:number;committedMinor:number;actualMinor:number}|{currency:"MIXED"}|null;
type Results={leads:string|null;spendMicros:string|null;revenueMicros:string|null;currency:string|null;returnOnSpend:number|null;spendMicrosPerLead:string|null;status:"NO_DATA"|"REPORTED"|"MIXED_CURRENCY"};
type CurrencyResult={currency:string;spendMicros:string|null;revenueMicros:string|null;returnOnSpend:number|null};
type Row=Phase&{campaignId:string;money:Money;results:Results;budgetsByCurrency?:BudgetTotal[];resultsByCurrency?:CurrencyResult[]};
type BudgetTotal={currency:string;plannedMinor:number;committedMinor:number;actualMinor:number};
type Portfolio={brandRestricted?:boolean;brandOptions?:{id:string;name:string}[];objectiveOptions?:Objective[];campaigns:Row[];budgetsByCurrency?:BudgetTotal[];totals:{currency:string;plannedMinor:number;committedMinor:number;actualMinor:number}|null;mixedBudgetCurrencies:boolean};

function Budget({m}:{m:Money}){
 const money=useMoney();
 const tr=usePilotMessages();
 if(!m)return <p className="ui-muted">{tr("No approved budget yet")}</p>;
 if(!("plannedMinor" in m))return null;
 const used=percentOf(m.actualMinor,m.plannedMinor),committed=percentOf(m.committedMinor,m.plannedMinor);
 return <div className="ui-budget">
  <div className="ui-budget-bar" role="img" aria-label={tr("Spent {spent}% and committed {committed}% of budget").replace("{spent}",String(used??0)).replace("{committed}",String(committed??0))}>
   <span className="ui-budget-committed" style={{width:(committed??0)+"%"}}/><span className="ui-budget-spent" style={{width:(used??0)+"%"}}/></div>
  <p className="ui-muted">{money(m.actualMinor,m.currency)} {tr("spent ·")} {money(m.committedMinor,m.currency)} {tr("committed ·")} {money(m.plannedMinor,m.currency)} {tr("budget")}</p>
 </div>;
}
function ResultsLine({r,currencies=[]}:{r:Results;currencies?:CurrencyResult[]}){
 const tr=usePilotMessages();
 if(r.status==="NO_DATA")return <p className="ui-muted">{tr("No reviewed results yet")}</p>;
 if(r.status==="MIXED_CURRENCY")return <div className="ui-muted">
  {r.leads!==null&&<p>{r.leads} {tr("leads")}</p>}
  {currencies.map(total=><p key={total.currency}>{total.currency} · {tr("Spent")} {formatMicros(total.spendMicros,total.currency)} · {tr("Revenue")} {formatMicros(total.revenueMicros,total.currency)}</p>)}
 </div>;
 const parts=[r.leads!==null?r.leads+" "+tr("leads"):null,r.spendMicrosPerLead!==null?formatMicros(r.spendMicrosPerLead,r.currency)+" "+tr("per lead"):null,
  r.returnOnSpend!==null?r.returnOnSpend.toFixed(2)+"× "+tr("reported revenue per spend")+(r.currency?" ("+r.currency+")":""):null].filter(Boolean);
 return <p className="ui-muted" title={tr("Reported figures from reviewed results; not attribution")}>{parts.join(" · ")||tr("Reviewed results recorded")}</p>;
}

/** Campaign portfolio as a stage board: see every campaign at a glance, create one, and move it forward. */
export default function CampaignsBoard({session}:{session:WorkspaceSession}){
 const money=useMoney();
 const tr=usePilotMessages(),locale=usePilotLanguage();
 const [campaigns,setCampaigns]=useState<Campaign[]|null>(null),[objectives,setObjectives]=useState<Objective[]>([]);
 const [portfolio,setPortfolio]=useState<Portfolio|null>(null),[query,setQuery]=useState(""),[busy,setBusy]=useState(false),[msg,setMsg]=useState<{ok:boolean;text:string}|null>(null);
 const [pipelineFor,setPipelineFor]=useState<string|null>(null),[tenantBrands,setTenantBrands]=useState<{id:string;name:string}[]>([]),[newBrand,setNewBrand]=useState("");
 const [form,setForm]=useState({name:"",objectiveId:"",brandId:"",riskLevel:"R1"}),[creating,setCreating]=useState(false);
 const nameRef=useRef<HTMLInputElement>(null);
 useEffect(()=>{if(creating)nameRef.current?.focus();},[creating]);
 const edit=can(session,"campaign:edit");
 const [adding,setAdding]=useState(false),[goal,setGoal]=useState({name:"",description:""});
 const [objectiveMessage,setObjectiveMessage]=useState("");
 const mayAdd=canAddObjective(session);
 async function createObjective(){
  if(!mayAdd||busy)return;
  const name=goal.name.trim(),description=goal.description.trim();
  setObjectiveMessage("");
  if(name.length<3||!description){setObjectiveMessage("Use 3–160 characters for the objective name and 1–4,000 for its description.");return;}
  setBusy(true);
  try{
   const created=await apiJson<Objective>("objectives",{method:"POST",body:{name,description}});
   if(!created.id||!created.name||!created.status)throw Error();
   setObjectives(list=>[...list.filter(row=>row.id!==created.id),created]);
   if(created.status==="ACTIVE")setForm(previous=>({...previous,objectiveId:created.id}));
   setGoal({name:"",description:""});setAdding(false);
   setMsg({ok:true,text:tr(created.status==="ACTIVE"?"Objective created and selected.":"Objective saved. It must be approved before use.")});
  }catch(error){setObjectiveMessage(objectiveError(error));}
  finally{setBusy(false);}
 }
 const load=useCallback(async()=>{
  try{const [c,o,p]=await Promise.all([apiJson<Campaign[]>("campaigns"),apiJson<Objective[]>("objectives").catch(()=>[]),apiJson<Portfolio>("campaigns/portfolio").catch(()=>null)]);setCampaigns(c);setQuery(c.find(i=>i.id===searchItem())?.name??"");setObjectives(p?.objectiveOptions??o);setPortfolio(p);}
  catch(e){setMsg({ok:false,text:tr(loopError(e))});setCampaigns([]);}
 },[]);
 useEffect(()=>{
  const refresh=()=>void load();
  refresh();
  window.addEventListener("campaign-handoff",refresh);
  return()=>window.removeEventListener("campaign-handoff",refresh);
 },[load]);
 useEffect(()=>{if(creating)void apiJson<{id:string;name:string}[]>("tenancy/brands").then(list=>{setTenantBrands(list);const only=list.length===1?list[0]:undefined;if(only)setForm(f=>f.brandId?f:{...f,brandId:only.id});}).catch(()=>setTenantBrands([]));},[creating]);
 const run=async(fn:()=>Promise<unknown>,ok:string)=>{setBusy(true);setMsg(null);try{await fn();await load();window.dispatchEvent(new Event("loop-change"));setMsg({ok:true,text:ok});return true;}catch(e){setMsg({ok:false,text:tr(loopError(e))});return false;}finally{setBusy(false);}};
 const ids=()=>({commandId:crypto.randomUUID(),correlationId:crypto.randomUUID(),organizationId:session.organizationId});
 const filtered=useMemo(()=>(campaigns??[]).filter(c=>(c.name+" "+c.code).toLowerCase().includes(query.toLowerCase())),[campaigns,query]);
 const row=(id:string)=>portfolio?.campaigns.find(r=>r.campaignId===id);
 const live=(campaigns??[]).filter(c=>["LIVE","OPTIMIZING"].includes(c.status)).length,waiting=(campaigns??[]).filter(c=>c.status==="APPROVAL_PENDING").length;
 const objectiveName=(id:string)=>objectives.find(o=>o.id===id)?.name??"—";
 // Only an ACTIVE objective can anchor a campaign (the API answers 409 otherwise); drafts are explained, never offered.
 const choosable=activeObjectives(objectives),objectiveHint=campaignObjectiveHint(objectives,tr);
 return <section className="ui-page">
  <header className="ui-page-head">
   <div><h2>{tr("Campaigns")}</h2><p className="ui-lead">{tr("Proposal to close-out.")}</p></div>
   <div className="ui-actions">
    <input className="ui-search" type="search" placeholder={tr("Search campaigns")} aria-label={tr("Search campaigns")} value={query} onChange={e=>setQuery(e.target.value)}/>
    {edit&&<button type="button" className="ui-btn ui-btn-primary" onClick={()=>setCreating(v=>!v)}>{creating?tr("Close"):tr("New campaign")}</button>}
   </div>
  </header>
  {msg&&<p role={msg.ok?"status":"alert"} className={msg.ok?"ui-toast ui-toast-ok":"ui-toast ui-toast-error"}>{msg.text}</p>}
  {campaigns&&campaigns.length>0&&<div className="ui-stats" role="group" aria-label={tr("Portfolio summary")}>
   <div className="ui-stat"><span>{tr("Campaigns")}</span><strong>{campaigns.length}</strong></div>
   <div className="ui-stat"><span>{tr("Live now")}</span><strong>{live}</strong></div>
   <div className="ui-stat"><span>{tr("Waiting for approval")}</span><strong>{waiting}</strong></div>
   {(portfolio?.budgetsByCurrency??(portfolio?.totals?[portfolio.totals]:[])).map(total=><div className="ui-stat" key={total.currency}>
    <span>{tr("Approved budget")} · {total.currency}</span><strong>{money(total.plannedMinor,total.currency)}</strong>
    <small>{tr("Spent")} {money(total.actualMinor,total.currency)} · {percentOf(total.actualMinor,total.plannedMinor)??0}{tr("% of budget")}</small>
   </div>)}
  </div>}
  {creating&&edit&&<form className="ui-card ui-form-grid" aria-describedby="campaign-form-hint" onSubmit={e=>{e.preventDefault();if(busy||adding&&mayAdd)return;void run(()=>apiJson("campaigns",{method:"POST",body:{...ids(),name:form.name.trim(),code:campaignCode(form.name),objectiveId:form.objectiveId,riskLevel:form.riskLevel,...(form.brandId?{brandId:form.brandId}:{})}}),tr("Campaign created.")).then(saved=>{if(saved){setCreating(false);setForm({name:"",objectiveId:"",brandId:"",riskLevel:"R1"});}});}}>
   <p id="campaign-form-hint" className="ui-hint">{tr("Fields marked * are required. Budget and currency are set later in Plans & budget.")}</p>
   <label>{tr("Campaign name")}<span aria-hidden="true"> *</span><input ref={nameRef} required minLength={2} value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder={tr("e.g. Spring physio push")}/></label>
   <label>{tr("Business objective")}<span aria-hidden="true"> *</span><select required value={form.objectiveId} onChange={e=>setForm({...form,objectiveId:e.target.value})}>
    <option value="">{tr("Choose an objective…")}</option>{choosable.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
   {mayAdd&&(adding?<fieldset className="ui-fieldset ui-wide" disabled={busy}>
    <legend>{tr("New objective")}</legend>
    <label>{tr("Objective name")}<input autoFocus maxLength={160} value={goal.name} onChange={e=>setGoal({...goal,name:e.target.value})}/></label>
    <label>{tr("Objective description")}<textarea maxLength={4000} value={goal.description} onChange={e=>setGoal({...goal,description:e.target.value})}/></label>
    {objectiveMessage&&<p role="alert">{tr(objectiveMessage)}</p>}
    <div className="ui-actions">
     <button className="ui-btn ui-btn-primary" type="button" onClick={()=>void createObjective()}>{tr("Save objective")}</button>
     <button className="ui-btn" type="button" onClick={()=>{setAdding(false);setObjectiveMessage("");setGoal({name:"",description:""});}}>{tr("Cancel")}</button>
    </div>
   </fieldset>:<button className="ui-btn" type="button" disabled={busy} onClick={()=>setAdding(true)}>{tr("New objective")}</button>)}
   {objectiveHint&&<p className="ui-hint ui-wide" role="note">{objectiveHint} <a href={PLANNING_LINK}>{tr("Open quarterly planning")}</a></p>}
   {!portfolio?.brandRestricted&&tenantBrands.length>0&&<label>{tr("Brand")}<select value={form.brandId} onChange={e=>setForm({...form,brandId:e.target.value})}>
    <option value="">{tr("No brand yet")}</option>{tenantBrands.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}
   </select><small className="ui-hint">{tr("A campaign needs a brand before it can be scheduled.")}</small></label>}
   {!portfolio?.brandRestricted&&can(session,"settings:manage")&&<div className="ui-wide"><label>{tr("Register a brand")}<input value={newBrand} onChange={e=>setNewBrand(e.target.value)} placeholder={tr("Brand name")}/></label>
    <button type="button" className="ui-btn" disabled={busy||newBrand.trim().length<2} onClick={()=>void run(async()=>{const name=newBrand.trim(),slug=name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,60)||"brand";const b=await apiJson<{id:string;name:string}>("tenancy/brands",{method:"POST",body:{name,slug}});setTenantBrands(l=>[b,...l]);setForm(f=>({...f,brandId:b.id}));setNewBrand("");},tr("Brand registered."))}>{tr("Register brand")}</button></div>}
   {portfolio?.brandRestricted&&<label>{tr("Brand")}<span aria-hidden="true"> *</span><select required value={form.brandId} onChange={e=>setForm({...form,brandId:e.target.value})}>
    <option value="">{tr("Choose a brand")}</option>{portfolio.brandOptions?.map(b=><option key={b.id} value={b.id}>{b.name}</option>)}
   </select></label>}
   <label>{tr("Risk level")}<select value={form.riskLevel} onChange={e=>setForm({...form,riskLevel:e.target.value})}>
    {[["R0",tr("Very low")],["R1",tr("Low")],["R2",tr("Medium")],["R3",tr("High (regulated)")],["R4",tr("Very high")]].map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
   <div className="ui-form-end"><button type="submit" className="ui-btn ui-btn-primary" disabled={busy||adding&&mayAdd||!form.objectiveId||portfolio?.brandRestricted===true&&!form.brandId}>{tr("Create campaign")}</button>
    {!choosable.length&&!objectiveHint&&<span className="ui-hint">{session.brandScoped?tr("Ask an organization administrator or marketing director to create and approve the first objective."): <a href={PLANNING_LINK}>{tr("Open quarterly planning")}</a>}</span>}</div>
  </form>}
  {campaigns===null?<div className="ui-skeleton-grid" aria-busy="true"><div/><div/><div/></div>:
  !campaigns.length&&msg&&!msg.ok?<button className="ui-btn" onClick={()=>{setMsg(null);setCampaigns(null);void load();}}>{tr("Try again")}</button>:!campaigns.length?<div className="ui-empty"><h3>{tr("No campaigns yet")}</h3><p>{edit?tr("Create your first campaign to start planning, approvals and the calendar."):tr("You can follow campaign progress here. A marketing manager can create or update campaigns.")}</p>{edit&&!creating&&<button type="button" className="ui-btn ui-btn-primary" onClick={()=>setCreating(true)}>{tr("New campaign")}</button>}</div>:
  <div className="ui-board" role="list">
   {CAMPAIGN_STAGES.map(stage=>{const items=filtered.filter(c=>stageOf(c.status)===stage.id);
    return <div key={stage.id} className="ui-column" role="listitem" aria-label={tr(stage.label)}>
     <div className="ui-column-head"><span>{tr(stage.label)}</span><span className="ui-count">{items.length}</span></div>
     {items.map(c=>{const item=row(c.id);return <article key={c.id} className="ui-tile">
      <div className="ui-tile-top"><span className={"ui-badge ui-badge-"+c.status.toLowerCase()}>{tr(humanize(c.status))}</span><span className="ui-muted">{c.riskLevel}</span></div>
      <h3><a href={loopHref("campaigns",c.id)}>{c.name}</a></h3>
      <p className="ui-muted">{objectiveName(c.objectiveId)} {tr("· updated")} {relativeTime(c.updatedAt,new Date(),locale)}</p>
      {item&&<>
       {item.budgetsByCurrency?.length?item.budgetsByCurrency.map(budget=><Budget key={budget.currency} m={budget}/>):<Budget m={item.money}/>}
       <ResultsLine r={item.results} currencies={item.resultsByCurrency??[]}/>
      </>}
      <CampaignPhase phase={row(c.id)} busy={busy} canMove={edit}
       onMove={(to,version)=>void run(()=>apiJson("campaigns/transition",{method:"POST",body:{...ids(),campaignId:c.id,to,expectedVersion:version}}),c.name+" · "+tr("moved to")+" "+tr(humanize(to))+".")}/>
      {c.status==="APPROVAL_PENDING"&&<p className="ui-hint">{tr("Waiting for an independent approver in Approvals.")}</p>}
      <button type="button" className="ui-btn" aria-expanded={pipelineFor===c.id} onClick={()=>setPipelineFor(p=>p===c.id?null:c.id)}>{pipelineFor===c.id?tr("Hide production pipeline"):tr("Show production pipeline")}</button>
      {pipelineFor===c.id&&<ProductionPipelinePanel session={session} campaignId={c.id}/>}
     </article>;})}
     {!items.length&&<p className="ui-column-empty">{tr("No campaigns in this stage")}</p>}
    </div>;})}
  </div>}
 </section>;
}
