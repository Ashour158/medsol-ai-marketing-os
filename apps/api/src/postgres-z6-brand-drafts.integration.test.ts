import {integrationRuntime} from './integration-runtime.test-helper.js';
import {afterAll,beforeAll,describe,expect,it,vi} from 'vitest';
import {randomUUID} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {ContentDraftingService} from './content-drafting.service.js';
import type {GovernedModelService} from './governed-model.service.js';
import {ModelBudgetService} from './model-budget.service.js';
import {withMarketingTenant,type PrismaService} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';

describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('Z6 brand drafting on PostgreSQL',()=>{
 const db=new PrismaClient() as PrismaService;
 const org='z6-'+randomUUID();
 const other='z6-'+randomUUID();
 const actor=(role:string,organizationId=org)=>{
  const userId=randomUUID();
  return {userId,organizationId,role,subject:userId,email:userId+'@example.invalid'};
 };
 const owner=actor('ADMIN');
 const reviewer=actor('ADMIN');
 const viewer=actor('VIEWER');
 const foreign=actor('ADMIN',other);
 const complete=vi.fn(async()=>{throw new Error('Branded drafting never invokes the gateway');});
 const models={complete} as unknown as GovernedModelService;
 const drafts=new ContentDraftingService(integrationRuntime,models,new ModelBudgetService(integrationRuntime));
 const brief='An internal draft describing the fictional event schedule.';
 let brandId:string;
 const policy=(version:number,bannedWords:string[])=>withMarketingTenant(db,org,tx=>tx.governedProfile.create({data:{
  organizationId:org,kind:'BRAND_VOICE',scopeKey:brandId,status:'APPROVED',version,digest:'fixture-'+version,
  content:{traits:{energy:0,formality:0,technicality:0,humor:0},bannedWords,preferredWords:[]},
  submittedBy:owner.userId,decidedBy:reviewer.userId,decidedAt:new Date(),
 }}));
 const request=()=>({kind:'SOCIAL_POST',channel:'LINKEDIN',brandId,brief});
 beforeAll(async()=>{
  await db.organization.createMany({data:[{id:org,name:'Z6'},{id:other,name:'Z6 peer'}]});
  for(const identity of [owner,reviewer,viewer,foreign]){
   await withMarketingTenant(db,identity.organizationId,tx=>tx.user.create({data:{
    id:identity.userId,organizationId:identity.organizationId,name:identity.role,role:identity.role,
    email:identity.email,oidcSubject:identity.subject,
   }}));
   await hydrateIdentityForTest(db,identity);
  }
  await withMarketingTenant(db,org,async tx=>{
   const brand=await tx.brand.create({data:{
    organizationId:org,name:'Example brand',slug:'example-brand',createdBy:owner.userId,
   }});
   brandId=brand.id;
   await tx.brandMasterRevision.create({data:{
    organizationId:org,version:1,status:'APPROVED',sourceReference:'brand-fixture',rules:{},proposedBy:owner.userId,
    approvedBy:reviewer.userId,approvedAt:new Date(),
   }});
  });
  await policy(1,[]);
 });
 afterAll(()=>db.$disconnect());

 it('selects an approved brand, saves its policy pin and avoids model calls',async()=>{
  const prior=process.env.MARKETING_MODEL_PROVIDER;
  process.env.MARKETING_MODEL_PROVIDER='anthropic';
  try{
   expect((await drafts.status(owner)).brands).toContainEqual({id:brandId,name:'Example brand'});
   const row=await drafts.generate(owner,request());
   expect(row).toMatchObject({brandId,source:'TEMPLATE',brandPolicyPin:{masterVersion:1,voiceVersion:1}});
   expect(complete).not.toHaveBeenCalled();
  }finally{
   if(prior===undefined)delete process.env.MARKETING_MODEL_PROVIDER;
   else process.env.MARKETING_MODEL_PROVIDER=prior;
  }
 });

 it('denies draft writes without agents:run',async()=>{
  await expect(drafts.generate(viewer,request())).rejects.toMatchObject({status:403,message:expect.stringContaining('agents:run')});
 });

 it('denies foreign brand selection and draft reads',async()=>{
  const row=await drafts.generate(owner,request());
  await expect(drafts.generate(foreign,request())).rejects.toMatchObject({status:404});
  await expect(drafts.get(foreign,row.id)).rejects.toMatchObject({status:404});
 });

 it('rejects a stale draft edit',async()=>{
  const row=await drafts.generate(owner,request());
  await expect(drafts.revise(owner,row.id,{content:row.content,expectedVersion:row.version+1}))
   .rejects.toMatchObject({status:409});
 });

 it('writes the exact brand policy into the generation audit',async()=>{
  const row=await drafts.generate(owner,request());
  const event=await withMarketingTenant(db,org,tx=>tx.auditEvent.findFirstOrThrow({
   where:{organizationId:org,objectId:row.id,action:'CONTENT_DRAFT_GENERATED'},
  }));
  expect(event.after).toMatchObject({brandId,brandPolicyPin:row.brandPolicyPin});
 });

 it('requires explicit revalidation after a policy update and rechecks the content',async()=>{
  const prior=await drafts.generate(owner,request());
  await policy(2,['fictional']);
  const intended={expectedVersion:prior.version,content:prior.content};
  await expect(drafts.revise(owner,prior.id,intended)).rejects.toMatchObject({status:409});
  const saved=await drafts.revise(owner,prior.id,{...intended,revalidateBrand:true});
  expect(saved.brandPolicyPin).toMatchObject({masterVersion:1,voiceVersion:2});
  expect(saved.qualityFlags).toEqual(expect.arrayContaining([expect.objectContaining({
   code:'VOICE_BANNED_WORD',severity:'BLOCKER',
  })]));
 });
});
