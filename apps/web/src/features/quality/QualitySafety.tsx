"use client";
import {useConfirmDialog} from "../shared/ConfirmDialog";
import QualityDepth from "./QualityDepth";
import {useCallback,useEffect,useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {friendlyError,statusLabel} from "../../lib/k6";

/** WF63 corrective actions, WF64 safety escalation (route, never assess), WF66 data quality. */
type Case={id:string;kind:string;title:string;severity:string;status:string;description:string;dueAt:string|null;overdue:boolean;version:number;createdBy:string;nextStatuses:string[];sourceRef:string|null};
const KIND_LABEL:Record<string,string>={CAPA:"Corrective action",SAFETY:"Safety signal",DATA_QUALITY:"Data quality"};
const SEV:Record<string,string>={LOW:"#52667b",MEDIUM:"var(--warn)",HIGH:"var(--danger)",CRITICAL:"#7f1d1d"};
export default function QualitySafety({session}:{session:WorkspaceSession}){
 const {askReason}=useConfirmDialog();
 const [cases,setCases]=useState<Case[]|null>(null),[summary,setSummary]=useState({open:0,overdue:0,safetyOpen:0}),[kind,setKind]=useState("");
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
 const [escalations,setEscalations]=useState<{id:string;version:number;dueAt:string}[]>([]);
 const [report,setReport]=useState({text:"",sourceRef:""}),[capa,setCapa]=useState({title:"",description:""});
 const canManage=can(session,"quality:manage");
 const load=useCallback(async()=>{setError("");try{
  const r=await apiJson<{cases:Case[];summary:typeof summary;escalations?:typeof escalations}>("quality/cases"+(kind?"?kind="+kind:""));
  setCases(r.cases);setSummary(r.summary);setEscalations(r.escalations??[]);
 }
  catch(e){setError(friendlyError(e));setCases([]);}},[kind]);
 useEffect(()=>{void load();},[load]);
 async function act(fn:()=>Promise<unknown>,ok:string){setBusy(true);setError("");setMessage("");try{await fn();setMessage(ok);await load();}catch(e){setError(friendlyError(e));}finally{setBusy(false);}}
 async function move(c:Case,status:string){
  const reopening=c.kind==="CAPA"&&c.status==="CLOSED"&&status==="INVESTIGATING";
  const needsNote=reopening||["FORWARDED","CLOSED","RESOLVED","CLOSED_NOT_SAFETY"].includes(status);
  const prompt=reopening?"Reason for reopening":status==="FORWARDED"?"Where was it forwarded? (e.g. safety database reference)":"Closure note";
  const note=needsNote?await askReason(prompt):null;
  if(needsNote&&!note)return;
  await act(()=>apiJson("quality/cases/"+c.id+"/transition",{method:"POST",body:{status,expectedVersion:c.version,...(note?{note}:{})}}),"Updated.");
 }
 return <div className="ws-form">
  <section><h2>Quality & safety</h2>
   <div className="alpha-grid" style={{maxWidth:520}}>
    <div className="alpha-stat"><strong>{summary.open}</strong><span>Open cases</span></div>
    <div className="alpha-stat"><strong>{summary.overdue}</strong><span>Overdue</span></div>
    <div className="alpha-stat"><strong>{summary.safetyOpen}</strong><span>Open safety signals</span></div></div>
   {error&&<p role="alert" aria-live="assertive" style={{color:"var(--danger)"}}>{error}</p>}{message&&<p role="status" aria-live="polite">{message}</p>}
  </section>
  <section><h3>Report a possible safety signal</h3>
   <p className="alpha-subtle">Paste a comment, message or email that mentions a side effect, injury or product problem. The system only screens keywords and routes it to your quality owner; it does not judge seriousness or causality.</p>
   <label style={{minWidth:"min(100%,520px)"}}>Text<textarea rows={3} value={report.text} onChange={e=>setReport({...report,text:e.target.value})}/></label>
   <label>Where it came from (optional)<input value={report.sourceRef} onChange={e=>setReport({...report,sourceRef:e.target.value})} placeholder="e.g. Instagram comment link"/></label>
   <button type="button" disabled={busy||report.text.trim().length<3} onClick={()=>void act(async()=>{const r=await apiJson<{escalated:boolean;signals:string[]}>("quality/safety-intake",
    {method:"POST",body:{text:report.text,...(report.sourceRef?{sourceRef:report.sourceRef}:{})}});setReport({text:"",sourceRef:""});
    if(!r.escalated)throw Error("No safety keywords found. If you still believe this is a safety case, tell your quality owner directly.");},"Routed to the restricted quality queue.")}>Screen and escalate</button>
  </section>
  {canManage&&<section><h3>Open a corrective action</h3>
   <label>Title<input value={capa.title} onChange={e=>setCapa({...capa,title:e.target.value})}/></label>
   <label style={{minWidth:"min(100%,520px)"}}>What happened<textarea rows={2} value={capa.description} onChange={e=>setCapa({...capa,description:e.target.value})}/></label>
   <button type="button" disabled={busy||!capa.title||!capa.description} onClick={()=>void act(()=>apiJson("quality/cases",{method:"POST",body:{kind:"CAPA",...capa}}),"Corrective action opened.").then(()=>setCapa({title:"",description:""}))}>Open</button>
   <button type="button" disabled={busy} onClick={()=>void act(()=>apiJson("quality/data-checks",{method:"POST"}),"Data-quality checks complete.")}>Run data-quality checks</button>
  </section>}
  {escalations.length>0&&<section><h3>Overdue safety acknowledgments</h3>
   {escalations.map(item=><article key={item.id} className="alpha-card">
    <p>Restricted report due {new Date(item.dueAt).toLocaleString()}</p>
    <button type="button" disabled={busy} onClick={()=>void act(()=>apiJson("quality/cases/"+item.id+"/transition",{
     method:"POST",body:{status:"ACKNOWLEDGED",expectedVersion:item.version},
    }),"Safety routing accepted.")}>Take over and acknowledge</button>
   </article>)}
  </section>}
  <section><h3>Cases</h3>
   <label>Show<select value={kind} onChange={e=>setKind(e.target.value)}><option value="">All</option>{Object.entries(KIND_LABEL).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
   {cases===null?<p role="status">Loading…</p>:!cases.length?<p>No cases. Safety reports, corrective actions and data-quality findings appear here.</p>:
   cases.map(c=><article key={c.id} className="alpha-card" style={{marginBottom:10}}>
    <h4 style={{margin:0}}>{c.title} <span className="alpha-pill">{KIND_LABEL[c.kind]??c.kind}</span> <span className="alpha-pill" style={{color:SEV[c.severity]}}>{statusLabel(c.severity)}</span></h4>
    <p className="alpha-subtle">{statusLabel(c.status)}{c.dueAt?" · due "+new Date(c.dueAt).toLocaleString():""}{c.overdue?" · OVERDUE":""}{c.sourceRef?" · "+c.sourceRef:""}</p>
    <p style={{whiteSpace:"pre-wrap"}}>{c.description.slice(0,600)}</p>
    {canManage&&c.nextStatuses.map(s=><button key={s} type="button" disabled={busy||(["CLOSED","CLOSED_NOT_SAFETY"].includes(s)&&c.createdBy===session.userId)}
     title={["CLOSED","CLOSED_NOT_SAFETY"].includes(s)&&c.createdBy===session.userId?"Someone other than the reporter must close it":undefined}
     onClick={()=>void move(c,s)}>{c.kind==="CAPA"&&c.status==="CLOSED"&&s==="INVESTIGATING"?"Reopen corrective action":statusLabel(s)}</button>)}
   </article>)}
  </section>
  <QualityDepth session={session}/>
 </div>;
}
