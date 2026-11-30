"use client";
import {useState} from "react";
import {apiJson,type WorkspaceSession} from "../../lib/workspace-session";
import {val,num} from "../../lib/x2-events-field";
import {Form,Field} from "../events/X2Fields";
type Preview={segment:string;steps:{contentRef:string;scheduledDay:number;eligible:boolean}[];sendAuthorized:boolean};
export default function EducationJourneys({session}:{session:WorkspaceSession}){
 const [preview,setPreview]=useState<Preview|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 if(!session.permissions.some(p=>p==="email:manage"))return <p>Email management access required.</p>;
 async function run(f:FormData){setBusy(true);setError("");try{setPreview(await apiJson<Preview>("education/preview",{method:"POST",body:{segment:val(f,"segment"),consent:f.get("consent")==="on",steps:[{contentRef:val(f,"content1"),delayDays:num(f,"delay1")},{contentRef:val(f,"content2"),delayDays:num(f,"delay2")}]}}));}catch(e){setError(e instanceof Error?e.message:"Preview failed");}finally{setBusy(false);}}
 return <section className="ws-panel"><h2>Customer education preview</h2><p>Simulated schedule, not a persisted journey. No messages will be sent. Eligibility does not authorize delivery.</p><Form busy={busy} button="Preview education sequence" onSubmit={f=>void run(f)}><Field name="segment" title="Audience segment"/><label><input type="checkbox" name="consent"/> Simulated explicit consent</label><Field name="content1" title="First content reference"/><Field name="delay1" title="First delay in days" type="number" min={0} max={180} value={0}/><Field name="content2" title="Second content reference"/><Field name="delay2" title="Second delay in days" type="number" min={0} max={180} value={7}/></Form>{error&&<p role="alert">{error}</p>}{preview&&<div><h3>{preview.segment}</h3>{preview.steps.map((s,i)=><p key={i}>Day {s.scheduledDay}: {s.contentRef} — {s.eligible?"Eligible in simulation":"Blocked: no consent"}</p>)}<p>Delivery not authorized.</p></div>}</section>;
}
