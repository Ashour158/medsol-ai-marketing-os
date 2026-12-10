"use client";
import {useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,val,num,utc,label} from "../../lib/x2-events-field";
import {Feedback,Form,Field,Area,Select,Review} from "../events/X2Fields";
import {splitLines,metricValue} from "../../lib/y5-intelligence";
import ReconciliationSources from "./ReconciliationSources";
import ReconciliationSchedules from "./ReconciliationSchedules";
type Case={id:string;version:number;title:string;status:string;effectivenessDueAt:string|null;effectivenessReview:unknown};
type Procedure={id:string;version:number;status:string;routingRole:string;maxForwardMinutes:number;createdBy:string};
type Result={left:string|null;right:string|null;status:string};
export default function QualityDepth({session}:{session:WorkspaceSession}){
 const manage=can(session,"quality:manage"),w=useX2<{cases:Case[];procedure:Procedure[];campaigns:{id:string;name:string}[];observedSources:string[]}>("quality/operations",manage);
 const [result,setResult]=useState<Result|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 if(!manage)return <p role="alert">Quality operations require quality:manage.</p>;
 async function reconcile(f:FormData){
  setBusy(true);
  setError("");
  try{setResult(await apiJson<Result>("quality/reconciliation",{method:"POST",body:{campaignId:val(f,"campaign"),metric:val(f,"metric"),
  currency:val(f,"currency")||null,leftSource:val(f,"left"),rightSource:val(f,"right"),from:utc(val(f,"from")),to:utc(val(f,"to")),
  tolerance:num(f,"tolerance")}}));}catch(e){setError(e instanceof Error?e.message:"Reconciliation failed");}finally{setBusy(false);}
 }
 return <section className="alpha-card"><h3>Quality operations</h3><Feedback {...w}/>
 <h4>Metric reconciliation</h4><Form busy={busy} button="Compare reviewed sources" onSubmit={f=>void reconcile(f)}>
 <Select name="campaign" title="Campaign" options={w.data?.campaigns??[]}/><Field name="metric" title="Metric key"/><Field name="currency" title="Currency (optional)" required={false}/>
 <ReconciliationSources sources={w.data?.observedSources??[]}/><Field name="from" title="From" type="datetime-local"/>
 <Field name="to" title="To" type="datetime-local"/><Field name="tolerance" title="Absolute tolerance" type="number" min={0} value={0}/></Form>
 {error&&<p role="alert">{error}</p>}{result&&<p>{label(result.status)} · First: {metricValue(result.left)} · Second: {metricValue(result.right)}</p>}
 <ReconciliationSchedules session={session} sources={w.data?.observedSources??[]}/>
 <h4>Corrective action evidence</h4>{w.data?.cases.length===0&&<p className="ui-empty">No corrective action cases.</p>}
 {w.data?.cases.map(c=><article key={c.id}><h5>{c.title}</h5><p>{label(c.status)}</p>{c.status!=="CLOSED"&&
 <Form busy={w.busy} button="Record root cause" onSubmit={f=>void w.post("quality/cases/"+c.id+"/root-cause",{expectedVersion:c.version,
 method:val(f,"method"),answers:splitLines(val(f,"answers")),effectivenessDays:num(f,"days"),...(val(f,"incident")?{incidentId:val(f,"incident")}:{})})}>
 <Select name="method" title="Method" options={["FIVE_WHYS","FISHBONE"]}/><Area name="answers" title="Five why answers or six fishbone categories, one per line"/>
 <Field name="days" title="Effectiveness review after closure (days)" type="number" min={1} max={365} value={30}/>
 <Field name="incident" title="Incident reference (optional)" required={false}/></Form>}
 {c.effectivenessDueAt&&<p>Effectiveness review due {c.effectivenessDueAt}</p>}
 {c.effectivenessDueAt&&Date.parse(c.effectivenessDueAt)<=Date.now()&&!c.effectivenessReview&&
 <Form busy={w.busy} button="Record independent effectiveness check" onSubmit={f=>void w.post("quality/cases/"+c.id+"/effectiveness",
 {expectedVersion:c.version,effective:val(f,"effective")==="YES",evidence:val(f,"evidence")})}>
 <Select name="effective" title="Effective?" options={["YES","NO"]}/><Area name="evidence" title="Evidence"/></Form>}</article>)}
 <h4>Safety procedure</h4><p>Tenant procedure, not clinical or legal assessment. Internal routing only.</p>
 <Form busy={w.busy} button="Submit procedure for review" onSubmit={f=>void w.post("quality/safety-procedure",{fields:["source reference","receipt time","description"],
 routingRole:val(f,"role"),maxForwardMinutes:num(f,"minutes")})}><Select name="role" title="Routing role" options={["ADMIN","SUPER_ADMIN","MARKETING_DIRECTOR","CMO"]}/>
 <Field name="minutes" title="Maximum minutes to forward" type="number" min={1} max={240} value={60}/></Form>
 {w.data?.procedure.map(p=><article key={p.id}><p>{label(p.status)} · {label(p.routingRole)} · {p.maxForwardMinutes} minutes</p>
 {p.status==="IN_REVIEW"&&p.createdBy!==session.userId&&<Review path={"quality/safety-procedure/"+p.id} row={p} post={(p,b)=>void w.post(p,b)} busy={w.busy}/>}</article>)}
 <Form busy={w.busy} button="Flag possible community safety signal" onSubmit={f=>void w.post("quality/community/"+val(f,"case")+"/safety",
 {expectedVersion:num(f,"version"),description:val(f,"description")})}><Field name="case" title="Existing community case reference"/>
 <Field name="version" title="Community case version" type="number" min={1}/><Area name="description" title="Minimum necessary evidence"/></Form></section>;
}
