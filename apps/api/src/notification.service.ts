import {purgeCommunityListeningEvidence} from './social-community-case.service.js';
import {brandWhere,brandedApprovalsWhere} from './brand-access.js';
import {DATA_CHECK_SYSTEM_ACTOR,runDataChecksIn} from './k6.service.js';
import {ModelBudgetService} from './model-budget.service.js';
import {NEXT_ACTION,statusLabel} from './campaign-phase.js';
import {effectiveSettingsInTransaction} from './settings.service.js';
import {approvalDeadlineStage} from './approval-deadlines.js';
import {approvalObjectLabel} from './approval-inbox-types.js';
import {portfolioCoordination} from './production-pipeline.service.js';
import {BadRequestException,ConflictException,ForbiddenException,Injectable,Logger,type OnModuleDestroy,type OnModuleInit} from '@nestjs/common';
// Close-out Z6b
import {materializeContentSeries} from './content-reuse-plans.js';
import {evergreenSweep,expireDueRights} from './rights-clearance.js';
import {Prisma} from '@prisma/client';
import {NOTIFICATION_EVENT_TYPES,effectiveChannels,notificationEventType,searchObservances,type NotificationChannel,type PermissionId} from '@medsol/contracts';
import {PrismaService,withMarketingTenant,listTenantIds} from './prisma.service.js';
import {assignedRole,fallbackFinePermissions,resolveEffectivePermissions} from './effective-permissions.js';
import {nextRunAt,reportDefinition,scheduledPeriod,type Cadence} from './report-catalog.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {approverPermission,cadenceSignals} from './agent-cadence.js';
// Close-out Z4b
import {sweepWorkRollover} from './x1-work-operations.js';
import {sweepMetricReconciliations} from './metric-reconciliation.js';
import {assignedTrendReviewer,TREND_APPROVAL_TYPE} from './trend-review.js';
// Close-out Z4
import {sweepRecurringWork} from './y3-work-operations.js';
import {dueBriefDay,parseBriefHour} from './personal-brief-schedule.js';
// Close-out Z5b
import {canReceiveKpi,recordDueKpiSnapshots} from './kpi-history.js';
import {exact,lock} from './x1-work-planning-domain.js';
import {automationDrafts} from './automation-rules.service.js';

/**
 * K2 notification owner. Notifications are DERIVED from canonical owners
 * (Approval, BrainRun, IncidentResponse, CampaignPublication, observances,
 * ReportSchedule) by an idempotent sweep keyed on (tenant, user, dedupeKey).
 * They inform people; they never authorize, approve or trigger an action.
 * At launch only IN_APP delivery exists; email/webhook adapters are not wired.
 */
type Draft={type:string;title:string;body:string;link:string|null;sourceType:string;sourceId:string;dedupeKey:string;
 audience:{permission:PermissionId}|{userIds:string[]};exclude?:string[];requires?:PermissionId};
type Member={id:string;role:string;brandIds?:Prisma.JsonValue};
const DAY=86400000;
const SWEEP_MIN_INTERVAL_MS=60_000;
const clip=(s:string,n:number)=>s.length>n?s.slice(0,n-1)+'…':s;

@Injectable()
export class NotificationService implements OnModuleInit,OnModuleDestroy{
 private sweeping=false; // review R12 (eng F4): never overlap passes in one process
 private readonly log=new Logger('NotificationService');
 private readonly lastSweep=new Map<string,number>();
 private timer:NodeJS.Timeout|null=null;
 private readonly lastDataCheck=new Map<string,string>();
 constructor(private readonly db:PrismaService){}
 onModuleInit(){
  const ms=Number(process.env.MARKETING_NOTIFICATION_SWEEP_MS??0);
  if(Number.isInteger(ms)&&ms>=60_000)this.timer=setInterval(()=>{if(this.sweeping)return;this.sweeping=true;void this.sweepAll().catch(e=>this.log.warn('sweep failed: '+(e instanceof Error?e.message:e))).finally(()=>{this.sweeping=false;});},ms);
 }
 onModuleDestroy(){if(this.timer)clearInterval(this.timer);}

 /** Every tenant, in pages ordered by id, so no tenant beyond the first page is ever skipped. */
 async *tenants(pageSize=500){
  let cursor:string|null=null;
  for(;;){
   const page:{id:string}[]=await listTenantIds(this.db,cursor,pageSize);
   yield* page;
   if(page.length<pageSize)return;
   cursor=page[page.length-1]!.id;
  }
 }
 async sweepAll(now=new Date()){
  for await(const o of this.tenants()){
   // Close-out Z4: use the existing timer. Task writes precede the notification projection.
   await sweepRecurringWork(this.db,o.id,now,id=>this.log.warn('Could not process recurring rule '+id))
    .catch(()=>this.log.warn('Could not enumerate recurring rules for tenant '+o.id));
   // Close-out Z4b
   await sweepWorkRollover(this.db,o.id,now).catch(()=>this.log.warn('Could not roll over work for tenant '+o.id));
   await sweepMetricReconciliations(this.db,o.id,now,id=>this.log.warn('Could not reconcile metrics for schedule '+id))
    .catch(()=>this.log.warn('Could not enumerate reconciliation schedules for tenant '+o.id));
   // Close-out Z3 (E43, WF60): scheduled maintenance before notifying, so the same pass reports what it found.
   await this.maintain(o.id,now).catch(e=>this.log.warn('maintenance '+o.id+': '+(e instanceof Error?e.message:e)));
   // Part XV (WF66): daily figure and data checks, once per tenant per UTC day, before notifying.
   if(this.lastDataCheck.get(o.id)!==now.toISOString().slice(0,10)){
    await runDataChecksIn(this.db,o.id,DATA_CHECK_SYSTEM_ACTOR,now).then(()=>this.lastDataCheck.set(o.id,now.toISOString().slice(0,10)))
     .catch(e=>this.log.warn('data checks '+o.id+': '+(e instanceof Error?e.message:e)));
   }
   // Close-out Z5b
   await recordDueKpiSnapshots(this.db,o.id,now).catch(e=>this.log.warn('KPI snapshot '+o.id+': '+(e instanceof Error?e.message:e)));
   await purgeCommunityListeningEvidence(this.db,o.id,now).catch(()=>this.log.warn('Could not purge expired listening references for tenant '+o.id));
   await this.sweep(o.id,now,true).catch(e=>this.log.warn('sweep '+o.id+': '+(e instanceof Error?e.message:e)));
  }
 }
 /** Close-out Z3: expire lapsed rights (flagging their uses) and return overdue evergreen derivatives to review. System actions, audited. */
 async maintain(organizationId:string,now=new Date()){
  return withMarketingTenant(this.db,organizationId,async tx=>{
   const rights=await expireDueRights(tx,organizationId,{type:'SYSTEM',id:'rights-expiry-sweep'},now);
   const evergreen=await evergreenSweep(tx,organizationId,now);
   // Close-out Z6b
   await materializeContentSeries(tx,organizationId,now);
   // R5b (E27): crashed calls stop holding the AI budget.
   const budgets=new ModelBudgetService(this.db);
   await budgets.rollPeriodInTransaction(tx,organizationId,now);
   const releasedReservations=await budgets.releaseStaleInTransaction(tx,organizationId,now);
   return {rights,evergreen,releasedReservations};
  });
 }
 /** Idempotent: re-running never duplicates a notification for the same user and dedupe key. */
 async sweep(organizationId:string,now=new Date(),force=false):Promise<{created:number}>{
  const last=this.lastSweep.get(organizationId)??0;
  if(!force&&now.getTime()-last<SWEEP_MIN_INTERVAL_MS)return{created:0};
  this.lastSweep.set(organizationId,now.getTime());
  if(this.lastSweep.size>5000)this.lastSweep.clear();
  return withMarketingTenant(this.db,organizationId,async tx=>{
   const members=await tx.user.findMany({
    where:{organizationId,disabledAt:null},take:5000,
    select:{id:true,role:true,brandIds:true,tenantRoleDefinitionId:true,templateKey:true,tenantRole:{select:{status:true,permissions:true}}},
   });
   const preferenceRows=await tx.notificationPreference.findMany({
    where:{organizationId},select:{id:true,userId:true,preferences:true,briefHourUtc:true},
   });
   const prefs=new Map(preferenceRows.map(p=>[p.userId,(p.preferences??{}) as Record<string,NotificationChannel[]>]));
   const drafts:Draft[]=[];
   const companySettings=await effectiveSettingsInTransaction(tx,organizationId) as Readonly<Record<string,unknown>>;
   const since=new Date(now.getTime()-7*DAY);
   for(const a of await tx.approval.findMany({where:{organizationId,decision:'PENDING'},take:500,orderBy:{createdAt:'desc'},
    select:{id:true,objectType:true,riskLevel:true,requestedBy:true,scopeExpiresAt:true,scope:true,createdAt:true}})){
    // Close-out Z4b: an expedited request is delivered only to its current creative reviewer.
    if(a.objectType===TREND_APPROVAL_TYPE){
     const reviewerId=assignedTrendReviewer(a.scope);
     const reviewer=members.find(member=>member.id===reviewerId);
     const permissions=reviewer?fallbackFinePermissions(reviewer):[];
     if(reviewer&&reviewer.id!==a.requestedBy&&permissions.includes('creative:approve')&&
        permissions.includes('approvals:decide')&&permissions.includes('trends:view')&&a.scopeExpiresAt){
      const expired=a.scopeExpiresAt<=now;
      drafts.push({type:expired?'approval.expiring':'approval.requested',
       title:expired?'Trend review window closed':'Expedited trend review requested',
       body:'Review deadline '+a.scopeExpiresAt.toISOString(),link:'/app/trends',sourceType:'Approval',sourceId:a.id,
       dedupeKey:'trend.review:'+a.id+':'+(expired?'closed':'requested'),audience:{userIds:[reviewer.id]},
      });
     }
     continue;
    }
    const approver:PermissionId=approverPermission(a.objectType);
    drafts.push({type:'approval.requested',title:'Approval needed: '+a.objectType,body:'A '+a.riskLevel+' '+a.objectType+' is waiting for an independent decision.',
     link:'/app/approvals',sourceType:'Approval',sourceId:a.id,dedupeKey:'approval.requested:'+a.id,audience:{permission:approver},exclude:a.requestedBy?[a.requestedBy]:[]});
    // Part XV (WF69): one reminder, then one escalation to managers; the requester is never an addressee.
    const stage=approvalDeadlineStage(a.createdAt,now,companySettings);
    if(stage!=='NONE')drafts.push({type:'approval.overdue',title:'Still waiting: '+a.objectType+' approval',body:'This '+a.riskLevel+' '+a.objectType+' has waited longer than the reminder time.',
     link:'/app/approvals',sourceType:'Approval',sourceId:a.id,dedupeKey:'approval.overdue:'+a.id,audience:{permission:approver},exclude:a.requestedBy?[a.requestedBy]:[]});
    if(stage==='ESCALATE')drafts.push({type:'sla.escalated',title:'Escalated: '+a.objectType+' approval overdue',body:'No independent decision yet. Reassign it, arrange cover, or decide.',
     link:'/app/approvals',sourceType:'Approval',sourceId:a.id,dedupeKey:'approval.escalated:'+a.id,audience:{permission:'operations:view'},exclude:a.requestedBy?[a.requestedBy]:[]});
    if(a.scopeExpiresAt&&a.scopeExpiresAt.getTime()>now.getTime()&&a.scopeExpiresAt.getTime()-now.getTime()<DAY)
     drafts.push({type:'approval.expiring',title:'Approval expires within 24 hours',body:a.objectType+' approval expires at '+a.scopeExpiresAt.toISOString().slice(0,16).replace('T',' ')+' UTC.',
      link:'/app/approvals',sourceType:'Approval',sourceId:a.id,dedupeKey:'approval.expiring:'+a.id,audience:{permission:approver},exclude:a.requestedBy?[a.requestedBy]:[]});
   }
   for(const a of await tx.approval.findMany({where:{organizationId,decision:{not:'PENDING'},decidedAt:{gte:since},requestedBy:{not:null}},take:500,
    select:{id:true,objectType:true,decision:true,requestedBy:true,rationale:true}}))
    // G1-006: say what was decided in plain words and carry the reviewer's reason to the author.
    drafts.push({type:'approval.decided',title:'Your '+approvalObjectLabel(a.objectType)+' was '+(a.decision==='REJECTED'?'returned':a.decision.toLowerCase().replace(/_/g,' ')),
     body:a.rationale?.trim()?'Reviewer note: '+a.rationale.trim().slice(0,400):'An independent reviewer recorded a decision.',
     link:'/app/approvals',sourceType:'Approval',sourceId:a.id,dedupeKey:'approval.decided:'+a.id,audience:{userIds:[a.requestedBy!]}});
   for(const r of await tx.brainRun.findMany({where:{organizationId,status:{in:['FAILED','QUARANTINED','NEEDS_INTERVENTION']},updatedAt:{gte:since}},take:200,
    select:{id:true,status:true,currentAgentId:true}}))
    drafts.push({type:'agent.run_failed',title:'AI run needs attention: '+r.status.toLowerCase().replace(/_/g,' '),body:'Agent '+(r.currentAgentId??'run')+' stopped and needs review.',
     link:'/app/agents',sourceType:'BrainRun',sourceId:r.id,dedupeKey:'agent.run_failed:'+r.id+':'+r.status,audience:{permission:'agents:run'}});
   for(const i of await tx.incidentResponse.findMany({where:{organizationId,acknowledgedAt:null},take:200,select:{id:true,kind:true}}))
    drafts.push({type:'incident.opened',title:'Incident open: '+i.kind,body:'An operational incident is unacknowledged.',link:'/app/operations',
     sourceType:'IncidentResponse',sourceId:i.id,dedupeKey:'incident.opened:'+i.id,audience:{permission:'operations:view'}});
   // Part XV (E24): stuck or failed production stages go to campaign editors who can see that campaign's brand.
   const editors=members.filter(m=>fallbackFinePermissions(m).includes('campaign:edit'));
   for(const c of await portfolioCoordination(tx,organizationId,now,25))for(const i of c.issues){
    const to=editors.filter(m=>!Array.isArray(m.brandIds)||(c.brandId!==null&&(m.brandIds as unknown[]).includes(c.brandId))).map(m=>m.id);
    if(to.length)drafts.push({type:'production.stage_stuck',title:c.name.slice(0,80)+': '+i.stage+' '+(i.health==='HANDOFF_FAILED'?'hand-off failed':i.health==='HANDOFF_DELAYED'?'hand-off delayed':'stuck'),
     body:(i.reason??'')+'. Next: '+(i.action??'review the stage')+'.',link:i.opsLink??'/app/campaigns',sourceType:'Campaign',sourceId:c.campaignId,
     dedupeKey:'production.stage_stuck:'+c.campaignId+':'+i.stage+':'+i.health,audience:{userIds:to}});
   }
   // Campaign lifecycle wiring: every phase change tells the team what happens next and where.
   for(const e of await tx.auditEvent.findMany({where:{organizationId,action:'CAMPAIGN_STATUS_CHANGED',objectType:'Campaign',occurredAt:{gte:since}},take:300,orderBy:{occurredAt:'desc'},
    select:{id:true,objectId:true,after:true}})){
    const status=String((e.after as {status?:unknown}|null)?.status??'');const next=NEXT_ACTION[status];if(!next)continue;
    drafts.push({type:'campaign.status_changed',title:'Campaign moved to: '+statusLabel(status),body:'Next: '+next.text,link:'/app/'+next.tab,
     sourceType:'Campaign',sourceId:e.objectId,dedupeKey:'campaign.status_changed:'+e.id,audience:{permission:'campaign:view'}});
   }
   for(const p of await tx.campaignPublication.findMany({where:{organizationId,status:'OUTCOME_UNKNOWN'},take:200,select:{id:true}}))
    drafts.push({type:'publication.outcome_unknown',title:'Publication outcome unknown',body:'Reconcile with the provider before any retry.',link:'/app/social',
     sourceType:'CampaignPublication',sourceId:p.id,dedupeKey:'publication.outcome_unknown:'+p.id,audience:{permission:'operations:view'}});
   const today=now.toISOString().slice(0,10);
   const countries=(process.env.MARKETING_MOMENT_COUNTRIES??'').split(',').map(c=>c.trim().toUpperCase()).filter(c=>/^[A-Z]{2}$/.test(c));
   const horizon=new Date(now.getTime()+200*DAY).toISOString().slice(0,10);
   const openedSince=new Date(now.getTime()-3*DAY).toISOString().slice(0,10);
   for(const m of searchObservances({from:today,to:horizon,countries,excludeSomber:true,limit:1000}).occurrences)
    if(m.prepStartDate<=today&&m.prepStartDate>=openedSince&&m.startDate>today&&(m.countries==='GLOBAL'?m.category!=='AWARENESS'||m.industries.includes('ALL'):true))
     drafts.push({type:'moment.upcoming',title:'Prep window open: '+m.name,body:clip(m.name+' starts '+m.startDate+(m.dateCertainty==='ESTIMATED'?' (estimated)':'')+'. '+m.guidance,1000),
      link:'/app/calendar',sourceType:'Observance',sourceId:m.observanceId,dedupeKey:'moment.upcoming:'+m.observanceId+':'+m.startDate,audience:{permission:'calendar:manage'}});
   drafts.push(...await this.dueReports(tx,organizationId,now,members));
   // Build-24 K7: cadence signals of the new engines (same source as the daily brief).
   for(const sig of await cadenceSignals(tx,organizationId,now))if(sig.type)
    drafts.push({type:sig.type,title:clip(sig.title,200),body:clip(sig.detail,1000),link:sig.link,sourceType:sig.sourceType,sourceId:sig.sourceId,
     dedupeKey:sig.dedupeKey,...(sig.excludeUserIds?{exclude:sig.excludeUserIds}:{}),
     audience:sig.userIds?{userIds:sig.userIds.filter(id=>members.some(m=>m.id===id&&fallbackFinePermissions(m).includes(sig.permission)))}:
      {permission:sig.permission}});
   // Close-out Z4: a daily brief entry opens the role-scoped workspace projection.
   const membersById=new Map(members.map(member=>[member.id,member]));
   for(const preference of preferenceRows){
    const day=dueBriefDay(preference.briefHourUtc,now);
    if(!day)continue;
    const member=membersById.get(preference.userId);
    if(!member)continue;
    const requiresTenantRole=process.env.MARKETING_REQUIRE_TENANT_ROLE==='true'&&!['ADMIN','SUPER_ADMIN'].includes(member.role.toUpperCase());
    if(requiresTenantRole&&!assignedRole(member))continue;
    const permissions=fallbackFinePermissions(member);
    if(!permissions.includes('dashboard:view')||!permissions.includes('notifications:view'))continue;
    drafts.push({
     type:'brief.daily',title:'Your daily operating brief is ready',
     body:'Open your workspace home to review your priorities and pending actions.',
     link:'/app/home',sourceType:'NotificationPreference',sourceId:preference.id,dedupeKey:'brief.daily:'+day,
     audience:{userIds:[preference.userId]},
    });
   }
   // Part XVI (WF99): approved automation rules react to this sweep's events with internal notifications only.
   drafts.push(...await automationDrafts(tx,organizationId,drafts,now));
   return{created:await this.materialize(tx,organizationId,drafts,members,prefs)};
  });
 }
 private async dueReports(tx:Prisma.TransactionClient,organizationId:string,now:Date,members:Member[]):Promise<Draft[]>{
  const out:Draft[]=[];
  for(const s of await tx.reportSchedule.findMany({where:{organizationId,enabled:true,nextRunAt:{lte:now}},take:100})){
   const def=reportDefinition(s.reportId);
   const period=scheduledPeriod(s.cadence as Cadence,s.nextRunAt);
   // Part XV C9c (WF75): a template that is no longer approved is not delivered.
   const templateId=(s.params as {templateId?:unknown}|null)?.templateId;
   const template=typeof templateId==='string'?await tx.marketingReportTemplate.findFirst({where:{organizationId,id:templateId,status:'APPROVED'},select:{name:true}}):undefined;
   if(template===null){await tx.reportSchedule.update({where:{id:s.id},data:{lastRunAt:now,nextRunAt:nextRunAt(s.cadence as Cadence,now)}});continue;}
   // Close-out Z5b
   const kpis=s.reportId==='custom-kpis'?await tx.customKpiDefinition.findMany({
    where:{organizationId,status:'APPROVED'},select:{definition:true,recipientIds:true},take:200,
   }):null;
   const allowed=(s.recipients as string[]).filter(id=>{
    const member=members.find(row=>row.id===id);
    // Part XV (WF97): the CMO summary is tenant-wide, so brand-scoped members are left out.
    if(!member||(kpis||s.reportId==='cmo-summary'||s.reportId==='market-watches')&&member.brandIds!=null)return false;
    const permissions=fallbackFinePermissions(member);
    return permissions.includes(def.permission)&&(!kpis||kpis.some(kpi=>canReceiveKpi(kpi,id,permissions)));
   });
   const q=new URLSearchParams({report:def.id,from:period.from,to:period.to,...Object.fromEntries(Object.entries((s.params??{}) as Record<string,unknown>).map(([k,v])=>[k,Array.isArray(v)?v.join(','):String(v)]))});
   if(allowed.length)out.push({type:'report.ready',title:(template?template.name+' ('+def.title+')':def.title)+' report is ready',body:'Covers '+period.from+' to '+period.to+'. Opening it shows current data for that period.',
    link:'/app/reports?'+q.toString(),sourceType:'ReportSchedule',sourceId:s.id,dedupeKey:'report.ready:'+s.id+':'+s.nextRunAt.toISOString(),audience:{userIds:allowed}});
   await tx.reportSchedule.update({where:{id:s.id},data:{lastRunAt:now,nextRunAt:nextRunAt(s.cadence as Cadence,now)}});
  }
  return out;
 }
 private async materialize(tx:Prisma.TransactionClient,organizationId:string,drafts:Draft[],members:Member[],prefs:Map<string,Record<string,NotificationChannel[]>>):Promise<number>{
  const perms=new Map(members.map(m=>[m.id,fallbackFinePermissions(m)]));
  const rows:Prisma.NotificationCreateManyInput[]=[];
  for(const d of drafts){
   const event=notificationEventType(d.type);
   const recipients='userIds' in d.audience?d.audience.userIds.filter(id=>perms.has(id)&&(!d.requires||perms.get(id)!.includes(d.requires))):members.filter(m=>perms.get(m.id)!.includes((d.audience as {permission:PermissionId}).permission)).map(m=>m.id);
   for(const userId of recipients){
    if(d.exclude?.includes(userId))continue;
    if(!effectiveChannels(d.type,prefs.get(userId)??{},false).includes('IN_APP'))continue;
    rows.push({organizationId,userId,type:d.type,severity:event.severity,title:clip(d.title,160),body:clip(d.body,1000),link:d.link,
     sourceType:d.sourceType,sourceId:d.sourceId,dedupeKey:clip(d.dedupeKey,300)});
   }
  }
  if(!rows.length)return 0;
  // Close-out Z5b
  const reminders=rows.filter(row=>row.type==='company.section_stale');
  if(!reminders.length)return (await tx.notification.createMany({data:rows,skipDuplicates:true})).count;
  const standard=rows.filter(row=>row.type!=='company.section_stale');
  const inserted=await tx.notification.createManyAndReturn({
   data:reminders,skipDuplicates:true,select:{dedupeKey:true,sourceId:true},
  });
  const events=new Map<string,{sourceId:string;recipients:number}>();
  for(const reminder of inserted){
   if(!reminder.sourceId)continue;
   const row=events.get(reminder.dedupeKey)??{sourceId:reminder.sourceId,recipients:0};
   row.recipients++;
   events.set(reminder.dedupeKey,row);
  }
  if(events.size)await tx.auditEvent.createMany({data:[...events].map(([key,event])=>({
   organizationId,actorType:'SYSTEM',actorId:'notifications',action:'COMPANY_SECTION_STALE_REMINDER',
   objectType:'GovernedProfile',objectId:event.sourceId,correlationId:key,
   after:{recipients:event.recipients,externalEffectsAuthorized:false},
  }))});
  return inserted.length+(standard.length?(await tx.notification.createMany({data:standard,skipDuplicates:true})).count:0);
 }

 private async visibleScope(tx:Prisma.TransactionClient,identity:VerifiedIdentity):Promise<Prisma.NotificationWhereInput>{
  const {organizationId,userId}=identity;
  const scope=(await resolveEffectivePermissions(tx,identity)).brandScope;
  if(scope==='ALL')return {organizationId,userId};
  const approvals=await brandedApprovalsWhere(tx,organizationId,scope);
  const [campaigns,requests,publications]=await Promise.all([
   tx.campaign.findMany({where:{organizationId,...brandWhere(scope)},select:{id:true}}),
   tx.approval.findMany({where:{organizationId,...approvals},select:{id:true}}),
   tx.campaignPublication.findMany({where:{organizationId,campaign:{brandId:{in:scope}}},select:{id:true}}),
  ]);
  return {organizationId,userId,OR:[{sourceType:'Campaign',sourceId:{in:campaigns.map(c=>c.id)}},
   {sourceType:'Approval',sourceId:{in:requests.map(a=>a.id)}},{sourceType:'CampaignPublication',sourceId:{in:publications.map(p=>p.id)}}]};
 }
 async list(identity:VerifiedIdentity,query:Record<string,unknown>|undefined){
  await this.sweep(identity.organizationId).catch(e=>this.log.warn('lazy sweep failed: '+(e instanceof Error?e.message:e)));
  const q=query??{};
  const unread=q.unread==='true'||q.unread==='1';
  const cursor=typeof q.cursor==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(q.cursor)?q.cursor:undefined;
  return withMarketingTenant(this.db,identity.organizationId,async tx=>{
   const scope=await this.visibleScope(tx,identity);
   const where={...scope,...(unread?{readAt:null}:{})};
   if(cursor&&!await tx.notification.findFirst({where:{...scope,id:cursor},select:{id:true}}))throw new BadRequestException('Invalid notification cursor');
   const items=await tx.notification.findMany({where,orderBy:[{createdAt:'desc'},{id:'desc'}],take:51,...(cursor?{cursor:{id:cursor},skip:1}:{})});
   const unreadCount=await tx.notification.count({where:{...scope,readAt:null}});
   return{organizationId:identity.organizationId,userId:identity.userId,unreadCount,
    items:items.slice(0,50).map(n=>({id:n.id,type:n.type,severity:n.severity,title:n.title,body:n.body,link:n.link,readAt:n.readAt?.toISOString()??null,createdAt:n.createdAt.toISOString()})),
    nextCursor:items.length>50?items[49]!.id:null,authorizesActions:false as const};
  });
 }
 async unreadCount(identity:VerifiedIdentity){
  await this.sweep(identity.organizationId).catch(()=>undefined);
  return withMarketingTenant(this.db,identity.organizationId,async tx=>({organizationId:identity.organizationId,userId:identity.userId,
   unreadCount:await tx.notification.count({where:{...await this.visibleScope(tx,identity),readAt:null}})}));
 }
 async markRead(identity:VerifiedIdentity,body:unknown){
  const b=(body??{}) as {ids?:unknown;all?:unknown};
  const all=b.all===true;
  const ids=Array.isArray(b.ids)?b.ids:[];
  if(!all&&(ids.length===0||ids.length>200||ids.some(i=>typeof i!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(i))))throw new BadRequestException('ids (1–200) or all:true required');
  return withMarketingTenant(this.db,identity.organizationId,async tx=>{
   const r=await tx.notification.updateMany({where:{...await this.visibleScope(tx,identity),readAt:null,...(all?{}:{id:{in:ids as string[]}})},data:{readAt:new Date()}});
   return{updated:r.count};
  });
 }
 async preferences(identity:VerifiedIdentity){
  return withMarketingTenant(this.db,identity.organizationId,async tx=>{
   const p=await tx.notificationPreference.findUnique({where:{organizationId_userId:{organizationId:identity.organizationId,userId:identity.userId}}});
   const fine=fallbackFinePermissions(identity);
   return{organizationId:identity.organizationId,userId:identity.userId,version:p?.version??0,
    briefHourUtc:p?.briefHourUtc??null,externalEffectsAuthorized:false as const,
    preferences:(p?.preferences??{}) as Record<string,NotificationChannel[]>,
    events:NOTIFICATION_EVENT_TYPES.filter(e=>fine.includes(e.audiencePermission)||e.audiencePermission==='notifications:view')
     .map(e=>({type:e.type,label:e.label,severity:e.severity,mutable:e.mutable,defaultChannels:e.defaultChannels})),
    availableChannels:['IN_APP'] as const,emailDeliveryConfigured:false as const};
  });
 }
 async savePreferences(identity:VerifiedIdentity,body:unknown){
  const b=exact(body,['preferences','expectedVersion'],['briefHourUtc']);
  const briefHourUtc=parseBriefHour(b.briefHourUtc);
  if(!Number.isInteger(b.expectedVersion)||(b.expectedVersion as number)<0)throw new BadRequestException('expectedVersion required');
  if(!b.preferences||typeof b.preferences!=='object'||Array.isArray(b.preferences))throw new BadRequestException('preferences object required');
  const clean:Record<string,NotificationChannel[]>={};
  for(const [type,channels] of Object.entries(b.preferences as Record<string,unknown>)){
   const event=NOTIFICATION_EVENT_TYPES.find(e=>e.type===type);
   if(!event)throw new BadRequestException('Unknown notification type '+type);
   if(!Array.isArray(channels)||channels.some(c=>!['IN_APP','EMAIL','WEBHOOK'].includes(c as string)))throw new BadRequestException('Invalid channels for '+type);
   if(!event.mutable&&!channels.includes('IN_APP'))throw new ForbiddenException(type+' is critical and cannot be muted');
   clean[type]=[...new Set(channels as NotificationChannel[])];
  }
  return withMarketingTenant(this.db,identity.organizationId,async tx=>{
   const organizationId=identity.organizationId;
   const userId=identity.userId;
   const {permissions}=await resolveEffectivePermissions(tx,identity);
   if(!permissions.includes('notifications:view'))throw new ForbiddenException('Marketing permission denied: notifications:view');
   if(briefHourUtc!==undefined&&briefHourUtc!==null&&!permissions.includes('dashboard:view'))
    throw new ForbiddenException('Marketing permission denied: dashboard:view');
   await lock(tx,organizationId,'notification-preferences:'+userId);
   const key={organizationId_userId:{organizationId,userId}};
   const current=await tx.notificationPreference.findUnique({where:key});
   if((current?.version??0)!==b.expectedVersion)throw new ConflictException('Preferences changed; reload and retry');
   const data={preferences:clean as Prisma.InputJsonValue,...(briefHourUtc===undefined?{}:{briefHourUtc})};
   const saved=current
    ?await tx.notificationPreference.update({where:key,data:{...data,version:{increment:1}}})
    :await tx.notificationPreference.create({data:{organizationId,userId,...data}});
   await tx.auditEvent.create({data:{
    organizationId,actorType:'HUMAN',actorId:userId,action:'NOTIFICATION_PREFERENCES_SAVED',
    objectType:'NotificationPreference',objectId:saved.id,correlationId:saved.id+':'+saved.version,
    before:{version:current?.version??0,briefHourUtc:current?.briefHourUtc??null},
    after:{version:saved.version,briefHourUtc:saved.briefHourUtc,externalEffectsAuthorized:false},
   }});
   return{version:saved.version,preferences:clean,briefHourUtc:saved.briefHourUtc,externalEffectsAuthorized:false as const};
  });
 }
}
