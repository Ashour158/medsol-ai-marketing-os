import {canReceiveKpi} from './kpi-history.js';
import {BadRequestException,ConflictException,ForbiddenException,Injectable} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {isIndustryId,searchObservances} from '@medsol/contracts';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {holdsFine,resolveEffectivePermissions} from './effective-permissions.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {ReportingService,modelUsageEstimateMicros} from './reporting.service.js';
import {readOfflineJourneyInTransaction} from './marketing-read.service.js';
import {MarketingCommandCenterService} from './marketing-command-center.service.js';
import {CUSTOM_KPI_FIELD,parseLayout,WIDGET_CATALOG,widgetPermission,type DashboardSource,type DashboardWidget} from './dashboard-widgets.js';
// Close-out Z5b
import {authorize,offline} from './x1-work-planning-domain.js';
import {SYNTHETIC_CAMPAIGN_PLAN} from './synthetic-campaign-channel-plan.js';
const DAY=86400000,SHARED='__tenant_default__';
const iso=(d:Date)=>d.toISOString().slice(0,10);
export function dashboardFilters(q:Record<string,unknown>={},now=new Date()){
 const date=(v:unknown,fallback:string)=>{if(v===undefined)return fallback;if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||iso(new Date(v))!==v)throw new BadRequestException('Dates must be valid YYYY-MM-DD');return v;};
 if(Object.keys(q).some(k=>!['from','to','brandId','countries','industries'].includes(k)))throw new BadRequestException('Unknown dashboard filter');
 const to=date(q.to,iso(now)),from=date(q.from,iso(new Date(Date.parse(to)-29*DAY)));
 if(Date.parse(to)<Date.parse(from)||Date.parse(to)-Date.parse(from)>365*DAY)throw new BadRequestException('Date range limited to 366 inclusive days');
 const list=(v:unknown,max:number,valid:(s:string)=>boolean)=>{if(v===undefined||v==='')return [];if(typeof v!=='string'||v.length>1000)throw new BadRequestException('Invalid dashboard filter');const a=v.split(',').map(x=>x.trim());if(a.length>max||a.some(x=>!valid(x)))throw new BadRequestException('Invalid dashboard filter');return [...new Set(a)];};
 if(q.brandId!==undefined&&q.brandId!==''&&(typeof q.brandId!=='string'||! /^[A-Za-z0-9_-]{1,128}$/.test(q.brandId)))throw new BadRequestException('Invalid brand ID');
 return{from,to,range:{gte:new Date(from),lt:new Date(Date.parse(to)+DAY)},brandId:typeof q.brandId==='string'&&q.brandId?q.brandId:undefined,countries:list(q.countries,60,s=>/^[A-Z]{2}$/.test(s)),industries:list(q.industries,22,isIndustryId)};
}
export function approvalAge(hours:number){return hours<24?'Under 24h':hours<=72?'1–3 days':'Over 3 days';}
type WidgetData={source:string;value:unknown;simulated?:boolean;scope?:string;truncated?:boolean};
const widget=(source:string,value:unknown,extra:Omit<WidgetData,'source'|'value'>={}):WidgetData=>({source,value,...extra});
/** Brain/agent runs are produced by the offline fixture / nonbillable simulated model unless the operator has
 * enabled reasoning AND selected a real provider. Such runs are labelled simulated, like simulated publications. */
export function modelRunsSimulated(env:Readonly<Record<string,string|undefined>>):boolean{
 return env.MARKETING_AI_REASONING_ENABLED!=='true'||!['openai','anthropic','gemini'].includes(env.MARKETING_MODEL_PROVIDER??'disabled');
}
@Injectable()
export class DashboardService{
 env:Readonly<Record<string,string|undefined>>=process.env;
 constructor(private readonly db:PrismaService,private readonly reports:ReportingService,private readonly command:MarketingCommandCenterService){}
 private authorize(actor:VerifiedIdentity,p:string){if(!holdsFine(actor,p))throw new ForbiddenException('Marketing permission denied: '+p);}
 async read(actor:VerifiedIdentity,source:DashboardSource,q?:Record<string,unknown>){
  this.authorize(actor,'dashboard:view');if(source==='ai-usage')this.authorize(actor,'budget:view');
  const now=new Date(),f=dashboardFilters(q,now),organizationId=actor.organizationId;
  const result=await withMarketingTenant(this.db,organizationId,async tx=>{
   if(f.brandId&&!await tx.brand.findFirst({where:{organizationId,id:f.brandId},select:{id:true}}))throw new BadRequestException('Unknown tenant brand');
   const brand=f.brandId?{brandId:f.brandId}:{},period={organizationId,createdAt:f.range},widgets:Record<string,WidgetData>={};
   const brandCampaignIds=f.brandId?(await tx.campaign.findMany({where:{organizationId,...brand},select:{id:true}})).map(c=>c.id):undefined;
   const approvalWhere:Prisma.ApprovalWhereInput={organizationId,...(brandCampaignIds?{objectType:'Campaign',objectId:{in:brandCampaignIds}}:{})};
   const old=new Date(now.getTime()-72*3600000);
   if(source==='executive'||source==='campaigns'){
    const portfolio=await this.reports.build(tx,organizationId,'campaign-portfolio',{from:f.from,to:f.to,...brand});
    if(source==='executive')widgets.campaigns=widget('ReportingService:campaign-portfolio',Object.entries(portfolio.summary).filter(([k])=>k!=='campaigns').map(([status,count])=>({status,count})),{truncated:portfolio.truncated});
    else{
     const campaigns=await tx.campaign.findMany({where:{organizationId,...brand,updatedAt:f.range},include:{brand:{select:{name:true}}},orderBy:[{updatedAt:'desc'},{id:'asc'}],take:26});
     const rows=[];
     for(const c of campaigns.slice(0,25)){
      const latest=await tx.approval.findFirst({where:{organizationId,objectType:'Campaign',objectId:c.id},orderBy:[{createdAt:'desc'},{id:'desc'}],select:{decision:true}});
      const channelPlanCount=await tx.approval.count({where:{organizationId,objectType:SYNTHETIC_CAMPAIGN_PLAN,objectId:c.id}});
      const journey=c.brandId?await readOfflineJourneyInTransaction(tx,organizationId,c.id):null;
      rows.push({id:c.id,code:c.code,name:c.name,status:c.status,risk:c.riskLevel,brand:c.brand?.name??null,channelPlanCount,creativeRevisionCount:journey?.creativeAssets.filter(a=>a.publicationLinked).length??0,brandDraftRevisions:journey?.creativeAssets.length??0,latestApproval:latest?.decision??null,readinessPassed:journey?Object.values(journey.stages).filter(Boolean).length:null,readinessTotal:journey?Object.keys(journey.stages).length:null});
     }
     widgets.rows=widget('CampaignService / MarketingReadService:offlineJourney',rows,{simulated:true,truncated:campaigns.length>25});
    }
   }
   if(source==='executive'||source==='approvals'){
    const pending={...approvalWhere,decision:'PENDING' as const};
    const [total,overdue]=await Promise.all([tx.approval.count({where:pending}),tx.approval.count({where:{...pending,createdAt:{lt:old}}})]);
    if(source==='executive')widgets.approvals=widget('ApprovalService',{pending:total,overdue},{scope:f.brandId?'Campaign approvals for selected brand':'All current tenant approvals'});
    else{
     const groups=await tx.approval.groupBy({by:['objectType'],where:pending,_count:{_all:true}});
     const recent=await tx.approval.count({where:{...pending,createdAt:{gt:new Date(now.getTime()-DAY)}}});
     widgets.byType=widget('ApprovalService',groups.map(x=>({objectType:x.objectType,count:x._count._all})));
     widgets.age=widget('ApprovalService',[{age:'Under 24h',count:recent},{age:'1–3 days',count:total-recent-overdue},{age:'Over 3 days',count:overdue}]);
     const thirty=new Date(now.getTime()-30*DAY);
     const decided=await tx.approval.findMany({where:{...approvalWhere,decidedAt:{gte:thirty,lte:now}},select:{decision:true,createdAt:true,decidedAt:true},take:50001,orderBy:{decidedAt:'desc'}});
     const d=decided.slice(0,50000);
     widgets.decision=widget('ApprovalService',{averageHours:d.length?d.reduce((s,r)=>s+(r.decidedAt!.getTime()-r.createdAt.getTime())/3600000,0)/d.length:null,rejectionRatio:d.length?d.filter(r=>r.decision==='REJECTED').length/d.length:null,decided:d.length},{truncated:decided.length>50000});
     widgets.oldest=widget('ApprovalService',(await tx.approval.findMany({where:pending,take:10,orderBy:[{createdAt:'asc'},{id:'asc'}],select:{id:true,objectType:true,requestedBy:true,createdAt:true}})).map(r=>({...r,createdAt:r.createdAt.toISOString()})));
    }
   }
   if(source==='workload'){
    const rows=new Map<string,{owner:string;pending:number;overdue:number;campaignsCreated:number}>();
    const get=(id:string)=>{const r=rows.get(id)??{owner:id,pending:0,overdue:0,campaignsCreated:0};rows.set(id,r);return r;};
    const pending={...approvalWhere,decision:'PENDING' as const};
    for(const r of await tx.approval.groupBy({by:['requestedBy'],where:pending,_count:{_all:true}}))get(r.requestedBy??'UNASSIGNED').pending=r._count._all;
    for(const r of await tx.approval.groupBy({by:['requestedBy'],where:{...pending,createdAt:{lt:old}},_count:{_all:true}}))get(r.requestedBy??'UNASSIGNED').overdue=r._count._all;
    for(const r of await tx.auditEvent.groupBy({by:['actorId'],where:{organizationId,action:'CAMPAIGN_CREATED',occurredAt:f.range,...(brandCampaignIds?{objectId:{in:brandCampaignIds}}:{})},_count:{_all:true}}))get(r.actorId).campaignsCreated=r._count._all;
    widgets.rows=widget('ApprovalService / CampaignService audit',[...rows.values()]);
   }
   if(source==='executive'){
    const pubs=await tx.campaignPublication.groupBy({by:['status'],where:{...period,...(f.brandId?{campaign:{organizationId,...brand}}:{})},_count:{_all:true}});
    widgets.publications=widget('CampaignPublicationService',pubs.map(p=>({status:p.status,count:p._count._all})),{simulated:true});
    const runs=await tx.brainRun.groupBy({by:['status'],where:{organizationId,createdAt:{gte:new Date(now.getTime()-7*DAY)}},_count:{_all:true}});
    widgets.runs=widget('BrainRunLedgerService',runs.map(r=>({status:r.status,count:r._count._all})),{scope:'Tenant-wide last 7 days',...(modelRunsSimulated(this.env)?{simulated:true}:{})});
    widgets.notifications=widget('NotificationService',{unread:await tx.notification.count({where:{organizationId,userId:actor.userId,readAt:null}})});
    const moments=searchObservances({from:iso(now),to:iso(new Date(now.getTime()+29*DAY)),countries:f.countries,industries:f.industries,limit:1000});
    widgets.moments=widget('Observance catalog',moments.occurrences.map(o=>({name:o.name,start:o.startDate,prep:o.prepStartDate})),{truncated:moments.truncated});
   }
   if((source==='executive'&&holdsFine(actor,'budget:view'))||source==='ai-usage'){
    const from=source==='executive'?iso(new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),1))):f.from,to=source==='executive'?iso(now):f.to;
    const ai=await this.reports.build(tx,organizationId,'ai-usage',{from,to});
    widgets.cost=widget('ReportingService:ai-usage',{estimatedUsd:ai.summary.estimatedUsd,verifiedBilledUsd:ai.summary.verifiedBilledUsd,unverified:ai.rows.reduce((s,r)=>s+Number(r.unverified),0)},{scope:'Tenant-wide',truncated:ai.truncated});
    if(source==='ai-usage'){
     const dailyFrom=new Date(now.getTime()-29*DAY);dailyFrom.setUTCHours(0,0,0,0);
     const usage=await tx.modelUsage.findMany({where:{organizationId,createdAt:{gte:dailyFrom,lte:now}},select:{createdAt:true,status:true,actualMicros:true,reservedMicros:true},take:50001,orderBy:{createdAt:'desc'}});
     const days=Object.fromEntries(Array.from({length:30},(_,i)=>[iso(new Date(dailyFrom.getTime()+i*DAY)),0]));
     for(const u of usage.slice(0,50000)){const d=iso(u.createdAt);days[d]=(days[d]??0)+modelUsageEstimateMicros(u)/1000000;}
     widgets.daily=widget('ModelBudgetService / ReportingService',Object.entries(days).map(([day,estimatedUsd])=>({day,estimatedUsd})),{truncated:usage.length>50000});
     const runs=await tx.agentExecution.groupBy({by:['agentId','status'],where:{organizationId,startedAt:f.range},_count:{_all:true}});
     widgets.runs=widget('AgentService',runs.map(r=>({agent:r.agentId,status:r.status,count:r._count._all})),modelRunsSimulated(this.env)?{simulated:true}:{});
    }
   }
   return{organizationId,asOf:now.toISOString(),source,widgets,...(source==='workload'?{tasksSource:'NOT_AVAILABLE_UNTIL_E37'}:{})};
  });
  if(source==='executive'){const center=await this.command.snapshot(organizationId);result.widgets.incidents=widget('MarketingCommandCenterService',{open:center.incidentCoverage.total},{scope:'Tenant-wide'});}
  return result;
 }
 private async widgetCatalog(tx:Prisma.TransactionClient,actor:VerifiedIdentity){
  const {brandScope,permissions}=await resolveEffectivePermissions(tx,actor);
  const allowed=(source:string,field:string)=>permissions.includes(widgetPermission(source,field))&&
   (source!=='custom-kpis'||brandScope==='ALL');
  const catalog:Omit<DashboardWidget,'id'>[]=WIDGET_CATALOG.filter(w=>allowed(w.source,w.field));
  if(allowed('custom-kpis','kpis')){
   const definitions=await tx.customKpiDefinition.findMany({where:{organizationId:actor.organizationId},
    select:{id:true,name:true,status:true,definition:true,recipientIds:true},orderBy:{updatedAt:'desc'},take:200});
   for(const kpi of definitions)if(kpi.status==='APPROVED'&&canReceiveKpi(kpi,actor.userId,permissions))
    catalog.push({source:'custom-kpis',field:'kpi-'+kpi.id,type:'kpi',title:kpi.name});
  }
  return catalog;
 }

 async layouts(actor:VerifiedIdentity){
  this.authorize(actor,'dashboard:view');
  return withMarketingTenant(this.db,actor.organizationId,async tx=>{
   const organizationId=actor.organizationId;
   const [layouts,brands,catalog]=await Promise.all([
    tx.dashboardLayout.findMany({where:{organizationId,OR:[{userId:actor.userId,shared:false},{userId:SHARED,shared:true}]}}),
    tx.brand.findMany({where:{organizationId,status:'ACTIVE'},select:{id:true,name:true},orderBy:{name:'asc'},take:200}),
    this.widgetCatalog(tx,actor),
   ]);
   const accessible=new Set(catalog.map(w=>w.source+':'+w.field));
   const projected=layouts.map(layout=>({...layout,widgets:(Array.isArray(layout.widgets)?layout.widgets as unknown as DashboardWidget[]:[]).map(widget=>
    accessible.has(widget.source+':'+widget.field)?widget:{id:widget.id,size:widget.size,hidden:true},
   )}));
   return {organizationId,asOf:new Date().toISOString(),source:'DashboardService',catalog,layouts:projected,brands,...offline};
  });
 }

 async save(actor:VerifiedIdentity,raw:unknown,shared=false){
  this.authorize(actor,shared?'dashboard:manage':'dashboard:view');
  const input=parseLayout(raw),organizationId=actor.organizationId,userId=shared?SHARED:actor.userId;
  if(userId===SHARED&&!shared)throw new ForbiddenException('Reserved layout identity');
  if(input.widgets.some(w=>w.source==='ai-usage'||w.source==='executive'&&w.field==='cost'))this.authorize(actor,'budget:view');
  return withMarketingTenant(this.db,organizationId,async tx=>{
   // Close-out Z5b
   await authorize(tx,actor,shared||input.custom?'dashboard:manage':'dashboard:view');
   const catalog=await this.widgetCatalog(tx,actor);
   const allowed=new Set(catalog.map(w=>w.source+':'+w.field));
   if(input.widgets.some(widget=>!allowed.has(widget.source+':'+widget.field)))
    throw new ForbiddenException('You lack access to this source');
   const resolvedWidgets=input.widgets.map(widget=>CUSTOM_KPI_FIELD.test(widget.field)?
    {...widget,title:catalog.find(w=>w.source===widget.source&&w.field===widget.field)!.title}:widget);
   await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'dashboard:'+organizationId+':'+userId}))::text`;
   const prior=await tx.dashboardLayout.findUnique({where:{organizationId_userId_dashboardId:{organizationId,userId,dashboardId:input.dashboardId}}});
   if((prior?.version??0)!==input.expectedVersion)throw new ConflictException('Dashboard layout version changed');
   if(input.custom&&!prior&&await tx.dashboardLayout.count({where:{organizationId,userId,dashboardId:{startsWith:'custom-'}}})>=30)
    throw new ConflictException('Limit of 30 named dashboards');
   const widgets=resolvedWidgets as unknown as Prisma.InputJsonValue;
   const saved=prior?await tx.dashboardLayout.update({where:{id:prior.id},data:{widgets,title:input.title,version:{increment:1}}}):await tx.dashboardLayout.create({data:{organizationId,userId,dashboardId:input.dashboardId,widgets,shared,title:input.title}});
   await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',actorId:actor.userId,action:'DASHBOARD_LAYOUT_SAVED',objectType:'DashboardLayout',objectId:saved.id,correlationId:randomUUID(),after:{dashboardId:input.dashboardId,shared,version:saved.version,title:saved.title,...offline}}});
   return {...saved,...offline};
  });
 }
}
