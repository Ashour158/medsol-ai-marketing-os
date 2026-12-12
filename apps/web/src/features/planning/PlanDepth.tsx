"use client";
import {usePilotMessages} from "../../lib/pilot-messages";
import {useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,val,num,label,type Versioned} from "../../lib/x2-events-field";
import {Feedback,Form,Field,Area,Select,Review} from "../events/X2Fields";
import {scenarioRows} from "../../lib/y3-depth";
import {parseConversionRows,type ConversionPreview} from "../../lib/plan-exchange-rate";
import {currencyPrecision, shiftCurrencyRate} from "../../lib/ui-format";
import {useMoney} from "../../lib/money";
import MoneyInput from "../shared/MoneyInput";
import {localIsoDate} from "../../lib/local-date";
type Line=Versioned&{program:string;tactic:string;currency:string;plannedMinor:number};
type Amendment=Versioned&{planLineId:string;beforeMinor:number;afterMinor:number;currency:string|null;createdBy:string;reason:string};
type Scenario=Versioned&{title:string;createdBy:string;allocations:{id:string;beforeMinor:number;afterMinor:number;currency:string}[]};
type ExchangeRate=Versioned&{fromCurrency:string;toCurrency:string;rate:string;effectiveOn:string;sourceReference:string;createdBy:string};
export default function PlanDepth({session}:{session:WorkspaceSession}){
 const money=useMoney();
 const tr=usePilotMessages();
 const allowed=can(session,"budget:view"),manage=can(session,"budget:manage"),review=can(session,"approvals:decide");
 const w=useX2<{lines:Line[];amendments:Amendment[];scenarios:Scenario[]}>("plans/finance-depth",allowed);
 const exchange=useX2<{rates:ExchangeRate[]}>("plans/exchange-rates",allowed);
 const [preview,setPreview]=useState<ConversionPreview|null>(null),[error,setError]=useState("");
 const [previewing,setPreviewing]=useState(false),[lineId,setLineId]=useState("");
 const [advanced,setAdvanced]=useState(false),[scenarioIds,setScenarioIds]=useState<string[]>([]);
 const [conversionRows,setConversionRows]=useState([{id:1,currency:"USD"}]);
 const [conversionCounter,setConversionCounter]=useState(2);
 if(!allowed)return <p role="alert">{tr("You need permission to view budgets.")}</p>;
 const d=w.data,selected=d?.lines.find(line=>line.id===lineId),post=(p:string,b:unknown)=>void w.post(p,b);
 return <section className="alpha-card"><h3>{tr("Allocation changes and scenario planning")}</h3><Feedback {...w}/>
 {manage&&d&&<Form busy={w.busy} button={tr("Request independent amendment")} onSubmit={f=>{
  const line=d.lines.find(l=>l.id===val(f,"line"));if(!line)return;
  post("plans/amendments",{planLineId:line.id,expectedVersion:line.version,amountMinor:num(f,"amount"),reason:val(f,"reason")});
 }}>
  <label>{tr("Approved allocation")}<select name="line" required value={lineId} onChange={event=>setLineId(event.target.value)}>
   <option value="">{tr("Select allocation")}</option>{d.lines.map(line=><option key={line.id} value={line.id}>
    {line.program} / {line.tactic}
   </option>)}
  </select></label>
  {selected&&<MoneyInput key={selected.id} name="amount" label={tr("New amount")} currency={selected.currency} minMinor={1}/>}
  <Area name="reason" title={tr("Reason")}/>
 </Form>}
 {d?.amendments.map(a=><article key={a.id}><p>{d.lines.find(l=>l.id===a.planLineId)?.tactic??tr("Allocation")}:
  {a.currency?money(a.beforeMinor,a.currency)+" → "+money(a.afterMinor,a.currency):tr("Currency unavailable")} · {label(a.status)}</p><p>{a.reason}</p>
  {manage&&review&&a.createdBy!==session.userId&&<Review path={"plans/amendments/"+a.id} row={a} post={post} busy={w.busy}/>}
 </article>)}
 {manage&&d&&<Form busy={w.busy} button={tr("Submit scenario")} onSubmit={f=>{
  try{
   const allocations=advanced?scenarioRows(val(f,"rows")):d.lines.filter(line=>scenarioIds.includes(line.id)).map(line=>({
    planLineId:line.id,expectedVersion:line.version,amountMinor:num(f,"scenario-"+line.id),
   }));
   if(!allocations.length)throw new Error("Choose at least one allocation.");
   post("plans/scenarios",{title:val(f,"title"),allocations});
   setError("");
  }catch(e){setError(e instanceof Error?e.message:tr("The scenario could not be read. Check each allocation amount and try again."));}
 }}>
  <Field name="title" title={tr("Scenario title")}/>
  {!advanced&&d.lines.map(line=><div key={line.id}>
   <label><input type="checkbox" checked={scenarioIds.includes(line.id)} onChange={event=>
    setScenarioIds(ids=>event.target.checked?[...ids,line.id]:ids.filter(id=>id!==line.id))
   }/> {line.program} / {line.tactic} · {money(line.plannedMinor,line.currency)}</label>
   {scenarioIds.includes(line.id)&&<MoneyInput name={"scenario-"+line.id} label={tr("Scenario allocation")}
    currency={line.currency} defaultMinor={line.plannedMinor} minMinor={1}/>}
  </div>)}
  <label><input type="checkbox" checked={advanced} onChange={event=>setAdvanced(event.target.checked)}/> {tr("Advanced: edit as JSON")}</label>
  {advanced&&<Area name="rows" title={tr("Allocation records")} value={JSON.stringify(d.lines.filter(line=>scenarioIds.includes(line.id))
   .map(line=>({planLineId:line.id,expectedVersion:line.version,amountMinor:line.plannedMinor})),null,2)}/>}
 </Form>}
 {d?.scenarios.map(s=><article key={s.id}><h4>{s.title}</h4><p>{label(s.status)}</p>
  {s.allocations.map(a=><p key={a.id}>{money(a.beforeMinor,a.currency)} → {money(a.afterMinor,a.currency)}</p>)}
  {manage&&review&&s.createdBy!==session.userId&&<Review path={"plans/scenarios/"+s.id} row={s} post={post} busy={w.busy}/>}
 </article>)}
 <h3>{tr("Manual exchange rates")}</h3><Feedback {...exchange}/>
 {manage&&<Form busy={exchange.busy} button={tr("Submit rate for independent review")} onSubmit={f=>{
  const fromCurrency=val(f,"from").toUpperCase(),toCurrency=val(f,"to").toUpperCase();
  const rate=shiftCurrencyRate(val(f,"rate"),currencyPrecision(toCurrency)-currencyPrecision(fromCurrency));
  void exchange.post("plans/exchange-rates",{fromCurrency,toCurrency,rate,effectiveOn:val(f,"effectiveOn"),sourceReference:val(f,"source")});
 }}>
  <Field name="from" title={tr("Source currency")}/>
  <Field name="to" title={tr("Target currency")}/>
  <Field name="effectiveOn" title={tr("Effective date")} type="date"/>
  <Field name="rate" title={tr("Target currency per 1 source currency")}/>
  <Area name="source" title={tr("Internal source reference")}/>
 </Form>}
 {exchange.data?.rates.length===0&&<p className="ui-empty">{tr("No exchange-rate proposals have been recorded.")}</p>}
 {exchange.data?.rates.map(rate=><article key={rate.id}>
  <p>{rate.fromCurrency} to {rate.toCurrency} · {shiftCurrencyRate(rate.rate,currencyPrecision(rate.fromCurrency)-currencyPrecision(rate.toCurrency))} · {rate.effectiveOn} · {label(rate.status)}</p>
  <p>{rate.sourceReference}</p>
  {manage&&review&&rate.createdBy!==session.userId&&<Review path={"plans/exchange-rates/"+rate.id} row={rate}
   post={(path,body)=>void exchange.post(path,body)} busy={exchange.busy}/>}
 </article>)}
 <Form busy={previewing} button={tr("Preview conversion with approved rates")} onSubmit={f=>void(async()=>{
  setPreviewing(true);setPreview(null);setError("");
  try{
   setPreview(await apiJson<ConversionPreview>("plans/fx-preview",{method:"POST",body:{
    target:val(f,"target").toUpperCase(),asOf:val(f,"asOf"),
    rows:parseConversionRows(JSON.stringify(conversionRows.map(row=>({currency:row.currency,minor:num(f,"amount-"+row.id)})))) ,
   }}));
  }
  catch(e){setError(e instanceof Error?e.message:tr("The conversion could not be previewed. Check the amounts and currencies, then try again."));}
  finally{setPreviewing(false);}
 })()}>
  <Field name="target" title={tr("Target currency")} value="EGP"/>
  <Field name="asOf" title={tr("Rates as of")} type="date" value={localIsoDate()}/>
  {conversionRows.map(row=><fieldset key={row.id}>
   <legend>{tr("Amount to convert")}</legend>
   <label>{tr("Currency code")}<input required maxLength={3} pattern="[A-Z]{3}" value={row.currency}
    onChange={event=>setConversionRows(rows=>rows.map(item=>item.id===row.id?{...item,currency:event.target.value.toUpperCase()}:item))}/>
   </label>
   {row.currency.length===3&&<MoneyInput key={row.currency} name={"amount-"+row.id} label={tr("Amount")} currency={row.currency}/>}
   {conversionRows.length>1&&<button type="button" onClick={()=>setConversionRows(rows=>rows.filter(item=>item.id!==row.id))}>
    {tr("Remove amount")}
   </button>}
  </fieldset>)}
  <button type="button" disabled={conversionRows.length>=20} onClick={()=>{
   setConversionRows(rows=>[...rows,{id:conversionCounter,currency:""}]);
   setConversionCounter(counter=>counter+1);
  }}>{tr("Add amount")}</button>
 </Form>
 {error&&<p role="alert">{error}</p>}
 {preview&&<div aria-live="polite">
  <p>{preview.totalMinor===null?tr("An approved rate is missing."):tr("Total ")+money(preview.totalMinor,preview.target)}</p>
  <ul>{preview.rows.map((row,index)=><li key={index}>
   {money(row.minor,row.currency)} → {row.convertedMinor===null?tr("Rate unavailable"):money(row.convertedMinor,preview.target)}
   {row.rateSource&&<> · {row.rateSource}{row.rateDate&&<> · {row.rateDate}</>}</>}
  </li>)}</ul>
 </div>}
 </section>;
}
