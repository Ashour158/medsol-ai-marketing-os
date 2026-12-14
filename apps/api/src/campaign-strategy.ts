import {mediaBreakdown,validateMediaFlights,type MediaFlight} from './media-flight-planning.js';
import {formatMinorAmount} from './budget-allocation.js';
import {BadRequestException} from '@nestjs/common';
/**
 * Close-out round 2 (E06): the full campaign strategy plan, a versioned and independently approved document per campaign.
 * Program -> campaign -> tactic hierarchy, audiences and messages, a media plan derived from tactic budgets, KPI targets,
 * scenarios with assumptions, and a decision register. Pure validation and summary; storage and approval belong to the
 * governed-profile owner (kind CAMPAIGN_STRATEGY, scope = campaign id). Budgets here are plans, not spend.
 */
export const STRATEGY_CHANNELS=['SOCIAL','EMAIL','WEB','SEARCH','DISPLAY','VIDEO','EVENTS','FIELD','PR','PARTNER','PRINT','OTHER'] as const;
export const SCENARIO_KINDS=['BASE','UPSIDE','DOWNSIDE'] as const;
export type Tactic={id:string;name:string;channel:typeof STRATEGY_CHANNELS[number];objective:string;startDate:string;endDate:string;budgetMinor:number;
 kpi:{name:string;target:number;unit:string;basis?:{method:string;assumption:string}};mediaFlights?:MediaFlight[]};
export type CampaignStrategy={program:string;positioning:string;currency:string;budgetCapMinor:number|null;
 /** Part XVII (XVII.3): how the budget was decided, so a later review can ask what changed. Optional: plans saved
  * before this field existed still validate. `allocation` is UNPLANNABLE when the allocator refused the objective. */
 method?:{allocation:string;version:string;source:'DETERMINISTIC'|'MODEL';assumptions:readonly string[];confidence:string};
 audiences:{name:string;insight:string}[];keyMessages:{message:string;proofPoint:string|null}[];tactics:Tactic[];
 scenarios:{kind:typeof SCENARIO_KINDS[number];assumptions:string[];expectedOutcome:string;probability:number}[];
 decisions:{id:string;question:string;options:string[];chosen:string;rationale:string;decidedOn:string}[];risks:string[]};

const obj=(v:unknown,label:string)=>{if(!v||typeof v!=='object'||Array.isArray(v))throw new BadRequestException(label+' must be an object');return v as Record<string,unknown>;};
const only=(o:Record<string,unknown>,keys:readonly string[],label:string)=>{const bad=Object.keys(o).filter(k=>!keys.includes(k));if(bad.length)throw new BadRequestException(label+': unknown field(s) '+bad.join(', '));};
const txt=(v:unknown,label:string,min:number,max:number)=>{if(typeof v!=='string'||v.trim().length<min||v.length>max)throw new BadRequestException(label+': '+min+'-'+max+' characters');return v.trim();};
const list=<T>(v:unknown,label:string,min:number,max:number,f:(x:unknown,i:number)=>T)=>{if(!Array.isArray(v)||v.length<min||v.length>max)throw new BadRequestException(label+': '+min+'-'+max+' items');return v.map(f);};
const day=(v:unknown,label:string)=>{if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||Number.isNaN(Date.parse(v+'T00:00:00Z')))throw new BadRequestException(label+': a date YYYY-MM-DD');return v;};
const SLUG=/^[a-z0-9][a-z0-9-]{1,39}$/;

export function validateCampaignStrategy(raw:unknown):CampaignStrategy{
 const s=obj(raw,'strategy');
 only(s,['program','positioning','currency','budgetCapMinor','method','audiences','keyMessages','tactics','scenarios','decisions','risks'],'strategy');
 const currency=typeof s.currency==='string'&&/^[A-Z]{3}$/.test(s.currency)?s.currency:(()=>{throw new BadRequestException('strategy.currency: ISO code such as EGP');})();
 const cap=s.budgetCapMinor===undefined||s.budgetCapMinor===null?null:s.budgetCapMinor;
 if(cap!==null&&(!Number.isSafeInteger(cap)||(cap as number)<0))throw new BadRequestException('strategy.budgetCapMinor: whole minor units, 0 or more');
 const method=s.method===undefined?undefined:(()=>{const m=obj(s.method,'strategy.method');only(m,['allocation','version','source','assumptions','confidence'],'strategy.method');
  if(m.source!=='DETERMINISTIC'&&m.source!=='MODEL')throw new BadRequestException('strategy.method.source: DETERMINISTIC or MODEL');
  return{allocation:txt(m.allocation,'strategy.method.allocation',2,64),version:txt(m.version,'strategy.method.version',1,32),source:m.source as 'DETERMINISTIC'|'MODEL',
   assumptions:list(m.assumptions,'strategy.method.assumptions',0,12,(a,i)=>txt(a,'strategy.method.assumptions['+i+']',3,300)),confidence:txt(m.confidence,'strategy.method.confidence',2,20)};})();
 const tactics=list(s.tactics,'strategy.tactics',1,30,(x,i)=>{const t=obj(x,'tactics['+i+']');only(t,['id','name','channel','objective','startDate','endDate','budgetMinor','kpi','mediaFlights'],'tactics['+i+']');
  const id=typeof t.id==='string'&&SLUG.test(t.id)?t.id:(()=>{throw new BadRequestException('tactics['+i+'].id: lowercase slug');})();
  if(!(STRATEGY_CHANNELS as readonly string[]).includes(t.channel as string))throw new BadRequestException('tactics['+i+'].channel: one of '+STRATEGY_CHANNELS.join(', '));
  const startDate=day(t.startDate,'tactics['+i+'].startDate'),endDate=day(t.endDate,'tactics['+i+'].endDate');
  if(endDate<startDate)throw new BadRequestException('tactics['+i+']: endDate is before startDate');
  if(!Number.isSafeInteger(t.budgetMinor)||(t.budgetMinor as number)<0)throw new BadRequestException('tactics['+i+'].budgetMinor: whole minor units');
  const k=obj(t.kpi,'tactics['+i+'].kpi');only(k,['name','target','unit','basis'],'tactics['+i+'].kpi');
  if(typeof k.target!=='number'||!Number.isFinite(k.target)||k.target<0)throw new BadRequestException('tactics['+i+'].kpi.target: a number, 0 or more');
  const basis=k.basis===undefined?undefined:(()=>{const b=obj(k.basis,'tactics['+i+'].kpi.basis');only(b,['method','assumption'],'tactics['+i+'].kpi.basis');
   return{method:txt(b.method,'tactics['+i+'].kpi.basis.method',2,64),assumption:txt(b.assumption,'tactics['+i+'].kpi.basis.assumption',3,300)};})();
  const budgetMinor=t.budgetMinor as number;
  return{id,name:txt(t.name,'tactics['+i+'].name',2,120),channel:t.channel as Tactic['channel'],objective:txt(t.objective,'tactics['+i+'].objective',5,300),startDate,endDate,
   budgetMinor,...(t.mediaFlights===undefined?{}:{mediaFlights:validateMediaFlights(t.mediaFlights,{startDate,endDate,budgetMinor})}),
   kpi:{name:txt(k.name,'tactics['+i+'].kpi.name',2,80),target:k.target,unit:txt(k.unit,'tactics['+i+'].kpi.unit',1,20),...(basis===undefined?{}:{basis})}};});
 if(new Set(tactics.map(t=>t.id)).size!==tactics.length)throw new BadRequestException('strategy.tactics: ids must be unique');
 const scenarios=list(s.scenarios,'strategy.scenarios',1,3,(x,i)=>{const c=obj(x,'scenarios['+i+']');only(c,['kind','assumptions','expectedOutcome','probability'],'scenarios['+i+']');
  if(!(SCENARIO_KINDS as readonly string[]).includes(c.kind as string))throw new BadRequestException('scenarios['+i+'].kind: BASE, UPSIDE or DOWNSIDE');
  if(typeof c.probability!=='number'||c.probability<0||c.probability>1)throw new BadRequestException('scenarios['+i+'].probability: 0 to 1');
  return{kind:c.kind as CampaignStrategy['scenarios'][number]['kind'],assumptions:list(c.assumptions,'scenarios['+i+'].assumptions',1,10,(a,j)=>txt(a,'scenarios['+i+'].assumptions['+j+']',3,300)),
   expectedOutcome:txt(c.expectedOutcome,'scenarios['+i+'].expectedOutcome',5,500),probability:c.probability};});
 if(new Set(scenarios.map(x=>x.kind)).size!==scenarios.length)throw new BadRequestException('strategy.scenarios: one of each kind at most');
 if(!scenarios.some(x=>x.kind==='BASE'))throw new BadRequestException('strategy.scenarios: a BASE scenario is required');
 if(scenarios.reduce((t,x)=>t+x.probability,0)>1.0001)throw new BadRequestException('strategy.scenarios: probabilities add up to more than 1');
 const decisions=s.decisions===undefined?[]:list(s.decisions,'strategy.decisions',0,30,(x,i)=>{const d=obj(x,'decisions['+i+']');only(d,['id','question','options','chosen','rationale','decidedOn'],'decisions['+i+']');
  const options=list(d.options,'decisions['+i+'].options',2,6,(o,j)=>txt(o,'decisions['+i+'].options['+j+']',2,200));
  const chosen=txt(d.chosen,'decisions['+i+'].chosen',2,200);
  if(!options.includes(chosen))throw new BadRequestException('decisions['+i+'].chosen must be one of its options');
  const id=typeof d.id==='string'&&SLUG.test(d.id)?d.id:(()=>{throw new BadRequestException('decisions['+i+'].id: lowercase slug');})();
  return{id,question:txt(d.question,'decisions['+i+'].question',5,300),options,chosen,rationale:txt(d.rationale,'decisions['+i+'].rationale',10,1000),decidedOn:day(d.decidedOn,'decisions['+i+'].decidedOn')};});
 if(new Set(decisions.map(d=>d.id)).size!==decisions.length)throw new BadRequestException('strategy.decisions: ids must be unique');
 return{program:txt(s.program,'strategy.program',2,120),positioning:txt(s.positioning,'strategy.positioning',10,1000),currency,budgetCapMinor:cap as number|null,
  ...(method===undefined?{}:{method}),
  audiences:list(s.audiences,'strategy.audiences',1,8,(x,i)=>{const a=obj(x,'audiences['+i+']');only(a,['name','insight'],'audiences['+i+']');
   return{name:txt(a.name,'audiences['+i+'].name',2,120),insight:txt(a.insight,'audiences['+i+'].insight',5,500)};}),
  keyMessages:list(s.keyMessages,'strategy.keyMessages',1,10,(x,i)=>{const m=obj(x,'keyMessages['+i+']');only(m,['message','proofPoint'],'keyMessages['+i+']');
   return{message:txt(m.message,'keyMessages['+i+'].message',5,300),proofPoint:m.proofPoint===undefined||m.proofPoint===null||m.proofPoint===''?null:txt(m.proofPoint,'keyMessages['+i+'].proofPoint',3,300)};}),
  tactics,scenarios,decisions,risks:s.risks===undefined?[]:list(s.risks,'strategy.risks',0,15,(r,i)=>txt(r,'risks['+i+']',5,300))};
}

/** Media plan and readiness derived from the plan (never stored separately, so it cannot drift). */
export function strategySummary(s:CampaignStrategy,asOf=new Date()){
 const byChannel=Object.fromEntries(STRATEGY_CHANNELS.map(c=>[c,s.tactics.filter(t=>t.channel===c).reduce((t,x)=>t+x.budgetMinor,0)]).filter(([,v])=>(v as number)>0));
 const total=s.tactics.reduce((t,x)=>t+x.budgetMinor,0);
 const window={start:s.tactics.map(t=>t.startDate).sort()[0]!,end:s.tactics.map(t=>t.endDate).sort().at(-1)!};
 const unset=s.tactics.filter(t=>t.kpi.target<=0),unplannable=s.method?.source==='DETERMINISTIC'&&s.method.allocation==='UNPLANNABLE';
 const checks=[
  {id:'BUDGET_WITHIN_CAP',ok:s.budgetCapMinor===null||total<=s.budgetCapMinor,detail:s.budgetCapMinor===null?'No cap set':'Planned '+formatMinorAmount(total,s.currency)+' of '+formatMinorAmount(s.budgetCapMinor,s.currency)},
  {id:'MESSAGES_HAVE_PROOF',ok:s.keyMessages.every(m=>m.proofPoint!==null),detail:s.keyMessages.filter(m=>m.proofPoint===null).length+' message(s) without a proof point'},
  {id:'DOWNSIDE_CONSIDERED',ok:s.scenarios.some(x=>x.kind==='DOWNSIDE'),detail:'A downside scenario makes the risk explicit'},
  {id:'KEY_DECISIONS_RECORDED',ok:s.decisions.length>0,detail:s.decisions.length+' decision(s) in the register'},
  {id:'KPI_TARGETS_SET',ok:unset.length===0,detail:unset.length?unset.length+' of '+s.tactics.length+' tactics have no KPI target yet':'Every tactic has a KPI target'},
  {id:'OBJECTIVE_MEASURABLE',ok:!unplannable,detail:unplannable?'The objective names no measurable outcome, so the plan cannot be reviewed until it does':'The objective names a measurable outcome'},
 ];
 return{totalBudgetMinor:total,currency:s.currency,mediaPlan:byChannel,window,tactics:s.tactics.length,
  kpis:s.tactics.map(t=>({tactic:t.id,name:t.kpi.name,target:t.kpi.target,unit:t.kpi.unit})),
  mediaBreakdown:mediaBreakdown(s.tactics,asOf),checks,readyForReview:checks.every(c=>c.ok),plannedOnly:true as const,externalEffectsAuthorized:false as const};
}
