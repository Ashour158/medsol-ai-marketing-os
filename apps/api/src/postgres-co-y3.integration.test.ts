import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,it,expect,beforeAll,afterAll} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {Y3FinanceOperations} from './y3-finance-operations.js';
import {Y3WorkOperations} from './y3-work-operations.js';
import {X1WorkOperations} from './x1-work-operations.js';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('Y3 PostgreSQL',()=>{
 const db=new PrismaClient(),org='y3-'+randomUUID(),other='y3-'+randomUUID();
 const mk=(role:string,organizationId=org)=>{const id=randomUUID();return {userId:id,organizationId,role,email:id+'@example.invalid',subject:id};};
 const maker=mk('ADMIN'),checker=mk('ADMIN'),viewer=mk('VIEWER'),foreign=mk('ADMIN',other);
 const finance=new Y3FinanceOperations(integrationRuntime),work=new Y3WorkOperations(integrationRuntime);
 const taskOwner=new X1WorkOperations(integrationRuntime);
 beforeAll(async()=>{
  await db.organization.createMany({data:[{id:org,name:'Y3 A'},{id:other,name:'Y3 B'}]});
  for(const a of [maker,checker,viewer,foreign]){
   await withMarketingTenant(db,a.organizationId,tx=>tx.user.create({data:{id:a.userId,organizationId:a.organizationId,
    email:a.email,name:a.userId,role:a.role,oidcSubject:a.subject}}));
   await hydrateIdentityForTest(db,a);
  }
 });
 afterAll(()=>db.$disconnect());
 const rule=()=>({title:'Review',frequency:'DAILY',firstAt:'2026-11-28T00:00:00.000Z',endAt:'2026-11-28T00:00:00.000Z',
  expectedVersion:0,task:{title:'Review',description:'Review work',assignee:maker.userId,estimateMinutes:60,priority:'NORMAL'}});
 it('creates native recurring rules',async()=>expect(await work.saveRule(maker,{rule:rule()})).toMatchObject({enabled:true,version:1}));
 it('denies viewer mutation',async()=>await expect(work.saveRule(viewer,{rule:rule()})).rejects.toThrow());
 it('denies foreign access',async()=>{
  const row=await work.saveRule(maker,{rule:rule()});
  await expect(work.generate(foreign,row.id,{action:'GENERATE_DUE',expectedVersion:1})).rejects.toThrow('not found');
 });
 it('rejects stale rule changes',async()=>{
  const row=await work.saveRule(maker,{rule:rule()});
  await expect(work.generate(maker,row.id,{action:'DISABLE',expectedVersion:0})).rejects.toThrow();
 });
 it('writes a same-tenant audit event',async()=>{
  const row=await work.saveRule(maker,{rule:rule()});
  const count=await withMarketingTenant(db,org,tx=>tx.auditEvent.count({where:{organizationId:org,objectId:row.id}}));
  expect(count).toBeGreaterThan(0);
 });
 it('requires independent finance decision',async()=>{
  const line=await withMarketingTenant(db,org,tx=>tx.marketingPlanLine.create({data:{organizationId:org,
   year:2026,quarter:4,program:'Review',tactic:'Review',market:'EG',channel:'email',currency:'EGP',
   plannedMinor:100,status:'APPROVED',createdBy:maker.userId}}));
  const proposal=await finance.amendment(maker,{planLineId:line.id,expectedVersion:1,amountMinor:120,reason:'Updated allocation'});
  const decision={expectedVersion:proposal.version,decision:'APPROVED',rationale:'Independent review'};
  await expect(finance.amendmentDecision(maker,proposal.id,decision)).rejects.toThrow();
  expect(await finance.amendmentDecision(checker,proposal.id,decision)).toMatchObject({status:'APPROVED'});
 });
 it('generates a due occurrence exactly once',async()=>{
  const row=await work.saveRule(maker,{rule:rule()});
  const body={action:'GENERATE_DUE',expectedVersion:row.version};
  const first=await work.generate(maker,row.id,body);
  const replay=await work.generate(maker,row.id,body);
  expect(first).toMatchObject({created:1,remaining:0});
  if(!('taskIds' in first)||first.taskIds.length!==1)throw Error('Expected one recurring task');
  const [taskId]=first.taskIds;
  if(!taskId)throw Error('Expected a recurring task id');
  expect(replay).toMatchObject({created:0,taskIds:[taskId]});
  const dueAt=new Date(Date.parse(rule().firstAt)+86400000).toISOString();
  const [task,creationAudit]=await withMarketingTenant(db,org,tx=>Promise.all([
   tx.workflowExecution.findFirstOrThrow({where:{organizationId:org,id:taskId}}),
   tx.auditEvent.findFirstOrThrow({where:{organizationId:org,objectId:taskId,action:'X1_TASK_CREATED'}}),
  ]));
  expect(task.input).toMatchObject({dueAt});
  expect(creationAudit.after).toMatchObject({data:{dueAt}});
 });
 it('requires fresh delivery evidence after a rejected request is restarted',async()=>{
  const catalog=await taskOwner.catalog(checker,{
   name:'Delivery review',policy:{id:'y3-test',version:1,mode:'ELAPSED',targetMinutes:1440,warningMinutes:240,
    calendar:null,pauseReasons:[]},requiredFields:[],defaultAssigneeRole:'ADMIN',enabled:true,expectedVersion:0,
  });
  const request=await taskOwner.request(maker,{serviceId:catalog.id,title:'Review a delivery',details:{}});
  const taskDetails={title:'Prepare delivery',description:'Prepare the requested work',type:'STANDARD',
   priority:'NORMAL',assignee:checker.userId,estimateMinutes:60};
  const complete=async(task:{id:string;version:number})=>{
   const started=await taskOwner.transition(checker,task.id,{expectedVersion:task.version,to:'IN_PROGRESS',reason:''});
   const review=await taskOwner.transition(checker,task.id,{expectedVersion:started.version,to:'IN_REVIEW',reason:'Work delivered'});
   await taskOwner.decide(maker,task.id,{expectedVersion:review.version,decision:'APPROVED',rationale:'Reviewed delivery'});
  };
  const prior=await taskOwner.triage(checker,request.id,{expectedVersion:1,task:taskDetails});
  await complete(prior);
  await work.requestAction(maker,request.id,{expectedVersion:2,action:'REJECT',reason:'Redo delivery'});
  await work.requestAction(maker,request.id,{expectedVersion:3,action:'RESTART',reason:'Open a fresh delivery'});
  const replacement=await taskOwner.triage(checker,request.id,{expectedVersion:4,task:taskDetails});
  await taskOwner.transition(checker,replacement.id,{expectedVersion:replacement.version,to:'CANCELLED',reason:'Reassign delivery'});
  const decision={expectedVersion:5,action:'ACCEPT',reason:'Reviewed the delivery'};
  await expect(work.requestAction(maker,request.id,decision)).rejects.toMatchObject({status:409});
  const followUp=await work.requestAction(checker,request.id,{
   expectedVersion:5,action:'ADD_TASK',reason:'Prepare a new delivery',task:taskDetails,
  });
  if(!('task' in followUp))throw Error('Expected a linked delivery task');
  await complete(followUp.task);
  await expect(work.requestAction(maker,request.id,{...decision,expectedVersion:6})).resolves.toMatchObject({status:'DELIVERY_ACCEPTED'});
  const history=await work.list(maker);
  const linked=history.requests.find(row=>row.id===request.id)?.tasks;
  expect(linked?.map(task=>task.id)).toEqual(expect.arrayContaining([prior.id,replacement.id,followUp.task.id]));
  const acceptance=await withMarketingTenant(db,org,tx=>tx.auditEvent.findFirstOrThrow({where:{
   organizationId:org,objectId:request.id,action:'X1_Y3_REQUEST_DELIVERY',after:{path:['data','status'],equals:'DELIVERY_ACCEPTED'},
  }}));
  expect(acceptance.after).toMatchObject({data:{taskIds:expect.arrayContaining([replacement.id,followUp.task.id])}});
  expect(acceptance.after).not.toMatchObject({data:{taskIds:expect.arrayContaining([prior.id])}});
 });
});
