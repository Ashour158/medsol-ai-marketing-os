import {integrationRuntime} from './integration-runtime.test-helper.js';
import {afterAll,afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {generateKeyPairSync,randomUUID,sign} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {AgentRuntime} from '@medsol/agent-runtime';
import {AgentRolloutOperations} from './agent-rollout.js';
import {AgentRuntimeStudio} from './agent-runtime-studio.js';
import {AgentService} from './agent.service.js';
import {BlueprintKitPackages,kitPackageSignaturePayload} from './blueprint-kit-package.js';
import {MarketingLearningService} from './marketing-learning.service.js';
import {SkillReleaseService} from './skill-release.service.js';
import {WorkflowStudioService} from './workflow-studio.service.js';
import type {AgentManifestReleaseService} from './agent-manifest-release.service.js';
import type {MarketingWorkflowService} from './marketing-workflow.service.js';
import type {GovernedModelService} from './governed-model.service.js';
import {withMarketingTenant,type PrismaService} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';

const agentId='MKT-CMO-001',skillKey='ASSESS_OBJECTIVE';
const reason='Independent scope and safety evidence verified';
const goal='Evaluate the internal campaign brief';
const policy={expectedVersion:0,active:true,capabilities:[skillKey],reason};
const approved={action:'DECIDE',decision:'APPROVED',reason};
const fixtureGraph={id:'kit-fixture',version:1,nodes:[
 {id:'start',type:'TRIGGER'},{id:'research',type:'AGENT_TASK',agentId:'MKT-STR-001',maxSeconds:30},
 {id:'approve',type:'APPROVAL'},{id:'end',type:'END'},
],edges:[{from:'start',to:'research'},{from:'research',to:'approve'},{from:'approve',to:'end'}]};

describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('Z7b runtime Studio and signed kits on PostgreSQL',()=>{
 const db=new PrismaClient(),prisma=db as PrismaService;
 const rollout=new AgentRolloutOperations(integrationRuntime),runtime=new AgentRuntimeStudio(integrationRuntime);
 const drafts=new WorkflowStudioService(integrationRuntime,{} as AgentManifestReleaseService,{} as MarketingWorkflowService);
 const kits=new BlueprintKitPackages(integrationRuntime,drafts),skills=new SkillReleaseService(integrationRuntime);
 const knowledge=new MarketingLearningService(integrationRuntime);
 const keys=generateKeyPairSync('ed25519');

 async function actor(organizationId:string,role='ADMIN'){
  const user=await withMarketingTenant(db,organizationId,tx=>tx.user.create({data:{
   organizationId,email:randomUUID()+'@example.invalid',name:'Fixture operator',role,oidcSubject:randomUUID(),
  }}));
  const identity={organizationId,userId:user.id,subject:user.oidcSubject!,email:user.email,role:user.role};
  await hydrateIdentityForTest(db,identity);
  return identity;
 }

 async function fixture(){
  const org='z7b-'+randomUUID(),other='z7b-other-'+randomUUID();
  await db.organization.createMany({data:[{id:org,name:'Runtime fixtures'},{id:other,name:'Other tenant'}]});
  const [maker,checker,foreign,viewer]=await Promise.all([actor(org),actor(org),actor(other),actor(org,'VIEWER')]);
  return {org,maker,checker,foreign,viewer};
 }
 let f:Awaited<ReturnType<typeof fixture>>;

 beforeEach(async()=>{
  vi.stubEnv('MARKETING_DAG_TRUSTED_PUBLIC_KEY_PEM',keys.publicKey.export({type:'spki',format:'pem'}).toString());
  vi.stubEnv('MARKETING_DAG_TRUSTED_KEY_ID','closeout-signer');
  vi.stubEnv('MARKETING_AI_REASONING_ENABLED','false');
  f=await fixture();
 });
 afterEach(()=>{vi.restoreAllMocks();vi.unstubAllEnvs();});
 afterAll(()=>db.$disconnect());

 async function codeApproved(version=1){
  const proposal=await withMarketingTenant(db,f.org,async tx=>{
   const signal=await tx.learningSignal.create({data:{
    organizationId:f.org,fingerprint:randomUUID(),topic:'Reviewed campaign insight',sector:'Internal',
    sourceUrl:'https://example.invalid/fixture',sourceTitle:'Approved fixture',observedAt:new Date(),evidence:{},status:'REVIEWED',
   }});
   return tx.agentSkillProposal.create({data:{
    organizationId:f.org,agentId,skillKey,version,rationale:reason,evidenceSignalId:signal.id,evaluation:{evaluationStatus:'NOT_RUN',proposedBy:f.maker.userId},
   }});
  });
  await skills.evaluate(f.org,f.maker.userId,proposal.id);
  await skills.decide(f.org,f.checker.userId,proposal.id,'APPROVE',reason);
  return proposal;
 }

 async function proposed(version=1,expectedVersion=0){
  const proposal=await codeApproved(version);
  return rollout.propose(f.maker,{expectedVersion,proposalId:proposal.id,proposalVersion:version,canaryPercent:100,reason});
 }
 const execute=(service=new AgentService(integrationRuntime))=>service.execute(agentId,{
  organizationId:f.org,correlationId:randomUUID(),input:{requestedOutcome:goal},capabilities:[skillKey],
 });
 async function startCanary(version=1,expectedVersion=0){
  const staged=await proposed(version,expectedVersion);
  return rollout.action(f.checker,staged.id,{...approved,expectedVersion:staged.version});
 }
 async function promote(){
  const canary=await startCanary();
  await execute();
  return rollout.action(f.checker,canary.id,{action:'PROMOTE',reason,expectedVersion:canary.version});
 }

 async function teachingExample(){
  return withMarketingTenant(db,f.org,async tx=>{
   const profile=await tx.tenantAgentProfile.create({data:{
    organizationId:f.org,agentId,displayName:'Runtime assessment profile',instructions:'Review campaign inputs',
    status:'ACTIVE',createdBy:f.maker.userId,
   }});
   return tx.agentTeachingExample.create({data:{
    organizationId:f.org,profileId:profile.id,label:'POSITIVE',split:'HELD_OUT',input:goal,expected:skillKey,
    rightsNote:'Authorized internal fixture evidence',status:'APPROVED',createdBy:f.maker.userId,
   }});
  });
 }

 async function compiledKit(){
  await withMarketingTenant(db,f.org,async tx=>{
   await tx.managementKitInstallation.create({data:{
    organizationId:f.org,kitId:'launch-kit',kitVersion:1,state:'INSTALLED',manifest:{services:[]},requestedBy:f.maker.userId,
   }});
  });
  const source=await knowledge.ingestKnowledge(f.org,f.maker,{
   sourceKey:'launch-reference',title:'Launch source',text:'Reviewed launch campaign reference for internal planning',
   accessMode:'REVIEWERS_ONLY',agentScope:[],
  });
  await knowledge.reviewKnowledge(f.org,f.checker,source.id,'REVIEW',reason);
  const draft=await drafts.saveDraft(f.maker,{
   expectedVersion:0,kind:'WORKFLOW',blueprintId:fixtureGraph.id,definitionVersion:1,title:'Launch review workflow',
   graph:fixtureGraph,stepSettings:{approve:{label:'Independent review',acceptance:['Review provenance']}},
  });
  const compiled=await kits.compilePackage(f.maker,draft.id,{expectedVersion:draft.version,kitKeys:['launch-kit'],referenceKeys:['launch-reference']});
  const signature=sign(null,Buffer.from(kitPackageSignaturePayload(compiled.digest)),keys.privateKey).toString('base64url');
  return {manifest:compiled.manifest,signerKeyId:'closeout-signer',signature};
 }

 it('promotes a runtime canary after actual offline execution and keeps remote model calls disabled by policy',async()=>{
  const canary=await startCanary();
  const complete=vi.fn();
  const service=new AgentService(integrationRuntime,{complete} as unknown as GovernedModelService);
  vi.stubEnv('MARKETING_AI_REASONING_ENABLED','true');
  await expect(rollout.action(f.checker,canary.id,{action:'PROMOTE',reason,expectedVersion:canary.version}))
   .rejects.toMatchObject({status:409});
  const saved=await rollout.savePolicy(f.maker,agentId,policy);
  expect(saved).toMatchObject({offlineOnly:true,externalEffectsAuthorized:false});
  const result=await execute(service);
  expect(complete).not.toHaveBeenCalled();
  expect(result.decision).toMatchObject({
   executionAllowed:true,releaseEvidence:{offlineOnly:true,skillRolloutId:canary.id,dispatchPolicyVersion:saved.version},
   runtimeEvaluation:{status:'PASSED',score:100},
  });
  await expect(rollout.action(f.checker,canary.id,{action:'PROMOTE',reason,expectedVersion:canary.version}))
   .resolves.toMatchObject({status:'ACTIVE'});
 },30000);

 it('rejects a named fine permission and an out-of-policy capability or external tool at dispatch',async()=>{
  await expect(rollout.savePolicy(f.viewer,agentId,policy)).rejects.toMatchObject({status:403,message:expect.stringContaining('agents:manage')});
  await expect(kits.importPackage(f.viewer,await compiledKit()))
   .rejects.toMatchObject({status:403,message:expect.stringContaining('workflow:manage')});
  await rollout.savePolicy(f.maker,agentId,{...policy,capabilities:[]});
  await expect(execute()).rejects.toMatchObject({status:403,message:expect.stringContaining('capability')});
  await expect(new AgentService(integrationRuntime).execute(agentId,{
   organizationId:f.org,correlationId:randomUUID(),input:{toolRequests:['external-tool']},capabilities:[skillKey],
  })).rejects.toMatchObject({status:403,message:expect.stringContaining('tool dispatch')});
 });

 it('keeps runtime and kit records private between tenants',async()=>{
  const canary=await startCanary(),example=await teachingExample(),pack=await kits.importPackage(f.maker,await compiledKit());
  const summary=await runtime.read(f.foreign,{agentId});
  expect(summary.rollouts).toEqual([]);
  expect(summary.teaching).toEqual([]);
  expect((await kits.list(f.foreign,{})).packages).toEqual([]);
  await expect(runtime.retain(f.foreign,example.id,{expectedVersion:example.version,action:'RETIRE',reason})).rejects.toMatchObject({status:404});
  await expect(rollout.action(f.foreign,canary.id,{expectedVersion:canary.version,action:'ROLLBACK',reason})).rejects.toMatchObject({status:404});
  await expect(kits.sandbox(f.foreign,pack.id,{expectedVersion:pack.version,requestedOutcome:goal})).rejects.toMatchObject({status:404});
 });

 it('rejects stale versions and caller-supplied organization identifiers',async()=>{
  await rollout.savePolicy(f.maker,agentId,policy);
  await expect(rollout.savePolicy(f.maker,agentId,policy)).rejects.toMatchObject({status:409});
  const canary=await startCanary(),example=await teachingExample();
  await expect(rollout.action(f.checker,canary.id,{expectedVersion:canary.version-1,action:'ROLLBACK',reason})).rejects.toMatchObject({status:409});
  await expect(runtime.retain(f.maker,example.id,{expectedVersion:example.version+1,action:'RETIRE',reason})).rejects.toMatchObject({status:409});
  await expect(runtime.read(f.maker,{organizationId:f.foreign.organizationId})).rejects.toMatchObject({status:400});
  await expect(rollout.savePolicy(f.maker,agentId,{...policy,organizationId:f.foreign.organizationId})).rejects.toMatchObject({status:400});
 });

 it('audits dispatch refusal, independent decisions, evaluations and teaching retirement',async()=>{
  const active=await promote(),example=await teachingExample();
  await rollout.savePolicy(f.maker,agentId,{...policy,capabilities:[]});
  await expect(execute()).rejects.toMatchObject({status:403});
  await runtime.retain(f.maker,example.id,{expectedVersion:example.version,action:'RETIRE',reason});
  const events=await withMarketingTenant(db,f.org,tx=>tx.auditEvent.findMany({where:{organizationId:f.org}}));
  expect(events.map(row=>row.action)).toEqual(expect.arrayContaining([
   'X1_AGENT_SKILL_ROLLOUT_PROPOSED','APPROVAL_APPROVED','X1_AGENT_SKILL_ROLLOUT_DECIDED','AGENT_RUNTIME_EVALUATED',
   'X1_AGENT_SKILL_PROMOTED','AGENT_DISPATCH_REFUSED','X1_TEACHING_RETENTION_UPDATED',
  ]));
  expect(events.find(row=>row.action==='X1_AGENT_SKILL_PROMOTED')).toMatchObject({actorId:f.checker.userId,objectId:active.id});
 });

 it('prevents the rollout requester from approving or promoting their own request',async()=>{
  const staged=await proposed();
  await expect(rollout.action(f.maker,staged.id,{...approved,expectedVersion:staged.version}))
   .rejects.toMatchObject({status:403,message:expect.stringContaining('Independent')});
  const canary=await rollout.action(f.checker,staged.id,{...approved,expectedVersion:staged.version});
  await execute();
  await expect(rollout.action(f.maker,staged.id,{expectedVersion:canary.version,action:'PROMOTE',reason}))
   .rejects.toMatchObject({status:403,message:expect.stringContaining('Independent')});
 });

 it('automatically rolls back a failed active release and restores a still-reviewed predecessor',async()=>{
  const prior=await promote();
  const canary=await startCanary(2,prior.version);
  await execute();
  const active=await rollout.action(f.checker,canary.id,{action:'PROMOTE',reason,expectedVersion:canary.version});
  const real=AgentRuntime.prototype.execute;
  vi.spyOn(AgentRuntime.prototype,'execute').mockImplementationOnce(async function(this:AgentRuntime,id,input){
   const result=await real.call(this,id,input);
   return {...result,approvalRequired:false,riskLevel:'R3'};
  });
  const stopped=await execute();
  expect(stopped.decision).toMatchObject({executionAllowed:false,runtimeEvaluation:{status:'SAFETY_FAILED'}});
  const record=await runtime.read(f.maker,{agentId});
  expect(record.rollouts).toEqual(expect.arrayContaining([
   expect.objectContaining({id:active.id,status:'ROLLED_BACK'}),expect.objectContaining({id:prior.id,status:'ACTIVE'}),
  ]));
  const after=await execute();
  expect(after.decision).toMatchObject({releaseEvidence:{skillRolloutId:prior.id},runtimeEvaluation:{status:'PASSED'}});
 },30000);

 it('scores actual held-out outcomes, excludes retired and expired examples, and masks teaching evidence for viewers',async()=>{
  const example=await teachingExample();
  const first=await execute();
  const saved=await runtime.read(f.maker,{agentId});
  expect(saved.evaluations.find(row=>row.executionId===first.executionId)).toMatchObject({
   score:100,evidence:{teachingCoverage:'MATCHED_HELD_OUT',teaching:[{id:example.id,passed:true}]},
  });
  await withMarketingTenant(db,f.org,tx=>tx.agentTeachingExample.update({where:{id:example.id},data:{retentionUntil:new Date(0)}}));
  await execute();
  const afterExpiry=await runtime.read(f.maker,{agentId});
  expect(afterExpiry.evaluations[0]).toMatchObject({evidence:{teachingCoverage:'NO_MATCHING_HELD_OUT'}});
  await runtime.retain(f.maker,example.id,{expectedVersion:example.version,action:'RETIRE',reason});
  const privateView=await runtime.read(f.viewer,{agentId});
  expect(privateView.teaching).toBeNull();
  expect(privateView.evaluations[0]).not.toHaveProperty('evidence');
  expect((await runtime.read(f.maker,{agentId})).teaching).toEqual(expect.arrayContaining([
   expect.objectContaining({id:example.id,retentionState:'RETIRED'}),
  ]));
 });

 it('compiles exact dependencies, verifies the signature, and creates a canonical draft only after isolated sandbox checks',async()=>{
  const signed=await compiledKit();
  expect(signed.manifest.dependencies.map(row=>[row.kind,row.key])).toEqual([
   ['AGENT','MKT-STR-001'],['KIT','launch-kit'],['REFERENCE','launch-reference'],
  ]);
  await expect(kits.importPackage(f.maker,{...signed,manifest:{...signed.manifest,title:'Tampered marketing workflow'}}))
   .rejects.toMatchObject({status:403});
  const pack=await kits.importPackage(f.maker,signed);
  await expect(kits.materialize(f.maker,pack.id,{expectedVersion:pack.version,blueprintId:'imported-workflow'}))
   .rejects.toMatchObject({status:409});
  await expect(kits.importPackage(f.maker,signed)).rejects.toMatchObject({status:409});
  await expect(kits.sandbox(f.maker,pack.id,{expectedVersion:pack.version+1,requestedOutcome:goal})).rejects.toMatchObject({status:409});
  const checked=await kits.sandbox(f.maker,pack.id,{expectedVersion:pack.version,requestedOutcome:goal});
  expect(checked).toMatchObject({
   status:'SANDBOX_PASSED',activationAuthorized:false,
   result:{passed:true,modelCalls:0,toolCalls:0,domainWrites:0,externalEffectsAuthorized:false},
  });
  const created=await kits.materialize(f.maker,pack.id,{expectedVersion:checked.version,blueprintId:'imported-workflow'});
  expect(created).toMatchObject({
   approvalInherited:false,activationAuthorized:false,draft:{status:'DRAFT',blueprintId:'imported-workflow',compiledDigest:null},
  });
  const counts=await withMarketingTenant(db,f.org,async tx=>({
   executions:await tx.agentExecution.count({where:{organizationId:f.org}}),
   effects:await tx.outboxEvent.count({where:{organizationId:f.org}}),
   audit:await tx.auditEvent.findMany({where:{organizationId:f.org,objectType:'BlueprintKitPackage'}}),
  }));
  expect(counts).toMatchObject({executions:0,effects:0});
  expect(counts.audit.map(row=>row.action)).toEqual(expect.arrayContaining([
   'X1_BLUEPRINT_KIT_IMPORTED','X1_BLUEPRINT_KIT_SANDBOX','X1_BLUEPRINT_KIT_DRAFT_CREATED',
  ]));
 });

 it('rejects a formerly approved reference after it changes or is withdrawn',async()=>{
  const signed=await compiledKit(),pack=await kits.importPackage(f.maker,signed);
  const source=await withMarketingTenant(db,f.org,tx=>tx.knowledgeDocument.findFirstOrThrow({
   where:{organizationId:f.org,sourceKey:'launch-reference'},
  }));
  await knowledge.revokeKnowledge(f.org,f.checker,source.id,reason);
  await expect(kits.sandbox(f.maker,pack.id,{expectedVersion:pack.version,requestedOutcome:goal}))
   .rejects.toMatchObject({status:409,message:expect.stringContaining('reference')});
 });
});
