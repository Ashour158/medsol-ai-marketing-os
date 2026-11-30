"use client";
import {can,type WorkspaceSession} from '../../lib/workspace-session';
import {useX1} from '../../lib/x1-work-planning';
import {actionDate,recordStatus} from '../../lib/content-reuse';
import {Area,Feedback,Field,Select,Submit} from '../work/X1Fields';

type Source={id:string;version:number;name:string};
type Plan={id:string;title:string;status:string;version:number;createdBy:string;nextAt:string|null;occurrences:{id:string;plannedAt:string}[]};

export default function ContentSeriesPlans({session,sources}:{session:WorkspaceSession;sources:Source[]}){
 const base='repurposing/series',manage=can(session,'creative:edit');
 const w=useX1<{plans:Plan[]}>(base,can(session,'creative:view'));
 return <section className="alpha-card">
  <h3>Internal content series</h3><Feedback {...w}/>
  <p>Recurring entries are for internal planning. Publishing remains a separate workflow.</p>
  {w.data?.plans.length===0&&<p className="ui-empty">No content series planned.</p>}
  {manage&&sources.length>0&&<Submit busy={w.busy} button="Schedule internal series" onSubmit={form=>{
   const source=sources.find(row=>row.id===form.get('source'));
   if(source)void w.post(base,{
    derivativeId:source.id,expectedVersion:source.version,title:form.get('title'),intervalDays:Number(form.get('interval')),
    startsAt:actionDate(form.get('start')),endAt:actionDate(form.get('end')),
   });
  }}>
   <Select name="source" label="Approved derivative" options={sources}/><Field name="title" label="Series title"/>
   <Field name="interval" label="Repeat every N days" type="number" min={1} max={90} value={7}/>
   <Field name="start" label="First occurrence" type="datetime-local"/><Field name="end" label="Last permitted occurrence" type="datetime-local"/>
  </Submit>}
  {w.data?.plans.map(row=><article key={row.id}>
   <h4>{row.title} · {recordStatus(row.status)}</h4>
   {row.nextAt&&<p>Next occurrence {new Date(row.nextAt).toLocaleString()}</p>}
   {row.occurrences.map(item=><p key={item.id}>Planned {new Date(item.plannedAt).toLocaleString()}</p>)}
   {manage&&row.createdBy===session.userId&&['ACTIVE','SOURCE_HOLD'].includes(row.status)&&
    <Submit busy={w.busy} button="Stop series" onSubmit={form=>void w.post(base+'/'+row.id,{expectedVersion:row.version,reason:form.get('reason')})}>
     <Area name="reason" label="Reason to stop the series"/>
    </Submit>}
  </article>)}
 </section>;
}
