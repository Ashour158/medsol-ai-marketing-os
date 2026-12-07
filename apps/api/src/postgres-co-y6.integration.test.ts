import {integrationRuntime} from './integration-runtime.test-helper.js';
import {randomUUID} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import type {VerifiedIdentity} from './oidc-identity.js';
import {withMarketingTenant,type PrismaService} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
import {X3CreativeOperations} from './x3-creative-operations.js';

describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('Y6 PostgreSQL media proposals',()=>{
 const db=new PrismaClient();
 const media=new X3CreativeOperations(integrationRuntime);
 const org='y6-'+randomUUID();
 const other='y6-other-'+randomUUID();
 const liveUntil=new Date(Date.now()+86_400_000);
 const expiredAt=new Date(Date.now()-86_400_000);
 const recipe={kind:'PHOTO',preset:'SQUARE'};
 let editor:VerifiedIdentity;
 let viewer:VerifiedIdentity;
 let foreign:VerifiedIdentity;
 let current:string;
 let stale:string;
 let expired:string;
 let inactive:string;
 let foreignRevision:string;

 async function actor(organizationId:string,role:string){
  const user=await withMarketingTenant(db,organizationId,tx=>tx.user.create({
   data:{organizationId,name:role,email:randomUUID()+'@example.invalid',role,oidcSubject:randomUUID()}
  }));
  const identity={organizationId,userId:user.id,subject:user.oidcSubject!,email:user.email,role:user.role};
  await hydrateIdentityForTest(db,identity);
  return identity;
 }

 async function asset(owner:VerifiedIdentity,status:string,expiries:Date[]){
  const org=owner.organizationId;
  return withMarketingTenant(db,org,async tx=>{
   const brand=await tx.brand.create({data:{organizationId:org,name:'Y6 brand',slug:randomUUID(),createdBy:owner.userId}});
   const asset=await tx.creativeAsset.create({
    data:{organizationId:org,brandId:brand.id,title:'Y6 source',status,version:expiries.length,createdBy:owner.userId}
   });
   const revisions=await tx.creativeAssetRevision.createManyAndReturn({
    data:expiries.map((rightsExpiresAt,index)=>({
     organizationId:org,assetId:asset.id,version:index+1,sourceKind:'EDITABLE_SOURCE',
     sourceRef:'internal:creative-source/fixture',renditionDigest:'sha256:'+'a'.repeat(64),rightsExpiresAt,createdBy:owner.userId
    }))
   });
   return revisions.sort((left,right)=>left.version-right.version).map(revision=>revision.id);
  });
 }

 beforeAll(async()=>{
  await db.organization.createMany({data:[{id:org,name:'Y6 source tenant'},{id:other,name:'Y6 second tenant'}]});
  editor=await actor(org,'ADMIN');
  viewer=await actor(org,'VIEWER');
  foreign=await actor(other,'ADMIN');
  [stale,current]=await asset(editor,'ACTIVE',[liveUntil,liveUntil]) as [string,string];
  [expired]=await asset(editor,'ACTIVE',[expiredAt]) as [string];
  [inactive]=await asset(editor,'RETIRED',[liveUntil]) as [string];
  [foreignRevision]=await asset(foreign,'ACTIVE',[liveUntil]) as [string];
 },30_000);

 afterAll(async()=>{await db.$disconnect();});

 function propose(){
  return media.proposeEdit(editor,{revisionId:current,expectedAssetVersion:2,recipe});
 }

 it('returns only current active and unexpired revisions in the caller tenant',async()=>{
  expect((await media.media(editor)).revisions.map(row=>row.id)).toEqual([current]);
  expect((await media.media(foreign)).revisions.map(row=>row.id)).toEqual([foreignRevision]);
 });

 it('saves a recipe and cancels its pending proposal without creating a derivative',async()=>{
  const proposal=await propose();
  const receipt=await media.cancelEdit(editor,proposal.id,{expectedVersion:proposal.version});
  expect(receipt).toMatchObject({
   id:proposal.id,status:'CANCELLED',version:proposal.version+1,
   assetVersionCreated:false,rendered:false,externalEffectsAuthorized:false
  });
  expect((await media.media(editor)).proposals).toContainEqual(expect.objectContaining({
   id:proposal.id,status:'CANCELLED',revisionId:current,sourceDigest:proposal.sourceDigest
  }));
 });

 it('denies cancellation without the media edit permission',async()=>{
  const proposal=await propose();
  await expect(media.cancelEdit(viewer,proposal.id,{expectedVersion:proposal.version})).rejects.toMatchObject({status:403});
 });

 it('denies a caller from another tenant access to the proposal and source',async()=>{
  const proposal=await propose();
  await expect(media.cancelEdit(foreign,proposal.id,{expectedVersion:proposal.version})).rejects.toMatchObject({status:404});
  await expect(media.proposeEdit(foreign,{revisionId:current,expectedAssetVersion:2,recipe})).rejects.toMatchObject({status:404});
 });

 it('rejects a stale proposal version',async()=>{
  const proposal=await propose();
  await expect(media.cancelEdit(editor,proposal.id,{expectedVersion:proposal.version+1})).rejects.toMatchObject({status:409});
 });

 it('writes version, actor and source provenance to the cancellation audit',async()=>{
  const proposal=await propose();
  await media.cancelEdit(editor,proposal.id,{expectedVersion:proposal.version});
  const events=await withMarketingTenant(db,org,tx=>tx.auditEvent.findMany({
   where:{organizationId:org,action:'X3_MEDIA_EDIT_CANCELLED',objectType:'CreativeEditProposal',objectId:proposal.id}
  }));
  expect(events).toHaveLength(1);
  expect(events[0]).toMatchObject({
   actorId:editor.userId,after:{externalEffectsAuthorized:false,data:{
    version:proposal.version+1,status:'CANCELLED',revisionId:current,sourceDigest:proposal.sourceDigest
   }}
  });
 });

 it('refuses an unsupported input field',async()=>{
  const proposal=await propose();
  await expect(media.cancelEdit(editor,proposal.id,{expectedVersion:proposal.version,organizationId:org}))
   .rejects.toMatchObject({status:400});
 });

 it('accepts only one concurrent cancellation and rejects a replay',async()=>{
  const proposal=await propose();
  const cancel=()=>media.cancelEdit(editor,proposal.id,{expectedVersion:proposal.version});
  const results=await Promise.allSettled([cancel(),cancel()]);
  expect(results).toEqual(expect.arrayContaining([
   expect.objectContaining({status:'fulfilled'}),
   expect.objectContaining({status:'rejected',reason:expect.objectContaining({status:409})})
  ]));
  await expect(cancel()).rejects.toMatchObject({status:409});
  const count=await withMarketingTenant(db,org,tx=>tx.auditEvent.count({
   where:{organizationId:org,action:'X3_MEDIA_EDIT_CANCELLED',objectId:proposal.id}
  }));
  expect(count).toBe(1);
 });

 it('rejects a stale, expired or inactive source at proposal creation',async()=>{
  for(const revisionId of [stale,expired,inactive]){
   await expect(media.proposeEdit(editor,{revisionId,expectedAssetVersion:1,recipe})).rejects.toMatchObject({status:409});
  }
 });
});
