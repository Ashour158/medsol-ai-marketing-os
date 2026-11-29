"use client";
import {useState} from "react";
import {apiJson,can,type WorkspaceSession} from "../../lib/workspace-session";
import {useX2,val,num,label,type Versioned} from "../../lib/x2-events-field";
import {Feedback,Form,Field,Area,Select,Review} from "../events/X2Fields";
import {moneyLabel,scenarioRows} from "../../lib/y3-depth";
type Line=Versioned&{program:string;tactic:string;currency:string;plannedMinor:number};
type Amendment=Versioned&{planLineId:string;beforeMinor:number;afterMinor:number;createdBy:string;reason:string};
type Scenario=Versioned&{title:string;createdBy:string;allocations:{id:string;beforeMinor:number;afterMinor:number;currency:string}[]};
export default function PlanDepth({session}:{session:WorkspaceSession}){
 const allowed=can(session,"budget:view"),manage=can(session,"budget:manage"),review=can(session,"approvals:decide");
 const w=useX2<{lines:Line[];amendments:Amendment[];scenarios:Scenario[]}>("plans/finance-depth",allowed);
 const [preview,setPreview]=useState<unknown>(null),[error,setError]=useState("");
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
 <Form busy={w.busy} button="Preview recorded currency conversion" onSubmit={f=>void(async()=>{
  try{setPreview(await apiJson("plans/fx-preview",{method:"POST",body:{target:val(f,"target"),rows:JSON.parse(val(f,"rates"))}}));setError("");}
  catch(e){setError(e instanceof Error?e.message:"Invalid conversion");}
 })()}>
  <Field name="target" title="Target currency" value="EGP"/>
  <Area name="rates" title="Rows: currency, minor, optional rate, rateSource and rateDate" value='[{"currency":"USD","minor":1000}]'/>
 </Form>{error&&<p role="alert">{error}</p>}{preview!==null&&<pre style={{whiteSpace:"pre-wrap"}}>{JSON.stringify(preview,null,2)}</pre>}
 </section>;
}
