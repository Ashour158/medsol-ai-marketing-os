// Part XVII (XVII.3, WF51): the decision layer's budget allocator. Pure: no I/O, no environment, no model.
//
// Method PRIOR_WEIGHTED_V1, stated so a reviewer can check it:
// 1. Every channel carries a planning weight in CHANNEL_PRIOR. A weight is a planning default to confirm against real
//    results. It is never history, never market data, and never presented as either: the platform has no channel
//    history yet, so a plan built today rests entirely on priors and says so.
// 2. The budget is divided by weight with the largest-remainder rule, so the allocation always sums exactly to the
//    total in one currency and the same input always produces the same split.
// 3. Per-channel minimums and maximums are applied first. When they cannot all hold, the plan is refused as
//    unplannable and the reason names the channels that collide, rather than bending someone's limits silently.
// 4. The KPI name and unit come from the objective family in OBJECTIVE_FAMILIES. The target is the channel's budget
//    divided by its prior cost per unit, floored at 1. An objective that names no measurable outcome is refused as
//    unplannable instead of being given a zero target.
// 5. Confidence is HIGH only when history exists (no caller can supply history yet), MEDIUM when the objective
//    family is clear, LOW otherwise.
// 6. No requested channel is dropped, even at a small share: dropping a channel a person asked for would be a silent
//    change to their intent.
export const ALLOCATION_METHOD='PRIOR_WEIGHTED_V1' as const;

export type AllocationConstraint={channel:string;minMinor?:number;maxMinor?:number};
export type AllocationInput={totalMinor:number;currency:string;channels:readonly string[];objective:string;constraints?:readonly AllocationConstraint[]};
export type ChannelAllocation={channel:string;amountMinor:number;weight:number;sharePct:number;
 kpi:{name:string;target:number;unit:string};basis:{method:typeof ALLOCATION_METHOD;assumption:string}};
export type Allocation={method:typeof ALLOCATION_METHOD;allocations:ChannelAllocation[];confidence:'LOW'|'MEDIUM'|'HIGH';
 assumptions:string[];sensitivity:{lever:string;effect:string}[];unplannable:boolean;reason?:string};

type ChannelPrior={weight:number;kpiName:string;kpiUnit:string;costPerUnitMinor:number;assumption:string};

/** Planning weights over the twelve strategy channels, summing to 100. Costs are minor units per KPI unit. */
export const CHANNEL_PRIOR:Readonly<Record<string,ChannelPrior>>={
 SOCIAL:{weight:26,kpiName:'Reach',kpiUnit:'people',costPerUnitMinor:40,assumption:'Social reach is planned at 40 minor units per person reached: a planning default to confirm, not a measured rate'},
 EMAIL:{weight:14,kpiName:'Qualified leads',kpiUnit:'leads',costPerUnitMinor:15000,assumption:'Email is planned at 15,000 minor units per qualified lead: a planning default to confirm, not a measured rate'},
 WEB:{weight:10,kpiName:'Sessions',kpiUnit:'sessions',costPerUnitMinor:800,assumption:'Web is planned at 800 minor units per session: a planning default to confirm, not a measured rate'},
 SEARCH:{weight:18,kpiName:'Qualified leads',kpiUnit:'leads',costPerUnitMinor:20000,assumption:'Search is planned at 20,000 minor units per qualified lead: a planning default to confirm, not a measured rate'},
 DISPLAY:{weight:8,kpiName:'Impressions',kpiUnit:'impressions',costPerUnitMinor:12,assumption:'Display is planned at 12 minor units per impression: a planning default to confirm, not a measured rate'},
 VIDEO:{weight:10,kpiName:'Completed views',kpiUnit:'views',costPerUnitMinor:60,assumption:'Video is planned at 60 minor units per completed view: a planning default to confirm, not a measured rate'},
 EVENTS:{weight:4,kpiName:'Qualified leads',kpiUnit:'leads',costPerUnitMinor:250000,assumption:'Events are planned at 250,000 minor units per qualified lead: a planning default to confirm, not a measured rate'},
 FIELD:{weight:3,kpiName:'Qualified leads',kpiUnit:'leads',costPerUnitMinor:300000,assumption:'Field work is planned at 300,000 minor units per qualified lead: a planning default to confirm, not a measured rate'},
 PR:{weight:3,kpiName:'Earned mentions',kpiUnit:'mentions',costPerUnitMinor:400000,assumption:'PR is planned at 400,000 minor units per earned mention: a planning default to confirm, not a measured rate'},
 PARTNER:{weight:2,kpiName:'Qualified leads',kpiUnit:'leads',costPerUnitMinor:180000,assumption:'Partner activity is planned at 180,000 minor units per qualified lead: a planning default to confirm, not a measured rate'},
 PRINT:{weight:1,kpiName:'Impressions',kpiUnit:'impressions',costPerUnitMinor:25,assumption:'Print is planned at 25 minor units per impression: a planning default to confirm, not a measured rate'},
 OTHER:{weight:1,kpiName:'Reach',kpiUnit:'people',costPerUnitMinor:50,assumption:'Other channels are planned at 50 minor units per person reached: a planning default to confirm, not a measured rate'},
};

/** Objective wording (English and Arabic) to the KPI family a plan is measured against. Order is precedence. */
export const OBJECTIVE_FAMILIES:readonly {id:string;match:readonly string[];kpiName:string;kpiUnit:string}[]=[
 {id:'AWARENESS',match:['awareness','aware','reach','brand','launch','visibility','consideration','introduc','وعي','تعريف','انتشار','ظهور'],kpiName:'Reach',kpiUnit:'people'},
 {id:'CONSIDERATION',match:['traffic','visit','engagement','click','interest','session','زيارات','تفاعل','اهتمام'],kpiName:'Sessions',kpiUnit:'sessions'},
 {id:'CONVERSION',match:['lead','conversion','convert','signup','sign-up','demo','enquir','inquir','book','sale','appointment','patient','qualif','عملاء محتملين','تحويل','حجز','استفسار','مبيعات'],kpiName:'Qualified leads',kpiUnit:'leads'},
 {id:'RETENTION',match:['retention','repeat','loyal','renew','churn','reactivat','ولاء','تكرار','تجديد','احتفاظ'],kpiName:'Repeat conversions',kpiUnit:'conversions'},
];

/** The KPI family an objective wording belongs to, or null when it names no measurable outcome. */
export function objectiveFamily(objective:string){
 const t=objective.toLowerCase();
 return OBJECTIVE_FAMILIES.find(f=>f.match.some(m=>t.includes(m)))??null;
}

/** Minor-unit exponent from ISO 4217 via Intl (JPY 0, USD 2, KWD and BHD 3); 2 when the code is unknown. */
export function currencyMinorExponent(currency:string):number{
 try{return new Intl.NumberFormat('en',{style:'currency',currency}).resolvedOptions().maximumFractionDigits??2;}catch{return 2;}
}
/** Formats minor units for a reviewer-facing sentence. */
export function formatMinorAmount(minor:number,currency:string):string{
 const d=currencyMinorExponent(currency);
 return (minor/10**d).toLocaleString('en-GB',{minimumFractionDigits:d,maximumFractionDigits:d})+' '+currency;
}

/**
 * Splits a total by weight, honours minimums and maximums, and returns null when the limits cannot all hold.
 * Exact water-filling in BigInt: channels whose proportional share breaks a bound are pinned to it (the larger side
 * first), the rest are re-split, then the whole units left over go to the largest fractions. Nothing here rounds a float.
 */
function weightedSplit(total:number,weights:readonly number[],mins:readonly (number|undefined)[],maxs:readonly (number|undefined)[]):number[]|null{
 const n=weights.length,T=BigInt(total),W=weights.map(w=>BigInt(Math.round(w)));
 const lo=(i:number)=>BigInt(mins[i]??0),hi=(i:number)=>maxs[i]===undefined?null:BigInt(maxs[i]!);
 for(let i=0;i<n;i++){const h=hi(i);if(h!==null&&lo(i)>h)return null;}
 const pinned:(bigint|null)[]=new Array<bigint|null>(n).fill(null);
 const freeIdx=()=>[...Array(n).keys()].filter(i=>pinned[i]===null);
 const freeTotal=()=>pinned.reduce<bigint>((t,v)=>t-(v??0n),T);
 for(let pass=0;pass<=n;pass++){
  const free=freeIdx();
  if(!free.length)break;
  const rest=freeTotal(),sumW=free.reduce((t,i)=>t+W[i]!,0n);
  if(rest<0n||sumW<=0n)return null;
  const low:number[]=[],high:number[]=[];let net=0n;
  for(const i of free){
   const s=rest*W[i]!,h=hi(i);
   if(s<lo(i)*sumW){low.push(i);net+=lo(i)*sumW-s;}
   else if(h!==null&&s>h*sumW){high.push(i);net-=s-h*sumW;}
  }
  if(!low.length&&!high.length)break;
  if(net>=0n)for(const i of low)pinned[i]=lo(i);
  if(net<=0n)for(const i of high)pinned[i]=hi(i);
 }
 const free=freeIdx(),rest=freeTotal(),out=pinned.map(v=>v??0n);
 if(free.length){
  const sumW=free.reduce((t,i)=>t+W[i]!,0n);
  if(rest<0n||sumW<=0n)return null;
  let left=rest;
  for(const i of free){out[i]=rest*W[i]!/sumW;left-=out[i]!;}
  for(const i of [...free].sort((a,b)=>{const fa=rest*W[a]!%sumW,fb=rest*W[b]!%sumW;return fa===fb?a-b:fa>fb?-1:1;})){
   if(left<=0n)break;
   const h=hi(i);
   if(h!==null&&out[i]!>=h)continue;
   out[i]!+=1n;left-=1n;
  }
  if(left!==0n)return null;
 }
 if(out.reduce((t,v)=>t+v,0n)!==T)return null;
 for(let i=0;i<n;i++){const h=hi(i);if(out[i]!<lo(i)||(h!==null&&out[i]!>h))return null;}
 return out.map(Number);
}

function collisionReason(channels:readonly string[],mins:readonly (number|undefined)[],maxs:readonly (number|undefined)[],total:number):string{
 const named=(list:readonly (number|undefined)[])=>channels.filter((_,i)=>list[i]!==undefined).join(', ');
 const minSum=mins.reduce<number>((t,v)=>t+(v??0),0);
 if(minSum>total)return 'The minimums for '+named(mins)+' add up to more than the total budget';
 const capped=channels.filter((_,i)=>maxs[i]!==undefined);
 if(capped.length===channels.length&&maxs.reduce<number>((t,v)=>t+(v??0),0)<total)return 'The maximums for '+named(maxs)+' cap the plan below the total budget';
 const inverted=channels.filter((_,i)=>mins[i]!==undefined&&maxs[i]!==undefined&&mins[i]!>maxs[i]!);
 if(inverted.length)return 'The minimum is above the maximum for '+inverted.join(', ');
 return 'The minimum and maximum for '+[...new Set([...named(mins).split(', '),...named(maxs).split(', ')])].filter(Boolean).join(', ')+' cannot both hold with this total';
}

/**
 * Allocates a campaign budget across channels by stated priors and derives a non-zero KPI target per channel.
 * Deterministic: the same input always produces the same allocation, with the model provider unset, disabled or in
 * simulation, because nothing here reads a provider or an environment variable.
 */
export function allocateBudget(input:AllocationInput):Allocation{
 const channels=[...new Set(input.channels)];
 const total=Number.isSafeInteger(input.totalMinor)&&input.totalMinor>0?input.totalMinor:0;
 const currency=/^[A-Z]{3}$/.test(input.currency)?input.currency:'XXX';
 const family=objectiveFamily(input.objective);
 const refuse=(reason:string):Allocation=>({method:ALLOCATION_METHOD,allocations:[],confidence:'LOW',assumptions:[],sensitivity:[],unplannable:true,reason});
 if(!channels.length)return refuse('No channel was requested, so there is nothing to allocate');
 if(total<=0)return refuse('The plan needs a budget above zero in '+currency+' before it can be allocated');
 if(!family)return refuse('The objective names no measurable outcome, so no KPI target can be set for it');
 const weights=channels.map(c=>CHANNEL_PRIOR[c]?.weight??1);
 const constraint=(c:string)=>input.constraints?.find(x=>x.channel===c);
 const mins=channels.map(c=>{const m=constraint(c)?.minMinor;return m!==undefined&&Number.isSafeInteger(m)&&m>0?m:undefined;});
 const maxs=channels.map(c=>{const m=constraint(c)?.maxMinor;return m!==undefined&&Number.isSafeInteger(m)&&m>0?m:undefined;});
 const split=(w:readonly number[])=>weightedSplit(total,w,mins,maxs);
 const amounts=split(weights);
 if(!amounts)return refuse(collisionReason(channels,mins,maxs,total));
 const allocations:ChannelAllocation[]=channels.map((channel,i)=>{
  const amountMinor=amounts[i]!,prior=CHANNEL_PRIOR[channel];
  return{channel,amountMinor,weight:weights[i]!,sharePct:Math.round((amountMinor/total)*1000)/10,
   kpi:{name:family.kpiName,unit:family.kpiUnit,target:Math.max(1,Math.floor(amountMinor/(prior?.costPerUnitMinor??1)))},
   basis:{method:ALLOCATION_METHOD,assumption:prior?.assumption??'No prior exists for this channel, so it carries the lowest planning weight and its target needs a measured cost per unit'}};
 });
 const assumptions=[
  'Budget is split by planning weight ('+ALLOCATION_METHOD+'), not by channel count: '+allocations.map(a=>a.channel+' '+a.sharePct+'%').join(', '),
  'Every weight and every cost per unit is a planning default to confirm against real results, not a measured rate',
  'KPI family '+family.id+' ('+family.kpiName+' in '+family.kpiUnit+') comes from the objective wording',
 ];
 const limited=channels.filter((_,i)=>mins[i]!==undefined||maxs[i]!==undefined);
 if(limited.length)assumptions.push('Channel minimums and maximums were applied before the split: '+limited.map(c=>c+' '+(mins[channels.indexOf(c)]!==undefined?'minimum '+formatMinorAmount(mins[channels.indexOf(c)]!,currency):'')+(maxs[channels.indexOf(c)]!==undefined?' maximum '+formatMinorAmount(maxs[channels.indexOf(c)]!,currency):'')).join(', '));
 const byWeight=[...allocations].sort((a,b)=>b.weight-a.weight||a.channel.localeCompare(b.channel));
 const primary=byWeight[0],second=byWeight[1],smallest=byWeight.at(-1);
 const sensitivity:{lever:string;effect:string}[]=[];
 if(primary&&second){
  const i=channels.indexOf(primary.channel),j=channels.indexOf(second.channel),moved=Math.round(weights[i]!*0.2);
  const shifted=weights.map((w,k)=>k===i?w-moved:k===j?w+moved:w),alt=split(shifted);
  if(alt)sensitivity.push({lever:'Moving 20% of the '+primary.channel+' planning weight to '+second.channel,
   effect:'moves '+formatMinorAmount(Math.max(0,primary.amountMinor-alt[i]!),currency)+' from '+primary.channel+' to '+second.channel});
 }
 if(smallest&&primary&&smallest.channel!==primary.channel){
  const k=channels.indexOf(smallest.channel),doubled=weights.map((w,i)=>i===k?w*2:w),alt=split(doubled);
  if(alt)sensitivity.push({lever:'Doubling the '+smallest.channel+' planning weight',
   effect:'moves '+formatMinorAmount(Math.max(0,alt[k]!-smallest.amountMinor),currency)+' to '+smallest.channel});
 }
 const hasHistory:boolean=false;
 return{method:ALLOCATION_METHOD,allocations,confidence:hasHistory?'HIGH':'MEDIUM',assumptions,sensitivity,unplannable:false};
}
