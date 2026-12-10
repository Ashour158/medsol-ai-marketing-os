import {integrationRuntime} from './integration-runtime.test-helper.js';
import type {PrismaService} from './prisma.service.js';
import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomBytes,randomUUID} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {rightsClearance} from './rights-clearance.js';
import {NotificationService} from './notification.service.js';
import {Y6RenderingService} from './y6-rendering.service.js';
import {ComplianceService} from './k6.service.js';
import {GovernedProfileService} from './k6-profiles.service.js';
import {MarketingLearningService} from './marketing-learning.service.js';
import {Y5IntelligenceOperations} from './y5-intelligence-operations.js';
import {cadenceSignals} from './agent-cadence.js';
import {sha256} from './media-render.js';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
const DAY=86400000;

describe.skipIf(!enabled)('Close-out Z3 PostgreSQL: asset-wide rights, scheduled sweeps, where-used, withdrawal recall and conflict resolution',()=>{
 const db=new PrismaClient();
 const org='z3-'+randomUUID(),other='z3-other-'+randomUUID();
 const mk=(o:string)=>{const id='z3u-'+randomUUID();return{userId:id,organizationId:o,role:'ADMIN',email:id+'@example.invalid',subject:'sub-'+id};};
 const admin=mk(org),checker=mk(org),foreign=mk(other);
 const files=new Y6RenderingService(integrationRuntime),notes=new NotificationService(integrationRuntime);
 const dir=mkdtempSync(join(tmpdir(),'z3-store-'));
 const prev={dir:process.env.MARKETING_DOC_STORAGE_DIR,key:process.env.MARKETING_DOC_STORAGE_KEY};
 let assetId='',rev1='',rev2='',brandId='';
 const tx=(fn:(t:any)=>Promise<any>):Promise<any>=>withMarketingTenant(db,org,fn);
 const grant=(title:string,days:number)=>tx(t=>t.creativeRightsRecord.create({data:{organizationId:org,kind:'UGC',title,sourceRef:'ref-'+randomUUID(),creator:'@fan',
  status:'GRANTED',expiresAt:new Date(Date.now()+days*DAY),rights:{channels:['Instagram'],territories:['EG']},createdBy:admin.userId}}));
 beforeAll(async()=>{
  process.env.MARKETING_DOC_STORAGE_DIR=dir;process.env.MARKETING_DOC_STORAGE_KEY=randomBytes(32).toString('base64');
  await db.organization.createMany({data:[{id:org,name:'Z3'},{id:other,name:'Z3 other'}]});
  await db.user.createMany({data:[admin,checker,foreign].map(u=>({id:u.userId,organizationId:u.organizationId,email:u.email,name:u.userId,role:'ADMIN',oidcSubject:u.subject}))});
  for(const u of [admin,checker,foreign])await hydrateIdentityForTest(db,u);
  const sharp=(await import('sharp')).default;
  const png=await sharp({create:{width:300,height:200,channels:3,background:'#336699'}}).png().toBuffer();
  await tx(async t=>{
   brandId=(await t.brand.create({data:{organizationId:org,slug:'z3-'+randomUUID().slice(0,6),name:'Z3',createdBy:admin.userId}})).id;
   assetId=(await t.creativeAsset.create({data:{organizationId:org,brandId,title:'Customer photo',status:'ACTIVE',version:2,createdBy:admin.userId}})).id;
   const base={organizationId:org,assetId,sourceKind:'FLATTENED_EXPORT',renditionDigest:sha256(png),offlineRasterBase64:png.toString('base64'),
    offlineEditableCopy:'Customer photo copy',rightsExpiresAt:new Date(Date.now()+60*DAY),createdBy:admin.userId};
   rev1=(await t.creativeAssetRevision.create({data:{...base,version:1,sourceRef:'internal:creative-source/offline/'+randomUUID()}})).id;
   rev2=(await t.creativeAssetRevision.create({data:{...base,version:2,sourceRef:'internal:creative-source/offline/'+randomUUID()}})).id;
  });
 });
 afterAll(async()=>{
  await db.$disconnect();rmSync(dir,{recursive:true,force:true});
  process.env.MARKETING_DOC_STORAGE_DIR=prev.dir;process.env.MARKETING_DOC_STORAGE_KEY=prev.key;
  if(prev.dir===undefined)delete process.env.MARKETING_DOC_STORAGE_DIR;if(prev.key===undefined)delete process.env.MARKETING_DOC_STORAGE_KEY;
 });

 it('applies rights asset-wide, checks territory, and the scheduled sweep expires lapsed rights and flags every use',async()=>{
  const r=await grant('Customer photo release',30);
  await files.attach(admin,r.id,{targetType:'ASSET_REVISION',targetId:rev1,channel:'Instagram',territory:'EG'});
  expect((await tx(t=>rightsClearance(t,org,{assetRevisionIds:[rev2]}))).clear).toBe(true); // a later revision inherits the right
  const sa=await tx(t=>rightsClearance(t,org,{assetRevisionIds:[rev2]},{territory:'SA'}));
  expect(sa.clear).toBe(false);expect(sa.reasons.join()).toContain('territory SA');
  // The right lapses; only the scheduled maintenance (not an inbox view) expires it.
  await tx(t=>t.creativeRightsRecord.update({where:{id:r.id},data:{expiresAt:new Date(Date.now()-1000)}}));
  const m=await notes.maintain(org);
  expect(m.rights).toMatchObject({expired:1,attachmentsFlagged:1});
  const after=await tx(t=>rightsClearance(t,org,{assetRevisionIds:[rev2]}));
  expect(after.clear).toBe(false);
  expect(after.reasons.join()).toContain('flagged for rights review');
  expect(await tx(t=>t.auditEvent.count({where:{organizationId:org,action:'RIGHTS_EXPIRED',actorType:'SYSTEM'}}))).toBe(1);
  // A media edit of the same asset is refused by the same owner.
  const source=await tx(t=>t.creativeAssetRevision.findFirstOrThrow({where:{id:rev2}}));
  const proposal=await tx(t=>t.creativeEditProposal.create({data:{organizationId:org,revisionId:rev2,sourceDigest:source.renditionDigest,
   recipe:{kind:'PHOTO',preset:'SQUARE',rotation:'0',crop:null,text:'',backgroundRemoval:'NONE'},createdBy:admin.userId}}));
  await expect(files.renderMedia(admin,proposal.id,{expectedVersion:proposal.version})).rejects.toThrow('Rights do not allow this release');
 });

 it('refuses a clean collateral export while an attached right needs review',async()=>{
  const doc=await tx(t=>t.collateralDocument.create({data:{organizationId:org,brandId,title:'Leaflet',format:'A4',locale:'en',market:'EG',audience:'Physicians',
   content:{headline:'Leaflet',body:'Body',bullets:[],footer:'Footer',references:[]},brandRevisionId:'rev-1',status:'INTERNAL_REVIEW_ACCEPTED',createdBy:admin.userId}}));
  const r=await grant('Leaflet photo',30);
  await files.attach(admin,r.id,{targetType:'COLLATERAL',targetId:doc.id,channel:'Instagram',territory:'EG'});
  await tx(t=>t.rightsAttachment.updateMany({where:{organizationId:org,rightsRecordId:r.id},data:{status:'REVIEW_REQUIRED'}}));
  await expect(files.renderCollateral(admin,doc.id,{expectedVersion:1,format:'PDF',proof:false})).rejects.toThrow('Rights do not allow this release');
  expect((await files.renderCollateral(admin,doc.id,{expectedVersion:1,format:'PDF',proof:true})).proof).toBe(true); // proofs stay allowed
 });

 it('returns approved derivatives past their review date to review on the scheduled pass',async()=>{
  const d=await tx(t=>t.contentDerivative.create({data:{organizationId:org,sourceRevisionId:rev1,sourceVersion:1,sourceDigest:'sha256:'+'a'.repeat(64),rightsRecordId:'r',rightsVersion:1,
   brandRevisionId:'b',kind:'REPURPOSE',market:'EG',channel:'SOCIAL',locale:'en-EG',format:'SQUARE',content:{},checks:{},reviewDueAt:new Date(Date.now()-DAY),status:'APPROVED',createdBy:admin.userId}}));
  expect((await notes.maintain(org)).evergreen.flagged).toBe(1);
  expect((await tx(t=>t.contentDerivative.findFirstOrThrow({where:{id:d.id}}))).status).toBe('REVIEW_REQUIRED');
 });

 it('lists every use of an asset across its revisions and owners, tenant-scoped',async()=>{
  await tx(t=>t.motionProject.create({data:{organizationId:org,brandId,title:'Film',storyboard:{shots:[{fields:{image:rev2}}]},storyboardDigest:'sha256:'+'b'.repeat(64),createdBy:admin.userId}}));
  const w=await files.assetWhereUsed(admin,assetId);
  expect(w.revisions).toHaveLength(2);
  expect(w.uses.rightsAttachments.length).toBeGreaterThanOrEqual(1);
  expect(w.uses.motionProjects).toHaveLength(1);
  expect(w.uses.derivatives).toHaveLength(1);
  expect(w.clearance.clear).toBe(false);
  expect(w.total).toBeGreaterThanOrEqual(3);
  await expect(files.assetWhereUsed(foreign,assetId)).rejects.toThrow('Asset not found');
 });

 it('flags field stock for recall the moment its regulated material is withdrawn',async()=>{
  const compliance=new ComplianceService(integrationRuntime,new GovernedProfileService(integrationRuntime));
  const m=await tx(t=>t.regulatedMaterial.create({data:{organizationId:org,title:'Detail aid',materialType:'LEAFLET',contentDigest:'sha256:'+'c'.repeat(64),content:{},
   jurisdiction:'EG',productType:'RX',audience:'HCP',checks:{},claimRefIds:[],status:'APPROVED',approvalCode:'EG-1',expiresAt:new Date(Date.now()+90*DAY),createdBy:admin.userId}}));
  const s=await tx(t=>t.marketingMaterialStock.create({data:{organizationId:org,name:'Detail aid print run',materialKind:'PRINTED',regulatedMaterialId:m.id,approvalCode:'EG-1',
   expiresAt:new Date(Date.now()+90*DAY),createdBy:admin.userId}}));
  const w=await compliance.withdrawMaterial(admin,m.id,{reason:'Label change'}) as {fieldStockFlagged:number};
  expect(w.fieldStockFlagged).toBe(1);
  expect((await tx(t=>t.marketingMaterialStock.findFirstOrThrow({where:{id:s.id}}))).status).toBe('RECALL_REQUIRED');
  const sig=(await tx(t=>cadenceSignals(t,org)) as {sourceId:string}[]).find(x=>x.sourceId===s.id);
  expect(sig).toMatchObject({type:'material.recalled',severity:'CRITICAL'});
 });

 it('resolves a reviewed knowledge conflict only with an independent decision, replacing the losing source',async()=>{
  const learning=new MarketingLearningService(integrationRuntime);
  const y5=new Y5IntelligenceOperations(integrationRuntime,new GovernedProfileService(integrationRuntime),learning);
  const ingest=(t:string)=>learning.ingestKnowledge(org,admin,{sourceKey:'z3-'+randomUUID(),title:'Source '+t,text:'Synthetic fixture text about product dosing schedules, '+t+' version, for internal evaluation only.',
   sourceUrl:'https://example.org/z3-'+t,accessMode:'AGENT_SCOPED',agentScope:['MKT-SCI-001'],expiresAt:new Date(Date.now()+10*DAY).toISOString()});
  const a=await ingest('alpha'),b=await ingest('beta');
  await learning.reviewKnowledge(org,checker,a.id,'REVIEW','Independent fixture review');
  await learning.reviewKnowledge(org,checker,b.id,'REVIEW','Independent fixture review');
  const edge=await learning.proposeKnowledgeRelation(org,admin,{fromDocumentId:a.id,toDocumentId:b.id,relationType:'REPORTS_CONFLICT',note:'The fixtures disagree on the schedule'});
  await learning.reviewKnowledgeRelation(org,checker,edge.edgeId,'APPROVE','Independent review confirms the conflict');
  const p=await y5.conflictResolve(admin,edge.edgeId,{outcome:'KEEP_FROM',reason:'Source alpha is the current label text'});
  expect(p.status).toBe('PENDING_INDEPENDENT_DECISION');
  await expect(y5.conflictDecide(admin,edge.edgeId,{decision:'APPROVED',reason:'Approving my own proposal'})).rejects.toThrow();
  await expect(y5.conflictDecide(foreign,edge.edgeId,{decision:'APPROVED',reason:'Cross tenant decision attempt'})).rejects.toThrow();
  const d=await y5.conflictDecide(checker,edge.edgeId,{decision:'APPROVED',reason:'Confirmed alpha is authoritative'});
  expect(d).toMatchObject({decision:'APPROVED',outcome:'KEEP_FROM',impact:{replacedDocumentId:b.id}});
  expect((await tx(t=>t.knowledgeDocument.findFirstOrThrow({where:{id:b.id}}))).status).toBe('REVOKED');
  expect((await tx(t=>t.knowledgeDocument.findFirstOrThrow({where:{id:a.id}}))).status).toBe('REVIEWED');
  expect((await tx(t=>t.knowledgeRelation.findFirstOrThrow({where:{id:edge.edgeId}}))).status).toBe('REVOKED'); // the hold is lifted
  expect(await tx(t=>t.auditEvent.count({where:{organizationId:org,objectId:edge.edgeId,action:{startsWith:'X1_KNOWLEDGE_CONFLICT_RESOLUTION'}}}))+
   await tx(t=>t.auditEvent.count({where:{organizationId:org,objectId:edge.edgeId,action:{contains:'KNOWLEDGE_CONFLICT_RESOL'}}}))).toBeGreaterThanOrEqual(2);
 });
});
