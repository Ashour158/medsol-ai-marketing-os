"use client";
import RecordSummary from "../shared/RecordSummary";
import {useState} from 'react';
import {apiJson,can,type WorkspaceSession} from '../../lib/workspace-session';
import {useX1} from '../../lib/x1-work-planning';
import {Feedback,Submit,Field,Select} from '../work/X1Fields';
type Ticket={id:string;title:string;status:string;dueAt:string;version:number;pausedAt:string|null};
export default function SupportDepth({session}:{session:WorkspaceSession}){
 const allowed=can(session,'support:manage'),x=useX1<{tickets:Ticket[]}>('support',allowed);
 const [report,setReport]=useState<unknown>(null),[error,setError]=useState('');
 if(!allowed)return <p role="alert">Support manager permission required.</p>;
 return <section className="alpha-card"><h3>SLA exceptions and diagnostics</h3><Feedback {...x}/>
 {error&&<p role="alert">{error}</p>}{!x.data?.tickets.length&&<p className="ui-empty">No support requests.</p>}
 {x.data?.tickets.map(t=><div key={t.id}><strong>{t.title} — {t.status}</strong>
 <p>Due: {t.dueAt}; {t.pausedAt?'paused':'running'}</p>
 <button onClick={async()=>{try{setReport(await apiJson('support/'+t.id+'/diagnostics'));setError('');}
 catch(e){setError(String(e));}}}>View safe diagnostics</button>
 {['OPEN','IN_PROGRESS'].includes(t.status)&&<Submit busy={x.busy} button="Record SLA exception" onSubmit={f=>void x.post(
 'support/'+t.id+'/sla-exception',{expectedVersion:t.version,action:f.get('action'),reason:f.get('reason'),minutes:Number(f.get('minutes'))})}>
 <Select name="action" label="Exception" options={['PAUSE','RESUME','EXTEND'].map(id=>({id,name:id.toLowerCase()}))}/>
 <Field name="reason" label="Reason"/><Field name="minutes" label="Extension minutes" type="number" required={false}/>
 </Submit>}</div>)}{report!==null&&<RecordSummary value={report}/>}</section>;
}
