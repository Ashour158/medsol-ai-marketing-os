"use client";
import {usePilotMessages} from "../../lib/pilot-messages";
import {moneyInputValue,parseMoneyToMinor} from "../../lib/ui-format";
import {MediaFlightEditor} from "./MediaFlights";
import {strategyChannelLabel,type MediaFlight} from "../../lib/campaign-strategy";
import {localIsoDate} from "../../lib/local-date";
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
 const tr=usePilotMessages();
 return <fieldset className="ui-fieldset"><legend>{title}</legend><p className="ui-hint">{hint}</p>
  {items.map((it,i)=><div key={i} className="ui-row">{render(it,v=>onChange(items.map((x,j)=>j===i?v:x)))}
   <button type="button" className="ui-btn ui-btn-ghost" aria-label={"Remove "+title.toLowerCase()+" "+(i+1)} onClick={()=>onChange(items.filter((_,j)=>j!==i))}>{tr("Remove")}</button></div>)}
  <button type="button" className="ui-btn" onClick={()=>onChange([...items,structuredClone(blank)])}>{tr("Add")}</button></fieldset>;
}
export default function StrategyForm({value,onChange}:{value:Plan;onChange:(p:Plan)=>void}){
 const tr=usePilotMessages();
 const set=(patch:Partial<Plan>)=>onChange({...value,...patch});
 return <div className="ui-form-stack">
  <div className="ui-form-grid">
   <label>{tr("Program")}<input value={value.program} onChange={e=>set({program:e.target.value})} placeholder={tr("e.g. Spring launch program")}/></label>
   <label>{tr("Currency")}<input value={value.currency} maxLength={3} onChange={e=>set({currency:e.target.value.toUpperCase()})}/></label>
   <label>{tr("Budget cap (optional)")}<input type="number" min={0} step="any" value={value.budgetCapMinor===null?"":toMajor(value.budgetCapMinor,value.currency)} onChange={e=>set({budgetCapMinor:e.target.value===""?null:toMinor(e.target.value,value.currency)})}/></label>
  </div>
  <label className="ui-wide">{tr("Positioning")}<textarea rows={2} value={value.positioning} onChange={e=>set({positioning:e.target.value})} placeholder={tr("For [audience] who [need], we are the [category] that [benefit].")}/></label>
  <Rows title={tr("Audiences")} hint={tr("Who you are talking to and what they need.")} items={value.audiences} onChange={v=>set({audiences:v})} blank={{name:"",insight:""}}
   render={(a,s)=><><input aria-label={tr("Audience name")} placeholder={tr("Audience")} value={a.name} onChange={e=>s({...a,name:e.target.value})}/><input aria-label={tr("Insight")} placeholder={tr("Insight")} value={a.insight} onChange={e=>s({...a,insight:e.target.value})}/></>}/>
  <Rows title={tr("Key messages")} hint={tr("Each message needs a proof point before review.")} items={value.keyMessages} onChange={v=>set({keyMessages:v})} blank={{message:"",proofPoint:""}}
   render={(m,s)=><><input aria-label={tr("Message")} placeholder={tr("Message")} value={m.message} onChange={e=>s({...m,message:e.target.value})}/><input aria-label={tr("Proof point")} placeholder={tr("Proof point")} value={m.proofPoint??""} onChange={e=>s({...m,proofPoint:e.target.value||null})}/></>}/>
  <Rows title={tr("Tactics")} hint={tr("What you will do, where, when, for how much, and how you will know it worked.")} items={value.tactics} onChange={v=>set({tactics:v.map((t,i)=>({...t,id:t.id||slug(t.name,i)}))})}
   blank={{id:"",name:"",channel:"SOCIAL",objective:"",startDate:"",endDate:"",budgetMinor:0,kpi:{name:"",target:0,unit:""}}}
   render={(t,s)=><div className="ui-subgrid">
    <input aria-label={tr("Tactic name")} placeholder={tr("Tactic")} value={t.name} onChange={e=>s({...t,name:e.target.value,id:slug(e.target.value,0)})}/>
    <select aria-label={tr("Channel")} value={t.channel} onChange={e=>s({...t,channel:e.target.value})}>{CHANNELS.map(c=><option key={c} value={c}>{strategyChannelLabel(c)}</option>)}</select>
    <input aria-label={tr("Objective")} placeholder={tr("Objective")} value={t.objective} onChange={e=>s({...t,objective:e.target.value})}/>
    <input aria-label={tr("Start date")} type="date" value={t.startDate} onChange={e=>s({...t,startDate:e.target.value})}/>
    <input aria-label={tr("End date")} type="date" value={t.endDate} onChange={e=>s({...t,endDate:e.target.value})}/>
    <input aria-label={"Budget ("+value.currency+")"} type="number" min={0} step="any" placeholder={"Budget ("+value.currency+")"} value={toMajor(t.budgetMinor,value.currency)} onChange={e=>s({...t,budgetMinor:toMinor(e.target.value,value.currency)})}/>
    <input aria-label={tr("KPI name")} placeholder={tr("KPI")} value={t.kpi.name} onChange={e=>s({...t,kpi:{...t.kpi,name:e.target.value}})}/>
    <input aria-label={tr("KPI target")} type="number" min={0} placeholder={tr("Target")} value={t.kpi.target||""} onChange={e=>s({...t,kpi:{...t.kpi,target:Number(e.target.value)}})}/>
    <input aria-label={tr("KPI unit")} placeholder={tr("Unit")} value={t.kpi.unit} onChange={e=>s({...t,kpi:{...t.kpi,unit:e.target.value}})}/>
    <MediaFlightEditor currency={value.currency} startDate={t.startDate} endDate={t.endDate} flights={t.mediaFlights??[]}
     onChange={mediaFlights=>s({...t,mediaFlights})}/>
   </div>}/>
  <Rows title={tr("Scenarios")} hint={tr("A base case is required; a downside case is checked before review.")} items={value.scenarios} onChange={v=>set({scenarios:v})}
   blank={{kind:"BASE",assumptions:[""],expectedOutcome:"",probability:0.5}}
   render={(c,s)=><div className="ui-subgrid">
    <select aria-label={tr("Scenario")} value={c.kind} onChange={e=>s({...c,kind:e.target.value})}>{["BASE","UPSIDE","DOWNSIDE"].map(k=><option key={k} value={k}>{k.charAt(0)+k.slice(1).toLowerCase()}</option>)}</select>
    <input aria-label={tr("Assumptions")} placeholder={tr("Assumptions (separate with ;)")} value={c.assumptions.join("; ")} onChange={e=>s({...c,assumptions:e.target.value.split(";").map(x=>x.trim()).filter(Boolean)})}/>
    <input aria-label={tr("Expected outcome")} placeholder={tr("Expected outcome")} value={c.expectedOutcome} onChange={e=>s({...c,expectedOutcome:e.target.value})}/>
    <input aria-label={tr("Probability (%)")} type="number" min={0} max={100} placeholder={tr("Probability %")} value={Math.round(c.probability*100)} onChange={e=>s({...c,probability:Number(e.target.value)/100})}/></div>}/>
  <Rows title={tr("Decisions")} hint={tr("Record the choices behind the plan, the options you weighed and why.")} items={value.decisions} onChange={v=>set({decisions:v.map((d,i)=>({...d,id:d.id||slug(d.question,i)}))})}
   blank={{id:"",question:"",options:["",""],chosen:"",rationale:"",decidedOn:localIsoDate()}}
   render={(d,s)=><div className="ui-subgrid">
    <input aria-label={tr("Question")} placeholder={tr("Question")} value={d.question} onChange={e=>s({...d,question:e.target.value,id:slug(e.target.value,0)})}/>
    <input aria-label={tr("Options")} placeholder={tr("Options (separate with ;)")} value={d.options.join("; ")} onChange={e=>s({...d,options:e.target.value.split(";").map(x=>x.trim()).filter(Boolean)})}/>
    <select aria-label={tr("Chosen option")} value={d.chosen} onChange={e=>s({...d,chosen:e.target.value})}><option value="">{tr("Chosen…")}</option>{d.options.filter(Boolean).map(o=><option key={o} value={o}>{o}</option>)}</select>
    <input aria-label={tr("Rationale")} placeholder={tr("Why")} value={d.rationale} onChange={e=>s({...d,rationale:e.target.value})}/>
    <input aria-label={tr("Decided on")} type="date" value={d.decidedOn} onChange={e=>s({...d,decidedOn:e.target.value})}/></div>}/>
  <label className="ui-wide">{tr("Risks (one per line)")}<textarea rows={3} value={value.risks.join("\n")} onChange={e=>set({risks:e.target.value.split("\n").map(x=>x.trim()).filter(Boolean)})}/></label>
 </div>;
}
