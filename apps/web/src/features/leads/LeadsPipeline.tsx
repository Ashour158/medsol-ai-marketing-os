"use client";
// Close-out Z5b
import OwnerRecordFields from "../configuration-k10/OwnerRecordFields";
import {useWorkspaceOptions} from "../../lib/workspace-options";
import {type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,val,label,type Ref} from "../../lib/x2-events-field";
import {Feedback,Form,Field,Area,Select} from "../events/X2Fields";
type Lead={id:string;version:number;name:string;email:string;company:string;source:string;stage:string;dueAt:string;overdue:boolean;consentEvidence:string|null;handoff:unknown;feedback:string|null};
const next:Record<string,string[]>={INQUIRY:["MQL","RECYCLED","LOST"],MQL:["SAL","RECYCLED","LOST"],SAL:["SQL","RECYCLED","LOST"],SQL:["OPPORTUNITY","RECYCLED","LOST"],OPPORTUNITY:["WON","LOST","RECYCLED"],RECYCLED:["INQUIRY"]};
export default function LeadsPipeline({session}:{session:WorkspaceSession}){
 const can=(p:string)=>session.permissions.some(x=>x===p),allowed=can("leads:view"),manage=can("leads:manage"),w=useX2<{leads:Lead[];users:Ref[]}>("leads",allowed);
 const registrations=useWorkspaceOptions("leads",allowed&&manage,"registrations");
 if(!allowed)return <p>Lead access required.</p>;
 return <section className="ws-panel"><h2>Lead pipeline</h2><p>Simulation records only, synthetic .test or .invalid addresses. CRM handoffs are rehearsals; no emails or external calls.</p><Feedback {...w}/>
 {manage&&w.data&&<><Form busy={w.busy} button="Add synthetic inquiry" onSubmit={f=>void w.post("leads",{name:val(f,"name"),email:val(f,"email"),company:val(f,"company"),source:val(f,"source"),ownerId:val(f,"owner"),consentEvidence:val(f,"consent")||null})}><Field name="name" title="Fixture name"/><Field name="email" title="Synthetic email" type="email"/><Field name="company" title="Company"/><Field name="source" title="Source"/><Select name="owner" title="Owner" options={w.data.users}/><Area name="consent" title="Consent evidence (leave empty for unqualified inquiry)" required={false}/></Form>
 <Form busy={w.busy} button="Import sample consented contact" onSubmit={f=>void w.post("leads",{eventRegistrationId:val(f,"registration"),ownerId:val(f,"owner")})}><Select name="registration" title="Checked-in event registration" options={registrations.data??[]}/><Select name="owner" title="Owner" options={w.data.users}/></Form></>}
 {registrations.error&&<p role="alert">{registrations.error}</p>}
 {w.data?.leads.map(l=><article key={l.id}><h3>{l.name} · {l.company}</h3><p>{l.email} · {l.source} · {label(l.stage)}</p>
 <OwnerRecordFields session={session} objectType="LEAD" objectId={l.id}/>
 <p>Consent: {l.consentEvidence?"Recorded":"Not recorded"} · SLA: {l.dueAt} {l.overdue?"(overdue)":""}</p>
 {manage&&(next[l.stage]?.length??0)>0&&<Form busy={w.busy} button="Move lead" onSubmit={f=>void w.post("leads/"+l.id+"/action",{expectedVersion:l.version,action:"MOVE",stage:val(f,"stage")})}><Select name="stage" title="Next stage" options={next[l.stage]??[]}/></Form>}
 {manage&&l.consentEvidence&&["MQL","SAL","SQL"].includes(l.stage)&&!l.handoff&&<button disabled={w.busy} onClick={()=>void w.post("leads/"+l.id+"/action",{expectedVersion:l.version,action:"HANDOFF"})}>Rehearse CRM handoff</button>}
 {l.handoff!=null&&<><p>Simulation acknowledgment recorded.</p>{manage&&<Form busy={w.busy} button="Record sales feedback" onSubmit={f=>void w.post("leads/"+l.id+"/action",{expectedVersion:l.version,action:"FEEDBACK",feedback:val(f,"feedback")})}><Area name="feedback" title="Sales feedback" value={l.feedback??""}/></Form>}</>}
 {manage&&l.consentEvidence&&<button disabled={w.busy} onClick={()=>void w.post("leads/"+l.id+"/action",{expectedVersion:l.version,action:"REVOKE_CONSENT"})}>Revoke consent</button>}</article>)}</section>;
}
