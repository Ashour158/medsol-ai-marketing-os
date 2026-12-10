import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,it,expect,beforeAll,afterAll} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {withMarketingTenant,type PrismaService} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
import {Y5IntelligenceOperations} from './y5-intelligence-operations.js';
import {GovernedProfileService} from './k6-profiles.service.js';
import {MarketingLearningService} from './marketing-learning.service.js';
import {ContentDraftingService} from './content-drafting.service.js';
import {ModelBudgetService} from './model-budget.service.js';
import {GovernedModelService} from './governed-model.service.js';

describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('Y5 PostgreSQL internal intelligence',()=>{
 const db=new PrismaClient();
 const org='y5-'+randomUUID();
 const other='y5-'+randomUUID();
 const actor=(role:string,organizationId=org)=>{
  const id=randomUUID();
  return {userId:id,organizationId,role,email:id+'@example.invalid',subject:id};
 };
 const maker=actor('ADMIN'),checker=actor('ADMIN'),viewer=actor('VIEWER'),foreign=actor('ADMIN',other);
 const editor=actor('MARKETING_MANAGER');
 const profiles=new GovernedProfileService(integrationRuntime);
 const ops=new Y5IntelligenceOperations(integrationRuntime,profiles,new MarketingLearningService(integrationRuntime));
 const budgets=new ModelBudgetService(integrationRuntime);
 const drafts=new ContentDraftingService(integrationRuntime,new GovernedModelService(budgets),budgets);
 const original={headline:'Fictional event',body:'Find out about our fictional event.',cta:'Read more',hashtags:['#Event']};
 const edited={...original,body:'See the schedule for our fictional event.'};
 const seedDraft=(source:string)=>withMarketingTenant(db,org,tx=>tx.contentDraft.create({data:{
  organizationId:org,kind:'SOCIAL_POST',channel:'LINKEDIN',source,title:original.headline,content:original,
  qualityFlags:[],brief:'Invite visitors to a fictional event.',createdBy:maker.userId,updatedBy:maker.userId
 }}));
 beforeAll(async()=>{
  await db.organization.createMany({data:[{id:org,name:'Y5 A'},{id:other,name:'Y5 B'}]});
  for(const a of [maker,checker,viewer,foreign,editor]){
   await withMarketingTenant(db,a.organizationId,tx=>tx.user.create({data:{id:a.userId,
    organizationId:a.organizationId,email:a.email,name:a.userId,role:a.role,oidcSubject:a.subject}}));
   await hydrateIdentityForTest(db,a);
  }
 });
 afterAll(()=>db.$disconnect());
 const payload={fields:['source reference','receipt time','description'],routingRole:'ADMIN',maxForwardMinutes:30};
 const decision={decision:'APPROVED',rationale:'Independent internal procedure review'};
 async function proposal(){return ops.safetyProcedure(maker,payload);}
 it('creates an independently approved internal safety procedure',async()=>{
  const p=await proposal();
  expect(p.status).toBe('IN_REVIEW');
  const approved=await ops.safetyDecide(checker,p.id,{...decision,expectedVersion:p.version});
  expect(approved).toMatchObject({status:'APPROVED',externalEffectsAuthorized:false});
 });
 it('denies a viewer with a named fine permission',async()=>{
  await expect(ops.safetyProcedure(viewer,payload)).rejects.toMatchObject({status:403,message:'Marketing permission denied: quality:manage'});
 });
 it('denies foreign tenant access',async()=>{
  const p=await proposal();
  await expect(ops.safetyDecide(foreign,p.id,{...decision,expectedVersion:p.version})).rejects.toMatchObject({status:404});
  expect((await ops.quality(foreign)).procedure).toEqual([]);
 });
 it('rejects stale expected versions',async()=>{
  const p=await proposal();
  await expect(ops.safetyDecide(checker,p.id,{...decision,expectedVersion:p.version+1})).rejects.toMatchObject({status:409});
 });
 it('writes a matching audit record',async()=>{
  const p=await proposal();
  const row=await withMarketingTenant(db,org,tx=>tx.auditEvent.findFirst({where:{organizationId:org,
   objectId:p.id,action:'X1_Y5_SAFETY_PROCEDURE_SUBMITTED',objectType:'SafetyProcedure',actorId:maker.userId}}));
  expect(row).not.toBeNull();
 });
 it('prevents a requester from deciding their own approval',async()=>{
  const p=await proposal();
  await expect(ops.safetyDecide(maker,p.id,{...decision,expectedVersion:p.version})).rejects.toMatchObject({status:403});
 });
 it('preserves field import provenance and does not approve a draft',async()=>{
  const text='Company: Fixture\nCountries: EG';
  const p=await ops.importContext(maker,{text});
  expect(p).toHaveProperty('sourceDigest');
  if(!('sourceDigest' in p))throw new Error('Expected import preview');
  const draft=await ops.importContext(maker,{text,selectedLines:[1,2],expectedVersion:0,sourceDigest:p.sourceDigest},true);
  expect(draft).toMatchObject({applied:false,externalEffectsAuthorized:false});
  expect(await withMarketingTenant(db,org,tx=>tx.governedProfile.count({where:{organizationId:org,
   kind:'MARKETING_CONTEXT',status:'APPROVED'}}))).toBe(0);
 });
 it('requires finance-reviewed rewards and keeps empty ledger synthetic',async()=>{
  const reward=await ops.reward(maker,{name:'Fixture reward',points:100,description:'Fictional only'});
  await expect(ops.rewardDecision(maker,reward.id,{...decision,expectedVersion:reward.version})).rejects.toMatchObject({status:403});
  const reviewed=await ops.rewardDecision(checker,reward.id,{...decision,expectedVersion:reward.version});
  expect(reviewed.status).toBe('APPROVED');
  const ledger=await ops.ledger(maker);
  expect(ledger.debits).toBe(ledger.credits);
  expect(ledger.financialLiabilityCreated).toBe(false);
 });
 it('captures an exact AI draft edit and requires independent approval before learning from it',async()=>{
  const draft=await seedDraft('AI_MODEL');
  const saved=await drafts.revise(maker,draft.id,{expectedVersion:draft.version,content:edited});
  const examples=(await ops.voiceExamples(maker)).examples;
  const example=examples.find(e=>e.draftId===draft.id)!;
  expect(example).toMatchObject({
   status:'IN_REVIEW',draftVersion:saved.version,createdBy:maker.userId,beforeContent:original,afterContent:edited
  });
  const audit=await withMarketingTenant(db,org,tx=>tx.auditEvent.findFirst({where:{
   organizationId:org,action:'CONTENT_DRAFT_VOICE_EDIT_CAPTURED',objectType:'VoiceEditEvidence',
   objectId:example.id,actorId:maker.userId
  }}));
  expect(audit?.after).toMatchObject({draftId:draft.id,draftVersion:saved.version,status:'IN_REVIEW',approvalId:example.approvalId});
  const term={exampleId:example.id,expectedVersion:0,word:'schedule',kind:'PREFERRED'};
  await expect(ops.voiceTerm(maker,term)).rejects.toMatchObject({status:404});
  expect((await ops.voiceExamples(foreign)).examples).toEqual([]);
  await expect(ops.voiceReview(maker,example.id,{expectedVersion:example.version,...decision},true))
   .rejects.toMatchObject({status:403});
  const approved=await ops.voiceReview(checker,example.id,{expectedVersion:example.version,...decision},true);
  expect(approved).toMatchObject({status:'APPROVED',automaticallyApplied:false,externalEffectsAuthorized:false});
 });
 it('sends an authorized draft editor’s example to a brand reviewer',async()=>{
  const draft=await seedDraft('AI_MODEL');
  await expect(ops.voiceExamples(editor)).rejects.toMatchObject({status:403});
  await drafts.revise(editor,draft.id,{expectedVersion:draft.version,content:edited});
  const example=(await ops.voiceExamples(checker)).examples.find(e=>e.draftId===draft.id)!;
  expect(example).toMatchObject({createdBy:editor.userId,status:'IN_REVIEW'});
  const approved=await ops.voiceReview(checker,example.id,{expectedVersion:example.version,...decision},true);
  expect(approved).toMatchObject({status:'APPROVED',automaticallyApplied:false});
 });
 it('excludes template edits and title-only AI revisions from voice evidence',async()=>{
  const template=await seedDraft('TEMPLATE');
  const ai=await seedDraft('AI_MODEL');
  await drafts.revise(maker,template.id,{expectedVersion:template.version,content:edited});
  await drafts.revise(maker,ai.id,{expectedVersion:ai.version,content:original,title:'A new title'});
  expect((await ops.voiceExamples(maker)).examples.filter(e=>e.draftId===template.id||e.draftId===ai.id)).toEqual([]);
 });
 it('captures only the winning revision when two editors start from the same version',async()=>{
  const draft=await seedDraft('AI_MODEL');
  const results=await Promise.allSettled([
   drafts.revise(maker,draft.id,{expectedVersion:draft.version,content:edited}),
   drafts.revise(checker,draft.id,{expectedVersion:draft.version,content:{...edited,body:'Review our fictional agenda.'}})
  ]);
  expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(1);
  expect(results.find(r=>r.status==='rejected')).toMatchObject({reason:{status:409}});
  const examples=(await ops.voiceExamples(maker)).examples.filter(e=>e.draftId===draft.id);
  expect(examples).toHaveLength(1);
  const saved=await drafts.get(maker,draft.id);
  expect(examples[0]).toMatchObject({draftVersion:saved.version,beforeContent:original,afterContent:saved.content});
 });
});
