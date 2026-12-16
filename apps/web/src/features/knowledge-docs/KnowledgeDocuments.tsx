"use client";
import {type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,val,split,utc,label} from "../../lib/x2-events-field";
import {Feedback,Form,Field,Area,Select} from "../events/X2Fields";
import {AccessDeniedPanel} from "../shared/AccessDenied";
import {isAccessDenied} from "../../lib/access-denied";
type Doc={id:string;title:string;status:string;createdBy:string;agentScope:string[];expiresAt:string|null};
export default function KnowledgeDocuments({session}:{session:WorkspaceSession}){
 const can=(p:string)=>session.permissions.some(x=>x===p),allowed=can("knowledge:view"),manage=can("knowledge:manage"),w=useX2<{documents:Doc[]}>("knowledge/documents",allowed);
 if(!allowed)return <p>Knowledge access required.</p>;
 if(!w.data&&isAccessDenied(w.error))return <AccessDeniedPanel title="Knowledge documents"/>;
 const post=(p:string,b:unknown)=>void w.post(p,b);
 return <section className="ws-panel"><h2>Knowledge documents</h2><p>Paste authorized text, Markdown, CSV or HTML content into the existing knowledge review pipeline. Use the encrypted vault below to submit files.</p><Feedback {...w}/>
 {manage&&<Form busy={w.busy} button="Quarantine document for review" onSubmit={f=>post("knowledge/documents",{fileName:val(f,"name"),mediaType:val(f,"type"),text:val(f,"text"),agentScope:split(val(f,"scope")),expiresAt:utc(val(f,"expiry"))})}><Field name="name" title="Document title"/><Select name="type" title="Content format" options={["text/plain","text/markdown","text/csv","text/html"]}/><Area name="text" title="Document text (max 24,000 characters)"/><Field name="scope" title="Agents that may use this document, comma separated (blank = reviewer only)" required={false}/><Field name="expiry" title="Expiry (required)" type="datetime-local"/></Form>}
 {w.data?.documents.map(d=><article key={d.id}><h3>{d.title}</h3><p>{label(d.status)} · {d.agentScope.join(", ")||"Reviewer only"} · Expiry {d.expiresAt??"Not set"}</p>{manage&&d.createdBy!==session.userId&&d.status==="QUARANTINED"&&<Form busy={w.busy} button="Record independent document review" onSubmit={f=>post("knowledge/documents/"+d.id+"/review",{decision:val(f,"decision"),reason:val(f,"reason")})}><Select name="decision" title="Decision" options={["REVIEW","REJECT"]}/><Area name="reason" title="Evidence and rationale"/></Form>}{manage&&!["REVOKED","REJECTED"].includes(d.status)&&<Form busy={w.busy} button="Revoke document" onSubmit={f=>post("knowledge/documents/"+d.id+"/revoke",{reason:val(f,"reason")})}><Area name="reason" title="Revocation rationale"/></Form>}</article>)}</section>;
}
