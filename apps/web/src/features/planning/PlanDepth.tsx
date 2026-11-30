"use client";
import {useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,val,num,label,type Versioned} from "../../lib/x2-events-field";
import {Feedback,Form,Field,Area,Select,Review} from "../events/X2Fields";
import {moneyLabel,scenarioRows} from "../../lib/y3-depth";
import {parseConversionRows,type ConversionPreview} from "../../lib/plan-exchange-rate";
type Line=Versioned&{program:string;tactic:string;currency:string;plannedMinor:number};
type Amendment=Versioned&{planLineId:string;beforeMinor:number;afterMinor:number;createdBy:string;reason:string};
type Scenario=Versioned&{title:string;createdBy:string;allocations:{id:string;beforeMinor:number;afterMinor:number;currency:string}[]};
type ExchangeRate=Versioned&{fromCurrency:string;toCurrency:string;rate:string;effectiveOn:string;sourceReference:string;createdBy:string};
export default function PlanDepth({session}:{session:WorkspaceSession}){
 const allowed=can(session,"budget:view"),manage=can(session,"budget:manage"),review=can(session,"approvals:decide");
 const w=useX2<{lines:Line[];amendments:Amendment[];scenarios:Scenario[]}>("plans/finance-depth",allowed);
 const exchange=useX2<{rates:ExchangeRate[]}>("plans/exchange-rates",allowed);
 const [preview,setPreview]=useState<ConversionPreview|null>(null),[error,setError]=useState("");
 const [previewing,setPreviewing]=useState(false);
 if(!allowed)return <p role="alert">You need budget:view.</p>;
 const d=w.data,post=(p:string,b:unknown)=>void w.post(p,b);
 return <section className="alpha-card"><h3>Allocation changes and scenario planning</h3><Feedback {...w}/>
 {manage&&d&&<Form busy={w.busy} button="Request independent amendment" onSubmit={f=>{
  const line=d.lines.find(l=>l.id===val(f,"line"));if(!line)return;
  post("plans/amendments",{planLineId:line.id,expectedVersion:line.version,amountMinor:num(f,"amount"),reason:val(f,"reason")});
 }}>
  <Select name="line" title="Approved allocation" options={d.lines.map(l=>({id:l.id,name:l.program+" / "+l.tactic}))}/>
  <Field name="amount" title="New amount (minor units)" type="number" min={1}/><Area name="reason" title="Reason"/>
 </Form>}
 {d?.amendments.map(a=><article key={a.id}><p>{d.lines.find(l=>l.id===a.planLineId)?.tactic??"Allocation"}:
  {a.beforeMinor} → {a.afterMinor} minor units · {label(a.status)}</p><p>{a.reason}</p>
  {manage&&review&&a.createdBy!==session.userId&&<Review path={"plans/amendments/"+a.id} row={a} post={post} busy={w.busy}/>}
 </article>)}
 {manage&&d&&<Form busy={w.busy} button="Submit scenario" onSubmit={f=>{
  try{post("plans/scenarios",{title:val(f,"title"),allocations:scenarioRows(val(f,"rows"))});setError("");}
  catch(e){setError(e instanceof Error?e.message:"Invalid scenario");}
 }}>
  <Field name="title" title="Scenario title"/>
  <Area name="rows" title="Proposed allocations (JSON; current allocation version and amountMinor)"
   value={JSON.stringify(d.lines.slice(0,10).map(l=>({planLineId:l.id,expectedVersion:l.version,amountMinor:l.plannedMinor})),null,2)}/>
 </Form>}
 {d?.scenarios.map(s=><article key={s.id}><h4>{s.title}</h4><p>{label(s.status)}</p>
  {s.allocations.map(a=><p key={a.id}>{moneyLabel(a.beforeMinor,a.currency)} → {moneyLabel(a.afterMinor,a.currency)}</p>)}
  {manage&&review&&s.createdBy!==session.userId&&<Review path={"plans/scenarios/"+s.id} row={s} post={post} busy={w.busy}/>}
 </article>)}
 <h3>Manual exchange rates</h3><Feedback {...exchange}/>
 {manage&&<Form busy={exchange.busy} button="Submit rate for independent review" onSubmit={f=>void exchange.post("plans/exchange-rates",{
  fromCurrency:val(f,"from"),toCurrency:val(f,"to"),effectiveOn:val(f,"effectiveOn"),rate:val(f,"rate"),sourceReference:val(f,"source"),
 })}>
  <Field name="from" title="Source currency"/>
  <Field name="to" title="Target currency"/>
  <Field name="effectiveOn" title="Effective date" type="date"/>
  <Field name="rate" title="Target minor units per source minor unit"/>
  <Area name="source" title="Internal source reference"/>
 </Form>}
 {exchange.data?.rates.length===0&&<p className="ui-empty">No exchange-rate proposals have been recorded.</p>}
 {exchange.data?.rates.map(rate=><article key={rate.id}>
  <p>{rate.fromCurrency} to {rate.toCurrency} · {rate.rate} · {rate.effectiveOn} · {label(rate.status)}</p>
  <p>{rate.sourceReference}</p>
  {manage&&review&&rate.createdBy!==session.userId&&<Review path={"plans/exchange-rates/"+rate.id} row={rate}
   post={(path,body)=>void exchange.post(path,body)} busy={exchange.busy}/>}
 </article>)}
 <Form busy={previewing} button="Preview conversion with approved rates" onSubmit={f=>void(async()=>{
  setPreviewing(true);setPreview(null);setError("");
  try{
   setPreview(await apiJson<ConversionPreview>("plans/fx-preview",{method:"POST",body:{
    target:val(f,"target"),asOf:val(f,"asOf"),rows:parseConversionRows(val(f,"amounts")),
   }}));
  }
  catch(e){setError(e instanceof Error?e.message:"Invalid conversion");}
  finally{setPreviewing(false);}
 })()}>
  <Field name="target" title="Target currency" value="EGP"/>
  <Field name="asOf" title="Rates as of" type="date" value={new Date().toISOString().slice(0,10)}/>
  <Area name="amounts" title="Currency amounts in minor units (JSON)" value='[{"currency":"USD","minor":1000}]'/>
 </Form>
 {error&&<p role="alert">{error}</p>}
 {preview&&<div aria-live="polite">
  <p>{preview.totalMinor===null?"An approved rate is missing.":"Total "+moneyLabel(preview.totalMinor,preview.target)}</p>
  <ul>{preview.rows.map((row,index)=><li key={index}>
   {moneyLabel(row.minor,row.currency)} → {row.convertedMinor===null?"Rate unavailable":moneyLabel(row.convertedMinor,preview.target)}
   {row.rateSource&&<> · {row.rateSource}{row.rateDate&&<> · {row.rateDate}</>}</>}
  </li>)}</ul>
 </div>}
 </section>;
}
