import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,it,expect,vi} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {generateKeyPairSync,randomUUID,sign} from 'node:crypto';
import {MarketingWorkflowService} from './marketing-workflow.service.js';
import {AgentService} from './agent.service.js';
import {WorkflowLeaseService} from './workflow-lease.service.js';
import {ApprovalService} from './approval.service.js';
import {offlineDagDigest} from './r3g-offline-dag.js';
import {permissionForMarketingRoute} from './marketing-permissions.js';
// Close-out Z4
import {reassignPendingGate} from './y3-gate-reassignment.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
describe('WF54 recurring dispatch real PostgreSQL acceptance',()=>{
 it('requires tenant management for series read and cancel',()=>{
  expect(permissionForMarketingRoute('GET','/marketing/architecture/series/dag-series-fixture')).toBe('MANAGE_TENANT');
  expect(permissionForMarketingRoute('POST','/marketing/architecture/series/dag-series-fixture/cancel')).toBe('MANAGE_TENANT');
  expect(()=>permissionForMarketingRoute('POST','/marketing/architecture/series/dag-series-fixture/execute')).toThrow('not in the permission registry');
 });
 it.skipIf(!enabled)('dispatches a recurring run, reassigns its pending review, and cancels its untouched occurrence',async()=>{
  const db=new PrismaClient(),org='wf54-rec-'+randomUUID(),other='wf54-foreign-'+randomUUID();
  const actor=(userId:string,organizationId=org)=>({organizationId,userId,subject:'sub-'+randomUUID(),role:'ADMIN',email:userId+'@example.invalid'});
  const author=actor('maker-'+randomUUID()),reviewer=actor('reviewer-'+randomUUID()),foreign=actor('foreign-'+randomUUID(),other);
  const manager=actor('manager-'+randomUUID()),replacement=actor('replacement-'+randomUUID());
  const keys=generateKeyPairSync('ed25519');
  const names=['MARKETING_DAG_TRUSTED_PUBLIC_KEY_PEM','MARKETING_DAG_TRUSTED_KEY_ID','MARKETING_DAG_OFFLINE_EXECUTION_ENABLED','MARKETING_AI_REASONING_ENABLED','MARKETING_DAG_KNOWLEDGE_ENABLED','MARKETING_DAG_RECURRING_ENABLED','MARKETING_BRAIN_WORKER_ENABLED'] as const;
  const previous=names.map(n=>process.env[n]);
  process.env.MARKETING_DAG_TRUSTED_PUBLIC_KEY_PEM=keys.publicKey.export({type:'spki',format:'pem'}).toString();
  process.env.MARKETING_DAG_TRUSTED_KEY_ID='wf54-rec-key';
  process.env.MARKETING_DAG_OFFLINE_EXECUTION_ENABLED='true';
  process.env.MARKETING_BRAIN_WORKER_ENABLED='true';
  delete process.env.MARKETING_AI_REASONING_ENABLED;
  delete process.env.MARKETING_DAG_KNOWLEDGE_ENABLED;
  delete process.env.MARKETING_DAG_RECURRING_ENABLED;
  try{
   await db.$connect();
   await db.organization.createMany({data:[{id:org,name:'Recurring fixture'},{id:other,name:'Other fixture'}]});
   for(const user of [author,reviewer,foreign,manager,replacement]){
    await withMarketingTenant(db as PrismaService,user.organizationId,tx=>tx.user.create({data:{
     id:user.userId,organizationId:user.organizationId,email:user.email,oidcSubject:user.subject,name:'Fixture',role:'ADMIN',
    }}));
    await hydrateIdentityForTest(db as PrismaService,user);
   }
   const flows=new MarketingWorkflowService(integrationRuntime,new AgentService(integrationRuntime),{} as any,new WorkflowLeaseService(integrationRuntime));
   const approvals=new ApprovalService(integrationRuntime,flows);
   const manifest={draft:{id:'wf54-rec-fixture',version:1,nodes:[{id:'start',type:'TRIGGER'},{id:'science',type:'AGENT_TASK',agentId:'MKT-SCI-001'},{id:'review',type:'APPROVAL'},{id:'end',type:'END'}],edges:[{from:'start',to:'science'},{from:'science',to:'review'},{from:'review',to:'end'}]},canaryPercent:100,maxSteps:8,executionMode:'DETERMINISTIC_NO_MODEL'};
   const signature=sign(null,Buffer.from('medsol-r3g-dag-signature-v1\n'+offlineDagDigest(manifest)),keys.privateKey).toString('base64url');
   const proposed=await flows.dagPropose(org,author,{manifest,signature,signerKeyId:'wf54-rec-key'});
   await flows.dagApprove(org,reviewer,proposed.id,1);await flows.dagActivate(org,reviewer,proposed.id,0);
   // Drive the scheduler clock without sleeping or requiring a future real-world fixture.
   const actual=Date.now();
   vi.useFakeTimers({toFake:['Date']});
   vi.setSystemTime(new Date(actual-60_000));
   const recurrence={firstAt:new Date(actual-30_000).toISOString(),intervalDays:1,count:2,windowMinutes:60};
   const request={blueprintId:manifest.draft.id,requestKey:'wf54-rec-'+randomUUID(),objective:'Recurring scientific evidence review',recurrence,workControl:{schema:'medsol.wf54-work-control.v1',startWindow:null,deadlines:[],assignments:[{stepKey:'review',reviewerUserId:reviewer.userId}]}};
   await expect(flows.dagLaunch(org,author,request)).rejects.toThrow('worker is disabled');
   process.env.MARKETING_DAG_RECURRING_ENABLED='true';
   const launched=await flows.dagLaunch(org,author,request);
   if(!('seriesId' in launched)||!launched.seriesId||!launched.workflowExecutionId||!launched.occurrences)throw Error('Expected durable series');
   const id=launched.seriesId,first=launched.workflowExecutionId;
   expect(launched.occurrences).toHaveLength(2);
   expect(await flows.dagLaunch(org,author,request)).toMatchObject({seriesId:id,replayed:true});
   await expect(flows.dagLaunch(org,author,{...request,objective:'Changed objective'})).rejects.toThrow('different input');
   await expect(flows.dagSeries(other,foreign,id)).rejects.toThrow('not found');
   expect(await flows.runDueRecurringDag(org)).toMatchObject({status:'EMPTY',observed:0});
   expect(await db.agentExecution.count({where:{organizationId:org}})).toBe(0);
   vi.useRealTimers();
   expect(await flows.runDueRecurringDag(org)).toMatchObject({status:'WAITING_APPROVAL',observed:1});
   expect(await flows.runDueRecurringDag(org)).toMatchObject({status:'EMPTY'});
   const gate=await db.approval.findFirstOrThrow({where:{organizationId:org,workflowExecutionId:first,decision:'PENDING'}});
   expect(gate.requestedBy).toBe(author.userId);
   expect(gate.scope).toMatchObject({assignmentPin:{reviewerUserId:reviewer.userId}});
   const run=await db.workflowExecution.findFirstOrThrow({where:{organizationId:org,id:first}});
   const reassignment={expectedVersion:run.version,approvalId:gate.id,reviewerUserId:replacement.userId,reason:'Cover assigned leave'};
   const reassign=(by:typeof manager,input=reassignment)=>reassignPendingGate(integrationRuntime,by,first,input);
   await expect(reassign(foreign)).rejects.toMatchObject({status:404});
   await expect(reassign(author)).rejects.toMatchObject({status:403});
   await expect(reassign(manager,{...reassignment,expectedVersion:run.version+1})).rejects.toMatchObject({status:409});
   expect(await reassign(manager)).toMatchObject({version:run.version+1,reviewerUserId:replacement.userId});
   expect(await db.auditEvent.count({where:{organizationId:org,objectId:first,action:'X1_Y3_GATE_REASSIGNED'}})).toBe(1);
   const decide=(approverUserId:string)=>approvals.approve({
    organizationId:org,approvalId:gate.id,commandId:randomUUID(),correlationId:randomUUID(),approverUserId,
    decision:'APPROVED',rationale:'Independent recurring evidence review accepted',
   });
   await expect(decide(author.userId)).rejects.toThrow();
   await expect(decide(reviewer.userId)).rejects.toThrow('assigned reviewer');
   expect(await decide(replacement.userId)).toMatchObject({decision:'APPROVED'});
   expect(await flows.runDueRecurringDag(org)).toMatchObject({status:'EMPTY'});
   const cancelled=await flows.dagSeries(org,author,id,true);
   expect(cancelled).toMatchObject({status:'CANCELLED',occurrences:[{id:first,status:'RUNNING'},{status:'CANCELLED'}]});
   expect(await flows.dagSeries(org,author,id,true)).toMatchObject({status:'CANCELLED'});
   expect(await flows.dagTick(org,author,first)).toMatchObject({status:'COMPLETED'});
   expect(await db.agentExecution.count({where:{organizationId:org}})).toBe(1);
   expect(await db.modelUsage.count({where:{organizationId:org}})).toBe(0);
   expect(await db.auditEvent.count({where:{organizationId:org,action:'DAG_RECURRING_SERIES_CANCELLED'}})).toBe(1);
  }finally{
   vi.useRealTimers();
   for(const [index,name] of names.entries()){
    const value=previous[index];
    if(value===undefined)delete process.env[name];
    else process.env[name]=value;
   }
   await db.$disconnect();
  }
 },90000);
});
