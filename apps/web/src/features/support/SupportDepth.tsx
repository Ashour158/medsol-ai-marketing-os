"use client";
import RecordSummary from "../shared/RecordSummary";
import {useState} from 'react';
import {usePilotMessages} from '../../lib/pilot-messages';
import {humanError,formatDateTime} from '../../lib/approvals-ui';
import {usePilotLanguage} from '../../lib/pilot-messages';
import {apiJson,can,type WorkspaceSession} from '../../lib/workspace-session';
import {useX1} from '../../lib/x1-work-planning';
import {Feedback,Submit,Field,Select} from '../work/X1Fields';
type Ticket={id:string;title:string;status:string;dueAt:string;version:number;pausedAt:string|null};
export default function SupportDepth({session}:{session:WorkspaceSession}){
 const allowed=can(session,'support:manage'),x=useX1<{tickets:Ticket[]}>('support',allowed);
 const tr=usePilotMessages(),locale=usePilotLanguage();
 const [report,setReport]=useState<unknown>(null),[error,setError]=useState('');
 if(!allowed)return <p role="alert">{tr("Support manager permission required.")}</p>;
 return <section className="ui-card"><h3>{tr("SLA exceptions and diagnostics")}</h3><p className="ui-hint">{tr("Pause, resume or extend a support deadline with a reason, and view privacy-safe diagnostics.")}</p><Feedback {...x}/>
 {error&&<p role="alert" className="ui-feedback ui-feedback-error">{error}</p>}{!x.data?.tickets.length&&<p className="ui-empty">{tr("No support requests.")}</p>}
 {x.data?.tickets.map(t=><div key={t.id}><strong>{t.title} — {tr(t.status==='OPEN'?'Open':t.status==='IN_PROGRESS'?'In progress':t.status==='RESOLVED'?'Resolved':t.status==='CLOSED'?'Closed':t.status)}</strong>
 <p>{tr('Due')} {formatDateTime(t.dueAt,locale)} · {tr(t.pausedAt?'Deadline paused':'Deadline running')}</p>
 <button type="button" className="ui-btn" onClick={async()=>{try{setReport(await apiJson('support/'+t.id+'/diagnostics'));setError('');}
 catch(e){setError(tr(humanError(e)));}}}>{tr("View safe diagnostics")}</button>
 {['OPEN','IN_PROGRESS'].includes(t.status)&&<Submit busy={x.busy} button={tr("Record SLA exception")} onSubmit={f=>void x.post(
 'support/'+t.id+'/sla-exception',{expectedVersion:t.version,action:f.get('action'),reason:f.get('reason'),minutes:Number(f.get('minutes'))})}>
 <Select name="action" label={tr("Exception")} options={['PAUSE','RESUME','EXTEND'].map(id=>({id,name:tr(id==='PAUSE'?'Pause':id==='RESUME'?'Resume':'Extend')}))}/>
 <Field name="reason" label={tr("Reason")}/><Field name="minutes" label={tr("Extension minutes")} type="number" required={false}/>
 </Submit>}</div>)}{report!==null&&<RecordSummary value={report}/>}</section>;
}
