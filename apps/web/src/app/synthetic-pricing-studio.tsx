// Blueprint: WF24
"use client";
import {useState} from "react";
import {formatMoney,humanize} from "../lib/ui-format";
import MoneyInput from "../features/shared/MoneyInput";
import {usePilotMessages} from "../lib/pilot-messages";
type Product={id:string;code:string;name:string;lifecycle:string};
type Proposal={approvalId:string;decision:string;historicalOnly:boolean;expired:boolean;input:{productId:string;currency:string;kind:string;quantity:number};arithmetic:{priceChangeBasisPoints:string;proposedScenarioGrossProfitMicros:string;proposedGrossMarginBasisPoints:string}};
export default function SyntheticPricingStudio({enabled}:{enabled:boolean}){
 const tr=usePilotMessages();
 const [products,setProducts]=useState<Product[]>([]),[proposals,setProposals]=useState<Proposal[]>([]);
 const [productId,setProductId]=useState(""),[kind,setKind]=useState("PROMOTION"),[currency,setCurrency]=useState("EGP");
 const [base,setBase]=useState<number|null>(null),[proposed,setProposed]=useState<number|null>(null),[cost,setCost]=useState<number|null>(null),[quantity,setQuantity]=useState("10"),[expiry,setExpiry]=useState(""),[key,setKey]=useState(""),[confirmed,setConfirmed]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const field={padding:9,width:"100%",boxSizing:"border-box" as const,border:"1px solid var(--line-2)",borderRadius:6};
 const button={background:"var(--brand)",color:"#fff",border:0,borderRadius:7,padding:9};
 const call=async(path:string,body?:unknown)=>{const res=await fetch("/api/marketing/products"+path,{credentials:"same-origin",cache:"no-store",method:body===undefined?"GET":"POST",...(body===undefined?{}:{headers:{"content-type":"application/json"},body:JSON.stringify(body)})});const x=await res.json();if(!res.ok)throw Error(typeof x?.message==="string"?x.message:tr("Pricing operation denied"));return x;};
 async function refresh(){const [p,list]=await Promise.all([call(""),call("/synthetic-price-proposals")]);setProducts((p as Product[]).filter(x=>x.lifecycle==="ACTIVE"));setProposals(list.proposals);}
 async function act(fn:()=>Promise<void>){setBusy(true);setError("");setNotice("");try{await fn();}catch(e){setError(e instanceof Error?e.message:tr("Pricing operation failed"));}finally{setBusy(false);}}
 const change=(fn:(v:string)=>void,v:string)=>{fn(v);setKey("");};
 const valid=[base,proposed,cost].every(v=>v!==null)&&/^\d+$/.test(quantity)&&Number(quantity)>=1&&Number(quantity)<=100000&&/^[A-Z]{3}$/.test(currency);
 if(!enabled)return null;
 return <section aria-label={tr("Synthetic price and promotion scenarios")} style={{background:"var(--surface)",border:"1px solid var(--line-2)",borderRadius:9,padding:14,marginTop:14}}>
  <h4>{tr("Price and promotion scenarios — offline only")}</h4><p>{tr("Hypothetical amounts for independent review. No actual pricing, catalog mutation, finance approval or distribution is authorized.")}</p>
  <button style={button} disabled={busy} onClick={()=>void act(refresh)}>{tr("Load active products and prior proposals")}</button>
  <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(170px,1fr))",gap:10,marginTop:10}}>
   <label>{tr("Product")}<select style={field} disabled={busy} value={productId} onChange={e=>change(setProductId,e.target.value)}><option value="">{tr("Select product")}</option>{products.map(p=><option key={p.id} value={p.id}>{p.code} · {p.name}</option>)}</select></label>
   <label>{tr("Proposal type")}<select style={field} disabled={busy} value={kind} onChange={e=>change(setKind,e.target.value)}><option value="PROMOTION">{tr("PROMOTION")}</option><option value="PRICE_CHANGE">{tr("PRICE_CHANGE")}</option></select></label>
   <label>{tr("Currency")}<input maxLength={3} value={currency} disabled={busy} onChange={event=>{
    change(setCurrency,event.target.value.toUpperCase());setBase(null);setProposed(null);setCost(null);
   }}/></label>
   {([[ "Assumed base unit price",setBase],["Proposed unit price",setProposed],["Assumed unit cost",setCost]] as const)
    .map(([label,setter])=><MoneyInput key={label+currency} label={label} currency={currency} precision={6}
     maxMinor={999_999_999_999} disabled={busy||!/^[A-Z]{3}$/.test(currency)} onMinorChange={minor=>{setter(minor);setKey("");}}/>)}
   <label>{tr("Scenario quantity")}<input inputMode="numeric" disabled={busy} value={quantity} onChange={e=>change(setQuantity,e.target.value)}/></label>
   <label>{tr("Proposal expiry")}<input type="date" style={field} disabled={busy} value={expiry} onChange={e=>change(setExpiry,e.target.value)}/></label>
  </div>
  <label><input type="checkbox" checked={confirmed} disabled={busy} onChange={e=>setConfirmed(e.target.checked)}/>  {tr("I confirm these are hypothetical assumptions only.")}</label>
  <p><button style={button} disabled={busy||!confirmed||!valid||!productId||!expiry} onClick={()=>void act(async()=>{const proposalKey=key||"fixture-"+crypto.randomUUID();setKey(proposalKey);const p=await call("/synthetic-price-proposals",{proposalKey,productId,kind,currency,basePriceMicros:String(base),proposedPriceMicros:String(proposed),assumedUnitCostMicros:String(cost),quantity:Number(quantity),expiresAt:new Date(expiry+"T23:59:59Z").toISOString(),scenarioOnly:true});setNotice(tr("Internal review request")+" "+p.approvalId+" "+tr("· use the existing approval queue. No actual price changed."));await refresh();})}>{tr("Request independent scenario review")}</button></p>
  <div>{proposals.map(p=><article key={p.approvalId} style={{borderTop:"1px solid var(--line-2)",padding:"8px 0"}}><strong>{humanize(p.input.kind)} · {humanize(p.decision)}{p.expired?" "+tr("· expired"):""}</strong><p>{p.input.currency} · {p.input.quantity}  {tr("assumed units · price change")} {Number(p.arithmetic.priceChangeBasisPoints)/100}{tr("% · gross profit")} {formatMoney(Number(p.arithmetic.proposedScenarioGrossProfitMicros),p.input.currency,"en-GB",6)}  {tr("· margin")} {Number(p.arithmetic.proposedGrossMarginBasisPoints)/100}%</p><small>{p.approvalId}  {tr("· historical scenario, not finance approval")}</small></article>)}</div>
  {error&&<p role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 </section>;
}
