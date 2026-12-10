import {integrationRuntime} from './integration-runtime.test-helper.js';
import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {randomUUID} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {NotificationService} from './notification.service.js';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {sweepRecurringWork,Y3WorkOperations} from './y3-work-operations.js';
import {Y2AdminOperations} from './y2-admin-operations.js';
import {MarketingLearningService} from './marketing-learning.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
import {QualityService} from './k6.service.js';
import {Y5IntelligenceOperations} from './y5-intelligence-operations.js';
import {GovernedProfileService} from './k6-profiles.service.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
const day=86_400_000;

describe.skipIf(!enabled)('Z4 operating cadence on PostgreSQL',()=>{
 const db=new PrismaClient() as PrismaService;
 const org='z4-'+randomUUID();
 const foreignOrg='z4-'+randomUUID();
 const identity=(role:string,organizationId=org)=>{
  const userId=randomUUID();
  return {userId,organizationId,role,email:userId+'@example.invalid',subject:userId};
 };
 const owner=identity('ADMIN');
 const assignee=identity('ADMIN');
 const reviewer=identity('ADMIN');
 const viewer=identity('VIEWER');
 const foreign=identity('ADMIN',foreignOrg);
 const work=new Y3WorkOperations(integrationRuntime);
 const notifications=new NotificationService(integrationRuntime);
 const quality=new QualityService(integrationRuntime);
 const qualityOperations=new Y5IntelligenceOperations(integrationRuntime,new GovernedProfileService(integrationRuntime),new MarketingLearningService(integrationRuntime));
 const tick=()=>sweepRecurringWork(integrationRuntime,org,now,(_id,error)=>{throw error;});

 beforeAll(async()=>{
  await db.organization.createMany({data:[{id:org,name:'Z4'},{id:foreignOrg,name:'Z4 peer'}]});
  for(const actor of [owner,assignee,reviewer,viewer,foreign]){
   await withMarketingTenant(db,actor.organizationId,tx=>tx.user.create({data:{
    id:actor.userId,organizationId:actor.organizationId,name:actor.role,role:actor.role,
    email:actor.email,oidcSubject:actor.subject,
   }}));
   await hydrateIdentityForTest(db,actor);
  }
 });
 afterAll(()=>db.$disconnect());

 const now=new Date();
 const first=new Date(now.getTime()-2*day).toISOString();
 const input={rule:{title:'Check materials',frequency:'DAILY',firstAt:first,endAt:first,expectedVersion:0,
  task:{title:'Check materials',description:'Review the approved collateral inventory.',assignee:assignee.userId,
   estimateMinutes:30,priority:'NORMAL'}}};
 const receipts=(id:string)=>withMarketingTenant(db,org,tx=>tx.commandReceipt.findMany({
  where:{organizationId:org,commandType:'Y3_RECURRING_TASK',correlationId:id},
 }));

 it('creates one native occurrence even if the worker is run twice',async()=>{
  const rule=await work.saveRule(owner,input);
  await tick();
  await tick();
  const rows=await receipts(rule.id);
  expect(rows).toHaveLength(1);
  expect(rows[0]?.response).toMatchObject({instant:first});
  expect((await work.list(owner)).rules.find(item=>item.id===rule.id)?.nextRunAt).toBeNull();
 },45000);

 it('rejects a viewer with the required permission in the error',async()=>{
  await expect(work.saveRule(viewer,input)).rejects.toMatchObject({
   status:403,message:expect.stringContaining('tasks:manage'),
  });
 });

 it('keeps recurring work tenant-scoped for reads and writes',async()=>{
  const rule=await work.saveRule(owner,input);
  expect((await work.list(foreign)).rules).toEqual([]);
  await expect(work.generate(foreign,rule.id,{action:'DISABLE',expectedVersion:rule.version}))
   .rejects.toMatchObject({status:404});
 });

 it('rejects a stale edit to the rule',async()=>{
  const rule=await work.saveRule(owner,input);
  await expect(work.generate(owner,rule.id,{action:'DISABLE',expectedVersion:rule.version+1}))
   .rejects.toMatchObject({status:409});
 });

 it('audits the originating rule and cadence trigger',async()=>{
  const rule=await work.saveRule(owner,input);
  await tick();
  const event=await withMarketingTenant(db,org,tx=>tx.auditEvent.findFirstOrThrow({
   where:{organizationId:org,objectId:rule.id,action:'X1_Y3_OCCURRENCES_CREATED'},
  }));
  expect(event.actorId).toBe(owner.userId);
  expect(event.after).toMatchObject({data:{created:1,trigger:'CADENCE'}});
 },45000);

 it('delivers the in-app brief once at the personal UTC hour',async()=>{
  const preferences={expectedVersion:0,preferences:{},briefHourUtc:8};
  await notifications.savePreferences(owner,preferences);
  const at=new Date(now.getTime()-day);
  at.setUTCHours(8,0,0,0);
  const briefs=(organizationId:string)=>withMarketingTenant(db,organizationId,tx=>tx.notification.findMany({
   where:{organizationId,type:'brief.daily'},select:{userId:true,link:true},
  }));
  await notifications.sweep(org,new Date(at.getTime()-60_000),true);
  expect(await briefs(org)).toEqual([]);
  await notifications.sweep(org,at,true);
  await notifications.sweep(org,new Date(at.getTime()+60_000),true);
  expect(await briefs(org)).toEqual([{userId:owner.userId,link:'/app/home'}]);
  await notifications.sweep(foreignOrg,at,true);
  expect(await briefs(foreignOrg)).toEqual([]);
 },45000);

 it('version-fences and audits edits to a personal brief schedule',async()=>{
  const current=await notifications.preferences(assignee);
  const input={expectedVersion:current.version,preferences:{},briefHourUtc:18};
  const saved=await notifications.savePreferences(assignee,input);
  await expect(notifications.savePreferences(assignee,input)).rejects.toMatchObject({status:409});
  await expect(notifications.savePreferences(assignee,{...input,organizationId:foreignOrg}))
   .rejects.toMatchObject({status:400});
  await notifications.savePreferences(assignee,{...input,expectedVersion:saved.version,briefHourUtc:null});
  const events=await withMarketingTenant(db,org,tx=>tx.auditEvent.findMany({
   where:{organizationId:org,actorId:assignee.userId,action:'NOTIFICATION_PREFERENCES_SAVED'},
  }));
  expect(events).toHaveLength(2);
  expect(events.map(event=>event.after)).toEqual(expect.arrayContaining([
   {version:saved.version,briefHourUtc:18,externalEffectsAuthorized:false},
   {version:saved.version+1,briefHourUtc:null,externalEffectsAuthorized:false},
  ]));
 });

 const closedCase=()=>withMarketingTenant(db,org,tx=>tx.qualityCase.create({data:{
  organizationId:org,kind:'CAPA',status:'CLOSED',title:'Evaluate corrective work',description:'Internal process improvement',
  severity:'MEDIUM',createdBy:owner.userId,closedBy:assignee.userId,closure:'Closure evidence',actions:[],
  effectivenessDueAt:new Date(now.getTime()-day),
 }}));

 it('requires a reason to reopen a closed corrective action and creates a new due date',async()=>{
  const c=await closedCase();
  const change={expectedVersion:c.version,status:'INVESTIGATING'};
  await expect(quality.transition(owner,c.id,change)).rejects.toMatchObject({status:400});
  const updated=await quality.transition(owner,c.id,{...change,note:'Additional process defect'});
  expect(updated).toMatchObject({status:'INVESTIGATING',version:c.version+1,closure:null,closedBy:null,effectivenessDueAt:null});
  expect(Date.parse(updated.dueAt!)).toBeGreaterThan(now.getTime());
 });

 it('alerts for a due independent effectiveness review and reopens failed corrective work',async()=>{
  const c=await closedCase();
  const count=()=>withMarketingTenant(db,org,tx=>tx.notification.count({where:{
   organizationId:org,sourceId:c.id,type:'quality.overdue',userId:reviewer.userId,
  }}));
  await notifications.sweep(org,new Date(now.getTime()-2*day),true);
  expect(await count()).toBe(0);
  await notifications.sweep(org,now,true);
  await notifications.sweep(org,now,true);
  expect(await count()).toBe(1);
  const input={expectedVersion:c.version,effective:false,evidence:'The process issue recurred in the pilot.'};
  await expect(qualityOperations.effectiveness(assignee,c.id,input)).rejects.toMatchObject({status:403});
  const reopened=await qualityOperations.effectiveness(reviewer,c.id,input);
  expect(reopened).toMatchObject({status:'INVESTIGATING',requiresCorrectiveReview:true,version:c.version+1,
   effectivenessReview:{effective:false,reviewer:reviewer.userId}});
  expect(await withMarketingTenant(db,org,tx=>tx.auditEvent.count({where:{
   organizationId:org,objectId:c.id,action:'X1_Z4_CORRECTIVE_FOLLOW_UP',actorId:reviewer.userId,
  }}))).toBe(1);
 },45000);

 it('suppresses overdue support notification while the canonical clock is paused',async()=>{
  const support=new Y2AdminOperations(integrationRuntime,new MarketingLearningService(integrationRuntime));
  const ticket=await withMarketingTenant(db,org,tx=>tx.marketingSupportTicket.create({
   data:{organizationId:org,requestedBy:owner.userId,assignedTo:assignee.userId,title:'Timed support',
    category:'REPORTING',priority:'HIGH',description:'Check support clock',diagnostics:{},
    slaStartAt:new Date(now.getTime()-2*day),dueAt:new Date(now.getTime()-day),pausedAt:new Date(now.getTime()-day)},
  }));
  const count=()=>withMarketingTenant(db,org,tx=>tx.notification.count({
   where:{organizationId:org,sourceId:ticket.id,type:'support.ticket_updated'},
  }));
  await notifications.sweep(org,now,true);
  expect(await count()).toBe(0);
  await support.exception(owner,ticket.id,{expectedVersion:ticket.version,action:'RESUME',reason:'Resume support handling'});
  const current=await withMarketingTenant(db,org,tx=>tx.marketingSupportTicket.findUniqueOrThrow({where:{id:ticket.id}}));
  await notifications.sweep(org,new Date(Math.max(now.getTime(),current.dueAt.getTime()+1)),true);
  expect(await count()).toBe(1);
 },45000);
});
