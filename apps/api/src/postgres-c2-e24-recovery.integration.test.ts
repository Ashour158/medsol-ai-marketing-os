import {integrationRuntime} from './integration-runtime.test-helper.js';
import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {generateKeyPairSync,randomUUID,sign} from 'node:crypto';
import {MarketingWorkflowService} from './marketing-workflow.service.js';
import {AgentService} from './agent.service.js';
import {WorkflowLeaseService} from './workflow-lease.service.js';
import {ApprovalService} from './approval.service.js';
import {WorkflowStudioService} from './workflow-studio.service.js';
import {offlineDagDigest,parseOfflineDagManifest} from './r3g-offline-dag.js';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
const graph={id:'e24-recovery-flow',version:1,nodes:[
 {id:'start',type:'TRIGGER'},
 {id:'cmd',type:'DOMAIN_COMMAND',command:'CREATE_TASK',engineId:'E37',title:'Prepare the field kit'},
 {id:'notice',type:'DOMAIN_COMMAND',command:'NOTIFY_REQUESTER',engineId:'E24',title:'The field kit is on its way'},
 {id:'human',type:'APPROVAL'},{id:'end',type:'END'},
 // Attached recovery nodes: not wired, they name the step they guard.
 {id:'on-cmd-fail',type:'ERROR_HANDLER',target:'cmd',command:'NOTIFY_REQUESTER',engineId:'E24',title:'Kit preparation failed'},
 {id:'on-reject',type:'ERROR_HANDLER',target:'human',command:'CREATE_TASK',engineId:'E37',title:'Rework the field kit'},
 {id:'undo-cmd',type:'COMPENSATE',target:'cmd',title:'Kit no longer needed'},
 {id:'undo-notice',type:'COMPENSATE',target:'notice',title:'Kit no longer coming'}],
 edges:[{from:'start',to:'cmd'},{from:'cmd',to:'notice'},{from:'notice',to:'human'},{from:'human',to:'end'}]};

/** Close-out round 2 (E24): error-handler and compensation nodes in signed releases, run once, inside the tenant. */
describe.skipIf(!enabled)('Close-out round 2 E24 PostgreSQL: error handlers and compensation',()=>{
 const db=new PrismaClient();
 const org='e24-'+randomUUID();
 const mk=()=>{const id='e24u-'+randomUUID();return{userId:id,organizationId:org,role:'ADMIN',email:id+'@example.invalid',subject:'sub-'+id};};
 const author=mk(),checker=mk(),starter=mk();
 const pair=generateKeyPairSync('ed25519');
 const saved={key:process.env.MARKETING_DAG_TRUSTED_PUBLIC_KEY_PEM,id:process.env.MARKETING_DAG_TRUSTED_KEY_ID,
  enabled:process.env.MARKETING_DAG_OFFLINE_EXECUTION_ENABLED,model:process.env.MARKETING_AI_REASONING_ENABLED};
 const flows=new MarketingWorkflowService(integrationRuntime,new AgentService(integrationRuntime),{} as any,new WorkflowLeaseService(integrationRuntime));
 const approvals=new ApprovalService(integrationRuntime,flows);
 const studio=new WorkflowStudioService(integrationRuntime,{} as any,flows);
 const manifest={draft:graph,canaryPercent:100,maxSteps:16,executionMode:'DETERMINISTIC_NO_MODEL' as const};
 const tx=(fn:(t:any)=>Promise<any>):Promise<any>=>withMarketingTenant(db,org,fn);
 const run=(id:string)=>tx(t=>t.workflowExecution.findFirstOrThrow({where:{organizationId:org,id}}));
 const step=(id:string,key:string)=>tx(t=>t.workflowStepExecution.findFirstOrThrow({where:{organizationId:org,workflowExecutionId:id,stepKey:key}}));
 const launch=async(who=author)=>(await flows.dagLaunch(org,who,{blueprintId:'e24-recovery-flow',requestKey:'e24-'+randomUUID(),objective:'Ship the kit',market:'EG'})).workflowExecutionId!;
 const taskOf=async(id:string)=>{const s=await step(id,'cmd');return (s.output as {results:string[]}).results[0]!;};

 beforeAll(async()=>{
  process.env.MARKETING_DAG_TRUSTED_PUBLIC_KEY_PEM=pair.publicKey.export({type:'spki',format:'pem'}).toString();
  process.env.MARKETING_DAG_TRUSTED_KEY_ID='e24-signer';
  process.env.MARKETING_DAG_OFFLINE_EXECUTION_ENABLED='true';
  delete process.env.MARKETING_AI_REASONING_ENABLED;
  await db.organization.create({data:{id:org,name:'E24'}});
  await db.user.createMany({data:[author,checker,starter].map(u=>({id:u.userId,organizationId:org,email:u.email,name:u.userId,role:'ADMIN',oidcSubject:u.subject}))});
  for(const u of [author,checker,starter])await hydrateIdentityForTest(db,u);
  const signature=sign(null,Buffer.from('medsol-r3g-dag-signature-v1\n'+offlineDagDigest(manifest)),pair.privateKey).toString('base64url');
  const r=await flows.dagPropose(org,author,{manifest,signature,signerKeyId:'e24-signer'});
  await flows.dagApprove(org,checker,r.id,1);
  await flows.dagActivate(org,checker,r.id,0);
 });
 afterAll(async()=>{
  for(const [k,v] of [['MARKETING_DAG_TRUSTED_PUBLIC_KEY_PEM',saved.key],['MARKETING_DAG_TRUSTED_KEY_ID',saved.id],
   ['MARKETING_DAG_OFFLINE_EXECUTION_ENABLED',saved.enabled],['MARKETING_AI_REASONING_ENABLED',saved.model]] as const)if(v===undefined)delete process.env[k];else process.env[k]=v;
  await db.$disconnect();
 });

 it('signs attached recovery nodes and refuses wired or mistargeted ones',()=>{
  const parsed=parseOfflineDagManifest(manifest);
  expect(parsed.draft.nodes.find(n=>n.id==='undo-cmd')).toMatchObject({type:'COMPENSATE',target:'cmd'});
  const wired={...manifest,draft:{...graph,edges:[...graph.edges,{from:'human',to:'undo-cmd'}]}};
  expect(()=>parseOfflineDagManifest(wired)).toThrow('ATTACHED_NODE_WIRED');
  const badTarget={...manifest,draft:{...graph,nodes:graph.nodes.map(n=>n.id==='undo-cmd'?{...n,target:'human'}:n)}};
  expect(()=>parseOfflineDagManifest(badTarget)).toThrow('INVALID_TARGET');
 });

 it('a rejected gate runs its error handler, then undoes completed commands in reverse order, exactly once',async()=>{
  const id=await launch();
  expect(await flows.dagTick(org,author,id)).toMatchObject({status:'WAITING_APPROVAL'});
  const taskId=await taskOf(id);
  const gate=await tx(t=>t.approval.findFirstOrThrow({where:{organizationId:org,workflowExecutionId:id,decision:'PENDING'}}));
  await approvals.approve({organizationId:org,correlationId:randomUUID(),commandId:randomUUID(),approvalId:gate.id,approverUserId:checker.userId,decision:'REJECTED',rationale:'Wrong kit contents'} as any);
  const r=await run(id);
  expect(r.status).toBe('BLOCKED');
  const rec=(r.output as {recovery:any}).recovery;
  expect(rec).toMatchObject({cause:'GATE_REJECTED',failedStepKey:'human',handler:{nodeId:'on-reject',command:'CREATE_TASK',outcome:'TASK_CREATED'},externalEffectsAuthorized:false});
  expect(rec.compensations.map((c:any)=>c.nodeId)).toEqual(['undo-notice','undo-cmd']); // saga order: last done, first undone
  expect(rec.compensations[1].outcomes).toEqual(['CANCELLED:'+taskId]);
  const task=await tx(t=>t.workflowExecution.findFirstOrThrow({where:{organizationId:org,id:taskId}}));
  expect(task).toMatchObject({status:'CANCELLED',currentStep:'CANCELLED'});
  const rework=await tx(t=>t.workflowExecution.findFirstOrThrow({where:{organizationId:org,id:rec.handler.result}}));
  expect((rework.input as {title:string;assignee:string})).toMatchObject({title:'Rework the field kit',assignee:author.userId});
  const notes=await tx(t=>t.notification.findMany({where:{organizationId:org,sourceId:id},select:{title:true}}));
  expect(notes.map((n:{title:string})=>n.title)).toEqual(expect.arrayContaining(['The field kit is on its way','Withdrawn: The field kit is on its way']));
  expect((await step(id,'cmd')).output).toMatchObject({compensated:{by:'undo-cmd'}});
  const audits=await tx(t=>t.auditEvent.findMany({where:{organizationId:org,objectId:id,action:{in:['DAG_ERROR_HANDLED','DAG_STEP_COMPENSATED']}},select:{action:true}}));
  expect(audits.map((a:{action:string})=>a.action).sort()).toEqual(['DAG_ERROR_HANDLED','DAG_STEP_COMPENSATED','DAG_STEP_COMPENSATED']);
 });

 it('terminating a run compensates, but keeps a task someone already finished',async()=>{
  const id=await launch();
  await flows.dagTick(org,author,id);
  const taskId=await taskOf(id);
  await tx(t=>t.workflowExecution.updateMany({where:{organizationId:org,id:taskId},data:{currentStep:'DONE',status:'COMPLETED'}}));
  const r=await run(id);
  await studio.control(author,id,{expectedVersion:r.version,action:'TERMINATE',reason:'Campaign was cancelled'});
  const rec=((await run(id)).output as {recovery:any}).recovery;
  expect(rec).toMatchObject({cause:'TERMINATED',failedStepKey:null,handler:null});
  expect(rec.compensations.find((c:any)=>c.nodeId==='undo-cmd').outcomes).toEqual(['KEPT:'+taskId]);
  expect((await tx(t=>t.workflowExecution.findFirstOrThrow({where:{organizationId:org,id:taskId}}))).currentStep).toBe('DONE');
 });

 it('a failed command blocks the run and runs that step\'s error handler; nothing completed, so nothing is undone',async()=>{
  const id=await launch(starter);
  await tx(t=>t.user.updateMany({where:{organizationId:org,id:starter.userId},data:{disabledAt:new Date()}}));
  expect(await flows.dagTick(org,author,id)).toMatchObject({status:'BLOCKED'});
  const r=await run(id);
  expect(r).toMatchObject({status:'BLOCKED',currentStep:'COMMAND_REQUESTER_UNAVAILABLE'});
  expect((await step(id,'cmd')).status).toBe('FAILED');
  expect((r.output as {recovery:any}).recovery).toMatchObject({cause:'STEP_FAILED',failedStepKey:'cmd',
   handler:{nodeId:'on-cmd-fail',command:'NOTIFY_REQUESTER',outcome:'requester-unavailable'},compensations:[]});
 });
});
