import {integrationRuntime} from './integration-runtime.test-helper.js';
import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {execFileSync} from 'node:child_process';
/** The two video tests here need ffmpeg; the suite skips them rather than failing the job when it is absent. */
const hasFfmpeg=(()=>{try{execFileSync('ffmpeg',['-version']);return true;}catch{return false;}})();
import {randomBytes,randomUUID} from 'node:crypto';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {MotionStudioService} from './motion-studio.service.js';
import {Y6RenderingService} from './y6-rendering.service.js';
import {X3CreativeOperations} from './x3-creative-operations.js';
import {sha256} from './media-render.js';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
const DAY=86400000;

describe.skipIf(!enabled)('Close-out M1 PostgreSQL: Motion Studio governance and offline rendering',()=>{
 const db=new PrismaClient();
 const a='m1-a-'+randomUUID(),b='m1-b-'+randomUUID();
 const mk=(role:string,org=a)=>{const id=role.toLowerCase()+'-'+randomUUID();return{userId:id,organizationId:org,role,email:id+'@example.invalid',subject:'oidc-'+id};};
 const author=mk('ADMIN'),reviewer=mk('ADMIN'),viewer=mk('VIEWER'),foreign=mk('ADMIN',b);
 const svc=new MotionStudioService(integrationRuntime),files=new Y6RenderingService(integrationRuntime);
 const dir=mkdtempSync(join(tmpdir(),'m1-store-'));
 const prev={dir:process.env.MARKETING_DOC_STORAGE_DIR,key:process.env.MARKETING_DOC_STORAGE_KEY,inline:process.env.MARKETING_MOTION_INLINE_RENDER,worker:process.env.MARKETING_MOTION_WORKER_ENABLED};
 const style={background:'#0b1530',surface:'#14224a',text:'#ffffff',accent:'#3cc8b4'};
 let brandId='',imageId='',rightsId='',expiredRightsId='';
 const audits=(action:string)=>withMarketingTenant(db,a,tx=>tx.auditEvent.count({where:{organizationId:a,action}}));
 const board=(shots:unknown[],music:unknown=null)=>({version:1,title:'Launch film',locale:'en',formats:['SQUARE'],style,music,shots});
 const end={id:'end',template:'END_CARD',seconds:2.5,transition:'FADE',fields:{cta:'Book a demo today'}};
 beforeAll(async()=>{
  process.env.MARKETING_DOC_STORAGE_DIR=dir;process.env.MARKETING_DOC_STORAGE_KEY=randomBytes(32).toString('base64');process.env.MARKETING_MOTION_INLINE_RENDER='false';process.env.MARKETING_MOTION_WORKER_ENABLED='true';
  await db.organization.createMany({data:[{id:a,name:'M1 A'},{id:b,name:'M1 B'}]});
  await db.user.createMany({data:[author,reviewer,viewer,foreign].map(u=>({id:u.userId,organizationId:u.organizationId,email:u.email,name:u.userId,role:u.role,oidcSubject:u.subject}))});
  for(const u of [author,reviewer,viewer,foreign])await hydrateIdentityForTest(db,u);
  const sharp=(await import('sharp')).default;
  const png=await sharp({create:{width:600,height:600,channels:3,background:'#e8eef7'}}).png().toBuffer();
  await withMarketingTenant(db,a,async tx=>{
   brandId=(await tx.brand.create({data:{organizationId:a,slug:'m1-'+randomUUID().slice(0,6),name:'Motion brand',createdBy:author.userId}})).id;
   const asset=await tx.creativeAsset.create({data:{organizationId:a,brandId,title:'Product shot',status:'ACTIVE',version:1,createdBy:author.userId}});
   imageId=(await tx.creativeAssetRevision.create({data:{organizationId:a,assetId:asset.id,version:1,sourceKind:'FLATTENED_EXPORT',sourceRef:'internal:creative-source/offline/'+randomUUID(),
    renditionDigest:sha256(png),offlineRasterBase64:png.toString('base64'),offlineEditableCopy:'Product shot copy',rightsExpiresAt:new Date(Date.now()+30*DAY),createdBy:author.userId}})).id;
   rightsId=(await tx.creativeRightsRecord.create({data:{organizationId:a,kind:'MUSIC',title:'Library track licence',sourceRef:'licence-001',creator:'Composer',status:'GRANTED',
    expiresAt:new Date(Date.now()+20*DAY),createdBy:author.userId}})).id;
   expiredRightsId=(await tx.creativeRightsRecord.create({data:{organizationId:a,kind:'TESTIMONIAL',title:'Old consent',sourceRef:'consent-0',creator:'Customer',status:'GRANTED',
    expiresAt:new Date(Date.now()-DAY),createdBy:author.userId}})).id;
  });
 });
 afterAll(async()=>{
  for(const t of ['creativeEditProposal','motionRenderJob','motionProject','creativeRightsRecord','creativeAssetRevision','creativeAsset','brand','approval','auditEvent'] as const)
   await (db as any)[t]?.deleteMany({where:{organizationId:{in:[a,b]}}}).catch(()=>undefined);
  // MotionAudioTrack and RenderedArtifact rows are immutable (read/insert policies only): they and their organization stay behind.
  await db.user.deleteMany({where:{organizationId:{in:[a,b]}}}).catch(()=>undefined);
  await db.organization.deleteMany({where:{id:{in:[a,b]}}}).catch(()=>undefined);
  await db.$disconnect();rmSync(dir,{recursive:true,force:true});
  for(const [k,v] of [['MARKETING_DOC_STORAGE_DIR',prev.dir],['MARKETING_DOC_STORAGE_KEY',prev.key],['MARKETING_MOTION_INLINE_RENDER',prev.inline],['MARKETING_MOTION_WORKER_ENABLED',prev.worker]] as const)
   if(v===undefined)delete process.env[k];else process.env[k]=v;
 });

 it('saves storyboards with version fencing, tenant isolation and audit',async()=>{
  const sb=board([{id:'t',template:'TITLE',seconds:2.5,fields:{title:'Hello motion'}},end]);
  await expect(svc.saveProject(viewer,{expectedVersion:0,brandId,storyboard:sb})).rejects.toThrow('Marketing permission denied: creative:edit');
  await expect(svc.saveProject(foreign,{expectedVersion:0,brandId,storyboard:sb})).rejects.toThrow('Active brand not found');
  await expect(svc.saveProject(author,{expectedVersion:0,brandId,storyboard:sb,organizationId:b})).rejects.toThrow('Unknown field(s) organizationId');
  const p=await svc.saveProject(author,{expectedVersion:0,brandId,storyboard:sb});
  expect(p).toMatchObject({status:'DRAFT',version:1,externalEffectsAuthorized:false});
  await expect(svc.saveProject(author,{id:p.id,expectedVersion:5,brandId,storyboard:sb})).rejects.toThrow('changed since you opened it');
  await expect(svc.compile(foreign,p.id)).rejects.toThrow('Motion project not found');
  const ov=await svc.overview(viewer);
  expect(ov.projects.map(x=>x.id)).toContain(p.id);
  expect(ov.templates.length).toBe(8);
  expect((await svc.overview(foreign)).projects).toHaveLength(0);
  expect(await audits('MOTION_PROJECT_SAVED')).toBeGreaterThanOrEqual(1);
 });

 it('resolves references: images, testimonial consent and licensed music',async()=>{
  const sb=board([{id:'h',template:'PRODUCT_HERO',seconds:3,fields:{image:'missing-image-ref',headline:'Meet it'}},
   {id:'q',template:'QUOTE',seconds:4,fields:{quote:'It changed my day',attribution:'A customer',rights:expiredRightsId}},end]);
  const p=await svc.saveProject(author,{expectedVersion:0,brandId,storyboard:sb});
  const c=await svc.compile(author,p.id);
  expect(c.ok).toBe(false);
  expect(c.issues.map(i=>i.code)).toEqual(expect.arrayContaining(['IMAGE_NOT_FOUND','QUOTE_CONSENT']));
  await expect(svc.submit(author,p.id,{expectedVersion:1})).rejects.toThrow('Fix the storyboard first');
 });

 it.skipIf(!hasFfmpeg)('refuses unlicensed or fake audio and stores licensed music encrypted',async()=>{
  const wav=join(dir,'tone.wav');
  execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','lavfi','-i','sine=frequency=440:duration=12','-ac','2','-ar','44100',wav]);
  const base64=readFileSync(wav).toString('base64');
  await expect(svc.uploadTrack(author,{rightsRecordId:expiredRightsId,name:'Tone',mime:'audio/wav',base64})).rejects.toThrow('current granted rights record');
  await expect(svc.uploadTrack(author,{rightsRecordId:rightsId,name:'Tone',mime:'audio/wav',base64:Buffer.from('not audio at all').toString('base64')})).rejects.toThrow('does not look like');
  await expect(svc.uploadTrack(author,{rightsRecordId:rightsId,name:'Tone',mime:'video/mp4',base64})).rejects.toThrow('mime must be one of');
  const t=await svc.uploadTrack(author,{rightsRecordId:rightsId,name:'Tone',mime:'audio/wav',base64});
  expect(t).toMatchObject({mime:'audio/wav',externalEffectsAuthorized:false});
  expect(t.durationSeconds).toBeCloseTo(12,0);
  expect(t).not.toHaveProperty('storageKey');
  expect(await audits('MOTION_TRACK_UPLOADED')).toBe(1);
 });

 it('runs maker-checker review, renders proof and final, and files the final as a new DAM revision',async()=>{
  const track=(await svc.overview(author)).tracks[0]!;
  const sb=board([{id:'t',template:'TITLE',seconds:2.5,fields:{title:'Hello motion'}},
   {id:'h',template:'PRODUCT_TURN',seconds:3,transition:'SLIDE',fields:{image:imageId,headline:'Meet it'}},end],{trackId:track.id,bpm:120,offsetSeconds:1});
  let p=await svc.saveProject(author,{expectedVersion:0,brandId,storyboard:sb});
  expect((await svc.compile(author,p.id)).ok).toBe(true);
  await expect(svc.render(author,p.id,{expectedVersion:1,format:'SQUARE',proof:false})).rejects.toThrow('Only an approved storyboard');
  await expect(svc.render(author,p.id,{expectedVersion:1,format:'PORTRAIT'})).rejects.toThrow('not set up for');
  await expect(svc.submit(reviewer,p.id,{expectedVersion:1})).rejects.toThrow('project author submits');
  p=await svc.submit(author,p.id,{expectedVersion:1});
  expect(p.status).toBe('IN_REVIEW');
  await expect(svc.saveProject(author,{id:p.id,expectedVersion:p.version,brandId,storyboard:sb})).rejects.toThrow('in review');
  await expect(svc.decide(viewer,p.id,{expectedVersion:p.version,decision:'APPROVED'})).rejects.toThrow('Marketing permission denied: creative:approve');
  await expect(svc.decide(author,p.id,{expectedVersion:p.version,decision:'APPROVED'})).rejects.toThrow();
  p=await svc.decide(reviewer,p.id,{expectedVersion:p.version,decision:'APPROVED',rationale:'On brand'});
  expect(p.status).toBe('APPROVED');

  // Part XIV: rendering requires the current approved Brand Master.
  await expect(svc.render(author,p.id,{expectedVersion:p.version,format:'SQUARE',proof:true})).rejects.toThrow('Current approved Brand Master version required');
  await withMarketingTenant(db,a,tx=>tx.brandMasterRevision.create({data:{organizationId:a,version:1,status:'APPROVED',sourceReference:'test',
   rules:{voice:'Calm',primaryColor:'#123456',prohibitedClaims:[],requiredDisclaimers:[]},proposedBy:author.userId,approvedBy:reviewer.userId,approvedAt:new Date()}}));
  const proofJob=await svc.render(author,p.id,{expectedVersion:p.version,format:'SQUARE',proof:true});
  await svc.runJob(a,proofJob.id);
  const proof=await svc.job(author,proofJob.id);
  expect(proof).toMatchObject({status:'DONE',proof:true,revisionId:null});
  const finalJob=await svc.render(author,p.id,{expectedVersion:p.version,format:'SQUARE'});
  expect(finalJob.proof).toBe(false);
  await svc.runJob(a,finalJob.id);
  await svc.runJob(a,finalJob.id); // already done: the lease claim makes a second run a no-op
  const done=await svc.job(author,finalJob.id);
  expect(done).toMatchObject({status:'DONE',proof:false});
  expect((done.qa as any).checks.map((c:any)=>c.id)).toEqual(['SIZE','DURATION','BLACK_FRAMES','AUDIO','TEXT_FIT','LOUDNESS']);
  expect((done.qa as any).passed).toBe(true);
  await expect(svc.job(foreign,finalJob.id)).rejects.toThrow('Render job not found');

  const file=await files.download(author,done.artifactId!);
  const mp4=Buffer.from(file.base64,'base64');
  expect(sha256(mp4)).toBe((done.qa as any).digest);
  expect(mp4.subarray(4,8).toString('latin1')).toBe('ftyp');
  const art=await withMarketingTenant(db,a,tx=>tx.renderedArtifact.findFirstOrThrow({where:{organizationId:a,id:done.artifactId!}}));
  expect(art).toMatchObject({kind:'VIDEO',sourceType:'MotionProject',outputRevisionId:done.revisionId,proof:false});
  expect(readFileSync(join(dir,'rendered',art.storageKey)).includes(mp4.subarray(0,64))).toBe(false);
  await expect(files.download(foreign,done.artifactId!)).rejects.toThrow('Rendered file not found');
  const rev=await withMarketingTenant(db,a,tx=>tx.creativeAssetRevision.findFirstOrThrow({where:{organizationId:a,id:done.revisionId!}}));
  expect(rev).toMatchObject({sourceKind:'VIDEO_RENDER',sourceRef:'internal:motion-render/'+finalJob.id,renditionDigest:(done.qa as any).digest});
  expect(rev.rightsExpiresAt.getTime()).toBeLessThanOrEqual(Date.now()+21*DAY);
  expect(await audits('MOTION_RENDERED')).toBe(2);

  // The final video goes through the existing media-edit flow: a trim becomes another VIDEO_RENDER revision (music kept).
  const x3=new X3CreativeOperations(integrationRuntime);
  const prop=await x3.proposeEdit(author,{revisionId:rev.id,expectedAssetVersion:rev.version,recipe:{kind:'VIDEO',preset:'SQUARE',trimStartMs:500,trimEndMs:4500}});
  const trimmed=await files.renderMedia(author,prop.id,{expectedVersion:prop.version});
  expect(trimmed).toMatchObject({version:rev.version+1,approvalRequired:true,artifact:{kind:'VIDEO',mime:'video/mp4'}});
  const tRev=await withMarketingTenant(db,a,tx=>tx.creativeAssetRevision.findFirstOrThrow({where:{organizationId:a,id:trimmed.revisionId}}));
  expect(tRev).toMatchObject({sourceKind:'VIDEO_RENDER',offlineRasterBase64:null});
  const clip=Buffer.from((await files.download(author,trimmed.artifact.id)).base64,'base64');
  const tmp=join(dir,'clip.mp4');writeFileSync(tmp,clip);
  const streams=execFileSync('ffprobe',['-v','error','-show_entries','stream=codec_type','-of','csv=p=0',tmp]).toString();
  expect(streams).toContain('audio');

  // Editing an approved storyboard returns it to draft; the queued final render is then refused.
  const stale=await svc.render(author,p.id,{expectedVersion:p.version,format:'SQUARE'});
  await svc.saveProject(author,{id:p.id,expectedVersion:p.version,brandId,storyboard:{...sb,title:'Launch film v2'}});
  await expect(svc.runJob(a,stale.id)).rejects.toThrow('storyboard changed');
  expect((await svc.job(author,stale.id)).status).toBe('FAILED');
 },300_000);
});
