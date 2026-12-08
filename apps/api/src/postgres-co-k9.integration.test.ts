import {integrationRuntime} from './integration-runtime.test-helper.js';
import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {WorkflowStudioService} from './workflow-studio.service.js';
import {AgentManifestReleaseService} from './agent-manifest-release.service.js';
import {MarketingWorkflowService} from './marketing-workflow.service.js';
import {AgentService} from './agent.service.js';
import {WorkflowLeaseService} from './workflow-lease.service.js';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
const graph=(id:string,version:number)=>({id,version,nodes:[{id:'start',type:'TRIGGER'},{id:'research',type:'AGENT_TASK',agentId:'MKT-STR-001',maxSeconds:30},
 {id:'approve',type:'APPROVAL'},{id:'end',type:'END'}],edges:[{from:'start',to:'research'},{from:'research',to:'approve'},{from:'approve',to:'end'}]});
const settings={approve:{label:'Director sign-off',slaHours:24,acceptance:['Findings cite their sources']}};

describe.skipIf(!enabled)('Close-out K9 PostgreSQL: studio drafts, agent teams and run supervision',()=>{
 const db=new PrismaClient();
 const a='k9-a-'+randomUUID(),b='k9-b-'+randomUUID();
 const mk=(role:string,org=a)=>{const id=role.toLowerCase()+'-'+randomUUID();return{userId:id,organizationId:org,role,email:id+'@example.invalid',subject:'oidc-'+id};};
 const admin=mk('ADMIN'),viewer=mk('VIEWER'),foreign=mk('ADMIN',b);
 const leases=new WorkflowLeaseService(integrationRuntime);
 const studio=new WorkflowStudioService(integrationRuntime,new AgentManifestReleaseService(integrationRuntime),
  new MarketingWorkflowService(integrationRuntime,new AgentService(integrationRuntime),{} as any,leases));
 const audits=(action:string)=>withMarketingTenant(db,a,tx=>tx.auditEvent.count({where:{organizationId:a,action}}));
 beforeAll(async()=>{
  await db.organization.createMany({data:[{id:a,name:'K9 A'},{id:b,name:'K9 B'}]});
  await db.user.createMany({data:[admin,viewer,foreign].map(u=>({id:u.userId,organizationId:u.organizationId,email:u.email,name:u.userId,role:u.role,oidcSubject:u.subject}))});
  for(const u of [admin,viewer,foreign])await hydrateIdentityForTest(db,u);
 });
 afterAll(async()=>{
  for(const t of ['workflowStepExecution','workflowExecution','workflowStudioDraft','auditEvent'] as const)
   await (db as any)[t].deleteMany({where:{organizationId:{in:[a,b]}}}).catch(()=>undefined);
  // WorkflowSupervisionAction is append-only (no delete policy): its rows and their organization stay behind.
  await db.user.deleteMany({where:{organizationId:{in:[a,b]}}}).catch(()=>undefined);
  await db.organization.deleteMany({where:{id:{in:[a,b]}}}).catch(()=>undefined);
  await db.$disconnect();
 });

 it('saves, compiles and lists a workflow draft with audit rows and an offline-signable digest',async()=>{
  const saved=await studio.saveDraft(admin,{expectedVersion:0,kind:'WORKFLOW',blueprintId:'launch-review',definitionVersion:1,title:'Launch review',
   graph:graph('launch-review',1),stepSettings:settings});
  expect(saved).toMatchObject({status:'DRAFT',version:1,externalEffectsAuthorized:false});
  const compiled=await studio.compileDraft(admin,saved.id,{expectedVersion:1});
  expect(compiled.report).toMatchObject({ok:true,executableProfile:'OFFLINE_DAG',signed:false});
  expect(compiled.draft).toMatchObject({status:'COMPILED',version:2,compiledDigest:compiled.report.digest});
  const view=await studio.overview(admin);
  expect(view.drafts.map(d=>d.id)).toContain(saved.id);
  expect(view).toMatchObject({releasesVisible:true,runtime:{trustedSignerConfigured:expect.any(Boolean)}});
  expect(await audits('STUDIO_DRAFT_SAVED')).toBeGreaterThanOrEqual(1);
  expect(await audits('STUDIO_DRAFT_COMPILED')).toBeGreaterThanOrEqual(1);
  // Editing a compiled draft clears its compile result.
  const edited=await studio.saveDraft(admin,{id:saved.id,expectedVersion:2,kind:'WORKFLOW',blueprintId:'launch-review',definitionVersion:1,title:'Launch review v1b',
   graph:graph('launch-review',1),stepSettings:settings});
  expect(edited).toMatchObject({status:'DRAFT',compiledDigest:null,version:3});
 });

 it('rejects stale versions, duplicate definitions and mismatched graph identity',async()=>{
  const d=await studio.saveDraft(admin,{expectedVersion:0,kind:'WORKFLOW',blueprintId:'stale-check',definitionVersion:1,title:'Stale',graph:graph('stale-check',1)});
  await expect(studio.saveDraft(admin,{id:d.id,expectedVersion:5,kind:'WORKFLOW',blueprintId:'stale-check',definitionVersion:1,title:'Stale',graph:graph('stale-check',1)}))
   .rejects.toThrow('changed since you opened it');
  await expect(studio.compileDraft(admin,d.id,{expectedVersion:9})).rejects.toThrow('changed since you opened it');
  await expect(studio.saveDraft(admin,{expectedVersion:0,kind:'WORKFLOW',blueprintId:'stale-check',definitionVersion:1,title:'Again',graph:graph('stale-check',1)}))
   .rejects.toThrow('exists');
  await expect(studio.saveDraft(admin,{expectedVersion:0,kind:'WORKFLOW',blueprintId:'mismatch',definitionVersion:1,title:'Mismatch',graph:graph('other',1)}))
   .rejects.toThrow('graph.id and graph.version');
  await expect(studio.saveDraft(admin,{expectedVersion:0,kind:'WORKFLOW',blueprintId:'tenant-spoof',definitionVersion:1,title:'Spoof',
   graph:graph('tenant-spoof',1),organizationId:b})).rejects.toThrow('Unknown field');
 });

 it('denies authoring without workflow:manage and hides every draft from another tenant',async()=>{
  await expect(studio.saveDraft(viewer,{expectedVersion:0,kind:'WORKFLOW',blueprintId:'viewer-try',definitionVersion:1,title:'Nope',graph:graph('viewer-try',1)}))
   .rejects.toThrow('Marketing permission denied: workflow:manage');
  const seen=await studio.overview(viewer);
  expect(seen.releasesVisible).toBe(false);
  const mine=(await studio.overview(admin)).drafts[0]!;
  await expect(studio.compileDraft(foreign,mine.id,{expectedVersion:mine.version})).rejects.toThrow('Draft not found');
  expect((await studio.overview(foreign)).drafts).toEqual([]);
 });

 it('compiles an agent team through the agent-release owner and refuses a typed handover mismatch',async()=>{
  const members=[{agentId:'MKT-STR-001',roleLabel:'Market analyst',input:'LaunchBrief.v1',output:'MarketResearchPack.v1'},
   {agentId:'MKT-CONT-001',roleLabel:'Content lead',input:'MarketResearchPack.v1',output:'ContentBrief.v1'}];
  const t=await studio.saveDraft(admin,{expectedVersion:0,kind:'TEAM',blueprintId:'team-launch-research',definitionVersion:1,title:'Launch research team',
   team:{purpose:'Research a launch and turn it into a content brief',members}});
  const ok=await studio.compileDraft(admin,t.id,{expectedVersion:t.version});
  expect(ok.report.ok).toBe(true);
  expect((ok.draft.graph as {nodes:{id:string}[]}).nodes.map(n=>n.id)).toEqual(expect.arrayContaining(['member-01','member-02','review']));
  const bad=await studio.saveDraft(admin,{expectedVersion:0,kind:'TEAM',blueprintId:'team-mismatch',definitionVersion:1,title:'Mismatched team',
   team:{purpose:'A team whose handover types do not line up',members:[members[0],{...members[1],input:'CompetitorPack.v1'}]}});
  const refused=await studio.compileDraft(admin,bad.id,{expectedVersion:bad.version});
  expect(refused.report.ok).toBe(false);
  expect(refused.report.stages.find(s=>s.stage==='TYPE_CHECK')!.issues).toEqual(expect.arrayContaining([expect.objectContaining({code:'HANDOVER_TYPE_MISMATCH'})]));
  expect(refused.draft.status).toBe('DRAFT');
 });

 it('pauses with fencing, resumes, records guidance and terminates a DAG run; the log is append-only',async()=>{
  const runId=randomUUID();
  await withMarketingTenant(db,a,tx=>tx.workflowExecution.create({data:{id:runId,organizationId:a,workflowType:'BLUEPRINT_OFFLINE_DAG',currentStep:'research',status:'RUNNING',
   correlationId:runId,input:{blueprintId:'launch-review',deploymentId:'dep-1',releaseDigest:'sha256:'+'0'.repeat(64)},
   leaseOwner:'worker-1',leaseExpiresAt:new Date(Date.now()+60000),leaseGeneration:3}}));
  const current=async()=>withMarketingTenant(db,a,tx=>tx.workflowExecution.findFirstOrThrow({where:{organizationId:a,id:runId}}));
  let run=await current();
  await expect(studio.control(viewer,runId,{expectedVersion:run.version,action:'PAUSE',reason:'Check sources'})).rejects.toThrow('Marketing permission denied: workflow:manage');
  await expect(studio.control(foreign,runId,{expectedVersion:run.version,action:'PAUSE',reason:'Check sources'})).rejects.toThrow('Workflow run not found');
  const paused=await studio.control(admin,runId,{expectedVersion:run.version,action:'PAUSE',reason:'Check the sources first'});
  expect(paused).toMatchObject({status:'BLOCKED',leaseGeneration:4});
  run=await current();
  expect(run).toMatchObject({leaseOwner:null,leaseExpiresAt:null});
  // The in-flight worker's fencing token is stale and no new lease can be claimed while paused.
  await expect(leases.assertActive({workflowId:runId,organizationId:a,owner:'worker-1',generation:3,expiresAt:new Date(Date.now()+60000)})).rejects.toThrow('stale');
  await expect(leases.claim(a,runId,30000)).rejects.toThrow('not executable');
  await expect(studio.control(admin,runId,{expectedVersion:run.version-1,action:'RESUME',reason:'Sources checked'})).rejects.toThrow('changed since you opened it');
  const resumed=await studio.control(admin,runId,{expectedVersion:run.version,action:'RESUME',reason:'Sources checked'});
  expect(resumed).toMatchObject({status:'RUNNING',leaseGeneration:5});
  run=await current();
  await studio.control(admin,runId,{expectedVersion:run.version,action:'GUIDANCE',reason:'Focus on the Egyptian market'});
  run=await current();
  expect(run.status).toBe('RUNNING');
  const ended=await studio.control(admin,runId,{expectedVersion:run.version,action:'TERMINATE',reason:'Launch cancelled'});
  expect(ended.status).toBe('CANCELLED');
  run=await current();
  await expect(studio.control(admin,runId,{expectedVersion:run.version,action:'RESUME',reason:'Try again'})).rejects.toThrow('paused by a supervisor');
  const listed=(await studio.runs(admin)).runs.find(r=>r.id===runId)!;
  expect(listed.supervision.map(s=>s.action)).toEqual(['TERMINATE','GUIDANCE','RESUME','PAUSE']);
  expect((await studio.runs(foreign)).runs.find(r=>r.id===runId)).toBeUndefined();
  for(const act of ['WORKFLOW_RUN_PAUSE','WORKFLOW_RUN_RESUME','WORKFLOW_RUN_GUIDANCE','WORKFLOW_RUN_TERMINATE'])expect(await audits(act)).toBe(1);
  await expect(withMarketingTenant(db,a,tx=>tx.workflowSupervisionAction.updateMany({where:{organizationId:a,workflowExecutionId:runId},data:{reason:'rewritten'}})))
   .rejects.toThrow('append-only');
  await expect(withMarketingTenant(db,a,tx=>tx.workflowSupervisionAction.deleteMany({where:{organizationId:a,workflowExecutionId:runId}}))).rejects.toThrow('append-only');
 });
});
