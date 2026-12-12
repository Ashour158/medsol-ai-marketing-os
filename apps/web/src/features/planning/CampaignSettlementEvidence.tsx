"use client";
import {useState} from "react";
import {useMoney} from "../../lib/money";
import MoneyInput from "../shared/MoneyInput";
import {can,type WorkspaceSession} from '../../lib/workspace-session';
import {useX1} from '../../lib/x1-work-planning';
import {evidenceReview,recordedDay} from '../../lib/finance-evidence';
import {Area,Feedback,Field,Select,Submit} from '../work/X1Fields';

type Settlement={id:string;reference:string;status:string;currency:string;version:number;amountMinor:number;createdBy:string};
type Purchase={id:string;title:string;actualMinor:number;currency:string};

export default function CampaignSettlementEvidence({session,closeoutId}:{
 session:WorkspaceSession;closeoutId:string;
}){
 const money=useMoney();
 const path='plans/closeouts/'+encodeURIComponent(closeoutId)+'/settlement-evidence';
 const allowed=can(session,'budget:view'),manage=can(session,'budget:manage');
 const w=useX1<{closeoutVersion:number;closeoutStatus:string;purchases:Purchase[];evidence:Settlement[]}>(path,allowed);
 const [purchaseId,setPurchaseId]=useState("");
 const purchase=w.data?.purchases.find(row=>row.id===purchaseId);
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
    <label>Matched purchase<select name="purchase" required value={purchaseId} onChange={event=>setPurchaseId(event.target.value)}>
     <option value="">Select a purchase</option>{w.data.purchases.map(p=>
      <option key={p.id} value={p.id}>{p.title} · {money(p.actualMinor,p.currency)}</option>)}
    </select></label>
    <Field name="reference" label="Unique payment reference"/>
    {purchase&&<MoneyInput key={purchase.id} name="amount" label="Payment amount" currency={purchase.currency} minMinor={1}/> }
    <Field name="date" label="Recorded payment date" type="date"/>
    <Area name="evidence" label="Payment evidence reference"/>
   </Submit>}
  {w.data?.evidence.map(row=><article key={row.id}>
   <p>{row.reference} · {money(row.amountMinor,row.currency)} · {row.status.toLowerCase().replaceAll('_',' ')}</p>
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
