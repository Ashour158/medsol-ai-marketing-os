import {ForbiddenException,Injectable} from '@nestjs/common';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {resolveEffectivePermissions} from './effective-permissions.js';
import {effectiveSettingsInTransaction} from './settings.service.js';
import {convertAtApprovedRate} from './plan-exchange-rate.js';
import {agentSla} from './agent-sla.js';

/** R5b (WF85, WF69, E27): per-agent turnaround against target, failures and stuck runs, and AI spend against the company budget. */
@Injectable()
export class AgentSlaService{
 constructor(private readonly db:PrismaService){}
 view(actor:VerifiedIdentity,query:unknown){
  const q=(query&&typeof query==='object'?query:{}) as Record<string,unknown>;
  if(Object.keys(q).some(k=>k!=='days'))throw new ForbiddenException('Only the days filter is supported');
  const days=q.days===undefined?7:Number(q.days);
  const window=Number.isInteger(days)&&days>=1&&days<=90?days:7;
  const org=actor.organizationId,now=new Date(),from=new Date(now.getTime()-window*86_400_000);
  return withMarketingTenant(this.db,org,async tx=>{
   const e=await resolveEffectivePermissions(tx,actor);
   if(e.brandScope!=='ALL'||!e.permissions.includes('workforce:view'))throw new ForbiddenException('Marketing permission denied: workforce:view');
   const settings=await effectiveSettingsInTransaction(tx,org);
   const target=Number(settings['agents.runTargetMinutes']??15);
   const runs=await tx.agentExecution.findMany({where:{organizationId:org,startedAt:{gte:from}},select:{agentId:true,status:true,startedAt:true,completedAt:true},orderBy:{startedAt:'desc'},take:10_000});
   const roster=await tx.agent.findMany({where:{organizationId:org,id:{in:[...new Set(runs.map(run=>run.agentId))]}},select:{id:true,name:true}});
   const names=new Map(roster.map(agent=>[agent.id,agent.name]));
   const canReadCost=e.permissions.includes('budget:view');
   const [budget,spend]=canReadCost?await Promise.all([
    tx.modelBudget.findUnique({where:{organizationId:org}}),
    tx.modelUsage.groupBy({by:['agentId'],where:{organizationId:org,status:'SETTLED',createdAt:{gte:from}},_sum:{actualMicros:true},_count:{_all:true}})]):[null,[]];
   // Model usage and budgets are booked in USD micros. Convert the display only with a current approved tenant rate.
   const organizationCurrency=String(settings['org.currency']??'USD');
   const rate=canReadCost&&organizationCurrency!=='USD'?await tx.planExchangeRate.findFirst({where:{organizationId:org,
    fromCurrency:'USD',toCurrency:organizationCurrency,status:'APPROVED',effectiveOn:{lte:now}},
    orderBy:[{effectiveOn:'desc'},{id:'desc'}],select:{rateNumerator:true,effectiveOn:true}}):null;
   const displayMicros=(amount:bigint)=>(rate?convertAtApprovedRate(amount,rate.rateNumerator):amount).toString();
   const spendBy=new Map(spend.map(s=>[s.agentId,{settledRuns:s._count._all,estimatedMicros:displayMicros(s._sum.actualMicros??0n)}]));
   return{currency:rate?organizationCurrency:'USD',organizationCurrency,rateDate:rate?.effectiveOn.toISOString().slice(0,10)??null,days:window,from:from.toISOString(),to:now.toISOString(),targetMinutes:Number.isInteger(target)?target:15,sampled:runs.length===10_000,
    agents:agentSla(runs,Number.isInteger(target)?target:15,now).map(a=>({...a,name:names.get(a.agentId)??null,spend:canReadCost?spendBy.get(a.agentId)??{settledRuns:0,estimatedMicros:'0'}:null})),
    budget:canReadCost?(budget?{limitMicros:displayMicros(budget.limitMicros),reservedMicros:displayMicros(budget.reservedMicros),spentMicros:displayMicros(budget.spentMicros)}:{enabled:false}):null,
    costIsEstimate:true as const,externalEffectsAuthorized:false as const};
  });
 }
}
