import {integrationRuntime} from './integration-runtime.test-helper.js';
import {randomUUID} from 'node:crypto';
import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {type PrismaService,withMarketingTenant} from './prisma.service.js';
import {ReconciliationSchedules,sweepMetricReconciliations} from './metric-reconciliation.js';
import {X1WorkOperations,sweepWorkRollover} from './x1-work-operations.js';
import {workWeek} from './work-rollover.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
import {X4AdminOperations} from './x4-admin-operations.js';
import {X2FieldOperations} from './x2-field-operations.js';
import {Y2AdminOperations} from './y2-admin-operations.js';
import {MarketIntelService,QualityService} from './k6.service.js';
import {Y5IntelligenceOperations} from './y5-intelligence-operations.js';
import {GovernedProfileService} from './k6-profiles.service.js';
import {MarketingLearningService} from './marketing-learning.service.js';
import {ContentDraftingService} from './content-drafting.service.js';
import {ModelBudgetService} from './model-budget.service.js';
import {GovernedModelService} from './governed-model.service.js';
import {NotificationService} from './notification.service.js';
import {TrendReviews} from './trend-review.js';
import {SocialCommunityCaseService} from './social-community-case.service.js';

describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('Z4b work cadence on PostgreSQL',()=>{
 const db=new PrismaClient() as PrismaService;
 const org='z4b-'+randomUUID();
 const peer='z4b-'+randomUUID();
 const identity=(role:string,organizationId=org)=>{
  const userId=randomUUID();
  return {userId,organizationId,role,email:userId+'@example.invalid',subject:userId};
 };
 const owner=identity('ADMIN');
 const reviewer=identity('ADMIN');
 const backup=identity('ADMIN');
 const viewer=identity('VIEWER');
 const foreign=identity('ADMIN',peer);
 const schedules=new ReconciliationSchedules(integrationRuntime);
 const work=new X1WorkOperations(integrationRuntime);
 const support=new X4AdminOperations(integrationRuntime);
 const learning=new MarketingLearningService(integrationRuntime);
 const admin=new Y2AdminOperations(integrationRuntime,learning);
 const quality=new QualityService(integrationRuntime);
 const field=new X2FieldOperations(integrationRuntime);
 const profiles=new GovernedProfileService(integrationRuntime);
 const procedures=new Y5IntelligenceOperations(integrationRuntime,profiles,learning);
 const budgets=new ModelBudgetService(integrationRuntime);
 const drafting=new ContentDraftingService(integrationRuntime,new GovernedModelService(budgets),budgets);
 const intel=new MarketIntelService(integrationRuntime,drafting);
 const reviews=new TrendReviews(integrationRuntime);
 const notifications=new NotificationService(integrationRuntime);
 const community=new SocialCommunityCaseService(integrationRuntime);
 const subject='Library workspace ideas';
 let campaignId:string;

 beforeAll(async()=>{
  await db.organization.createMany({data:[{id:org,name:'Z4b'},{id:peer,name:'Peer'}]});
  for(const actor of [owner,reviewer,backup,viewer,foreign]){
   await withMarketingTenant(db,actor.organizationId,tx=>tx.user.create({data:{
    id:actor.userId,organizationId:actor.organizationId,email:actor.email,oidcSubject:actor.subject,name:actor.role,role:actor.role,
   }}));
   await hydrateIdentityForTest(db,actor);
  }
  campaignId=await withMarketingTenant(db,org,async tx=>{
   const objective=await tx.marketingObjective.create({data:{organizationId:org,name:'Round 2',description:'Internal scope'}});
   const campaign=await tx.campaign.create({data:{organizationId:org,code:'ROUND2',name:'Round 2 campaign',objectiveId:objective.id}});
   return campaign.id;
  });
  for(const [days,count] of [[1,50],[9,10]] as const)await intel.record(owner,{
   kind:'TREND',subject,sourceLabel:'Local fixture',
   observedAt:new Date(Date.now()-days*86_400_000).toISOString().slice(0,10),metrics:{mentions:count},
  });
 });
 afterAll(()=>db.$disconnect());

 const scheduleInput=()=>({title:'Internal data comparison',enabled:true,expectedVersion:0,
  criteria:{campaignId,metric:'views',currency:null,leftSource:'left',rightSource:'right',tolerance:0}});
 const taskInput=()=>({title:'Close-out work',description:'Review the internal plan',type:'STANDARD',priority:'NORMAL',
  assignee:owner.userId,estimateMinutes:30});
 const plan=(expectedVersion:number)=>({expectedVersion,rollover:{week:workWeek(new Date()),automatic:true,reason:'Carry open work'}});

 it('rolls a configured task into the current week exactly once without resetting its SLA',async()=>{
  const task=await work.create(owner,taskInput());
  const configured=await work.edit(owner,task.id,plan(task.version));
  const now=new Date();
  const priorWeek=workWeek(new Date(Date.parse(workWeek(now))-86_400_000));
  await withMarketingTenant(db,org,async tx=>{
   const row=await tx.workflowExecution.findFirstOrThrow({where:{organizationId:org,id:task.id}});
   await tx.workflowExecution.update({where:{id:task.id},data:{
    input:{...(row.input as object),rollover:{week:priorWeek,automatic:true}},
   }});
  });
  expect(await sweepWorkRollover(integrationRuntime,org,now)).toMatchObject({rolledOver:1});
  expect(await sweepWorkRollover(integrationRuntime,org,now)).toMatchObject({rolledOver:0});
  const saved=(await work.home(owner)).tasks.find(row=>row.id===task.id);
  expect(saved).toMatchObject({version:configured.version+1,dueAt:task.dueAt,status:task.status,rollover:{week:workWeek(now)}});
 });

 it('requires tasks:manage and enforces task tenant scope',async()=>{
  const task=await work.create(owner,taskInput());
  await expect(work.edit(viewer,task.id,plan(task.version))).rejects.toMatchObject({
   status:403,message:expect.stringContaining('tasks:manage'),
  });
  await expect(work.edit(foreign,task.id,plan(task.version))).rejects.toMatchObject({status:404});
 });

 it('version-fences planning edits and records the human planning decision',async()=>{
  const task=await work.create(owner,taskInput());
  await work.edit(owner,task.id,plan(task.version));
  await expect(work.edit(owner,task.id,plan(task.version))).rejects.toMatchObject({status:409});
  const event=await withMarketingTenant(db,org,tx=>tx.auditEvent.findFirstOrThrow({where:{
   organizationId:org,objectId:task.id,action:'X1_TASK_CHANGED',actorId:owner.userId,
  }}));
  expect(event.after).toMatchObject({data:{review:{rollover:{automatic:true},reason:'Carry open work'}}});
 });

 it('runs a scheduled reviewed-source comparison once for its due UTC window',async()=>{
  const saved=await schedules.save(owner,scheduleInput());
  const end=new Date(Math.floor(Date.now()/86_400_000)*86_400_000);
  await withMarketingTenant(db,org,async tx=>{
   await tx.metricReconciliationSchedule.update({where:{id:saved.id},data:{nextRunAt:end}});
   await tx.marketingMetricObservation.createMany({data:['left','right'].map((sourceSystem,index)=>({
    organizationId:org,campaignId,sourceSystem,sourceRecordId:'window-'+sourceSystem,metricKey:'views',
    value:BigInt(index),sourceReference:'Internal fixture',status:'REVIEWED',submittedBy:owner.userId,
    reviewedBy:reviewer.userId,reviewedAt:end,observedAt:new Date(end.getTime()-1000),
   }))});
  });
  const onError=(id:string)=>{throw new Error('Reconciliation failed '+id);};
  await sweepMetricReconciliations(integrationRuntime,org,end,onError);
  await sweepMetricReconciliations(integrationRuntime,org,end,onError);
  const row=(await schedules.list(owner)).schedules.find(item=>item.id===saved.id);
  expect(row?.lastResult).toMatchObject({status:'DISCREPANCY',left:'0',right:'1',to:end.toISOString()});
  expect(await withMarketingTenant(db,org,tx=>tx.auditEvent.count({where:{
   organizationId:org,objectId:saved.id,action:'Z4B_RECONCILIATION_RAN',
  }}))).toBe(1);
 });

 it('requires quality:manage for schedule changes',async()=>{
  await expect(schedules.save(viewer,scheduleInput())).rejects.toMatchObject({
   status:403,message:expect.stringContaining('quality:manage'),
  });
 });

 it('keeps schedule reads and writes tenant scoped',async()=>{
  const row=await schedules.save(owner,scheduleInput());
  expect((await schedules.list(foreign)).schedules).toEqual([]);
  await expect(schedules.save(foreign,{...scheduleInput(),id:row.id,expectedVersion:row.version}))
   .rejects.toMatchObject({status:404});
 });

 it('rejects stale schedule changes and audits the accepted version',async()=>{
  const row=await schedules.save(owner,scheduleInput());
  const request={...scheduleInput(),id:row.id,expectedVersion:row.version,enabled:false};
  await schedules.save(owner,request);
  await expect(schedules.save(owner,request)).rejects.toMatchObject({status:409});
  const events=await withMarketingTenant(db,org,tx=>tx.auditEvent.findMany({where:{
   organizationId:org,objectId:row.id,action:'X1_Z4B_RECONCILIATION_SCHEDULE_SAVED',actorId:owner.userId,
  }}));
  expect(events).toHaveLength(2);
 });

 const calendar={timeZone:'UTC',windows:Array.from({length:7},(_,weekday)=>({weekday,startMinute:0,endMinute:1440})),holidays:[]};
 const ticketInput={title:'Internal request',category:'OTHER',priority:'NORMAL',description:'Application help',
  diagnostics:{appVersion:'1.0',tab:'support',errorCode:'NONE'}};

 it('pins the requested country calendar and rejects a stale calendar revision',async()=>{
  const market=await admin.calendar(owner,{expectedVersion:0,calendar:{...calendar,market:'EG',includeMarketObservances:true}});
  await admin.calendar(owner,{expectedVersion:1,calendar});
  await expect(admin.calendar(owner,{expectedVersion:1,calendar})).rejects.toMatchObject({status:409});
  const egypt=await support.raise(owner,{...ticketInput,market:'EG'});
  const other=await support.raise(owner,{...ticketInput,market:'US'});
  expect(egypt.slaPolicy).toMatchObject({market:'EG',calendar:{id:market.calendar?.id}});
  expect(other.slaPolicy).toMatchObject({market:'US',calendar:{version:2}});
  await expect(support.ticketAction(foreign,egypt.id,{expectedVersion:egypt.version,action:'ASSIGN',assignedTo:foreign.userId}))
   .rejects.toMatchObject({status:404});
 });

 it('keeps the support owner alert and sends a separate deduplicated escalation to the eligible manager',async()=>{
  const opened=await support.raise(owner,ticketInput);
  await support.ticketAction(owner,opened.id,{action:'ASSIGN',expectedVersion:opened.version,assignedTo:reviewer.userId});
  const now=new Date();
  await withMarketingTenant(db,org,tx=>tx.marketingSupportTicket.update({where:{id:opened.id},data:{dueAt:new Date(now.getTime()-1000)}}));
  await notifications.sweep(org,now,true);
  await notifications.sweep(org,now,true);
  const alerts=await withMarketingTenant(db,org,tx=>tx.notification.findMany({where:{
   organizationId:org,sourceId:opened.id,type:{in:['support.ticket_updated','sla.escalated']},
  }}));
  expect(alerts.filter(alert=>alert.userId===reviewer.userId).map(alert=>alert.type)).toEqual(['support.ticket_updated']);
  expect(alerts.filter(alert=>alert.userId===backup.userId).map(alert=>alert.type)).toEqual(['sla.escalated']);
  expect(alerts.some(alert=>alert.userId===viewer.userId)).toBe(false);
 });

 async function trendDraft(){
  const result=await intel.fastLane(owner,{subject,reviewTemplate:true});
  expect(result.draft).toMatchObject({source:'TEMPLATE',externalEffectsAuthorized:false});
  return result.draft;
 }

 it('pins a template trend draft to the selected reviewer and deadline',async()=>{
  const draft=await trendDraft();
  const pending=await reviews.submit(owner,{draftId:draft.id,reviewerId:reviewer.userId,expectedVersion:draft.version});
  expect(pending.dueAt.getTime()).toBeLessThanOrEqual(Date.now()+4*3_600_000);
  expect((await reviews.list(reviewer)).reviews.find(review=>review.id===pending.id)).toMatchObject({canDecide:true});
  expect((await reviews.list(foreign)).reviews).toEqual([]);
  await notifications.sweep(org,new Date(),true);
  const notices=await withMarketingTenant(db,org,tx=>tx.notification.findMany({where:{
   organizationId:org,sourceId:pending.id,type:'approval.requested',
  }}));
  expect(notices.map(notice=>notice.userId)).toEqual([reviewer.userId]);
  expect(await reviews.decide(reviewer,{id:pending.id,expectedVersion:pending.version,decision:'APPROVED',rationale:'Reviewed exact draft'}))
   .toMatchObject({decision:'APPROVED',externalEffectsAuthorized:false});
  expect(await withMarketingTenant(db,org,tx=>tx.auditEvent.count({where:{
   organizationId:org,objectId:draft.id,action:'X1_Z4B_TREND_REVIEW_DECIDED',actorId:reviewer.userId,
  }}))).toBe(1);
 });

 it('refuses unassigned, cross-tenant, self and stale trend review decisions',async()=>{
  const draft=await trendDraft();
  const request={draftId:draft.id,reviewerId:reviewer.userId,expectedVersion:draft.version};
  await expect(reviews.submit(viewer,request)).rejects.toMatchObject({status:403,message:expect.stringContaining('agents:run')});
  const pending=await reviews.submit(owner,request);
  const decide={id:pending.id,expectedVersion:pending.version,decision:'APPROVED',rationale:'Reviewed exact draft'};
  await expect(reviews.decide(owner,decide)).rejects.toMatchObject({status:403});
  await expect(reviews.decide(backup,decide)).rejects.toMatchObject({status:403,message:expect.stringContaining('Assigned')});
  await expect(reviews.decide(foreign,decide)).rejects.toMatchObject({status:404});
  await expect(reviews.decide(reviewer,{...decide,expectedVersion:pending.version+1})).rejects.toMatchObject({status:409});
 });

 it('routes community, support and field signals to the same restricted specialist owner',async()=>{
  const proposed=await procedures.safetyProcedure(owner,{
   fields:['source reference','receipt time','description'],routingRole:'ADMIN',maxForwardMinutes:60,
  });
  await procedures.safetyDecide(reviewer,proposed.id,{expectedVersion:proposed.version,decision:'APPROVED',rationale:'Reviewed policy'});
  const note='A product defect caused an allergic reaction.';
  const ticket=await support.raise(owner,{...ticketInput,description:note});
  expect(ticket).toMatchObject({safetyRouted:true,description:'Details were routed to the restricted quality queue.'});
  const trade=await field.trade(owner,{retailer:'Fixture',activity:'Visit',market:'EG',displayRef:'Display',photoAuditRef:'Photo',
   observedAt:new Date(Date.now()-1000).toISOString(),outcome:note});
  expect(trade).toMatchObject({safetyRouted:true,outcome:'Details were routed to the restricted quality queue.'});
  const brand=await withMarketingTenant(db,org,tx=>tx.brand.create({data:{
   organizationId:org,slug:'example',name:'Example',createdBy:owner.userId,
  }}));
  const discussion=await community.create(org,owner,{brandId:brand.id,discussionId:'fixture-'+randomUUID(),text:note});
  const captured=await withMarketingTenant(db,org,tx=>tx.qualityCase.findMany({where:{
   organizationId:org,kind:'SAFETY',sourceRef:{in:['support:'+ticket.id,'field:'+trade.id,'community:'+discussion.caseId]},
  }}));
  expect(captured).toHaveLength(3);
  expect(new Set(captured.map(row=>row.ownerUserId)).size).toBe(1);
  const specialist=reviewer.userId===captured[0]!.ownerUserId?reviewer:backup;
  const alternate=specialist===reviewer?backup:reviewer;
  const target=captured.find(row=>row.sourceRef==='support:'+ticket.id)!;
  expect((await quality.list(specialist,{kind:'SAFETY'})).cases.map(row=>row.id)).toContain(target.id);
  expect((await quality.list(alternate,{kind:'SAFETY'})).cases).toEqual([]);
  expect((await quality.list(foreign,{kind:'SAFETY'})).cases).toEqual([]);
  await expect(quality.transition(viewer,target.id,{status:'ACKNOWLEDGED',expectedVersion:target.version})).rejects.toMatchObject({
   status:403,message:expect.stringContaining('quality:manage'),
  });
  await expect(quality.transition(alternate,target.id,{status:'ACKNOWLEDGED',expectedVersion:target.version})).rejects.toMatchObject({
   status:403,message:expect.stringContaining('Assigned specialist'),
  });
  await withMarketingTenant(db,org,tx=>tx.qualityCase.update({where:{id:target.id},data:{dueAt:new Date(Date.now()-1000)}}));
  expect((await quality.list(alternate,{kind:'SAFETY'})).escalations.find(row=>row.id===target.id)).toBeDefined();
  await expect(quality.transition(alternate,target.id,{status:'ACKNOWLEDGED',expectedVersion:target.version+1})).rejects.toMatchObject({status:409});
  expect(await quality.transition(alternate,target.id,{status:'ACKNOWLEDGED',expectedVersion:target.version})).toMatchObject({
   status:'ACKNOWLEDGED',ownerUserId:alternate.userId,
  });
 });
});
