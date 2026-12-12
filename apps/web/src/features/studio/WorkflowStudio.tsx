"use client";
import StructuredJson from "../shared/StructuredJson";
import {useEffect,useState} from "react";
import {LoadingList} from "../shared/WorkspaceFields";
import {userFacingError} from "../../components/sanctuary/screen-state";
import {isAccessDenied,ACCESS_DENIED_TEXT} from "../../lib/access-denied";
import {usePilotMessages} from "../../lib/pilot-messages";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import WorkflowCanvas from "./WorkflowCanvas";
import {COMMAND_LABELS,COMMAND_OWNERS,pruneLayout,recoveryTargets,type Layout,withTypeDefaults,NODE_TYPES,allowedControls,edgesToText,linearGraph,nodeTypeLabel,parseEdgesText,runStatusLabel,
 type CompileReport,type Draft,type RunView,type StepSetting,type StudioGraph,type StudioNode} from "../../lib/workflow-studio";
import {CompileReportView,Message,StudioLoading,useStudio,type Release} from "./StudioParts";
import {usePilotMessages} from "../../lib/pilot-messages";

type Agent={id:string;name:string};
const REVIEW_TYPES=new Set(["AGENT_TASK","HUMAN_TASK","APPROVAL"]);

/** Close-out K9 / S09: design, compile, release (through the governed path) and supervise offline workflows. */
export default function WorkflowStudio({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages();
 const view=can(session,"workflow:view"),manage=can(session,"workflow:manage");
 const studio=useStudio(view);
 const [agents,setAgents]=useState<Agent[]>([]),[runs,setRuns]=useState<RunView[]|null>(null);
 const [editing,setEditing]=useState<Draft|null>(null),[graph,setGraph]=useState<StudioGraph|null>(null),[edgeText,setEdgeText]=useState("");
 const [layout,setLayout]=useState<Layout|null>(null);
 const [settings,setSettings]=useState<Record<string,StepSetting>>({}),[meta,setMeta]=useState({blueprintId:"",definitionVersion:1,title:"",description:""});
 const [report,setReport]=useState<CompileReport|null>(null),[msg,setMsg]=useState<{ok:boolean;text:string}|null>(null),[busy,setBusy]=useState(false);
 useEffect(()=>{if(!view)return;
  void apiJson<{agents:Agent[]}>("brain/wiring").then(w=>setAgents(w.agents)).catch(()=>setAgents([]));
  void loadRuns();},[view]);
 if(!view)return <section className="alpha-card"><h2>{tr("Workflow studio")}</h2><p role="alert">{tr("You need workflow:view to open the workflow studio.")}</p></section>;
 async function loadRuns(){try{setRuns((await apiJson<{runs:RunView[]}>("studio/runs")).runs);}catch{setRuns([]);}}
 const run=async(fn:()=>Promise<void>)=>{setBusy(true);setMsg(null);try{await fn();}catch(e){setMsg({ok:false,text:(e as Error).message});}finally{setBusy(false);}};
 function open(d:Draft|null){
  setReport(d?.compileReport??null);setMsg(null);setEditing(d);setLayout(d?.layout??null);
  if(d&&d.kind==="WORKFLOW"&&"nodes" in d.graph){setGraph(d.graph as StudioGraph);setEdgeText(edgesToText((d.graph as StudioGraph).edges));setSettings(d.stepSettings??{});
   setMeta({blueprintId:d.blueprintId,definitionVersion:d.definitionVersion,title:d.title,description:d.description});}
  else{const g=linearGraph("new-workflow",1,[{type:"AGENT_TASK",agentId:"MKT-STR-001"},{type:"APPROVAL"}]);setGraph(g);setEdgeText(edgesToText(g.edges));setSettings({});
   setMeta({blueprintId:"new-workflow",definitionVersion:1,title:"New workflow",description:""});}
 }
 const setNode=(i:number,patch:Partial<StudioNode>)=>graph&&setGraph({...graph,nodes:graph.nodes.map((n,j)=>j===i?{...n,...patch}:n)});
 const current=():StudioGraph|null=>{
  if(!graph)return null;const p=parseEdgesText(edgeText);
  if(p.errors.length){setMsg({ok:false,text:p.errors.join("; ")});return null;}
  return{...graph,id:meta.blueprintId,version:meta.definitionVersion,edges:p.edges};
 };
 const cleanSettings=(g:StudioGraph)=>Object.fromEntries(Object.entries(settings).filter(([k,v])=>g.nodes.some(n=>n.id===k&&REVIEW_TYPES.has(n.type))&&v.label.trim().length>=2)
  .map(([k,v])=>[k,{label:v.label.trim(),slaHours:v.slaHours??null,acceptance:v.acceptance.map(a=>a.trim()).filter(a=>a.length>=3)}]));
 const save=()=>run(async()=>{const g=current();if(!g)return;
  const d=await apiJson<Draft>("studio/drafts",{method:"POST",body:{...(editing?{id:editing.id}:{}),expectedVersion:editing?.version??0,kind:"WORKFLOW",
   blueprintId:meta.blueprintId,definitionVersion:meta.definitionVersion,title:meta.title,description:meta.description,graph:g,stepSettings:cleanSettings(g),...(pruneLayout(layout,g)?{layout:pruneLayout(layout,g)}:{})}});
  await studio.reload();open(d);setMsg({ok:true,text:"Draft saved. Compile it to check it against the blueprint rules."});});
 const compile=()=>run(async()=>{if(!editing)return;
  const r=await apiJson<{draft:Draft;report:CompileReport}>("studio/drafts/"+encodeURIComponent(editing.id)+"/compile",{method:"POST",body:{expectedVersion:editing.version}});
  await studio.reload();setEditing(r.draft);setReport(r.report);setMsg({ok:r.report.ok,text:r.report.ok?"Compiled. Hand the package to your signer.":"Compile found problems; see the stages below."});});
 const releases=studio.data?.releases??[];
 const activeRevision=(bp:string)=>releases.find(r=>r.blueprintId===bp&&r.status==="ACTIVE")?.revision??0;
 return <section>
  <h2>{tr("Workflow studio")}</h2>
  <p className="alpha-subtle">{tr("Design workflows from agent, human and approval steps. Every agent result passes a human review. Releases need an offline signature and a second administrator; runs happen inside MedSol only and never send anything outside.")}</p>
  <Message msg={msg}/>{studio.data&&studio.error?(isAccessDenied(studio.error)?<p role="note">{tr(ACCESS_DENIED_TEXT)}</p>:<p role="alert">{tr(userFacingError(studio.error,"Something went wrong"))}</p>):null}
  {!studio.data?<StudioLoading loading={studio.loading} error={studio.error} retry={studio.reload}/>:<>
   {studio.data.runtime&&<p className="alpha-subtle">Workflow runs {studio.data.runtime.offlineDagExecutionEnabled?"are enabled":"are switched off (runs cannot start)"} ·
    trusted signer {studio.data.runtime.trustedSignerConfigured?"configured ("+studio.data.runtime.signerKeyId+")":"not configured"}</p>}
   <div className="alpha-card"><h3>{tr("Drafts")}</h3>
    {studio.data.drafts.filter(d=>d.kind==="WORKFLOW").length?<ul>{studio.data.drafts.filter(d=>d.kind==="WORKFLOW").map(d=><li key={d.id}>
     <button type="button" className="alpha-link" onClick={()=>open(d)}>{d.title}</button> · {d.blueprintId} v{d.definitionVersion} · {d.status==="COMPILED"?"compiled":tr("draft")}</li>)}</ul>
     :<p>{tr("No workflow drafts yet.")}{manage?tr(" Start one below."):""}</p>}
    {manage&&<button type="button" onClick={()=>open(null)}>{tr("New workflow")}</button>}
   </div>
   {graph&&<div className="alpha-card ws-form"><h3>{editing?tr("Edit ")+editing.title:tr("New workflow")}</h3>
    <fieldset className="ui-fieldset" disabled={!manage||busy}>
     <label>{tr("Workflow id")}<input value={meta.blueprintId} onChange={e=>setMeta({...meta,blueprintId:e.target.value.toLowerCase()})}/></label>
     <label>{tr("Version")}<input type="number" min={1} value={meta.definitionVersion} onChange={e=>setMeta({...meta,definitionVersion:Number(e.target.value)})}/></label>
     <label>{tr("Title")}<input value={meta.title} onChange={e=>setMeta({...meta,title:e.target.value})}/></label>
     <label>{tr("Description")}<textarea rows={2} value={meta.description} onChange={e=>setMeta({...meta,description:e.target.value})}/></label>
     <table className="alpha-table"><thead><tr><th>{tr("Step id")}</th><th>{tr("Type")}</th><th>{tr("Agent")}</th><th>{tr("Review contract")}</th></tr></thead><tbody>
      {graph.nodes.map((n,i)=><tr key={i}>
       <td><input value={n.id} onChange={e=>setNode(i,{id:e.target.value})}/></td>
       <td><select value={n.type} onChange={e=>graph&&setGraph({...graph,nodes:graph.nodes.map((x,j)=>j===i?withTypeDefaults(x,e.target.value):x)})}>{NODE_TYPES.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></td>
       <td>{n.type==="AGENT_TASK"?<select value={n.agentId??""} onChange={e=>setNode(i,{agentId:e.target.value})}>
        {agents.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select>
        :n.type==="SCHEDULE"?<label>{tr("Wait (minutes)")}<input type="number" min={1} max={43200} value={n.delayMinutes??60} onChange={e=>setNode(i,{delayMinutes:Number(e.target.value)})}/></label>
        :n.type==="ERROR_HANDLER"||n.type==="COMPENSATE"?<>
         <label>{n.type==="ERROR_HANDLER"?tr("When this step fails"):tr("Undo this step")}<select value={n.target??""} onChange={e=>setNode(i,{target:e.target.value})}>
          <option value="">{tr("Choose…")}</option>{recoveryTargets(graph,n.type).map(t=><option key={t} value={t}>{t}</option>)}</select></label>
         {n.type==="ERROR_HANDLER"&&<select value={n.command??"NOTIFY_REQUESTER"} onChange={e=>{const c=e.target.value as "CREATE_TASK"|"NOTIFY_REQUESTER";setNode(i,{command:c,engineId:COMMAND_OWNERS[c]});}}>
          {Object.entries(COMMAND_LABELS).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>}
         <input placeholder={n.type==="ERROR_HANDLER"?"Title":tr("Reason shown when undone")} maxLength={160} value={n.title??""} onChange={e=>setNode(i,{title:e.target.value})}/></>
        :n.type==="DOMAIN_COMMAND"||n.type==="LOOP_BOUNDED"?<>
         <select value={n.command??"CREATE_TASK"} onChange={e=>{const c=e.target.value as "CREATE_TASK"|"NOTIFY_REQUESTER";setNode(i,n.type==="DOMAIN_COMMAND"?{command:c,engineId:COMMAND_OWNERS[c]}:{command:c});}}>
          {Object.entries(COMMAND_LABELS).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select>
         {n.type==="DOMAIN_COMMAND"?<input placeholder={tr("Title")} maxLength={160} value={n.title??""} onChange={e=>setNode(i,{title:e.target.value})}/>
          :<textarea rows={2} placeholder={tr("One item per line")} value={(n.items??[]).join("\n")}
            onChange={e=>{const items=e.target.value.split("\n");setNode(i,{items,maxIterations:Math.min(20,Math.max(1,items.filter(x=>x.trim()).length))});}}/>}</>
        :"—"}</td>
       <td>{REVIEW_TYPES.has(n.type)?<>
        <input placeholder={tr("Label")} value={settings[n.id]?.label??""} onChange={e=>setSettings({...settings,[n.id]:{...(settings[n.id]??{acceptance:[]}),label:e.target.value}})}/>
        <input type="number" min={1} max={720} placeholder={tr("SLA hours")} value={settings[n.id]?.slaHours??""}
         onChange={e=>setSettings({...settings,[n.id]:{...(settings[n.id]??{label:"",acceptance:[]}),slaHours:e.target.value?Number(e.target.value):null}})}/>
        <textarea rows={2} placeholder={tr("Acceptance criteria, one per line")} value={(settings[n.id]?.acceptance??[]).join("\n")}
         onChange={e=>setSettings({...settings,[n.id]:{...(settings[n.id]??{label:""}),acceptance:e.target.value.split("\n")}})}/>
       </>:"—"}</td></tr>)}
     </tbody></table>
     <button type="button" onClick={()=>setGraph({...graph,nodes:[...graph.nodes,{id:"step-"+String(graph.nodes.length).padStart(2,"0"),type:"HUMAN_TASK"}]})}>{tr("Add step")}</button>
     <WorkflowCanvas graph={{...graph,edges:parseEdgesText(edgeText).edges}} disabled={!manage||busy} layout={layout} onLayoutChange={setLayout}
      onChange={g=>{setGraph({...graph,nodes:g.nodes});setEdgeText(edgesToText(g.edges));}}/>
     <label>{tr("Flow (one connection per line:")} <code>from -&gt; to</code>)<textarea rows={6} value={edgeText} onChange={e=>setEdgeText(e.target.value)}/></label>
     <button type="button" onClick={()=>void save()}>{tr("Save draft")}</button>{" "}
     {editing&&<button type="button" onClick={()=>void compile()}>{tr("Compile")}</button>}
    </fieldset>
    <p className="alpha-subtle">Steps: {graph.nodes.map(n=>n.id+" ("+nodeTypeLabel(n.type)+")").join(", ")}</p>
    {report&&<CompileReportView report={report}/>}
   </div>}
   <Releases releases={releases} visible={studio.data.releasesVisible} manage={manage} activeRevision={activeRevision} onChange={studio.reload} setMsg={setMsg}/>
   <Runs runs={runs} manage={manage} reload={loadRuns} setMsg={setMsg} runtimeEnabled={studio.data.runtime.offlineDagExecutionEnabled} releases={releases}/>
  </>}
 </section>;
}

function Releases({releases,visible,manage,activeRevision,onChange,setMsg}:{releases:Release[];visible:boolean;manage:boolean;activeRevision:(bp:string)=>number;
 onChange:()=>Promise<void>;setMsg:(m:{ok:boolean;text:string})=>void}){
 const tr=usePilotMessages();
 const [manifest,setManifest]=useState(""),[signature,setSignature]=useState(""),[keyId,setKeyId]=useState("");
 const act=async(path:string,body:unknown,ok:string)=>{try{await apiJson(path,{method:"POST",body});setMsg({ok:true,text:ok});await onChange();}catch(e){setMsg({ok:false,text:(e as Error).message});}};
 if(!visible)return <div className="alpha-card"><h3>{tr("Releases")}</h3><p>{tr("Releases are managed by tenant administrators.")}</p></div>;
 return <div className="alpha-card ws-form"><h3>{tr("Releases")}</h3>
  {releases.length?<table className="alpha-table"><thead><tr><th>{tr("Workflow")}</th><th>{tr("Revision")}</th><th>{tr("Status")}</th><th>{tr("Signature")}</th><th></th></tr></thead><tbody>
   {releases.map(r=><tr key={r.id}><td>{r.blueprintId}</td><td>{r.revision}</td><td>{r.status.toLowerCase()}</td><td>{r.signatureTrusted?"trusted":"not trusted"}</td><td>
    {manage&&r.status==="PROPOSED"&&<button type="button" onClick={()=>void act("architecture/deployments/"+r.id+"/approve",{expectedRevision:r.revision},"Approved. Activate it to make it runnable.")}>{tr("Approve")}</button>}
    {manage&&r.status==="APPROVED"&&<button type="button" onClick={()=>void act("architecture/deployments/"+r.id+"/activate",{expectedActiveRevision:activeRevision(r.blueprintId)},"Activated.")}>{tr("Activate")}</button>}
    {manage&&r.status==="ACTIVE"&&<button type="button" onClick={()=>void act("architecture/deployments/"+r.id+"/revoke",{reason:"Retired from the workflow studio"},"Revoked. Runs on it block at their next step.")}>{tr("Revoke")}</button>}
   </td></tr>)}</tbody></table>:<p className="ui-empty">{tr("No releases yet. Compile a draft, sign its digest offline, then submit it here.")}</p>}
  {manage&&<details><summary>{tr("Advanced: submit a signed release")}</summary>
   <StructuredJson label={tr("Compiled workflow manifest")} value={manifest} onChange={setManifest} file/>
   <label>{tr("Signature (base64url, Ed25519)")}<input value={signature} onChange={e=>setSignature(e.target.value)}/></label>
   <label>{tr("Signer key id")}<input value={keyId} onChange={e=>setKeyId(e.target.value)}/></label>
   <button type="button" onClick={()=>{let m:unknown;try{m=JSON.parse(manifest);}catch{setMsg({ok:false,text:"Manifest is not valid JSON"});return;}
    void act("architecture/deployments",{manifest:m,signature,signerKeyId:keyId},"Release proposed. A different administrator must approve it.");}}>{tr("Propose release")}</button>
   <p className="alpha-subtle">{tr("You cannot approve a release you proposed.")}</p>
  </details>}
 </div>;
}

function Runs({runs,manage,reload,setMsg,runtimeEnabled,releases}:{runs:RunView[]|null;manage:boolean;reload:()=>Promise<void>;setMsg:(m:{ok:boolean;text:string})=>void;
 runtimeEnabled:boolean;releases:Release[]}){
 const tr=usePilotMessages();
 const [reason,setReason]=useState<Record<string,string>>({}),[launch,setLaunch]=useState({blueprintId:"",objective:"",market:""}),[starting,setStarting]=useState(false);
 const control=async(r:RunView,action:string)=>{
  try{await apiJson("studio/runs/"+encodeURIComponent(r.id)+"/control",{method:"POST",body:{expectedVersion:r.version,action,reason:reason[r.id]??""}});
   setMsg({ok:true,text:"Recorded: "+action.toLowerCase()});await reload();}catch(e){setMsg({ok:false,text:(e as Error).message});}};
 // Close-out Z2: per-step controls and moving a blocked run to the active release.
 const stepAct=async(r:RunView,action:string,decision?:string)=>{
  try{await apiJson("studio/runs/"+encodeURIComponent(r.id)+"/steps",{method:"POST",body:{expectedVersion:r.version,action,stepKey:r.currentStep,reason:reason[r.id]??"",...(decision?{decision}:{})}});
   setMsg({ok:true,text:action==="SKIP_REQUEST"?"Skip requested; another supervisor must decide it.":"Recorded."});await reload();}catch(e){setMsg({ok:false,text:(e as Error).message});}};
 const migrate=async(r:RunView,targetDeploymentId:string)=>{
  try{const m=await apiJson<{newRunId:string;carried:string[];rerun:string[]}>("studio/runs/"+encodeURIComponent(r.id)+"/migrate",{method:"POST",body:{expectedVersion:r.version,targetDeploymentId,reason:reason[r.id]??""}});
   setMsg({ok:true,text:"Moved to the new release. Kept: "+(m.carried.join(", ")||"none")+". Will run again: "+m.rerun.join(", ")+"."});await reload();}catch(e){setMsg({ok:false,text:(e as Error).message});}};
 // Review R12 (eng F8): one click starts one run; the button stays disabled until the request settles.
 const start=async()=>{if(starting)return;setStarting(true);try{await apiJson("architecture/runs",{method:"POST",body:{...launch,requestKey:"studio-"+Date.now().toString(36)+Math.random().toString(36).slice(2,8)}});
  setMsg({ok:true,text:"Run started."});await reload();}catch(e){setMsg({ok:false,text:(e as Error).message});}finally{setStarting(false);}};
 return <div className="alpha-card ws-form"><h3>{tr("Runs and supervision")}</h3>
  {manage&&runtimeEnabled&&<details><summary>{tr("Start a run")}</summary>
   <label>{tr("Active workflow")}<select value={launch.blueprintId} onChange={e=>setLaunch({...launch,blueprintId:e.target.value})}><option value="">{tr("Choose…")}</option>
    {releases.filter(r=>r.status==="ACTIVE").map(r=><option key={r.id} value={r.blueprintId}>{r.blueprintId} (rev {r.revision})</option>)}</select></label>
   <label>{tr("Objective")}<input value={launch.objective} onChange={e=>setLaunch({...launch,objective:e.target.value})}/></label>
   <label>{tr("Market")}<input value={launch.market} onChange={e=>setLaunch({...launch,market:e.target.value})}/></label>
   <button type="button" disabled={!launch.blueprintId||starting} onClick={()=>void start()}>{tr("Start run")}</button></details>}
  {runs===null?<LoadingList label={tr("Loading workflow runs")}/>:!runs.length?<p className="ui-empty">{tr("No workflow runs yet.")}</p>:<table className="alpha-table"><thead><tr><th>{tr("Workflow")}</th><th>{tr("Status")}</th><th>{tr("Steps")}</th><th>{tr("Supervision")}</th></tr></thead><tbody>
   {runs.map(r=><tr key={r.id}><td>{r.blueprintId??"—"}</td><td>{runStatusLabel(r)}<div className="alpha-subtle">at {r.currentStep}</div></td>
    <td>{Object.entries(r.steps).map(([s,n])=>n+" "+s.toLowerCase()).join(", ")||"—"}</td>
    <td>{manage&&allowedControls(r).length>0&&<>
     <input placeholder={tr("Reason (required)")} value={reason[r.id]??""} onChange={e=>setReason({...reason,[r.id]:e.target.value})}/>
     {allowedControls(r).map(a=><button key={a} type="button" disabled={(reason[r.id]??"").trim().length<5} onClick={()=>void control(r,a)}>
      {({PAUSE:tr("Pause"),RESUME:tr("Resume"),TERMINATE:tr("Terminate"),GUIDANCE:tr("Add guidance")} as Record<string,string>)[a]}</button>)}</>}
     {manage&&r.status==="BLOCKED"&&<div>
      <button type="button" disabled={(reason[r.id]??"").trim().length<5} onClick={()=>void stepAct(r,"RETRY")}>{tr("Retry “")}{r.currentStep}”</button>
      <button type="button" disabled={(reason[r.id]??"").trim().length<5} onClick={()=>void stepAct(r,"SKIP_REQUEST")}>{tr("Request skip")}</button>
      <button type="button" disabled={(reason[r.id]??"").trim().length<5} onClick={()=>void stepAct(r,"SKIP_DECIDE","APPROVED")}>{tr("Approve skip")}</button>
      <button type="button" disabled={(reason[r.id]??"").trim().length<5} onClick={()=>void stepAct(r,"SKIP_DECIDE","REJECTED")}>{tr("Reject skip")}</button>
      {releases.filter(x=>x.status==="ACTIVE"&&x.blueprintId===r.blueprintId).map(x=><button key={x.id} type="button" disabled={(reason[r.id]??"").trim().length<5}
       onClick={()=>void migrate(r,x.id)}>{tr("Move to rev ")}{x.revision}</button>)}</div>}
     {r.supervision.slice(0,3).map((s,i)=><div key={i} className="alpha-subtle">{s.action.toLowerCase()}: {s.reason}</div>)}</td></tr>)}
  </tbody></table>}
 </div>;
}
