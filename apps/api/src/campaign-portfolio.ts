import {brandWhere,type BrandScope} from './brand-access.js';
import type {Prisma} from '@prisma/client';
import {CAMPAIGN_TRANSITIONS} from '@medsol/domain';
import {approvalReturned,gatesFor,NEXT_ACTION,strategyRequiredIn,type CampaignFacts} from './campaign-phase.js';
/**
 * E06/WF65 portfolio view: one read for the whole campaign board. Each campaign's phase (next action, gated moves),
 * its approved budget against committed and invoiced spend, and descriptive results from reviewed observations only.
 * Results are reported figures, not attribution: no currency conversion, no causal ROI, NO_DATA is never shown as zero.
 */
export type Money={currency:string;plannedMinor:number;committedMinor:number;actualMinor:number}|{currency:'MIXED'}|null;
export type Results={leads:string|null;spendMicros:string|null;revenueMicros:string|null;currency:string|null;
 returnOnSpend:number|null;spendMicrosPerLead:string|null;status:'NO_DATA'|'REPORTED'|'MIXED_CURRENCY'};
export interface PortfolioInput{
 campaigns:{id:string;status:string;version:number}[];
 facts:Map<string,CampaignFacts>;
 planLines:{id:string;campaignId:string|null;currency:string;plannedMinor:number}[];
 purchases:{planLineId:string;committedMinor:number;actualMinor:number}[];
 metrics:{campaignId:string;metricKey:string;currency:string|null;value:bigint}[];
}
const empty:CampaignFacts={strategyApproved:false,planLines:0,kpiTargets:0,copyVariants:0,approvedCopy:0,publications:0,reviewedResults:0,closeoutAccepted:false,approvalRejected:false};

export function moneyFor(lines:PortfolioInput['planLines'],purchases:PortfolioInput['purchases']):Money{
 if(!lines.length)return null;
 const currencies=new Set(lines.map(l=>l.currency));
 if(currencies.size>1)return{currency:'MIXED'};
 const ids=new Set(lines.map(l=>l.id)),mine=purchases.filter(p=>ids.has(p.planLineId));
 const sum=(xs:number[])=>xs.reduce((a,b)=>a+b,0);
 return{currency:lines[0]!.currency,plannedMinor:sum(lines.map(l=>l.plannedMinor)),
  committedMinor:sum(mine.map(p=>p.committedMinor)),actualMinor:sum(mine.map(p=>p.actualMinor))};
}
export function resultsFor(rows:PortfolioInput['metrics']):Results{
 const total=(k:string)=>{const xs=rows.filter(r=>r.metricKey===k);return xs.length?xs.reduce((a,r)=>a+r.value,0n):null;};
 const leads=total('leads'),spend=total('spend_micros'),revenue=total('reported_revenue_micros');
 const money=rows.filter(r=>r.metricKey==='spend_micros'||r.metricKey==='reported_revenue_micros');
 const currencies=new Set(money.map(r=>r.currency??''));
 const mixed=currencies.size>1;
 const status=!rows.length?'NO_DATA':mixed?'MIXED_CURRENCY':'REPORTED';
 // Never add amounts across currencies: a mixed-currency result has no combined spend or revenue (see the per-currency breakdown).
 return{leads:leads?.toString()??null,spendMicros:mixed?null:spend?.toString()??null,revenueMicros:mixed?null:revenue?.toString()??null,
  currency:!mixed&&money.length?(money[0]!.currency??null):null,
  // Reported revenue per unit of reported spend, same currency only; two decimals without float overflow.
  returnOnSpend:!mixed&&spend!==null&&spend>0n&&revenue!==null?Number(revenue*100n/spend)/100:null,
  spendMicrosPerLead:!mixed&&spend!==null&&leads!==null&&leads>0n?(spend/leads).toString():null,status};
}
function currencies<T extends {currency:string|null}>(rows:readonly T[]){
 return [...new Set(rows.map(row=>row.currency).filter((currency):currency is string=>!!currency))].sort();
}
export function budgetBreakdown(lines:PortfolioInput['planLines'],purchases:PortfolioInput['purchases']){
 return currencies(lines).flatMap(currency=>{
  const budget=moneyFor(lines.filter(line=>line.currency===currency),purchases);
  return budget&&'plannedMinor' in budget?[budget]:[];
 });
}
/**
 * Totals per currency. The return ratio uses only campaigns that report both spend and revenue in that currency (a matched
 * cohort), so revenue from one campaign is never divided by spend from another; with no such campaign it is unavailable.
 */
export function resultsBreakdown(rows:PortfolioInput['metrics']){
 const moneyRows=rows.filter(metric=>metric.metricKey==='spend_micros'||metric.metricKey==='reported_revenue_micros');
 return currencies(moneyRows).map(currency=>{
  const inCurrency=moneyRows.filter(metric=>metric.currency===currency);
  const totals=resultsFor(inCurrency);
  const byCampaign=new Map<string,{spend:bigint;revenue:bigint;hasSpend:boolean;hasRevenue:boolean}>();
  for(const m of inCurrency){const c=byCampaign.get(m.campaignId)??{spend:0n,revenue:0n,hasSpend:false,hasRevenue:false};
   if(m.metricKey==='spend_micros'){c.spend+=m.value;c.hasSpend=true;}else{c.revenue+=m.value;c.hasRevenue=true;}byCampaign.set(m.campaignId,c);}
  const matched=[...byCampaign.values()].filter(c=>c.hasSpend&&c.hasRevenue&&c.spend>0n);
  const spend=matched.reduce((a,c)=>a+c.spend,0n),revenue=matched.reduce((a,c)=>a+c.revenue,0n);
  return {currency,spendMicros:totals.spendMicros,revenueMicros:totals.revenueMicros,
   returnOnSpend:matched.length?Number(revenue*100n/spend)/100:null,returnBasisCampaigns:matched.length};
 });
}
export function assemblePortfolio(input:PortfolioInput){
 const rows=input.campaigns.map(c=>{
  const facts=input.facts.get(c.id)??empty;
  const moves=(CAMPAIGN_TRANSITIONS[c.status]??[]).filter(to=>to!=='APPROVED').map(to=>{const gates=gatesFor(to,facts,c.status);return{to,gates,ready:gates.every(g=>g.ok||!g.blocking)};});
  const planLines=input.planLines.filter(line=>line.campaignId===c.id);
  const metrics=input.metrics.filter(metric=>metric.campaignId===c.id);
  return{campaignId:c.id,status:c.status,version:c.version,strategyApproved:facts.strategyApproved,next:NEXT_ACTION[c.status]??null,moves,
   money:moneyFor(planLines,input.purchases),budgetsByCurrency:budgetBreakdown(planLines,input.purchases),
   results:resultsFor(metrics),resultsByCurrency:resultsBreakdown(metrics)};
 });
 // Board totals only where every budgeted campaign shares one currency.
 const budgets=rows.map(r=>r.money).filter((m):m is Exclude<Money,null|{currency:'MIXED'}>=>!!m&&m.currency!=='MIXED');
 const mixedBudget=rows.some(r=>r.money?.currency==='MIXED')||new Set(budgets.map(b=>b.currency)).size>1;
 const totals=!budgets.length||mixedBudget?null:{currency:budgets[0]!.currency,
  plannedMinor:budgets.reduce((a,b)=>a+b.plannedMinor,0),committedMinor:budgets.reduce((a,b)=>a+b.committedMinor,0),actualMinor:budgets.reduce((a,b)=>a+b.actualMinor,0)};
 return{campaigns:rows,totals,mixedBudgetCurrencies:mixedBudget,
  budgetsByCurrency:budgetBreakdown(input.planLines,input.purchases),resultsByCurrency:resultsBreakdown(input.metrics)};
}

const count=(rows:{campaignId:string|null;_count:{_all:number}}[])=>new Map(rows.filter(r=>r.campaignId).map(r=>[r.campaignId!,r._count._all]));
export async function loadPortfolio(tx:Prisma.TransactionClient,org:string,scope:BrandScope='ALL'){
 const campaigns=await tx.campaign.findMany({where:{organizationId:org,...brandWhere(scope)},select:{id:true,status:true,version:true},orderBy:{updatedAt:'desc'},take:500});
 const ids=campaigns.map(c=>c.id),w={organizationId:org,campaignId:{in:ids}};
 const [strategies,planCounts,kpis,copy,approvedCopy,pubs,reviewed,closeouts,planLines,metrics,approvals]=await Promise.all([
  tx.governedProfile.findMany({where:{organizationId:org,kind:'CAMPAIGN_STRATEGY',status:'APPROVED',scopeKey:{in:ids}},select:{scopeKey:true}}),
  tx.marketingPlanLine.groupBy({by:['campaignId'],where:{...w,status:'APPROVED'},_count:{_all:true}}),
  tx.marketingKpiTarget.groupBy({by:['campaignId'],where:w,_count:{_all:true}}),
  tx.copyVariant.groupBy({by:['campaignId'],where:w,_count:{_all:true}}),
  tx.copyVariant.groupBy({by:['campaignId'],where:{...w,status:'APPROVED'},_count:{_all:true}}),
  tx.campaignPublication.groupBy({by:['campaignId'],where:{...w,status:{notIn:['CANCELLED','BLOCKED','FAILED','OUTCOME_UNKNOWN']}},_count:{_all:true}}),
  tx.marketingMetricObservation.groupBy({by:['campaignId'],where:{...w,status:'REVIEWED'},_count:{_all:true}}),
  tx.marketingCampaignCloseout.findMany({where:{...w,status:'REVIEW_ACCEPTED'},select:{id:true,campaignId:true,lessons:true,updatedAt:true},orderBy:{updatedAt:'desc'}}),
  tx.marketingPlanLine.findMany({where:{...w,status:'APPROVED'},select:{id:true,campaignId:true,currency:true,plannedMinor:true},take:5000}),
  tx.marketingMetricObservation.groupBy({by:['campaignId','metricKey','currency'],where:{...w,status:'REVIEWED',metricKey:{in:['leads','spend_micros','reported_revenue_micros']}},_sum:{value:true}}),
  // Latest campaign approval per campaign (newest first): a rejection opens the rework move.
  tx.approval.findMany({where:{organizationId:org,objectType:'Campaign',objectId:{in:ids}},orderBy:{createdAt:'desc'},select:{objectId:true,decision:true,scopeExpiresAt:true},take:2000}),
 ]);
 const purchases=await tx.marketingPurchase.groupBy({by:['planLineId'],where:{organizationId:org,planLineId:{in:planLines.map(l=>l.id)},status:{notIn:['DRAFT','REJECTED','CANCELLED']}},_sum:{committedMinor:true,actualMinor:true}});
 const approved=new Set(strategies.map(s=>s.scopeKey)),accepted=new Set(closeouts.map(c=>c.campaignId)),strategyRequired=await strategyRequiredIn(tx,org);
 const maps=[planCounts,kpis,copy,pubs,reviewed,approvedCopy].map(count);
 const latest=new Map<string,(typeof approvals)[number]>();for(const a of approvals)if(!latest.has(a.objectId))latest.set(a.objectId,a);
 const facts=new Map(ids.map(id=>[id,{strategyRequired,strategyApproved:approved.has(id),planLines:maps[0]!.get(id)??0,kpiTargets:maps[1]!.get(id)??0,copyVariants:maps[2]!.get(id)??0,approvedCopy:maps[5]!.get(id)??0,
  publications:maps[3]!.get(id)??0,reviewedResults:maps[4]!.get(id)??0,closeoutAccepted:accepted.has(id),approvalRejected:approvalReturned(latest.get(id))}]));
 const portfolio=assemblePortfolio({campaigns,facts,planLines,
  purchases:purchases.map(p=>({planLineId:p.planLineId,committedMinor:p._sum.committedMinor??0,actualMinor:p._sum.actualMinor??0})),
  metrics:metrics.map(m=>({campaignId:m.campaignId,metricKey:m.metricKey,currency:m.currency,value:m._sum.value??0n}))});
 // Lessons from accepted close-outs, newest first, offered when planning the next campaign.
 const lessons=closeouts.flatMap(c=>(Array.isArray(c.lessons)?c.lessons:[]).map((l,lessonIndex)=>({closeoutId:c.id,lessonIndex,campaignId:c.campaignId,text:String((l as {text?:unknown}).text??''),
  tags:Array.isArray((l as {tags?:unknown}).tags)?((l as {tags:unknown[]}).tags).map(String):[]}))).filter(l=>l.text).slice(0,12);
 return{...portfolio,lessons,resultsAreAttributed:false as const,externalEffectsAuthorized:false as const};
}
