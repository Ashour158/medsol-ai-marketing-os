"use client";
import {useState} from "react";
import {usePilotMessages} from "../lib/pilot-messages";

type Identity={organizationId:string;userId:string;role:string};
type Gate={id:string;owner:string;status:string;evidence:string};
type Readiness={
 asOf:string;verdict:"NOT_CERTIFIED";productionExternalEffectsAuthorized:false;
 counts:Record<string,number>;gates:Gate[];incidentCount:number;
 requiredAction:string;certificationCanBeOverriddenByThisReport:false
};
type Recovery={
 workflowExecutionId:string;status:string;evidenceStatus:string;
 automaticReplayAllowed:false;directStepResumeAllowed:false;
 release:{status:string;signatureTrusted:boolean;digest:string|null};
 lease:{generation:number;expired:boolean;leaseHeld:boolean};
 steps:{stepKey:string;status:string}[];agentProofs:{id:string;status:string;agentId:string}[];
 requiredOperatorAction:string
};
export default function R3AcceptanceStudio({identity}:{identity:Identity|null}){
 const tr=usePilotMessages();
 const [report,setReport]=useState<Readiness|null>(null);
 const [recovery,setRecovery]=useState<Recovery|null>(null);
 const [runId,setRunId]=useState("");
 const [error,setError]=useState("");
 const [loading,setLoading]=useState(false);
 const visible=!!identity&&["ADMIN","SUPER_ADMIN","CMO","MARKETING_DIRECTOR"]
  .includes(identity.role.toUpperCase());
 async function get(path:string){
  const res=await fetch("/api/marketing/architecture/"+path,{
   method:"GET",credentials:"same-origin",cache:"no-store"});
  const data:unknown=await res.json();
  if(!res.ok)throw new Error(data&&typeof data==="object"&&"message" in data?
   String((data as {message:unknown}).message):tr("Read-only audit denied"));
  return data;
 }
 async function act(fn:()=>Promise<void>){
  setLoading(true);setError("");
  try{await fn();}catch(e){
   setError(e instanceof Error?e.message:tr("Audit unavailable"));
  }finally{setLoading(false);}
 }
 if(!visible)return null;
 return <section aria-label={tr("R3 release safety and recovery acceptance")}
  style={{background:"var(--surface)",padding:20,border:"1px solid var(--line-2)",
   borderRadius:12,marginTop:20}}>
   <h3 style={{marginTop:0}}>{tr("R3-J · System-wide Acceptance & Recovery")}</h3>
   <p style={{color:"var(--muted)",fontSize:13}}>
    {tr("Live, read-only evidence from the tenant’s existing engines. Green CI and offline simulation do")}<strong>{tr("not")}</strong> {tr("certify production readiness; no provider account or external operation is used by this panel.")}</p>
   <button disabled={loading}
    style={{padding:"9px 14px",background:"#164b80",color:"white",
     border:0,borderRadius:8,cursor:"pointer",fontWeight:650}}
    onClick={()=>void act(async()=>setReport(await get("readiness") as Readiness))}>
    {tr("Inspect release gates")}</button>
   {report&&<div style={{marginTop:14}}>
    <p style={{fontWeight:700}}>{tr("Release verdict:")} {report.verdict.replaceAll("_"," ")}
     {" · "}{report.incidentCount}  {tr("observed incident(s) in core ledgers")}</p>
    <p style={{fontSize:12,color:"var(--muted)"}}>{report.requiredAction}</p>
    <table style={{width:"100%",borderCollapse:"collapse",fontSize:12}}>
     <thead><tr><th align="left">{tr("Gate / owner")}</th><th align="left">{tr("State")}</th>
      <th align="left">{tr("Evidence limitation")}</th></tr></thead>
     <tbody>{report.gates.map(g=><tr key={g.id}>
      <td style={{padding:8,borderTop:"1px solid var(--line-2)"}}>
       <strong>{g.id}</strong><div>{g.owner}</div></td>
      <td style={{padding:8,borderTop:"1px solid var(--line-2)"}}>{g.status}</td>
      <td style={{padding:8,borderTop:"1px solid var(--line-2)"}}>{g.evidence}</td>
     </tr>)}</tbody>
    </table>
    <details><summary>{tr("Bounded canonical ledger counts")}</summary>
     <pre style={{fontSize:12,whiteSpace:"pre-wrap"}}>
      {JSON.stringify(report.counts,null,2)}</pre>
    </details>
   </div>}
   <h4 style={{marginBottom:7}}>{tr("Offline DAG recovery evidence")}</h4>
   <p style={{fontSize:12,color:"var(--muted)"}}>
    {tr("Inspect an existing workflow run ID before considering operator recovery. This operation cannot retry, approve, publish or change any run state.")}</p>
   <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
    <input aria-label={tr("Offline workflow execution ID")} value={runId}
     onChange={e=>setRunId(e.target.value)}
     style={{minWidth:240,flex:"1 1 250px",padding:"9px 12px",
      borderRadius:8,border:"1px solid var(--line-2)"}}/>
    <button disabled={loading||!runId.trim()}
     style={{padding:"9px 14px",background:"#475569",color:"white",
      border:0,borderRadius:8,cursor:"pointer",fontWeight:650}}
     onClick={()=>void act(async()=>setRecovery(await get(
      "runs/"+encodeURIComponent(runId.trim())+"/recovery") as Recovery))}>
      {tr("Inspect recovery ledger")}</button>
   </div>
   {recovery&&<div style={{marginTop:12,fontSize:12}}>
    <p><strong>{tr("Run:")}</strong> {recovery.workflowExecutionId}
     {" · "}{recovery.status}{" · "}{recovery.evidenceStatus}</p>
    <p><strong>{tr("Release:")}</strong> {recovery.release.status}
     {" "+tr("· Signature trusted:")+" "}{String(recovery.release.signatureTrusted)}</p>
    <p><strong>{tr("Lease generation:")}</strong> {recovery.lease.generation}
     {" "+tr("· Expired:")+" "}{String(recovery.lease.expired)}</p>
    <p><strong>{tr("Next action:")}</strong> {recovery.requiredOperatorAction}</p>
    <p><strong>{tr("Automatic replay:")}</strong>  {tr("prohibited")}</p>
    <details><summary>{tr("Step and agent evidence")}</summary>
     <pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>
      {JSON.stringify({steps:recovery.steps,agents:recovery.agentProofs},null,2)}
     </pre>
    </details>
   </div>}
   {error&&<p role="alert" style={{color:"var(--danger)"}}>{error}</p>}
  </section>;
}
