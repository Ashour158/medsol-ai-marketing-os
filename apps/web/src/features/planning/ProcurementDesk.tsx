"use client";
import {usePilotMessages} from "../../lib/pilot-messages";
import {formatMoney} from "../../lib/ui-format";
import MoneyInput from "../shared/MoneyInput";
// Close-out Z6b
import PurchaseOrderAmendments from "./PurchaseOrderAmendments";
import {can,type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,val,label,type Versioned} from "../../lib/x2-events-field";
import {Feedback,Form,Field,Area,Select} from "../events/X2Fields";
type Purchase=Versioned&{title:string;committedMinor:number;actualMinor:number;currency:string|null;poRef:string|null;
 reconciliation:{deliveredMinor:number;netInvoiceMinor:number;deliveryVarianceMinor:number;invoiceVarianceMinor:number;matched:boolean}|null};
export default function ProcurementDesk({session}:{session:WorkspaceSession}){
 const tr=usePilotMessages();
 const allowed=can(session,"budget:view"),manage=can(session,"budget:manage");
 const w=useX2<{purchases:Purchase[]}>("plans/finance-depth",allowed);
 if(!allowed)return <p role="alert">{tr("You need permission to view budgets.")}</p>;
 return <section className="alpha-card"><h3>{tr("Partial delivery and invoice reconciliation")}</h3>
 <p>Internal manual evidence only; no ERP write or accounting settlement.</p><Feedback {...w}/>
 {!w.loading&&!w.data?.purchases.length&&<p className="ui-empty">{tr("No purchase records. Create an approved purchase first.")}</p>}
 {w.data?.purchases.map(p=><article key={p.id}><h4>{p.title}</h4><p>{label(p.status)} · Ordered {p.currency?formatMoney(p.committedMinor,p.currency):tr("Currency unavailable")}</p>
 {p.reconciliation&&p.currency&&<p>{tr("Delivered")} {formatMoney(p.reconciliation.deliveredMinor,p.currency)} ·
 Net invoices {formatMoney(p.reconciliation.netInvoiceMinor,p.currency)} ·
 Delivery variance {formatMoney(p.reconciliation.deliveryVarianceMinor,p.currency)} ·
 Invoice variance {formatMoney(p.reconciliation.invoiceVarianceMinor,p.currency)}</p>}
 <PurchaseOrderAmendments session={session} purchase={p} onChanged={w.reload}/>
 {manage&&p.poRef&&p.currency&&<Form busy={w.busy} button={tr("Record manual receipt")} onSubmit={f=>void w.post(
  "plans/purchases/"+p.id+"/reconcile",{expectedVersion:p.version,kind:val(f,"kind"),reference:val(f,"reference"),
   amountMinor:Number(f.get("amount")),evidence:val(f,"evidence")})}>
  <Select name="kind" title={tr("Receipt type")} options={["DELIVERY","INVOICE","CREDIT"]}/>
  <Field name="reference" title={tr("Manual reference")}/><MoneyInput name="amount" label={tr("Receipt amount")} currency={p.currency} minMinor={1}/>
  <Area name="evidence" title={tr("Evidence (unverified ERP readback)")}/>
 </Form>}</article>)}</section>;
}
