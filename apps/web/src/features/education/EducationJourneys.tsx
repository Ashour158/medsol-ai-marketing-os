"use client";
import {useEffect,useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {val,num} from "../../lib/x2-events-field";
import {Form,Field} from "../events/X2Fields";
import {usePilotMessages} from "../../lib/pilot-messages";
import {educationJourneyPayload,journeyActions,type EducationJourney} from "../../lib/education-journeys";
import {Feedback} from "../shared/WorkspaceFields";
type Preview={segment:string;steps:{contentRef:string;scheduledDay:number;eligible:boolean}[];sendAuthorized:boolean};
export default function EducationJourneys({session}:{session:WorkspaceSession}){
 const [preview,setPreview]=useState<Preview|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const tr=usePilotMessages();
 const manage=can(session,"email:manage");
 async function run(f:FormData){setBusy(true);setError("");try{setPreview(await apiJson<Preview>("education/preview",{method:"POST",body:{segment:val(f,"segment"),consent:f.get("consent")==="on",steps:[{contentRef:val(f,"content1"),delayDays:num(f,"delay1")},{contentRef:val(f,"content2"),delayDays:num(f,"delay2")}]}}));}catch(e){setError(e instanceof Error?e.message:"Preview failed");}finally{setBusy(false);}}
 return <>{manage&&<section className="ws-panel"><h2>Customer education preview</h2><p>Simulated schedule, not a persisted journey. No messages will be sent. Eligibility does not authorize delivery.</p><Form busy={busy} button="Preview education sequence" onSubmit={f=>void run(f)}><Field name="segment" title="Audience segment"/><label><input type="checkbox" name="consent"/> Simulated explicit consent</label><Field name="content1" title="First content reference"/><Field name="delay1" title="First delay in days" type="number" min={0} max={180} value={0}/><Field name="content2" title="Second content reference"/><Field name="delay2" title="Second delay in days" type="number" min={0} max={180} value={7}/></Form>{error&&<p role="alert">{error}</p>}{preview&&<div><h3>{preview.segment}</h3>{preview.steps.map((s,i)=><p key={i}>Day {s.scheduledDay}: {s.contentRef} — {s.eligible?"Eligible in simulation":"Blocked: no consent"}</p>)}<p>Delivery not authorized.</p></div>}</section>}{can(session,"email:view")?<SavedJourneys session={session}/>:!manage&&<p>{tr("Email management access required.")}</p>}</>;
}

function SavedJourneys({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages();
 const [journeys,setJourneys]=useState<EducationJourney[]>([]);
 const [steps,setSteps]=useState<number[]>([0]);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [notice,setNotice]=useState("");

 async function reload(){
  setLoading(true);
  setError("");
  try{
   const result=await apiJson<{journeys:EducationJourney[]}>("education/journeys");
   setJourneys(result.journeys);
  }catch(e){setError(e instanceof Error?e.message:tr("Could not load education journeys."));}
  finally{setLoading(false);}
 }
 useEffect(()=>{void reload();},[]);

 async function save(path:string,body:unknown){
  setBusy(true);
  setError("");
  setNotice("");
  try{
   await apiJson(path,{method:"POST",body});
   setNotice(tr("Journey saved."));
   await reload();
  }catch(e){setError(e instanceof Error?e.message:tr("Could not save the journey."));}
  finally{setBusy(false);}
 }

 return <section className="ws-panel">
  <h2>{tr("Saved education journeys")}</h2>
  <p>{tr("Simulated: nothing is sent")}</p>
  {can(session,"email:manage")&&<Form busy={busy} button={tr("Create journey")}
   onSubmit={form=>void save("education/journeys",educationJourneyPayload(form))}>
   <label>{tr("Journey name")}<input name="name" required minLength={3} maxLength={120}/></label>
   <label>{tr("Audience segment")}<input name="segment" required maxLength={120}/></label>
   <Field name="startsOn" title={tr("Start date")} type="date"/>
   {steps.map((id,index)=><fieldset className="ui-fieldset" key={id}>
    <legend>{tr("Journey step")} {index+1}</legend>
    <label>{tr("Content reference")}<input name="contentRef" required maxLength={200}/></label>
    <Field name="delayDays" title={tr("Delay in days")} type="number" min={0} max={180} value={0}/>
    <button className="ui-btn" type="button" disabled={index===0||busy} onClick={()=>setSteps(rows=>rows.map((row,i)=>i===index-1?id:i===index?rows[index-1]!:row))}>{tr("Move earlier")}</button>
    <button className="ui-btn" type="button" disabled={steps.length===1||busy} onClick={()=>setSteps(rows=>rows.filter(row=>row!==id))}>{tr("Remove step")}</button>
   </fieldset>)}
   <button className="ui-btn" type="button" disabled={steps.length>=20||busy} onClick={()=>setSteps(rows=>[...rows,Math.max(...rows)+1])}>{tr("Add journey step")}</button>
  </Form>}
  <Feedback loading={loading} error={error} notice={notice} retry={reload}/>
  {!loading&&!error&&journeys.length===0&&<p className="ui-empty">{tr("No saved education journeys.")}</p>}
  {journeys.map(journey=><article className="ws-panel" key={journey.id} aria-label={journey.name}>
   <h3>{journey.name}</h3>
   <p>{journey.segment} · <span className="ui-badge">{tr(journey.status)}</span></p>
   <p>{tr("Journey reviewer")} {journey.reviewedBy??tr("Awaiting a review")}</p>
   <ol>{journey.schedule.map(step=><li key={step.step}><time dateTime={step.date}>{step.date}</time>
    {" · "}{step.contentRef}{step.due&&<> · <strong>{tr("Step due")}</strong></>}</li>)}</ol>
   {journey.simulatedDelivery&&<p>{tr("Simulated: nothing is sent")} · {tr("Due steps")} {journey.simulatedDelivery.dueSteps}</p>}
   <div className="ui-form-end">{journeyActions(journey,session).map(action=><button className="ui-btn"
    type="button" key={action} disabled={busy||loading}
    onClick={()=>void save("education/journeys/"+encodeURIComponent(journey.id)+"/action",{action,expectedVersion:journey.version})}>
    {tr(action)}
   </button>)}</div>
  </article>)}
 </section>;
}
