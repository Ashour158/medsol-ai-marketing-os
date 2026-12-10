import {integrationRuntime} from './integration-runtime.test-helper.js';
import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomBytes,randomUUID} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Y6RenderingService} from './y6-rendering.service.js';
import {SettingsService} from './settings.service.js';
import {extractDocumentText,sha256} from './media-render.js';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
const DAY=86400000;

describe.skipIf(!enabled)('Close-out Y6 PostgreSQL: rendering, media and rights enforcement',()=>{
 const db=new PrismaClient();
 const a='y6r-a-'+randomUUID(),b='y6r-b-'+randomUUID();
 const mk=(role:string,org=a)=>{const id=role.toLowerCase()+'-'+randomUUID();return{userId:id,organizationId:org,role,email:id+'@example.invalid',subject:'oidc-'+id};};
 const admin=mk('ADMIN'),viewer=mk('VIEWER'),foreign=mk('ADMIN',b);
 const svc=new Y6RenderingService(integrationRuntime);
 const storeDir=mkdtempSync(join(tmpdir(),'y6-store-'));
 const prev={dir:process.env.MARKETING_DOC_STORAGE_DIR,key:process.env.MARKETING_DOC_STORAGE_KEY};
 const audits=(action:string)=>withMarketingTenant(db,a,tx=>tx.auditEvent.count({where:{organizationId:a,action}}));
 const content={headline:'Now approved for adults',body:'Once daily.',bullets:['Fast onset'],footer:'For healthcare professionals only.',references:['Label 2026']};
 const collateral=(status='DRAFT',title='Cardio leaflet')=>withMarketingTenant(db,a,tx=>tx.collateralDocument.create({data:{organizationId:a,brandId:'brand-1',title,format:'A4',
  locale:'en',market:'US',audience:'Physicians',content,brandRevisionId:'rev-1',status,createdBy:admin.userId}}));
 beforeAll(async()=>{
  process.env.MARKETING_DOC_STORAGE_DIR=storeDir;process.env.MARKETING_DOC_STORAGE_KEY=randomBytes(32).toString('base64');
  await db.organization.createMany({data:[{id:a,name:'Y6 A'},{id:b,name:'Y6 B'}]});
  await db.user.createMany({data:[admin,viewer,foreign].map(u=>({id:u.userId,organizationId:u.organizationId,email:u.email,name:u.userId,role:u.role,oidcSubject:u.subject}))});
  for(const u of [admin,viewer,foreign])await hydrateIdentityForTest(db,u);
 });
 afterAll(async()=>{
  for(const t of ['rightsAttachment','creativeRightsRecord','creativeEditProposal','creativeAssetRevision','creativeAsset','brand','collateralDocument',
   'settingsDocument','auditEvent'] as const)await (db as any)[t]?.deleteMany({where:{organizationId:{in:[a,b]}}}).catch(()=>undefined);
  // RenderedArtifact rows are immutable (read/insert policies only): they and their organization stay behind.
  await db.user.deleteMany({where:{organizationId:{in:[a,b]}}}).catch(()=>undefined);
  await db.organization.deleteMany({where:{id:{in:[a,b]}}}).catch(()=>undefined);
  await db.$disconnect();rmSync(storeDir,{recursive:true,force:true});
  process.env.MARKETING_DOC_STORAGE_DIR=prev.dir;process.env.MARKETING_DOC_STORAGE_KEY=prev.key;
  if(prev.dir===undefined)delete process.env.MARKETING_DOC_STORAGE_DIR;if(prev.key===undefined)delete process.env.MARKETING_DOC_STORAGE_KEY;
 });

 it('exports drafts only as proofs, approved collateral as final files, and stores them encrypted',async()=>{
  const d=await collateral();
  await expect(svc.renderCollateral(admin,d.id,{expectedVersion:1,format:'PDF',proof:false})).rejects.toThrow('Only approved collateral');
  await expect(svc.renderCollateral(viewer,d.id,{expectedVersion:1,format:'PDF'})).rejects.toThrow('Marketing permission denied: collateral:edit');
  await expect(svc.renderCollateral(foreign,d.id,{expectedVersion:1,format:'PDF'})).rejects.toThrow('Collateral not found');
  await expect(svc.renderCollateral(admin,d.id,{expectedVersion:3,format:'PDF'})).rejects.toThrow('changed since you opened it');
  const proof=await svc.renderCollateral(admin,d.id,{expectedVersion:1,format:'PDF'});
  expect(proof).toMatchObject({kind:'COLLATERAL_PDF',proof:true,mime:'application/pdf',externalEffectsAuthorized:false,sentToVendor:false});
  const file=await svc.download(admin,proof.id);
  const bytes=Buffer.from(file.base64,'base64');
  expect(sha256(bytes)).toBe(proof.digest);
  expect((await extractDocumentText(bytes,'application/pdf')).text).toContain('PROOF');
  await expect(svc.download(foreign,proof.id)).rejects.toThrow('Rendered file not found');
  const ok=await collateral('INTERNAL_REVIEW_ACCEPTED','Approved leaflet');
  const deck=await svc.renderCollateral(admin,ok.id,{expectedVersion:1,format:'PPTX'});
  expect(deck).toMatchObject({kind:'COLLATERAL_PPTX',proof:false});
  expect((await svc.renders(admin)).renders.map(r=>r.id)).toEqual(expect.arrayContaining([proof.id,deck.id]));
  expect((await svc.renders(foreign)).renders).toEqual([]);
  expect(await audits('COLLATERAL_RENDERED')).toBe(2);
  expect(await audits('RENDER_DOWNLOADED')).toBe(1);
 });

 it('re-checks the regulated rulebook at final export',async()=>{
  await new SettingsService(integrationRuntime).update(admin,{scope:'ORGANIZATION',ref:'',expectedVersion:0,patch:{'org.industryPacks':['LIFE_SCIENCES']}});
  const ok=await collateral('INTERNAL_REVIEW_ACCEPTED','Regulated leaflet');
  await expect(svc.renderCollateral(admin,ok.id,{expectedVersion:1,format:'PDF',proof:false,regulatory:{jurisdiction:'US',productType:'RX_DRUG',audience:'PROFESSIONAL'}}))
   .rejects.toThrow('Regulated review blocked');
  // Proofs stay available for review even without a passing rulebook.
  expect((await svc.renderCollateral(admin,ok.id,{expectedVersion:1,format:'PDF',proof:true})).proof).toBe(true);
 });

 it('renders a photo proposal into a new DAM revision that needs its own approval',async()=>{
  const sharp=(await import('sharp')).default;
  const png=await sharp({create:{width:1200,height:800,channels:3,background:'#1d6fa5'}}).png().toBuffer();
  const ids=await withMarketingTenant(db,a,async tx=>{
   const brand=await tx.brand.create({data:{organizationId:a,slug:'cardio-'+randomUUID().slice(0,6),name:'Cardio',createdBy:admin.userId}});
   const asset=await tx.creativeAsset.create({data:{organizationId:a,brandId:brand.id,title:'Launch visual',status:'ACTIVE',version:1,createdBy:admin.userId}});
   const rev=await tx.creativeAssetRevision.create({data:{organizationId:a,assetId:asset.id,version:1,sourceKind:'FLATTENED_EXPORT',sourceRef:'internal:creative-source/offline/'+randomUUID(),
    renditionDigest:sha256(png),offlineRasterBase64:png.toString('base64'),offlineEditableCopy:'Launch visual copy',rightsExpiresAt:new Date(Date.now()+30*DAY),createdBy:admin.userId}});
   const photo=await tx.creativeEditProposal.create({data:{organizationId:a,revisionId:rev.id,sourceDigest:rev.renditionDigest,createdBy:admin.userId,
    recipe:{kind:'PHOTO',preset:'SQUARE',rotation:'0',crop:null,text:'Launch day',backgroundRemoval:'NONE'}}});
   const video=await tx.creativeEditProposal.create({data:{organizationId:a,revisionId:rev.id,sourceDigest:rev.renditionDigest,createdBy:admin.userId,
    recipe:{kind:'VIDEO',preset:'LANDSCAPE',trimStartMs:0,trimEndMs:1000}}});
   return{asset:asset.id,rev:rev.id,photo:photo.id,video:video.id};
  });
  await expect(svc.renderMedia(viewer,ids.photo,{expectedVersion:1})).rejects.toThrow('Marketing permission denied: media:edit');
  await expect(svc.renderMedia(admin,ids.video,{expectedVersion:1})).rejects.toThrow('Video edits need a video revision');
  const r=await svc.renderMedia(admin,ids.photo,{expectedVersion:1});
  expect(r).toMatchObject({version:2,approvalRequired:true,qa:{width:1080,height:1080,passed:true}});
  const rev2=await withMarketingTenant(db,a,tx=>tx.creativeAssetRevision.findFirstOrThrow({where:{organizationId:a,id:r.revisionId},include:{approvals:true}}));
  expect(rev2).toMatchObject({version:2,renditionDigest:r.qa.digest});
  expect(r.artifact.qa).toMatchObject({sourceRevisionId:ids.rev});
  expect(rev2.approvals).toEqual([]);
  await expect(svc.renderMedia(admin,ids.photo,{expectedVersion:2})).rejects.toThrow('Only a pending proposal');
  expect(await audits('MEDIA_RENDERED')).toBe(1);
 });

 it('attaches rights only inside their grant, indexes where they are used, and sweeps expiry',async()=>{
  const d=await collateral('DRAFT','Rights target');
  const rec=await withMarketingTenant(db,a,tx=>tx.creativeRightsRecord.create({data:{organizationId:a,kind:'UGC',title:'Patient story photo',sourceRef:'ref',creator:'@fan',
   status:'GRANTED',expiresAt:new Date(Date.now()+10*DAY),rights:{channels:['Instagram'],territories:['EG'],minor:false},createdBy:admin.userId}}));
  await expect(svc.attach(admin,rec.id,{targetType:'COLLATERAL',targetId:d.id,channel:'TikTok',territory:'EG'})).rejects.toThrow('outside the granted scope');
  await expect(svc.attach(admin,rec.id,{targetType:'COLLATERAL',targetId:d.id,channel:'Instagram',territory:'SA'})).rejects.toThrow('outside the granted scope');
  await expect(svc.attach(viewer,rec.id,{targetType:'COLLATERAL',targetId:d.id,channel:'Instagram',territory:'EG'})).rejects.toThrow('Marketing permission denied: ugc:manage');
  await expect(svc.attach(foreign,rec.id,{targetType:'COLLATERAL',targetId:d.id,channel:'Instagram',territory:'EG'})).rejects.toThrow('Rights record not found');
  const att=await svc.attach(admin,rec.id,{targetType:'COLLATERAL',targetId:d.id,channel:'Instagram',territory:'EG'});
  expect(att.status).toBe('ACTIVE');
  await expect(svc.attach(admin,rec.id,{targetType:'COLLATERAL',targetId:d.id,channel:'Instagram',territory:'EG'})).rejects.toThrow('Already attached');
  expect((await svc.whereUsed(admin,rec.id)).activeUses).toBe(1);
  await withMarketingTenant(db,a,tx=>tx.creativeRightsRecord.update({where:{id:rec.id},data:{expiresAt:new Date(Date.now()-DAY)}}));
  await expect(svc.attach(admin,rec.id,{targetType:'COLLATERAL',targetId:d.id,channel:'Instagram',territory:'EG'})).rejects.toThrow('expired');
  const sweep=await svc.expirySweep(admin,{});
  expect(sweep).toMatchObject({expired:1,attachmentsFlagged:1});
  const used=await svc.whereUsed(admin,rec.id);
  expect(used.rights.status).toBe('EXPIRED');
  expect(used.uses[0]!.status).toBe('REVIEW_REQUIRED');
  expect((await svc.expirySweep(admin,{})).expired).toBe(0);
  expect(await audits('RIGHTS_ATTACHED')).toBe(1);
  expect(await audits('RIGHTS_EXPIRED')).toBe(1);
 });
});
