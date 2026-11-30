"use client";
import {useEffect,useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {useWorkspaceOptions} from "../../lib/workspace-options";
import {attachmentStatusLabel} from "../../lib/y6-rendering";

type Rec={id:string;title:string;status:string;effectiveStatus:string;expiresAt:string|null;rights:{channels?:string[];territories?:string[]}|null};
type Use={id:string;targetType:string;targetId:string;channel:string;territory:string;status:string};

/** Close-out Y6 / E43: use rights only inside their grant, see where each grant is used, and sweep expired grants. */
export default function RightsUsage({session}:{session:WorkspaceSession}){
 const view=can(session,"ugc:view"),manage=can(session,"ugc:manage");
 const [recs,setRecs]=useState<Rec[]|null>(null),[sel,setSel]=useState(""),[uses,setUses]=useState<Use[]>([]);
 const [form,setForm]=useState({targetType:"COLLATERAL",targetId:"",channel:"",territory:""}),[msg,setMsg]=useState<{ok:boolean;text:string}|null>(null);
 const targets=useWorkspaceOptions("ugc",view&&manage,form.targetType);
 const load=async()=>{try{setRecs((await apiJson<{items:Rec[]}>("ugc")).items);}catch(e){setMsg({ok:false,text:(e as Error).message});setRecs([]);}};
 const loadUses=async(id:string)=>{setSel(id);setUses(id?(await apiJson<{uses:Use[]}>("ugc/"+encodeURIComponent(id)+"/where-used")).uses:[]);};
 useEffect(()=>{if(view)void load();},[view]);
 if(!view)return <section className="alpha-card"><h2>Where rights are used</h2><p role="alert">You need ugc:view to see rights usage.</p></section>;
 const run=async(fn:()=>Promise<unknown>,ok:string)=>{try{await fn();setMsg({ok:true,text:ok});await load();if(sel)await loadUses(sel);}catch(e){setMsg({ok:false,text:(e as Error).message});}};
 const rec=recs?.find(r=>r.id===sel);
 return <section className="alpha-card" style={{marginTop:16}}>
  <h2>Where rights are used</h2>
  <p className="alpha-subtle">Attach a granted right to a collateral, creative revision or campaign. Uses outside the granted channels, territories or dates are refused.</p>
  {msg&&<p role={msg.ok?"status":"alert"}>{msg.text}</p>}
  {manage&&<button type="button" onClick={()=>void run(()=>apiJson("ugc/expiry-sweep",{method:"POST",body:{}}),"Expiry sweep finished.")}>Run expiry sweep</button>}
  {recs===null?<p>Loading…</p>:!recs.length?<p>No rights records yet.</p>:<div className="ws-form">
   <label>Rights record<select value={sel} onChange={e=>void loadUses(e.target.value)}><option value="">Choose…</option>
    {recs.map(r=><option key={r.id} value={r.id}>{r.title} · {r.effectiveStatus.toLowerCase()}</option>)}</select></label>
   {rec&&<p className="alpha-subtle">Channels: {(rec.rights?.channels??[]).join(", ")||"—"} · territories: {(rec.rights?.territories??[]).join(", ")||"—"}
    {rec.expiresAt?" · until "+rec.expiresAt.slice(0,10):""}</p>}
   {rec&&<ul>{uses.length?uses.map(u=><li key={u.id}>{u.targetType.toLowerCase().replace(/_/g," ")} {u.targetId.slice(0,8)}… · {u.channel} · {u.territory} ·
    {" "}{attachmentStatusLabel(u.status)}</li>):<li>Not used anywhere yet.</li>}</ul>}
   {rec&&manage&&<>
    <label>Use on<select value={form.targetType} onChange={e=>setForm({...form,targetType:e.target.value,targetId:""})}><option value="COLLATERAL">Collateral</option>
     <option value="ASSET_REVISION">Creative revision</option><option value="CAMPAIGN">Campaign</option></select></label>
    <label>Attachment target<select className="ui-select" value={form.targetId} onChange={e=>setForm({...form,targetId:e.target.value})}>
     <option value="">Choose a record</option>{targets.data?.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}
    </select></label>{targets.error&&<p role="alert">{targets.error}</p>}
    <label>Channel<input value={form.channel} onChange={e=>setForm({...form,channel:e.target.value})}/></label>
    <label>Territory<input value={form.territory} onChange={e=>setForm({...form,territory:e.target.value})}/></label>
    <button type="button" disabled={!form.targetId} onClick={()=>void run(()=>apiJson("ugc/"+encodeURIComponent(rec.id)+"/attach",{method:"POST",body:form}),"Attached.")}>Attach</button></>}
  </div>}
 </section>;
}
