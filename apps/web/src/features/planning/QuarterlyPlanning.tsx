"use client";
import {friendlyError} from "../../lib/k6";
import {permissionDefinition} from "@medsol/contracts";
import {usePilotMessages} from "../../lib/pilot-messages";
import {useCallback,useEffect,useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {formatMicros,formatMoney,humanize} from "../../lib/ui-format";
import {localQuarter} from "../../lib/local-date";
import {CAMPAIGNS_LINK,objectiveNextStep} from "../../lib/planning-guidance";

type Budget={currency:string;plannedMinor:number;committedMinor:number;actualMinor:number};
type PlanLine=Budget&{id:string;tactic:string;status:string;version:number;createdBy:string};
type Objective={id:string;name:string;description:string;ownerUserId:string|null;target:string|null;status:string;createdBy:string|null;
 budget:Budget[];results:{currency:string;spendMicros:string|null;revenueMicros:string|null}[];leads:string|null;lines:PlanLine[]};
type PeriodData={users:{id:string;name:string}[];objectives:Objective[]};
const currentPeriod=()=>localQuarter();

export default function QuarterlyPlanning({session,onChanged}:{session:WorkspaceSession;onChanged?:()=>void}){
 const tr=usePilotMessages();
 const view=can(session,"budget:view"),edit=can(session,"campaign:edit"),approve=can(session,"campaign:approve"),budget=can(session,"budget:manage");
 const create=["ADMIN","SUPER_ADMIN","MARKETING_DIRECTOR","CMO"].includes(session.role.toUpperCase())&&session.permissions.some(permission=>permissionDefinition(permission).legacy==="MANAGE_OBJECTIVE");
 const [period,setPeriod]=useState(currentPeriod),[data,setData]=useState<PeriodData|null>(null),[busy,setBusy]=useState(false);
 const [creating,setCreating]=useState(false),[reason,setReason]=useState<Record<string,string>>({}),[error,setError]=useState(""),[message,setMessage]=useState("");
 const refresh=useCallback(async()=>{
  if(!view||!/^\d{4}-Q[1-4]$/.test(period))return;
  try{setData(await apiJson<PeriodData>("objectives/quarterly?period="+period));}catch(e){setError(friendlyError(e));}
 },[period,view]);
 useEffect(()=>{setData(null);setError("");void refresh();},[refresh]);
 async function save<T>(path:string,body:unknown){
  setBusy(true);setMessage("");setError("");
  try{const value=await apiJson<T>(path,{method:"POST",body});await refresh();onChanged?.();return value;}
  catch(e){setError(friendlyError(e));return null;}finally{setBusy(false);}
 }
 if(!view)return null;
 const owner=(id:string|null)=>data?.users.find(u=>u.id===id)?.name??tr("Unassigned");
 const activeReason=(id:string)=>reason[id]?.trim()??"";
 const reasonField=(id:string)=><label>{tr("Decision reason")}<input minLength={3} maxLength={2000} value={reason[id]??""} onChange={e=>setReason(previous=>({...previous,[id]:e.target.value}))}/></label>;
 return <section className="ui-page" id="quarterly-objectives">
  <header className="ui-page-head"><h2>{tr("Quarterly planning")}</h2><div className="ui-actions">
   {create&&<button type="button" className="ui-btn" onClick={()=>setCreating(!creating)}>{creating?tr("Close form"):tr("New quarterly objective")}</button>}
   {edit&&budget&&<button type="button" disabled={busy||!data?.objectives.some(o=>o.status==="ACTIVE")} className="ui-btn ui-btn-primary" onClick={()=>void save<{period:string;objectivesCreated:number;linesCreated:number}>("objectives/quarterly/rollover",{period}).then(result=>{
    if(result){setPeriod(result.period);setMessage(tr("{objectives} objective drafts and {lines} plan drafts created for review.").replace("{objectives}",String(result.objectivesCreated)).replace("{lines}",String(result.linesCreated)));}
   })}>{tr("Start next quarter")}</button>}</div></header>
  {!create&&<p className="ui-hint">{tr("A marketing director or organization administrator can create a quarterly objective.")}</p>}
  <label>{tr("Planning quarter")}<input value={period} pattern="[0-9]{4}-Q[1-4]" maxLength={7} placeholder="YYYY-Qn" onChange={e=>setPeriod(e.target.value.toUpperCase())}/></label>
  {error&&<p role="alert" className="ui-feedback ui-feedback-error">{error}</p>}{message&&<p role="status">{message}</p>}
  {create&&creating&&<form className="ui-card ui-form-grid" onSubmit={e=>{e.preventDefault();const body=Object.fromEntries(new FormData(e.currentTarget));
   void save("objectives",{...body,period}).then(result=>{if(result){setCreating(false);setMessage(tr("Objective draft created. Next: Submit objective → a second person approves it → then create campaigns."));}});}}>
   <label>{tr("Objective name")}<span aria-hidden="true"> *</span><input name="name" required minLength={3} maxLength={160}/></label>
   <label>{tr("Owner")}<span aria-hidden="true"> *</span><select name="ownerUserId" required><option value="">{tr("Choose an owner")}</option>{data?.users.map(u=><option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
   <label>{tr("Target")}<input name="target" required maxLength={400}/></label>
   <label>{tr("Description")}<span aria-hidden="true"> *</span><textarea name="description" required maxLength={4000}/></label>
   <div className="ui-form-end"><button className="ui-btn ui-btn-primary" disabled={busy||!data}>{tr("Save objective draft")}</button></div>
  </form>}
  {!data&&!error&&/^\d{4}-Q[1-4]$/.test(period)&&<div className="ui-skeleton-list" aria-busy="true"><div/><div/></div>}
  {data&&!data.objectives.length&&<p className="ui-empty">{tr("No objectives for this quarter.")}</p>}
  {data?.objectives.map(row=><article className="ui-card" key={row.id}>
   <h3>{row.name}</h3><p>{humanize(row.status)} · {owner(row.ownerUserId)}</p><p>{row.description}</p><p>{tr("Target")} · {row.target??"—"}</p>
   {(()=>{const steps=objectiveNextStep(row,session.userId,data.users.find(u=>u.id===row.createdBy)?.name??tr("The requester"),tr);
    return steps.length>0&&<p className="ui-hint" role="note">{steps.join(" ")}{row.status==="ACTIVE"&&<> <a href={CAMPAIGNS_LINK}>{tr("Create a campaign")}</a></>}</p>;})()}
   {row.budget.map(b=><div key={b.currency} className="ui-stats">
    <div className="ui-stat"><span>{tr("Approved plan")}</span><strong>{formatMoney(b.plannedMinor,b.currency)}</strong></div>
    <div className="ui-stat"><span>{tr("Committed")}</span><strong>{formatMoney(b.committedMinor,b.currency)}</strong></div>
    <div className="ui-stat"><span>{tr("Actual spend")}</span><strong>{formatMoney(b.actualMinor,b.currency)}</strong></div>
   </div>)}
   <h4>{tr("Reviewed results")}</h4><p>{row.leads===null?tr("No reviewed lead result"):tr("{leads} reported leads").replace("{leads}",row.leads)}</p>
   {row.results.map(r=><p key={r.currency}>{r.currency} · {formatMicros(r.spendMicros,r.currency)} {tr("reported spend")} · {formatMicros(r.revenueMicros,r.currency)} {tr("reported revenue")}</p>)}
   {row.lines.length>0&&<div className="ui-table-wrap"><table><thead><tr><th>{tr("Plan line")}</th><th>{tr("Status")}</th><th>{tr("Planned")}</th><th>{tr("Committed")}</th><th>{tr("Actual")}</th><th>{tr("Review")}</th></tr></thead><tbody>{row.lines.map(line=><tr key={line.id}>
    <td>{line.tactic}</td><td>{humanize(line.status)}</td><td>{formatMoney(line.plannedMinor,line.currency)}</td><td>{formatMoney(line.committedMinor,line.currency)}</td><td>{formatMoney(line.actualMinor,line.currency)}</td>
    <td>{budget&&line.status==="DRAFT"&&line.createdBy===session.userId&&<button type="button" disabled={busy} onClick={()=>void save("plans/lines/"+line.id+"/submit",{expectedVersion:line.version})}>{tr("Submit plan line")}</button>}
     {budget&&line.status==="IN_REVIEW"&&line.createdBy!==session.userId&&<>{reasonField(line.id)}{["APPROVED","REJECTED"].map(decision=><button key={decision} type="button" disabled={busy||activeReason(line.id).length<3} onClick={()=>void save("plans/lines/"+line.id+"/decide",{expectedVersion:line.version,decision,rationale:activeReason(line.id)})}>{decision==="APPROVED"?tr("Approve line"):tr("Reject line")}</button>)}</>}</td>
   </tr>)}</tbody></table></div>}
   {edit&&row.status==="DRAFT"&&row.createdBy===session.userId&&<details className="ui-fieldset"><summary>{tr("Edit objective draft")}</summary>
    <form className="ui-form-grid" onSubmit={e=>{e.preventDefault();void save("objectives/"+row.id+"/review",{action:"UPDATE",...Object.fromEntries(new FormData(e.currentTarget))});}}>
     <label>{tr("Objective name")}<input name="name" required minLength={3} maxLength={160} defaultValue={row.name}/></label>
     <label>{tr("Owner")}<select name="ownerUserId" required defaultValue={row.ownerUserId??""}><option value="">{tr("Choose an owner")}</option>{data.users.map(u=><option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
     <label>{tr("Target")}<input name="target" required maxLength={400} defaultValue={row.target??""}/></label>
     <label>{tr("Description")}<textarea name="description" required maxLength={4000} defaultValue={row.description}/></label>
     <button className="ui-btn" disabled={busy}>{tr("Save changes")}</button>
    </form></details>}
   <div className="ui-actions">
    {edit&&row.status==="DRAFT"&&row.createdBy===session.userId&&<button type="button" className="ui-btn" disabled={busy} onClick={()=>void save("objectives/"+row.id+"/review",{action:"SUBMIT"})}>{tr("Submit objective")}</button>}
    {approve&&row.status==="IN_REVIEW"&&row.createdBy!==session.userId&&<>{reasonField(row.id)}{["APPROVED","REJECTED"].map(action=><button key={action} type="button" className="ui-btn" disabled={busy||activeReason(row.id).length<3} onClick={()=>void save("objectives/"+row.id+"/review",{action,rationale:activeReason(row.id)})}>{action==="APPROVED"?tr("Approve objective"):tr("Reject objective")}</button>)}</>}
    {edit&&row.status==="ACTIVE"&&(row.ownerUserId===session.userId||row.createdBy===session.userId)&&<>{reasonField(row.id)}<button type="button" className="ui-btn" disabled={busy||activeReason(row.id).length<3} onClick={()=>void save("objectives/"+row.id+"/review",{action:"COMPLETE",rationale:activeReason(row.id)})}>{tr("Mark complete")}</button></>}
   </div>
  </article>)}
 </section>;
}
