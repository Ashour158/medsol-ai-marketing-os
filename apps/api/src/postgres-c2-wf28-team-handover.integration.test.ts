import {integrationRuntime} from './integration-runtime.test-helper.js';
import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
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
 const flows=new MarketingWorkflowService(integrationRuntime,new AgentService(integrationRuntime),{} as any,new WorkflowLeaseService(integrationRuntime));
 const studio=new WorkflowStudioService(integrationRuntime,new AgentManifestReleaseService(integrationRuntime),flows);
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

 it('Part XV: a member after a join starts only when the parallel branches hand on exactly the expected set of types',async()=>{
  const graph={id:'wf28-parallel',version:1,nodes:[{id:'start',type:'TRIGGER'},{id:'split',type:'PARALLEL'},
   {id:'research',type:'AGENT_TASK',agentId:'MKT-STR-001'},{id:'concept',type:'AGENT_TASK',agentId:'MKT-CONT-001'},{id:'join',type:'JOIN'},
   {id:'plan',type:'AGENT_TASK',agentId:'MKT-STR-001'},{id:'review',type:'HUMAN_TASK'},{id:'end',type:'END'}],
   edges:[{from:'start',to:'split'},{from:'split',to:'research'},{from:'split',to:'concept'},{from:'research',to:'join'},{from:'concept',to:'join'},
    {from:'join',to:'plan'},{from:'plan',to:'review'},{from:'review',to:'end'}]};
  const settings={research:{label:'Research',handover:{input:'LaunchBrief.v1',output:'MarketResearchPack.v1'}},
   concept:{label:'Concept',handover:{input:'LaunchBrief.v1',output:'CreativeConcept.v1'}},
   plan:{label:'Plan',handover:{input:'MarketResearchPack.v1+CreativeConcept.v1',output:'LaunchPlan.v1'}},review:{label:'Review',acceptance:['Plan is coherent']}};
  const d=await studio.saveDraft(author,{expectedVersion:0,kind:'WORKFLOW',blueprintId:'wf28-parallel',definitionVersion:1,title:'Parallel team',graph,stepSettings:settings});
  const compiled=await studio.compileDraft(author,d.id,{expectedVersion:d.version});
  expect(compiled.report.ok,JSON.stringify(compiled.report.stages.filter((s:any)=>s.status==='FAIL'))).toBe(true);
  expect((compiled.report.manifest as any).stepContracts.plan.handover.input).toBe('MarketResearchPack.v1+CreativeConcept.v1');
  const m=compiled.report.manifest!,signature=sign(null,Buffer.from('medsol-r3g-dag-signature-v1\n'+offlineDagDigest(m)),pair.privateKey).toString('base64url');
  const r=await flows.dagPropose(org,author,{manifest:m,signature,signerKeyId:'wf28-signer'});
  await flows.dagApprove(org,checker,r.id,1);await flows.dagActivate(org,checker,r.id,0);
  const go=async()=>(await flows.dagLaunch(org,author,{blueprintId:'wf28-parallel',requestKey:'wf28p-'+randomUUID(),objective:'Plan the launch',market:'EG'})).workflowExecutionId!;
  // Both branches hand on their declared types, so the joined member runs and the run waits for the human review.
  const ok=await go();
  expect(await flows.dagTick(org,author,ok)).toMatchObject({status:'WAITING_APPROVAL'});
  expect(((await step(ok,'plan')).output as any).handover).toMatchObject({type:'LaunchPlan.v1'});
  // Part XV C9a: the two branch agents were claimed together and run concurrently, recorded once in the audit.
  const parallel=await tx(t=>t.auditEvent.findMany({where:{organizationId:org,objectId:ok,action:'DAG_PARALLEL_AGENTS_STARTED'}}));
  expect(parallel).toHaveLength(1);
  expect((parallel[0]!.after as any).stepKeys.sort()).toEqual(['concept','research']);
  expect((await step(ok,'research')).status).toBe('COMPLETED');expect((await step(ok,'concept')).status).toBe('COMPLETED');
  // One branch carried over without a handover: the joined member is refused, audited, and does not run.
  const bad=await go();
  await tx(t=>t.workflowStepExecution.updateMany({where:{organizationId:org,workflowExecutionId:bad,stepKey:{in:['start','split','concept']}},
   data:{status:'COMPLETED',completedAt:new Date(),output:{migratedFrom:'older-run',previousOutput:{action:'DRAFT'},externalEffectsAuthorized:false}}}));
  expect(await flows.dagTick(org,author,bad)).toMatchObject({status:'BLOCKED'});
  const run=await tx(t=>t.workflowExecution.findFirstOrThrow({where:{organizationId:org,id:bad}}));
  expect(run.currentStep).toBe('HANDOVER_TYPE_MISMATCH');
  expect((await step(bad,'plan')).status).toBe('PENDING');
  // Part XV C9a: one concurrent branch fails. The other branch's result is still checkpointed,
  // the failed branch is quarantined, the run blocks for a person, and the joined member never runs.
  const agents=(flows as any).agents,real=agents.execute.bind(agents);
  const spy=vi.spyOn(agents,'execute').mockImplementation(async(...a:any[])=>{if(a[0]==='MKT-CONT-001')throw new Error('concept agent failed');return real(...a);});
  try{
   const split=await go();
   await expect(flows.dagTick(org,author,split)).rejects.toThrow('concept agent failed');
   expect((await step(split,'research')).status).toBe('COMPLETED');
   expect((await step(split,'concept')).status).toBe('OUTCOME_UNKNOWN');
   expect((await step(split,'plan')).status).toBe('PENDING');
   expect(await tx(t=>t.workflowExecution.findFirstOrThrow({where:{organizationId:org,id:split}}))).toMatchObject({status:'BLOCKED',currentStep:'UNCERTAIN_AGENT_STEP'});
  }finally{spy.mockRestore();}
 });

 it('S09: saves canvas positions with a workflow draft without changing what is compiled or signed',async()=>{
  const graph={id:'s09-layout',version:1,nodes:[{id:'start',type:'TRIGGER'},{id:'ask',type:'HUMAN_TASK'},{id:'end',type:'END'}],edges:[{from:'start',to:'ask'},{from:'ask',to:'end'}]};
  const settings={ask:{label:'Check',acceptance:['Looks right']}};
  const plain=await studio.saveDraft(author,{expectedVersion:0,kind:'WORKFLOW',blueprintId:'s09-layout',definitionVersion:1,title:'Layout',graph,stepSettings:settings});
  const a=await studio.compileDraft(author,plain.id,{expectedVersion:plain.version});
  const placed=await studio.saveDraft(author,{id:plain.id,expectedVersion:a.draft.version,kind:'WORKFLOW',blueprintId:'s09-layout',definitionVersion:1,title:'Layout',graph,stepSettings:settings,
   layout:{start:{x:40,y:300},ask:{x:400,y:40},removed:{x:1,y:1}}}) as any;
  expect(placed.layout).toEqual({start:{x:40,y:300},ask:{x:400,y:40}});
  const b=await studio.compileDraft(author,placed.id,{expectedVersion:placed.version});
  expect(b.report.digest).toBe(a.report.digest);
  expect(JSON.stringify(b.report.manifest)).not.toContain('"x"');
  await expect(studio.saveDraft(author,{id:plain.id,expectedVersion:b.draft.version,kind:'WORKFLOW',blueprintId:'s09-layout',definitionVersion:1,title:'Layout',graph,
   layout:{ask:{x:-5,y:0}}})).rejects.toThrow('between 0 and 5000');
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
