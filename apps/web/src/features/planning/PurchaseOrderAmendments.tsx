"use client";
import {usePilotMessages} from "../../lib/pilot-messages";
import {useMoney} from "../../lib/money";
import MoneyInput from "../shared/MoneyInput";
import {can,type WorkspaceSession} from '../../lib/workspace-session';
import {useX1} from '../../lib/x1-work-planning';
import {evidenceReview} from '../../lib/finance-evidence';
import {Area,Feedback,Field,Select,Submit} from '../work/X1Fields';

type Amendment={id:string;version:number;afterRef:string;afterMinor:number;status:string;reason:string;createdBy:string};

export default function PurchaseOrderAmendments({session,purchase,onChanged}:{
 session:WorkspaceSession;purchase:{id:string;poRef:string|null;committedMinor:number;currency:string|null};onChanged:()=>Promise<void>;
}){
 const money=useMoney();
 const tr=usePilotMessages();
 const path='plans/purchases/'+encodeURIComponent(purchase.id)+'/order-amendments';
 const w=useX1<{purchaseVersion:number;amendments:Amendment[]}>(path,can(session,'budget:view')&&!!purchase.poRef);
 const manage=can(session,'budget:manage');
 if(!purchase.poRef)return null;
 return <details><summary>{tr("Purchase order amendments")}</summary>
  <Feedback {...w}/>
  {w.data?.amendments.length===0&&<p className="ui-empty">{tr("No amendments recorded.")}</p>}
  {manage&&purchase.currency&&w.data&&!w.data.amendments.some(row=>row.status==='IN_REVIEW')&&<Submit busy={w.busy} button={tr("Request amendment")}
   onSubmit={f=>void w.post(path,{
    action:'PROPOSE',expectedVersion:w.data?.purchaseVersion,reference:f.get('reference'),amountMinor:Number(f.get('amount')),reason:f.get('reason'),
   })}>
   <Field name="reference" label={tr("Revised order reference")} value={purchase.poRef}/>
   <MoneyInput name="amount" label={tr("Revised commitment")} currency={purchase.currency} minMinor={1} defaultMinor={purchase.committedMinor}/>
   <Area name="reason" label={tr("Reason for amendment")}/>
  </Submit>}
  {w.data?.amendments.map(row=><article key={row.id}>
   <p>{row.afterRef} · {purchase.currency?money(row.afterMinor,purchase.currency):tr("Currency unavailable")} · {row.status.toLowerCase().replaceAll('_',' ')}</p>
   <p>{row.reason}</p>
   {manage&&can(session,'approvals:decide')&&row.status==='IN_REVIEW'&&row.createdBy!==session.userId&&
    <Submit busy={w.busy} button={tr("Record independent decision")} onSubmit={f=>void (async()=>{
     await w.post(path,{...evidenceReview(row,f.get('decision'),f.get('reason')),amendmentId:row.id});
     await onChanged();
    })()}>
     <Select name="decision" label={tr("Decision")} options={[{id:'APPROVED',name:'Approve'},{id:'REJECTED',name:'Reject'}]}/>
     <Area name="reason" label={tr("Review rationale")}/>
    </Submit>}
  </article>)}
 </details>;
}
