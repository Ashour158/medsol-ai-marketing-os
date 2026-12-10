// Blueprint: WF97
import {BadRequestException} from '@nestjs/common';
import type {PrismaClient} from '@prisma/client';
import {withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {holdsFine} from './effective-permissions.js';
import {authorize} from './x1-work-planning-domain.js';
import {dashboardFilters,type DashboardService} from './dashboard.service.js';
import type {ModelBudgetService} from './model-budget.service.js';
import type {MarketingCommandCenterService} from './marketing-command-center.service.js';
import {RevenueBriefOperations} from './revenue-brief.service.js';
import {approvalInboxPage} from './approval-inbox.js';
import {isSimulatedSource,type SpendFigure} from './revenue-brief.js';
import {aiQuality,approvalAging,budgetByCurrency,channelResults,fig,leadTrend,type StrategyInput} from './cmo-dashboard.js';

/** v2.8 Part XIV WF97: read-only CMO command dashboard composed from the owning services. No writes, no model calls. */
const DAY=86400000,LAUNCH_COMMITTED=['APPROVED','LAUNCHING','LAUNCHED','OUTCOME_UNKNOWN','SIMULATED','SIMULATED_ACTIVE'];
const INBOX_PAGES=8;
type Unavailable={available:false;reason:string};
const unavailable=(permission:string):Unavailable=>({available:false,reason:'Requires '+permission});
export const CMO_LINKS={budget:'/app/budget',strategy:'/app/strategy',ads:'/app/ads',growth:'/app/growth',leads:'/app/leads',approvals:'/app/approvals',
 campaigns:'/app/campaigns',content:'/app/content',creative:'/app/creative',motion:'/app/motion',workforce:'/app/workforce',operations:'/app/operations'} as const;

export class CmoDashboardOperations{
 private readonly revenue:RevenueBriefOperations;
 constructor(private readonly db:PrismaClient,private readonly dashboards:DashboardService,private readonly budgets:ModelBudgetService,private readonly command:MarketingCommandCenterService){
  this.revenue=new RevenueBriefOperations(db);
 }
 async read(actor:VerifiedIdentity,query:Record<string,unknown>={},now=new Date()){
  const f=dashboardFilters(query,now),org=actor.organizationId;
  const canBudget=holdsFine(actor,'budget:view'),canAnalytics=holdsFine(actor,'analytics:view');
  const core=await withMarketingTenant(this.db,org,async tx=>{
   // Tenant-wide money and pipeline figures: brand-scoped users are refused, as in WF95.
   await authorize(tx,actor,'dashboard:view');
   if(f.brandId&&!await tx.brand.findFirst({where:{organizationId:org,id:f.brandId},select:{id:true}}))throw new BadRequestException('Unknown tenant brand');
   const brand=f.brandId?{brandId:f.brandId}:{};
   const campaignIds=f.brandId?(await tx.campaign.findMany({where:{organizationId:org,...brand},select:{id:true}})).map(c=>c.id):undefined;
   const inCampaigns=campaignIds?{campaignId:{in:campaignIds}}:{};
   let budget=null;
   if(canBudget){
    const plan=await tx.marketingPlanLine.findMany({where:{organizationId:org,status:'APPROVED',...brand},select:{currency:true,plannedMinor:true},take:5000});
    const profiles=await tx.governedProfile.findMany({where:{organizationId:org,kind:'CAMPAIGN_STRATEGY',status:'APPROVED',...(campaignIds?{scopeKey:{in:campaignIds}}:{})},orderBy:[{scopeKey:'asc'},{version:'desc'}],select:{scopeKey:true,content:true},take:2000});
    const seen=new Set<string>(),strategies:StrategyInput[]=[];
    for(const p of profiles){if(seen.has(p.scopeKey))continue;seen.add(p.scopeKey);const c=p.content as {currency?:unknown;budgetCapMinor?:unknown;tactics?:unknown};
     if(typeof c?.currency!=='string')continue;
     strategies.push({currency:c.currency,budgetCapMinor:typeof c.budgetCapMinor==='number'?c.budgetCapMinor:null,tactics:Array.isArray(c.tactics)?c.tactics.map(t=>({budgetMinor:typeof (t as {budgetMinor?:unknown}).budgetMinor==='number'?(t as {budgetMinor:number}).budgetMinor:0})):[]});}
    const launches=await tx.adLaunch.findMany({where:{organizationId:org,status:{in:LAUNCH_COMMITTED},...inCampaigns,startsAt:{lt:f.range.lt},endsAt:{gte:f.range.gte}},select:{currency:true,currentDailyBudgetMinor:true,startsAt:true,endsAt:true,mode:true},take:5000});
    const obs=await tx.marketingMetricObservation.findMany({where:{organizationId:org,metricKey:'spend_micros',observedAt:f.range,status:{in:['REVIEWED','QUARANTINED']},currency:{not:null},...inCampaigns},select:{campaignId:true,currency:true,value:true,status:true,sourceSystem:true},take:50001});
    budget={rows:budgetByCurrency({plan,strategies,
     commitments:launches.map(l=>({currency:l.currency,dailyMinor:l.currentDailyBudgetMinor,startsAt:l.startsAt,endsAt:l.endsAt,mode:l.mode})),
     spend:obs.slice(0,50000).map((o):SpendFigure=>({campaignId:o.campaignId,currency:o.currency!,micros:o.value,reviewed:o.status==='REVIEWED',simulated:isSimulatedSource(o.sourceSystem)}))}),
     truncated:obs.length>50000,currencyNote:'Each currency is shown separately; amounts are never converted or summed across currencies.',href:CMO_LINKS.budget};
   }
   let pipeline=null;
   if(canAnalytics){
    const leads=await tx.marketingLeadRecord.findMany({where:{organizationId:org,createdAt:f.range},select:{createdAt:true,stage:true},take:50001});
    const publications=await tx.campaignPublication.findMany({where:{organizationId:org,createdAt:f.range,...inCampaigns},select:{copyVariant:{select:{channel:true}}},take:20000});
    pipeline={trend:fig(leadTrend(leads.slice(0,50000),f.from,f.to),'LeadCaptureOperations: MarketingLeadRecord by created week','RECORDED',false,f.brandId?'Lead records carry no brand; trend is tenant-wide':undefined),
     publications:publications.map(p=>({channel:p.copyVariant?.channel??null})),truncated:leads.length>50000};
   }
   const statuses=await tx.campaign.groupBy({by:['status'],where:{organizationId:org,...brand},_count:{_all:true}});
   const [copy,motion,drafts,creative]=await Promise.all([
    tx.copyVariant.count({where:{organizationId:org,status:'IN_REVIEW',...inCampaigns}}),
    tx.motionProject.count({where:{organizationId:org,status:'IN_REVIEW',...brand}}),
    tx.contentDraft.count({where:{organizationId:org,status:'IN_REVIEW',...brand}}),
    tx.approval.count({where:{organizationId:org,decision:'PENDING',objectType:'CreativeAssetRevision'}}),
   ]);
   const production={campaignsByPhase:fig(statuses.map(s=>({status:s.status,count:s._count._all})),'CampaignService','RECORDED',false),
    awaitingReview:[
     {kind:'copy',...fig(copy,'CopyVariant (IN_REVIEW)','PENDING',false),href:CMO_LINKS.content},
     {kind:'creative',...fig(creative,'ApprovalService: CreativeAssetRevision (PENDING)','PENDING',false,f.brandId?'Tenant-wide':undefined),href:CMO_LINKS.creative},
     {kind:'storyboards',...fig(motion,'MotionProject (IN_REVIEW)','PENDING',false),href:CMO_LINKS.motion},
     {kind:'drafts',...fig(drafts,'ContentDraft (IN_REVIEW)','PENDING',false),href:CMO_LINKS.content}],href:CMO_LINKS.campaigns};
   // Universal approvals inbox (all items the viewer may see), scanned a bounded number of pages.
   const inbox=[];let cursor:string|null=null,pages=0;
   do{const page:{items:{objectType:string;createdAt:Date;workspacePath?:string|null;canVote?:boolean;canDecideInWorkspace?:boolean}[];nextCursor:string|null}=
     await approvalInboxPage(tx,actor,{view:'all',...(f.brandId?{brandId:f.brandId}:{}),...(cursor?{cursor}:{})},now);
    inbox.push(...page.items);cursor=page.nextCursor;pages++;}while(cursor&&pages<INBOX_PAGES);
   const approvals={...fig(approvalAging(inbox,now),'ApprovalService: universal approvals inbox','PENDING',false),truncated:!!cursor,href:CMO_LINKS.approvals};
   // Part XV (E26/WF63): how people received AI output in the window (drafts carry a brand; runs are tenant-wide).
   const draftRows=await tx.contentDraft.findMany({where:{organizationId:org,createdAt:f.range,...brand},select:{id:true,source:true,status:true},take:5001});
   const edited=new Set((await tx.voiceEditEvidence.findMany({where:{organizationId:org,draftId:{in:draftRows.slice(0,5000).map(d=>d.id)}},select:{draftId:true}})).map(e=>e.draftId));
   const runRows=await tx.brainRun.groupBy({by:['status'],where:{organizationId:org,createdAt:f.range},_count:{_all:true}});
   const quality={...fig(aiQuality(draftRows.slice(0,5000).map(d=>({source:d.source,status:d.status,edited:edited.has(d.id)})),runRows.map(r=>({status:r.status,count:r._count._all}))),
    'ContentDraft outcomes + VoiceEditEvidence + BrainRun status','RECORDED',draftRows.some(d=>d.source!=='AI_MODEL'),
    'Edited means a person changed AI text before use; template and simulated drafts are listed separately and are not AI-written.'),truncated:draftRows.length>5000,href:CMO_LINKS.workforce};
   return{budget,pipeline,production,approvals,quality};
  });
  let channels=null;
  if(canAnalytics){
   const days=Math.min(90,Math.max(1,Math.round((now.getTime()-f.range.gte.getTime())/DAY)));
   const brief=await this.revenue.brief(actor,{days},now);
   const campaignFilter=f.brandId?new Set((await withMarketingTenant(this.db,org,tx=>tx.campaign.findMany({where:{organizationId:org,brandId:f.brandId!},select:{id:true}}))).map(c=>c.id)):null;
   const rows=campaignFilter?brief.rows.filter(r=>campaignFilter.has(r.campaignId)):brief.rows;
   channels={...fig(channelResults(rows,core.pipeline?.publications??[]),'RevenueBriefOperations (WF95) + CampaignPublicationService','RECORDED',rows.some(r=>r.simulatedLeads>0),
    'Real leads only in lead/qualified/opportunity/customer counts; simulated leads shown separately. Publications are simulated unless a live connector posted them.'),
    windowDays:days,customersSource:brief.customers.source,href:CMO_LINKS.growth};
  }
  let ai=null;
  if(canBudget){
   const usage=await this.dashboards.read(actor,'ai-usage',{from:f.from,to:f.to});
   const cost=usage.widgets.cost as {value:{estimatedUsd:number;verifiedBilledUsd:number;unverified:number}}|undefined;
   const budget=await this.budgets.summary(org);
   ai={estimatedUsd:fig(cost?.value.estimatedUsd??0,'ReportingService:ai-usage','ESTIMATED',false),
    verifiedBilledUsd:fig(cost?.value.verifiedBilledUsd??0,'ReportingService:ai-usage','VERIFIED',false),
    monthlyBudget:budget.enabled?fig({limitMicros:budget.limitMicros,spentMicros:budget.spentMicros,reservedMicros:budget.reservedMicros},'ModelBudgetService','ESTIMATED',false,'Current UTC month, USD micros'):fig(null,'ModelBudgetService','NOT_AVAILABLE',false,'No AI budget configured'),
    runs:usage.widgets.runs??null,href:CMO_LINKS.workforce};
  }
  const center=await this.command.snapshot(org);
  const incidents={...fig({open:center.incidentCoverage.total,shown:center.incidentCoverage.shown},'MarketingCommandCenterService','RECORDED',false),href:CMO_LINKS.operations};
  const p=core.pipeline;
  return{organizationId:org,asOf:now.toISOString(),filters:{from:f.from,to:f.to,brandId:f.brandId??null},
   budget:core.budget??unavailable('budget:view'),
   channels:channels??unavailable('analytics:view'),
   pipeline:p?{trend:p.trend,truncated:p.truncated,href:CMO_LINKS.leads}:unavailable('analytics:view'),
   approvals:core.approvals,production:core.production,aiQuality:core.quality,ai:ai??unavailable('budget:view'),incidents,
   aiGenerated:false as const,authorizesActions:false as const,externalEffectsAuthorized:false as const};
 }
}
