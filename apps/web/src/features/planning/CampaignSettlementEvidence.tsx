"use client";
import {can,type WorkspaceSession} from '../../lib/workspace-session';
import {useX1} from '../../lib/x1-work-planning';
import {evidenceReview,recordedDay} from '../../lib/finance-evidence';
import {Area,Feedback,Field,Select,Submit} from '../work/X1Fields';

type Settlement={id:string;reference:string;status:string;currency:string;version:number;amountMinor:number;createdBy:string};
type Purchase={id:string;title:string;actualMinor:number};

export default function CampaignSettlementEvidence({session,closeoutId}:{
 session:WorkspaceSession;closeoutId:string;
}){
 const path='plans/closeouts/'+encodeURIComponent(closeoutId)+'/settlement-evidence';
 const allowed=can(session,'budget:view'),manage=can(session,'budget:manage');
 const w=useX1<{closeoutVersion:number;closeoutStatus:string;purchases:Purchase[];evidence:Settlement[]}>(path,allowed);
 if(!allowed)return null;
 return <details><summary>Settlement evidence</summary>
  <Feedback {...w}/>
  <p>Manual payment references are recorded for review. The workspace does not move funds.</p>
  {w.data?.evidence.length===0&&<p className="ui-empty">No settlement evidence recorded.</p>}
  {manage&&w.data?.closeoutStatus==='REVIEW_ACCEPTED'&&w.data.purchases.length>0&&
   <Submit busy={w.busy} button="Submit settlement evidence" onSubmit={f=>void w.post(path,{
    action:'PROPOSE',expectedVersion:w.data?.closeoutVersion,purchaseId:f.get('purchase'),amountMinor:Number(f.get('amount')),
    reference:f.get('reference'),recordedOn:recordedDay(f.get('date')),evidence:f.get('evidence'),
   })}>
    <Select name="purchase" label="Matched purchase" options={w.data.purchases.map(p=>({id:p.id,name:p.title+' · '+p.actualMinor+' minor units'}))}/>
    <Field name="reference" label="Unique payment reference"/>
    <Field name="amount" label="Amount in minor units" type="number" min={1}/>
    <Field name="date" label="Recorded payment date" type="date"/>
    <Area name="evidence" label="Payment evidence reference"/>
   </Submit>}
  {w.data?.evidence.map(row=><article key={row.id}>
   <p>{row.reference} · {row.amountMinor} {row.currency} minor units · {row.status.toLowerCase().replaceAll('_',' ')}</p>
   {manage&&can(session,'approvals:decide')&&row.status==='IN_REVIEW'&&row.createdBy!==session.userId&&
    <Submit busy={w.busy} button="Review settlement evidence" onSubmit={f=>void w.post(path,{
     ...evidenceReview(row,f.get('decision'),f.get('reason')),evidenceId:row.id,
    })}>
     <Select name="decision" label="Decision" options={[{id:'APPROVED',name:'Approve'},{id:'REJECTED',name:'Reject'}]}/>
     <Area name="reason" label="Review rationale"/>
    </Submit>}
  </article>)}
 </details>;
}
