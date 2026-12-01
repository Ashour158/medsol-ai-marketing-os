"use client";
import {useCallback,useEffect,useState} from "react";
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
 const [requests,setRequests]=useState<WorkflowRequest[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
 const [mayRestart,setMayRestart]=useState<string|null>(null);
 const load=useCallback(async()=>{
  setRequests((await apiJson<WorkflowRequest[]>("approvals/my-workflow-requests")).filter(row=>row.objectType===type));
 },[type]);
 useEffect(()=>{void load().catch(error=>setError(error instanceof Error?error.message:"Could not load saved requests."));},[load]);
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
   setError(e instanceof Error?e.message:tr("Could not continue the request."));
   if(e instanceof Error&&/scope changed|expired|declined|changed audience/i.test(e.message))setMayRestart(row.id);
  }finally{setBusy(false);}
 }
 return <section className="ui-card">
  <h3>{tr("Previous approval requests")}</h3>
  <button type="button" className="ui-btn" disabled={busy} onClick={()=>void load().catch(e=>setError((e as Error).message))}>{tr("Refresh")}</button>
  {error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
  {!requests.length?<p className="ui-empty">{tr("No saved approval requests.")}</p>:<ul>
   {requests.map(row=><li key={row.id}>{row.campaignName??tr("Campaign")} · {tr(row.decision)}
    {row.decision==="PENDING"||row.decision==="APPROVED"?<button type="button" className="ui-btn" disabled={busy} onClick={()=>void act(row,false)}>{tr("Resume request")}</button>:null}
    {row.decision==="REJECTED"||row.decision==="EXPIRED"||mayRestart===row.id?<button type="button" className="ui-btn" disabled={busy} onClick={()=>void act(row,true)}>{tr("Start a new request")}</button>:null}
   </li>)}
  </ul>}
 </section>;
}
