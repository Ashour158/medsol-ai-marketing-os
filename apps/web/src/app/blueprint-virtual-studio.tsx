"use client";
import StructuredJson from "../features/shared/StructuredJson";
import {useMemo,useState} from "react";
import OfflineDagGraphEditor from "./offline-dag-graph-editor";
import {readOfflineEditorManifest} from "../lib/offline-dag-graph";
import {prepareOfflineWorkflowDraft} from "../lib/blueprint-offline-handoff";
import {usePilotMessages} from "../lib/pilot-messages";

const EXAMPLE=JSON.stringify({
 id:"campaign-creative-review",version:1,nodes:[
  {id:"start",type:"TRIGGER"},
  {id:"cmo",type:"AGENT_TASK",agentId:"MKT-CMO-001",maxSeconds:90},
  {id:"parallel",type:"PARALLEL"},
  {id:"copy",type:"AGENT_TASK",agentId:"MKT-CONT-001",maxSeconds:120},
  {id:"creative",type:"AGENT_TASK",agentId:"MKT-CREATIVE-001",maxSeconds:120},
  {id:"join",type:"JOIN"},
  {id:"human",type:"APPROVAL"},
  {id:"schedule",type:"SCHEDULE"},
  {id:"end",type:"END"}
 ],edges:[
  {from:"start",to:"cmo"},{from:"cmo",to:"parallel"},
  {from:"parallel",to:"copy"},{from:"parallel",to:"creative"},
  {from:"copy",to:"join"},{from:"creative",to:"join"},
  {from:"join",to:"human"},{from:"human",to:"schedule"},
  {from:"schedule",to:"end"}
 ]
},null,2);
const BOUNDED_EXAMPLE=JSON.stringify({id:"offline-science-review",version:1,nodes:[
 {id:"start",type:"TRIGGER"},{id:"science",type:"AGENT_TASK",agentId:"MKT-SCI-001",maxSeconds:45},
 {id:"review",type:"APPROVAL"},{id:"end",type:"END"}],edges:[
 {from:"start",to:"science"},{from:"science",to:"review"},{from:"review",to:"end"}]},null,2);
type Issue={code:string;detail:string;nodeId?:string};
type VirtualStep={order:number;nodeId:string;nodeType:string;kind:string;
 agentId:string|null;predecessors:string[];downstream:string[];
 requiresHumanDecision:boolean};
type Result={status:"SIMULATED"|"BLOCKED";saved:boolean;replayed:boolean;
 workflowExecutionId:string|null;preview:{
 validDraft:boolean;stepCount:number;steps:VirtualStep[];issues:Issue[];
 virtualAgentTasks:number;humanDecisionNodes:number;virtualWaitNodes:number;
 realAgentExecutions:0;actualModelCalls:0;actualMcpCalls:0;
 actualA2aCalls:0;actualDomainWrites:0;providerRequestsMade:0;
 executable:false;deployAuthorized:false;externalEffectsAuthorized:false;
 }};
const button={background:"var(--brand)",color:"white",border:0,borderRadius:8,
 padding:"10px 16px",cursor:"pointer",fontWeight:650} as const;
export function BlueprintVirtualStudio({onPrepareOfflineWorkflow}:{
 onPrepareOfflineWorkflow?:(json:string)=>void
}){
 const tr=usePilotMessages();
 const [draft,setDraft]=useState(EXAMPLE);
 const [requestKey,setRequestKey]=useState("");
 const [result,setResult]=useState<Result|null>(null);
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 const [handoffNotice,setHandoffNotice]=useState("");
 const editableManifest=useMemo(()=>{try{const raw=JSON.parse(draft);return JSON.stringify(readOfflineEditorManifest(JSON.stringify({draft:raw,canaryPercent:100,maxSteps:Math.max(8,raw.nodes.length),executionMode:"DETERMINISTIC_NO_MODEL"})));}catch{return null;}},[draft]);
 const handleChange=(s:string)=>{setDraft(s);setRequestKey("");setResult(null);setError("");setHandoffNotice("");};
 async function run(){
  setBusy(true);setError("");
  try{
   let data:unknown;
   try{data=JSON.parse(draft);}catch{throw new Error(tr("Please provide valid workflow JSON"));}
   const key=requestKey||crypto.randomUUID();
   if(!requestKey)setRequestKey(key);
   const response=await fetch("/api/marketing/architecture/blueprint/simulate",{
    method:"POST",credentials:"same-origin",cache:"no-store",
    headers:{"content-type":"application/json"},
    body:JSON.stringify({draft:data,requestKey:key})
   });
   const parsed:unknown=await response.json();
   if(!response.ok){
    const msg=parsed&&typeof parsed==="object"&&"message" in parsed?
     String((parsed as {message:unknown}).message):
     "Virtual workflow simulation was not authorized";
    throw new Error(msg);
   }
   setResult(parsed as Result);
  }catch(e){setError(e instanceof Error?e.message:tr("Unable to simulate workflow"));}
  finally{setBusy(false);}
 }
 return <section aria-label={tr("R3 Blueprint and Workflow virtual studio")}
  style={{marginTop:18,padding:16,border:"1px solid var(--line-2)",
   borderRadius:12,background:"var(--surface-2)"}}>
  <h4 style={{marginTop:0}}>{tr("R3 · Blueprint & Workflow Simulation Studio")}</h4>
  <p style={{fontSize:13,color:"var(--muted)"}}>
   {tr("Author a versioned DAG using canonical agents. Preview execution order, parallel handoffs, human approval and schedule boundaries. The plan is persisted to the existing workflow ledger, but")}<strong>{tr("nothing is deployed, no AI model is called, and no provider is contacted.")}</strong>
  </p>
  <div className="alpha-notice">
   <strong>{tr("Visual authoring")}</strong><p>{tr("Start with a bounded offline draft to edit nodes and connections. Advanced virtual-only definitions stay intact; they are never silently converted.")}</p>
   <button type="button" disabled={busy} onClick={()=>handleChange(BOUNDED_EXAMPLE)}>{tr("Start bounded visual blueprint")}</button>
  </div>
  {editableManifest&&<fieldset disabled={busy} style={{border:0,padding:0,margin:0}}><OfflineDagGraphEditor json={editableManifest} onChange={next=>handleChange(JSON.stringify(readOfflineEditorManifest(next).draft,null,2))}/></fieldset>}
  <StructuredJson label={tr("Versioned workflow definition")} value={draft} onChange={handleChange} disabled={busy} file/>
  <div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:10}}>
   <button style={button} disabled={busy} onClick={()=>void run()}>
    {busy?tr("Validating…"):tr("Simulate blueprint · No execution")}
   </button>
   <button style={{...button,background:"#475569"}} disabled={busy}
    onClick={()=>handleChange(EXAMPLE)}>{tr("Load safe example")}</button>
  </div>
  {error&&<p role="alert" style={{color:"var(--danger)",fontSize:13}}>{error}</p>}
  {handoffNotice&&<p role="status" style={{fontSize:13,color:"var(--brand)"}}>{handoffNotice}</p>}
  {onPrepareOfflineWorkflow&&result?.status==="SIMULATED"&&
   result.preview.validDraft&&<button type="button" style={{...button,marginTop:10}}
    disabled={busy}
    onClick={()=>{
     try{
      const manifest=prepareOfflineWorkflowDraft(JSON.parse(draft) as unknown);
      onPrepareOfflineWorkflow(JSON.stringify(manifest,null,2));
      setError("");
      setHandoffNotice("Prepared a bounded offline workflow draft in Workflow Studio. It is NOT signed, approved, activated or executable until the canonical server release process authorizes it.");
     }catch(e){setHandoffNotice("");
      setError(e instanceof Error?e.message:tr("Offline handoff not permitted"));}
    }}>
    {tr("Prepare for signed offline Workflow Studio")}</button>}
  {result&&<div style={{marginTop:14}}>
   <p role="status" style={{fontSize:13}}>
    {tr("Result:")}{" "}<strong>{result.status}</strong> {tr("· Durable workflow ID:")}{" "}<strong>{result.workflowExecutionId??tr("Not saved")}</strong> {tr("· Replay:")}{" "}<strong>{result.replayed?tr("yes"):tr("no")}</strong>
   </p>
   <p style={{color:"var(--muted)",fontSize:12}}>
    {tr("Virtual agent tasks:")}{result.preview.virtualAgentTasks} {tr("· Human gates:")}{result.preview.humanDecisionNodes} {tr("· Scheduled/event waits:")}{result.preview.virtualWaitNodes} {tr("· Real model, MCP, A2A and provider calls:")}{" "}<strong>0</strong>{tr(". External effect permission:")}{" "}<strong>{tr("DENIED")}</strong>.
   </p>
   {result.preview.issues.length>0&&<ul style={{color:"var(--danger)",fontSize:12}}>
    {result.preview.issues.map((issue,i)=><li key={i}>
     {issue.code}: {issue.detail}{issue.nodeId?" ("+issue.nodeId+")":""}
    </li>)}
   </ul>}
   {result.preview.steps.length>0&&<div style={{overflowX:"auto"}}>
    <table style={{width:"100%",borderCollapse:"collapse",fontSize:12}}>
     <thead><tr><th align="left">{tr("Order")}</th><th align="left">{tr("Node")}</th>
      <th align="left">{tr("Virtual action")}</th><th align="left">{tr("Prerequisites")}</th></tr></thead>
     <tbody>{result.preview.steps.map(step=><tr key={step.nodeId}>
      <td style={{padding:"6px 8px",borderTop:"1px solid var(--line-2)"}}>{step.order}</td>
      <td style={{padding:"6px 8px",borderTop:"1px solid var(--line-2)"}}>
       {step.nodeId} · {step.nodeType}</td>
      <td style={{padding:"6px 8px",borderTop:"1px solid var(--line-2)"}}>
       {step.kind.replaceAll("_"," ")}
       {step.agentId?" · "+step.agentId:""}</td>
      <td style={{padding:"6px 8px",borderTop:"1px solid var(--line-2)"}}>
       {step.predecessors.join(", ")||"—"}</td>
     </tr>)}</tbody>
    </table>
   </div>}
  </div>}
 </section>;
}
