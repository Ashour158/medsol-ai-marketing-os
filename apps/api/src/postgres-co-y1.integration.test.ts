import {integrationRuntime} from './integration-runtime.test-helper.js';
import {beforeAll,afterAll,describe,it,expect} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {ContentLifecycleOperations} from './content-lifecycle-operations.js';
import {ComplianceService} from './k6.service.js';
import {GovernedProfileService} from './k6-profiles.service.js';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
import {exactCreativeScopeHash,type ExactCreativeScope} from './exact-creative-scope.js';
const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
describe.skipIf(!enabled)('Y1 separate database acceptance cases',()=>{
 const db=new PrismaClient();
 const org='y1-'+randomUUID(),other='y1-other-'+randomUUID();
 const actor=(role:string,organizationId=org)=>{
  const userId=randomUUID();
  return {userId,organizationId,role,email:userId+'@example.invalid',subject:'oidc-'+userId};
 };
 const maker=actor('ADMIN'),reviewer=actor('ADMIN'),viewer=actor('VIEWER'),foreign=actor('ADMIN',other);
 const regionalReviewer=actor('ADMIN'),translationReviewerToDisable=actor('ADMIN');
 const service=new ContentLifecycleOperations(integrationRuntime,new ComplianceService(integrationRuntime,new GovernedProfileService(integrationRuntime)));
 let campaignId:string,assetId:string,revisionId:string,rightsId:string;
 beforeAll(async()=>{
  await db.organization.createMany({data:[{id:org,name:'Y1'},{id:other,name:'Foreign'}]});
  for(const a of [maker,reviewer,regionalReviewer,translationReviewerToDisable,viewer,foreign]){
   await withMarketingTenant(db,a.organizationId,tx=>tx.user.create({data:{
    id:a.userId,organizationId:a.organizationId,email:a.email,name:a.role,role:a.role,oidcSubject:a.subject}}));
   await hydrateIdentityForTest(db,a);
  }
  await withMarketingTenant(db,org,async tx=>{
   const goal=await tx.marketingObjective.create({data:{organizationId:org,name:'Fixture goal',description:'Fixture'}});
   const brand=await tx.brand.create({data:{organizationId:org,slug:'fixture',name:'Fixture brand',createdBy:maker.userId}});
   const campaign=await tx.campaign.create({data:{organizationId:org,code:'Y1',name:'Fixture campaign',
    objectiveId:goal.id,brandId:brand.id}});
   campaignId=campaign.id;
   await tx.brandMasterRevision.create({data:{organizationId:org,version:1,status:'APPROVED',sourceReference:'fixture',
    rules:{},proposedBy:maker.userId,approvedBy:reviewer.userId,approvedAt:new Date()}});
   const asset=await tx.creativeAsset.create({data:{organizationId:org,brandId:brand.id,title:'Fixture source',
    createdBy:maker.userId,version:1}});
   assetId=asset.id;
   const expiry=new Date(Date.now()+30*86400000);
   const source=await tx.creativeAssetRevision.create({data:{organizationId:org,assetId,version:1,
    sourceKind:'FLATTENED_EXPORT',sourceRef:'internal:creative-source/fixture',renditionDigest:'sha256:'+'a'.repeat(64),
    createdBy:maker.userId,rightsExpiresAt:expiry,
    rightsReviewedBy:reviewer.userId,rightsReviewedAt:new Date()}});
   revisionId=source.id;
   const grant=await tx.creativeRightsRecord.create({data:{organizationId:org,kind:'OWNED_RESOURCE',title:'Fixture rights',
    sourceRef:source.sourceRef,creator:'Fixture',status:'GRANTED',rights:{channels:['WEB'],territories:['EG'],
     minor:false,guardianEvidence:''},expiresAt:expiry,createdBy:maker.userId}});
   rightsId=grant.id;
   const scope:ExactCreativeScope={assetId,revisionId,revisionVersion:1,brandId:brand.id,
    renditionDigest:source.renditionDigest,sourceRef:source.sourceRef,channel:'WEB',
    destinationRef:'internal:connected-destination/fixture',audienceRef:'internal:audience-snapshot/fixture',
    policyVersion:'v1',scheduledAt:new Date(Date.now()-60000).toISOString(),expiresAt:expiry.toISOString()};
   await tx.approval.create({data:{organizationId:org,objectType:'CreativeAssetRevision',objectId:revisionId,
    creativeAssetRevisionId:revisionId,requiredAuthority:'HUMAN_CREATIVE_RELEASE',riskLevel:'R2',
    requestedBy:maker.userId,decision:'APPROVED',decidedBy:reviewer.userId,decidedAt:new Date(),
    scope,scopeDigest:exactCreativeScopeHash(scope),scopeExpiresAt:expiry}});
  });
 });
 afterAll(async()=>db.$disconnect());
 const copy=()=>({campaignId,channel:'WEB',expectedVersion:0,content:{headline:'Fixture headline',body:'Fixture copy',cta:'Read'}});
 const localization=()=>({
  sourceRevisionId:revisionId,rightsRecordId:rightsId,market:'EG',channel:'WEB',locale:'ar-EG',
  format:'ARTICLE',reviewDueAt:new Date(Date.now()+86400000).toISOString(),expectedVersion:0,
  content:{productType:'GENERAL',audience:'INTERNAL',productId:null,
   copy:{headline:'عنوان',body:'نص',cta:'',direction:'rtl',altText:'Description',foreground:'#000000',
    background:'#ffffff',claims:[],sections:{},links:[]}}
 });
 async function submitLocalization(translatorReviewer:typeof reviewer){
  const row=await service.saveDerivative(maker,'LOCALIZATION',localization());
  const translated=await service.derivativeAction(translatorReviewer,'LOCALIZATION',row.id,{expectedVersion:row.version,
   action:'TRANSLATION_REVIEW',reason:'Independent translation review'});
  return service.derivativeAction(maker,'LOCALIZATION',row.id,{expectedVersion:translated.version,
   action:'SUBMIT',reason:'Regional review'});
 }
 it('happy path: independently approves copy',async()=>{
  const row=await service.saveCopy(maker,copy());
  const pending=await service.copyAction(maker,row.id,{expectedVersion:row.version,action:'SUBMIT',reason:'Review draft'});
  const accepted=await service.copyAction(reviewer,row.id,{expectedVersion:pending.version,action:'DECIDE',
   decision:'APPROVED',reason:'Independent review'});
  expect(accepted.status).toBe('APPROVED');
 });
 it('permission denial identifies creative:edit',async()=>{
  await expect(service.saveCopy(viewer,copy())).rejects.toMatchObject({status:403,message:expect.stringContaining('creative:edit')});
 });
 it('tenant B cannot see or edit tenant A copy',async()=>{
  const row=await service.saveCopy(maker,copy());
  expect((await service.copies(foreign)).items).toHaveLength(0);
  await expect(service.copyAction(foreign,row.id,{expectedVersion:row.version,action:'RETIRE',reason:'Foreign'})).rejects.toMatchObject({status:404});
 });
 it('stale expectedVersion is rejected',async()=>{
  const row=await service.saveCopy(maker,copy());
  await expect(service.saveCopy(maker,{...copy(),id:row.id,expectedVersion:2})).rejects.toMatchObject({status:409});
 });
 it('records a same-transaction audit event',async()=>{
  const row=await service.saveCopy(maker,copy());
  const audit=await withMarketingTenant(db,org,tx=>tx.auditEvent.findFirst({where:{organizationId:org,objectId:row.id,action:'Y1_COPY_SAVED'}}));
  expect(audit?.actorId).toBe(maker.userId);
 });
 it('maker cannot decide own copy approval',async()=>{
  const row=await service.saveCopy(maker,copy());
  const pending=await service.copyAction(maker,row.id,{expectedVersion:row.version,action:'SUBMIT',reason:'Review draft'});
  await expect(service.copyAction(maker,row.id,{expectedVersion:pending.version,action:'DECIDE',
   decision:'APPROVED',reason:'Self review'})).rejects.toMatchObject({status:403});
 });
 it('rejects regional decisions from the translation reviewer',async()=>{
  const pending=await submitLocalization(reviewer);
  await expect(service.derivativeAction(reviewer,'LOCALIZATION',pending.id,{expectedVersion:pending.version,
   action:'DECIDE',decision:'APPROVED',reason:'Regional review accepted'})).rejects.toMatchObject({
    status:403,message:expect.stringContaining('different reviewer')
   });
 });
 it('rejects regional decisions when translation reviewer access was revoked',async()=>{
  const pending=await submitLocalization(translationReviewerToDisable);
  await withMarketingTenant(db,org,tx=>tx.user.update({where:{id:translationReviewerToDisable.userId},data:{role:'VIEWER'}}));
  await expect(service.derivativeAction(regionalReviewer,'LOCALIZATION',pending.id,{expectedVersion:pending.version,
   action:'DECIDE',decision:'APPROVED',reason:'Regional review accepted'})).rejects.toMatchObject({
    status:403,message:expect.stringContaining('creative:approve')
   });
 });
 it('translation has separate review and source withdrawal flags it',async()=>{
  const row=await service.saveDerivative(maker,'LOCALIZATION',localization());
  expect(row.status).toBe('DRAFT');
  await expect(service.derivativeAction(maker,'LOCALIZATION',row.id,{expectedVersion:row.version,
   action:'SUBMIT',reason:'Request review'})).rejects.toThrow('translation review');
  const translated=await service.derivativeAction(reviewer,'LOCALIZATION',row.id,{expectedVersion:row.version,
   action:'TRANSLATION_REVIEW',reason:'Independent translation review'});
  const pending=await service.derivativeAction(maker,'LOCALIZATION',row.id,{expectedVersion:translated.version,
   action:'SUBMIT',reason:'Regional review'});
  const approved=await service.derivativeAction(regionalReviewer,'LOCALIZATION',row.id,{expectedVersion:pending.version,
   action:'DECIDE',decision:'APPROVED',reason:'Regional review accepted'});
  expect(approved.status).toBe('APPROVED');
  await service.withdrawSource(reviewer,assetId,{expectedVersion:1,reason:'Withdraw test source'});
  const asset=await withMarketingTenant(db,org,tx=>tx.creativeAsset.findUniqueOrThrow({where:{id:assetId}}));
  expect(asset.status).toBe('RETIRED');
  const items=(await service.listDerivatives(maker,'LOCALIZATION')).items;
  expect(items.find(item=>item.id===row.id)).toMatchObject({status:'REVIEW_REQUIRED',sourceCurrent:false});
 });
});
