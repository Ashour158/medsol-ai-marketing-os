"use client";
import {usePilotMessages} from "../../lib/pilot-messages";
import {currencyPrecision} from "../../lib/ui-format";
import {formatMoney,humanize} from "../../lib/ui-format";
import type {MediaBreakdown,MediaFlight,MediaPlacement} from "../../lib/campaign-strategy";

type NumberField={label:string;value:number;onChange:(value:number)=>void};
function NumberInput({label,value,onChange}:NumberField){
 return <label>{label}<input type="number" min={0} value={value} onChange={event=>onChange(Number(event.target.value))}/></label>;
}
function Budget({label,value,onChange,currency}:NumberField&{currency:string}){
 return <label>{label} ({currency})<input type="number" min={0} step="any" value={value/10**currencyPrecision(currency)}
  onChange={event=>onChange(Math.round(Number(event.target.value)*10**currencyPrecision(currency)))}/></label>;
}
function Placement({placement,onChange,currency}:{
 placement:MediaPlacement;onChange:(placement:MediaPlacement)=>void;currency:string;
}){
 const tr=usePilotMessages();
 function update(patch:Partial<MediaPlacement>){onChange({...placement,...patch});}
 return <div className="ui-form-grid">
  <label>{tr("Placement name")}<input value={placement.label} onChange={event=>update({label:event.target.value})}/></label>
  <Budget label={tr("Placement budget")} currency={currency} value={placement.budgetMinor} onChange={budgetMinor=>update({budgetMinor})}/>
  <NumberInput label={tr("KPI target")} value={placement.kpiTarget} onChange={kpiTarget=>update({kpiTarget})}/>
  <label>{tr("Simulated cost")} ({currency})<input type="number" min={0} step="any"
    value={placement.simulatedCostMinor==null?"":placement.simulatedCostMinor/10**currencyPrecision(currency)}
    onChange={event=>update({simulatedCostMinor:event.target.value===""?null:Math.round(Number(event.target.value)*10**currencyPrecision(currency))})}/></label>
  <NumberInput label={tr("Simulated KPI result")} value={placement.simulatedKpi} onChange={simulatedKpi=>update({simulatedKpi})}/>
 </div>;
}

export function MediaFlightEditor({currency,flights,startDate,endDate,onChange}:{
 currency:string;flights:MediaFlight[];startDate:string;endDate:string;onChange:(flights:MediaFlight[])=>void;
}){
 const tr=usePilotMessages();
 function setFlight(index:number,next:MediaFlight){onChange(flights.map((flight,i)=>i===index?next:flight));}
 return <fieldset className="ui-fieldset ui-wide"><legend>{tr("Planned flights and placements")}</legend>
  {!flights.length&&<p className="ui-empty">{tr("No flights planned for this tactic.")}</p>}
  {flights.map((flight,index)=>{
   const update=(patch:Partial<MediaFlight>)=>setFlight(index,{...flight,...patch});
   return <fieldset className="ui-fieldset" key={index}><legend>{tr("Flight")} {index+1}</legend>
    <div className="ui-form-grid">
     <label>{tr("Flight name")}<input value={flight.label} onChange={event=>update({label:event.target.value})}/></label>
     <label>{tr("Flight starts")}<input type="date" value={flight.startDate} onChange={event=>update({startDate:event.target.value})}/></label>
     <label>{tr("Flight ends")}<input type="date" value={flight.endDate} onChange={event=>update({endDate:event.target.value})}/></label>
     <Budget label={tr("Flight budget")} currency={currency} value={flight.budgetMinor} onChange={budgetMinor=>update({budgetMinor})}/>
    </div>
    {flight.placements.length===0&&<p className="ui-empty">{tr("No placements in this flight.")}</p>}
    {flight.placements.map((placement,placementIndex)=><fieldset className="ui-fieldset" key={placementIndex}>
     <legend>{tr("Placement")} {placementIndex+1}</legend>
     <Placement currency={currency} placement={placement} onChange={next=>update({
      placements:flight.placements.map((item,i)=>i===placementIndex?next:item),
     })}/>
     <button type="button" className="ui-btn" onClick={()=>update({placements:flight.placements.filter((_,i)=>i!==placementIndex)})}>
      {tr("Remove placement")}
     </button>
    </fieldset>)}
    <button type="button" className="ui-btn" disabled={flight.placements.length>=20} onClick={()=>update({
     placements:[...flight.placements,{label:"",budgetMinor:0,kpiTarget:0,simulatedCostMinor:null,simulatedKpi:0}],
    })}>{tr("Add placement")}</button>
    <button type="button" className="ui-btn" onClick={()=>onChange(flights.filter((_,i)=>i!==index))}>{tr("Remove flight")}</button>
   </fieldset>;
  })}
  <button type="button" className="ui-btn" disabled={flights.length>=12}
   onClick={()=>onChange([...flights,{label:"",budgetMinor:0,startDate,endDate,placements:[]}])}>{tr("Add flight")}</button>
 </fieldset>;
}

export function MediaFlightSummary({breakdown,currency}:{breakdown:MediaBreakdown;currency:string}){
 const tr=usePilotMessages();
 const money=(value:number|null)=>value===null?tr("Unavailable"):formatMoney(value,currency);
 const plans=breakdown.plans.filter(plan=>plan.flights.length);
 return <section>
  <h4>{tr("Media plan, pacing and cost per KPI")}</h4>
  <p>{tr("Planned and simulated values as of")} {breakdown.asOf}{tr(". Expected cost is spread evenly across scheduled days.")}</p>
  {!plans.length&&<p className="ui-empty">{tr("Add a flight to a tactic to see its placement breakdown.")}</p>}
  {plans.map(plan=><details key={plan.tacticId} open>
   <summary>{plan.name} · {humanize(plan.channel)}</summary>
   <p>{plan.kpi.name} · {plan.kpi.unit} · {money(plan.unassignedMinor)} {tr("unassigned to flights")}</p>
   <div className="ui-table-wrap"><table className="alpha-table"><thead><tr>
    <th>{tr("Flight or placement")}</th><th>{tr("Budget")}</th><th>{tr("Expected to date")}</th><th>{tr("Simulated cost")}</th><th>{tr("Pacing variance")}</th>
    <th>{tr("Planned cost per KPI")}</th><th>{tr("Simulated cost per KPI")}</th>
   </tr></thead><tbody>
    <BreakdownRow label={tr("Tactic total")} entry={plan} money={money}/>
    {plan.flights.map((flight,i)=><FlightRows key={i} flight={flight} money={money}/>)}
   </tbody></table></div>
  </details>)}
 </section>;
}
type Metrics={
 budgetMinor:number;expectedToDateMinor:number;simulatedCostMinor:number|null;pacingVarianceMinor:number|null;
 plannedCostPerKpiMinor:number|null;simulatedCostPerKpiMinor:number|null;
};
function BreakdownRow({label,entry,money}:{label:string;entry:Metrics;money:(value:number|null)=>string}){
 return <tr><th scope="row">{label}</th><td>{money(entry.budgetMinor)}</td><td>{money(entry.expectedToDateMinor)}</td>
  <td>{money(entry.simulatedCostMinor)}</td><td>{money(entry.pacingVarianceMinor)}</td>
  <td>{money(entry.plannedCostPerKpiMinor)}</td><td>{money(entry.simulatedCostPerKpiMinor)}</td>
 </tr>;
}
function FlightRows({flight,money}:{
 flight:MediaBreakdown["plans"][number]["flights"][number];money:(value:number|null)=>string;
}){
 return <>
  <BreakdownRow label={flight.label+" · "+flight.startDate+" to "+flight.endDate} entry={flight} money={money}/>
  {flight.placements.map((placement,index)=><BreakdownRow key={index} label={flight.label+" / "+placement.label} entry={placement} money={money}/>)}
 </>;
}
