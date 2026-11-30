"use client";
import {useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,val,num,split,label} from "../../lib/x2-events-field";
import {Feedback,Form,Field,Select,Area} from "./X2Fields";
type Scope="events"|"field"|"engagements";
type Source={id:string;version:number;kind:string;name:string};
type Handoff={id:string;sourceKind:string;sourceId:string;sourceVersion:number;version:number;status:string;taskCount:number;doneTasks:number;leadIds:string[];planLineId:string|null;organizerId:string;createdBy:string;currentSource:boolean};
type Data={handoffs:Handoff[];templates:{id:string;kind:string;tasks:[string,number][]}[];regulated:boolean;users:{id:string;name:string}[]};
export default function HandoffPanel({session,scope,sources}:{session:WorkspaceSession;scope:Scope;sources:Source[]}){
 const allowed=can(session,scope==="events"?"events:view":scope==="field"?"field:view":"engagements:view");
 const manage=can(session,scope==="events"?"events:manage":scope==="field"?"field:manage":"engagements:manage");
 const x=useX2<Data>(scope+"/handoffs",allowed),[sourceId,setSourceId]=useState(""),[report,setReport]=useState<unknown>(null),[err,setErr]=useState("");
 const selected=sources.find(s=>s.id===sourceId);
 if(!allowed)return null;
 async function inspect(path:string){try{setErr("");setReport(await apiJson(path));}catch(e){setErr(e instanceof Error?e.message:"Unable to load evidence");}}
 return <section className="alpha-card"><h3>Operational handoffs</h3><p>Internal task and evidence links only. No CRM write, payment or publication.</p>
 <Feedback {...x}/>{x.data&&<>
 <p>{x.data.regulated?"Claims and disclosure review checklist required.":"Standard readiness checklist."}</p>
 {manage&&can(session,"tasks:manage")&&<Form busy={x.busy} button="Generate native handoff" onSubmit={f=>{
 if(!selected)return;void x.post(scope+"/handoffs",{kind:selected.kind,sourceId:selected.id,sourceVersion:selected.version,
 templateId:val(f,"template"),ownerId:val(f,"owner"),...(val(f,"plan")?{planLineId:val(f,"plan")}:{ }),
 ...(selected.kind==="EVENT"&&val(f,"registrations")?{registrationIds:split(val(f,"registrations"))}:{})});
 }}><label>Source<select required value={sourceId} onChange={e=>setSourceId(e.target.value)}><option value="">Select source…</option>
 {sources.map(s=><option key={s.id} value={s.id}>{s.name} · v{s.version}</option>)}</select></label>
 <Select name="template" title="Checklist template" options={x.data.templates.filter(t=>t.kind===selected?.kind).map(t=>({id:t.id,name:label(t.id)}))}/>
 <Select name="owner" title="Task and lead owner" options={x.data.users}/>
 {can(session,"budget:manage")&&<Field name="plan" title="Existing approved allocation ID (optional)" required={false}/>}
 {selected?.kind==="EVENT"&&can(session,"leads:manage")&&<Field name="registrations" title="Consented checked-in registration IDs (optional)" required={false}/>}
 </Form>}
 {!x.data.handoffs.length&&<p className="ui-empty">No handoffs recorded.</p>}
 {x.data.handoffs.map(h=><article key={h.id}><h4>{label(h.sourceKind)} · {sources.find(s=>s.id===h.sourceId)?.name??h.sourceId}</h4>
 <p>Source v{h.sourceVersion} · {label(h.status)} · Tasks {h.doneTasks}/{h.taskCount} complete · {h.leadIds.length} simulated lead links</p>
 {!h.currentSource&&<p>Source evidence is out of date. Review the current source and any linked consent before continuing.</p>}
 {h.planLineId&&can(session,"budget:view")&&<button onClick={()=>void inspect(scope+"/handoffs/"+h.id+"/budget")}>Review linked budget</button>}
 {manage&&h.currentSource&&h.status==="OPEN"&&session.userId!==h.organizerId&&session.userId!==h.createdBy&&<Form busy={x.busy} button="Record independent acceptance" onSubmit={f=>void x.post(scope+"/handoffs/"+h.id+"/accept",{expectedVersion:h.version,status:val(f,"status"),evidence:val(f,"evidence"),deviations:val(f,"deviation")?[{description:val(f,"deviation"),ownerId:val(f,"owner")}]:[]})}>
 <Select name="status" title="Acceptance outcome" options={["DELIVERED","DEVIATION","CANCELLED"]}/><Area name="evidence" title="Acceptance evidence"/>
 <Area name="deviation" title="Deviation (if any)" required={false}/><Select name="owner" title="Deviation owner" options={x.data!.users} optional/>
 </Form>}</article>)}
 {scope==="engagements"&&manage&&can(session,"claims:review")&&<button onClick={()=>void inspect("engagements/transparency-summary")}>Draft transparency summary</button>}
 {err&&<p role="alert">{err}</p>}{report!==null&&<pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{JSON.stringify(report,null,2)}</pre>}
 </>}</section>;
}
