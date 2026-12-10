"use client";
import {useEffect,useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {formatKpiValue,kpiDefinition,kpiUnit,kpiStatusLabel,type Kpi,type Metric,type KpiResult} from "../../lib/config-reporting";

type Recipient={id:string;name:string};
type Snapshot={id:string;day:string;definitionVersion:number;result:KpiResult};
type KpiData={kpis:Kpi[];catalog:Metric[];recipients:Recipient[]};
const blank={name:"",description:"",metricId:"",windowDays:"30",direction:"INCREASE",target:"",warnAt:"",currency:"",perMetricId:""};

/** Close-out K10 / WF75: custom KPIs from the governed metric catalog, reviewed by a second person. */
export default function CustomKpis({session}:{session:WorkspaceSession}){
 const view=can(session,"reports:view"),manage=can(session,"reports:manage");
 const [data,setData]=useState<KpiData|null>(null),[form,setForm]=useState(blank),[msg,setMsg]=useState<{ok:boolean;text:string}|null>(null);
 const [recipients,setRecipients]=useState<string[]>([]);
 const [history,setHistory]=useState<{name:string;rows:Snapshot[]}|null>(null);
 const [reason,setReason]=useState<Record<string,string>>({});
 const load=async()=>{try{setData(await apiJson<KpiData>("kpis/custom"));}catch(e){setMsg({ok:false,text:(e as Error).message});}};
 useEffect(()=>{if(view)void load();},[view]);
 if(!view)return <section className="alpha-card"><h2>Custom KPIs</h2><p role="alert">You need reports:view to see custom KPIs.</p></section>;
 const run=async(fn:()=>Promise<unknown>,ok:string)=>{try{await fn();setMsg({ok:true,text:ok});await load();}catch(e){setMsg({ok:false,text:(e as Error).message});}};
 const metric=data?.catalog.find(m=>m.id===form.metricId),per=data?.catalog.find(m=>m.id===form.perMetricId);
 const create=()=>{const d=kpiDefinition(form,metric,per);if(!d.ok){setMsg({ok:false,text:d.error});return;}
  void run(()=>apiJson("kpis/custom",{method:"POST",body:{expectedVersion:0,definition:d.value,recipientIds:recipients}}),"KPI saved as a draft. Submit it for review.");setForm(blank);setRecipients([]);};
 const seeHistory=(k:Kpi)=>void run(async()=>{
  const data=await apiJson<{history:Snapshot[]}>("kpis/custom/"+encodeURIComponent(k.id)+"/history");
  setHistory({name:k.name,rows:data.history});
 },"History loaded.");
 const act=(k:Kpi,action:string,body:Record<string,unknown>,ok:string)=>void run(()=>apiJson("kpis/custom/"+encodeURIComponent(k.id)+"/"+action,{method:"POST",
  body:{expectedVersion:k.version,...body}}),ok);
 return <section className="alpha-card" style={{marginTop:16}}>
  <h2>Custom KPIs</h2>
  <p className="alpha-subtle">Pick a metric from the catalogue, set a target, and have a second person approve it. Values show their source; a source with no records
   shows "No data", never zero.</p>
  {msg&&<p role={msg.ok?"status":"alert"}>{msg.text}</p>}
  {!data?<p>Loading KPIs…</p>:<>
   {!data.kpis.length?<p>No custom KPIs yet.</p>:<table className="alpha-table"><thead><tr><th>KPI</th><th>Value</th><th>Target</th><th>Status</th><th>Source</th><th></th></tr></thead><tbody>
    {data.kpis.map(k=>{const r=k.result,cur=k.definition.filters.currency;return <tr key={k.id}>
     <td>{k.name}<div className="alpha-subtle">{k.status.toLowerCase().replace(/_/g," ")} · {k.definition.windowDays}-day window</div></td>
     <td>{r&&"value" in r?formatKpiValue(r.value,r.unit,cur):"—"}</td><td>{formatKpiValue(k.definition.target,kpiUnit(data.catalog.find(m=>m.id===k.definition.metricId),data.catalog.find(m=>m.id===k.definition.per?.metricId)),cur)}</td>
     <td>{r?kpiStatusLabel(r.status):"Not approved yet"}</td><td>{k.metric?k.metric.source+(k.metric.simulated?" (synthetic)":""):"—"}</td>
     <td>{(k.status==="APPROVED"&&r?.status!=="PERMISSION_REQUIRED"||k.status==="RETIRED")&&
      <button type="button" onClick={()=>seeHistory(k)}>History</button>}
      {manage&&k.status==="DRAFT"&&<button type="button" onClick={()=>act(k,"submit",{},"Submitted for independent review.")}>Submit</button>}
      {manage&&k.status==="IN_REVIEW"&&<><button type="button" onClick={()=>act(k,"decide",{decision:"APPROVED"},"Approved.")}>Approve</button>
       <button type="button" onClick={()=>act(k,"decide",{decision:"REJECTED",rationale:"Needs changes"},"Returned to draft.")}>Reject</button></>}
      {manage&&(k.status==="APPROVED"||k.status==="DRAFT")&&<><input placeholder="Reason to retire" value={reason[k.id]??""} onChange={e=>setReason({...reason,[k.id]:e.target.value})}/>
       <button type="button" disabled={(reason[k.id]??"").trim().length<5} onClick={()=>act(k,"retire",{reason:reason[k.id]},"Retired.")}>Retire</button></>}</td></tr>;})}
   </tbody></table>}
   {history&&<section><h3>{history.name} history</h3>
    {history.rows.length?<ul>{history.rows.map(snapshot=><li key={snapshot.id}>
     {snapshot.day} · Definition version {snapshot.definitionVersion} · {kpiStatusLabel(snapshot.result.status)}
     {"value" in snapshot.result&&" · "+formatKpiValue(snapshot.result.value,snapshot.result.unit)}
    </li>)}</ul>:<p>No snapshots yet.</p>}
   </section>}
   {manage&&<div className="ws-form"><h3>New KPI</h3>
    <label>Name<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label>
    <label>Metric<select value={form.metricId} onChange={e=>setForm({...form,metricId:e.target.value})}><option value="">Choose…</option>
     {data.catalog.map(m=><option key={m.id} value={m.id}>{m.label}{m.simulated?" (synthetic)":""}</option>)}</select></label>
    {metric&&<p className="alpha-subtle">{metric.description} Source: {metric.source}.</p>}
    <label>Divide by (optional)<select value={form.perMetricId} onChange={e=>setForm({...form,perMetricId:e.target.value})}><option value="">Nothing — use the metric as is</option>
     {data.catalog.map(m=><option key={m.id} value={m.id}>{m.label}{m.simulated?" (synthetic)":""}</option>)}</select></label>
    {per&&<p className="alpha-subtle">The KPI is a ratio. When the divisor has no data or is zero, it shows no data, never zero.</p>}
    {(metric?.filters.includes("currency")||per?.filters.includes("currency"))&&<label>Currency<input value={form.currency} onChange={e=>setForm({...form,currency:e.target.value.toUpperCase()})}/></label>}
    <label>Window (days)<input type="number" min={1} max={366} value={form.windowDays} onChange={e=>setForm({...form,windowDays:e.target.value})}/></label>
    <label>Better when<select value={form.direction} onChange={e=>setForm({...form,direction:e.target.value})}><option value="INCREASE">Higher</option><option value="DECREASE">Lower</option></select></label>
    <label>Target<input value={form.target} onChange={e=>setForm({...form,target:e.target.value})}/></label>
    <label>Warning level (optional)<input value={form.warnAt} onChange={e=>setForm({...form,warnAt:e.target.value})}/></label>
    <label>Description<textarea rows={2} value={form.description} onChange={e=>setForm({...form,description:e.target.value})}/></label>
    <label>Recipients
     <select multiple value={recipients} onChange={event=>setRecipients([...event.target.selectedOptions].map(option=>option.value))}>
      {data.recipients.map(recipient=><option key={recipient.id} value={recipient.id}>{recipient.name}</option>)}
     </select>
    </label>
    <p>Leave blank for everyone who can view reports and the source metric.</p>
    <button type="button" onClick={create}>Save draft</button>
    <p className="alpha-subtle">You cannot approve a KPI you created.</p>
   </div>}
  </>}
 </section>;
}
