"use client";
import {useEffect,useState} from "react";
import {usePilotMessages} from "../../lib/pilot-messages";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {move,templateActions,templateIdFromSearch,templateRunPath,toggle,type ReportTemplate,type TemplateAction} from "../../lib/report-templates";

/** Part XV C9c (WF75): build a report template from the columns of a report you just ran plus approved custom KPIs. */
type Column={key:string;label:string};
type Kpi={id:string;name:string;status:string};
export type TemplateResult={title:string;from:string;to:string;columns:Column[];rows:Record<string,string|number|null>[];summary:Record<string,string|number>;notes:string[]};
export default function ReportTemplates({session,reportId,columns,from,to,onResult}:{session:WorkspaceSession;reportId:string;columns:Column[];from:string;to:string;onResult:(r:TemplateResult)=>void}){
 const tr=usePilotMessages();
 const manage=can(session,"reports:manage");
 const [templates,setTemplates]=useState<ReportTemplate[]>([]),[kpis,setKpis]=useState<Kpi[]>([]);
 const [name,setName]=useState(""),[chosen,setChosen]=useState<string[]>([]),[kpiIds,setKpiIds]=useState<string[]>([]);
 const [msg,setMsg]=useState<{ok:boolean;text:string}|null>(null);
 const load=()=>apiJson<{templates:ReportTemplate[]}>("reports/templates").then(v=>setTemplates(v.templates)).catch(()=>setTemplates([]));
 const run=async(id:string)=>{try{onResult(await apiJson<TemplateResult>(templateRunPath(id,from,to)));}catch(e){setMsg({ok:false,text:(e as Error).message});}};
 useEffect(()=>{
  if(!can(session,"reports:view"))return;
  void load();
  apiJson<{kpis:Kpi[]}>("kpis/custom").then(v=>setKpis(v.kpis.filter(k=>k.status==="APPROVED"))).catch(()=>setKpis([]));
  const linked=templateIdFromSearch(window.location.search);if(linked)void run(linked);
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[session.organizationId]);
 useEffect(()=>setChosen([]),[reportId]);
 if(!can(session,"reports:view"))return null;
 async function create(){
  try{await apiJson("reports/templates",{method:"POST",body:{name,sourceReportId:reportId,columns:chosen,kpiIds}});setName("");setChosen([]);setKpiIds([]);setMsg({ok:true,text:tr("Template saved as a draft.")});await load();}
  catch(e){setMsg({ok:false,text:(e as Error).message});}
 }
 async function act(t:ReportTemplate,action:TemplateAction){
  try{await apiJson("reports/templates/"+encodeURIComponent(t.id)+"/action",{method:"POST",body:{expectedVersion:t.version,action}});await load();}
  catch(e){setMsg({ok:false,text:(e as Error).message});}
 }
 const label=(k:string)=>columns.find(c=>c.key===k)?.label??k;
 return <div className="ws-no-print" style={{marginTop:18}} aria-label={tr("Report templates")}>
  <h3 style={{fontSize:"1rem"}}>{tr("Report templates")}</h3>
  <p className="alpha-subtle">{tr("A template keeps chosen columns of one report and approved custom KPIs. A second person approves it before it can run or be scheduled.")}</p>
  {manage&&<fieldset style={{border:"1px solid var(--line)",borderRadius:8,padding:10}}>
   <legend>{tr("New template")}</legend>
   {!columns.length?<p className="alpha-subtle">{tr("Run a report first, then choose its columns.")}</p>:<>
    <label>{tr("Template name")}<input value={name} onChange={e=>setName(e.target.value)} style={{display:"block",width:"100%",boxSizing:"border-box"}}/></label>
    <div style={{display:"flex",flexWrap:"wrap",gap:10,margin:"8px 0"}}>{columns.map(c=><label key={c.key}><input type="checkbox" checked={chosen.includes(c.key)} onChange={()=>setChosen(l=>toggle(l,c.key))}/> {c.label}</label>)}</div>
    {chosen.length>0&&<ol>{chosen.map(k=><li key={k}>{label(k)} <button type="button" aria-label={tr("Move earlier")+": "+label(k)} onClick={()=>setChosen(l=>move(l,k,-1))}>↑</button> <button type="button" aria-label={tr("Move later")+": "+label(k)} onClick={()=>setChosen(l=>move(l,k,1))}>↓</button></li>)}</ol>}
    {kpis.length>0&&<div style={{display:"flex",flexWrap:"wrap",gap:10}}><span>{tr("Approved KPIs")}:</span>{kpis.map(k=><label key={k.id}><input type="checkbox" checked={kpiIds.includes(k.id)} onChange={()=>setKpiIds(l=>toggle(l,k.id))}/> {k.name}</label>)}</div>}
    <button type="button" disabled={name.trim().length<3||!chosen.length} onClick={()=>void create()}>{tr("Save template")}</button>
   </>}
  </fieldset>}
  <div aria-live="polite">{msg&&<p role={msg.ok?"status":"alert"} style={{color:msg.ok?undefined:"var(--danger)"}}>{msg.text}</p>}</div>
  {templates.length===0?<p className="alpha-subtle">{tr("No report templates yet.")}</p>:
   <ul className="alpha-status-list">{templates.map(t=><li key={t.id}><span>{t.name} · {t.sourceReportId} · {tr(t.status)}{t.reviewNote?" · "+t.reviewNote:""}</span>
    <span style={{display:"flex",gap:6,flexWrap:"wrap"}}>
     {t.status==="APPROVED"&&<button type="button" onClick={()=>void run(t.id)}>{tr("Run template")}</button>}
     {templateActions(t,session.userId,manage).map(a=><button key={a} type="button" onClick={()=>void act(t,a)}>{tr(a)}</button>)}
    </span></li>)}</ul>}
 </div>;
}
