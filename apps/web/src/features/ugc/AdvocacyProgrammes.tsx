"use client";
import {can,type WorkspaceSession} from '../../lib/workspace-session';
import {useX1} from '../../lib/x1-work-planning';
import {actionDate,recordStatus} from '../../lib/content-reuse';
import {Area,Feedback,Field,Select,Submit} from '../work/X1Fields';

type Program={id:string;title:string;status:string;version:number;participantIds:string[];
 records:{id:string;participantId:string;externalEvidenceRef:string}[]};
type Ref={id:string;name:string};
type Source={id:string;channel:string;status:string;version:number;content:{copy:{headline:string}}};

export default function AdvocacyProgrammes({session}:{session:WorkspaceSession}){
 const base='ugc/advocacy',manage=can(session,'ugc:manage');
 const w=useX1<{programs:Program[];members:Ref[]}>(base,can(session,'ugc:view'));
 const content=useX1<{items:Source[]}>('repurposing',manage&&can(session,'creative:view'));
 const available=content.data?.items.filter(row=>row.status==='APPROVED'&&row.channel==='SOCIAL')??[];
 return <section className="alpha-card">
  <h3>Employee advocacy programmes</h3><Feedback {...w}/>
  <p>Record participation and human-attested shares of approved content.</p>
  {w.data?.programs.length===0&&<p className="ui-empty">No advocacy programmes.</p>}
  {manage&&w.data&&available.length>0&&<Submit busy={w.busy} button="Create programme" onSubmit={form=>{
   const source=available.find(row=>row.id===form.get('source'));
   if(source)void w.post(base,{
    derivativeId:source.id,expectedVersion:source.version,title:form.get('title'),
    participantIds:form.getAll('participant'),rationale:form.get('reason'),
   });
  }}>
   <Select name="source" label="Approved social content" options={available.map(row=>({id:row.id,name:row.content.copy.headline}))}/>
   <Field name="title" label="Programme title"/>
   <label>Employees<select name="participant" multiple required>
    {w.data.members.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}
   </select></label>
   <Area name="reason" label="Programme rationale"/>
  </Submit>}
  {w.data?.programs.map(row=><article key={row.id}>
   <h4>{row.title} · {recordStatus(row.status)}</h4>
   {row.records.map(record=><p key={record.id}>
    {w.data?.members.find(member=>member.id===record.participantId)?.name??'Employee'} · {record.externalEvidenceRef}
   </p>)}
   {manage&&row.status==='ACTIVE'&&<Submit busy={w.busy} button="Record manual share evidence" onSubmit={form=>void w.post(base+'/'+row.id+'/share',{
    expectedVersion:row.version,participantId:form.get('person'),evidenceRef:form.get('proof'),recordedAt:actionDate(form.get('date')),
   })}>
    <Select name="person" label="Programme participant" options={(w.data?.members??[]).filter(member=>row.participantIds.includes(member.id))}/>
    <Field name="proof" label="Evidence reference"/><Field name="date" label="Share occurred at" type="datetime-local"/>
   </Submit>}
  </article>)}
 </section>;
}
