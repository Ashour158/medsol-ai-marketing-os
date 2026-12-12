"use client";
import StructuredJson from "../features/shared/StructuredJson";
import {useEffect,useState} from "react";
import OfflineDagGraphEditor from "./offline-dag-graph-editor";
import OfflineDagRunInspector from "./offline-dag-run-inspector";
import {offlineDagRunScope,mayReuseOfflineDagRequestKey} from "../lib/offline-dag-run-scope";
import {readOfflineEditorManifest} from "../lib/offline-dag-graph";
import {usePilotMessages} from "../lib/pilot-messages";
type Identity={userId:string;organizationId:string;email:string;role:string};
type Release={id:string;blueprintId:string;revision:number;digest:string;
 status:string;canaryPercent:number;stepCount:number;signatureTrusted:boolean;
 externalEffectsAuthorized:false};
const EXAMPLE=JSON.stringify({draft:{id:"offline-science-review",version:1,nodes:[
 {id:"start",type:"TRIGGER"},
 {id:"science",type:"AGENT_TASK",agentId:"MKT-SCI-001",maxSeconds:45},
 {id:"review",type:"APPROVAL"},{id:"end",type:"END"}
 ],edges:[{from:"start",to:"science"},{from:"science",to:"review"},
 {from:"review",to:"end"}]},canaryPercent:100,maxSteps:8,
 executionMode:"DETERMINISTIC_NO_MODEL"},null,2);
const button={padding:"9px 13px",borderRadius:8,border:0,color:"#fff",
 background:"var(--brand)",cursor:"pointer",fontWeight:650} as const;
const field={padding:9,border:"1px solid var(--line-2)",borderRadius:8,
 width:"100%",boxSizing:"border-box" as const};
export default function OfflineDagStudio({identity,importedWorkflow}:{
 identity:Identity|null;
 importedWorkflow?:{organizationId:string;manifest:string;revision:number}|null
}){
 const tr=usePilotMessages();
 const [releases,setReleases]=useState<Release[]>([]);
 const [manifest,setManifest]=useState(EXAMPLE);
 const [signature,setSignature]=useState("");
 const [signerKeyId,setSignerKeyId]=useState("");
 const [blueprintId,setBlueprintId]=useState("offline-science-review");
 const [objective,setObjective]=useState("Evidence-based scientific education");
 const [market,setMarket]=useState("");
 const [notBefore,setNotBefore]=useState("");
 const [expiresAt,setExpiresAt]=useState("");
 const [taskDeadlines,setTaskDeadlines]=useState("");
 const [reviewerAssignments,setReviewerAssignments]=useState("");
 const [recurring,setRecurring]=useState(false);
 const [firstAt,setFirstAt]=useState("");
 const [intervalDays,setIntervalDays]=useState("1");
 const [occurrenceCount,setOccurrenceCount]=useState("3");
 const [windowMinutes,setWindowMinutes]=useState("120");
 const [seriesId,setSeriesId]=useState("");
 const [seriesView,setSeriesView]=useState<{seriesId:string;status:string;occurrences:{id:string;index:number;status:string;currentStep:string;startWindow:{notBefore:string;expiresAt:string}}[]}|null>(null);
 const [runKey,setRunKey]=useState("");
 const [runKeyScope,setRunKeyScope]=useState("");
 const [runId,setRunId]=useState("");
 const [lookupRunId,setLookupRunId]=useState("");
 const [runRefreshKey,setRunRefreshKey]=useState(0);
 const [runState,setRunState]=useState<unknown>(null);
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 const [reason,setReason]=useState("");
 const [handoffNotice,setHandoffNotice]=useState("");
 async function call(path:string,body?:unknown):Promise<unknown>{
  const response=await fetch("/api/marketing/architecture/"+path,{
   method:body===undefined?"GET":"POST",credentials:"same-origin",
   cache:"no-store",
   ...(body===undefined?{}:{headers:{"content-type":"application/json"},
    body:JSON.stringify(body)})
  });
  const result:unknown=await response.json();
  if(!response.ok){
   const message=result&&typeof result==="object"&&"message" in result?
    String((result as {message:unknown}).message):
    "Not authorized or offline workflow runtime unavailable";
   throw new Error(message);
  }
  return result;
 }
 async function refresh(){
  const all=await call("deployments");
  setReleases(Array.isArray(all)?all as Release[]:[]);
 }
 useEffect(()=>{if(identity&&["ADMIN","SUPER_ADMIN"].includes(identity.role.toUpperCase())){
  void refresh().catch(e=>setError(e instanceof Error?e.message:tr("Unable to load")));
 }},[identity?.userId,identity?.organizationId,identity?.role]);
 useEffect(()=>{
  if(!identity||!importedWorkflow||
     importedWorkflow.organizationId!==identity.organizationId)return;
  try{
   const parsed=readOfflineEditorManifest(importedWorkflow.manifest);
   setManifest(JSON.stringify(parsed,null,2));
   setBlueprintId(parsed.draft.id);
   setSignature("");setSignerKeyId("");setRunKey("");setRunKeyScope("");
   setRunId("");setLookupRunId("");setRunState(null);setError("");
   setHandoffNotice("Unsigned draft imported from Blueprint Studio. Independent signature, maker-checker approval and explicit activation are still required.");
  }catch(e){
   setHandoffNotice("");
   setError(e instanceof Error?e.message:tr("Blueprint handoff invalid"));
  }
 },[identity?.organizationId,importedWorkflow?.revision]);
 async function task(action:()=>Promise<void>){
  setBusy(true);setError("");
  try{await action();}catch(e){setError(e instanceof Error?e.message:tr("Operation failed"));}
  finally{setBusy(false);}
 }
 if(!identity||!["ADMIN","SUPER_ADMIN"].includes(identity.role.toUpperCase()))return null;
 const active=releases.find(r=>r.blueprintId===blueprintId&&r.status==="ACTIVE");
 const selected=releases.filter(r=>r.blueprintId===blueprintId);
 const currentRunScope=offlineDagRunScope({organizationId:identity.organizationId,blueprintId,activeReleaseId:active?.id??"",objective,market})+JSON.stringify([notBefore,expiresAt,taskDeadlines,reviewerAssignments,recurring,firstAt,intervalDays,occurrenceCount,windowMinutes]);
 return <section aria-label={tr("Signed offline workflow console")} style={{
  border:"1px solid var(--line-2)",background:"var(--surface)",padding:18,borderRadius:12,
  marginTop:20}}>
  <h3 style={{marginTop:0}}>{tr("Signed offline workflows")}</h3>
  {handoffNotice&&<p role="status" style={{color:"var(--brand)",fontSize:13}}>{handoffNotice}</p>}
  <p style={{fontSize:13,color:"var(--muted)"}}>
   {tr("Manage independently reviewed, signed versions of workflows.")}<strong>{tr("Internal deterministic execution only:")}</strong> {tr("no provider calls, no AI inference, no external publishing or tool invocation. Runtime is disabled unless explicitly enabled by the server operator.")}</p>
  <p style={{fontSize:12,color:"var(--warn)"}}>
   {tr("Sign release manifests with your separately governed Ed25519 signing process. Never paste private keys into this console. A draft alone cannot be activated.")}</p>
   <StructuredJson label={tr("Compiled offline workflow")} value={manifest} disabled={busy} file
    onChange={value=>{setManifest(value);setSignature("");}}/>
  <OfflineDagGraphEditor json={manifest} onChange={next=>{
   setManifest(next);setSignature("");setRunKey("");
  }}/>
  <details style={{marginTop:10}}>
   <summary>{tr("Advanced: enter offline signing evidence")}</summary>
   <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:12}}>
   <label style={{fontSize:13}}>{tr("Trusted signer key ID")}<input value={signerKeyId} onChange={e=>setSignerKeyId(e.target.value)}
     placeholder={tr("Configured public signer ID")} style={field}/></label>
   <label style={{fontSize:13}}>{tr("Ed25519 signature (base64url)")}<input value={signature} onChange={e=>setSignature(e.target.value)}
     placeholder={tr("Signed digest, never a private key")} style={field}/></label>
   </div>
  </details>
  <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:12}}>
   <button disabled={busy} style={button} onClick={()=>void task(async()=>{
    const parsed=JSON.parse(manifest) as unknown;
    await call("deployments",{manifest:parsed,signature,signerKeyId});
    await refresh();
   })}>{tr("Propose signed version")}</button>
   <button disabled={busy} style={{...button,background:"#64748b"}}
    onClick={()=>void task(refresh)}>{tr("Refresh release history")}</button>
  </div>
  <label style={{fontSize:13,display:"block",marginTop:16}}>{tr("Blueprint ID")}<input value={blueprintId} onChange={e=>{setBlueprintId(e.target.value);setRunKey("");setRunKeyScope("");setRunId("");setRunState(null);}}
    style={field}/></label>
  <div style={{overflowX:"auto",marginTop:12}}>
   <table style={{borderCollapse:"collapse",width:"100%",fontSize:12}}>
    <thead><tr><th align="left">{tr("Revision")}</th><th align="left">{tr("Status")}</th>
     <th align="left">{tr("Trust")}</th><th align="left">{tr("Canary")}</th>
     <th align="left">{tr("Actions")}</th></tr></thead>
    <tbody>{selected.map(release=><tr key={release.id}>
     <td style={{padding:8,borderTop:"1px solid var(--line-2)"}}>{release.revision}</td>
     <td style={{padding:8,borderTop:"1px solid var(--line-2)"}}>{release.status}</td>
     <td style={{padding:8,borderTop:"1px solid var(--line-2)"}}>
      {release.signatureTrusted?tr("Trusted"):tr("Not trusted")}</td>
     <td style={{padding:8,borderTop:"1px solid var(--line-2)"}}>{release.canaryPercent}%</td>
     <td style={{padding:8,borderTop:"1px solid var(--line-2)"}}>
      <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
       {release.status==="PROPOSED"&&<button disabled={busy} style={button}
        onClick={()=>void task(async()=>{await call("deployments/"+
         encodeURIComponent(release.id)+"/approve",{
          expectedRevision:release.revision});await refresh();
        })}>{tr("Approve (different admin)")}</button>}
       {["APPROVED","SUPERSEDED"].includes(release.status)&&
        <button disabled={busy} style={button}
         onClick={()=>void task(async()=>{await call("deployments/"+
          encodeURIComponent(release.id)+"/activate",{
           expectedActiveRevision:active?.revision??0});await refresh();
         })}>{release.status==="SUPERSEDED"?tr("Rollback to version"):tr("Activate")}</button>}
       {release.status!=="REVOKED"&&<button disabled={busy||reason.trim().length<12}
        style={{...button,background:"var(--danger)"}}
        onClick={()=>void task(async()=>{await call("deployments/"+
         encodeURIComponent(release.id)+"/revoke",{reason});await refresh();
        })}>{tr("Revoke")}</button>}
      </div>
     </td>
    </tr>)}</tbody>
   </table>
  </div>
  <label style={{fontSize:13,display:"block",marginTop:12}}>{tr("Revocation reason (12+ characters)")}<input value={reason} onChange={e=>setReason(e.target.value)} style={field}/></label>
  <h4>{tr("Offline workflow run")}</h4>
  <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(210px,1fr))",gap:10}}>
   <label style={{fontSize:13}}>{tr("Objective")}<input value={objective} onChange={e=>{setObjective(e.target.value);setRunKey("");setRunKeyScope("");}} style={field}/></label>
   <label style={{fontSize:13}}>{tr("Market (optional)")}<input value={market} onChange={e=>{setMarket(e.target.value);setRunKey("");setRunKeyScope("");}} style={field}/></label>
   <label style={{fontSize:13}}>{tr("Stable request key")}<input value={runKey} onChange={e=>{setRunKey(e.target.value);setRunKeyScope(currentRunScope);}}
     placeholder={tr("Auto-created once")} style={field}/></label>
  </div>
  <details style={{marginTop:12,border:"1px solid var(--line-2)",padding:12,borderRadius:8}}>
   <summary>{tr("Advanced: start windows, task deadlines and reviewer assignments")}</summary>
   <p style={{fontSize:12,color:"var(--muted)"}}>{tr("A bounded start window prevents early execution. An authorized operator still advances the run manually; this does not enable automatic or recurring execution. Deadline targets are measured from the actual trigger, not the launch time.")}</p>
   <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:10}}>
    <label style={{fontSize:12}}>{tr("Start not before (UTC ISO 8601)")}<input value={notBefore} onChange={e=>setNotBefore(e.target.value)} placeholder={tr("YYYY-MM-DDTHH:mm:ss.sssZ")} style={field}/></label>
    <label style={{fontSize:12}}>{tr("Start window expiry (UTC ISO 8601)")}<input value={expiresAt} onChange={e=>setExpiresAt(e.target.value)} placeholder={tr("YYYY-MM-DDTHH:mm:ss.sssZ")} style={field}/></label>
   </div>
   <label style={{fontSize:12,display:"block",marginTop:8}}>{tr("Task deadline targets (one signed step ID and minutes per line, e.g. review:120)")}<textarea value={taskDeadlines} onChange={e=>setTaskDeadlines(e.target.value)} style={{...field,minHeight:60}}/>
   </label>
   <label style={{fontSize:12,display:"block",marginTop:8}}>{tr("Independent reviewer assignments (one signed human step ID:tenant user ID per line)")}<textarea aria-label={tr("Independent reviewer assignments")} value={reviewerAssignments} onChange={e=>setReviewerAssignments(e.target.value)} style={{...field,minHeight:60}}/>
   </label>
   <p style={{fontSize:12,color:"var(--muted)"}}>{tr("Optional. Only a currently eligible independent tenant reviewer may decide an assigned step. Assignment does not grant approval permission and cannot be edited after launch.")}</p>
  </details>
  <details style={{marginTop:12,border:"1px solid var(--line-2)",padding:12,borderRadius:8}}>
   <summary>{tr("Bounded recurring workflow series")}</summary>
   <label style={{display:"block",fontSize:13,marginTop:8}}><input type="checkbox" checked={recurring} onChange={e=>setRecurring(e.target.checked)}/>  {tr("Automatically dispatch a finite series (offline worker must be enabled)")}</label>
   {recurring&&<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:8}}>
    <label style={{fontSize:12}}>{tr("First occurrence UTC ISO instant")}<input value={firstAt} onChange={e=>setFirstAt(e.target.value)} placeholder={tr("YYYY-MM-DDTHH:mm:ss.sssZ")} style={field}/></label>
    <label style={{fontSize:12}}>{tr("Interval in UTC days (1–7)")}<input type="number" min="1" max="7" value={intervalDays} onChange={e=>setIntervalDays(e.target.value)} style={field}/></label>
    <label style={{fontSize:12}}>{tr("Occurrences (2–7)")}<input type="number" min="2" max="7" value={occurrenceCount} onChange={e=>setOccurrenceCount(e.target.value)} style={field}/></label>
    <label style={{fontSize:12}}>{tr("Start window in minutes (5–720)")}<input type="number" min="5" max="720" value={windowMinutes} onChange={e=>setWindowMinutes(e.target.value)} style={field}/></label>
   </div>}
   <p style={{fontSize:12,color:"var(--muted)"}}>{tr("Finite UTC cadence, no catch-up outside the allowed window, no automatic approval. Do not set a separate single-run window. Cancelling stops future starts; already-started work is handed back to an operator.")}</p>
  </details>
  {runKey&&!mayReuseOfflineDagRequestKey(runKey,runKeyScope,currentRunScope)&&
   <p role="status" style={{fontSize:12,color:"var(--warn)"}}>
    {tr("Signed release or run inputs changed. A fresh idempotency key will be generated on launch.")}</p>}
  <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:12}}>
   <button disabled={busy||!active} style={button}
    onClick={()=>void task(async()=>{
     const key=mayReuseOfflineDagRequestKey(runKey,runKeyScope,currentRunScope)
      ?runKey:crypto.randomUUID();
     if(key!==runKey)setRunKey(key);
     setRunKeyScope(currentRunScope);
     if(Boolean(notBefore.trim())!==Boolean(expiresAt.trim()))throw Error(tr("Both start-window instants are required"));
     const deadlines=taskDeadlines.split(/\r?\n/).map(line=>line.trim()).filter(Boolean).map(line=>{
      const m=/^([a-zA-Z0-9_-]{1,80}):([1-9][0-9]{0,4})$/.exec(line);
      if(!m)throw Error(tr("Use signed step ID:minutes for every deadline"));
      return{stepKey:m[1],dueMinutes:Number(m[2])};
     });
     const assignments=reviewerAssignments.split(/\r?\n/).map(line=>line.trim()).filter(Boolean).map(line=>{
      const m=/^([a-zA-Z0-9_-]{1,80}):([a-zA-Z0-9_-]{1,160})$/.exec(line);
      if(!m)throw Error(tr("Use signed human step ID:tenant reviewer user ID for every assignment"));
      return{stepKey:m[1],reviewerUserId:m[2]};
     });
     const workControl=notBefore.trim()||deadlines.length||assignments.length?{schema:"medsol.wf54-work-control.v1",startWindow:notBefore.trim()?{notBefore:notBefore.trim(),expiresAt:expiresAt.trim()}:null,deadlines,...(assignments.length?{assignments}:{})}:undefined;
     if(recurring&&(notBefore.trim()||expiresAt.trim()))throw Error(tr("Recurring series owns its own start windows"));
     const recurrence=recurring?{firstAt:firstAt.trim(),intervalDays:Number(intervalDays),count:Number(occurrenceCount),windowMinutes:Number(windowMinutes)}:undefined;
     const result=await call("runs",{blueprintId,requestKey:key,objective,market,...(workControl?{workControl}:{}),...(recurrence?{recurrence}:{})}) as
      {workflowExecutionId:string|null;status:string;seriesId?:string;occurrences?:NonNullable<typeof seriesView>["occurrences"]};
     if(result.seriesId&&result.occurrences){setSeriesId(result.seriesId);setSeriesView({seriesId:result.seriesId,status:result.status,occurrences:result.occurrences});}
     else{setSeriesId("");setSeriesView(null);}
     if(result.workflowExecutionId){setRunId(result.workflowExecutionId);setRunRefreshKey(k=>k+1);}
     setRunState(result);
    })}>{tr("Launch canary-assigned run")}</button>
   <button disabled={busy||!runId} style={button}
    onClick={()=>void task(async()=>{
      setRunState(await call("runs/"+encodeURIComponent(runId)+"/tick",{}));
      setRunRefreshKey(k=>k+1);
     })}>{tr("Advance bounded steps")}</button>
   <button disabled={busy||!runId} style={{...button,background:"#64748b"}}
    onClick={()=>void task(async()=>{
     const response=await fetch("/api/marketing/workflows/"+encodeURIComponent(runId),
      {cache:"no-store",credentials:"same-origin"});
     if(!response.ok)throw new Error(tr("Unable to retrieve workflow history"));
     setRunState(await response.json() as unknown);
     setRunRefreshKey(k=>k+1);
    })}>{tr("Inspect full ledger")}</button>
  </div>
  <details><summary>{tr("Advanced: look up a run or recurring series by reference")}</summary>
  <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"end",marginTop:14}}>
   <label style={{fontSize:12,flex:"1 1 240px"}}>{tr("Inspect a signed workflow run")}<input aria-label={tr("Inspect existing offline workflow ID")} style={field}
     value={lookupRunId} onChange={e=>setLookupRunId(e.target.value.trim())}
     placeholder={tr("Paste a tenant-owned workflow ID")}/></label>
   <button style={{...button,background:"#475569"}}
    disabled={busy||!/^[a-zA-Z0-9_-]{1,160}$/.test(lookupRunId)}
    onClick={()=>{setRunId(lookupRunId);setRunRefreshKey(k=>k+1);}}>
    {tr("Open offline workflow timeline")}</button>
  </div>
  <div style={{marginTop:14,border:"1px solid var(--line-2)",padding:12,borderRadius:8}}>
   <label style={{fontSize:12}}>{tr("Recurring series ID")}<input value={seriesId} onChange={e=>{setSeriesId(e.target.value.trim());setSeriesView(null);}} style={field}/></label>
   <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:8}}>
    <button disabled={busy||!/^dag-series-[a-f0-9]{64}$/.test(seriesId)} style={button} onClick={()=>void task(async()=>{setSeriesView(await call("series/"+encodeURIComponent(seriesId)) as NonNullable<typeof seriesView>);})}>{tr("Inspect recurring series")}</button>
    <button disabled={busy||seriesView?.status!=="ACTIVE"||seriesView.seriesId!==seriesId} style={{...button,background:"var(--danger)"}} onClick={()=>void task(async()=>{setSeriesView(await call("series/"+encodeURIComponent(seriesId)+"/cancel",{}) as NonNullable<typeof seriesView>);setRunRefreshKey(k=>k+1);})}>{tr("Cancel future occurrences")}</button>
   </div>
   {seriesView&&<><p role="status">{tr("Series status:")} {seriesView.status}</p><table style={{width:"100%",fontSize:12}}><thead><tr><th>{tr("Occurrence")}</th><th>{tr("Start UTC")}</th><th>{tr("Status")}</th><th>{tr("Inspect")}</th></tr></thead><tbody>{seriesView.occurrences.map(o=><tr key={o.id}><td>{o.index+1}</td><td>{o.startWindow.notBefore}</td><td>{o.status}</td><td><button style={button} disabled={busy} onClick={()=>{setRunId(o.id);setRunRefreshKey(k=>k+1);}}>{tr("Open run")}</button></td></tr>)}</tbody></table></>}
  </div>
  </details>
  {runId&&<OfflineDagRunInspector runId={runId} identity={identity}
   refreshKey={runRefreshKey}/>}
  {runId&&<p style={{fontSize:12,overflowWrap:"anywhere"}}>
   {tr("Run ID:")}<strong>{runId}</strong>{tr(". When waiting, use the existing approval inbox with a different authorized reviewer; then advance again.")}</p>}
  {error&&<p role="alert" style={{color:"var(--danger)",fontSize:13}}>{error}</p>}
  {runState!==null&&<details><summary>{tr("Advanced: view workflow data as JSON")}</summary><pre aria-label={tr("Offline workflow run result")}
    style={{fontSize:12,whiteSpace:"pre-wrap",overflowWrap:"anywhere",
     background:"var(--surface-2)",padding:12,borderRadius:8}}>
   {JSON.stringify(runState,null,2)}</pre></details>}
 </section>;
}
