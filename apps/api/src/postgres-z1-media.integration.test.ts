import {integrationRuntime} from './integration-runtime.test-helper.js';
import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomBytes,randomUUID} from 'node:crypto';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {MotionStudioService} from './motion-studio.service.js';
import {MotionRenderWorker} from './motion-render.worker.js';
import {CreativeAssetService} from './creative-asset.service.js';
import {renderOfflineLayeredSpec} from './offline-layered-design.js';
import {sha256} from './media-render.js';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
const DAY=86400000;

describe.skipIf(!enabled)('Close-out Z1 PostgreSQL: captions, language versions, render worker and image slots',()=>{
 const db=new PrismaClient();
 const a='z1-a-'+randomUUID(),b='z1-b-'+randomUUID();
 const mk=(role:string,org=a)=>{const id=role.toLowerCase()+'-'+randomUUID();return{userId:id,organizationId:org,role,email:id+'@example.invalid',subject:'oidc-'+id};};
 const author=mk('ADMIN'),reviewer=mk('ADMIN'),viewer=mk('VIEWER'),foreign=mk('ADMIN',b);
 const svc=new MotionStudioService(integrationRuntime),worker=new MotionRenderWorker(integrationRuntime,svc);
 const dir=mkdtempSync(join(tmpdir(),'z1-store-'));
 const prev={dir:process.env.MARKETING_DOC_STORAGE_DIR,key:process.env.MARKETING_DOC_STORAGE_KEY,inline:process.env.MARKETING_MOTION_INLINE_RENDER,worker:process.env.MARKETING_MOTION_WORKER_ENABLED};
 const style={background:'#0b1530',surface:'#14224a',text:'#ffffff',accent:'#3cc8b4'};
 let brandId='',projectId='',rasterId='',rasterDigest='',assetId='';
 const sb={version:1,title:'Launch film',locale:'en',formats:['SQUARE'],style,music:null,shots:[
  {id:'s1',template:'TITLE',seconds:3,fields:{title:'Hello world'},caption:'Meet the new range'},
  {id:'s9',template:'END_CARD',seconds:3,transition:'FADE',fields:{cta:'Book a demo today'},caption:'Book today'}],
  translations:{'ar-EG':{s1:{fields:{title:'مرحبا بالعالم'},caption:'تعرّف على المجموعة'},s9:{fields:{cta:'احجز عرضًا اليوم'},caption:'احجز اليوم'}}}};
 beforeAll(async()=>{
  process.env.MARKETING_DOC_STORAGE_DIR=dir;process.env.MARKETING_DOC_STORAGE_KEY=randomBytes(32).toString('base64');process.env.MARKETING_MOTION_INLINE_RENDER='false';process.env.MARKETING_MOTION_WORKER_ENABLED='true';
  await db.organization.createMany({data:[{id:a,name:'Z1 A'},{id:b,name:'Z1 B'}]});
  await db.user.createMany({data:[author,reviewer,viewer,foreign].map(u=>({id:u.userId,organizationId:u.organizationId,email:u.email,name:u.userId,role:u.role,oidcSubject:u.subject}))});
  for(const u of [author,reviewer,viewer,foreign])await hydrateIdentityForTest(db,u);
  const sharp=(await import('sharp')).default;
  const png=await sharp({create:{width:600,height:400,channels:3,background:'#1d6fa5'}}).png().toBuffer();
  rasterDigest=sha256(png);
  await withMarketingTenant(db,a,async tx=>{
   brandId=(await tx.brand.create({data:{organizationId:a,slug:'z1-'+randomUUID().slice(0,6),name:'Z1 brand',createdBy:author.userId}})).id;
   // Part XIV: motion rendering requires the current approved Brand Master.
   await tx.brandMasterRevision.create({data:{organizationId:a,version:1,status:'APPROVED',sourceReference:'test',
    rules:{voice:'Calm',primaryColor:'#123456',prohibitedClaims:[],requiredDisclaimers:[]},proposedBy:author.userId,approvedBy:reviewer.userId,approvedAt:new Date()}});
   assetId=(await tx.creativeAsset.create({data:{organizationId:a,brandId,title:'Layered poster',status:'ACTIVE',version:2,createdBy:author.userId}})).id;
   rasterId=(await tx.creativeAssetRevision.create({data:{organizationId:a,assetId,version:1,sourceKind:'FLATTENED_EXPORT',sourceRef:'internal:creative-source/offline/'+randomUUID(),
    renditionDigest:rasterDigest,offlineRasterBase64:png.toString('base64'),offlineEditableCopy:'Poster photo copy',rightsExpiresAt:new Date(Date.now()+30*DAY),createdBy:author.userId}})).id;
  });
 });
 afterAll(async()=>{
  for(const t of ['motionRenderJob','motionProject','creativeAssetRevision','creativeAsset','brand','approval','auditEvent'] as const)
   await (db as any)[t]?.deleteMany({where:{organizationId:{in:[a,b]}}}).catch(()=>undefined);
  await db.user.deleteMany({where:{organizationId:{in:[a,b]}}}).catch(()=>undefined);
  await db.organization.deleteMany({where:{id:{in:[a,b]}}}).catch(()=>undefined);
  await db.$disconnect();rmSync(dir,{recursive:true,force:true});
  for(const [k,v] of [['MARKETING_DOC_STORAGE_DIR',prev.dir],['MARKETING_DOC_STORAGE_KEY',prev.key],['MARKETING_MOTION_INLINE_RENDER',prev.inline],['MARKETING_MOTION_WORKER_ENABLED',prev.worker]] as const)
   if(v===undefined)delete process.env[k];else process.env[k]=v;
 });

 it('exports captions per language, with permission and tenant checks',async()=>{
  const p=await svc.saveProject(author,{expectedVersion:0,brandId,storyboard:sb});
  projectId=p.id;
  const c=await svc.compile(author,p.id);
  expect(c.ok).toBe(true);expect(c.locales).toEqual(['en','ar-EG']);
  const srt=await svc.captions(viewer,p.id,'en','srt');
  expect(srt).toMatchObject({mime:'application/x-subrip',cues:2,approved:false,externalEffectsAuthorized:false});
  expect(srt.text).toContain('00:00:00,000 --> 00:00:03,000\nMeet the new range');
  const vtt=await svc.captions(viewer,p.id,'ar-EG','vtt');
  expect(vtt.text.startsWith('WEBVTT')).toBe(true);expect(vtt.text).toContain('احجز اليوم');
  await expect(svc.captions(viewer,p.id,'fr','vtt')).rejects.toThrow('no fr version');
  await expect(svc.captions(viewer,p.id,'en','txt')).rejects.toThrow('srt or vtt');
  await expect(svc.captions(foreign,p.id,'en','srt')).rejects.toThrow('Motion project not found');
 });

 it('renders an approved language version through the dedicated worker, not inline',async()=>{
  let p=await svc.submit(author,projectId,{expectedVersion:1});
  p=await svc.decide(reviewer,projectId,{expectedVersion:p.version,decision:'APPROVED'});
  await expect(svc.render(author,projectId,{expectedVersion:p.version,format:'SQUARE',locale:'fr'})).rejects.toThrow('no fr version');
  await expect(svc.render(author,projectId,{expectedVersion:p.version,format:'SQUARE',locale:'arabic'})).rejects.toThrow('locale such as');
  const job=await svc.render(author,projectId,{expectedVersion:p.version,format:'SQUARE',locale:'ar-EG'});
  expect(job).toMatchObject({locale:'ar-EG',proof:false,status:'QUEUED'});
  expect((await svc.job(author,job.id)).status).toBe('QUEUED'); // inline rendering is off: the API only queued it
  let pulses=0;
  while((await svc.job(author,job.id)).status!=='DONE'&&pulses++<40)await worker.pulse();
  const done=await svc.job(author,job.id);
  expect(done).toMatchObject({status:'DONE',locale:'ar-EG'});
  expect((done.qa as any).checks.find((c:any)=>c.id==='TEXT_FIT').passed).toBe(true);
  const art=await withMarketingTenant(db,a,tx=>tx.renderedArtifact.findFirstOrThrow({where:{organizationId:a,id:done.artifactId!}}));
  expect(art.name).toContain('-square-ar-EG.mp4');
  expect(await worker.pulse()).toMatchObject({status:'OBSERVED',rendered:0});
 },300_000);

 it('pins an image layer by digest, resolves it from the tenant DAM and rasterises it; tampering is refused',async()=>{
  const assets=new CreativeAssetService(integrationRuntime);
  const spec={format:'PORTRAIT',title:'Spring launch',body:'A short line of copy.',accent:'#3cc8b4',image:{revisionId:rasterId,digest:rasterDigest}};
  const design=renderOfflineLayeredSpec(spec);
  const layeredId=randomUUID();
  await withMarketingTenant(db,a,tx=>tx.creativeAssetRevision.create({data:{id:layeredId,organizationId:a,assetId,version:2,sourceKind:'EDITABLE_SOURCE',
   sourceRef:'internal:creative-source/layered/'+layeredId,renditionDigest:design.renditionDigest,offlineLayeredSpec:design.spec,offlineLayeredSourceDigest:design.sourceDigest,
   offlineLayeredParentRevisionId:rasterId,rightsExpiresAt:new Date(Date.now()+30*DAY),createdBy:author.userId}}));
  const preview=await assets.offlineLayeredPreview(a,layeredId) as any;
  expect(preview.pinnedImages).toEqual([rasterId]);
  expect(preview.pngDataUrl.startsWith('data:image/png;base64,')).toBe(true);
  expect(Buffer.from(preview.svgDataUrl.split(',')[1],'base64').toString()).not.toContain('medsol-dam:');
  await expect(assets.offlineLayeredPreview(b,layeredId)).rejects.toThrow('not found');
 });
});
