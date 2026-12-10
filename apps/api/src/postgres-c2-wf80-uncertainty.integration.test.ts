import {integrationRuntime} from './integration-runtime.test-helper.js';
import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {generateKeyPairSync,randomUUID,sign} from 'node:crypto';
import {MarketingWorkflowService} from './marketing-workflow.service.js';
import {AgentService} from './agent.service.js';
import {WorkflowLeaseService} from './workflow-lease.service.js';
import {ApprovalService} from './approval.service.js';
import {offlineDagDigest} from './r3g-offline-dag.js';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
const graph={id:'wf80-uncertainty-flow',version:1,nodes:[{id:'start',type:'TRIGGER'},
 {id:'cmd',type:'DOMAIN_COMMAND',command:'CREATE_TASK',engineId:'E37',title:'Draft the launch brief'},{id:'human',type:'APPROVAL'},{id:'end',type:'END'}],
 edges:[{from:'start',to:'cmd'},{from:'cmd',to:'human'},{from:'human',to:'end'}]};
const manifest={draft:graph,canaryPercent:100,maxSteps:8,executionMode:'DETERMINISTIC_NO_MODEL' as const,
 stepContracts:{human:{label:'Brief check',slaHours:24,acceptance:['Brief names the audience','Claims have sources']}}};

/** Close-out round 2 (WF80): an unsure reviewer hands the gate to a second reviewer, who must resolve the doubt in writing. */
describe.skipIf(!enabled)('Close-out round 2 WF80 PostgreSQL: evaluator uncertainty',()=>{
 const db=new PrismaClient();
 const org='wf80-'+randomUUID();
 const mk=()=>{const id='wf80u-'+randomUUID();return{userId:id,organizationId:org,role:'ADMIN',email:id+'@example.invalid',subject:'sub-'+id};};
 const author=mk(),first=mk(),second=mk();
 const pair=generateKeyPairSync('ed25519');
 const saved={key:process.env.MARKETING_DAG_TRUSTED_PUBLIC_KEY_PEM,id:process.env.MARKETING_DAG_TRUSTED_KEY_ID,enabled:process.env.MARKETING_DAG_OFFLINE_EXECUTION_ENABLED};
 const flows=new MarketingWorkflowService(integrationRuntime,new AgentService(integrationRuntime),{} as any,new WorkflowLeaseService(integrationRuntime));
 const approvals=new ApprovalService(integrationRuntime,flows);
 const tx=(fn:(t:any)=>Promise<any>):Promise<any>=>withMarketingTenant(db,org,fn);
 beforeAll(async()=>{
  process.env.MARKETING_DAG_TRUSTED_PUBLIC_KEY_PEM=pair.publicKey.export({type:'spki',format:'pem'}).toString();
  process.env.MARKETING_DAG_TRUSTED_KEY_ID='wf80-signer';process.env.MARKETING_DAG_OFFLINE_EXECUTION_ENABLED='true';
  await db.organization.create({data:{id:org,name:'WF80'}});
  await db.user.createMany({data:[author,first,second].map(u=>({id:u.userId,organizationId:org,email:u.email,name:u.userId,role:'ADMIN',oidcSubject:u.subject}))});
  for(const u of [author,first,second])await hydrateIdentityForTest(db,u);
  const signature=sign(null,Buffer.from('medsol-r3g-dag-signature-v1\n'+offlineDagDigest(manifest)),pair.privateKey).toString('base64url');
  const r=await flows.dagPropose(org,author,{manifest,signature,signerKeyId:'wf80-signer'});
  await flows.dagApprove(org,first,r.id,1);await flows.dagActivate(org,first,r.id,0);
 });
 afterAll(async()=>{
  for(const [k,v] of [['MARKETING_DAG_TRUSTED_PUBLIC_KEY_PEM',saved.key],['MARKETING_DAG_TRUSTED_KEY_ID',saved.id],['MARKETING_DAG_OFFLINE_EXECUTION_ENABLED',saved.enabled]] as const)
   if(v===undefined)delete process.env[k];else process.env[k]=v;
  await db.$disconnect();
 });

 it('records uncertainty, blocks the unsure reviewer, and needs a written resolution from a second reviewer',async()=>{
  const id=(await flows.dagLaunch(org,author,{blueprintId:'wf80-uncertainty-flow',requestKey:'wf80-'+randomUUID(),objective:'Launch brief',market:'EG'})).workflowExecutionId!;
  expect(await flows.dagTick(org,author,id)).toMatchObject({status:'WAITING_APPROVAL'});
  const gate=await tx(t=>t.approval.findFirstOrThrow({where:{organizationId:org,workflowExecutionId:id,decision:'PENDING'}}));
  await expect(approvals.recordUncertainty(author,gate.id,{unsure:['Claims have sources'],note:'I wrote this myself'})).rejects.toThrow('requester');
  await expect(approvals.recordUncertainty(first,gate.id,{unsure:['Tone is right'],note:'Not a criterion here'})).rejects.toThrow('acceptance criteria');
  await expect(approvals.recordUncertainty(first,'missing',{unsure:['Claims have sources'],note:'No such gate here'})).rejects.toThrow('not found');
  const rec=await approvals.recordUncertainty(first,gate.id,{unsure:['Claims have sources'],note:'Two claims cite an internal deck I cannot open'});
  expect(rec).toMatchObject({decision:'PENDING',secondReviewerRequired:true,uncertainty:[{reviewerId:first.userId,unsure:['Claims have sources']}]});
  const pending=(await approvals.listPending(org)).find((a:any)=>a.id===gate.id) as any;
  expect(pending).toMatchObject({contract:{label:'Brief check',acceptance:['Brief names the audience','Claims have sources']},uncertainty:[{reviewerId:first.userId}]});
  expect(await tx(t=>t.notification.count({where:{organizationId:org,userId:author.userId,type:'workflow.step_uncertain',sourceId:gate.id}}))).toBe(1);

  const base={organizationId:org,correlationId:randomUUID(),approvalId:gate.id,decision:'APPROVED' as const,rationale:'Reviewed the brief',
   acceptanceConfirmed:['Brief names the audience','Claims have sources']};
  await expect(approvals.approve({...base,commandId:randomUUID(),approverUserId:first.userId,uncertaintyResolution:'Looked again myself'})).rejects.toThrow('different reviewer');
  await expect(approvals.approve({...base,commandId:randomUUID(),approverUserId:second.userId})).rejects.toThrow('uncertaintyResolution');
  await approvals.approve({...base,commandId:randomUUID(),approverUserId:second.userId,uncertaintyResolution:'Opened the deck; both claims cite study ABC with page numbers'});
  const decided=await tx(t=>t.auditEvent.findFirstOrThrow({where:{organizationId:org,action:'APPROVAL_DECIDED',objectId:'human',actorId:second.userId}}));
  expect(decided.after).toMatchObject({resolvedUncertainty:['Claims have sources'],uncertaintyResolution:expect.stringContaining('study ABC')});
  expect(await flows.dagTick(org,author,id)).toMatchObject({status:'COMPLETED'});
  expect(await tx(t=>t.auditEvent.count({where:{organizationId:org,action:'APPROVAL_UNCERTAINTY_RECORDED'}}))).toBe(1);
 });

 it('the unsure reviewer may still reject the step',async()=>{
  const id=(await flows.dagLaunch(org,author,{blueprintId:'wf80-uncertainty-flow',requestKey:'wf80-'+randomUUID(),objective:'Launch brief',market:'EG'})).workflowExecutionId!;
  await flows.dagTick(org,author,id);
  const gate=await tx(t=>t.approval.findFirstOrThrow({where:{organizationId:org,workflowExecutionId:id,decision:'PENDING'}}));
  await approvals.recordUncertainty(first,gate.id,{unsure:['Brief names the audience'],note:'Audience is described too loosely'});
  await approvals.approve({organizationId:org,correlationId:randomUUID(),commandId:randomUUID(),approvalId:gate.id,approverUserId:first.userId,decision:'REJECTED',rationale:'Audience unclear'});
  expect((await tx(t=>t.workflowExecution.findFirstOrThrow({where:{organizationId:org,id}}))).status).toBe('BLOCKED');
 });
});
