// Blueprint: WF92
import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException} from '@nestjs/common';
import {Prisma,type AdLaunch,type AdBudgetRule,type AdBudgetMove} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {liveConnectorDecision,CONNECTOR_BLOCK_TEXT} from '@medsol/contracts';
import type {VerifiedIdentity} from './oidc-identity.js';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {loadApprovedCampaignContext} from './campaign-context.js';
import {authorize,exact,identifier,integer,str,choice,assertVersion,json} from './x1-work-planning-domain.js';
import {effectiveSettingsInTransaction} from './settings.service.js';
import {createGovernedApproval,decideGovernedApproval} from './approval.service.js';
import {measurementAccountAllowed} from './connectors/measurement-sync.service.js';
import type {HttpTransport} from './connectors/live-connector-transport.js';
import type {AdsManageAdapter,AdsManageCtx} from './connectors/ads-manage-common.js';
import {MetaAdsManageAdapter} from './connectors/ads-manage-meta.js';
import {GoogleAdsManageAdapter} from './connectors/ads-manage-google.js';
import {ADS_MANAGE_CONNECTOR,ADS_READ_CONNECTOR,adSpecDigest,approvalExpiry,autoApplyAllowed,budgetRuleDigest,evaluateBudgetRule,launchApprovalProblem,
 microsToMinor,normalizeAdSpec,launchBudgetProblem,ruleBudgetProblem,moveCampaignBudgetProblem,campaignLimitMinor,plannedTotalMinor,PROVIDER_STRATEGY_CHANNELS,LAUNCH_RELEASED_STATUSES,normalizeBudgetRule,projectedAfterMove,reversalOf,simulatedPerformance,
 type AdPerformance,type AdsProvider,type BudgetEntry,type BudgetMetric,type BudgetRuleSpec,type ProposedMove} from './ads-launch-rules.js';
import {digestOf} from './k6-context.js';

/**
 * WF92 (Blueprint v2.7 Part XIII; E15, E16, E20, WF34): paid ad launch and owner-approved budget rules.
 * - An ad is launched only from an independent, exact, unexpired approval of its full spec (digest-bound), once.
 * - Intent and audit are written before any provider call; provider ids, request ids and readback are recorded after.
 * - When the five-condition gate (or the company's registered-account list) blocks ads.*.manage, the same flow runs
 *   end to end as a labelled SIMULATION: no network, synthetic provider refs.
 * - Budget moves come only from an approved rule; they never cross currencies, respect the hard cap, record previous
 *   budgets and can be reversed. Auto-apply only when the rule is approved, within cap, the gate allows and all inputs are reviewed.
 */
const PERM_VIEW='ads:view',PERM_MANAGE='ads:manage',PERM_LAUNCH='ads:launch',PERM_BUDGET='budget:manage';
const SIM='SIMULATION',LIVE='LIVE';
type Tx=Prisma.TransactionClient;
async function audit(tx:Tx,a:VerifiedIdentity,action:string,objectType:string,objectId:string,after:unknown,before?:unknown){
 await tx.auditEvent.create({data:{organizationId:a.organizationId,actorType:'HUMAN',actorId:a.userId,action:'WF92_'+action,objectType,objectId,
  correlationId:randomUUID(),after:json(after),...(before===undefined?{}:{before:json(before)})}});
}
const specOf=(l:AdLaunch)=>({provider:l.provider as AdsProvider,accountRef:l.accountRef,identityRef:l.identityRef,campaignId:l.campaignId,proposalId:l.proposalId,
 headline:l.headline,body:l.body,cta:l.cta as never,creativeRef:l.creativeRef,audience:l.audience as never,dailyBudgetMinor:l.dailyBudgetMinor,currency:l.currency,
 startsAt:l.startsAt,endsAt:l.endsAt,destinationUrl:l.destinationUrl});
const ruleOf=(r:AdBudgetRule):BudgetRuleSpec=>({name:r.name,provider:r.provider as AdsProvider,accountRef:r.accountRef,currency:r.currency,metric:r.metric as BudgetMetric,
 windowHours:r.windowHours,minSpendMinor:r.minSpendMinor,minImpressions:r.minImpressions,maxShareBps:r.maxShareBps,spendCapMinor:r.spendCapMinor,
 periodDays:r.periodDays,minDailyBudgetMinor:r.minDailyBudgetMinor,launchIds:r.launchIds as string[]});
const moveDigest=(ruleId:string,m:Pick<ProposedMove,'kind'|'budgets'>,currency:string)=>digestOf(['WF92_MOVE',ruleId,m.kind,m.budgets,currency]);
// G1-009: the creative reference is the provider-side creative id typed by the author; nothing here checks it against the creative library.
const labelled=<T extends object>(row:T,mode:string|null)=>({...row,simulated:mode!==LIVE,externalEffectsAuthorized:mode===LIVE,creativeReferenceVerified:false});

export interface GateView{connectorId:string;allowed:boolean;blocks:string[];reasons:string[]}

@Injectable()
export class AdsLaunchService{
 /** Tests inject env/transport/adapters; production uses process.env and connectorRequest's fetch. */
 env:Readonly<Record<string,string|undefined>>=process.env;
 transport:HttpTransport|undefined;
 adapterFor:(provider:AdsProvider,ctx:AdsManageCtx)=>AdsManageAdapter=(p,ctx)=>p==='META'?new MetaAdsManageAdapter(ctx):new GoogleAdsManageAdapter(ctx);
 now:()=>Date=()=>new Date();
 constructor(private readonly db:PrismaService){}

 private gate(provider:AdsProvider,accountRef:string,settings:Record<string,unknown>):GateView{
  const connectorId=ADS_MANAGE_CONNECTOR[provider],d=liveConnectorDecision(connectorId,this.env,settings);
  const blocks:string[]=[...d.blocks];
  if(d.allowed&&!measurementAccountAllowed(settings,ADS_READ_CONNECTOR[provider],accountRef))blocks.push('ACCOUNT_NOT_REGISTERED');
  return{connectorId,allowed:blocks.length===0,blocks,reasons:blocks.map(b=>b==='ACCOUNT_NOT_REGISTERED'?'This ad account is not registered for your company.':CONNECTOR_BLOCK_TEXT[b as keyof typeof CONNECTOR_BLOCK_TEXT]??b)};
 }
 private adapter(provider:AdsProvider,settings:Record<string,unknown>){
  return this.adapterFor(provider,{companySettings:settings,env:this.env,...(this.transport?{transport:this.transport}:{})});
 }

 async overview(a:VerifiedIdentity){
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,PERM_VIEW);
   const settings=await effectiveSettingsInTransaction(tx,org);
   const [launches,rules,evaluations,moves]=await Promise.all([
    tx.adLaunch.findMany({where:{organizationId:org},orderBy:{createdAt:'desc'},take:100}),
    tx.adBudgetRule.findMany({where:{organizationId:org},orderBy:{createdAt:'desc'},take:50}),
    tx.adBudgetEvaluation.findMany({where:{organizationId:org},orderBy:{createdAt:'desc'},take:50}),
    tx.adBudgetMove.findMany({where:{organizationId:org},orderBy:{createdAt:'desc'},take:100})]);
   const gates=(['META','GOOGLE'] as const).map(p=>{const d=liveConnectorDecision(ADS_MANAGE_CONNECTOR[p],this.env,settings);
    return{provider:p,connectorId:ADS_MANAGE_CONNECTOR[p],allowed:d.allowed,reasons:d.blocks.map(b=>CONNECTOR_BLOCK_TEXT[b])};});
   return{gates,launches:launches.map(l=>labelled(l,l.mode)),rules,evaluations,moves:moves.map(m=>labelled(m,m.mode)),
    externalEffectsAuthorized:gates.some(g=>g.allowed)};
  });
 }

 // ── Launch ──
 async createLaunch(a:VerifiedIdentity,raw:unknown){
  const spec=normalizeAdSpec(raw,this.now()),org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,PERM_MANAGE);
   if(!await tx.campaign.findFirst({where:{organizationId:org,id:spec.campaignId},select:{id:true}}))throw new BadRequestException('Unknown campaign');
   // Part XIV: planned spend must fit the APPROVED campaign budget and the matching tactic budget (same currency).
   const ctx=await loadApprovedCampaignContext(tx,a,spec.campaignId);
   const others=await tx.adLaunch.findMany({where:{organizationId:org,campaignId:spec.campaignId,status:{notIn:[...LAUNCH_RELEASED_STATUSES]}},
    select:{provider:true,dailyBudgetMinor:true,currentDailyBudgetMinor:true,currency:true,startsAt:true,endsAt:true}});
   const channels=PROVIDER_STRATEGY_CHANNELS[spec.provider];
   const sameChannel=(p:string)=>PROVIDER_STRATEGY_CHANNELS[p as AdsProvider]?.some(c=>channels.includes(c))??false;
   const plannedOf=(l:typeof others[number])=>plannedTotalMinor({dailyBudgetMinor:Math.max(l.dailyBudgetMinor,l.currentDailyBudgetMinor),startsAt:l.startsAt,endsAt:l.endsAt});
   const budgetProblem=launchBudgetProblem(ctx,spec,{campaignMinor:others.reduce((s,l)=>s+plannedOf(l),0),channelMinor:others.filter(l=>sameChannel(l.provider)).reduce((s,l)=>s+plannedOf(l),0)});
   if(budgetProblem)throw new BadRequestException(budgetProblem);
   if(spec.proposalId&&!await tx.marketingAdProposal.findFirst({where:{organizationId:org,id:spec.proposalId},select:{id:true}}))throw new BadRequestException('Unknown ad proposal');
   const id=randomUUID(),contentDigest=adSpecDigest(id,1,spec);
   const row=await tx.adLaunch.create({data:{id,organizationId:org,...spec,audience:json(spec.audience),currentDailyBudgetMinor:spec.dailyBudgetMinor,contentDigest,createdBy:a.userId}});
   const approval=await createGovernedApproval(tx,{organizationId:org,objectType:'AdLaunch',objectId:id,scopeDigest:contentDigest,requestedBy:a.userId,
    requiredAuthority:'PAID_AD_LAUNCH_REVIEW',riskLevel:'R3',scope:{version:1,headline:spec.headline,dailyBudgetMinor:spec.dailyBudgetMinor,currency:spec.currency,provider:spec.provider}});
   const p=await tx.adLaunch.update({where:{id},data:{approvalId:approval.id}});
   await audit(tx,a,'AD_SUBMITTED','AdLaunch',id,{approvalId:approval.id,contentDigest,dailyBudgetMinor:spec.dailyBudgetMinor,currency:spec.currency,externalEffectsAuthorized:false});
   return labelled(p,null);
  });
 }
 async decideLaunch(a:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','decision'],['rationale']),org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,PERM_MANAGE);await authorize(tx,a,PERM_BUDGET);
   const l=await this.lockLaunch(tx,org,identifier(id));
   assertVersion(l,b.expectedVersion);
   if(l.status!=='IN_REVIEW'||!l.approvalId)throw new ConflictException('This ad is not waiting for review');
   if(l.createdBy===a.userId)throw new ForbiddenException('Independent reviewer required: you cannot approve your own ad');
   if(adSpecDigest(l.id,1,specOf(l))!==l.contentDigest)throw new ConflictException('The ad changed after review was requested');
   const ap=await decideGovernedApproval(tx,{organizationId:org,objectType:'AdLaunch',objectId:l.id,approvalId:l.approvalId,scopeDigest:l.contentDigest,
    deciderUserId:a.userId,decision:choice(b.decision,['APPROVED','REJECTED'] as const),rationale:b.rationale===undefined?'':str(b.rationale,2000,0)});
   if(ap.decision==='PENDING')return labelled(l,null);
   if(ap.decision==='APPROVED')await tx.approval.update({where:{id:ap.id},data:{scopeExpiresAt:approvalExpiry(ap.decidedAt??this.now(),l.endsAt)}});
   const row=await tx.adLaunch.update({where:{id:l.id},data:{status:ap.decision==='APPROVED'?'APPROVED':'REJECTED',version:{increment:1}}});
   await audit(tx,a,'AD_DECIDED','AdLaunch',l.id,{decision:ap.decision,approvalId:ap.id});
   return labelled(row,null);
  });
 }
 private async lockLaunch(tx:Tx,org:string,id:string){
  await tx.$queryRaw`SELECT "id" FROM "AdLaunch" WHERE "organizationId"=${org} AND "id"=${id} FOR UPDATE`;
  const l=await tx.adLaunch.findFirst({where:{organizationId:org,id}});
  if(!l)throw new NotFoundException('Ad not found');
  return l;
 }
 async launch(a:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','requestKey']),org=a.organizationId,launchId=identifier(id),requestKey=identifier(b.requestKey);
  if(requestKey.length<8)throw new BadRequestException('requestKey must be at least 8 characters');
  const phase1=await withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,PERM_MANAGE);await authorize(tx,a,PERM_LAUNCH);await authorize(tx,a,PERM_BUDGET);
   const l=await this.lockLaunch(tx,org,launchId);
   if(l.requestKey){
    if(l.requestKey===requestKey)return{done:labelled(l,l.mode),replayed:true};
    throw new ConflictException('This approved ad was already launched; an approval is single-use');
   }
   assertVersion(l,b.expectedVersion);
   if(l.status!=='APPROVED')throw new ConflictException('Only an approved ad can be launched');
   const ap=l.approvalId?await tx.approval.findFirst({where:{organizationId:org,id:l.approvalId,objectType:'Governed:AdLaunch',objectId:l.id}}):null;
   const problem=adSpecDigest(l.id,1,specOf(l))!==l.contentDigest?'The ad changed after it was approved':launchApprovalProblem(ap,l.contentDigest,l.createdBy,this.now());
   if(problem)throw new ConflictException(problem);
   const settings=await effectiveSettingsInTransaction(tx,org);
   const gate=this.gate(l.provider as AdsProvider,l.accountRef,settings);
   const mode=gate.allowed?LIVE:SIM;
   await audit(tx,a,'AD_LAUNCH_INTENT','AdLaunch',l.id,{requestKey,mode,connectorId:gate.connectorId,blocks:gate.blocks,dailyBudgetMinor:l.dailyBudgetMinor,currency:l.currency,externalEffectsAuthorized:gate.allowed});
   if(!gate.allowed){
    const sim=`sim_${requestKey}`;
    const row=await tx.adLaunch.update({where:{id:l.id},data:{status:'SIMULATED',mode,requestKey,launchedBy:a.userId,launchedAt:this.now(),
     providerCampaignRef:sim+'_campaign',providerBudgetRef:sim+'_budget',providerAdRef:sim+'_ad',providerRequestIds:[],
     readback:json({status:'SIMULATED_ACTIVE',dailyBudgetMinor:l.dailyBudgetMinor,matches:true,simulated:true,blockReasons:gate.reasons}),version:{increment:1}}});
    await audit(tx,a,'AD_LAUNCH_SIMULATED','AdLaunch',l.id,{requestKey,blocks:gate.blocks,externalEffectsAuthorized:false});
    return{done:{...labelled(row,SIM),blockReasons:gate.reasons},replayed:false};
   }
   const row=await tx.adLaunch.update({where:{id:l.id},data:{status:'LAUNCHING',mode,requestKey,launchedBy:a.userId,version:{increment:1}}});
   return{row,settings};
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  if('done' in phase1)return{...phase1.done,replayed:phase1.replayed};
  const l=phase1.row;
  const out=await this.adapter(l.provider as AdsProvider,phase1.settings).launch({...specOf(l),identityRef:l.identityRef,name:`WF92 ${l.headline}`.slice(0,100),
   audience:l.audience as never,requestKey});
  return withMarketingTenant(this.db,org,async tx=>{
   const row=await tx.adLaunch.update({where:{id:l.id},data:{status:out.ok?'LAUNCHED':'OUTCOME_UNKNOWN',launchedAt:this.now(),
    providerCampaignRef:out.campaignRef,providerBudgetRef:out.budgetRef,providerAdRef:out.adRef,providerRequestIds:out.requestIds,
    readback:out.readback?json(out.readback):Prisma.JsonNull,failure:out.failure,version:{increment:1}}});
   await audit(tx,a,out.ok?'AD_LAUNCHED':'AD_LAUNCH_FAILED','AdLaunch',l.id,{requestKey,providerCampaignRef:out.campaignRef,providerAdRef:out.adRef,
    readbackMatches:out.readback?.matches??false,requestIds:out.requestIds.slice(0,20),failure:out.failure,externalEffectsAuthorized:true});
   return{...labelled(row,LIVE),replayed:false};
  });
 }

 // ── Budget rules ──
 async createRule(a:VerifiedIdentity,raw:unknown){
  const spec=normalizeBudgetRule(raw),org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,PERM_BUDGET);
   const launches=await tx.adLaunch.findMany({where:{organizationId:org,id:{in:spec.launchIds}}});
   if(launches.length!==spec.launchIds.length)throw new BadRequestException('Every ad in the rule must exist');
   if(launches.some(l=>l.currency!==spec.currency))throw new BadRequestException('Every ad in a rule must use the rule currency; budgets never move across currencies');
   if(launches.some(l=>l.provider!==spec.provider||l.accountRef!==spec.accountRef))throw new BadRequestException('Every ad in a rule must belong to the rule ad account');
   // Part XIV: the rule cap may not exceed the approved budgets of the campaigns its ads belong to.
   const ruleProblem=ruleBudgetProblem(await Promise.all([...new Set(launches.map(l=>l.campaignId))].map(c=>loadApprovedCampaignContext(tx,a,c))),spec);
   if(ruleProblem)throw new BadRequestException(ruleProblem);
   const id=randomUUID(),ruleDigest=budgetRuleDigest(id,1,spec);
   await tx.adBudgetRule.create({data:{id,organizationId:org,...spec,launchIds:spec.launchIds,ruleDigest,createdBy:a.userId}});
   const approval=await createGovernedApproval(tx,{organizationId:org,objectType:'AdBudgetRule',objectId:id,scopeDigest:ruleDigest,requestedBy:a.userId,
    requiredAuthority:'BUDGET_RULE_OWNER_REVIEW',riskLevel:'R3',scope:{version:1,name:spec.name,spendCapMinor:spec.spendCapMinor,currency:spec.currency}});
   const row=await tx.adBudgetRule.update({where:{id},data:{approvalId:approval.id}});
   await audit(tx,a,'RULE_SUBMITTED','AdBudgetRule',id,{approvalId:approval.id,ruleDigest,metric:spec.metric,spendCapMinor:spec.spendCapMinor,currency:spec.currency});
   return row;
  });
 }
 async decideRule(a:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','decision'],['rationale']),org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,PERM_BUDGET);
   const r=await tx.adBudgetRule.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!r)throw new NotFoundException('Budget rule not found');
   assertVersion(r,b.expectedVersion);
   if(r.status!=='IN_REVIEW'||!r.approvalId)throw new ConflictException('This rule is not waiting for review');
   if(r.createdBy===a.userId)throw new ForbiddenException('Independent reviewer required: you cannot approve your own rule');
   if(budgetRuleDigest(r.id,1,ruleOf(r))!==r.ruleDigest)throw new ConflictException('The rule changed after review was requested');
   const ap=await decideGovernedApproval(tx,{organizationId:org,objectType:'AdBudgetRule',objectId:r.id,approvalId:r.approvalId,scopeDigest:r.ruleDigest,
    deciderUserId:a.userId,decision:choice(b.decision,['APPROVED','REJECTED'] as const),rationale:b.rationale===undefined?'':str(b.rationale,2000,0)});
   if(ap.decision==='PENDING')return r;
   const row=await tx.adBudgetRule.update({where:{id:r.id},data:{status:ap.decision==='APPROVED'?'ACTIVE':'REJECTED',version:{increment:1}}});
   await audit(tx,a,'RULE_DECIDED','AdBudgetRule',r.id,{decision:ap.decision,approvalId:ap.id});
   return row;
  });
 }
 /** Reviewed (or provider-observed, still quarantined) measurement observations per ad campaign in the window. */
 private async performance(tx:Tx,org:string,rule:BudgetRuleSpec,launches:AdLaunch[],now:Date){
  const since=new Date(now.getTime()-rule.windowHours*3600000);
  const counts=new Map<string,number>();for(const l of launches)counts.set(l.campaignId,(counts.get(l.campaignId)??0)+1);
  const obs=await tx.marketingMetricObservation.findMany({where:{organizationId:org,campaignId:{in:[...counts.keys()]},observedAt:{gte:since,lte:now},
   OR:[{status:'REVIEWED'},{status:'QUARANTINED',sourceSystem:'APPROVED_CONNECTOR_EXPORT'}]}});
  return launches.map((l):AdPerformance=>{
   const mine=counts.get(l.campaignId)===1?obs.filter(o=>o.campaignId===l.campaignId):[];
   if(!mine.length){
    if(l.mode===SIM)return simulatedPerformance(l.id,l.currency,l.currentDailyBudgetMinor,rule.windowHours);
    return{launchId:l.id,currency:l.currency,dailyBudgetMinor:l.currentDailyBudgetMinor,spendMinor:0,revenueMinor:0,impressions:0,clicks:0,leads:0,source:'PROVIDER_OBSERVED'};
   }
   const sum=(k:string,money=false)=>mine.filter(o=>o.metricKey===k&&(!money||o.currency===l.currency)).reduce((s,o)=>s+o.value,0n);
   return{launchId:l.id,currency:l.currency,dailyBudgetMinor:l.currentDailyBudgetMinor,spendMinor:microsToMinor(sum('spend_micros',true),l.currency),
    revenueMinor:microsToMinor(sum('reported_revenue_micros',true),l.currency),impressions:Number(sum('impressions')),clicks:Number(sum('clicks')),leads:Number(sum('leads')),
    source:mine.every(o=>o.status==='REVIEWED')?'REVIEWED':'PROVIDER_OBSERVED'};
  });
 }
 private periodSpend(rule:AdBudgetRule,moves:AdBudgetMove[],launches:AdLaunch[],now:Date){
  // Spend so far in the period, estimated from each ad's current budget since launch (period starts at rule activation).
  const start=rule.updatedAt.getTime(),elapsed=Math.max(0,Math.floor((now.getTime()-start)/86400000));
  void moves;
  return{periodSpendMinor:launches.reduce((s,l)=>s+l.currentDailyBudgetMinor*Math.min(elapsed,rule.periodDays),0),remainingDays:Math.max(1,rule.periodDays-elapsed)};
 }
 async evaluate(a:VerifiedIdentity,ruleId:unknown,raw:unknown){
  const b=exact(raw??{},[],['periodSpendMinor']),org=a.organizationId,now=this.now();
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,PERM_BUDGET);
   const r=await tx.adBudgetRule.findFirst({where:{organizationId:org,id:identifier(ruleId)}});
   if(!r)throw new NotFoundException('Budget rule not found');
   if(r.status!=='ACTIVE')throw new ConflictException('Only an approved budget rule can be evaluated');
   const rule=ruleOf(r);
   const launches=await tx.adLaunch.findMany({where:{organizationId:org,id:{in:rule.launchIds},status:{in:['LAUNCHED','SIMULATED']}}});
   const perf=await this.performance(tx,org,rule,launches,now);
   const period=this.periodSpend(r,[],launches,now);
   const ctx={periodSpendMinor:b.periodSpendMinor===undefined?period.periodSpendMinor:integer(b.periodSpendMinor,0,2_000_000_000),remainingDays:period.remainingDays};
   const result=evaluateBudgetRule(rule,perf,ctx);
   const evaluation=await tx.adBudgetEvaluation.create({data:{organizationId:org,ruleId:r.id,ruleVersion:r.version,status:result.status,
    inputs:json({performance:perf,...ctx}),result:json(result),evaluatedBy:a.userId}});
   await audit(tx,a,'RULE_EVALUATED','AdBudgetRule',r.id,{evaluationId:evaluation.id,status:result.status,sources:result.sources});
   if(!result.move)return{evaluation,move:null};
   // Part XIV: a move must keep every campaign within its currently approved budget.
   const campaignIds=[...new Set(launches.map(l=>l.campaignId))];
   const limits=new Map(await Promise.all(campaignIds.map(async c=>[c,campaignLimitMinor(await loadApprovedCampaignContext(tx,a,c))] as const)));
   const campaignProblem=moveCampaignBudgetProblem(result.move,launches.map(l=>({launchId:l.id,campaignId:l.campaignId,dailyBudgetMinor:l.currentDailyBudgetMinor})),limits,ctx.remainingDays);
   if(campaignProblem){
    await audit(tx,a,'MOVE_BLOCKED_BY_CAMPAIGN_BUDGET','AdBudgetRule',r.id,{evaluationId:evaluation.id,reason:campaignProblem});
    return{evaluation,move:null,blockedReason:campaignProblem};
   }
   const settings=await effectiveSettingsInTransaction(tx,org);
   const gate=this.gate(rule.provider,rule.accountRef,settings);
   const allLive=launches.every(l=>l.mode===LIVE&&l.providerBudgetRef);
   const withinCap=projectedAfterMove(ctx.periodSpendMinor,ctx.remainingDays,launches.map(l=>({launchId:l.id,dailyBudgetMinor:l.currentDailyBudgetMinor})),result.move)<=rule.spendCapMinor;
   const auto=autoApplyAllowed({ruleApproved:true,withinCapAfterMove:withinCap,gateAllowed:gate.allowed&&allLive,sources:result.sources});
   const move=await tx.adBudgetMove.create({data:{organizationId:org,ruleId:r.id,evaluationId:evaluation.id,kind:result.move.kind,currency:rule.currency,
    budgets:json(result.move.budgets),amountMinor:result.move.amountMinor,status:auto?'APPLYING':'PROPOSED',moveDigest:moveDigest(r.id,result.move,rule.currency),proposedBy:a.userId}});
   if(!auto){
    const ap=await createGovernedApproval(tx,{organizationId:org,objectType:'AdBudgetMove',objectId:move.id,scopeDigest:move.moveDigest,requestedBy:a.userId,
     requiredAuthority:'BUDGET_MOVE_REVIEW',riskLevel:'R2',scope:{ruleId:r.id,kind:move.kind,amountMinor:move.amountMinor,currency:move.currency}});
    const row=await tx.adBudgetMove.update({where:{id:move.id},data:{approvalId:ap.id}});
    await audit(tx,a,'MOVE_PROPOSED','AdBudgetMove',move.id,{approvalId:ap.id,budgets:result.move.budgets,gateBlocks:gate.blocks,withinCap});
    return{evaluation,move:labelled(row,gate.allowed&&allLive?LIVE:SIM),autoApplied:false};
   }
   await audit(tx,a,'MOVE_AUTO_APPLY_INTENT','AdBudgetMove',move.id,{budgets:result.move.budgets,externalEffectsAuthorized:true});
   return{evaluation,move,autoApply:true as const};
  }).then(async res=>'autoApply' in res&&res.move?{evaluation:res.evaluation,move:await this.applyMove(a,res.move.id,true),autoApplied:true}:res);
 }
 async decideMove(a:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','decision'],['rationale']),org=a.organizationId,moveId=identifier(id);
  const approved=await withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,PERM_BUDGET);
   const m=await tx.adBudgetMove.findFirst({where:{organizationId:org,id:moveId}});
   if(!m)throw new NotFoundException('Budget move not found');
   assertVersion(m,b.expectedVersion);
   if(m.status!=='PROPOSED'||!m.approvalId)throw new ConflictException('This move is not waiting for approval');
   if(m.proposedBy===a.userId)throw new ForbiddenException('Independent reviewer required: you cannot approve a move you proposed');
   const ap=await decideGovernedApproval(tx,{organizationId:org,objectType:'AdBudgetMove',objectId:m.id,approvalId:m.approvalId,scopeDigest:m.moveDigest,
    deciderUserId:a.userId,decision:choice(b.decision,['APPROVED','REJECTED'] as const),rationale:b.rationale===undefined?'':str(b.rationale,2000,0)});
   if(ap.decision==='PENDING')return false;
   await tx.adBudgetMove.update({where:{id:m.id},data:{status:ap.decision==='APPROVED'?'APPLYING':'REJECTED',version:{increment:1}}});
   await audit(tx,a,'MOVE_DECIDED','AdBudgetMove',m.id,{decision:ap.decision,approvalId:ap.id});
   return ap.decision==='APPROVED';
  });
  if(approved)return this.applyMove(a,moveId,false);
  return withMarketingTenant(this.db,org,tx=>tx.adBudgetMove.findFirstOrThrow({where:{organizationId:org,id:moveId}}));
 }
 async reverseMove(a:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion'],['reason']),org=a.organizationId;
  const created=await withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,PERM_BUDGET);
   const m=await tx.adBudgetMove.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!m)throw new NotFoundException('Budget move not found');
   assertVersion(m,b.expectedVersion);
   if(m.status!=='APPLIED'||m.reversedByMoveId)throw new ConflictException('Only an applied move that was not already reversed can be reversed');
   const rev=reversalOf({budgets:m.budgets as unknown as BudgetEntry[]});
   const row=await tx.adBudgetMove.create({data:{organizationId:org,ruleId:m.ruleId,kind:'REVERSAL',currency:m.currency,budgets:json(rev.budgets),amountMinor:Math.round(rev.amountMinor),
    status:'APPLYING',moveDigest:moveDigest(m.ruleId,rev,m.currency),reversesMoveId:m.id,proposedBy:a.userId}});
   await tx.adBudgetMove.update({where:{id:m.id},data:{reversedByMoveId:row.id,status:'REVERSED',version:{increment:1}}});
   await audit(tx,a,'MOVE_REVERSAL_INTENT','AdBudgetMove',row.id,{reverses:m.id,budgets:rev.budgets,reason:b.reason===undefined?null:str(b.reason,500,0)});
   return row;
  });
  return this.applyMove(a,created.id,false);
 }
 /** Moves in APPLYING: checks every ad's current budget, currency and cap, then dispatches (live) or records (simulation). */
 private async applyMove(a:VerifiedIdentity,moveId:string,auto:boolean){
  const org=a.organizationId;
  const plan=await withMarketingTenant(this.db,org,async tx=>{
   const m=await tx.adBudgetMove.findFirst({where:{organizationId:org,id:moveId}});
   if(!m||m.status!=='APPLYING')throw new ConflictException('Move is not ready to apply');
   const budgets=m.budgets as unknown as BudgetEntry[];
   const launches=await tx.adLaunch.findMany({where:{organizationId:org,id:{in:budgets.map(x=>x.launchId)}}});
   for(const e of budgets){
    const l=launches.find(x=>x.id===e.launchId);
    if(!l||l.currency!==m.currency)throw new ConflictException('Budgets never move across currencies');
    if(l.currentDailyBudgetMinor!==e.beforeMinor){
     await tx.adBudgetMove.update({where:{id:m.id},data:{status:'STALE',failure:'An ad budget changed since this move was proposed',version:{increment:1}}});
     await audit(tx,a,'MOVE_STALE','AdBudgetMove',m.id,{launchId:l.id});
     return{done:await tx.adBudgetMove.findFirstOrThrow({where:{id:m.id}})};
    }
   }
   const rule=await tx.adBudgetRule.findFirstOrThrow({where:{organizationId:org,id:m.ruleId}});
   const settings=await effectiveSettingsInTransaction(tx,org);
   const gate=this.gate(rule.provider as AdsProvider,rule.accountRef,settings);
   const live=gate.allowed&&launches.every(l=>l.mode===LIVE&&!!l.providerBudgetRef);
   if(!live){
    for(const e of budgets)await tx.adLaunch.update({where:{id:e.launchId},data:{currentDailyBudgetMinor:e.afterMinor,version:{increment:1}}});
    const row=await tx.adBudgetMove.update({where:{id:m.id},data:{status:'APPLIED',mode:SIM,appliedBy:a.userId,appliedAt:this.now(),providerRequestIds:[],version:{increment:1}}});
    await audit(tx,a,'MOVE_APPLIED_SIMULATION','AdBudgetMove',m.id,{auto,budgets,blocks:gate.blocks,externalEffectsAuthorized:false},{budgets:budgets.map(x=>({launchId:x.launchId,dailyBudgetMinor:x.beforeMinor}))});
    return{done:row};
   }
   await audit(tx,a,'MOVE_DISPATCH_INTENT','AdBudgetMove',m.id,{auto,budgets,externalEffectsAuthorized:true});
   return{m,budgets,launches,settings,provider:rule.provider as AdsProvider};
  });
  if('done' in plan)return labelled(plan.done,plan.done.mode);
  const ad=this.adapter(plan.provider,plan.settings),ids:string[]=[],applied:BudgetEntry[]=[];let failure:string|null=null;
  for(const e of plan.budgets){
   const l=plan.launches.find(x=>x.id===e.launchId)!;
   const r=await ad.setDailyBudget({accountRef:l.accountRef,budgetRef:l.providerBudgetRef!,dailyBudgetMinor:e.afterMinor,currency:l.currency,requestKey:`${plan.m.id}:${l.id}`});
   ids.push(...r.requestIds);
   if(!r.ok){failure=r.failure;break;}
   applied.push(e);
  }
  return withMarketingTenant(this.db,org,async tx=>{
   for(const e of applied)await tx.adLaunch.update({where:{id:e.launchId},data:{currentDailyBudgetMinor:e.afterMinor,version:{increment:1}}});
   const row=await tx.adBudgetMove.update({where:{id:plan.m.id},data:{status:failure?(applied.length?'PARTIALLY_APPLIED':'FAILED'):'APPLIED',mode:LIVE,failure,
    appliedBy:a.userId,appliedAt:this.now(),providerRequestIds:ids,version:{increment:1}}});
   await audit(tx,a,failure?'MOVE_FAILED':'MOVE_APPLIED','AdBudgetMove',plan.m.id,{auto,applied,requestIds:ids.slice(0,20),failure,externalEffectsAuthorized:true},
    {budgets:plan.budgets.map(x=>({launchId:x.launchId,dailyBudgetMinor:x.beforeMinor}))});
   return labelled(row,LIVE);
  });
 }
}
