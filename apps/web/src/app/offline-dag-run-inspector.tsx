"use client";
import {useCallback,useEffect,useState} from "react";
import {readOfflineDagRun,readOutputPin,sameOutputPin,readAssignmentPin,sameAssignmentPin,type OfflineRunView} from "../lib/offline-dag-run";
import {usePilotMessages} from "../lib/pilot-messages";
type Identity={userId:string;organizationId:string;email:string;role:string};
type Approval={id:string;objectType:string;objectId:string;workflowExecutionId:string|null;outputPin?:unknown;assignmentPin?:unknown;
 /** Close-out Z2 / round 2 (WF80): signed acceptance criteria and recorded reviewer uncertainty. */
 contract?:{label?:string;acceptance?:string[];dueAt?:string|null};uncertainty?:{reviewerId:string;unsure:string[];note:string;at:string}[]};
const button={padding:"8px 12px",background:"var(--brand)",border:0,borderRadius:8,
 color:"#fff",cursor:"pointer",fontWeight:650} as const;
export default function OfflineDagRunInspector({runId,identity,refreshKey}:{
 runId:string;identity:Identity;refreshKey:number
}){
 const tr=usePilotMessages();
 const [run,setRun]=useState<OfflineRunView|null>(null);
 const [pending,setPending]=useState<Approval[]>([]);
 const [reason,setReason]=useState("");
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");
 const [busy,setBusy]=useState(false);
 const [confirmed,setConfirmed]=useState<string[]>([]),[resolution,setResolution]=useState("");
 const load=useCallback(async()=>{
  if(!/^[a-zA-Z0-9_-]{1,160}$/.test(runId))throw Error(tr("Valid offline workflow ID required"));
  const [res,inbox]=await Promise.all([
   fetch("/api/marketing/workflows/"+encodeURIComponent(runId),{
    cache:"no-store",credentials:"same-origin"}),
   fetch("/api/marketing/approvals/pending",{
    cache:"no-store",credentials:"same-origin"})
  ]);
  if(!res.ok||!inbox.ok)throw Error(tr("Canonical workflow and approval inbox access required"));
  const ledger:unknown=await res.json(),approvals:unknown=await inbox.json();
  if(!Array.isArray(approvals))throw Error(tr("The approval list could not be read"));
  const projection=readOfflineDagRun(ledger,runId,identity.organizationId);
  const filtered=approvals.filter((a):a is Approval=>{
   if(!a||typeof a!=="object")return false;
   const x=a as Record<string,unknown>;
   return typeof x.id==="string"&&x.workflowExecutionId===runId&&
    x.objectType==="BlueprintWorkflowStep"&&typeof x.objectId==="string";
  });
  if(projection.awaitingApprovalId&&!filtered.some(a=>
    a.id===projection.awaitingApprovalId&&a.objectId===projection.currentStep&&sameOutputPin(projection.outputPin,readOutputPin(a.outputPin))&&sameAssignmentPin(projection.assignmentPin,readAssignmentPin(a.assignmentPin))))
   throw Error(tr("This approval no longer matches the step the workflow is waiting on; refresh"));
  setPending(filtered);setRun(projection);setError("");
 },[runId,identity.organizationId]);
 useEffect(()=>{let active=true;void load().catch(e=>{
  if(active){setRun(null);setError(e instanceof Error?e.message:tr("Unable to inspect run"));}
 });return()=>{active=false;};},[load,refreshKey]);
 async function decide(decision:"APPROVED"|"REJECTED"){
  if(!run||!run.awaitingApprovalId||run.requestedBy===identity.userId||
    (run.assignmentPin!==null&&run.assignmentPin.reviewerUserId!==identity.userId)||
    !pending.some(a=>a.id===run.awaitingApprovalId&&a.objectId===run.currentStep)||
    reason.trim().length<12)return;
  setBusy(true);setError("");setNotice("");
  try{
   const response=await fetch("/api/marketing/approvals/decide",{
    method:"POST",credentials:"same-origin",cache:"no-store",
    headers:{"content-type":"application/json"},
    body:JSON.stringify({organizationId:identity.organizationId,
     approvalId:run.awaitingApprovalId,approverUserId:identity.userId,
     commandId:crypto.randomUUID(),correlationId:crypto.randomUUID(),
     decision,rationale:reason.trim(),
     ...(decision==="APPROVED"&&confirmed.length?{acceptanceConfirmed:confirmed}:{}),
     ...(decision==="APPROVED"&&gate?.uncertainty?.length?{uncertaintyResolution:resolution.trim()}:{})})
   });
   if(!response.ok){
    const data:unknown=await response.json();
    const message=data&&typeof data==="object"&&"message" in data?
     String((data as {message:unknown}).message):"Canonical review was denied";
    throw Error(message);
   }
   await load();setReason("");setConfirmed([]);setResolution("");
   setNotice(decision==="APPROVED"?
    tr("Approved. The workflow can now continue."):
    tr("Canonical rejection recorded; the workflow must remain blocked."));
  }catch(e){setError(e instanceof Error?e.message:tr("Decision denied"));}
  finally{setBusy(false);}
 }
 const gate=pending.find(a=>a.id===run?.awaitingApprovalId);
 const acceptance=gate?.contract?.acceptance??[];
 const iAmUnsure=!!gate?.uncertainty?.some(u=>u.reviewerId===identity.userId);
 async function unsure(){
  if(!gate||reason.trim().length<10)return;
  const items=acceptance.length?acceptance.filter(c=>!confirmed.includes(c)):["Overall outcome"];
  if(!items.length){setError(tr("Leave unticked the criteria you are unsure about"));return;}
  setBusy(true);setError("");setNotice("");
  try{
   const r=await fetch("/api/marketing/approvals/"+encodeURIComponent(gate.id)+"/uncertain",{method:"POST",credentials:"same-origin",cache:"no-store",
    headers:{"content-type":"application/json"},body:JSON.stringify({unsure:items,note:reason.trim()})});
   if(!r.ok){const d:unknown=await r.json().catch(()=>null);throw Error(d&&typeof d==="object"&&"message" in d?String((d as {message:unknown}).message):tr("Could not record uncertainty"));}
   await load();setReason("");setNotice(tr("Recorded. A different reviewer must now decide this step; the requester was told."));
  }catch(e){setError(e instanceof Error?e.message:tr("Could not record uncertainty"));}
  finally{setBusy(false);}
 }
 const canDecide=Boolean(run?.awaitingApprovalId&&run?.requestedBy!==identity.userId&&
  (!run?.assignmentPin||run.assignmentPin.reviewerUserId===identity.userId)&&
  pending.some(a=>a.id===run?.awaitingApprovalId&&a.objectId===run?.currentStep));
 return <section aria-label={tr("Canonical offline workflow run inspector")} style={{
  background:"var(--surface-2)",border:"1px solid var(--line-2)",padding:14,
  borderRadius:10,marginTop:16}}>
  <h4 style={{marginTop:0}}>{tr("Run timeline and review")}</h4>
  <p style={{fontSize:12,color:"var(--muted)"}}>{tr("Read-only step evidence from the tenant-scoped WorkflowExecution ledger. Approval is submitted only to the existing independent ApprovalService. No step is completed directly by this console.")}</p>
  <button style={{...button,background:"#64748b"}} disabled={busy}
   onClick={()=>void load().catch(e=>setError(e instanceof Error?e.message:tr("Refresh failed")))}>
   {tr("Refresh")}</button>
  {run&&<>
   <p role="status" style={{fontSize:13}}>
    {tr("Status:")}{" "}<strong>{run.status}</strong>  {tr("· Completed:")} <strong>{run.completed}/{run.total}</strong> {tr("· Pinned revision:")}{" "}<strong>{run.revision}</strong> {tr("· External effects:")}{" "}<strong>  {tr("DENIED")}</strong>
   </p>
   <p style={{fontSize:12,overflowWrap:"anywhere"}}>
    {tr("Workflow:")} {run.id}  {tr("· Active node:")} {run.currentStep||tr("Queued")}
   </p>
   <div style={{overflowX:"auto"}}>
    <table aria-label={tr("Durable offline workflow steps")} style={{
     borderCollapse:"collapse",fontSize:12,width:"100%"}}>
     <thead><tr><th align="left">{tr("Step")}</th><th align="left">{tr("Type")}</th>
      <th align="left">{tr("Status")}</th><th align="left">{tr("Prerequisites")}</th></tr></thead>
     <tbody>{run.steps.map(s=><tr key={s.key}>
      <td style={{padding:7,borderTop:"1px solid var(--line-2)"}}>{s.key}</td>
      <td style={{padding:7,borderTop:"1px solid var(--line-2)"}}>{s.kind}
       {s.agentId?" · "+s.agentId:""}</td>
      <td style={{padding:7,borderTop:"1px solid var(--line-2)"}}>
       <strong>{s.status}</strong></td>
      <td style={{padding:7,borderTop:"1px solid var(--line-2)"}}>
       {s.predecessors.join(", ")||"—"}</td>
     </tr>)}</tbody>
    </table>
   </div>
   {run.awaitingApprovalId&&<div style={{marginTop:12}}>
    {run.outputPin?<p style={{fontSize:12,overflowWrap:"anywhere"}}>{tr("Exact completed evidence pin:")} <code>{run.outputPin.digest}</code> · {run.outputPin.completedCount}  {tr("completed steps. Server rechecks the evidence before approval and reconciliation.")}</p>:<p style={{fontSize:12}}>{tr("Legacy graph-only review; exact completed-output pin was not captured.")}</p>}
    {run.steps.filter(s=>s.reviewOutput!==null).map(s=><details key={s.id}>
     <summary>{tr("Completed agent output:")} {s.key}</summary>
     <pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",maxHeight:300,overflow:"auto",fontSize:12}}>{JSON.stringify(s.reviewOutput,null,2)}</pre>
    </details>)}
    {run.assignmentPin&&<p style={{fontSize:12,overflowWrap:"anywhere"}}>{tr("Assigned reviewer:")} <strong>{run.assignmentPin.reviewerUserId===identity.userId?tr("You"):run.assignmentPin.reviewerUserId}</strong>  {tr("· Only this currently eligible independent reviewer may decide.")}</p>}
    <p style={{fontSize:13}}>{tr("Human decision needed for")} <strong>{run.currentStep}</strong>.
     {run.requestedBy===identity.userId?
      " "+tr("The requesting operator cannot approve their own workflow."):
      " "+tr("Only an independent authorized reviewer may decide.")}</p>
    {acceptance.length>0&&<fieldset style={{fontSize:12,border:"1px solid var(--line-2)",borderRadius:8,marginBottom:8}}>
     <legend>{tr("Acceptance criteria")}{gate?.contract?.label?" — "+gate.contract.label:""}  {tr("(tick each one you checked)")}</legend>
     {acceptance.map(c=><label key={c} style={{display:"block"}}><input type="checkbox" checked={confirmed.includes(c)}
      onChange={e=>setConfirmed(e.target.checked?[...confirmed,c]:confirmed.filter(x=>x!==c))}/> {c}</label>)}
    </fieldset>}
    {!!gate?.uncertainty?.length&&<div role="note" style={{fontSize:12,background:"var(--warn-50)",border:"1px solid #fdba74",borderRadius:8,padding:8,marginBottom:8}}>
     <strong>{tr("A reviewer was unsure.")}</strong>{gate.uncertainty.map((u,i)=><div key={i}>{u.reviewerId===identity.userId?tr("You"):u.reviewerId}: {u.unsure.join("; ")} — {u.note}</div>)}
     {iAmUnsure?<div>{tr("You cannot approve this step now; a different reviewer must, or you can reject it.")}</div>:
      <label style={{display:"block",marginTop:6}}>{tr("How was this resolved? (required to approve)")}<textarea aria-label={tr("Uncertainty resolution")} value={resolution}
       onChange={e=>setResolution(e.target.value)} style={{display:"block",width:"100%",boxSizing:"border-box",minHeight:50}}/></label>}
    </div>}
    <label style={{fontSize:12,display:"block"}}>
     {tr("Independent reviewer rationale (minimum 12 characters)")}<textarea aria-label={tr("Offline workflow decision rationale")}
      value={reason} onChange={e=>setReason(e.target.value)}
      style={{display:"block",width:"100%",boxSizing:"border-box",
       minHeight:70,padding:9,border:"1px solid var(--line-2)",borderRadius:8}}/>
    </label>
    <div style={{display:"flex",gap:8,marginTop:9}}>
     <button disabled={busy||!canDecide||reason.trim().length<12||iAmUnsure||confirmed.length<acceptance.length||(!!gate?.uncertainty?.length&&resolution.trim().length<10)}
      style={button} onClick={()=>void decide("APPROVED")}>{tr("Approve step")}</button>
     <button disabled={busy||!canDecide||reason.trim().length<12}
      style={{...button,background:"var(--danger)"}}
      onClick={()=>void decide("REJECTED")}>{tr("Reject step")}</button>
     <button disabled={busy||!canDecide||reason.trim().length<10}
      style={{...button,background:"var(--warn)"}} title={tr("Leave unticked what you are unsure about; your note goes to the requester")}
      onClick={()=>void unsure()}>{tr("I'm unsure — ask another reviewer")}</button>
    </div>
   </div>}
  </>}
  {notice&&<p role="status">{notice}</p>}
  {error&&<p role="alert" style={{fontSize:12,color:"var(--danger)"}}>{error}</p>}
 </section>;
}
