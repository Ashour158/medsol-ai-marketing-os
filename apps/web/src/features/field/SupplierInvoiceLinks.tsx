"use client";
import {usePilotMessages} from "../../lib/pilot-messages";
import {formatMoney} from "../../lib/ui-format";
import MoneyInput from "../shared/MoneyInput";
import {can,type WorkspaceSession} from '../../lib/workspace-session';
import {useX1} from '../../lib/x1-work-planning';
import {Feedback,Select,Submit} from '../work/X1Fields';

type Invoice={id:string;reference:string;amountMinor:number;version:number};
type Allocation={id:string;reference:string;allocationMinor:number;invoiceMinor:number};

export default function SupplierInvoiceLinks({session,claimId,onChanged}:{
 session:WorkspaceSession;claimId:string;onChanged:()=>Promise<void>;
}){
 const tr=usePilotMessages();
 const path='field/cofund/'+encodeURIComponent(claimId)+'/invoices';
 const allowed=can(session,'field:view')&&can(session,'budget:view');
 const w=useX1<{claimVersion:number;status:string;createdBy:string;claimMinor:number;currency:string;allocations:Allocation[];candidates:Invoice[]}>(path,allowed);
 if(!allowed)return null;
 const data=w.data;
 const manage=can(session,'field:manage')&&can(session,'budget:manage')&&data?.createdBy===session.userId;
 return <details><summary>{tr("Linked invoice evidence")}</summary>
  <Feedback {...w}/>
  {data?.allocations.length===0&&<p className="ui-empty">{tr("No finance invoices linked.")}</p>}
  {data?.allocations.map(item=><p key={item.id}>{item.reference} · {formatMoney(item.allocationMinor,data.currency)} of {formatMoney(item.invoiceMinor,data.currency)}</p>)}
  {manage&&data?.status==='DRAFT'&&data.candidates.length>0&&<Submit busy={w.busy} button={tr("Link invoice")} onSubmit={f=>void (async()=>{
   const invoice=data.candidates.find(i=>i.id===f.get('invoice'));
   if(!invoice)return;
   await w.post(path,{expectedVersion:data.claimVersion,invoiceId:invoice.id,invoiceVersion:invoice.version,allocationMinor:Number(f.get('amount'))});
   await onChanged();
  })()}>
   <Select name="invoice" label={tr("Eligible invoice")} options={data.candidates.map(i=>({id:i.id,name:i.reference+' · '+formatMoney(i.amountMinor,data.currency)}))}/>
   <MoneyInput name="amount" label={tr("Claim allocation")} currency={data.currency} minMinor={1}/>
  </Submit>}
 </details>;
}
