"use client";
import {useConfirmDialog} from "../shared/ConfirmDialog";
import {usePilotMessages} from "../../lib/pilot-messages";
import {currencyPrecision} from "../../lib/ui-format";
import ContextImportPanel from "./ContextImportPanel";
import {useCallback,useEffect,useState} from "react";
import {INDUSTRY_PACKS} from "@medsol/contracts";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {AUDIENCE_LABELS,CHANNEL_LABELS,REGIME_LABELS,friendlyError,splitList,statusLabel} from "../../lib/k6";

/** WF44 company setup: the versioned marketing context every agent reads before planning. */
type Ctx={companyName:string;description:string;industries:string[];countries:string[];languages:string[];
 products:{name:string;category:string;lifecycle:string;markets:string[]}[];audiences:{name:string;type:string;needs:string}[];
 competitors:{name:string;notes:string}[];goals:{text:string;metric:string;target:string;by:string}[];
 annualBudget:{amountMinor:number;currency:string}|null;channels:string[];regulatoryRegimes:string[];team:{size:number|null;agencies:string[]};brandSummary:string};
type Profile={id:string;version:number;status:string;content:Ctx;submittedBy:string;decidedBy:string|null};
type State={approved:Profile|null;working:Profile|null;history:{version:number;status:string;decidedBy:string|null}[];canEdit:boolean;canDecide:boolean;
 completeness:{percent:number;sections:{id:string;label:string;complete:boolean}[];warnings:string[]}|null;agentBrief:string|null;setupRequired:boolean};
const EMPTY:Ctx={companyName:"",description:"",industries:[],countries:[],languages:["en"],products:[],audiences:[],competitors:[],goals:[],annualBudget:null,
 channels:[],regulatoryRegimes:[],team:{size:null,agencies:[]},brandSummary:""};
const LIFECYCLE=["PIPELINE","LAUNCH","GROWTH","MATURE","DECLINE"];

export default function CompanySetup({session}:{session:WorkspaceSession}){
 const {askReason}=useConfirmDialog();
 const tr=usePilotMessages();
 const [state,setState]=useState<State|null>(null),[ctx,setCtx]=useState<Ctx>(EMPTY),[busy,setBusy]=useState(false);
 const [error,setError]=useState(""),[message,setMessage]=useState("");
 const latestVersion=Math.max(state?.working?.version??0,state?.approved?.version??0,...(state?.history.map(h=>h.version)??[0]));
 const load=useCallback(async()=>{
  setError("");
  try{const s=await apiJson<State>("company/context");setState(s);setCtx({...EMPTY,...((s.working??s.approved)?.content??{})});}
  catch(e){setError(friendlyError(e));}
 },[]);
 useEffect(()=>{void load();},[load]);
 const set=<K extends keyof Ctx>(k:K,v:Ctx[K])=>setCtx(c=>({...c,[k]:v}));
 async function act(fn:()=>Promise<unknown>,ok:string){setBusy(true);setError("");setMessage("");
  try{await fn();setMessage(ok);await load();}catch(e){setError(friendlyError(e));}finally{setBusy(false);}}
 const save=()=>act(()=>apiJson("company/context",{method:"POST",body:{context:ctx,expectedVersion:latestVersion}}),tr("Draft saved."));
 const working=state?.working;
 const canEdit=!!state?.canEdit&&can(session,"company:manage");
 if(!state&&!error)return <section className="alpha-card"><p role="status">{tr("Loading company setup…")}</p></section>;
 return <div className="ws-form">
  <section>
   <h2>{tr("Company setup")}</h2>
   <p className="alpha-subtle">{tr("Everything here becomes the marketing context the AI agents read before they plan. Leave anything you don't know empty: agents treat it as unknown and never guess.")}</p>
   {state?.setupRequired&&<p className="alpha-notice">{tr("No approved setup yet. Fill in what you can, save, and ask another administrator to approve it.")}</p>}
   {state?.approved&&<p>{tr("Approved version")} {state.approved.version}{working?" · a newer draft (v"+working.version+", "+statusLabel(working.status).toLowerCase()+") is in progress":""}.</p>}
   <p className="ui-hint">{tr("Start with company name, what you do, countries and languages, then save a draft. Everything else is optional and can be added later.")}</p>
   {state?.completeness&&<div role="group" aria-label={tr("Completeness")}><div className="alpha-meter" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={state.completeness.percent} aria-label={tr("Completeness")} style={{maxWidth:360}}><span style={{width:state.completeness.percent+"%"}}/></div>
    <p className="alpha-subtle">{state.completeness.percent}{tr("% complete")}{state.completeness.sections.some(s=>!s.complete)?" · "+tr("Still empty:")+" "+state.completeness.sections.filter(s=>!s.complete).map(s=>tr(s.label)).join(", "):""}</p>
    {state.completeness.warnings.map(w=><p key={w} role="alert" className="alpha-notice">{w}</p>)}</div>}
   {error&&<p role="alert" className="ui-feedback ui-feedback-error">{error}</p>}
   {message&&<p role="status" className="ui-feedback">{message}</p>}
  </section>
  <fieldset disabled={!canEdit||busy} style={{border:0,padding:0,margin:0}}>
   <section><h3>{tr("Company")}</h3>
    <label>{tr("Company name")}<input value={ctx.companyName} onChange={e=>set("companyName",e.target.value)} maxLength={120}/></label>
    <label style={{minWidth:"min(100%,520px)"}}>{tr("What you do")}<textarea rows={3} value={ctx.description} onChange={e=>set("description",e.target.value)} maxLength={2000}/></label>
    <label>{tr("Industries")}
     <select multiple size={6} value={ctx.industries} onChange={e=>set("industries",[...e.target.selectedOptions].map(o=>o.value).slice(0,6))}>
      {INDUSTRY_PACKS.map(p=><option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
    <label>{tr("Countries (ISO codes, comma separated)")}<input value={ctx.countries.join(", ")} onChange={e=>set("countries",splitList(e.target.value.toUpperCase(),60))} placeholder="EG, SA, AE"/></label>
    <label>{tr("Languages")}<input value={ctx.languages.join(", ")} onChange={e=>set("languages",splitList(e.target.value.toLowerCase(),12))} placeholder="en, ar"/></label>
   </section>
   <section><h3>{tr("Products and services")} <span className="ui-muted">({tr("optional")})</span></h3>
    {ctx.products.map((p,i)=><div key={i}>
     <label>{tr("Name")}<input value={p.name} onChange={e=>set("products",ctx.products.map((x,j)=>j===i?{...x,name:e.target.value}:x))}/></label>
     <label>{tr("Category")}<input value={p.category} onChange={e=>set("products",ctx.products.map((x,j)=>j===i?{...x,category:e.target.value}:x))}/></label>
     <label>{tr("Lifecycle")}<select value={p.lifecycle} onChange={e=>set("products",ctx.products.map((x,j)=>j===i?{...x,lifecycle:e.target.value}:x))}>
      {LIFECYCLE.map(l=><option key={l} value={l}>{statusLabel(l)}</option>)}</select></label>
     <label>{tr("Markets")}<input value={p.markets.join(", ")} onChange={e=>set("products",ctx.products.map((x,j)=>j===i?{...x,markets:splitList(e.target.value.toUpperCase(),60)}:x))}/></label>
     <button type="button" onClick={()=>set("products",ctx.products.filter((_,j)=>j!==i))}>{tr("Remove")}</button></div>)}
    <button type="button" onClick={()=>set("products",[...ctx.products,{name:"",category:"",lifecycle:"GROWTH",markets:[]}])}>{tr("Add product")}</button>
   </section>
   <section><h3>{tr("Audiences")} <span className="ui-muted">({tr("optional")})</span></h3>
    {ctx.audiences.map((a,i)=><div key={i}>
     <label>{tr("Name")}<input value={a.name} onChange={e=>set("audiences",ctx.audiences.map((x,j)=>j===i?{...x,name:e.target.value}:x))}/></label>
     <label>{tr("Type")}<select value={a.type} onChange={e=>set("audiences",ctx.audiences.map((x,j)=>j===i?{...x,type:e.target.value}:x))}>
      {Object.entries(AUDIENCE_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
     <label style={{minWidth:"min(100%,360px)"}}>{tr("Needs")}<input value={a.needs} onChange={e=>set("audiences",ctx.audiences.map((x,j)=>j===i?{...x,needs:e.target.value}:x))}/></label>
     <button type="button" onClick={()=>set("audiences",ctx.audiences.filter((_,j)=>j!==i))}>{tr("Remove")}</button></div>)}
    <button type="button" onClick={()=>set("audiences",[...ctx.audiences,{name:"",type:"GENERAL",needs:""}])}>{tr("Add audience")}</button>
   </section>
   <section><h3>{tr("Competitors and goals")} <span className="ui-muted">({tr("optional")})</span></h3>
    <label style={{minWidth:"min(100%,520px)"}}>{tr("Competitors (one per line)")}<textarea rows={3} value={ctx.competitors.map(c=>c.name).join("\n")}
     onChange={e=>set("competitors",splitList(e.target.value,40).map(name=>({name,notes:ctx.competitors.find(c=>c.name===name)?.notes??""})))}/></label>
    {ctx.goals.map((g,i)=><div key={i}>
     <label style={{minWidth:"min(100%,320px)"}}>{tr("Goal")}<input value={g.text} onChange={e=>set("goals",ctx.goals.map((x,j)=>j===i?{...x,text:e.target.value}:x))}/></label>
     <label>{tr("Metric")}<input value={g.metric} onChange={e=>set("goals",ctx.goals.map((x,j)=>j===i?{...x,metric:e.target.value}:x))}/></label>
     <label>{tr("Target")}<input value={g.target} onChange={e=>set("goals",ctx.goals.map((x,j)=>j===i?{...x,target:e.target.value}:x))}/></label>
     <label>{tr("By")}<input type="date" value={g.by} onChange={e=>set("goals",ctx.goals.map((x,j)=>j===i?{...x,by:e.target.value}:x))}/></label>
     <button type="button" onClick={()=>set("goals",ctx.goals.filter((_,j)=>j!==i))}>{tr("Remove")}</button></div>)}
    <button type="button" onClick={()=>set("goals",[...ctx.goals,{text:"",metric:"",target:"",by:""}])}>{tr("Add goal")}</button>
   </section>
   <section><h3>{tr("Budget, channels, regulation and team")} <span className="ui-muted">({tr("optional")})</span></h3>
    <label>{tr("Annual marketing budget")}<input type="number" min={0} step="any" value={ctx.annualBudget?ctx.annualBudget.amountMinor/10**currencyPrecision(ctx.annualBudget.currency||"USD"):""}
     onChange={e=>set("annualBudget",e.target.value===""?null:{amountMinor:Math.round(Number(e.target.value)*10**currencyPrecision(ctx.annualBudget?.currency||"USD")),currency:ctx.annualBudget?.currency??"USD"})}/></label>
    <label>{tr("Currency (ISO code, e.g. EGP, SAR, USD)")}<input value={ctx.annualBudget?.currency??""} maxLength={3} placeholder="USD"
     onChange={e=>set("annualBudget",{amountMinor:ctx.annualBudget?.amountMinor??0,currency:e.target.value.toUpperCase()})}/></label>
    <label>{tr("Channels in use")}<select multiple size={6} value={ctx.channels} onChange={e=>set("channels",[...e.target.selectedOptions].map(o=>o.value))}>
     {Object.entries(CHANNEL_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    <label>{tr("Regulatory regimes")}<select multiple size={6} value={ctx.regulatoryRegimes} onChange={e=>set("regulatoryRegimes",[...e.target.selectedOptions].map(o=>o.value))}>
     {Object.entries(REGIME_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    <label>{tr("Team size")}<input type="number" min={1} value={ctx.team.size??""} onChange={e=>set("team",{...ctx.team,size:e.target.value===""?null:Number(e.target.value)})}/></label>
    <label>{tr("Agencies (comma separated)")}<input value={ctx.team.agencies.join(", ")} onChange={e=>set("team",{...ctx.team,agencies:splitList(e.target.value,30)})}/></label>
    <label style={{minWidth:"min(100%,520px)"}}>{tr("Brand in a few sentences")}<textarea rows={3} value={ctx.brandSummary} onChange={e=>set("brandSummary",e.target.value)} maxLength={2000}/></label>
   </section>
  </fieldset>
  <section>
   {!canEdit&&<p className="alpha-subtle">{tr("You can view the setup. Changing it needs the company:manage permission.")}</p>}
   {canEdit&&<button type="button" className="ui-btn ui-btn-primary" disabled={busy} onClick={()=>void save()}>{tr("Save draft")}</button>}
   {canEdit&&working?.status==="DRAFT"&&<button type="button" disabled={busy} onClick={()=>void act(()=>apiJson("company/context/"+working.id+"/submit",{method:"POST"}),tr("Sent for approval."))}>{tr("Submit for approval")}</button>}
   {state?.canDecide&&working?.status==="IN_REVIEW"&&<>
    {working.submittedBy===session.userId?<p className="alpha-subtle">{tr("You submitted this version; another administrator must approve it.")}</p>:<>
     <button type="button" disabled={busy} onClick={()=>void act(()=>apiJson("company/context/"+working.id+"/decide",{method:"POST",body:{decision:"APPROVED"}}),tr("Approved. Agents now use this version."))}>{tr("Approve version")} {working.version}</button>
     <button type="button" disabled={busy} onClick={async()=>{const r=await askReason("Reason for rejecting");if(r)void act(()=>apiJson("company/context/"+working.id+"/decide",{method:"POST",body:{decision:"REJECTED",rationale:r}}),tr("Rejected."));}}>{tr("Reject")}</button></>}
   </>}
  </section>
  {state?.agentBrief&&<section><h3>{tr("What the agents read")}</h3><pre style={{whiteSpace:"pre-wrap",fontSize:".82rem"}}>{state.agentBrief}</pre></section>}
  <ContextImportPanel session={session}/>
 </div>;
}
