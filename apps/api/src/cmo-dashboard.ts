// Blueprint: WF97
import {spendLines,type RevenueRow,type SpendFigure} from './revenue-brief.js';

/** v2.8 Part XIV WF97 CMO command dashboard: pure aggregation. Currencies are never converted or summed across. */
export type ReviewState='APPROVED'|'COMMITTED'|'REVIEWED'|'UNREVIEWED'|'RECORDED'|'PENDING'|'ESTIMATED'|'VERIFIED'|'NOT_AVAILABLE';
export interface Figure<T>{value:T;source:string;reviewState:ReviewState;simulated:boolean;note?:string}
export const fig=<T>(value:T,source:string,reviewState:ReviewState,simulated:boolean,note?:string):Figure<T>=>note===undefined?{value,source,reviewState,simulated}:{value,source,reviewState,simulated,note};

export interface PlanLineInput{currency:string;plannedMinor:number}
export interface StrategyInput{currency:string;budgetCapMinor:number|null;tactics:{budgetMinor:number}[]}
export interface CommitmentInput{currency:string;dailyMinor:number;startsAt:Date;endsAt:Date;mode:string|null}
export interface BudgetRow{currency:string;
 approvedPlanMinor:Figure<number>;strategyPlannedMinor:Figure<number>;strategyCapMinor:Figure<number|null>;
 committedMinor:Figure<number>;committedSimulatedMinor:Figure<number>;
 actualReviewedMicros:Figure<string>;actualUnreviewedMicros:Figure<string>;actualSimulatedMicros:Figure<string>;
 /** Same-currency figures in major units for the bar chart only (never across currencies). */
 bars:{plan:number;committed:number;actualReviewed:number;actualUnreviewed:number};labels:string[]}

const DAY=86400000;
/** Minor-unit exponent from the platform's ISO 4217 data (JPY 0, USD 2, KWD 3). */
export function currencyExponent(currency:string){
 try{return new Intl.NumberFormat('en',{style:'currency',currency}).resolvedOptions().maximumFractionDigits??2;}catch{return 2;}
}
export const minorToMajor=(minor:number,currency:string)=>minor/10**currencyExponent(currency);
/** Spend observations are micros of the major unit, whatever the currency. */
export const microsToMajor=(micros:string|bigint)=>Number(BigInt(micros))/1e6;
/** Whole flight days of an ad launch (inclusive start, exclusive end, minimum 1). */
export const flightDays=(s:Date,e:Date)=>Math.max(1,Math.ceil((e.getTime()-s.getTime())/DAY));

export function budgetByCurrency(input:{plan:readonly PlanLineInput[];strategies:readonly StrategyInput[];commitments:readonly CommitmentInput[];spend:readonly SpendFigure[]}):BudgetRow[]{
 const cur=new Set<string>([...input.plan.map(p=>p.currency),...input.strategies.map(s=>s.currency),...input.commitments.map(c=>c.currency),...input.spend.map(s=>s.currency)]);
 const lines=spendLines(input.spend);
 return [...cur].sort().map(currency=>{
  const plan=input.plan.filter(p=>p.currency===currency).reduce((t,p)=>t+p.plannedMinor,0);
  const strat=input.strategies.filter(s=>s.currency===currency);
  const stratPlanned=strat.reduce((t,s)=>t+s.tactics.reduce((u,x)=>u+x.budgetMinor,0),0);
  const caps=strat.map(s=>s.budgetCapMinor).filter((c):c is number=>c!==null);
  const commits=input.commitments.filter(c=>c.currency===currency);
  const commitOf=(live:boolean)=>commits.filter(c=>(c.mode==='LIVE')===live).reduce((t,c)=>t+c.dailyMinor*flightDays(c.startsAt,c.endsAt),0);
  const sumMicros=(f:(l:typeof lines[number])=>boolean)=>lines.filter(l=>l.currency===currency&&f(l)).reduce((t,l)=>t+BigInt(l.micros),0n);
  const reviewed=sumMicros(l=>l.reviewed&&!l.simulated),unreviewed=sumMicros(l=>!l.reviewed&&!l.simulated),simulated=sumMicros(l=>l.simulated);
  const committed=commitOf(true),committedSim=commitOf(false);
  const labels:string[]=[];
  if(unreviewed>0n)labels.push('UNREVIEWED_SPEND');if(simulated>0n||committedSim>0)labels.push('SIMULATED_FIGURES');
  if(plan>0&&reviewed>0n&&microsToMajor(reviewed)>minorToMajor(plan,currency))labels.push('ACTUAL_OVER_PLAN');
  if(plan>0&&committed>plan)labels.push('COMMITTED_OVER_PLAN');
  return{currency,
   approvedPlanMinor:fig(plan,'PlanningService: MarketingPlanLine (APPROVED)','APPROVED',false),
   strategyPlannedMinor:fig(stratPlanned,'CampaignStrategyService: approved strategy tactics','APPROVED',false),
   strategyCapMinor:fig(caps.length?caps.reduce((a,b)=>a+b,0):null,'CampaignStrategyService: approved strategy budgetCapMinor','APPROVED',false),
   committedMinor:fig(committed,'AdsLaunchService: live ad launches (daily budget x flight days)','COMMITTED',false),
   committedSimulatedMinor:fig(committedSim,'AdsLaunchService: approved / simulated ad launches','COMMITTED',true,'Simulation mode: no money committed with a provider'),
   actualReviewedMicros:fig(reviewed.toString(),'MarketingMetricObservation spend_micros','REVIEWED',false),
   actualUnreviewedMicros:fig(unreviewed.toString(),'MarketingMetricObservation spend_micros','UNREVIEWED',false,'Provider-observed, not yet reviewed'),
   actualSimulatedMicros:fig(simulated.toString(),'MarketingMetricObservation spend_micros (synthetic source)','RECORDED',true),
   bars:{plan:minorToMajor(plan,currency),committed:minorToMajor(committed+committedSim,currency),actualReviewed:microsToMajor(reviewed),actualUnreviewed:microsToMajor(unreviewed+simulated)},labels};
 });
}

export interface ChannelRow{channel:string;publications:number;visits:number;leads:number;simulatedLeads:number;qualified:number;opportunities:number;customers:number}
/** Results by channel from WF95 SOURCE rows (each lead counted once per source row) plus publications by channel. */
export function channelResults(rows:readonly RevenueRow[],publications:readonly {channel:string|null}[]):ChannelRow[]{
 const m=new Map<string,ChannelRow>();
 const get=(c:string)=>{let r=m.get(c);if(!r){r={channel:c,publications:0,visits:0,leads:0,simulatedLeads:0,qualified:0,opportunities:0,customers:0};m.set(c,r);}return r;};
 for(const r of rows)if(r.level==='SOURCE'){const x=get(r.channel||'unspecified');x.visits+=r.visits;x.leads+=r.leads;x.simulatedLeads+=r.simulatedLeads;x.qualified+=r.qualified;x.opportunities+=r.opportunities;x.customers+=r.customers;}
 for(const p of publications)get(p.channel||'unspecified').publications++;
 return [...m.values()].sort((a,b)=>b.leads-a.leads||a.channel.localeCompare(b.channel));
}

const QUALIFIED=new Set(['MQL','SAL','SQL','OPPORTUNITY','WON']),OPP=new Set(['OPPORTUNITY','WON']);
/** Weekly lead / pipeline trend over [from,to] (UTC days, week buckets start at `from`). */
export function leadTrend(leads:readonly {createdAt:Date;stage:string}[],from:string,to:string){
 const start=Date.parse(from),end=Date.parse(to)+DAY,weeks=Math.max(1,Math.ceil((end-start)/(7*DAY)));
 const out=Array.from({length:weeks},(_,i)=>({weekStart:new Date(start+i*7*DAY).toISOString().slice(0,10),leads:0,qualified:0,opportunities:0,customers:0}));
 for(const l of leads){const t=l.createdAt.getTime();if(t<start||t>=end)continue;const w=out[Math.floor((t-start)/(7*DAY))]!;
  w.leads++;if(QUALIFIED.has(l.stage))w.qualified++;if(OPP.has(l.stage))w.opportunities++;if(l.stage==='WON')w.customers++;}
 return out;
}

export const AGE_BANDS=['Under 24h','1–3 days','Over 3 days'] as const;
export function ageBand(createdAt:Date,now:Date){const h=(now.getTime()-createdAt.getTime())/3600000;return h<24?AGE_BANDS[0]:h<=72?AGE_BANDS[1]:AGE_BANDS[2];}
/** Approvals waiting by type × age band, from the universal approvals inbox rows. */
export function approvalAging(items:readonly {objectType:string;createdAt:Date|string;workspacePath?:string|null;canVote?:boolean;canDecideInWorkspace?:boolean}[],now:Date){
 const m=new Map<string,{objectType:string;workspacePath:string|null;total:number;actionableByMe:number;oldestHours:number;bands:Record<string,number>}>();
 for(const i of items){
  const created=new Date(i.createdAt);let r=m.get(i.objectType);
  if(!r){r={objectType:i.objectType,workspacePath:i.workspacePath??null,total:0,actionableByMe:0,oldestHours:0,bands:Object.fromEntries(AGE_BANDS.map(b=>[b,0]))};m.set(i.objectType,r);}
  r.total++;r.bands[ageBand(created,now)]!++;if(i.canVote||i.canDecideInWorkspace)r.actionableByMe++;
  r.oldestHours=Math.max(r.oldestHours,Math.floor((now.getTime()-created.getTime())/3600000));
 }
 return [...m.values()].sort((a,b)=>b.oldestHours-a.oldestHours||a.objectType.localeCompare(b.objectType));
}
// Blueprint: E26/WF63 (Part XV) brain quality — how people received AI output.
export interface DraftOutcomeInput{source:string;status:string;edited:boolean}
export interface AiQuality{drafts:{source:string;total:number;keptAsWritten:number;edited:number;discarded:number;inProgress:number;acceptanceRate:number|null}[];
 runs:{completed:number;needsPerson:number;failed:number;other:number;successRate:number|null}}
/** Accepted = kept as written or edited and not discarded; rate over finished items only. Pure. */
export function aiQuality(drafts:readonly DraftOutcomeInput[],runs:readonly {status:string;count:number}[]):AiQuality{
 const by=new Map<string,AiQuality['drafts'][number]>();
 for(const d of drafts){
  const r=by.get(d.source)??{source:d.source,total:0,keptAsWritten:0,edited:0,discarded:0,inProgress:0,acceptanceRate:null};
  r.total++;
  if(d.status==='ARCHIVED')r.discarded++;else if(d.edited)r.edited++;else if(d.status==='DRAFT')r.inProgress++;else r.keptAsWritten++;
  by.set(d.source,r);
 }
 const rows=[...by.values()].map(r=>{const done=r.keptAsWritten+r.edited+r.discarded;return{...r,acceptanceRate:done?Math.round((r.keptAsWritten+r.edited)/done*100):null};})
  .sort((a,b)=>a.source.localeCompare(b.source));
 const n=(s:string[])=>runs.filter(r=>s.includes(r.status)).reduce((t,r)=>t+r.count,0);
 const completed=n(['COMPLETED']),needsPerson=n(['REVIEW_REQUIRED','NEEDS_INTERVENTION']),failed=n(['FAILED','CANCELLED']);
 const other=runs.reduce((t,r)=>t+r.count,0)-completed-needsPerson-failed;
 return{drafts:rows,runs:{completed,needsPerson,failed,other,successRate:completed+needsPerson+failed?Math.round(completed/(completed+needsPerson+failed)*100):null}};
}

/** Part XV (WF75/WF97): compact rows for the scheduled internal CMO summary report. Pure; currencies never summed. */
export interface CmoSummaryInput{plan:{currency:string;plannedMinor:number}[]|null;spend:{currency:string;micros:bigint;reviewed:boolean;simulated:boolean}[]|null;
 leads:{real:number;simulated:number;qualified:number}|null;approvals:{pending:number;oldestDays:number|null};campaigns:{status:string;count:number}[];
 drafts:{total:number;keptAsWritten:number;edited:number;discarded:number};attributionLabel:string|null}
type SummaryRow={area:string;figure:string;value:string;source:string;state:string};
const minorText=(m:number,c:string)=>minorToMajor(m,c).toFixed(currencyExponent(c)),microText=(m:bigint,c:string)=>microsToMajor(m).toFixed(currencyExponent(c));
export function cmoSummaryRows(i:CmoSummaryInput):SummaryRow[]{
 const rows:SummaryRow[]=[];
 if(i.plan&&i.spend){
  const cur=[...new Set([...i.plan.map(p=>p.currency),...i.spend.map(s=>s.currency)])].sort();
  for(const c of cur){
   rows.push({area:'Budget',figure:'Approved plan ('+c+')',value:minorText(i.plan.filter(p=>p.currency===c).reduce((t,p)=>t+p.plannedMinor,0),c),source:'MarketingPlanLine (APPROVED)',state:'APPROVED'});
   const sum=(f:(s:NonNullable<CmoSummaryInput['spend']>[number])=>boolean)=>i.spend!.filter(s=>s.currency===c&&f(s)).reduce((t,s)=>t+s.micros,0n);
   rows.push({area:'Budget',figure:'Reviewed spend ('+c+')',value:microText(sum(s=>s.reviewed&&!s.simulated),c),source:'spend_micros observations',state:'REVIEWED'});
   const unrev=sum(s=>!s.reviewed||s.simulated);
   if(unrev>0n)rows.push({area:'Budget',figure:'Unreviewed or simulated spend ('+c+')',value:microText(unrev,c),source:'spend_micros observations',state:'NOT_REVIEWED'});
  }
 }
 if(i.leads){
  const st=i.attributionLabel?'RECORDED ('+i.attributionLabel+')':'RECORDED';
  rows.push({area:'Leads',figure:'Real leads',value:String(i.leads.real),source:'MarketingLeadCapture',state:st},
   {area:'Leads',figure:'Qualified leads',value:String(i.leads.qualified),source:'MarketingLeadRecord stage',state:st});
  if(i.leads.simulated)rows.push({area:'Leads',figure:'Simulated leads (not real)',value:String(i.leads.simulated),source:'MarketingLeadCapture',state:'SIMULATED'});
 }
 rows.push({area:'Approvals',figure:'Waiting for a decision',value:String(i.approvals.pending),source:'ApprovalService',state:'PENDING'});
 if(i.approvals.oldestDays!==null)rows.push({area:'Approvals',figure:'Oldest waiting (days)',value:String(i.approvals.oldestDays),source:'ApprovalService',state:'PENDING'});
 for(const c of [...i.campaigns].sort((a,b)=>a.status.localeCompare(b.status)))rows.push({area:'Campaigns',figure:'Campaigns '+c.status.toLowerCase().replace(/_/g,' '),value:String(c.count),source:'CampaignService',state:'RECORDED'});
 rows.push({area:'AI quality',figure:'AI drafts kept as written / edited / discarded',value:i.drafts.keptAsWritten+' / '+i.drafts.edited+' / '+i.drafts.discarded+' of '+i.drafts.total,source:'ContentDraft + VoiceEditEvidence',state:'RECORDED'});
 return rows;
}
