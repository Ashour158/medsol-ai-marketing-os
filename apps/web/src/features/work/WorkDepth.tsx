"use client";
import {can,type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,val,num,utc,label} from "../../lib/x2-events-field";
import {Feedback,Form,Field,Area,Select} from "../events/X2Fields";
type Rule={id:string;title:string;frequency:string;version:number;createdBy:string;enabled:boolean};
type Req={id:string;title:string;status:string;version:number;requestedBy:string;tasks:{id:string;title:string;status:string}[]};
type Gate={id:string;workflowId:string;stepKey:string;approvalId:string;version:number;reviewerUserId:string};
type Data={rules:Rule[];requests:Req[];users:{id:string;name:string}[];gates:Gate[]};
export default function WorkDepth({session}:{session:WorkspaceSession}){
 const allowed=can(session,"tasks:view"),manage=can(session,"tasks:manage"),w=useX2<Data>("work/recurrence",allowed);
 if(!allowed)return <p role="alert">You need tasks:view.</p>;
 const d=w.data;
 const post=(path:string,body:unknown)=>void w.post(path,body);
 return <section className="alpha-card"><h3>Recurring work and service delivery</h3><Feedback {...w}/>
 {manage&&d&&<Form busy={w.busy} button="Save recurring work rule" onSubmit={f=>post("work/recurrence",{rule:{
  title:val(f,"title"),frequency:val(f,"frequency"),firstAt:utc(val(f,"first")),endAt:utc(val(f,"end")),
  expectedVersion:0,task:{title:val(f,"title"),description:val(f,"description"),assignee:val(f,"owner"),
   estimateMinutes:num(f,"minutes"),priority:val(f,"priority")}}})}>
  <Field name="title" title="Work title"/><Area name="description" title="Delivery requirements"/>
  <Select name="frequency" title="Frequency (UTC)" options={["DAILY","WEEKLY","MONTHLY"]}/>
  <Field name="first" title="First occurrence" type="datetime-local"/><Field name="end" title="End date" type="datetime-local"/>
  <Select name="owner" title="Human assignee" options={d.users}/>
  <Field name="minutes" title="Estimated minutes" type="number" min={15} max={24000} value={60}/>
  <Select name="priority" title="Priority" options={["LOW","NORMAL","HIGH","URGENT"]} value="NORMAL"/>
 </Form>}
 {d&&!d.rules.length&&manage&&<p className="ui-empty">No recurring rules. Create one above.</p>}
 {d?.rules.map(r=><article key={r.id}><p>{r.title} · {label(r.frequency)} · {r.enabled?"Enabled":"Disabled"}</p>
 {r.createdBy===session.userId&&r.enabled&&<>
 <button disabled={w.busy} onClick={()=>post("work/recurrence/"+r.id+"/action",{expectedVersion:r.version,action:"GENERATE_DUE"})}>
 Generate due occurrences</button>
 <button disabled={w.busy} onClick={()=>post("work/recurrence/"+r.id+"/action",{expectedVersion:r.version,action:"DISABLE"})}>
 Disable rule</button></>}</article>)}
 <h4>Request delivery</h4>{d?.requests.map(r=><article key={r.id}><p>{r.title} · {label(r.status)}</p>
 <ul>{r.tasks.map(t=><li key={t.id}>{t.title} — {label(t.status)}</li>)}</ul>
 {r.requestedBy===session.userId&&["TRIAGED","DELIVERY_REJECTED"].includes(r.status)&&
 <Form busy={w.busy} button="Record delivery decision" onSubmit={f=>post("work/requests/"+r.id+"/delivery",{
  expectedVersion:r.version,action:val(f,"action"),reason:val(f,"reason")})}>
 <Select name="action" title="Decision" options={r.status==="TRIAGED"?["ACCEPT","REJECT"]:["RESTART"]}/>
 <Area name="reason" title="Reason"/></Form>}
 {manage&&d&&r.status==="TRIAGED"&&<Form busy={w.busy} button="Add linked task" onSubmit={f=>post(
  "work/requests/"+r.id+"/delivery",{expectedVersion:r.version,action:"ADD_TASK",reason:val(f,"reason"),
   task:{title:val(f,"task"),description:val(f,"reason"),type:"STANDARD",priority:"NORMAL",assignee:val(f,"owner"),
    estimateMinutes:num(f,"minutes")}})}>
  <Field name="task" title="Additional task"/><Area name="reason" title="Reason"/>
  <Select name="owner" title="Owner" options={d.users}/><Field name="minutes" title="Minutes" type="number" min={15} value={60}/>
 </Form>}</article>)}
 {can(session,"approvals:decide")&&d?.gates.map(g=><Form key={g.id} busy={w.busy} button="Reassign pending gate"
  onSubmit={f=>post("work/gates/"+g.workflowId+"/reassign",{expectedVersion:g.version,approvalId:g.approvalId,
   reviewerUserId:val(f,"reviewer"),reason:val(f,"reason")})}>
  <p>Pending gate {label(g.stepKey)} · Assigned to {d.users.find(u=>u.id===g.reviewerUserId)?.name??"Reviewer"}</p>
  <Select name="reviewer" title="Replacement reviewer" options={d.users.filter(u=>u.id!==g.reviewerUserId)}/>
  <Area name="reason" title="Reassignment rationale"/></Form>)}</section>;
}
