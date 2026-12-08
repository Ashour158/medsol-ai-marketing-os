import {integrationRuntime} from './integration-runtime.test-helper.js';
import {randomBytes,randomUUID} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {PrismaClient,type Prisma} from '@prisma/client';
import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {withMarketingTenant,type PrismaService} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
import {TenantPortableExport} from './tenant-portable-export.js';
import {Y2AdminOperations} from './y2-admin-operations.js';
import {MarketingLearningService} from './marketing-learning.service.js';
import {Y3FinanceOperations} from './y3-finance-operations.js';
import {X2CoopOperations} from './x2-engagement-agreements.js';
import {assertLaunchSourcePins,assertRegionalEntitlement,ProductPortfolioOperations} from './product-portfolio.js';
import {BrandClaimPolicyOperations,enforceBrandClaimPolicy} from './brand-claim-policy.js';
import {ContentReusePlans,materializeContentSeries} from './content-reuse-plans.js';
import {X3CreativeOperations} from './x3-creative-operations.js';
import {exactCreativeScopeHash,type ExactCreativeScope} from './exact-creative-scope.js';

const day=86400000;
const stamp=(offset:number)=>new Date(Date.now()+offset).toISOString();
const approved={decision:'APPROVED',rationale:'Independently verified fixture'};

describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('Z6b owner workflows on PostgreSQL',()=>{
 const db=new PrismaClient(),prisma=db as unknown as PrismaService;
 const org='z6b-'+randomUUID(),other='z6b-'+randomUUID();
 const identity=(role:string,organizationId=org)=>{
  const id=randomUUID();
  return {userId:id,organizationId,role,email:id+'@example.invalid',subject:id};
 };
 const maker=identity('ADMIN'),checker=identity('ADMIN'),viewer=identity('VIEWER'),foreign=identity('ADMIN',other);
 const tenant=<T>(fn:(tx:Prisma.TransactionClient)=>Promise<T>)=>withMarketingTenant(db,org,fn);
 const archive=new TenantPortableExport(integrationRuntime);
 const learning=new MarketingLearningService(integrationRuntime);
 const admin=new Y2AdminOperations(integrationRuntime,learning);
 const y3=new Y3FinanceOperations(integrationRuntime),finance=y3.financeEvidence();
 const cofund=new X2CoopOperations(integrationRuntime),invoiceLinks=cofund.invoices();
 const portfolio=new ProductPortfolioOperations(integrationRuntime);
 const brandPolicy=new BrandClaimPolicyOperations(integrationRuntime);
 const creative=new X3CreativeOperations(integrationRuntime);
 const content=new ContentReusePlans(integrationRuntime);
 const dir=mkdtempSync(join(tmpdir(),'medsol-z6b-'));
 const oldStorage={dir:process.env.MARKETING_DOC_STORAGE_DIR,key:process.env.MARKETING_DOC_STORAGE_KEY};
 let brandId='',productId='',campaignId='',masterId='';

 beforeAll(async()=>{
  process.env.MARKETING_DOC_STORAGE_DIR=dir;
  process.env.MARKETING_DOC_STORAGE_KEY=randomBytes(32).toString('base64');
  await db.organization.createMany({data:[{id:org,name:'Z6b source'},{id:other,name:'Z6b foreign'}]});
  for(const actor of [maker,checker,viewer,foreign]){
   await withMarketingTenant(db,actor.organizationId,tx=>tx.user.create({data:{
    id:actor.userId,organizationId:actor.organizationId,email:actor.email,name:actor.role,role:actor.role,oidcSubject:actor.subject,
   }}));
   await hydrateIdentityForTest(db,actor);
  }
  await tenant(async tx=>{
   const brand=await tx.brand.create({data:{organizationId:org,slug:'z6b',name:'Tenant fixture brand',createdBy:maker.userId}});
   brandId=brand.id;
   const product=await tx.marketingProduct.create({data:{organizationId:org,code:'PRODUCT',name:'Approved fixture product'}});
   productId=product.id;
   const objective=await tx.marketingObjective.create({data:{organizationId:org,name:'Fixture objective',description:'Fixture'}});
   const campaign=await tx.campaign.create({data:{organizationId:org,code:'CAMPAIGN',name:'Internal campaign',objectiveId:objective.id,brandId}});
   campaignId=campaign.id;
   const master=await tx.brandMasterRevision.create({data:{
    organizationId:org,version:1,status:'APPROVED',sourceReference:'internal:fixture',rules:{},proposedBy:maker.userId,approvedBy:checker.userId,approvedAt:new Date(),
   }});
   masterId=master.id;
  });
 });

 afterAll(async()=>{
  if(oldStorage.dir===undefined)delete process.env.MARKETING_DOC_STORAGE_DIR;
  else process.env.MARKETING_DOC_STORAGE_DIR=oldStorage.dir;
  if(oldStorage.key===undefined)delete process.env.MARKETING_DOC_STORAGE_KEY;
  else process.env.MARKETING_DOC_STORAGE_KEY=oldStorage.key;
  rmSync(dir,{recursive:true,force:true});
  await db.$disconnect();
 });

 const auditPresent=(id:string,action:string)=>tenant(tx=>tx.auditEvent.findFirst({where:{organizationId:org,objectId:id,action}}));
 function makePurchase(final=false){
  return tenant(async tx=>{
   const plan=await tx.marketingPlanLine.create({data:{
    organizationId:org,campaignId,productId,year:2026,quarter:4,program:'Fixture',tactic:'Procurement',
    market:'EG',channel:'social',currency:'USD',plannedMinor:1000,status:'APPROVED',createdBy:maker.userId,
   }});
   const ref='PO-'+randomUUID();
   const p=await tx.marketingPurchase.create({data:{
    organizationId:org,planLineId:plan.id,title:'Purchase fixture',quotes:[],requestedBy:maker.userId,
    status:final?'INVOICED':'PO_RECORDED',poRef:ref,committedMinor:200,actualMinor:final?200:0,
   }});
   const approval=await tx.approval.create({data:{
    organizationId:org,objectType:'Governed:MarketingPurchase',objectId:p.id,requiredAuthority:'FINANCE_REVIEW',
    riskLevel:'R1',requestedBy:maker.userId,decidedBy:checker.userId,decision:'APPROVED',
   }});
   return tx.marketingPurchase.update({where:{id:p.id},data:{approvalId:approval.id}});
  });
 }

 function reusableFixture(){
  return tenant(async tx=>{
   const fixtureBrand=await tx.brand.create({data:{
    organizationId:org,slug:'reuse-'+randomUUID(),name:'Reuse brand',createdBy:maker.userId,
   }});
   const asset=await tx.creativeAsset.create({data:{organizationId:org,brandId:fixtureBrand.id,title:'Local asset',version:1,createdBy:maker.userId}});
   const expiry=new Date(Date.now()+30*day);
   const revision=await tx.creativeAssetRevision.create({data:{
    organizationId:org,assetId:asset.id,version:1,sourceKind:'FLATTENED_EXPORT',sourceRef:'internal:creative-source/offline/'+randomUUID(),
    renditionDigest:'sha256:'+'a'.repeat(64),offlineEditableCopy:'An approved source phrase',rightsReviewedBy:checker.userId,
    offlineRasterBase64:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2mUAAAAASUVORK5CYII=',
    rightsReviewedAt:new Date(),rightsExpiresAt:expiry,createdBy:maker.userId,
   }});
   const right=await tx.creativeRightsRecord.create({data:{
    organizationId:org,kind:'OWNED_RESOURCE',title:'Local fixture rights',sourceRef:revision.sourceRef,creator:'Internal author',
    status:'GRANTED',expiresAt:expiry,rights:{channels:['SOCIAL'],territories:['EG']},createdBy:maker.userId,
   }});
   const scope:ExactCreativeScope={
    assetId:asset.id,revisionId:revision.id,revisionVersion:1,brandId:fixtureBrand.id,renditionDigest:revision.renditionDigest,
    sourceRef:revision.sourceRef,channel:'SOCIAL',destinationRef:'internal:connected-destination/fixture',
    audienceRef:'internal:audience-snapshot/fixture',policyVersion:'v1',scheduledAt:stamp(-day),expiresAt:expiry.toISOString(),
   };
   await tx.approval.create({data:{
    organizationId:org,objectType:'CreativeAssetRevision',objectId:revision.id,creativeAssetRevisionId:revision.id,
    requiredAuthority:'HUMAN_CREATIVE_RELEASE',riskLevel:'R2',requestedBy:maker.userId,decision:'APPROVED',decidedBy:checker.userId,
    scope,scopeDigest:exactCreativeScopeHash(scope),scopeExpiresAt:expiry,
   }});
   const row=await tx.contentDerivative.create({data:{
    organizationId:org,sourceRevisionId:revision.id,sourceVersion:1,sourceDigest:revision.renditionDigest,
    rightsRecordId:right.id,rightsVersion:1,brandRevisionId:masterId,kind:'LOCALIZATION',market:'EG',channel:'SOCIAL',
    locale:'ar-EG',format:'SOCIAL_POST',content:{copy:{headline:'عبارة معتمدة'},productId:null},checks:{},reviewDueAt:expiry,
    status:'APPROVED',createdBy:maker.userId,
   }});
   return {row,right};
  });
 }

 it('round-trips a portable archive with a local file, safe table fields and same-tenant audit',async()=>{
  const bytes=Buffer.from('Local fixture evidence');
  await admin.upload(maker,{name:'evidence.txt',mime:'text/plain',base64:bytes.toString('base64')});
  const created=await archive.create(maker,{});
  expect(created).toMatchObject({mime:'application/gzip',deletionExecuted:false,externalEffectsAuthorized:false});
  const loaded=await archive.download(maker,created.id,{});
  const source=JSON.parse(gunzipSync(Buffer.from(loaded.base64,'base64')).toString('utf8'));
  expect(source.datasets.Organization).toEqual([expect.objectContaining({id:org})]);
  expect(source.datasets.MarketingProduct).toContainEqual(expect.objectContaining({id:productId}));
  expect(source.datasets.User[0]).not.toHaveProperty('oidcSubject');
  expect(source.datasets).not.toHaveProperty('ProviderCredential');
  expect(source.datasets.KnowledgeVaultFile[0]).not.toHaveProperty('storageKey');
  expect(source.files).toContainEqual(expect.objectContaining({name:'evidence.txt',base64:bytes.toString('base64')}));
  expect(await auditPresent(created.id,'X1_TENANT_PORTABLE_EXPORT')).toBeTruthy();
  expect(await auditPresent(created.id,'X1_TENANT_PORTABLE_DOWNLOAD')).toBeTruthy();
  await expect(archive.download(foreign,created.id,{})).rejects.toMatchObject({status:404});
 });

 it('returns named permission denials before tenant data is read or changed',async()=>{
  const {row}=await reusableFixture();
  await expect(archive.create(viewer,{})).rejects.toMatchObject({status:403,message:expect.stringContaining('settings:manage')});
  await expect(portfolio.propose(viewer,productId,{expectedVersion:0,stage:'PIPELINE',investmentTier:'INVEST',markets:[],rationale:'Test'}))
   .rejects.toMatchObject({status:403,message:expect.stringContaining('budget:manage')});
  await expect(content.captureTranslation(viewer,row.id,{
   expectedVersion:1,sourceLocale:'en',sourcePhrase:'source phrase',targetPhrase:'عبارة معتمدة',
  }))
   .rejects.toMatchObject({status:403,message:expect.stringContaining('creative:approve')});
 });

 it('refuses another tenant the same purchase, source, and product IDs',async()=>{
  const p=await makePurchase();
  const {row}=await reusableFixture();
  await expect(finance.purchaseAmendments(foreign,p.id,{})).rejects.toMatchObject({status:404});
  await expect(content.captureTranslation(foreign,row.id,{
   expectedVersion:1,sourceLocale:'en',sourcePhrase:'source phrase',targetPhrase:'عبارة معتمدة',
  }))
   .rejects.toMatchObject({status:404});
  await expect(portfolio.propose(foreign,productId,{expectedVersion:0,stage:'PIPELINE',investmentTier:'INVEST',markets:[],rationale:'Test'}))
   .rejects.toMatchObject({status:404});
 });

 it('returns 409 for a stale write version on orders, portfolio and derivative reuse',async()=>{
  const p=await makePurchase();
  const {row}=await reusableFixture();
  await expect(finance.purchaseAmendment(maker,p.id,{
   action:'PROPOSE',expectedVersion:9,reference:'Revised PO',amountMinor:250,reason:'New approved estimate',
  })).rejects.toMatchObject({status:409});
  await expect(portfolio.propose(maker,productId,{expectedVersion:9,stage:'PIPELINE',investmentTier:'INVEST',markets:[],rationale:'Test'}))
   .rejects.toMatchObject({status:409});
  await expect(content.captureTranslation(maker,row.id,{expectedVersion:9,sourceLocale:'en',sourcePhrase:'source phrase',targetPhrase:'عبارة معتمدة'}))
   .rejects.toMatchObject({status:409});
 });

 it('independently amends a purchase order and preserves native commitment audit',async()=>{
  const p=await makePurchase();
  const proposal=await finance.purchaseAmendment(maker,p.id,{
   action:'PROPOSE',expectedVersion:p.version,reference:'PO-revised',amountMinor:260,reason:'Revised approved scope',
  });
  const decision={action:'DECIDE',amendmentId:proposal.id,expectedVersion:proposal.version,
   decision:'APPROVED',reason:'Reviewed revised amount'};
  await expect(finance.purchaseAmendment(maker,p.id,decision)).rejects.toMatchObject({status:403,message:expect.stringContaining('Independent')});
  expect(await finance.purchaseAmendment(checker,p.id,decision)).toMatchObject({status:'APPROVED'});
  expect(await tenant(tx=>tx.marketingPurchase.findFirst({where:{organizationId:org,id:p.id}})))
   .toMatchObject({poRef:'PO-revised',committedMinor:260,version:p.version+1});
  expect(await auditPresent(p.id,'X1_PO_AMENDED')).toBeTruthy();
 });

 it('links an exact native invoice to a co-funding claim and freezes the review evidence',async()=>{
  const purchase=await makePurchase(true);
  const invoice=await tenant(tx=>tx.purchaseReconciliationEntry.create({data:{
   organizationId:org,purchaseId:purchase.id,kind:'INVOICE',reference:'invoice-'+randomUUID(),
   amountMinor:200,evidence:'Internal invoice readback',createdBy:checker.userId,
  }}));
  const claim=await cofund.create(maker,{
   productId,partner:'Fixture supplier',jointPlan:'Joint education',eligibilityRef:'fixture',fundMinor:300,claimMinor:100,
   deliveryEvidence:'Recorded fixture delivery',expenseRef:'expense-'+randomUUID(),
  });
  if(claim.currency!=='USD')await tenant(tx=>tx.marketingCoopClaim.update({where:{id:claim.id},data:{currency:'USD'}}));
  const found=await invoiceLinks.list(maker,claim.id,{});
  expect(found.candidates).toContainEqual(expect.objectContaining({id:invoice.id}));
  const linked=await invoiceLinks.link(maker,claim.id,{
   expectedVersion:claim.version,invoiceId:invoice.id,invoiceVersion:invoice.version,allocationMinor:100,
  });
  const review=await cofund.action(maker,claim.id,'submit',{expectedVersion:linked.claimVersion});
  await expect(cofund.action(maker,claim.id,'decide',{...approved,expectedVersion:review.version})).rejects.toThrow('Independent');
  expect(await cofund.action(checker,claim.id,'decide',{...approved,expectedVersion:review.version})).toMatchObject({status:'APPROVED'});
  expect(await auditPresent(claim.id,'X1_SUPPLIER_INVOICE_LINKED')).toBeTruthy();
 });

 it('records independent campaign settlement evidence within the existing matched invoice',async()=>{
  const p=await makePurchase(true);
  const closeout=await tenant(tx=>tx.marketingCampaignCloseout.create({data:{
   organizationId:org,campaignId,status:'REVIEW_ACCEPTED',snapshot:{},lessons:[],obligations:'Reconcile finance',createdBy:maker.userId,
  }}));
  const make={action:'PROPOSE',expectedVersion:closeout.version,purchaseId:p.id,amountMinor:100,
   reference:'manual-payment-'+randomUUID(),recordedOn:stamp(-day),evidence:'Local accounting reference'};
  const proposal=await finance.settlementEvidence(maker,closeout.id,make);
  const decision={action:'DECIDE',evidenceId:proposal.id,expectedVersion:proposal.version,decision:'APPROVED',reason:'Independent record check'};
  await expect(finance.settlementEvidence(maker,closeout.id,decision)).rejects.toThrow('Independent');
  expect(await finance.settlementEvidence(checker,closeout.id,decision)).toMatchObject({status:'APPROVED',manualEvidence:true});
  await expect(finance.settlementEvidence(maker,closeout.id,{...make,amountMinor:150,reference:'excess'}))
   .rejects.toMatchObject({status:409});
  expect(await auditPresent(proposal.id,'X1_SETTLEMENT_EVIDENCE_DECIDED')).toBeTruthy();
 });

 it('approves portfolio and stock/price evidence, pins launch sources and blocks stale regional use',async()=>{
  const rev=await portfolio.propose(maker,productId,{
   expectedVersion:0,stage:'LAUNCH',investmentTier:'INVEST',markets:[{market:'EG',priority:'PRIMARY'}],rationale:'Launch planning',
  });
  await expect(portfolio.decide(maker,rev.id,{...approved,expectedVersion:rev.version})).rejects.toThrow('Independent');
  expect(await portfolio.decide(checker,rev.id,{...approved,expectedVersion:rev.version})).toMatchObject({status:'APPROVED'});
  const input={
   expectedVersion:0,market:'EG',availability:'ENABLED',currency:'USD',stockUnits:50,priceMinor:100,stockSource:'Stock ledger',
   priceSource:'Price register',commercialEvidence:'Internal entitlement approval',observedAt:stamp(-day),validUntil:stamp(30*day),locale:'ar-EG',
  };
  const proposal=await portfolio.proposeMarket(maker,productId,input);
  await expect(portfolio.decideMarket(maker,proposal.id,{...approved,expectedVersion:proposal.version})).rejects.toThrow('Independent');
  const live=await portfolio.decideMarket(checker,proposal.id,{...approved,expectedVersion:proposal.version});
  expect(await tenant(tx=>assertRegionalEntitlement(tx,org,productId,'EG','ar-EG'))).toMatchObject({id:live.id,version:live.version});
  await expect(tenant(tx=>assertRegionalEntitlement(tx,org,productId,'EG','en-EG'))).rejects.toMatchObject({status:409});
  const launch=await tenant(tx=>tx.marketingLaunchReadiness.create({data:{
   organizationId:org,productId,markets:['EG'],launchDate:new Date(Date.now()+day),checklist:[],createdBy:maker.userId,
  }}));
  const sync=await y3.synchronizeLaunch(maker,launch.id,{expectedVersion:launch.version,reason:'Use approved source'});
  expect(sync.evidence).toEqual([expect.objectContaining({sourcePin:expect.objectContaining({entitlementId:live.id})})]);
  expect(await auditPresent(launch.id,'X1_LAUNCH_SOURCES_SYNCHRONIZED')).toBeTruthy();
  const blocked=await portfolio.proposeMarket(maker,productId,{...input,expectedVersion:live.version,availability:'BLOCKED'});
  await portfolio.decideMarket(checker,blocked.id,{...approved,expectedVersion:blocked.version});
  await expect(tenant(tx=>assertLaunchSourcePins(tx,org,productId,sync.evidence,new Date()))).rejects.toMatchObject({status:409});
 });

 it('binds brand claims to reviewed knowledge and enforces the current policy in collateral review',async()=>{
  const draft=await brandPolicy.savePolicy(maker,brandId,{expectedVersion:0,policy:{
   sourceReference:'internal:brand/policy',rules:{voice:'Clear evidence',primaryColor:'#123456',
    prohibitedClaims:['Guaranteed outcome'],requiredDisclaimers:['Approved disclaimer']},
  }});
  await brandPolicy.reviewPolicy(maker,draft.id,{action:'SUBMIT',expectedVersion:draft.version});
  const policyDecision={action:'DECIDE',expectedVersion:draft.version,...approved};
  await expect(brandPolicy.reviewPolicy(maker,draft.id,policyDecision)).rejects.toThrow('Independent');
  await brandPolicy.reviewPolicy(checker,draft.id,policyDecision);
  const source=await learning.ingestKnowledge(org,maker,{
   sourceKey:'fixture-'+randomUUID(),title:'Evidence',text:'Documented approved claim for fixture. Section one confirms the exact approved text.',accessMode:'REVIEWERS_ONLY',
  });
  await learning.reviewKnowledge(org,checker,source.id,'REVIEW','Independent fixture review');
  const proposed=await brandPolicy.proposeClaim(maker,brandId,{
   expectedVersion:0,claimText:'Documented approved claim',referenceType:'APPROVED_CLAIM',citation:'Section one',evidenceDocumentId:source.id,
  });
  await expect(brandPolicy.reviewClaim(maker,proposed.id,{...approved,expectedVersion:proposed.version})).rejects.toThrow('Independent');
  const ref=await brandPolicy.reviewClaim(checker,proposed.id,{...approved,expectedVersion:proposed.version});
  const d=await creative.save(maker,{
   brandId,title:'Fixture collateral',format:'A4',locale:'en',market:'EG',audience:'GENERAL',expectedVersion:0,
   content:{headline:'Fixture',body:'Documented approved claim',bullets:[],footer:'Approved disclaimer',references:[],
    claims:[{text:'Documented approved claim',claimRefId:ref.id}]},
  });
  const pending=await creative.collateralReview(maker,d.id,{expectedVersion:d.version});
  expect(pending.brandPolicyPin).toMatchObject({id:draft.id});
  await expect(tenant(tx=>enforceBrandClaimPolicy(tx,org,brandId,{body:'Guaranteed outcome'}))).rejects.toMatchObject({status:409});
  expect(await creative.collateralReview(checker,d.id,{...approved,expectedVersion:pending.version},true))
   .toMatchObject({status:'INTERNAL_REVIEW_ACCEPTED'});
  expect(await auditPresent(ref.id,'X1_BRANDED_CLAIM_DECIDED')).toBeTruthy();
 });

 it('captures current translation phrases and creates idempotent internal series occurrences',async()=>{
  const {row}=await reusableFixture();
  const entry=await content.captureTranslation(checker,row.id,{
   expectedVersion:row.version,sourceLocale:'en',sourcePhrase:'source phrase',targetPhrase:'عبارة معتمدة',
  });
  expect((await content.translationMemory(maker,{locale:'ar-EG',phrase:'source phrase'})).entries).toContainEqual(
   expect.objectContaining({id:entry.id,derivativeVersion:row.version}),
  );
  expect(await auditPresent(entry.id,'X1_TRANSLATION_MEMORY_CAPTURED')).toBeTruthy();
  const plan=await content.createSeries(maker,{
   derivativeId:row.id,expectedVersion:row.version,title:'Internal content schedule',intervalDays:7,startsAt:stamp(-1000),endAt:stamp(7*day),
  });
  expect(await tenant(tx=>materializeContentSeries(tx,org,new Date()))).toBe(1);
  expect(await tenant(tx=>materializeContentSeries(tx,org,new Date()))).toBe(0);
  expect(await auditPresent(plan.id,'CONTENT_OCCURRENCE_PLANNED')).toBeTruthy();
 });

 it('records employee advocacy as a manual attestation with an approved source pin',async()=>{
  const {row}=await reusableFixture();
  const plan=await content.createAdvocacy(maker,{
   derivativeId:row.id,expectedVersion:row.version,title:'Approved social activity',
   participantIds:[checker.userId],rationale:'Review staff advocacy',
  });
  const valid={expectedVersion:plan.version,participantId:checker.userId,evidenceRef:'internal:human-attestation',recordedAt:stamp(0)};
  await expect(content.recordAdvocacy(foreign,plan.id,valid)).rejects.toMatchObject({status:404});
  expect(await content.recordAdvocacy(maker,plan.id,valid)).toMatchObject({participantId:checker.userId,externalEffectsAuthorized:false});
  await expect(content.recordAdvocacy(maker,plan.id,valid)).rejects.toMatchObject({status:409});
  expect(await auditPresent(plan.id,'X1_ADVOCACY_SHARE_RECORDED')).toBeTruthy();
 });

 it('requires independent acquisition evidence and rechecks licensed territory',async()=>{
  const {right}=await reusableFixture();
  const body={rightsRecordId:right.id,expectedVersion:right.version,channel:'SOCIAL',market:'EG',purpose:'Internal review',evidenceRef:'internal:receipt'};
  await expect(content.acquire(maker,{...body,market:'GB'})).rejects.toMatchObject({status:409});
  const proposal=await content.acquire(maker,body);
  await expect(content.reviewAcquisition(maker,proposal.id,{...approved,expectedVersion:proposal.version})).rejects.toThrow('Independent');
  expect(await content.reviewAcquisition(checker,proposal.id,{...approved,expectedVersion:proposal.version})).toMatchObject({status:'APPROVED'});
  expect((await content.acquisitions(maker,{})).acquisitions).toContainEqual(expect.objectContaining({id:proposal.id,usable:true}));
  expect(await auditPresent(proposal.id,'X1_CREATIVE_ACQUISITION_DECIDED')).toBeTruthy();
 });
});
