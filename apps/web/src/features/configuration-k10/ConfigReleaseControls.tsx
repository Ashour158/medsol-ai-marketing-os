"use client";
import {useEffect,useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {changeSummary,releaseStatusLabel,type ConfigPackage} from "../../lib/config-reporting";

type History={action:string;reason:string;actorId:string;createdAt:string;verification:{ok:boolean;mismatches:string[]}};

/** Close-out K10 / WF73: apply an independently approved configuration package, verify it, and roll it back. */
export default function ConfigReleaseControls({session}:{session:WorkspaceSession}){
 const view=can(session,"config:view"),manage=can(session,"config:manage");
 const [packages,setPackages]=useState<ConfigPackage[]|null>(null),[history,setHistory]=useState<Record<string,History[]>>({});
 const [reason,setReason]=useState<Record<string,string>>({}),[msg,setMsg]=useState<{ok:boolean;text:string}|null>(null);
 const load=async()=>{try{setPackages((await apiJson<{packages:ConfigPackage[]}>("admin/kits")).packages??[]);}catch(e){setMsg({ok:false,text:(e as Error).message});setPackages([]);}};
 useEffect(()=>{if(view)void load();},[view]);
 if(!view)return <section className="alpha-card"><h2>Configuration releases</h2><p role="alert">You need config:view to see configuration releases.</p></section>;
 const act=async(p:ConfigPackage,action:"apply"|"rollback")=>{
  try{const r=await apiJson<{verification:{ok:boolean;mismatches:string[]}}>("admin/releases/"+encodeURIComponent(p.id)+"/"+action,{method:"POST",
    body:action==="apply"?{expectedVersion:p.version}:{expectedVersion:p.version,reason:reason[p.id]??""}});
   setMsg({ok:r.verification.ok,text:(action==="apply"?"Applied":"Rolled back")+(r.verification.ok?" and verified.":" — verification found differences: "+r.verification.mismatches.join(", "))});
   await load();}catch(e){setMsg({ok:false,text:(e as Error).message});}};
 const showHistory=async(p:ConfigPackage)=>{try{const h=await apiJson<{history:History[]}>("admin/releases/"+encodeURIComponent(p.id));setHistory({...history,[p.id]:h.history});}
  catch(e){setMsg({ok:false,text:(e as Error).message});}};
 return <section className="alpha-card" style={{marginTop:16}}>
  <h2>Configuration releases</h2>
  <p className="alpha-subtle">A package changes organization settings only after a second administrator approves it. Applying it writes through the settings owner and
   checks the result; rolling back restores the earlier values if nothing changed since.</p>
  {msg&&<p role={msg.ok?"status":"alert"}>{msg.text}</p>}
  {packages===null?<p>Loading packages…</p>:!packages.length?<p>No configuration packages yet. Propose one in the configuration centre above.</p>:
   <table className="alpha-table"><thead><tr><th>Package</th><th>Changes</th><th>Status</th><th></th></tr></thead><tbody>
    {packages.map(p=><tr key={p.id}><td>{p.title}</td><td>{changeSummary(p).map(c=><div key={c}>{c}</div>)}</td><td>{releaseStatusLabel(p.status)}</td><td>
     {manage&&p.status==="REVIEW_ACCEPTED_NOT_APPLIED"&&<button type="button" onClick={()=>void act(p,"apply")}>Apply</button>}
     {manage&&p.status==="APPLIED"&&<><input placeholder="Reason for rollback" value={reason[p.id]??""} onChange={e=>setReason({...reason,[p.id]:e.target.value})}/>
      <button type="button" disabled={(reason[p.id]??"").trim().length<5} onClick={()=>void act(p,"rollback")}>Roll back</button></>}
     {(p.status==="APPLIED"||p.status==="ROLLED_BACK")&&<button type="button" onClick={()=>void showHistory(p)}>History</button>}
     {history[p.id]?.map((h,i)=><div key={i} className="alpha-subtle">{h.action.toLowerCase()} · {new Date(h.createdAt).toLocaleString()} · {h.verification.ok?"verified":"differences"}</div>)}
    </td></tr>)}</tbody></table>}
 </section>;
}
