import {BadRequestException} from '@nestjs/common';
import {exact,integer,list,str} from './x1-work-planning-domain.js';

export type MediaPlacement={
 label:string;budgetMinor:number;kpiTarget:number;simulatedCostMinor:number|null;simulatedKpi:number;
};
export type MediaFlight={
 label:string;startDate:string;endDate:string;budgetMinor:number;placements:MediaPlacement[];
};
type TacticMedia={
 id:string;name:string;channel:string;startDate:string;endDate:string;budgetMinor:number;
 kpi:{name:string;target:number;unit:string};mediaFlights?:MediaFlight[];
};
const DAY=86_400_000;
function date(value:unknown){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))throw new BadRequestException('Flight date must be YYYY-MM-DD');
 const time=Date.parse(value+'T00:00:00.000Z');
 if(!Number.isFinite(time)||new Date(time).toISOString().slice(0,10)!==value)throw new BadRequestException('Invalid flight calendar date');
 return value;
}
function count(value:unknown){
 if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>1_000_000_000)
  throw new BadRequestException('KPI count must be between 0 and 1,000,000,000');
 return value;
}
const sum=<T>(items:readonly T[],value:(item:T)=>number)=>items.reduce((n,item)=>n+value(item),0);

export function validateMediaFlights(raw:unknown,tactic:Pick<TacticMedia,'startDate'|'endDate'|'budgetMinor'>):MediaFlight[]{
 const flights=list(raw,entry=>{
  const row=exact(entry,['label','startDate','endDate','budgetMinor','placements']);
  const startDate=date(row.startDate),endDate=date(row.endDate),budgetMinor=integer(row.budgetMinor,1);
  if(startDate<tactic.startDate||endDate>tactic.endDate||endDate<startDate)
   throw new BadRequestException('Flight dates must fit inside the tactic');
  const placements=list(row.placements,entry=>{
   const placement=exact(entry,['label','budgetMinor','kpiTarget','simulatedCostMinor','simulatedKpi']);
   return {
    label:str(placement.label,120,2),budgetMinor:integer(placement.budgetMinor,1),kpiTarget:count(placement.kpiTarget),
    simulatedCostMinor:placement.simulatedCostMinor==null?null:integer(placement.simulatedCostMinor),simulatedKpi:count(placement.simulatedKpi),
   };
  },20);
  if(sum(placements,item=>item.budgetMinor)>budgetMinor)throw new BadRequestException('Placements exceed the flight budget');
  return {label:str(row.label,120,2),startDate,endDate,budgetMinor,placements};
 },12);
 if(sum(flights,item=>item.budgetMinor)>tactic.budgetMinor)throw new BadRequestException('Flights exceed the tactic budget');
 return flights;
}

const expected=(budget:number,start:string,end:string,now:number)=>{
 const first=Date.parse(start),last=Date.parse(end);
 const days=(last-first)/DAY+1;
 const elapsed=Math.max(0,Math.min(days,Math.floor((now-first)/DAY)+1));
 return Math.round(budget*elapsed/days);
};
const costPer=(minor:number,count:number)=>{
 const ratio=Math.round(minor/count);
 return count>0&&Number.isSafeInteger(ratio)?ratio:null;
};

export function mediaBreakdown(tactics:readonly TacticMedia[],asOf=new Date()){
 const modeledTotal=<T>(rows:readonly T[],cost:(row:T)=>number|null,empty:number|null=null)=>{
  if(!rows.length)return empty;
  const values=rows.map(cost);
  return values.every(value=>value!==null)?values.reduce<number>((total,value)=>total+(value??0),0):null;
 };
 const now=Date.parse(asOf.toISOString().slice(0,10));
 return {
  asOf:asOf.toISOString().slice(0,10),basis:'LINEAR_DAILY_PLAN' as const,plannedOnly:true as const,simulated:true as const,
  externalEffectsAuthorized:false as const,
  plans:tactics.map(tactic=>{
   const flights=(tactic.mediaFlights??[]).map(flight=>{
    const placements=flight.placements.map(placement=>{
     const paced=expected(placement.budgetMinor,flight.startDate,flight.endDate,now);
     return {...placement,simulatedCostMinor:placement.simulatedCostMinor??null,expectedToDateMinor:paced,pacingVarianceMinor:placement.simulatedCostMinor==null?null:placement.simulatedCostMinor-paced,
      plannedCostPerKpiMinor:costPer(placement.budgetMinor,placement.kpiTarget),
      simulatedCostPerKpiMinor:placement.simulatedCostMinor==null?null:costPer(placement.simulatedCostMinor,placement.simulatedKpi)};
    });
    const expectedToDateMinor=expected(flight.budgetMinor,flight.startDate,flight.endDate,now);
    // A flight with no placements has nothing to spend: it is 0 modelled, not unknown for the whole tactic.
    const simulatedCostMinor=modeledTotal(placements,item=>item.simulatedCostMinor??null,0);
    const simulatedKpi=sum(placements,item=>item.simulatedKpi);
    return {...flight,placements,expectedToDateMinor,simulatedCostMinor,simulatedKpi,
     pacingVarianceMinor:simulatedCostMinor===null?null:simulatedCostMinor-expectedToDateMinor,
     unassignedMinor:flight.budgetMinor-sum(placements,item=>item.budgetMinor),
     plannedCostPerKpiMinor:costPer(sum(placements,item=>item.budgetMinor),sum(placements,item=>item.kpiTarget)),
     simulatedCostPerKpiMinor:simulatedCostMinor===null?null:costPer(simulatedCostMinor,simulatedKpi)};
   });
   const simulatedCostMinor=modeledTotal(flights,item=>item.simulatedCostMinor),simulatedKpi=sum(flights,item=>item.simulatedKpi);
   const expectedToDateMinor=expected(tactic.budgetMinor,tactic.startDate,tactic.endDate,now);
   return {tacticId:tactic.id,name:tactic.name,channel:tactic.channel,kpi:tactic.kpi,budgetMinor:tactic.budgetMinor,
    flights,expectedToDateMinor,simulatedCostMinor,simulatedKpi,
    pacingVarianceMinor:simulatedCostMinor===null?null:simulatedCostMinor-expectedToDateMinor,
    unassignedMinor:tactic.budgetMinor-sum(flights,item=>item.budgetMinor),
    plannedCostPerKpiMinor:costPer(tactic.budgetMinor,tactic.kpi.target),
    simulatedCostPerKpiMinor:simulatedCostMinor===null?null:costPer(simulatedCostMinor,simulatedKpi)};
  }),
 };
}
