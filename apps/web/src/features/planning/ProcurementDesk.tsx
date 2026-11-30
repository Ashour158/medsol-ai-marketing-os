"use client";
// Close-out Z6b
import PurchaseOrderAmendments from "./PurchaseOrderAmendments";
import {can,type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,val,num,label,type Versioned} from "../../lib/x2-events-field";
import {Feedback,Form,Field,Area,Select} from "../events/X2Fields";
type Purchase=Versioned&{title:string;committedMinor:number;actualMinor:number;poRef:string|null;
 reconciliation:{deliveredMinor:number;netInvoiceMinor:number;deliveryVarianceMinor:number;invoiceVarianceMinor:number;matched:boolean}|null};
export default function ProcurementDesk({session}:{session:WorkspaceSession}){
 const allowed=can(session,"budget:view"),manage=can(session,"budget:manage");
 const w=useX2<{purchases:Purchase[]}>("plans/finance-depth",allowed);
 if(!allowed)return <p role="alert">You need budget:view.</p>;
 return <section className="alpha-card"><h3>Partial delivery and invoice reconciliation</h3>
 <p>Internal manual evidence only; no ERP write or accounting settlement.</p><Feedback {...w}/>
 {!w.loading&&!w.data?.purchases.length&&<p className="ui-empty">No purchase records. Create an approved purchase first.</p>}
 {w.data?.purchases.map(p=><article key={p.id}><h4>{p.title}</h4><p>{label(p.status)} · Ordered {p.committedMinor} minor units</p>
 {p.reconciliation&&<p>Delivered {p.reconciliation.deliveredMinor} · Net invoices {p.reconciliation.netInvoiceMinor} ·
 Delivery variance {p.reconciliation.deliveryVarianceMinor} · Invoice variance {p.reconciliation.invoiceVarianceMinor}</p>}
 <PurchaseOrderAmendments session={session} purchase={p} onChanged={w.reload}/>
 {manage&&p.poRef&&<Form busy={w.busy} button="Record manual receipt" onSubmit={f=>void w.post(
  "plans/purchases/"+p.id+"/reconcile",{expectedVersion:p.version,kind:val(f,"kind"),reference:val(f,"reference"),
   amountMinor:num(f,"amount"),evidence:val(f,"evidence")})}>
  <Select name="kind" title="Receipt type" options={["DELIVERY","INVOICE","CREDIT"]}/>
  <Field name="reference" title="Manual reference"/><Field name="amount" title="Amount (minor units)" type="number" min={1}/>
  <Area name="evidence" title="Evidence (unverified ERP readback)"/>
 </Form>}</article>)}</section>;
}
