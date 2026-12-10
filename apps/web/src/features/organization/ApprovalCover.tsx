"use client";
import {humanError} from "../../lib/approvals-ui";
import {usePilotLanguage,usePilotMessages} from '../../lib/pilot-messages';
import {useCallback,useEffect,useState} from 'react';
import {apiJson,type WorkspaceSession} from '../../lib/workspace-session';
import {coverPayload,type DelegationView} from '../../lib/organization';
/** R5b (WF22): arrange who approves for you while you are away. Cover never adds permissions, and you can never approve your own work through it. */
export default function ApprovalCover({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages(),locale=usePilotLanguage();
 const [rows,setRows]=useState<DelegationView[]>([]),[error,setError]=useState(''),[done,setDone]=useState(''),[busy,setBusy]=useState(false);
 const [form,setForm]=useState({email:'',from:'',until:'',reason:''});
 const refresh=useCallback(async()=>{try{setRows(await apiJson<DelegationView[]>('approvals/delegations'));}catch(e){setError(tr(humanError(e)));}},[]);
 useEffect(()=>{void refresh();},[refresh]);
 async function post(path:string,body:unknown,message:string){setBusy(true);setError('');setDone('');try{await apiJson(path,{method:'POST',body});setDone(message);await refresh();return true;}catch(e){setError(tr(humanError(e)));return false;}finally{setBusy(false);}}
 const active=rows.filter(r=>r.status==='ACTIVE'&&new Date(r.endsAt)>new Date());
 return <section style={{marginTop:16}}><h2>{tr("Approval cover")}</h2>
  <p>{tr("While you are away, a colleague can approve steps routed to you as line manager. They still need the approval permission themselves.")}</p>
  {error&&<p role="alert">{error}</p>}{done&&<p role="status">{done}</p>}
  <form onSubmit={e=>{e.preventDefault();try{void post('approvals/delegations',coverPayload(form.email,form.from,form.until,form.reason),tr("Cover arranged.")).then(ok=>{if(ok)setForm({email:'',from:'',until:'',reason:''});});}catch(x){setError(x instanceof Error?x.message:String(x));}}}>
   <label>{tr("Colleague's work email")}<input type="email" required value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label>
   <label>{tr("First day")}<input type="date" required value={form.from} onChange={e=>setForm({...form,from:e.target.value})}/></label>
   <label>{tr("Last day")}<input type="date" required value={form.until} onChange={e=>setForm({...form,until:e.target.value})}/></label>
   <label>{tr("Reason")}<input required value={form.reason} placeholder={tr("Annual leave")} onChange={e=>setForm({...form,reason:e.target.value})}/></label>
   <button type="submit" disabled={busy}>{tr("Arrange cover")}</button>
  </form>
  {active.length?<ul>{active.map(r=><li key={r.id}>{tr(r.delegatorUserId===session.userId?"Someone covers you":"You cover a colleague")} {tr("from")} {new Date(r.startsAt).toLocaleDateString(locale)} {tr("to")} {new Date(r.endsAt).toLocaleDateString(locale)} — {r.reason}
   {' '}<button type="button" disabled={busy} onClick={()=>void post('approvals/delegations/'+encodeURIComponent(r.id)+'/revoke',{reason:'Ended early by user'},tr("Cover ended."))}>{tr("End cover")}</button></li>)}</ul>:<p>{tr("No cover in place.")}</p>}
 </section>;
}
