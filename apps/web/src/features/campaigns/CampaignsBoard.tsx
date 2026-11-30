"use client";
import {useCallback,useEffect,useMemo,useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {CAMPAIGN_FLOW,CAMPAIGN_STAGES,humanize,relativeTime,stageOf} from "../../lib/ui-format";

type Campaign={id:string;code:string;name:string;status:string;riskLevel:string;version:number;objectiveId:string;updatedAt:string};
type Objective={id:string;name:string;status:string};

/** Campaign portfolio as a stage board: see every campaign at a glance, create one, and move it forward. */
export default function CampaignsBoard({session}:{session:WorkspaceSession}){
 const [campaigns,setCampaigns]=useState<Campaign[]|null>(null),[objectives,setObjectives]=useState<Objective[]>([]);
 const [query,setQuery]=useState(""),[busy,setBusy]=useState(false),[msg,setMsg]=useState<{ok:boolean;text:string}|null>(null);
 const [form,setForm]=useState({name:"",objectiveId:"",riskLevel:"R1"}),[creating,setCreating]=useState(false);
 const edit=can(session,"campaign:edit");
 const load=useCallback(async()=>{
  try{const [c,o]=await Promise.all([apiJson<Campaign[]>("campaigns"),apiJson<Objective[]>("objectives").catch(()=>[])]);setCampaigns(c);setObjectives(o);}
  catch(e){setMsg({ok:false,text:(e as Error).message});setCampaigns([]);}
 },[]);
 useEffect(()=>{void load();},[load]);
 const run=async(fn:()=>Promise<unknown>,ok:string)=>{setBusy(true);setMsg(null);try{await fn();await load();setMsg({ok:true,text:ok});}catch(e){setMsg({ok:false,text:(e as Error).message});}finally{setBusy(false);}};
 const ids=()=>({commandId:crypto.randomUUID(),correlationId:crypto.randomUUID(),organizationId:session.organizationId});
 const code=(name:string)=>name.toUpperCase().replace(/[^A-Z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,24)||"CAMPAIGN";
 const filtered=useMemo(()=>(campaigns??[]).filter(c=>(c.name+" "+c.code).toLowerCase().includes(query.toLowerCase())),[campaigns,query]);
 const objectiveName=(id:string)=>objectives.find(o=>o.id===id)?.name??"—";
 return <section className="ui-page">
  <header className="ui-page-head">
   <div><h2>Campaigns</h2><p className="ui-lead">Every campaign from first idea to lessons learned. Moving a campaign to approval sends it to an independent approver.</p></div>
   <div className="ui-actions">
    <input className="ui-search" type="search" placeholder="Search campaigns" aria-label="Search campaigns" value={query} onChange={e=>setQuery(e.target.value)}/>
    {edit&&<button type="button" className="ui-btn ui-btn-primary" onClick={()=>setCreating(v=>!v)}>{creating?"Close":"New campaign"}</button>}
   </div>
  </header>
  {msg&&<p role={msg.ok?"status":"alert"} className={msg.ok?"ui-toast ui-toast-ok":"ui-toast ui-toast-error"}>{msg.text}</p>}
  {creating&&edit&&<form className="ui-card ui-form-grid" onSubmit={e=>{e.preventDefault();void run(()=>apiJson("campaigns",{method:"POST",body:{...ids(),name:form.name.trim(),code:code(form.name),objectiveId:form.objectiveId,riskLevel:form.riskLevel}}),"Campaign created.").then(()=>{setCreating(false);setForm({name:"",objectiveId:"",riskLevel:"R1"});});}}>
   <label>Campaign name<input required minLength={2} value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="e.g. Spring physio push"/></label>
   <label>Business objective<select required value={form.objectiveId} onChange={e=>setForm({...form,objectiveId:e.target.value})}>
    <option value="">Choose an objective…</option>{objectives.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
   <label>Risk level<select value={form.riskLevel} onChange={e=>setForm({...form,riskLevel:e.target.value})}>
    {[["R0","Very low"],["R1","Low"],["R2","Medium"],["R3","High (regulated)"],["R4","Very high"]].map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
   <div className="ui-form-end"><button className="ui-btn ui-btn-primary" disabled={busy||!form.objectiveId}>Create campaign</button>
    {!objectives.length&&<span className="ui-hint">No objectives yet: add one in Goals & KPIs first.</span>}</div>
  </form>}
  {campaigns===null?<div className="ui-skeleton-grid" aria-busy="true"><div/><div/><div/></div>:
  !campaigns.length?<div className="ui-empty"><h3>No campaigns yet</h3><p>Create your first campaign to start planning, approvals and the calendar.</p></div>:
  <div className="ui-board" role="list">
   {CAMPAIGN_STAGES.map(stage=>{const items=filtered.filter(c=>stageOf(c.status)===stage.id);
    return <div key={stage.id} className="ui-column" role="listitem" aria-label={stage.label}>
     <div className="ui-column-head"><span>{stage.label}</span><span className="ui-count">{items.length}</span></div>
     {items.map(c=><article key={c.id} className="ui-tile">
      <div className="ui-tile-top"><span className={"ui-badge ui-badge-"+c.status.toLowerCase()}>{humanize(c.status)}</span><span className="ui-muted">{c.riskLevel}</span></div>
      <h4>{c.name}</h4>
      <p className="ui-muted">{objectiveName(c.objectiveId)} · updated {relativeTime(c.updatedAt)}</p>
      {edit&&(CAMPAIGN_FLOW[c.status]??[]).length>0&&<div className="ui-tile-actions">{(CAMPAIGN_FLOW[c.status]??[]).map(to=>
       <button key={to} type="button" className="ui-btn ui-btn-ghost" disabled={busy}
        onClick={()=>void run(()=>apiJson("campaigns/transition",{method:"POST",body:{...ids(),campaignId:c.id,to,expectedVersion:c.version}}),c.name+" moved to "+humanize(to).toLowerCase()+".")}>
        {to==="APPROVAL_PENDING"?"Send for approval":"Move to "+humanize(to).toLowerCase()}</button>)}</div>}
      {c.status==="APPROVAL_PENDING"&&<p className="ui-hint">Waiting for an independent approver in Approvals.</p>}
     </article>)}
     {!items.length&&<p className="ui-column-empty">Nothing here</p>}
    </div>;})}
  </div>}
 </section>;
}
