"use client";
import {useState} from "react";
import {formatMoney} from "../../lib/ui-format";
import MoneyInput from "../shared/MoneyInput";
import {can,type WorkspaceSession} from '../../lib/workspace-session';
import {useX1} from '../../lib/x1-work-planning';
import {recordedDay} from '../../lib/finance-evidence';
import {marketPriority,stageOptions,tierOptions} from '../../lib/product-portfolio';
import {Area,Feedback,Field,Select,Submit} from '../work/X1Fields';

type Revision={id:string;productId:string;status:string;version:number;createdBy:string};
type Portfolio=Revision&{stage:string;investmentTier:string;markets:{market:string;priority:string}[];rationale:string};
type Entitlement=Revision&{market:string;availability:string;stockUnits:number;priceMinor:number;locale:string;currency:string;validUntil:string};
const base='plans/portfolio';

export default function ProductPortfolio({session}:{session:WorkspaceSession}){
 const allowed=can(session,'budget:view'),manage=can(session,'budget:manage'),review=can(session,'approvals:decide');
 const w=useX1<{products:{id:string;name:string;lifecycle:string}[];portfolio:Portfolio[];entitlements:Entitlement[]}>(base,allowed);
 const [selected,setSelected]=useState(''),[currency,setCurrency]=useState('');
 if(!allowed)return <p role="alert">You need budget viewing permission to open the portfolio.</p>;
 const current=w.data?.portfolio.find(row=>row.productId===selected&&row.status==='APPROVED');
 const reviews=w.data?.portfolio.filter(row=>row.productId===selected)??[];
 const entitlements=w.data?.entitlements.filter(row=>row.productId===selected)??[];
 const options=(values:string[])=>values.map(id=>({id,name:id.toLowerCase()}));
 function decide(row:Revision,path:string,f:FormData){
  void w.post(base+'/'+row.id+'/'+path,{expectedVersion:row.version,decision:f.get('decision'),rationale:f.get('rationale')});
 }
 function decisionFields(){
  return <>
   <Select name="decision" label="Decision" options={[{id:'APPROVED',name:'Approve'},{id:'REJECTED',name:'Reject'}]}/>
   <Area name="rationale" label="Review rationale"/>
  </>;
 }
 return <section className="alpha-card">
  <h3>Product portfolio and market evidence</h3>
  <Feedback {...w}/>
  {w.data?.products.length===0&&<p className="ui-empty">No tenant products are available.</p>}
  {!!w.data?.products.length&&<label>Product
   <select value={selected} onChange={event=>setSelected(event.target.value)}>
    <option value="">Select product</option>
    {w.data.products.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}
   </select>
  </label>}
  {selected&&<>
   {current?<p>Active stage {current.stage.toLowerCase()} · Investment {current.investmentTier.toLowerCase()}</p>:<p className="ui-empty">No approved portfolio revision.</p>}
   {manage&&<Submit key={selected+'-'+current?.version} busy={w.busy} button="Submit portfolio revision" onSubmit={f=>void w.post(
    base+'/'+selected+'/revision',{
     expectedVersion:current?.version??0,stage:f.get('stage'),investmentTier:f.get('investment'),
     markets:marketPriority(f.get('markets')),rationale:f.get('rationale'),
    },
   )}>
    <Select name="stage" label="Lifecycle stage" options={options(stageOptions)} {...(current?{value:current.stage}:{})}/>
    <Select name="investment" label="Investment priority" options={options(tierOptions)} {...(current?{value:current.investmentTier}:{})}/>
    <Field name="markets" label="ISO market codes, primary first" value={current?.markets.map(m=>m.market).join(', ')??''} required={false}/>
    <Area name="rationale" label="Change rationale"/>
   </Submit>}
   {reviews.map(row=><div key={row.id}>
    <p>{row.stage.toLowerCase()} · {row.status.toLowerCase().replaceAll('_',' ')} · {row.rationale}</p>
    {manage&&review&&row.status==='IN_REVIEW'&&row.createdBy!==session.userId&&
     <Submit busy={w.busy} button="Review portfolio revision" onSubmit={f=>decide(row,'review',f)}>{decisionFields()}</Submit>}
   </div>)}
   <h4>Market entitlements</h4>
   {!entitlements.length&&<p className="ui-empty">No market entitlement has been recorded.</p>}
   {manage&&<Submit key={selected} busy={w.busy} button="Submit market entitlement" onSubmit={f=>{
    const market=String(f.get('market')).trim().toUpperCase();
    void w.post(base+'/'+selected+'/entitlements',{
     market,expectedVersion:entitlements.find(row=>row.market===market&&row.status==='APPROVED')?.version??0,
     availability:f.get('availability'),currency:f.get('currency'),locale:f.get('locale'),
     stockUnits:Number(f.get('stock')),priceMinor:Number(f.get('price')),stockSource:f.get('stockSource'),priceSource:f.get('priceSource'),
     commercialEvidence:f.get('evidence'),observedAt:recordedDay(f.get('observed')),validUntil:recordedDay(f.get('expiry')),
    });
   }}>
    <Field name="market" label="ISO market code"/><Field name="locale" label="Approved locale (such as en-GB)"/>
    <label>Currency code<input name="currency" value={currency} required maxLength={3} pattern="[A-Z]{3}"
     onChange={event=>setCurrency(event.target.value.toUpperCase())}/></label><Select name="availability" label="Commercial availability" options={options(['ENABLED','BLOCKED'])}/>
    <Field name="stock" label="Units in internal source" type="number" min={0}/>{currency.length===3&&<MoneyInput key={currency} name="price" label="Price" currency={currency}/>}
    <Field name="stockSource" label="Internal stock source reference"/><Field name="priceSource" label="Internal price source reference"/>
    <Area name="evidence" label="Commercial evidence"/>
    <Field name="observed" label="Source observation date" type="date"/><Field name="expiry" label="Entitlement expiry" type="date"/>
   </Submit>}
   {entitlements.map(row=><div key={row.id}>
    <p>{row.market} · {row.locale} · {row.availability.toLowerCase()} · {row.stockUnits} units · {formatMoney(row.priceMinor,row.currency)}</p>
    <p>{row.status.toLowerCase().replaceAll('_',' ')} · Expires {row.validUntil.slice(0,10)}</p>
    {manage&&review&&row.status==='IN_REVIEW'&&row.createdBy!==session.userId&&
     <Submit busy={w.busy} button="Review market entitlement" onSubmit={f=>decide(row,'entitlement-review',f)}>{decisionFields()}</Submit>}
   </div>)}
  </>}
 </section>;
}
