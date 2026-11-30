"use client";
import {can,type WorkspaceSession} from '../../lib/workspace-session';
import {useX1} from '../../lib/x1-work-planning';
import {recordStatus} from '../../lib/content-reuse';
import {Area,Feedback,Field,Select,Submit} from '../work/X1Fields';

type Right={id:string;title:string;version:number};
type RecordRow={id:string;title:string;status:string;version:number;channel:string;market:string;usable:boolean;createdBy:string};

export default function RightsAcquisition({session}:{session:WorkspaceSession}){
 const base='ugc/acquisitions',manage=can(session,'ugc:manage');
 const w=useX1<{rights:Right[];acquisitions:RecordRow[]}>(base,can(session,'ugc:view'));
 return <section className="alpha-card">
  <h3>Creative resource acquisition records</h3><Feedback {...w}/>
  <p>Record evidence for existing rights. The workspace does not contact stock providers.</p>
  {w.data?.acquisitions.length===0&&<p className="ui-empty">No acquisitions recorded.</p>}
  {manage&&!!w.data?.rights.length&&<Submit busy={w.busy} button="Submit acquisition evidence" onSubmit={form=>{
   const right=w.data?.rights.find(row=>row.id===form.get('right'));
   if(right)void w.post(base,{
    rightsRecordId:right.id,expectedVersion:right.version,channel:form.get('channel'),market:form.get('market'),
    purpose:form.get('purpose'),evidenceRef:form.get('reference'),
   });
  }}>
   <Select name="right" label="Current rights grant" options={w.data.rights.map(row=>({id:row.id,name:row.title}))}/>
   <Field name="channel" label="Permitted channel"/><Field name="market" label="Permitted market"/>
   <Field name="reference" label="Acquisition receipt or authorization reference"/><Area name="purpose" label="Licensed purpose"/>
  </Submit>}
  {w.data?.acquisitions.map(row=><article key={row.id}>
   <p>{row.title} · {row.channel} · {row.market} · {row.usable?'current':recordStatus(row.status)}</p>
   {row.status==='IN_REVIEW'&&manage&&can(session,'creative:approve')&&row.createdBy!==session.userId&&
    <Submit busy={w.busy} button="Record independent decision" onSubmit={form=>void w.post(base+'/'+row.id+'/decide',{
     expectedVersion:row.version,decision:form.get('decision'),rationale:form.get('reason'),
    })}>
     <Select name="decision" label="Decision" options={[{id:'APPROVED',name:'Approve'},{id:'REJECTED',name:'Reject'}]}/>
     <Area name="reason" label="Review rationale"/>
    </Submit>}
  </article>)}
 </section>;
}
