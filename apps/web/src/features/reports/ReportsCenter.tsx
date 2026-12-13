"use client";
import {loopError} from "../../lib/desk";
import {humanize} from "../../lib/ui-format";
import {usePilotLanguage,usePilotMessages} from "../../lib/pilot-messages";
import WorkspaceUsageReport from "./WorkspaceUsageReport";
import ReportTemplates from "./ReportTemplates";
import {useCallback,useEffect,useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {reportApiPath,reportQueryFromSearch,type ReportQuery} from "../../lib/notifications-reports";

/** K2 Reports: read-only report catalog, run, CSV and print/PDF export, and scheduled delivery to the inbox. */
type Def={id:string;title:string;description:string;permission:string;maxDays:number;params:string[];simulated:boolean};
type Result={reportId:string;title:string;organizationId:string;generatedAt:string;from:string;to:string;columns:{key:string;label:string}[];
 rows:Record<string,string|number|null>[];summary:Record<string,string|number>;simulated:boolean;notes:string[];truncated:boolean;mutatesState:false};
type Schedule={id:string;reportId:string;cadence:string;enabled:boolean;nextRunAt:string;lastRunAt:string|null};
const iso=(d:Date)=>d.toISOString().slice(0,10);
const field={padding:7,border:"1px solid var(--line)",borderRadius:7,width:"100%",boxSizing:"border-box" as const};
export default function ReportsCenter({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages(),locale=usePilotLanguage();
 const defaults={from:iso(new Date(Date.now()-29*86400000)),to:iso(new Date())};
 const [loaded,setLoaded]=useState(false);
 const [catalog,setCatalog]=useState<Def[]>([]);
 const [q,setQ]=useState<ReportQuery>({report:"",from:defaults.from,to:defaults.to,countries:"",industries:"",status:""});
 const [result,setResult]=useState<Result|null>(null);
 const [schedules,setSchedules]=useState<Schedule[]>([]),[cadence,setCadence]=useState("WEEKLY");
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
 const def=catalog.find(d=>d.id===q.report);
 const run=useCallback(async(query:ReportQuery)=>{
  setBusy(true);setError("");setResult(null);
  try{
   const r=await apiJson<Result>(reportApiPath(query));
   if(r.organizationId!==session.organizationId||r.mutatesState!==false)throw Error("Unexpected report scope");
   setResult(r);
  }catch(e){setError(e instanceof Error?e.message:"Report unavailable");}finally{setBusy(false);}
 },[session.organizationId]);
 useEffect(()=>{
  apiJson<{organizationId:string;reports:Def[]}>("reports").then(v=>{
   if(v.organizationId!==session.organizationId)throw Error("Unexpected catalog scope");
   setCatalog(v.reports);setLoaded(true);
   const fromLink=reportQueryFromSearch(window.location.search,defaults);
   const first=fromLink&&v.reports.some(r=>r.id===fromLink.report)?fromLink:v.reports[0]?{...q,report:v.reports[0].id}:null;
   if(first){setQ(first);if(fromLink)void run(first);}
  }).catch(e=>setError(e instanceof Error?e.message:"Reports unavailable"));
  if(can(session,"reports:view"))apiJson<{schedules:Schedule[]}>("reports/schedules").then(v=>setSchedules(v.schedules)).catch(()=>setSchedules([]));
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[session.organizationId]);
 async function downloadCsv(){
  try{
   const r=await apiJson<{organizationId:string;filename:string;csv:string}>(reportApiPath(q,true));
   if(r.organizationId!==session.organizationId)throw Error("Unexpected export scope");
   const url=URL.createObjectURL(new Blob([r.csv],{type:"text/csv"}));const a=document.createElement("a");a.href=url;a.download=r.filename;a.click();URL.revokeObjectURL(url);
  }catch(e){setError(e instanceof Error?e.message:"Export failed");}
 }
 async function schedule(){
  setBusy(true);setMessage("");setError("");
  try{
   const params:Record<string,string>={};
   if(q.countries)params.countries=q.countries;if(q.industries)params.industries=q.industries;if(q.status)params.status=q.status;
   const s=await apiJson<Schedule>("reports/schedules",{method:"POST",body:{reportId:q.report,cadence,params,recipients:[session.userId]}});
   setSchedules(list=>[s,...list]);setMessage(tr("Scheduled. First inbox delivery on {date}.").replace("{date}",new Date(s.nextRunAt).toLocaleString(locale)));
  }catch(e){setError(e instanceof Error?e.message:"Could not schedule");}finally{setBusy(false);}
 }
 async function disable(id:string){
  try{await apiJson("reports/schedules/"+id+"/disable",{method:"POST",body:{}});setSchedules(list=>list.map(s=>s.id===id?{...s,enabled:false}:s));}
  catch(e){setError(e instanceof Error?e.message:"Could not disable");}
 }
 return <section className="alpha-card" aria-label={tr("Reports")}>
  <h2>{tr("Reports")}</h2>
  <p className="alpha-subtle">{tr("Read-only reports from the system of record. Download as CSV, print to PDF, or schedule delivery to your inbox.")}</p>
  {loaded&&!catalog.length&&<p>{tr("No reports available. Ask an administrator about report access.")}</p>}
  {!loaded&&!error&&<p role="status">{tr("Loading reports…")}</p>}
  {catalog.length>0&&!result&&!error&&!busy&&<p className="ui-hint">{tr("Select a report and date range to see results.")} {!can(session,"reports:manage")&&tr("You can run and download available reports. A marketing manager can schedule reports.")}</p>}
  {catalog.length>0&&<div className="ws-report-controls" style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(170px,1fr))",gap:10}}>
   <label>{tr("Report")}<select style={field} value={q.report} onChange={e=>{setQ({...q,report:e.target.value});setResult(null);}}>{catalog.map(d=><option key={d.id} value={d.id}>{tr(d.title)}</option>)}</select></label>
   <label>{tr("From")}<input type="date" style={field} value={q.from} onChange={e=>setQ({...q,from:e.target.value})}/></label>
   <label>{tr("To")}<input type="date" style={field} value={q.to} onChange={e=>setQ({...q,to:e.target.value})}/></label>
   {def?.params.includes("countries")&&<label>{tr("Countries")}<input style={field} placeholder="EG,SA,AE" value={q.countries} onChange={e=>setQ({...q,countries:e.target.value.toUpperCase().replace(/\s/g,"")})}/></label>}
   {def?.params.includes("status")&&<label>{tr("Status")}<input style={field} placeholder="e.g. LIVE" value={q.status} onChange={e=>setQ({...q,status:e.target.value.toUpperCase()})}/></label>}
  </div>}
  {def&&<p className="alpha-subtle">{tr(def.description)} {def.simulated?"("+tr("simulation data")+")":""}</p>}
  <div className="ws-no-print" style={{display:"flex",gap:8,flexWrap:"wrap",margin:"8px 0"}}>
   <button type="button" disabled={busy||!q.report} onClick={()=>void run(q)} className="ui-btn ui-btn-primary">{busy?tr("Running…"):tr("Run report")}</button>
   <button type="button" disabled={!result} onClick={()=>void downloadCsv()}>{tr("Download CSV")}</button>
   <button type="button" disabled={!result} onClick={()=>window.print()}>{tr("Print / save as PDF")}</button>
   {can(session,"reports:manage")&&<><select aria-label={tr("Schedule cadence")} value={cadence} onChange={e=>setCadence(e.target.value)}><option value="DAILY">{tr("Daily")}</option><option value="WEEKLY">{tr("Weekly")}</option><option value="MONTHLY">{tr("Monthly")}</option></select>
    <button type="button" disabled={busy||!q.report} onClick={()=>void schedule()}>{tr("Schedule to my inbox")}</button></>}
  </div>
  <div aria-live="polite">{error&&<p role="alert" style={{color:"var(--danger)"}}>{tr(loopError(error))} <button className="ui-btn" onClick={()=>window.location.reload()}>{tr("Try again")}</button></p>}{message&&<p>{message}</p>}</div>
  {result&&<div className="ws-print-area">
   <h3 style={{marginBottom:4}}>{tr(result.title)} {result.simulated&&<span className="alpha-pill" style={{marginInlineStart:8}}>{tr("Simulation")}</span>}</h3>
   <p className="alpha-subtle">{result.from} – {result.to} · {tr("Generated")} {new Date(result.generatedAt).toLocaleString(locale)}{result.truncated?" · "+tr("Truncated"):""}</p>
   <div className="alpha-grid" style={{margin:"10px 0"}}>{Object.entries(result.summary).map(([k,v])=><div key={k} className="alpha-stat"><strong>{v}</strong><span>{k.replace(/([A-Z])/g," $1").toLowerCase()}</span></div>)}</div>
   {result.notes.map(n=><p key={n} className="alpha-notice">{tr(n)}</p>)}
   <div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:".82rem"}}>
    <thead><tr>{result.columns.map(c=><th key={c.key} style={{textAlign:"start",borderBottom:"2px solid var(--line)",padding:6}}>{tr(c.label)}</th>)}</tr></thead>
    <tbody>{result.rows.slice(0,500).map((r,i)=><tr key={i}>{result.columns.map(c=><td key={c.key} style={{borderBottom:"1px solid var(--line)",padding:6}}>{r[c.key]??"—"}</td>)}</tr>)}</tbody>
   </table></div>
   {result.rows.length===0&&<p className="alpha-subtle">{tr("No rows for this period. Try another date range.")}</p>}
   {result.rows.length>500&&<p className="alpha-subtle">{tr("Showing 500 of {count} rows. Download the CSV for all rows.").replace("{count}",String(result.rows.length))}</p>}
  </div>}
  {schedules.length>0&&<div className="ws-no-print" style={{marginTop:18}}>
   <h3 style={{fontSize:"1rem"}}>{tr("Scheduled reports")}</h3>
   <ul className="alpha-status-list">{schedules.map(s=><li key={s.id}><span>{tr(catalog.find(d=>d.id===s.reportId)?.title??s.reportId)} · {tr(humanize(s.cadence))} · {s.enabled?new Date(s.nextRunAt).toLocaleString(locale):tr("Disabled")}</span>
    {s.enabled&&can(session,"reports:manage")&&<button type="button" onClick={()=>void disable(s.id)}>{tr("Disable")}</button>}</li>)}</ul>
  </div>}
  <ReportTemplates session={session} reportId={q.report} columns={result&&result.reportId===q.report?result.columns:[]} from={q.from} to={q.to}
   onResult={r=>setResult(r as unknown as Result)}/>
  <WorkspaceUsageReport session={session}/>
 </section>;
}
