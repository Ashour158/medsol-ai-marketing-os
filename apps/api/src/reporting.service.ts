import {BadRequestException,ForbiddenException,Injectable,NotFoundException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {searchObservances} from '@medsol/contracts';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {fallbackFinePermissions,holdsFine} from './effective-permissions.js';
import {REPORT_CATALOG,nextRunAt,parseReportParams,reportDefinition,type Cadence,type ReportParams,type ReportResult} from './report-catalog.js';
// Close-out Z5b
import {canReceiveKpi} from './kpi-history.js';
import {aiQuality,cmoSummaryRows} from './cmo-dashboard.js';
import {QUALIFIED_STAGES,attributionLabel,attributionRule,isSimulatedSource} from './revenue-brief.js';
import {effectiveSettingsInTransaction} from './settings.service.js';
import {authorize} from './x1-work-planning-domain.js';
import {marketWatchRows} from './wf21-market-watch-report.js';
import {evaluateKpi,metricById,type KpiDefinitionInput} from './custom-kpi.js';
import type {VerifiedIdentity} from './oidc-identity.js';
// Part XV C9c (WF75)
import {applyTemplate,templateAction,templateInput,templateTransition,unknownColumns,type KpiFigure} from './wf75-report-templates.js';
import {assertVersion,audit,exact,identifier,json,lock,offline,str} from './x1-work-planning-domain.js';

/** K2 reporting owner: read-only reports over canonical owners plus audited schedules. */
const MAX_ROWS=5000;
const DAY=86400000;
const range=(p:ReportParams)=>({gte:new Date(p.from+'T00:00:00Z'),lt:new Date(Date.parse(p.to+'T00:00:00Z')+DAY)});
const micros=(v:bigint|null|undefined)=>v===null||v===undefined?0:Number(v);
export const modelUsageEstimateMicros=(u:{status:string;actualMicros:bigint|null;reservedMicros:bigint})=>u.status==='RELEASED'?0:micros(u.actualMicros??u.reservedMicros);
const usd=(m:number)=>Math.round(m/10_000)/100;

@Injectable()
export class ReportingService{
 constructor(private readonly db:PrismaService){}
 catalog(identity:VerifiedIdentity){
  const fine=fallbackFinePermissions(identity);
  return{organizationId:identity.organizationId,reports:REPORT_CATALOG.filter(r=>fine.includes(r.permission)),mutatesState:false as const};
 }
 async run(identity:VerifiedIdentity,reportId:string,query:Record<string,unknown>|undefined):Promise<ReportResult>{
  const def=reportDefinition(reportId);
  if(!holdsFine(identity,def.permission))throw new ForbiddenException('Marketing permission denied: '+def.permission);
  const p=parseReportParams(def,query);
  return withMarketingTenant(this.db,identity.organizationId,tx=>this.checkedBuild(tx,identity,def.id,p));
 }
 private async checkedBuild(tx:Prisma.TransactionClient,identity:VerifiedIdentity,reportId:string,p:ReportParams){
  const def=reportDefinition(reportId);
  if(!holdsFine(identity,def.permission))throw new ForbiddenException('Marketing permission denied: '+def.permission);
  if(def.id==='custom-kpis')await authorize(tx,identity,'reports:view');
  if(def.id==='cmo-summary')await authorize(tx,identity,'dashboard:view');
  return this.build(tx,identity.organizationId,def.id,p,identity);
 }
 // ── Part XV C9c (WF75): report templates ──
 async listTemplates(identity:VerifiedIdentity){
  const org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,identity,'reports:view');
   const rows=await tx.marketingReportTemplate.findMany({where:{organizationId:org},orderBy:{updatedAt:'desc'},take:200});
   const fine=fallbackFinePermissions(identity);
   return{organizationId:org,templates:rows.filter(t=>fine.includes(reportDefinition(t.sourceReportId).permission)),...offline,mutatesState:false as const};
  });
 }
 async createTemplate(identity:VerifiedIdentity,raw:unknown){
  const d=templateInput(raw),org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,identity,'reports:manage');
   const today=new Date().toISOString().slice(0,10);
   const probe=await this.checkedBuild(tx,identity,d.sourceReportId,parseReportParams(reportDefinition(d.sourceReportId),{from:today,to:today}));
   const missing=unknownColumns(d.columns,probe.columns);
   if(missing.length)throw new BadRequestException('columns not in '+d.sourceReportId+': '+missing.join(', '));
   await this.templateKpis(tx,identity,d.kpiIds,true);
   const row=await tx.marketingReportTemplate.create({data:{organizationId:org,...d,columns:json(d.columns),kpiIds:json(d.kpiIds),createdBy:identity.userId}});
   await audit(tx,identity,'REPORT_TEMPLATE_CREATED','MarketingReportTemplate',row.id,{name:d.name,sourceReportId:d.sourceReportId,columns:d.columns.length,kpis:d.kpiIds.length});
   return{...row,...offline};
  });
 }
 async templateAction(identity:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','action'],['note']),action=templateAction(b.action),org=identity.organizationId;
  const note=b.note===undefined?null:str(b.note,500);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,identity,'reports:manage');
   await lock(tx,org,'report-template');
   const t=await tx.marketingReportTemplate.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!t)throw new NotFoundException('Report template not found');
   assertVersion(t,b.expectedVersion);
   const status=templateTransition(t,action,identity.userId);
   // The reviewer must be able to see what they approve: the source report and every KPI in it.
   if(action==='APPROVE'){
    if(!holdsFine(identity,reportDefinition(t.sourceReportId).permission))throw new ForbiddenException('Marketing permission denied: '+reportDefinition(t.sourceReportId).permission);
    await this.templateKpis(tx,identity,t.kpiIds as string[],true);
   }
   const row=await tx.marketingReportTemplate.update({where:{id:t.id},data:{status,version:{increment:1},
    ...(action==='SUBMIT'?{submittedBy:identity.userId,reviewedBy:null,reviewedAt:null,reviewNote:null}:{}),
    ...(action==='APPROVE'?{reviewedBy:identity.userId,reviewedAt:new Date(),reviewNote:note}:{}),
    ...(action==='REJECT'?{submittedBy:null,reviewNote:note}:{})}});
   await audit(tx,identity,'REPORT_TEMPLATE_'+action,'MarketingReportTemplate',t.id,{status,note:action==='APPROVE'||action==='REJECT'?note:undefined},{status:t.status});
   return{...row,...offline};
  });
 }
 async runTemplate(identity:VerifiedIdentity,id:unknown,query:Record<string,unknown>|undefined){
  const org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,identity,'reports:view');
   const t=await tx.marketingReportTemplate.findFirst({where:{organizationId:org,id:identifier(id),status:'APPROVED'}});
   if(!t)throw new NotFoundException('Approved report template not found');
   const r=await this.checkedBuild(tx,identity,t.sourceReportId,parseReportParams(reportDefinition(t.sourceReportId),query));
   return applyTemplate(r,{id:t.id,name:t.name,columns:t.columns as string[]},await this.templateKpis(tx,identity,t.kpiIds as string[],false));
  });
 }
 /** Approved custom KPIs of a template. `strict` refuses ones that are missing or that the actor may not see. */
 private async templateKpis(tx:Prisma.TransactionClient,identity:VerifiedIdentity,ids:readonly string[],strict:boolean):Promise<KpiFigure[]>{
  if(!ids.length)return[];
  const rows=await tx.customKpiDefinition.findMany({where:{organizationId:identity.organizationId,id:{in:[...ids]},status:'APPROVED'}});
  const permissions=fallbackFinePermissions(identity);
  if(strict&&rows.length!==ids.length)throw new BadRequestException('kpiIds: only approved custom KPIs can be used');
  const out:KpiFigure[]=[];
  for(const id of ids){
   const k=rows.find(x=>x.id===id);
   if(!k)continue;
   const allowed=canReceiveKpi(k,identity.userId,permissions);
   if(strict&&!allowed)throw new ForbiddenException('You lack access to the source of KPI '+k.name);
   if(!allowed){out.push({kpiId:id,name:k.name,value:null,status:'HIDDEN',allowed:false});continue;}
   const v=await evaluateKpi(tx,identity.organizationId,k.definition as KpiDefinitionInput);
   out.push({kpiId:id,name:k.name,value:v.value,status:v.status,allowed:true});
  }
  return out;
 }
 /** Builds a report inside an existing tenant transaction (also used by scheduled delivery). */
 async build(tx:Prisma.TransactionClient,organizationId:string,reportId:string,p:ReportParams,actor?:VerifiedIdentity):Promise<ReportResult>{
  const def=reportDefinition(reportId);
  const base={reportId,title:def.title,organizationId,generatedAt:new Date().toISOString(),from:p.from,to:p.to,simulated:def.simulated,mutatesState:false as const};
  switch(reportId){
   case 'campaign-portfolio':{
    const rows=await tx.campaign.findMany({where:{organizationId,updatedAt:range(p),...(p.status?{status:p.status as never}:{}),...(p.brandId?{brandId:p.brandId}:{})},
     orderBy:{updatedAt:'desc'},take:MAX_ROWS+1,select:{code:true,name:true,status:true,riskLevel:true,brandId:true,updatedAt:true}});
    const byStatus:Record<string,number>={};
    for(const r of rows.slice(0,MAX_ROWS))byStatus[r.status]=(byStatus[r.status]??0)+1;
    return{...base,columns:[{key:'code',label:'Code'},{key:'name',label:'Campaign'},{key:'status',label:'Status'},{key:'risk',label:'Risk'},{key:'brandId',label:'Brand'},{key:'updatedAt',label:'Updated'}],
     rows:rows.slice(0,MAX_ROWS).map(r=>({code:r.code,name:r.name,status:r.status,risk:r.riskLevel,brandId:r.brandId,updatedAt:r.updatedAt.toISOString()})),
     summary:{campaigns:Math.min(rows.length,MAX_ROWS),...byStatus},notes:[],truncated:rows.length>MAX_ROWS};
   }
   case 'approvals-sla':{
    const rows=await tx.approval.findMany({where:{organizationId,createdAt:range(p)},orderBy:{createdAt:'desc'},take:MAX_ROWS+1,
     select:{objectType:true,objectId:true,riskLevel:true,decision:true,requestedBy:true,decidedBy:true,createdAt:true,decidedAt:true}});
    const hours=rows.filter(r=>r.decidedAt).map(r=>(r.decidedAt!.getTime()-r.createdAt.getTime())/3600000).sort((a,b)=>a-b);
    const median=hours.length?hours[Math.floor(hours.length/2)]!:null;
    return{...base,columns:[{key:'objectType',label:'Object'},{key:'objectId',label:'Object id'},{key:'risk',label:'Risk'},{key:'decision',label:'Decision'},{key:'requestedAt',label:'Requested'},{key:'decidedAt',label:'Decided'},{key:'hours',label:'Hours to decision'}],
     rows:rows.slice(0,MAX_ROWS).map(r=>({objectType:r.objectType,objectId:r.objectId,risk:r.riskLevel,decision:r.decision,requestedAt:r.createdAt.toISOString(),
      decidedAt:r.decidedAt?.toISOString()??null,hours:r.decidedAt?Math.round((r.decidedAt.getTime()-r.createdAt.getTime())/360000)/10:null})),
     summary:{requested:Math.min(rows.length,MAX_ROWS),pending:rows.filter(r=>r.decision==='PENDING').length,
      approved:rows.filter(r=>r.decision==='APPROVED'||r.decision==='APPROVED_WITH_CONDITIONS').length,rejected:rows.filter(r=>r.decision==='REJECTED').length,
      medianHoursToDecision:median===null?'n/a':Math.round(median*10)/10},notes:[],truncated:rows.length>MAX_ROWS};
   }
   case 'marketing-moments':{
    const r=searchObservances({from:p.from,to:p.to,countries:p.countries??[],industries:p.industries??[],limit:1000});
    return{...base,columns:[{key:'start',label:'Start'},{key:'end',label:'End'},{key:'name',label:'Moment'},{key:'category',label:'Type'},{key:'countries',label:'Countries'},{key:'sensitivity',label:'Tone'},{key:'certainty',label:'Date certainty'},{key:'prepFrom',label:'Prepare from'}],
     rows:r.occurrences.map(o=>({start:o.startDate,end:o.endDate,name:o.name,category:o.category,countries:o.countries==='GLOBAL'?'GLOBAL':o.countries.join(' '),
      sensitivity:o.sensitivity,certainty:o.dateCertainty,prepFrom:o.prepStartDate})),
     summary:{moments:r.occurrences.length,undated:r.undated.length},notes:r.undated.map(u=>u.name+': '+u.reason),truncated:r.truncated};
   }
   case 'ai-usage':{
    const usage=await tx.modelUsage.findMany({where:{organizationId,createdAt:range(p)},take:50000,
     select:{agentId:true,status:true,inputTokens:true,outputTokens:true,reservedMicros:true,actualMicros:true,verifiedBilledMicros:true,billingStatus:true}});
    const by=new Map<string,{agent:string;requests:number;input:number;output:number;estimated:number;billed:number;unverified:number}>();
    for(const u of usage){
     const a=by.get(u.agentId)??{agent:u.agentId,requests:0,input:0,output:0,estimated:0,billed:0,unverified:0};
     a.requests++;a.input+=u.inputTokens??0;a.output+=u.outputTokens??0;a.estimated+=modelUsageEstimateMicros(u);
     if(u.verifiedBilledMicros!==null)a.billed+=micros(u.verifiedBilledMicros);else a.unverified++;
     by.set(u.agentId,a);
    }
    const rows=[...by.values()].sort((a,b)=>b.estimated-a.estimated);
    const runs=await tx.brainRun.groupBy({by:['status'],where:{organizationId,createdAt:range(p)},_count:{_all:true}});
    return{...base,columns:[{key:'agent',label:'Agent'},{key:'requests',label:'Requests'},{key:'input',label:'Input tokens'},{key:'output',label:'Output tokens'},{key:'estimatedUsd',label:'Estimated cost (USD)'},{key:'billedUsd',label:'Verified billed (USD)'},{key:'unverified',label:'Unverified requests'}],
     rows:rows.map(a=>({agent:a.agent,requests:a.requests,input:a.input,output:a.output,estimatedUsd:usd(a.estimated),billedUsd:usd(a.billed),unverified:a.unverified})),
     summary:{requests:usage.length,estimatedUsd:usd(rows.reduce((s,a)=>s+a.estimated,0)),verifiedBilledUsd:usd(rows.reduce((s,a)=>s+a.billed,0)),
      ...Object.fromEntries(runs.map(r=>['brainRuns'+r.status,r._count._all]))},
     notes:['Estimated cost is a usage-price estimate for budgeting, not an invoice. Verified billed cost appears only after provider reconciliation.'],truncated:usage.length>=50000};
   }
   case 'audit-activity':{
    const rows=await tx.auditEvent.groupBy({by:['action','actorType'],where:{organizationId,occurredAt:range(p)},_count:{_all:true},orderBy:{_count:{action:'desc'}},take:500});
    const actors=await tx.auditEvent.groupBy({by:['actorId'],where:{organizationId,occurredAt:range(p)},_count:{_all:true},orderBy:{_count:{actorId:'desc'}},take:10});
    return{...base,columns:[{key:'action',label:'Action'},{key:'actorType',label:'Actor type'},{key:'count',label:'Events'}],
     rows:rows.map(r=>({action:r.action,actorType:r.actorType,count:r._count._all})),
     summary:{events:rows.reduce((s,r)=>s+r._count._all,0),distinctActions:rows.length,mostActiveActor:actors[0]?.actorId??'n/a'},notes:[],truncated:rows.length>=500};
   }
   case 'market-watches':{
    const rows=await tx.marketingResearchWatch.findMany({where:{organizationId,lastEvaluatedAt:range(p)},orderBy:{lastEvaluatedAt:'desc'},take:MAX_ROWS+1,
     select:{topic:true,sector:true,status:true,lastEvaluatedAt:true,lastEvaluation:true}});
    const out=marketWatchRows(rows.slice(0,MAX_ROWS));
    return{...base,columns:[{key:'topic',label:'Topic'},{key:'sector',label:'Sector'},{key:'watch',label:'Watch'},{key:'result',label:'Result'},{key:'evidence',label:'Evidence'},
     {key:'added',label:'Added'},{key:'removed',label:'Removed'},{key:'sources',label:'Source hosts'},{key:'freshness',label:'Freshness'},{key:'evaluatedAt',label:'Evaluated'}],
     rows:out,summary:{watches:out.length,changed:out.filter(r=>r.result==='EVIDENCE_CHANGED').length,independentlyVerified:0},
     notes:['Watches use reviewed internal evidence only. Nothing is independently verified, and no market share or market size is claimed.'],truncated:rows.length>MAX_ROWS};
   }
   case 'custom-kpis':{
    // Close-out Z5b
    const permissions=fallbackFinePermissions(actor??{role:'VIEWER'});
    const kpis=await tx.customKpiDefinition.findMany({where:{organizationId,status:'APPROVED'},orderBy:{name:'asc'},take:200});
    const rows:Record<string,string|number|null>[]=[];
    for(const k of kpis){
     if(!canReceiveKpi(k,actor?.userId??'',permissions))continue;
     const d=k.definition as KpiDefinitionInput,metric=metricById(d.metricId)!;
     const result=await evaluateKpi(tx,organizationId,d);
     rows.push({kpi:k.name,metric:metric.label,value:result.value,target:d.target,status:result.status,
      window:result.period.from+' to '+result.period.to,source:metric.source+(metric.simulated?' (synthetic)':'')});
    }
    return{...base,columns:[{key:'kpi',label:'KPI'},{key:'metric',label:'Metric'},{key:'value',label:'Value'},{key:'target',label:'Target'},{key:'status',label:'Status'},
     {key:'window',label:'Window'},{key:'source',label:'Source'}],rows,summary:{kpis:rows.length,onTrack:rows.filter(r=>r.status==='ON_TRACK').length,
     noData:rows.filter(r=>r.status==='NO_DATA').length},notes:['Each KPI uses its own approved rolling window.','No data means the source has no records yet; it is never shown as zero.'],truncated:kpis.length>=200};
   }
   case 'cmo-summary':{
    // Part XV (WF75/WF97): figures follow the viewer's own permissions, as on the CMO dashboard.
    const can=(x:'budget:view'|'analytics:view')=>!!actor&&holdsFine(actor,x),r=range(p);
    const plan=can('budget:view')?await tx.marketingPlanLine.findMany({where:{organizationId,status:'APPROVED'},select:{currency:true,plannedMinor:true},take:5000}):null;
    const spend=can('budget:view')?(await tx.marketingMetricObservation.findMany({where:{organizationId,metricKey:'spend_micros',observedAt:r,status:{in:['REVIEWED','QUARANTINED']},currency:{not:null}},
     select:{currency:true,value:true,status:true,sourceSystem:true},take:50000})).map(o=>({currency:o.currency!,micros:o.value,reviewed:o.status==='REVIEWED',simulated:isSimulatedSource(o.sourceSystem)})):null;
    let leads=null,label=null;
    if(can('analytics:view')){
     const caps=await tx.marketingLeadCapture.findMany({where:{organizationId,createdAt:r},select:{leadRecordId:true,origin:true},take:50000});
     const real=[...new Set(caps.filter(c=>c.origin==='REAL').map(c=>c.leadRecordId))];
     const qualified=await tx.marketingLeadRecord.count({where:{organizationId,id:{in:real},stage:{in:[...QUALIFIED_STAGES]}}});
     leads={real:real.length,simulated:new Set(caps.filter(c=>c.origin!=='REAL').map(c=>c.leadRecordId)).size,qualified};
     label=attributionLabel(attributionRule(await effectiveSettingsInTransaction(tx,organizationId)));
    }
    const pending=await tx.approval.findMany({where:{organizationId,decision:'PENDING'},select:{createdAt:true},orderBy:{createdAt:'asc'},take:1});
    const pendingCount=await tx.approval.count({where:{organizationId,decision:'PENDING'}});
    const campaigns=await tx.campaign.groupBy({by:['status'],where:{organizationId},_count:{_all:true}});
    const draftRows=await tx.contentDraft.findMany({where:{organizationId,createdAt:r,source:'AI_MODEL'},select:{id:true,source:true,status:true},take:5000});
    const edited=new Set((await tx.voiceEditEvidence.findMany({where:{organizationId,draftId:{in:draftRows.map(d=>d.id)}},select:{draftId:true}})).map(e=>e.draftId));
    const q=aiQuality(draftRows.map(d=>({source:d.source,status:d.status,edited:edited.has(d.id)})),[]).drafts[0];
    const rows=cmoSummaryRows({plan,spend,leads,attributionLabel:label,
     approvals:{pending:pendingCount,oldestDays:pending[0]?Math.floor((Date.now()-pending[0].createdAt.getTime())/86400000):null},
     campaigns:campaigns.map(c=>({status:c.status,count:c._count._all})),
     drafts:{total:q?.total??0,keptAsWritten:q?.keptAsWritten??0,edited:q?.edited??0,discarded:q?.discarded??0}});
    return{...base,columns:[{key:'area',label:'Area'},{key:'figure',label:'Figure'},{key:'value',label:'Value'},{key:'source',label:'Source'},{key:'state',label:'Review state'}],
     rows,summary:{figures:rows.length,approvalsWaiting:pendingCount},
     notes:['Each currency is shown separately; amounts are never converted or summed.','Figures you lack permission for are left out. Open the CMO dashboard for the full view.',
      'Scheduled copies go only to active users inside your organization, and each person sees what their own role allows.'],truncated:false};
   }
   case 'publication-simulations':{
    const rows=await tx.campaignPublication.groupBy({by:['status'],where:{organizationId,createdAt:range(p)},_count:{_all:true}});
    return{...base,columns:[{key:'status',label:'Status'},{key:'count',label:'Publication intents'}],
     rows:rows.map(r=>({status:r.status,count:r._count._all})),summary:{intents:rows.reduce((s,r)=>s+r._count._all,0)},
     notes:['Sandbox only: no post is published to a real network at launch.'],truncated:false};
   }
  }
  throw new BadRequestException('Unknown report');
 }

 async listSchedules(identity:VerifiedIdentity){
  if(!holdsFine(identity,'reports:view'))throw new ForbiddenException('Marketing permission denied: reports:view');
  return withMarketingTenant(this.db,identity.organizationId,async tx=>({organizationId:identity.organizationId,
   schedules:(await tx.reportSchedule.findMany({where:{organizationId:identity.organizationId},orderBy:{createdAt:'desc'},take:200}))
    .map(s=>({id:s.id,reportId:s.reportId,cadence:s.cadence,params:s.params,recipients:s.recipients,enabled:s.enabled,
     nextRunAt:s.nextRunAt.toISOString(),lastRunAt:s.lastRunAt?.toISOString()??null,version:s.version,createdBy:s.createdBy}))}));
 }
 async createSchedule(identity:VerifiedIdentity,body:unknown){
  if(!holdsFine(identity,'reports:manage'))throw new ForbiddenException('Marketing permission denied: reports:manage');
  const b=(body??{}) as {reportId?:unknown;cadence?:unknown;params?:unknown;recipients?:unknown;templateId?:unknown};
  const templateId=b.templateId===undefined||b.templateId===null||b.templateId===''?null:identifier(b.templateId);
  if(typeof b.reportId!=='string')throw new BadRequestException('reportId required');
  const def=reportDefinition(b.reportId);
  if(!holdsFine(identity,def.permission))throw new ForbiddenException('Marketing permission denied: '+def.permission);
  if(!['DAILY','WEEKLY','MONTHLY'].includes(b.cadence as string))throw new BadRequestException('cadence must be DAILY, WEEKLY or MONTHLY');
  const raw=(b.params&&typeof b.params==='object'?b.params:{}) as Record<string,unknown>;
  const today=new Date().toISOString().slice(0,10);
  const checked=parseReportParams(def,{...raw,from:today,to:today});
  const {from:_f,to:_t,...params}=checked;
  const recipients=Array.isArray(b.recipients)&&b.recipients.length?b.recipients:[identity.userId];
  if(recipients.length>50||recipients.some(r=>typeof r!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(r)))throw new BadRequestException('Invalid recipients');
  return withMarketingTenant(this.db,identity.organizationId,async tx=>{
   const found=await tx.user.findMany({where:{organizationId:identity.organizationId,id:{in:recipients as string[]},disabledAt:null},select:{id:true,role:true,tenantRoleDefinitionId:true,templateKey:true,tenantRole:{select:{status:true,permissions:true}}}});
   if(found.length!==new Set(recipients).size)throw new BadRequestException('Recipients must be active users of your organization');
   const blocked=found.filter(u=>!fallbackFinePermissions(u).includes(def.permission));
   if(blocked.length)throw new BadRequestException('Some recipients cannot view this report ('+def.permission+'); remove them or change their role');
   // Part XV C9c (WF75): a schedule may deliver an approved template over the same report.
   if(templateId&&!await tx.marketingReportTemplate.findFirst({where:{organizationId:identity.organizationId,id:templateId,status:'APPROVED',sourceReportId:def.id},select:{id:true}}))
    throw new BadRequestException('templateId must be an approved template over '+def.id);
   const s=await tx.reportSchedule.create({data:{organizationId:identity.organizationId,reportId:def.id,cadence:b.cadence as Cadence,
    params:(templateId?{...params,templateId}:params) as Prisma.InputJsonValue,recipients:[...new Set(recipients)] as Prisma.InputJsonValue,nextRunAt:nextRunAt(b.cadence as Cadence,new Date()),createdBy:identity.userId}});
   await tx.auditEvent.create({data:{organizationId:identity.organizationId,actorType:'HUMAN',actorId:identity.userId,action:'REPORT_SCHEDULE_CREATED',
    objectType:'ReportSchedule',objectId:s.id,correlationId:randomUUID(),after:{reportId:def.id,cadence:s.cadence,recipients:recipients.length,templateId}}});
   return{id:s.id,reportId:s.reportId,cadence:s.cadence,nextRunAt:s.nextRunAt.toISOString(),enabled:true,version:1};
  });
 }
 async disableSchedule(identity:VerifiedIdentity,id:string){
  if(!holdsFine(identity,'reports:manage'))throw new ForbiddenException('Marketing permission denied: reports:manage');
  if(!/^[A-Za-z0-9_-]{1,128}$/.test(id))throw new BadRequestException('Invalid schedule');
  return withMarketingTenant(this.db,identity.organizationId,async tx=>{
   const s=await tx.reportSchedule.findFirst({where:{organizationId:identity.organizationId,id}});
   if(!s)throw new NotFoundException('Schedule not found');
   if(!s.enabled)return{id,enabled:false,replay:true};
   await tx.reportSchedule.update({where:{id},data:{enabled:false,version:{increment:1}}});
   await tx.auditEvent.create({data:{organizationId:identity.organizationId,actorType:'HUMAN',actorId:identity.userId,action:'REPORT_SCHEDULE_DISABLED',
    objectType:'ReportSchedule',objectId:id,correlationId:randomUUID(),before:{enabled:true},after:{enabled:false}}});
   return{id,enabled:false,replay:false};
  });
 }
}
