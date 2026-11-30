"use client";
import {moneyInputValue,parseMoneyToMinor} from "../../lib/ui-format";
import {MediaFlightEditor} from "./MediaFlights";
import type {MediaFlight} from "../../lib/campaign-strategy";
/** Close-out round 2 (usability): the campaign strategy as a form instead of raw JSON. Budgets are typed in normal currency. */
type Plan=Record<string,unknown>&{program:string;positioning:string;currency:string;budgetCapMinor:number|null;audiences:{name:string;insight:string}[];
 keyMessages:{message:string;proofPoint:string|null}[];tactics:Tactic[];scenarios:{kind:string;assumptions:string[];expectedOutcome:string;probability:number}[];
 decisions:{id:string;question:string;options:string[];chosen:string;rationale:string;decidedOn:string}[];risks:string[]};
type Tactic={id:string;name:string;channel:string;objective:string;startDate:string;endDate:string;budgetMinor:number;kpi:{name:string;target:number;unit:string};mediaFlights?:MediaFlight[]};
const CHANNELS=["SOCIAL","EMAIL","WEB","SEARCH","DISPLAY","VIDEO","EVENTS","FIELD","PR","PARTNER","PRINT","OTHER"];
const slug=(s:string,i:number)=>(s.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,30)||"item")+(i?"-"+i:"");
// Currency-aware (JPY has no decimals, KWD three): never assume cents.
const toMajor=(m:number,c:string)=>m?moneyInputValue(m,c):"";
const toMinor=(v:string,c:string)=>Math.max(0,parseMoneyToMinor(v||"0",c)??0);

export function normalizePlan(raw:unknown):Plan{
 const p=(raw&&typeof raw==="object"?raw:{}) as Partial<Plan>;
 return{program:p.program??"",positioning:p.positioning??"",currency:p.currency??"EGP",budgetCapMinor:p.budgetCapMinor??null,audiences:p.audiences??[],keyMessages:p.keyMessages??[],
  tactics:p.tactics??[],scenarios:p.scenarios??[],decisions:p.decisions??[],risks:p.risks??[]};
}
function Rows<T>({title,hint,items,onChange,blank,render}:{title:string;hint:string;items:T[];onChange:(v:T[])=>void;blank:T;render:(item:T,set:(v:T)=>void)=>React.ReactNode}){
 return <fieldset className="ui-fieldset"><legend>{title}</legend><p className="ui-hint">{hint}</p>
  {items.map((it,i)=><div key={i} className="ui-row">{render(it,v=>onChange(items.map((x,j)=>j===i?v:x)))}
   <button type="button" className="ui-btn ui-btn-ghost" aria-label={"Remove "+title.toLowerCase()+" "+(i+1)} onClick={()=>onChange(items.filter((_,j)=>j!==i))}>Remove</button></div>)}
  <button type="button" className="ui-btn" onClick={()=>onChange([...items,structuredClone(blank)])}>Add</button></fieldset>;
}
export default function StrategyForm({value,onChange}:{value:Plan;onChange:(p:Plan)=>void}){
 const set=(patch:Partial<Plan>)=>onChange({...value,...patch});
 return <div className="ui-form-stack">
  <div className="ui-form-grid">
   <label>Program<input value={value.program} onChange={e=>set({program:e.target.value})} placeholder="e.g. Spring launch program"/></label>
   <label>Currency<input value={value.currency} maxLength={3} onChange={e=>set({currency:e.target.value.toUpperCase()})}/></label>
   <label>Budget cap (optional)<input type="number" min={0} step="any" value={value.budgetCapMinor===null?"":toMajor(value.budgetCapMinor,value.currency)} onChange={e=>set({budgetCapMinor:e.target.value===""?null:toMinor(e.target.value,value.currency)})}/></label>
  </div>
  <label className="ui-wide">Positioning<textarea rows={2} value={value.positioning} onChange={e=>set({positioning:e.target.value})} placeholder="For [audience] who [need], we are the [category] that [benefit]."/></label>
  <Rows title="Audiences" hint="Who you are talking to and what they need." items={value.audiences} onChange={v=>set({audiences:v})} blank={{name:"",insight:""}}
   render={(a,s)=><><input aria-label="Audience name" placeholder="Audience" value={a.name} onChange={e=>s({...a,name:e.target.value})}/><input aria-label="Insight" placeholder="Insight" value={a.insight} onChange={e=>s({...a,insight:e.target.value})}/></>}/>
  <Rows title="Key messages" hint="Each message needs a proof point before review." items={value.keyMessages} onChange={v=>set({keyMessages:v})} blank={{message:"",proofPoint:""}}
   render={(m,s)=><><input aria-label="Message" placeholder="Message" value={m.message} onChange={e=>s({...m,message:e.target.value})}/><input aria-label="Proof point" placeholder="Proof point" value={m.proofPoint??""} onChange={e=>s({...m,proofPoint:e.target.value||null})}/></>}/>
  <Rows title="Tactics" hint="What you will do, where, when, for how much, and how you will know it worked." items={value.tactics} onChange={v=>set({tactics:v.map((t,i)=>({...t,id:t.id||slug(t.name,i)}))})}
   blank={{id:"",name:"",channel:"SOCIAL",objective:"",startDate:"",endDate:"",budgetMinor:0,kpi:{name:"",target:0,unit:""}}}
   render={(t,s)=><div className="ui-subgrid">
    <input aria-label="Tactic name" placeholder="Tactic" value={t.name} onChange={e=>s({...t,name:e.target.value,id:slug(e.target.value,0)})}/>
    <select aria-label="Channel" value={t.channel} onChange={e=>s({...t,channel:e.target.value})}>{CHANNELS.map(c=><option key={c} value={c}>{c.charAt(0)+c.slice(1).toLowerCase()}</option>)}</select>
    <input aria-label="Objective" placeholder="Objective" value={t.objective} onChange={e=>s({...t,objective:e.target.value})}/>
    <input aria-label="Start date" type="date" value={t.startDate} onChange={e=>s({...t,startDate:e.target.value})}/>
    <input aria-label="End date" type="date" value={t.endDate} onChange={e=>s({...t,endDate:e.target.value})}/>
    <input aria-label={"Budget ("+value.currency+")"} type="number" min={0} step="any" placeholder={"Budget ("+value.currency+")"} value={toMajor(t.budgetMinor,value.currency)} onChange={e=>s({...t,budgetMinor:toMinor(e.target.value,value.currency)})}/>
    <input aria-label="KPI name" placeholder="KPI" value={t.kpi.name} onChange={e=>s({...t,kpi:{...t.kpi,name:e.target.value}})}/>
    <input aria-label="KPI target" type="number" min={0} placeholder="Target" value={t.kpi.target||""} onChange={e=>s({...t,kpi:{...t.kpi,target:Number(e.target.value)}})}/>
    <input aria-label="KPI unit" placeholder="Unit" value={t.kpi.unit} onChange={e=>s({...t,kpi:{...t.kpi,unit:e.target.value}})}/>
    <MediaFlightEditor currency={value.currency} startDate={t.startDate} endDate={t.endDate} flights={t.mediaFlights??[]}
     onChange={mediaFlights=>s({...t,mediaFlights})}/>
   </div>}/>
  <Rows title="Scenarios" hint="A base case is required; a downside case is checked before review." items={value.scenarios} onChange={v=>set({scenarios:v})}
   blank={{kind:"BASE",assumptions:[""],expectedOutcome:"",probability:0.5}}
   render={(c,s)=><div className="ui-subgrid">
    <select aria-label="Scenario" value={c.kind} onChange={e=>s({...c,kind:e.target.value})}>{["BASE","UPSIDE","DOWNSIDE"].map(k=><option key={k} value={k}>{k.charAt(0)+k.slice(1).toLowerCase()}</option>)}</select>
    <input aria-label="Assumptions" placeholder="Assumptions (separate with ;)" value={c.assumptions.join("; ")} onChange={e=>s({...c,assumptions:e.target.value.split(";").map(x=>x.trim()).filter(Boolean)})}/>
    <input aria-label="Expected outcome" placeholder="Expected outcome" value={c.expectedOutcome} onChange={e=>s({...c,expectedOutcome:e.target.value})}/>
    <input aria-label="Probability (%)" type="number" min={0} max={100} placeholder="Probability %" value={Math.round(c.probability*100)} onChange={e=>s({...c,probability:Number(e.target.value)/100})}/></div>}/>
  <Rows title="Decisions" hint="Record the choices behind the plan, the options you weighed and why." items={value.decisions} onChange={v=>set({decisions:v.map((d,i)=>({...d,id:d.id||slug(d.question,i)}))})}
   blank={{id:"",question:"",options:["",""],chosen:"",rationale:"",decidedOn:new Date().toISOString().slice(0,10)}}
   render={(d,s)=><div className="ui-subgrid">
    <input aria-label="Question" placeholder="Question" value={d.question} onChange={e=>s({...d,question:e.target.value,id:slug(e.target.value,0)})}/>
    <input aria-label="Options" placeholder="Options (separate with ;)" value={d.options.join("; ")} onChange={e=>s({...d,options:e.target.value.split(";").map(x=>x.trim()).filter(Boolean)})}/>
    <select aria-label="Chosen option" value={d.chosen} onChange={e=>s({...d,chosen:e.target.value})}><option value="">Chosen…</option>{d.options.filter(Boolean).map(o=><option key={o} value={o}>{o}</option>)}</select>
    <input aria-label="Rationale" placeholder="Why" value={d.rationale} onChange={e=>s({...d,rationale:e.target.value})}/>
    <input aria-label="Decided on" type="date" value={d.decidedOn} onChange={e=>s({...d,decidedOn:e.target.value})}/></div>}/>
  <label className="ui-wide">Risks (one per line)<textarea rows={3} value={value.risks.join("\n")} onChange={e=>set({risks:e.target.value.split("\n").map(x=>x.trim()).filter(Boolean)})}/></label>
 </div>;
}
