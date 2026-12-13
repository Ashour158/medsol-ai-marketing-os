"use client";
import {useCallback,useEffect,useRef,useState} from "react";
import {loopError} from "../../lib/desk";
import {apiJson} from "../../lib/workspace-session";
import {usePilotMessages} from "../../lib/pilot-messages";

type WorkflowRequest={
 id:string;objectType:"EmailSend"|"PublicationPlan";campaignName:string|null;
 decision:"PENDING"|"APPROVED"|"REJECTED"|"EXPIRED";body:Record<string,unknown>;
};

export default function WorkflowApprovalRecovery({type,onComplete}:{
 type:WorkflowRequest["objectType"];onComplete:(output:unknown)=>void;
}){
 const tr=usePilotMessages();
 const [reading,setReading]=useState(true);
 const [requests,setRequests]=useState<WorkflowRequest[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
 const [mayRestart,setMayRestart]=useState<string|null>(null);
 const feedbackRef=useRef<HTMLParagraphElement>(null);
 useEffect(()=>{if(message)feedbackRef.current?.focus();},[error,message]);
 const STATUS:Record<WorkflowRequest["decision"],string>={PENDING:"Waiting for a reviewer",APPROVED:"Approved — ready to continue",REJECTED:"Rejected by the reviewer",EXPIRED:"Expired before a decision"};
 const load=useCallback(async()=>{
  setReading(true);setError("");
  try{setRequests((await apiJson<WorkflowRequest[]>("approvals/my-workflow-requests")).filter(row=>row.objectType===type));}finally{setReading(false);}
 },[type]);
 useEffect(()=>{void load().catch(e=>setError(tr(loopError(e))));},[load]);
 async function act(row:WorkflowRequest,restart:boolean){
  setBusy(true);setMessage("");setError("");setMayRestart(null);
  try{
   const result=await apiJson<{status:string}>(type==="EmailSend"?"email/simulations":"publications",{
    method:"POST",body:restart?{...row.body,requestKey:crypto.randomUUID()}:row.body
   });
   if(result.status==="APPROVAL_PENDING")setMessage(tr("Waiting for independent review."));
   else onComplete(result);
   await load();
  }catch(e){
   setError(tr(loopError(e)));
   if(e instanceof Error&&/scope changed|expired|declined|changed audience/i.test(e.message))setMayRestart(row.id);
  }finally{setBusy(false);}
 }
 return <section className="ui-card">
  <h3>{tr("Previous approval requests")}</h3>
  <p className="ui-hint">{tr("Resume continues a request that is still waiting or already approved, with the same content. Start a new request sends it for review again, for example after a rejection or expiry.")}</p>
  <button type="button" className="ui-btn" disabled={busy||reading} onClick={()=>void load().catch(e=>setError(tr(loopError(e))))}>{tr("Refresh")}</button>
  {error&&<p role="alert" ref={feedbackRef} tabIndex={-1} className="ui-feedback ui-feedback-error">{error}</p>}{message&&!error&&<p role="status" ref={feedbackRef} tabIndex={-1} className="ui-feedback">{message}</p>}
  {reading?<p role="status">{tr("Loading…")}</p>:!requests.length&&error?null:!requests.length?<p className="ui-empty">{tr("No saved approval requests.")}</p>:<ul className="ui-list">
   {requests.map(row=><li key={row.id} className="ui-list-item"><span className="ui-list-main"><strong>{row.campaignName??tr("Campaign")}</strong> · {tr(STATUS[row.decision])}</span><span className="ui-list-side">
    {row.decision==="PENDING"||row.decision==="APPROVED"?<button type="button" className="ui-btn" disabled={busy} onClick={()=>void act(row,false)}>{tr("Resume request")}</button>:null}
    {row.decision==="REJECTED"||row.decision==="EXPIRED"||mayRestart===row.id?<button type="button" className="ui-btn" disabled={busy} onClick={()=>void act(row,true)}>{tr("Start a new request")}</button>:null}</span>
   </li>)}
  </ul>}
 </section>;
}
