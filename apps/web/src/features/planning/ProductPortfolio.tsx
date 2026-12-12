"use client";
import {usePilotMessages} from "../../lib/pilot-messages";
import {useState} from "react";
import {useMoney} from "../../lib/money";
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
 const money=useMoney();
 const tr=usePilotMessages();
 const allowed=can(session,'budget:view'),manage=can(session,'budget:manage'),review=can(session,'approvals:decide');
 const w=useX1<{products:{id:string;name:string;lifecycle:string}[];portfolio:Portfolio[];entitlements:Entitlement[]}>(base,allowed);
 const [selected,setSelected]=useState(''),[currency,setCurrency]=useState('');
 if(!allowed)return <p role="alert">{tr("You need budget viewing permission to open the portfolio.")}</p>;
 const current=w.data?.portfolio.find(row=>row.productId===selected&&row.status==='APPROVED');
 const reviews=w.data?.portfolio.filter(row=>row.productId===selected)??[];
 const entitlements=w.data?.entitlements.filter(row=>row.productId===selected)??[];
 const options=(values:string[])=>values.map(id=>({id,name:id.toLowerCase()}));
 function decide(row:Revision,path:string,f:FormData){
  void w.post(base+'/'+row.id+'/'+path,{expectedVersion:row.version,decision:f.get('decision'),rationale:f.get('rationale')});
 }
 function decisionFields(){
  return <>
   <Select name="decision" label={tr("Decision")} options={[{id:'APPROVED',name:'Approve'},{id:'REJECTED',name:'Reject'}]}/>
   <Area name="rationale" label={tr("Review rationale")}/>
  </>;
 }
 return <section className="alpha-card">
  <h3>{tr("Product portfolio and market evidence")}</h3>
  <Feedback {...w}/>
  {w.data?.products.length===0&&<p className="ui-empty">{tr("No tenant products are available.")}</p>}
  {!!w.data?.products.length&&<label>{tr("Product")}
   <select value={selected} onChange={event=>setSelected(event.target.value)}>
    <option value="">{tr("Select product")}</option>
    {w.data.products.map(row=><option key={row.id} value={row.id}>{row.name}</option>)}
   </select>
  </label>}
  {selected&&<>
   {current?<p>{tr("Active stage")} {current.stage.toLowerCase()} · Investment {current.investmentTier.toLowerCase()}</p>:<p className="ui-empty">{tr("No approved portfolio revision.")}</p>}
   {manage&&<Submit key={selected+'-'+current?.version} busy={w.busy} button={tr("Submit portfolio revision")} onSubmit={f=>void w.post(
    base+'/'+selected+'/revision',{
     expectedVersion:current?.version??0,stage:f.get('stage'),investmentTier:f.get('investment'),
     markets:marketPriority(f.get('markets')),rationale:f.get('rationale'),
    },
   )}>
    <Select name="stage" label={tr("Lifecycle stage")} options={options(stageOptions)} {...(current?{value:current.stage}:{})}/>
    <Select name="investment" label={tr("Investment priority")} options={options(tierOptions)} {...(current?{value:current.investmentTier}:{})}/>
    <Field name="markets" label={tr("ISO market codes, primary first")} value={current?.markets.map(m=>m.market).join(', ')??''} required={false}/>
    <Area name="rationale" label={tr("Change rationale")}/>
   </Submit>}
   {reviews.map(row=><div key={row.id}>
    <p>{row.stage.toLowerCase()} · {row.status.toLowerCase().replaceAll('_',' ')} · {row.rationale}</p>
    {manage&&review&&row.status==='IN_REVIEW'&&row.createdBy!==session.userId&&
     <Submit busy={w.busy} button={tr("Review portfolio revision")} onSubmit={f=>decide(row,'review',f)}>{decisionFields()}</Submit>}
   </div>)}
   <h4>{tr("Market entitlements")}</h4>
   {!entitlements.length&&<p className="ui-empty">{tr("No market entitlement has been recorded.")}</p>}
   {manage&&<Submit key={selected} busy={w.busy} button={tr("Submit market entitlement")} onSubmit={f=>{
    const market=String(f.get('market')).trim().toUpperCase();
    void w.post(base+'/'+selected+'/entitlements',{
     market,expectedVersion:entitlements.find(row=>row.market===market&&row.status==='APPROVED')?.version??0,
     availability:f.get('availability'),currency:f.get('currency'),locale:f.get('locale'),
     stockUnits:Number(f.get('stock')),priceMinor:Number(f.get('price')),stockSource:f.get('stockSource'),priceSource:f.get('priceSource'),
     commercialEvidence:f.get('evidence'),observedAt:recordedDay(f.get('observed')),validUntil:recordedDay(f.get('expiry')),
    });
   }}>
    <Field name="market" label={tr("ISO market code")}/><Field name="locale" label={tr("Approved locale (such as en-GB)")}/>
    <label>{tr("Currency code")}<input name="currency" value={currency} required maxLength={3} pattern="[A-Z]{3}"
     onChange={event=>setCurrency(event.target.value.toUpperCase())}/></label><Select name="availability" label={tr("Commercial availability")} options={options(['ENABLED','BLOCKED'])}/>
    <Field name="stock" label={tr("Units in internal source")} type="number" min={0}/>{currency.length===3&&<MoneyInput key={currency} name="price" label={tr("Price")} currency={currency}/>}
    <Field name="stockSource" label={tr("Internal stock source reference")}/><Field name="priceSource" label={tr("Internal price source reference")}/>
    <Area name="evidence" label={tr("Commercial evidence")}/>
    <Field name="observed" label={tr("Source observation date")} type="date"/><Field name="expiry" label={tr("Entitlement expiry")} type="date"/>
   </Submit>}
   {entitlements.map(row=><div key={row.id}>
    <p>{row.market} · {row.locale} · {row.availability.toLowerCase()} · {row.stockUnits} units · {money(row.priceMinor,row.currency)}</p>
    <p>{row.status.toLowerCase().replaceAll('_',' ')} · Expires {row.validUntil.slice(0,10)}</p>
    {manage&&review&&row.status==='IN_REVIEW'&&row.createdBy!==session.userId&&
     <Submit busy={w.busy} button={tr("Review market entitlement")} onSubmit={f=>decide(row,'entitlement-review',f)}>{decisionFields()}</Submit>}
   </div>)}
  </>}
 </section>;
}
