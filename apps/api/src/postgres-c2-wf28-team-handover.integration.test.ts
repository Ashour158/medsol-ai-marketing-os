import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {generateKeyPairSync,randomUUID,sign} from 'node:crypto';
import {MarketingWorkflowService} from './marketing-workflow.service.js';
import {AgentService} from './agent.service.js';
import {WorkflowLeaseService} from './workflow-lease.service.js';
import {WorkflowStudioService} from './workflow-studio.service.js';
import {AgentManifestReleaseService} from './agent-manifest-release.service.js';
import {offlineDagDigest} from './r3g-offline-dag.js';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';

/** Close-out round 2 (WF28): typed team handovers are signed and enforced at run time; conversations assemble teams. */
describe.skipIf(!enabled)('Close-out round 2 WF28 PostgreSQL: runtime handover validation and chat-to-team assembly',()=>{
 const db=new PrismaClient();
 const org='wf28-'+randomUUID();
 const mk=()=>{const id='wf28u-'+randomUUID();return{userId:id,organizationId:org,role:'ADMIN',email:id+'@example.invalid',subject:'sub-'+id};};
 const author=mk(),checker=mk(),outsider=mk();
 const pair=generateKeyPairSync('ed25519');
 const saved={key:process.env.MARKETING_DAG_TRUSTED_PUBLIC_KEY_PEM,id:process.env.MARKETING_DAG_TRUSTED_KEY_ID,enabled:process.env.MARKETING_DAG_OFFLINE_EXECUTION_ENABLED,model:process.env.MARKETING_AI_REASONING_ENABLED};
 const flows=new MarketingWorkflowService(db as any,new AgentService(db as any),{} as any,new WorkflowLeaseService(db as any));
 const studio=new WorkflowStudioService(db as any,new AgentManifestReleaseService(db as any),flows);
 const tx=(fn:(t:any)=>Promise<any>):Promise<any>=>withMarketingTenant(db,org,fn);
 const members=[{agentId:'MKT-STR-001',roleLabel:'Market analyst',input:'LaunchBrief.v1',output:'MarketResearchPack.v1'},
  {agentId:'MKT-CONT-001',roleLabel:'Content lead',input:'MarketResearchPack.v1',output:'ContentBrief.v1'}];
 let manifest:any;
 beforeAll(async()=>{
  process.env.MARKETING_DAG_TRUSTED_PUBLIC_KEY_PEM=pair.publicKey.export({type:'spki',format:'pem'}).toString();
  process.env.MARKETING_DAG_TRUSTED_KEY_ID='wf28-signer';process.env.MARKETING_DAG_OFFLINE_EXECUTION_ENABLED='true';delete process.env.MARKETING_AI_REASONING_ENABLED;
  await db.organization.create({data:{id:org,name:'WF28'}});
  await db.user.createMany({data:[author,checker,outsider].map(u=>({id:u.userId,organizationId:org,email:u.email,name:u.userId,role:'ADMIN',oidcSubject:u.subject}))});
  for(const u of [author,checker,outsider])await hydrateIdentityForTest(db,u);
  const t=await studio.saveDraft(author,{expectedVersion:0,kind:'TEAM',blueprintId:'team-wf28',definitionVersion:1,title:'Launch team',team:{purpose:'Research then brief',members}});
  const compiled=await studio.compileDraft(author,t.id,{expectedVersion:t.version});
  expect(compiled.report.ok).toBe(true);
  manifest=compiled.report.manifest;
  const signature=sign(null,Buffer.from('medsol-r3g-dag-signature-v1\n'+offlineDagDigest(manifest)),pair.privateKey).toString('base64url');
  const r=await flows.dagPropose(org,author,{manifest,signature,signerKeyId:'wf28-signer'});
  await flows.dagApprove(org,checker,r.id,1);await flows.dagActivate(org,checker,r.id,0);
 });
 afterAll(async()=>{
  for(const [k,v] of [['MARKETING_DAG_TRUSTED_PUBLIC_KEY_PEM',saved.key],['MARKETING_DAG_TRUSTED_KEY_ID',saved.id],['MARKETING_DAG_OFFLINE_EXECUTION_ENABLED',saved.enabled],
   ['MARKETING_AI_REASONING_ENABLED',saved.model]] as const)if(v===undefined)delete process.env[k];else process.env[k]=v;
  await db.$disconnect();
 });
 const launch=async()=>(await flows.dagLaunch(org,author,{blueprintId:'team-wf28',requestKey:'wf28-'+randomUUID(),objective:'Plan the launch',market:'EG'})).workflowExecutionId!;
 const step=(id:string,key:string)=>tx(t=>t.workflowStepExecution.findFirstOrThrow({where:{organizationId:org,workflowExecutionId:id,stepKey:key}}));

 it('signs each member\'s handover types into the release contract',()=>{
  expect(manifest.stepContracts).toMatchObject({'member-01':{label:'Market analyst',handover:{input:'LaunchBrief.v1',output:'MarketResearchPack.v1'}},
   'member-02':{handover:{input:'MarketResearchPack.v1',output:'ContentBrief.v1'}}});
 });

 it('seals each member result as a typed handover and lets the next member start only on the matching type',async()=>{
  const id=await launch();
  expect(await flows.dagTick(org,author,id)).toMatchObject({status:'WAITING_APPROVAL'});
  const first=(await step(id,'member-01')).output as any,second=(await step(id,'member-02')).output as any;
  expect(first.handover).toMatchObject({type:'MarketResearchPack.v1',producedBy:'MKT-STR-001',payloadDigest:expect.stringMatching(/^sha256:[0-9a-f]{64}$/)});
  expect(second.handover).toMatchObject({type:'ContentBrief.v1',producedBy:'MKT-CONT-001'});
 });

 it('blocks a member whose upstream result carries no matching handover (for example carried over from an older release)',async()=>{
  const id=await launch();
  await tx(t=>t.workflowStepExecution.updateMany({where:{organizationId:org,workflowExecutionId:id,stepKey:{in:['start','member-01']}},
   data:{status:'COMPLETED',completedAt:new Date(),output:{migratedFrom:'older-run',previousOutput:{action:'ASSESS_MARKET'},externalEffectsAuthorized:false}}}));
  expect(await flows.dagTick(org,author,id)).toMatchObject({status:'BLOCKED'});
  const run=await tx(t=>t.workflowExecution.findFirstOrThrow({where:{organizationId:org,id}}));
  expect(run).toMatchObject({currentStep:'HANDOVER_TYPE_MISMATCH'});
  expect((run.error as any).reason).toContain('expects MarketResearchPack.v1');
  expect((await step(id,'member-02')).status).toBe('PENDING');
  expect(await tx(t=>t.auditEvent.count({where:{organizationId:org,objectId:id,action:'DAG_HANDOVER_REJECTED'}}))).toBe(1);
 });

 it('assembles a team draft from a conversation for its owner or members only',async()=>{
  const profile=await tx(t=>t.tenantAgentProfile.create({data:{organizationId:org,agentId:'MKT-STR-001',displayName:'Analyst',instructions:'Review markets',status:'ACTIVE',createdBy:author.userId}}));
  const thread=await tx(t=>t.agentConversation.create({data:{organizationId:org,profileId:profile.id,title:'Q1 launch in Egypt',ownerId:author.userId}}));
  await tx(t=>t.agentConversationMessage.createMany({data:[
   {organizationId:org,threadId:thread.id,mode:'ASK',message:'Size the market first, then ask MKT-CONT-001 for a brief.',response:{kind:'TEXT'},createdBy:author.userId},
   {organizationId:org,threadId:thread.id,mode:'ASK',message:'Finally have MKT-BRAND-001 check it.',response:{kind:'TEXT'},createdBy:author.userId}]}));
  await expect(studio.teamFromConversation(outsider,{threadId:thread.id,blueprintId:'team-from-chat'})).rejects.toThrow('owner or a member');
  const draft=await studio.teamFromConversation(author,{threadId:thread.id,blueprintId:'team-from-chat'}) as any;
  expect(draft).toMatchObject({kind:'TEAM',status:'DRAFT',assembledFrom:{threadId:thread.id,members:3},agentsCreated:0});
  expect(draft.team.members.map((m:any)=>m.agentId)).toEqual(['MKT-STR-001','MKT-CONT-001','MKT-BRAND-001']);
  expect(draft.team.members[1].input).toBe(draft.team.members[0].output);
  const compiled=await studio.compileDraft(author,draft.id,{expectedVersion:draft.version});
  expect(compiled.report.stages.find((s:any)=>s.stage==='TYPE_CHECK')!.issues.filter((i:any)=>i.code==='HANDOVER_TYPE_MISMATCH')).toEqual([]);
  expect(await tx(t=>t.auditEvent.count({where:{organizationId:org,objectId:thread.id,action:'STUDIO_TEAM_FROM_CONVERSATION'}}))).toBe(1);
 });
});
