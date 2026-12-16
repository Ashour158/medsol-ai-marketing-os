// Blueprint: E54 Annual Operating Cycle, WF112 draft, WF113 review, WF114 role targets (Part XVIII).
// Pure shared contract: no I/O and NO model call. The first draft is a deterministic template that the CMO edits and approves.
export const PLAN_ROLE_KEYS=['marketing-manager','content-creator','media-buyer','social-manager','community-manager','event-planner'] as const;
export type PlanRoleKey=typeof PLAN_ROLE_KEYS[number];
export const PLAN_CADENCES=['DAY','WEEK','MONTH','QUARTER','YEAR'] as const;
export type PlanCadence=typeof PLAN_CADENCES[number];
export const PLAN_CHANNELS=['FACEBOOK','INSTAGRAM','LINKEDIN','X','TIKTOK','YOUTUBE','EMAIL','BLOG','PAID_ADS','EVENTS','COMMUNITY'] as const;
export type PlanChannel=typeof PLAN_CHANNELS[number];
export interface PlanTarget{roleKey:PlanRoleKey;channel:PlanChannel;deliverable:string;cadence:PlanCadence;count:number;budgetMinor:number}
export interface PlanGoal{text:string;metric:string;target:string}
export interface PlanStrategy{title:string;detail:string}
export interface AnnualPlanInput{year:number;budgetMinor:number;currency:string;goals:PlanGoal[];strategies:PlanStrategy[];channels:PlanChannel[]}
export const MAX_PLAN_BUDGET_MINOR=2_000_000_000;
const PERIODS:Record<PlanCadence,number>={DAY:365,WEEK:52,MONTH:12,QUARTER:4,YEAR:1};
/** Deliverables a target creates in a full year (count × periods). */
export const targetsPerYear=(t:Pick<PlanTarget,'count'|'cadence'>)=>t.count*PERIODS[t.cadence];

// Template defaults the CMO edits. `weight` shares the budget; it is not a performance claim.
const TEMPLATE:Record<PlanChannel,{roleKey:PlanRoleKey;deliverable:string;cadence:PlanCadence;count:number;weight:number}>={
 FACEBOOK:{roleKey:'social-manager',deliverable:'POST',cadence:'DAY',count:1,weight:2},
 INSTAGRAM:{roleKey:'social-manager',deliverable:'POST',cadence:'DAY',count:1,weight:2},
 LINKEDIN:{roleKey:'social-manager',deliverable:'POST',cadence:'WEEK',count:3,weight:2},
 X:{roleKey:'social-manager',deliverable:'POST',cadence:'DAY',count:1,weight:1},
 TIKTOK:{roleKey:'content-creator',deliverable:'VIDEO',cadence:'WEEK',count:2,weight:3},
 YOUTUBE:{roleKey:'content-creator',deliverable:'VIDEO',cadence:'MONTH',count:2,weight:3},
 EMAIL:{roleKey:'marketing-manager',deliverable:'EMAIL_CAMPAIGN',cadence:'MONTH',count:2,weight:1},
 BLOG:{roleKey:'content-creator',deliverable:'ARTICLE',cadence:'MONTH',count:4,weight:1},
 PAID_ADS:{roleKey:'media-buyer',deliverable:'AD_CAMPAIGN',cadence:'MONTH',count:2,weight:6},
 EVENTS:{roleKey:'event-planner',deliverable:'EVENT',cadence:'QUARTER',count:1,weight:4},
 COMMUNITY:{roleKey:'community-manager',deliverable:'COMMUNITY_BATCH',cadence:'DAY',count:1,weight:1},
};
/** Deterministic draft: one target per chosen channel, budget shared by weight in whole minor units, remainder to the heaviest. */
export function draftAnnualPlanTargets(input:Pick<AnnualPlanInput,'budgetMinor'|'channels'>):PlanTarget[]{
 const channels=PLAN_CHANNELS.filter(c=>input.channels.includes(c));
 const total=channels.reduce((s,c)=>s+TEMPLATE[c].weight,0);
 if(!channels.length||total===0)return[];
 const rows=channels.map(c=>({c,t:TEMPLATE[c],share:Math.floor(input.budgetMinor*TEMPLATE[c].weight/total)}));
 const left=input.budgetMinor-rows.reduce((s,r)=>s+r.share,0);
 const heavy=rows.reduce((a,b)=>b.t.weight>a.t.weight?b:a);heavy.share+=left;
 return rows.map(r=>({roleKey:r.t.roleKey,channel:r.c,deliverable:r.t.deliverable,cadence:r.t.cadence,count:r.t.count,budgetMinor:r.share}));
}

export type ParseResult<T>={ok:true;value:T}|{ok:false;error:string};
const isObj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const oneOf=<T extends string>(list:readonly T[],v:unknown):v is T=>typeof v==='string'&&(list as readonly string[]).includes(v);
const intIn=(v:unknown,lo:number,hi:number):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=lo&&v<=hi;
const txt=(v:unknown,max:number)=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=max?v.trim():null;
export function parsePlanTargets(raw:unknown):ParseResult<PlanTarget[]>{
 if(!Array.isArray(raw)||raw.length<1||raw.length>60)return{ok:false,error:'A plan needs 1 to 60 targets'};
 const out:PlanTarget[]=[],seen=new Set<string>();
 for(const x of raw){
  if(!isObj(x)||Object.keys(x).some(k=>!['roleKey','channel','deliverable','cadence','count','budgetMinor'].includes(k)))return{ok:false,error:'Invalid target'};
  if(!oneOf(PLAN_ROLE_KEYS,x.roleKey))return{ok:false,error:'Unknown role for a target'};
  if(!oneOf(PLAN_CHANNELS,x.channel))return{ok:false,error:'Unknown channel for a target'};
  if(!oneOf(PLAN_CADENCES,x.cadence))return{ok:false,error:'Unknown cadence for a target'};
  const deliverable=txt(x.deliverable,40);
  if(!deliverable||!/^[A-Z][A-Z0-9_]*$/.test(deliverable))return{ok:false,error:'A deliverable is an upper-case word such as POST'};
  if(!intIn(x.count,1,1000))return{ok:false,error:'A target count is a whole number from 1 to 1000'};
  if(!intIn(x.budgetMinor,0,MAX_PLAN_BUDGET_MINOR))return{ok:false,error:'A target budget is zero or more'};
  const key=x.roleKey+'|'+x.channel+'|'+deliverable;
  if(seen.has(key))return{ok:false,error:'Duplicate target for the same role, channel and deliverable'};
  seen.add(key);out.push({roleKey:x.roleKey,channel:x.channel,deliverable,cadence:x.cadence,count:x.count,budgetMinor:x.budgetMinor});
 }
 return{ok:true,value:out};
}
export function parsePlanInput(raw:unknown):ParseResult<AnnualPlanInput>{
 if(!isObj(raw))return{ok:false,error:'Plan details required'};
 if(!intIn(raw.year,2020,2100))return{ok:false,error:'A plan year from 2020 to 2100 is required'};
 if(!intIn(raw.budgetMinor,0,MAX_PLAN_BUDGET_MINOR))return{ok:false,error:'A budget of zero or more is required'};
 const currency=typeof raw.currency==='string'&&/^[A-Z]{3}$/.test(raw.currency)?raw.currency:null;
 if(!currency)return{ok:false,error:'A three-letter currency is required'};
 if(!Array.isArray(raw.goals)||raw.goals.length>12||!Array.isArray(raw.strategies)||raw.strategies.length>12||!Array.isArray(raw.channels))return{ok:false,error:'Goals, strategies and channels are required lists'};
 const goals:PlanGoal[]=[],strategies:PlanStrategy[]=[];
 for(const g of raw.goals){const text=isObj(g)?txt(g.text,300):null,metric=isObj(g)?txt(g.metric,80):null,target=isObj(g)?txt(g.target,120):null;if(!text||!metric||!target)return{ok:false,error:'Each goal needs a statement, a metric and a target'};goals.push({text,metric,target});}
 for(const s of raw.strategies){const title=isObj(s)?txt(s.title,120):null,detail=isObj(s)?txt(s.detail,1500):null;if(!title||!detail)return{ok:false,error:'Each strategy needs a title and detail'};strategies.push({title,detail});}
 if(goals.length<1)return{ok:false,error:'Add at least one goal'};
 const channels=raw.channels.filter((c):c is PlanChannel=>oneOf(PLAN_CHANNELS,c));
 if(channels.length!==raw.channels.length||new Set(channels).size!==channels.length)return{ok:false,error:'Channels must be known and unique'};
 return{ok:true,value:{year:raw.year,budgetMinor:raw.budgetMinor,currency,goals,strategies,channels}};
}
export interface PlanSummary{allocatedMinor:number;unallocatedMinor:number;overBudget:boolean;byRole:{roleKey:PlanRoleKey;budgetMinor:number;deliverablesPerYear:number}[];byChannel:{channel:PlanChannel;budgetMinor:number;sharePct:number}[]}
/** What the CMO reviews: where the money goes and what each role must deliver. */
export function summarizePlan(budgetMinor:number,targets:readonly PlanTarget[]):PlanSummary{
 const allocated=targets.reduce((s,t)=>s+t.budgetMinor,0);
 const roles=new Map<PlanRoleKey,{budgetMinor:number;deliverablesPerYear:number}>();
 for(const t of targets){const r=roles.get(t.roleKey)??{budgetMinor:0,deliverablesPerYear:0};r.budgetMinor+=t.budgetMinor;r.deliverablesPerYear+=targetsPerYear(t);roles.set(t.roleKey,r);}
 return{allocatedMinor:allocated,unallocatedMinor:budgetMinor-allocated,overBudget:allocated>budgetMinor,
  byRole:PLAN_ROLE_KEYS.filter(k=>roles.has(k)).map(k=>({roleKey:k,...roles.get(k)!})),
  byChannel:targets.map(t=>({channel:t.channel,budgetMinor:t.budgetMinor,sharePct:allocated?Math.round(t.budgetMinor*1000/allocated)/10:0}))};
}

// WF115 — governed agent production: what one distributed target asks the drafting studio for.
export type ProductionKind='SOCIAL_POST'|'EMAIL'|'AD_COPY'|'BLOG_OUTLINE';
export interface ProductionRequest{kind:ProductionKind;channel:string;brief:string}
const PRODUCTION_MAP:Partial<Record<PlanChannel,{kind:ProductionKind;channel:string}>>={
 FACEBOOK:{kind:'SOCIAL_POST',channel:'FACEBOOK'},INSTAGRAM:{kind:'SOCIAL_POST',channel:'INSTAGRAM'},LINKEDIN:{kind:'SOCIAL_POST',channel:'LINKEDIN'},
 X:{kind:'SOCIAL_POST',channel:'X'},TIKTOK:{kind:'SOCIAL_POST',channel:'TIKTOK'},EMAIL:{kind:'EMAIL',channel:'EMAIL'},
 BLOG:{kind:'BLOG_OUTLINE',channel:'BLOG'},PAID_ADS:{kind:'AD_COPY',channel:'GOOGLE_ADS'}};
/** The studio request for one target, or null when no studio drafts that channel yet (video, events and community stay human-made). Goals and strategy are context only. */
export function productionRequestFor(target:Pick<PlanTarget,'channel'|'deliverable'>,goals:readonly PlanGoal[],strategies:readonly PlanStrategy[]):ProductionRequest|null{
 const m=PRODUCTION_MAP[target.channel];if(!m)return null;
 const goal=goals[0],strategy=strategies[0];
 const brief=[target.deliverable,goal?'Goal: '+goal.text+' ('+goal.metric+' '+goal.target+')':'',strategy?'Strategy: '+strategy.title+' — '+strategy.detail:''].filter(Boolean).join('. ').slice(0,1500);
 return{kind:m.kind,channel:m.channel,brief};
}
// WF114: an approved plan's targets become each role holder's "my targets". Read model only: no tasks are created per occurrence.
/** Channels whose output exists as content drafts today. Other channels are shown without progress rather than with a made-up number. */
export const MEASURABLE_CHANNELS:readonly PlanChannel[]=['FACEBOOK','INSTAGRAM','LINKEDIN','X','TIKTOK','YOUTUBE','EMAIL','BLOG'];
/** UTC bounds [start, end) of the period that contains `now`. Weeks start on Monday. */
export function periodBounds(cadence:PlanCadence,now:Date):{start:Date;end:Date}{
 const y=now.getUTCFullYear(),m=now.getUTCMonth(),d=now.getUTCDate();
 if(cadence==='DAY')return{start:new Date(Date.UTC(y,m,d)),end:new Date(Date.UTC(y,m,d+1))};
 if(cadence==='WEEK'){const back=(now.getUTCDay()+6)%7;return{start:new Date(Date.UTC(y,m,d-back)),end:new Date(Date.UTC(y,m,d-back+7))};}
 if(cadence==='MONTH')return{start:new Date(Date.UTC(y,m,1)),end:new Date(Date.UTC(y,m+1,1))};
 if(cadence==='QUARTER'){const q=Math.floor(m/3)*3;return{start:new Date(Date.UTC(y,q,1)),end:new Date(Date.UTC(y,q+3,1))};}
 return{start:new Date(Date.UTC(y,0,1)),end:new Date(Date.UTC(y+1,0,1))};
}
export interface TargetProgress{target:PlanTarget;periodStart:string;periodEnd:string;required:number;measured:boolean;
 drafted:number|null;approved:number|null;remaining:number|null;paceNeeded:number;onTrack:boolean|null}
/** Progress of one target in the current period. `counts` is null when the channel has no measurable output. */
export function targetProgress(target:PlanTarget,counts:{drafted:number;approved:number}|null,now:Date):TargetProgress{
 const{start,end}=periodBounds(target.cadence,now),elapsed=(now.getTime()-start.getTime())/(end.getTime()-start.getTime());
 const paceNeeded=Math.min(target.count,Math.ceil(target.count*Math.max(0,Math.min(1,elapsed))));
 const base={target,periodStart:start.toISOString(),periodEnd:end.toISOString(),required:target.count,paceNeeded};
 if(!counts||!MEASURABLE_CHANNELS.includes(target.channel))return{...base,measured:false,drafted:null,approved:null,remaining:null,onTrack:null};
 return{...base,measured:true,drafted:counts.drafted,approved:counts.approved,remaining:Math.max(0,target.count-counts.approved),onTrack:counts.drafted>=paceNeeded};
}
/** Targets a role holder sees: their own role's. Managers who see the whole plan pass `all`. */
export const targetsForRole=(targets:readonly PlanTarget[],roleKey:string|null,all:boolean)=>targets.filter(t=>all||(roleKey!==null&&t.roleKey===roleKey));
