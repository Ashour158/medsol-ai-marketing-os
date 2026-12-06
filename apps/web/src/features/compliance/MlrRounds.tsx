"use client";
import {useConfirmDialog} from "../shared/ConfirmDialog";
import {useCallback,useEffect,useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {friendlyError,statusLabel} from "../../lib/k6";

/** Close-out round 2 (E40): formal medical/legal/regulatory review rounds and regulator filings (records only; nothing is sent). */
type Annotation={id:string;round:number;anchor:string;comment:string;reviewRole:string;severity:string;status:string;createdBy:string;resolution:string|null;version:number;onCurrentContent:boolean};
type Rounds={currentRound:number;summary:{rounds:number;open:number;openMustFix:number;approvable:boolean};annotations:Annotation[]};
type Submission={id:string;materialId:string;authority:string;submissionType:string;reference:string|null;status:string;submittedAt:string;dueAt:string|null;
 overdue:boolean;version:number;approvalCode:string;history:{at:string;to:string;note:string}[]};
const ROLE:Record<string,string>={MEDICAL:"Medical",LEGAL:"Legal",REGULATORY:"Regulatory"};
const NEXT:Record<string,string[]>={SUBMITTED:["ACKNOWLEDGED","QUERIED","CLEARED","REJECTED","WITHDRAWN"],ACKNOWLEDGED:["QUERIED","CLEARED","REJECTED","WITHDRAWN"],QUERIED:["SUBMITTED","WITHDRAWN"]};

export function MaterialReviewRound({session,materialId,status,authorId,onChanged}:{session:WorkspaceSession;materialId:string;status:string;authorId:string;onChanged:()=>void}){
 const {askReason}=useConfirmDialog();
 const [data,setData]=useState<Rounds|null>(null),[open,setOpen]=useState(false),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const [draft,setDraft]=useState({anchor:"",comment:"",reviewRole:"MEDICAL",severity:"MUST_FIX"});
 const load=useCallback(async()=>{try{setData(await apiJson<Rounds>("compliance/materials/"+materialId+"/annotations"));}catch(e){setError(friendlyError(e));}},[materialId]);
 useEffect(()=>{if(open)void load();},[open,load]);
 const canReview=can(session,"claims:review")&&authorId!==session.userId,canEdit=can(session,"collateral:edit")||can(session,"campaign:edit");
 async function act(fn:()=>Promise<unknown>){setBusy(true);setError("");try{await fn();await load();onChanged();}catch(e){setError(friendlyError(e));}finally{setBusy(false);}}
 const action=async(a:Annotation,act2:string,prompt:string)=>{const note=await askReason(prompt);if(note)void act(()=>apiJson("compliance/annotations/"+a.id+"/action",{method:"POST",body:{action:act2,note,expectedVersion:a.version}}));};
 return <details onToggle={e=>setOpen((e.target as HTMLDetailsElement).open)} style={{marginTop:8}}>
  <summary>MLR review comments{data?` — ${data.summary.open} open${data.summary.openMustFix?`, ${data.summary.openMustFix} must-fix`:""}`:""}</summary>
  {error&&<p role="alert" style={{color:"var(--danger)"}}>{error}</p>}
  {data&&<>
   {!data.summary.approvable&&<p className="alpha-notice">Approval is blocked until every must-fix comment is resolved in a new version.</p>}
   {!data.annotations.length?<p className="alpha-subtle">No review comments yet.</p>:<ul style={{paddingLeft:16}}>{data.annotations.map(a=><li key={a.id} style={{margin:"6px 0"}}>
    <strong>{ROLE[a.reviewRole]??a.reviewRole} · {a.severity==="MUST_FIX"?"Must fix":"Suggestion"}</strong> <span className="alpha-pill">{statusLabel(a.status)}</span>
    <span className="alpha-subtle"> round {a.round} · at “{a.anchor}”{a.onCurrentContent?"":" · on an earlier version"}</span>
    <div>{a.comment}</div>{a.resolution&&<div className="alpha-subtle">Response: {a.resolution}</div>}
    {a.status==="OPEN"&&canEdit&&<button type="button" disabled={busy} onClick={()=>action(a,"RESOLVE","How was this fixed? (a must-fix needs a new version of the material first)")}>Mark fixed</button>}
    {a.status==="OPEN"&&a.severity==="SUGGESTION"&&canReview&&<button type="button" disabled={busy} onClick={()=>action(a,"WONT_FIX","Why is it fine to leave as is?")}>Accept as is</button>}
    {a.status!=="OPEN"&&can(session,"claims:review")&&<button type="button" disabled={busy} onClick={()=>action(a,"REOPEN","Why is the fix not accepted?")}>Reopen</button>}
   </li>)}</ul>}
   {status==="IN_REVIEW"&&canReview&&<div className="ws-form">
    <label>Where<input value={draft.anchor} placeholder="headline, claims[1], safety section…" onChange={e=>setDraft({...draft,anchor:e.target.value})}/></label>
    <label>Comment<textarea value={draft.comment} onChange={e=>setDraft({...draft,comment:e.target.value})}/></label>
    <label>Review role<select value={draft.reviewRole} onChange={e=>setDraft({...draft,reviewRole:e.target.value})}>{Object.entries(ROLE).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    <label>Severity<select value={draft.severity} onChange={e=>setDraft({...draft,severity:e.target.value})}><option value="MUST_FIX">Must fix</option><option value="SUGGESTION">Suggestion</option></select></label>
    <button type="button" disabled={busy||!draft.anchor||draft.comment.length<3} onClick={()=>void act(async()=>{await apiJson("compliance/materials/"+materialId+"/annotations",{method:"POST",body:draft});setDraft({...draft,anchor:"",comment:""});})}>Add comment</button>
   </div>}
  </>}
 </details>;
}

export function RegulatorSubmissions({session,materials}:{session:WorkspaceSession;materials:{id:string;title:string;status:string;approvalCode:string|null}[]}){
 const {ask}=useConfirmDialog();
 const [list,setList]=useState<Submission[]|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const [form,setForm]=useState({materialId:"",authority:"",submissionType:"NOTIFICATION",reference:"",dueAt:""});
 const load=useCallback(async()=>{try{setList((await apiJson<{submissions:Submission[]}>("compliance/submissions")).submissions);}catch(e){setError(friendlyError(e));setList([]);}},[]);
 useEffect(()=>{void load();},[load]);
 const canManage=can(session,"compliance:manage"),approved=materials.filter(m=>m.status==="APPROVED"&&m.approvalCode);
 async function act(fn:()=>Promise<unknown>){setBusy(true);setError("");try{await fn();await load();}catch(e){setError(friendlyError(e));}finally{setBusy(false);}}
 const move=async(s:Submission,to:string)=>{
  const fields=await ask({title:statusLabel(to),reason:"Review note",
   ...(to==="QUERIED"?{date:"required"}:to==="SUBMITTED"?{date:"optional"}:{})});
  if(!fields)return;
  const {reason:note,date:due}=fields;
  void act(()=>apiJson("compliance/submissions/"+s.id+"/status",{method:"POST",body:{status:to,note,expectedVersion:s.version,...(due?{dueAt:due}:{})}}));};
 return <section><h3>Regulator submissions</h3>
  <p className="alpha-subtle">A record of what your team filed with an authority, and what came back. Nothing is sent from this system.</p>
  {error&&<p role="alert" style={{color:"var(--danger)"}}>{error}</p>}
  {canManage&&<div className="ws-form">
   <label>Approved material<select value={form.materialId} onChange={e=>setForm({...form,materialId:e.target.value})}><option value="">Choose…</option>
    {approved.map(m=><option key={m.id} value={m.id}>{m.title} ({m.approvalCode})</option>)}</select></label>
   <label>Authority<input value={form.authority} onChange={e=>setForm({...form,authority:e.target.value})}/></label>
   <label>Type<select value={form.submissionType} onChange={e=>setForm({...form,submissionType:e.target.value})}>
    {["PRE_VETTING","NOTIFICATION","APPROVAL_REQUEST","QUERY_RESPONSE","OTHER"].map(t=><option key={t} value={t}>{statusLabel(t)}</option>)}</select></label>
   <label>Authority reference<input value={form.reference} onChange={e=>setForm({...form,reference:e.target.value})}/></label>
   <label>Response due (optional)<input type="date" value={form.dueAt} onChange={e=>setForm({...form,dueAt:e.target.value})}/></label>
   <button type="button" disabled={busy||!form.materialId||form.authority.length<2} onClick={()=>void act(()=>apiJson("compliance/submissions",{method:"POST",
    body:{materialId:form.materialId,authority:form.authority,submissionType:form.submissionType,...(form.reference?{reference:form.reference}:{}),...(form.dueAt?{dueAt:form.dueAt}:{})}}))}>Record filing</button>
  </div>}
  {!list?<p role="status">Loading…</p>:!list.length?<p>No filings recorded.</p>:<table><thead><tr><th>Authority</th><th>Material</th><th>Status</th><th>Due</th><th/></tr></thead><tbody>
   {list.map(s=><tr key={s.id}><td>{s.authority}{s.reference?" · "+s.reference:""}</td><td>{s.approvalCode}</td>
    <td>{statusLabel(s.status)}{s.overdue&&<strong style={{color:"var(--danger)"}}> · overdue</strong>}</td><td>{s.dueAt?.slice(0,10)??"—"}</td>
    <td>{canManage&&(NEXT[s.status]??[]).map(to=><button key={to} type="button" disabled={busy} onClick={()=>move(s,to)}>{to==="SUBMITTED"?"Response filed":statusLabel(to)}</button>)}</td></tr>)}
  </tbody></table>}
 </section>;
}
