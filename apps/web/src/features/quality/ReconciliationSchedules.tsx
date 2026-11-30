"use client";

import ReconciliationSources from "./ReconciliationSources";
import {can,type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,label} from "../../lib/x2-events-field";
import {Feedback,Field,Form,Select} from "../events/X2Fields";
import {metricValue} from "../../lib/y5-intelligence";
import {reconciliationScheduleBody,type ReconciliationCriteria} from "../../lib/reconciliation-schedules";

const route="work/reconciliation-schedules";
type Schedule={
 id:string;title:string;version:number;enabled:boolean;nextRunAt:string;criteria:ReconciliationCriteria;
 lastResult:{from:string;to:string;left:string|null;right:string|null;status:string}|null;
};

export default function ReconciliationSchedules({session,sources}:{session:WorkspaceSession;sources:readonly string[]}){
 const allowed=can(session,"quality:manage");
 const work=useX2<{schedules:Schedule[];campaigns:{id:string;name:string}[]}>(route,allowed);
 if(!allowed)return <p role="alert">Scheduled comparisons require quality:manage.</p>;
 return <section>
  <h4>Daily metric reconciliation</h4>
  <p>Compare reviewed internal observations from the previous UTC day.</p>
  <Feedback {...work}/>
  {work.data?.campaigns.length===0&&<p>Create a campaign before scheduling a comparison.</p>}
  {!!work.data?.campaigns.length&&<Form busy={work.busy} button="Schedule daily comparison"
   onSubmit={form=>void work.post(route,reconciliationScheduleBody(form))}>
   <Field name="title" title="Schedule name"/>
   <Select name="campaign" title="Campaign" options={work.data.campaigns}/>
   <Field name="metric" title="Metric key"/>
   <Field name="currency" title="Currency (optional)" required={false}/>
   <ReconciliationSources sources={sources}/>
   <Field name="tolerance" title="Absolute tolerance" type="number" min={0} value={0}/>
  </Form>}
  {work.data?.schedules.length===0&&<p className="ui-empty">No daily comparisons have been scheduled.</p>}
  {work.data?.schedules.map(schedule=><article key={schedule.id}>
   <h5>{schedule.title}</h5>
   <p>{schedule.enabled?"Next run "+new Date(schedule.nextRunAt).toLocaleString():"Paused"}</p>
   {schedule.lastResult&&<p>
    {label(schedule.lastResult.status)} for {schedule.lastResult.from.slice(0,10)} · First {metricValue(schedule.lastResult.left)}
    {" · Second "}{metricValue(schedule.lastResult.right)}
   </p>}
   <button type="button" disabled={work.busy} onClick={()=>void work.post(route,{
    id:schedule.id,title:schedule.title,criteria:schedule.criteria,expectedVersion:schedule.version,enabled:!schedule.enabled,
   })}>{schedule.enabled?"Pause schedule":"Resume schedule"}</button>
  </article>)}
 </section>;
}
