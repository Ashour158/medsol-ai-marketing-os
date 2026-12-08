import {integrationRuntime} from './integration-runtime.test-helper.js';
import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {generateKeyPairSync,randomUUID,sign} from 'node:crypto';
import {MarketingWorkflowService} from './marketing-workflow.service.js';
import {AgentService} from './agent.service.js';
import {WorkflowLeaseService} from './workflow-lease.service.js';
import {ApprovalService} from './approval.service.js';
import {WorkflowStudioService} from './workflow-studio.service.js';
import {offlineDagDigest} from './r3g-offline-dag.js';
import {cadenceSignals} from './agent-cadence.js';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
import {X5WorkforceOperations} from './x5-workforce-operations.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
const graph=(version=1,extra:Record<string,unknown>[]=[])=>({id:'z2-runtime-flow',version,nodes:[
 {id:'start',type:'TRIGGER'},
 {id:'cmd',type:'DOMAIN_COMMAND',command:'CREATE_TASK',engineId:'E37',title:'Prepare launch checklist'},
 {id:'wait',type:'SCHEDULE',delayMinutes:30},
 {id:'loop',type:'LOOP_BOUNDED',command:'NOTIFY_REQUESTER',maxIterations:3,items:['Brief the sales team','Brief the field team']},
 {id:'human',type:'APPROVAL'},{id:'end',type:'END'},...extra],
 edges:[{from:'start',to:'cmd'},{from:'cmd',to:'wait'},{from:'wait',to:'loop'},{from:'loop',to:'human'},{from:'human',to:'end'}]});
const contracts={human:{label:'Final launch check',slaHours:1,acceptance:['Tasks are created','Teams are notified']}};

describe.skipIf(!enabled)('Close-out Z2 PostgreSQL: internal command nodes, schedules, step contracts, step controls and migration',()=>{
 const db=new PrismaClient();
 const org='z2-'+randomUUID(),other='z2-other-'+randomUUID();
 const mk=(org_:string)=>{const id='z2u-'+randomUUID();return{userId:id,organizationId:org_,role:'ADMIN',email:id+'@example.invalid',subject:'sub-'+id};};
 const author=mk(org),checker=mk(org),foreign=mk(other);
 const pair=generateKeyPairSync('ed25519');
 const saved={key:process.env.MARKETING_DAG_TRUSTED_PUBLIC_KEY_PEM,id:process.env.MARKETING_DAG_TRUSTED_KEY_ID,
  enabled:process.env.MARKETING_DAG_OFFLINE_EXECUTION_ENABLED,model:process.env.MARKETING_AI_REASONING_ENABLED};
 const flows=new MarketingWorkflowService(integrationRuntime,new AgentService(integrationRuntime),{} as any,new WorkflowLeaseService(integrationRuntime));
 const approvals=new ApprovalService(integrationRuntime,flows);
 const studio=new WorkflowStudioService(integrationRuntime,{} as any,flows);
 const manifest=(version=1)=>({draft:graph(version),canaryPercent:100,maxSteps:16,executionMode:'DETERMINISTIC_NO_MODEL' as const,stepContracts:contracts});
 const signer=(m:unknown)=>sign(null,Buffer.from('medsol-r3g-dag-signature-v1\n'+offlineDagDigest(m)),pair.privateKey).toString('base64url');
 let releaseId='';
 const release=async(version:number,expectedActive:number)=>{
  const m=manifest(version);
  const r=await flows.dagPropose(org,author,{manifest:m,signature:signer(m),signerKeyId:'z2-signer'});
  await flows.dagApprove(org,checker,r.id,version);
  await flows.dagActivate(org,checker,r.id,expectedActive);
  return r.id;
 };
 const launch=async()=>{const r=await flows.dagLaunch(org,author,{blueprintId:'z2-runtime-flow',requestKey:'z2-'+randomUUID(),objective:'Prepare the launch',market:'EG'});
  return r.workflowExecutionId!;};
 const run=(id:string)=>withMarketingTenant(db,org,tx=>tx.workflowExecution.findFirstOrThrow({where:{organizationId:org,id}}));
 const step=(id:string,key:string)=>withMarketingTenant(db,org,tx=>tx.workflowStepExecution.findFirstOrThrow({where:{organizationId:org,workflowExecutionId:id,stepKey:key}}));
 const setStep=(id:string,key:string,data:Record<string,unknown>)=>withMarketingTenant(db,org,tx=>tx.workflowStepExecution.updateMany({where:{organizationId:org,workflowExecutionId:id,stepKey:key},data:data as never}));
 // A worker that crashed after claiming the command step: trigger done, command left RUNNING.
 const crash=async(id:string)=>{await setStep(id,'start',{status:'COMPLETED',completedAt:new Date()});await setStep(id,'cmd',{status:'RUNNING'});return flows.dagTick(org,author,id);};

 beforeAll(async()=>{
  process.env.MARKETING_DAG_TRUSTED_PUBLIC_KEY_PEM=pair.publicKey.export({type:'spki',format:'pem'}).toString();
  process.env.MARKETING_DAG_TRUSTED_KEY_ID='z2-signer';
  process.env.MARKETING_DAG_OFFLINE_EXECUTION_ENABLED='true';
  delete process.env.MARKETING_AI_REASONING_ENABLED;
  await db.organization.createMany({data:[{id:org,name:'Z2'},{id:other,name:'Z2 other'}]});
  await db.user.createMany({data:[author,checker,foreign].map(u=>({id:u.userId,organizationId:u.organizationId,email:u.email,name:u.userId,role:'ADMIN',oidcSubject:u.subject}))});
  for(const u of [author,checker,foreign])await hydrateIdentityForTest(db,u);
  releaseId=await release(1,0);
 });
 afterAll(async()=>{
  for(const [k,v] of [['MARKETING_DAG_TRUSTED_PUBLIC_KEY_PEM',saved.key],['MARKETING_DAG_TRUSTED_KEY_ID',saved.id],
   ['MARKETING_DAG_OFFLINE_EXECUTION_ENABLED',saved.enabled],['MARKETING_AI_REASONING_ENABLED',saved.model]] as const)if(v===undefined)delete process.env[k];else process.env[k]=v;
  await db.$disconnect();
 });

 it('runs an internal command, waits on a schedule, loops a bounded command and opens a gate carrying its signed contract',async()=>{
  const id=await launch();
  const first=await flows.dagTick(org,author,id);
  expect(first).toMatchObject({status:'RUNNING',scheduleState:'NOT_DUE'});
  const cmd=await step(id,'cmd');
  expect(cmd).toMatchObject({status:'COMPLETED',output:{command:'CREATE_TASK',items:1,actorId:author.userId}});
  const taskId=(cmd.output as {results:string[]}).results[0]!;
  const task=await withMarketingTenant(db,org,tx=>tx.workflowExecution.findFirstOrThrow({where:{organizationId:org,id:taskId}}));
  expect((task.input as {title:string}).title).toBe('Prepare launch checklist');
  expect((await step(id,'wait')).status).toBe('RUNNING');
  expect(await flows.runDueSchedules(org)).toMatchObject({resumed:0});
  // Time passes: the schedule is due.
  await setStep(id,'wait',{output:{scheduleDueAt:new Date(Date.now()-1000).toISOString(),delayMinutes:30,externalEffectsAuthorized:false}});
  expect(await flows.runDueSchedules(org)).toMatchObject({observed:1,resumed:1,failed:0});
  expect((await step(id,'loop')).output).toMatchObject({command:'NOTIFY_REQUESTER',items:2,results:['notified','notified']});
  expect(await withMarketingTenant(db,org,tx=>tx.notification.count({where:{organizationId:org,userId:author.userId,type:'workflow.notice'}}))).toBe(2);
  expect((await run(id)).status).toBe('WAITING_APPROVAL');
  const gate=await withMarketingTenant(db,org,tx=>tx.approval.findFirstOrThrow({where:{organizationId:org,workflowExecutionId:id,decision:'PENDING'}}));
  expect(gate.scope).toMatchObject({contract:{label:'Final launch check',acceptance:['Tasks are created','Teams are notified'],dueAt:expect.any(String)}});
  expect(await withMarketingTenant(db,org,tx=>tx.auditEvent.count({where:{organizationId:org,objectId:id,action:{in:['DAG_DOMAIN_COMMAND_EXECUTED','DAG_SCHEDULE_WAITING']}}}))).toBe(3);

  // A review gate can never be skipped, even by a supervisor.
  await expect(studio.stepControl(author,id,{expectedVersion:(await run(id)).version,action:'SKIP_REQUEST',stepKey:'human',reason:'Skip the review please'}))
   .rejects.toThrow('cannot be skipped');
  // Overdue gate escalates to the requester through the cadence signal.
  await withMarketingTenant(db,org,tx=>tx.approval.update({where:{id:gate.id},data:{scope:{...(gate.scope as object),contract:{...(gate.scope as any).contract,dueAt:new Date(Date.now()-60000).toISOString()}}}}));
  const overdue=(await withMarketingTenant(db,org,tx=>cadenceSignals(tx,org))).find(sg=>sg.type==='workflow.step_overdue'&&sg.sourceId===gate.id);
  expect(overdue).toMatchObject({userIds:[author.userId],dedupeKey:'workflow.step_overdue:'+gate.id});
  // Acceptance criteria must all be confirmed by the independent reviewer.
  const cmdBase={organizationId:org,correlationId:randomUUID(),approvalId:gate.id,approverUserId:checker.userId,decision:'APPROVED' as const,rationale:'Checked the launch prep'};
  await expect(approvals.approve({...cmdBase,commandId:randomUUID(),acceptanceConfirmed:['Tasks are created']})).rejects.toThrow('Teams are notified');
  await approvals.approve({...cmdBase,commandId:randomUUID(),acceptanceConfirmed:['Tasks are created','Teams are notified']});
  expect(await flows.dagTick(org,author,id)).toMatchObject({status:'COMPLETED'});
  const decided=await withMarketingTenant(db,org,tx=>tx.auditEvent.findFirstOrThrow({where:{organizationId:org,action:'APPROVAL_DECIDED',objectId:'human'}}));
  expect(decided.after).toMatchObject({acceptanceConfirmed:['Tasks are created','Teams are notified']});
 });

 it('retries an uncertain step and skips one only with an independent supervisor decision',async()=>{
  const a=await launch();
  expect(await crash(a)).toMatchObject({status:'BLOCKED'});
  let r=await run(a);
  await expect(studio.stepControl(author,a,{expectedVersion:r.version,action:'RETRY',stepKey:'wait',reason:'Retry the wrong step'})).rejects.toThrow('waiting on');
  await expect(studio.stepControl(foreign,a,{expectedVersion:r.version,action:'RETRY',stepKey:'cmd',reason:'Cross-tenant retry'})).rejects.toThrow('not found');
  await studio.stepControl(author,a,{expectedVersion:r.version,action:'RETRY',stepKey:'cmd',reason:'Worker crashed; re-run the command'});
  expect(await step(a,'cmd')).toMatchObject({status:'PENDING',attempt:2});
  expect((await run(a)).status).toBe('RUNNING');
  await flows.dagTick(org,author,a);
  expect((await step(a,'cmd')).status).toBe('COMPLETED');

  const b=await launch();
  await crash(b);
  r=await run(b);
  const req=await studio.stepControl(author,b,{expectedVersion:r.version,action:'SKIP_REQUEST',stepKey:'cmd',reason:'The checklist already exists'});
  expect((req as {approvalId?:string}).approvalId).toBeTruthy();
  await expect(studio.stepControl(author,b,{expectedVersion:r.version,action:'SKIP_DECIDE',stepKey:'cmd',reason:'Approving my own skip',decision:'APPROVED'}))
   .rejects.toThrow();
  const ok=await studio.stepControl(checker,b,{expectedVersion:r.version,action:'SKIP_DECIDE',stepKey:'cmd',reason:'Confirmed the checklist exists',decision:'APPROVED'});
  expect(ok).toMatchObject({decision:'APPROVED',status:'RUNNING'});
  expect((await step(b,'cmd')).output).toMatchObject({skipped:true});
  expect(await withMarketingTenant(db,org,tx=>tx.workflowSupervisionAction.count({where:{organizationId:org,workflowExecutionId:b}}))).toBe(2);
 });

 it('moves a paused run to a newer release, carrying completed work but re-running review gates',async()=>{
  const id=await launch();
  await flows.dagTick(org,author,id); // cmd done, schedule waiting
  const before=await run(id);
  await studio.control(author,id,{expectedVersion:before.version,action:'PAUSE',reason:'Moving to the new release'});
  const r2=await release(2,1);
  const paused=await run(id);
  await expect(studio.migrateRun(author,id,{expectedVersion:paused.version,targetDeploymentId:releaseId,reason:'Wrong target release'})).rejects.toThrow('active release');
  await expect(studio.migrateRun(foreign,id,{expectedVersion:paused.version,targetDeploymentId:r2,reason:'Cross-tenant move'})).rejects.toThrow('not found');
  const moved=await studio.migrateRun(author,id,{expectedVersion:paused.version,targetDeploymentId:r2,reason:'Adopt release 2'});
  expect(moved.carried).toEqual(['start','cmd']);
  expect(moved.rerun).toEqual(expect.arrayContaining(['wait','loop','human','end']));
  expect((await run(id))).toMatchObject({status:'CANCELLED',error:{migratedTo:moved.newRunId}});
  const fresh=await run(moved.newRunId);
  expect(fresh).toMatchObject({status:'RUNNING',causationId:id});
  expect(await flows.dagTick(org,author,moved.newRunId)).toMatchObject({scheduleState:'NOT_DUE'}); // continues at the schedule, the task is not created twice
  expect(await withMarketingTenant(db,org,tx=>tx.auditEvent.count({where:{organizationId:org,action:'WORKFLOW_RUN_MIGRATED',objectId:id}}))).toBe(1);
 });
 it('shares a conversation with members and viewers; only the owner manages the group and only members post',async()=>{
  const x5=new X5WorkforceOperations(integrationRuntime);
  const viewer=mk(org);
  await db.user.create({data:{id:viewer.userId,organizationId:org,email:viewer.email,name:viewer.userId,role:'ADMIN',oidcSubject:viewer.subject}});
  await hydrateIdentityForTest(db,viewer);
  const profile=await withMarketingTenant(db,org,tx=>tx.tenantAgentProfile.create({data:{organizationId:org,agentId:'MKT-CMO-001',displayName:'Planner',
   instructions:'Plan campaigns for review',status:'ACTIVE',createdBy:author.userId}}));
  const t=await x5.thread(author,{profileId:profile.id,title:'Launch planning'});
  await expect(x5.message(checker,t.id,{expectedVersion:t.version,mode:'ASK',message:'May I join?'})).rejects.toThrow('Your conversation not found');
  let g=await x5.participants(author,t.id,{expectedVersion:t.version,action:'ADD',userId:checker.userId,role:'MEMBER'});
  g=await x5.participants(author,t.id,{expectedVersion:g.threadVersion,action:'ADD',userId:viewer.userId,role:'VIEWER'});
  expect(g.participants).toHaveLength(2);
  await expect(x5.participants(checker,t.id,{expectedVersion:g.threadVersion,action:'REMOVE',userId:viewer.userId})).rejects.toThrow('Your conversation not found');
  await expect(x5.participants(author,t.id,{expectedVersion:g.threadVersion,action:'ADD',userId:foreign.userId,role:'MEMBER'})).rejects.toThrow('Active colleague not found');
  await expect(x5.participants(author,t.id,{expectedVersion:1,action:'ADD',userId:viewer.userId,role:'MEMBER'})).rejects.toThrow();
  const posted=await x5.message(checker,t.id,{expectedVersion:g.threadVersion,mode:'ASK',message:'What is the launch date?'});
  expect(posted.realModelInvocations).toBe(0);
  await expect(x5.message(viewer,t.id,{expectedVersion:posted.threadVersion,mode:'ASK',message:'Can I post?'})).rejects.toThrow('Viewers can read');
  const home=await x5.home(viewer);
  expect(home.threads.map((x:{id:string})=>x.id)).toContain(t.id);
  expect(home.myRoles[t.id]).toBe('VIEWER');
  await x5.participants(author,t.id,{expectedVersion:posted.threadVersion,action:'REMOVE',userId:checker.userId});
  expect((await x5.home(checker)).threads.map((x:{id:string})=>x.id)).not.toContain(t.id);
  expect(await withMarketingTenant(db,org,tx=>tx.auditEvent.count({where:{organizationId:org,objectId:t.id,action:{startsWith:'X5_THREAD_PARTICIPANT_'}}}))).toBe(3);
 });
});
