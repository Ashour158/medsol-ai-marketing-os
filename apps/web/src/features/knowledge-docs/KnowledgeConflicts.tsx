"use client";
import {can,type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,val,label} from "../../lib/x2-events-field";
import {Feedback,Form,Select,Area} from "../events/X2Fields";
import {useState} from "react";
import {CONFLICT_OUTCOMES,conflictDecideBody,conflictResolveBody} from "../../lib/governed-actions-ui";
type Facts={subject:string;entries:{id:string;authority:number;value:string}[];proposedSourceId:string|null};
type Data={facts:Facts[];relations:{id:string;status:string;fromDocumentId:string;toDocumentId:string;createdBy:string}[];sources:{id:string;title:string}[]};
export default function KnowledgeConflicts({session}:{session:WorkspaceSession}){
 const manage=can(session,"knowledge:manage"),w=useX2<Data>("knowledge/conflicts",manage);
 const [formError,setFormError]=useState("");
 const send=(path:string,built:{ok:true;body:unknown}|{ok:false;error:string})=>{setFormError(built.ok?"":built.error);if(built.ok)void w.post(path,built.body);};
 if(!manage)return <p role="alert">Conflict review requires knowledge:manage.</p>;
 const source=(id:string)=>w.data?.sources.find(s=>s.id===id)?.title??"Unavailable source";
 return <section className="alpha-card"><h3>Knowledge conflict review</h3><p>Advisory authority ranking; no automatic replacement.</p><Feedback {...w}/>
 {w.data?.facts.length===0&&<p className="ui-empty">No conflicting key-value facts found in the reviewed scope.</p>}
 {w.data?.facts.map(f=><article key={f.subject}><h4>{f.subject}</h4>{f.entries.map((e,i)=><p key={i}>{source(e.id)}: {e.value}</p>)}
 <p>Suggested source: {f.proposedSourceId?source(f.proposedSourceId):"Independent judgment required"}</p>
 <Form busy={w.busy} button="Propose reviewed conflict hold" onSubmit={v=>void w.post("knowledge/conflicts",
 {subject:f.subject,fromDocumentId:val(v,"from"),toDocumentId:val(v,"to")})}>
 <Select name="from" title="First source" options={[...new Set(f.entries.map(e=>e.id))].map(id=>({id,name:source(id)}))}/>
 <Select name="to" title="Second source" options={[...new Set(f.entries.map(e=>e.id))].map(id=>({id,name:source(id)}))}/></Form></article>)}
 {w.data?.relations.map(e=><article key={e.id}><p>{source(e.fromDocumentId)} ↔ {source(e.toDocumentId)} · {label(e.status)}</p>
 {e.status==="PROPOSED"&&e.createdBy!==session.userId&&<Form busy={w.busy} button="Review hold" onSubmit={f=>void w.post("knowledge/conflicts/"+e.id+"/review",
 {decision:val(f,"decision"),reason:val(f,"reason")})}><Select name="decision" title="Decision" options={["APPROVE","REVOKE"]}/>
 <Area name="reason" title="Evidence and rationale"/></Form>}
 {e.status==="REVIEWED"&&<div className="ui-form-stack">
 <p className="ui-hint">Close-out Z3: one person proposes how to resolve this conflict; a different person decides it. You cannot decide a resolution you proposed — the server refuses it.</p>
 <Form busy={w.busy} button="Propose resolution" onSubmit={f=>send("knowledge/conflicts/"+e.id+"/resolve",conflictResolveBody(val(f,"outcome"),val(f,"reason")))}>
 <Select name="outcome" title="Outcome" options={CONFLICT_OUTCOMES.map(o=>({id:o.id,name:o.name}))}/>
 <Area name="reason" title="Why (at least 12 characters)"/></Form>
 <Form busy={w.busy} button="Decide proposed resolution" onSubmit={f=>send("knowledge/conflicts/"+e.id+"/decide",conflictDecideBody(val(f,"decision"),val(f,"reason")))}>
 <Select name="decision" title="Independent decision" options={[{id:"APPROVED",name:"Approve the proposed resolution"},{id:"REJECTED",name:"Reject it"}]}/>
 <Area name="reason" title="Decision rationale (at least 12 characters)"/></Form>
 <p className="ui-hint">Keeping one source revokes the other and lists workflow runs whose evidence must be re-checked.</p></div>}</article>)}
 {formError&&<p role="alert" className="ui-feedback ui-feedback-error">{formError}</p>}</section>;
}
