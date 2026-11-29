import {describe,it,expect,beforeAll,afterAll} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
import {Y5IntelligenceOperations} from './y5-intelligence-operations.js';
import {GovernedProfileService} from './k6-profiles.service.js';
import {MarketingLearningService} from './marketing-learning.service.js';

describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('Y5 PostgreSQL internal intelligence',()=>{
 const db=new PrismaClient();
 const org='y5-'+randomUUID();
 const other='y5-'+randomUUID();
 const actor=(role:string,organizationId=org)=>{
  const id=randomUUID();
  return {userId:id,organizationId,role,email:id+'@example.invalid',subject:id};
 };
 const maker=actor('ADMIN'),checker=actor('ADMIN'),viewer=actor('VIEWER'),foreign=actor('ADMIN',other);
 const profiles=new GovernedProfileService(db as any);
 const ops=new Y5IntelligenceOperations(db as any,profiles,new MarketingLearningService(db as any));
 beforeAll(async()=>{
  await db.organization.createMany({data:[{id:org,name:'Y5 A'},{id:other,name:'Y5 B'}]});
  for(const a of [maker,checker,viewer,foreign]){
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
});
