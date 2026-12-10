"use client";
import {useState} from "react";
import RuntimeStudio from "./RuntimeStudio";
import {BRAIN_ACTION_LABELS,brainRunActions,formatRuntimeMoney,type RuntimeTelemetry} from "../../lib/workforce-runtime";
import {CANONICAL_AGENT_IDS} from "@medsol/contracts";
import {type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,val,num,label, type Versioned} from "../../lib/x2-events-field";
import {Feedback,Form,Field,Area,Select,Review} from "../events/X2Fields";
type Profile=Versioned&{agentId:string;displayName:string;instructions:string;createdBy:string};
type Example=Versioned&{profileId:string;label:string;split:string;createdBy:string;input?:string;expected?:string;rightsNote?:string};
type Thread={id:string;version:number;title:string;profileId:string;ownerId:string};
type Participant={threadId:string;userId:string;role:"MEMBER"|"VIEWER"};
type Message={id:string;version:number;threadId:string;mode:string;message:string;response:{kind:string;text?:string;description?:string};taskId:string|null};
type Data={activeUsers?:{id:string;name:string}[];participants?:Participant[];myRoles?:Record<string,"OWNER"|"MEMBER"|"VIEWER">;profiles:Profile[];examples:Example[];threads:Thread[];messages:Message[];runs:{id:string;status:string;currentAgentId:string|null;updatedAt:string}[]};
type Stats={stats:{profileId:string;name:string;prepared:number;accepted:number;costMicros:number;source:string}[]};
export default function AiWorkforce({session}:{session:WorkspaceSession}){
 const can=(p:string)=>session.permissions.some(x=>x===p),allowed=can("workforce:view"),manage=can("agents:manage"),teach=can("workforce:manage");
 const [days,setDays]=useState("30");
 const runtime=useX2<RuntimeTelemetry>("agents/workforce-runtime?days="+days,allowed);
 const w=useX2<Data>("workforce",allowed),s=useX2<Stats>("workforce/performance",allowed);
 if(!allowed)return <p role="alert">You need workforce:view to view workforce records.</p>;
 const d=w.data,post=(p:string,b:unknown)=>void w.post(p,b);
 return <section className="ws-panel"><h2>AI workforce</h2><p>Simulation profiles only — no new executing agents or model calls. Profiles adjust how an existing agent behaves, for review before use.</p><Feedback {...w}/>
 {manage&&<Form busy={w.busy} button="Create draft profile" onSubmit={f=>post("workforce/profiles",{expectedVersion:0,profile:{agentId:val(f,"agent"),displayName:val(f,"name"),instructions:val(f,"instructions")}})}><Select name="agent" title="Agent" options={CANONICAL_AGENT_IDS}/><Field name="name" title="Profile name"/><Area name="instructions" title="Instructions for simulation review"/></Form>}
 {d?.profiles.map(p=><article key={p.id}><h3>{p.displayName}</h3><p>{p.agentId} · {label(p.status)} · v{p.version}</p><p>{p.instructions}</p>
 {manage&&p.status==="DRAFT"&&p.createdBy===session.userId&&<button disabled={w.busy} onClick={()=>post("workforce/profiles/"+p.id+"/submit",{expectedVersion:p.version})}>Submit simulation qualification</button>}
 {manage&&p.status==="QUALIFYING"&&p.createdBy!==session.userId&&<Review path={"workforce/profiles/"+p.id} row={{...p,status:"IN_REVIEW"}} post={post} busy={w.busy}/>}
 {manage&&p.status==="ACTIVE"&&<Form busy={w.busy} button="Pause simulation profile" onSubmit={f=>post("workforce/profiles/"+p.id+"/pause",{expectedVersion:p.version,reason:val(f,"reason")})}><Field name="reason" title="Reason"/></Form>}
 {teach&&p.status==="DRAFT"&&<Form busy={w.busy} button="Submit teaching example" onSubmit={f=>post("workforce/examples",{profileId:p.id,label:val(f,"label"),split:val(f,"split"),input:val(f,"input"),expected:val(f,"expected"),rightsNote:val(f,"rights")})}><Select name="label" title="Example type" options={["POSITIVE","NEGATIVE"]}/><Select name="split" title="Evaluation split" options={["REFERENCE","HELD_OUT"]}/><Area name="input" title="Input"/><Area name="expected" title="Expected output (negative examples specify forbidden output)"/><Area name="rights" title="Rights and purpose evidence"/></Form>}
 {d.examples.filter(e=>e.profileId===p.id).map(e=><div key={e.id}><p>{label(e.label)} · {label(e.split)} · {label(e.status)}</p>{teach&&<><p>Input: {e.input}</p><p>Expected: {e.expected}</p><p>Rights: {e.rightsNote}</p>{e.createdBy!==session.userId&&<Review path={"workforce/examples/"+e.id} row={e} post={post} busy={w.busy}/>}</>}</div>)}</article>)}
 <h3>My agent conversations</h3>{d&&<Form busy={w.busy} button="Create conversation" onSubmit={f=>post("workforce/threads",{profileId:val(f,"profile"),title:val(f,"title")})}><Select name="profile" title="Qualified simulation profile" options={d.profiles.filter(p=>p.status==="ACTIVE").map(p=>({id:p.id,name:p.displayName}))}/><Field name="title" title="Conversation title"/></Form>}
 {d?.threads.map(t=>{
  const owner=t.ownerId===session.userId;
  const participants=d.participants?.filter(member=>member.threadId===t.id)??[];
  const colleagues=d.activeUsers??[];
  const available=colleagues.filter(user=>!participants.some(member=>member.userId===user.id));
  const participantPath="workforce/threads/"+encodeURIComponent(t.id)+"/participants";
  return <article key={t.id}><h4>{t.title}</h4>
   {owner&&<section className="ui-card"><h5>Conversation participants</h5>
    {participants.length?<ul>{participants.map(member=><li key={member.userId}>
     {colleagues.find(user=>user.id===member.userId)?.name??"Colleague"} · {label(member.role)}
     <button type="button" className="ui-btn" disabled={w.busy} onClick={()=>post(participantPath,{expectedVersion:t.version,action:"REMOVE",userId:member.userId})}>Remove participant</button>
    </li>)}</ul>:<p className="ui-empty">Only you can see this conversation.</p>}
    {available.length>0&&<Form busy={w.busy} button="Add participant" onSubmit={f=>post(participantPath,{expectedVersion:t.version,action:"ADD",userId:val(f,"colleague"),role:val(f,"role")})}>
     <Select name="colleague" title="Colleague" options={available}/>
     <Select name="role" title="Conversation access" options={[{id:"VIEWER",name:"Can read"},{id:"MEMBER",name:"Can read and post"}]}/>
    </Form>}
   </section>}{can("workflow:manage")&&<Form busy={w.busy} button="Assemble a team in Studio" onSubmit={f=>post("studio/teams/from-conversation",{threadId:t.id,blueprintId:val(f,"blueprint")})}><Field name="blueprint" title="Team id (lowercase, e.g. launch-team)"/></Form>}{d.messages.filter(m=>m.threadId===t.id).map(m=><div key={m.id}><p>{label(m.mode)}: {m.message}</p><p>{m.response.text??m.response.description}</p>{m.taskId?<p>Confirmed human task: {m.taskId}</p>:m.response.kind==="TASK_PREVIEW"&&can("tasks:manage")&&<Form busy={w.busy} button="Confirm as my human task" onSubmit={f=>post("workforce/messages/"+m.id+"/confirm",{expectedVersion:m.version,assignee:session.userId,estimateMinutes:num(f,"minutes")})}><Field name="minutes" title="Estimated minutes" type="number" min={15} max={1440} value={60}/></Form>}</div>)}{d.myRoles?.[t.id]!=="VIEWER"&&<Form busy={w.busy} button="Send simulation message" onSubmit={f=>post("workforce/threads/"+t.id+"/messages",{expectedVersion:t.version,mode:val(f,"mode"),message:val(f,"message")})}><Select name="mode" title="Mode" options={["ASK","DISCUSS","PREPARE","EXECUTE"]}/><Area name="message" title="Request"/></Form>}</article>;})}
 <h3>Run supervision</h3><p>Pause, resume or terminate a run; retry a stuck step only when no agent result exists; adopt a completed result; skipping a step needs a second supervisor. Nothing is replayed automatically.</p>{d?.runs.map(r=><div key={r.id}><p>{r.id} · {label(r.status)} · {r.currentAgentId??"Unassigned"}</p>{teach&&r.status==="PENDING"&&<Form busy={w.busy} button="Cancel pending run" onSubmit={f=>post("workforce/runs/"+r.id+"/cancel",{reason:val(f,"reason")})}><Field name="reason" title="Reason"/></Form>}
 {teach&&brainRunActions(r.status).length>0&&<Form busy={w.busy} button="Apply supervision" onSubmit={f=>{const action=val(f,"action");post("workforce/runs/"+r.id+"/control",{action,reason:val(f,"reason"),expectedUpdatedAt:r.updatedAt,...(action==="SKIP_DECIDE"?{decision:val(f,"decision")}:{})});}}>
  <Select name="action" title="Action" options={brainRunActions(r.status).map(a=>({id:a,name:BRAIN_ACTION_LABELS[a]??a}))}/><Select name="decision" title="Skip decision (only for deciding a skip)" options={["APPROVED","REJECTED"]} optional/><Field name="reason" title="Reason"/></Form>}</div>)}
 <section className="alpha-card" aria-label="Recorded runtime">
  <h3>Recorded runtime</h3>
  <label>Report window
   <select value={days} onChange={event=>setDays(event.target.value)} disabled={runtime.loading}>
    <option value="7">Last 7 days</option>
    <option value="30">Last 30 days</option>
    <option value="90">Last 90 days</option>
   </select>
  </label>
  <Feedback {...runtime}/>
  {!runtime.loading&&runtime.data?.agents.length===0&&<p className="ui-empty">No runs or visible ledger entries in this window. Try a longer window.</p>}
  {!runtime.loading&&runtime.data?.agents.map(agent=><article key={agent.agentId}>
   <h4>{agent.name}</h4>
   <p>{agent.recorded} recorded · {agent.completed} completed · {agent.failed} failed · {agent.blocked} blocked
    {" · "}{agent.running} running{agent.other?" · "+agent.other+" other":""}</p>
   {agent.cost&&<p>{agent.cost.settledRequests} settled requests · Estimated {formatRuntimeMoney(agent.cost.estimatedMicros)}
    {" · Verified billing "}{formatRuntimeMoney(agent.cost.verifiedMicros)}</p>}
  </article>)}
  {runtime.data&&!runtime.data.canReadCost&&<p>Model cost requires budget:view.</p>}
 </section>
 <RuntimeStudio session={session}/>
 <h3>Simulation performance</h3><Feedback {...s}/>{s.data?.stats.map(p=><p key={p.profileId}>{p.name}: {p.prepared} task previews, {p.accepted} accepted, {p.costMicros} model cost micros. {p.source}.</p>)}</section>;
}
