"use client";
import StructuredJson from "../shared/StructuredJson";
// Close-out Z6b
import PortableTenantArchive from './PortableTenantArchive';
import MoneyInput from "../shared/MoneyInput";
import {useMoney} from "../../lib/money";
import {useState} from 'react';
import {apiJson,can,type WorkspaceSession} from '../../lib/workspace-session';
import {useX1} from '../../lib/x1-work-planning';
import {readJsonValue,recordValue} from "../../lib/structured-form";
import {Feedback,Submit,Field,Area,Select} from '../work/X1Fields';
// Close-out Z5b
import {offboardingLabel,parseObject} from '../../lib/y2-admin';
import {loadErrorMessage} from "../../lib/access-denied";
type Entitlement={plan:string;seatLimit:number;campaignLimit?:number|null;agentRunMonthlyLimit?:number|null;version:number;features:object};
type Deletion={id:string;version:number;status:string;notBefore:string;requestedBy:string};
export default function SubscriptionSeats({session}:{session:WorkspaceSession}){
 const money=useMoney();
 const view=can(session,'settings:view'),manage=can(session,'settings:manage');
 const x=useX1<{entitlement:Entitlement|null;occupied:number;campaignCount:number}>('admin/subscription',view);
 const invoices=useX1<{invoices:{id:string;reference:string;amountMinor:number;currency:string;plan:string;issuedOn:string}[]}>('admin/subscription/invoices',manage);
 const [invoiceCurrency,setInvoiceCurrency]=useState("EGP");
 const d=useX1<{requests:Deletion[]}>('admin/subscription/deletion',manage);
 const [error,setError]=useState('');
 if(!view)return <p role="alert">You need settings viewing permission.</p>;
 return <><section className="alpha-card"><h3>Internal subscription and offboarding</h3><Feedback {...x}/>
 <p>Occupied seats: {x.data?.occupied??'—'} / {x.data?.entitlement?.seatLimit??'not configured'}</p>
 <p>Offboarding records coordinate an internal handoff. Billing and deletion are disabled.</p>{error&&<p role="alert">{error}</p>}
 {manage&&x.data&&<Submit busy={x.busy} button="Save internal entitlement" onSubmit={f=>{
  try{void x.post('admin/subscription',{plan:f.get('plan'),seatLimit:Number(f.get('limit')),campaignLimit:f.get('campaignLimit')?Number(f.get('campaignLimit')):null,agentRunMonthlyLimit:f.get('agentRunMonthlyLimit')?Number(f.get('agentRunMonthlyLimit')):null,
   features:parseObject(String(f.get('features'))),expectedVersion:x.data?.entitlement?.version??0});}
  catch(e){setError(loadErrorMessage(e));}
 }}><Field name="plan" label="Plan name"/><Field name="limit" label="Seat limit" type="number" min={1}/>
 <Field name="campaignLimit" label="Active campaign quota (optional)" type="number" min={1} max={10000} value={x.data.entitlement?.campaignLimit??""} required={false}/>
 <Field name="agentRunMonthlyLimit" label="AI agent calls per month (optional)" type="number" min={1} max={10000000} value={x.data.entitlement?.agentRunMonthlyLimit??""} required={false}/>
 <FeatureOptions current={x.data.entitlement?.features??{}}/></Submit>}
 <p>Active campaigns {x.data?.campaignCount??"—"} / {x.data?.entitlement?.campaignLimit??"unlimited"}</p>
 {manage&&<section>
  <h4>Manual invoices</h4>
  <p>Record invoices issued separately. This tool does not collect payment or send invoices.</p>
  <Feedback {...invoices}/>
  {x.data?.entitlement&&<Submit busy={invoices.busy} button="Record manual invoice" onSubmit={form=>void invoices.post("admin/subscription/invoices",{
   reference:form.get("reference"),amountMinor:Number(form.get("amount")),issuedOn:form.get("issuedOn"),currency:invoiceCurrency,
  })}>
   <Field name="reference" label="Invoice reference"/>
   <Field name="issuedOn" label="Issue date" type="date"/>
   <label>Invoice currency<select value={invoiceCurrency} onChange={event=>setInvoiceCurrency(event.target.value)}>
    {["EGP","USD","EUR","GBP","SAR","AED","KWD","JPY"].map(code=><option key={code}>{code}</option>)}
   </select></label>
   <MoneyInput key={invoiceCurrency} name="amount" label="Invoice amount" currency={invoiceCurrency} minMinor={1} maxMinor={2147483647}/>
  </Submit>}
  {invoices.data?.invoices.length===0&&<p className="ui-empty">No invoices recorded.</p>}
  {invoices.data?.invoices.map(invoice=><p key={invoice.id}>{invoice.issuedOn} · {invoice.reference} · {invoice.plan} · {money(invoice.amountMinor,invoice.currency)}</p>)}
 </section>}

 {manage&&<><button onClick={async()=>{try{
  const data=await apiJson('admin/subscription/export',{method:'POST',body:{}});
  const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='tenant-export.json';a.click();URL.revokeObjectURL(url);
 }catch(e){setError(loadErrorMessage(e));}}}>Download bounded tenant export</button>
 <Feedback {...d}/><Submit busy={d.busy} button="Request offboarding review" onSubmit={f=>void d.post(
 'admin/subscription/deletion',{reason:f.get('reason')})}><Area name="reason" label="Offboarding rationale"/></Submit>
 {d.data?.requests.length===0&&<p className="ui-empty">No offboarding requests.</p>}
 {d.data?.requests.map(i=><div key={i.id}>
 <p>{offboardingLabel(i.status)} · Earliest handoff {i.notBefore.slice(0,10)} UTC</p>
 {i.status==='IN_REVIEW'&&i.requestedBy!==session.userId&&<Submit busy={d.busy} button="Decide independently" onSubmit={f=>void d.post(
 'admin/subscription/deletion/'+i.id+'/decide',{expectedVersion:i.version,decision:f.get('decision'),rationale:f.get('reason')})}>
 <Select name="decision" label="Decision" options={[{id:'APPROVED',name:'Approve'},{id:'REJECTED',name:'Reject'}]}/>
 <Field name="reason" label="Rationale"/></Submit>}
 {i.status==='SCHEDULED'&&i.requestedBy!==session.userId&&Date.parse(i.notBefore)<=Date.now()&&
 <Submit busy={d.busy} button="Record handoff readiness" onSubmit={f=>void d.post('admin/subscription/'+
  'deletion/'+i.id+'/decide',{
   expectedVersion:i.version,decision:'READY_FOR_HANDOFF',rationale:f.get('reason'),
   readiness:{accessReviewRef:f.get('access'),retentionReviewRef:f.get('retention'),handoffOwnerId:session.userId},
  })}>
 <Field name="access" label="Access review evidence reference"/>
 <Field name="retention" label="Retention review evidence reference"/>
 <Area name="reason" label="Handoff rationale"/>
 </Submit>}
 {['SCHEDULED','READY_FOR_HANDOFF'].includes(i.status)&&<Submit busy={d.busy} button="Cancel offboarding" onSubmit={f=>void d.post(
 'admin/subscription/deletion/'+i.id+'/decide',{expectedVersion:i.version,decision:'CANCELLED',rationale:f.get('reason')})}>
 <Field name="reason" label="Cancellation rationale"/></Submit>}
 </div>)}</>}</section><PortableTenantArchive session={session}/></>;
}

function FeatureOptions({current}:{current:object}){
 const [key,setKey]=useState(""),[values,setValues]=useState(()=>JSON.stringify(current));
 const existing=recordValue(readJsonValue(values,{}));
 return <fieldset className="ui-fieldset"><legend>Internal entitlements</legend>
  <label>Feature name<input value={key} onChange={e=>setKey(e.target.value)}/></label>
  <button type="button" className="ui-btn" disabled={!/^[A-Za-z][A-Za-z0-9._-]{0,79}$/.test(key)} onClick={()=>{
   setValues(JSON.stringify({...existing,[key]:existing[key]??false}));setKey("");
  }}>Add feature</button>
  <StructuredJson name="features" label="Feature settings" initial={{}} value={values} onChange={setValues}/>
 </fieldset>;
}
