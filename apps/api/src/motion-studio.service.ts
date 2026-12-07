import {exactBody as exact} from './validation.js';
import {BadRequestException,ConflictException,ForbiddenException,Injectable,Logger,NotFoundException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import type {PermissionId} from '@medsol/contracts';
import {isIndustryId,requiredClaimsReview} from '@medsol/contracts';
import {execFile} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {promisify} from 'node:util';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {holdsFine} from './effective-permissions.js';
import {effectiveSettingsInTransaction} from './settings.service.js';
import {createGovernedApproval,decideGovernedApproval} from './approval.service.js';
import {evaluateRegulatedContent} from './k6.service.js';
import {gateRefusal} from './regulated-release-gate.js';
import {FORMATS,TEMPLATES,captionCues,compileStoryboard,localize,parseStoryboard,toSrt,toVtt,type FormatId,type Storyboard} from './motion-storyboard.js';
import {renderMotion} from './motion-render.js';
import {sha256} from './media-render.js';
import {load,store} from './y6-rendering.service.js';
import {rightsClearance} from './rights-clearance.js';

const run=promisify(execFile);
const offline={externalEffectsAuthorized:false as const,publishedAnywhere:false as const};
const json=(v:unknown)=>v as Prisma.InputJsonValue;
const AUDIO_MIME=['audio/mpeg','audio/wav','audio/x-wav','audio/mp4','audio/aac'] as const;
const MAX_AUDIO_BYTES=10_000_000;
const DAY=86400000;

function need(a:VerifiedIdentity,p:PermissionId){if(!holdsFine(a,p))throw new ForbiddenException('Marketing permission denied: '+p);}
const idOf=(v:unknown)=>{if(typeof v!=='string'||!/^[A-Za-z0-9_-]{3,160}$/.test(v))throw new BadRequestException('Invalid id');return v;};
const ver=(v:unknown,min=0)=>{if(!Number.isSafeInteger(v)||(v as number)<min)throw new BadRequestException('expectedVersion must be a whole number');return v as number;};
const digestOf=(sb:Storyboard,brandId:string)=>sha256(Buffer.from(JSON.stringify(['motion-storyboard-v1',brandId,sb])));
async function regulatedTenant(tx:Prisma.TransactionClient,org:string){
 const s=await effectiveSettingsInTransaction(tx,org);
 const packs=Array.isArray(s['org.industryPacks'])?s['org.industryPacks'].filter(isIndustryId):[];
 return requiredClaimsReview(packs).level==='REGULATED';
}
/** Audio container signatures we accept; everything else is refused before ffprobe. */
function audioSignature(b:Buffer,mime:string){
 if(mime==='audio/mpeg')return b.subarray(0,3).toString('latin1')==='ID3'||(b[0]===0xff&&((b[1]??0)&0xe0)===0xe0);
 if(mime==='audio/wav'||mime==='audio/x-wav')return b.subarray(0,4).toString('latin1')==='RIFF'&&b.subarray(8,12).toString('latin1')==='WAVE';
 if(mime==='audio/mp4')return b.subarray(4,8).toString('latin1')==='ftyp';
 return b[0]===0xff&&((b[1]??0)&0xf6)===0xf0;
}

/**
 * Close-out M1: the in-house Motion Studio (E42 video, E11 multiformat, WF19 brief to creative).
 * Storyboards are data; the reviewed template library and runtime render them offline. Every
 * final video is a new DAM revision (VIDEO_RENDER) that needs its own approval before use;
 * music must carry a granted rights record; regulated tenants re-check all on-screen text.
 */
/** Video rendering needs the motion render worker (MARKETING_MOTION_WORKER_ENABLED=true). API replicas whose worker runs
 * in a separate process set MARKETING_MOTION_RENDER_AVAILABLE=true. Otherwise jobs would queue forever, so requests are refused. */
/** Part XIV: rendering requires the current approved Brand Master (same rule as creative-asset.service). */
export const BRAND_MASTER_REQUIRED='Current approved Brand Master version required';
async function currentBrandMaster(tx:Prisma.TransactionClient,org:string){
 const m=await tx.brandMasterRevision.findFirst({where:{organizationId:org,status:'APPROVED'},orderBy:{version:'desc'},select:{version:true}});
 if(!m)throw new ConflictException(BRAND_MASTER_REQUIRED);
 return m.version;
}
export const MOTION_RENDER_DISABLED='Video rendering is not enabled on this server';
export const motionRenderingEnabled=(env:Readonly<Record<string,string|undefined>>)=>
 env.MARKETING_MOTION_WORKER_ENABLED==='true'||env.MARKETING_MOTION_RENDER_AVAILABLE==='true';
@Injectable()
export class MotionStudioService{
 private readonly log=new Logger('MotionStudio');
 constructor(private readonly db:PrismaService){}

 async overview(a:VerifiedIdentity){
  need(a,'creative:view');
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   const projects=await tx.motionProject.findMany({where:{organizationId:org},orderBy:{updatedAt:'desc'},take:100});
   const jobs=await tx.motionRenderJob.findMany({where:{organizationId:org},orderBy:{createdAt:'desc'},take:100});
   const tracks=await tx.motionAudioTrack.findMany({where:{organizationId:org},orderBy:{createdAt:'desc'},take:100,
    select:{id:true,name:true,mime:true,size:true,durationSeconds:true,rightsRecordId:true,createdAt:true}});
   const brands=await tx.brand.findMany({where:{organizationId:org,status:'ACTIVE'},select:{id:true,name:true},take:200});
   const now=new Date();
   const images=(await tx.creativeAssetRevision.findMany({where:{organizationId:org,offlineRasterBase64:{not:null},rightsExpiresAt:{gt:now},asset:{status:'ACTIVE'}},
    orderBy:{createdAt:'desc'},take:100,select:{id:true,version:true,asset:{select:{title:true}}}})).map(r=>({id:r.id,label:r.asset.title+' v'+r.version}));
   const rights=(await tx.creativeRightsRecord.findMany({where:{organizationId:org,status:'GRANTED',expiresAt:{gt:now}},orderBy:{updatedAt:'desc'},take:100,
    select:{id:true,kind:true,title:true,expiresAt:true}}));
   return{projects,jobs,tracks,brands,images,rights,templates:TEMPLATES,formats:Object.entries(FORMATS).map(([id,f])=>({id,...f})),...offline};
  });
 }

 async saveProject(a:VerifiedIdentity,raw:unknown){
  need(a,'creative:edit');
  const b=exact(raw,['expectedVersion','brandId','storyboard'],['id']),org=a.organizationId,expected=ver(b.expectedVersion),brandId=idOf(b.brandId);
  const sb=parseStoryboard(b.storyboard),digest=digestOf(sb,brandId);
  return withMarketingTenant(this.db,org,async tx=>{
   if(!await tx.brand.findFirst({where:{organizationId:org,id:brandId,status:'ACTIVE'},select:{id:true}}))throw new NotFoundException('Active brand not found');
   let row;
   if(b.id===undefined){
    if(expected!==0)throw new ConflictException('New projects use expectedVersion 0');
    row=await tx.motionProject.create({data:{organizationId:org,brandId,title:sb.title,storyboard:json(sb),storyboardDigest:digest,createdBy:a.userId}});
   }else{
    const prior=await tx.motionProject.findFirst({where:{organizationId:org,id:idOf(b.id)}});
    if(!prior)throw new NotFoundException('Motion project not found');
    if(prior.status==='IN_REVIEW')throw new ConflictException('The project is in review; wait for the decision before editing');
    // Editing an approved storyboard voids that approval (the digest changes) and returns it to draft.
    const changed=await tx.motionProject.updateMany({where:{organizationId:org,id:prior.id,version:expected},
     data:{brandId,title:sb.title,storyboard:json(sb),storyboardDigest:digest,status:'DRAFT',approvalId:null,version:{increment:1}}});
    if(changed.count!==1)throw new ConflictException('Project changed since you opened it; reload');
    row=await tx.motionProject.findFirstOrThrow({where:{organizationId:org,id:prior.id}});
   }
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:a.userId,action:'MOTION_PROJECT_SAVED',objectType:'MotionProject',objectId:row.id,
    correlationId:row.id,after:json({version:row.version,digest,shots:sb.shots.length})}});
   return{...row,...offline};
  });
 }

 /** Storyboard rules plus every reference resolved in the tenant (images, testimonial consent, music rights). */
 async compile(a:VerifiedIdentity,id:unknown){
  need(a,'creative:view');
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   const p=await tx.motionProject.findFirst({where:{organizationId:org,id:idOf(id)}});
   if(!p)throw new NotFoundException('Motion project not found');
   return{projectId:p.id,version:p.version,...await this.check(tx,org,p.storyboard as Storyboard),...offline};
  });
 }
 private async check(tx:Prisma.TransactionClient,org:string,sb:Storyboard){
  const now=new Date();
  const track=sb.music?await tx.motionAudioTrack.findFirst({where:{organizationId:org,id:sb.music.trackId}}):null;
  const report=compileStoryboard(sb,track?.durationSeconds??null);
  const err=(code:string,detail:string)=>report.issues.push({code,detail,severity:'ERROR'});
  for(const ref of report.refs.images){
   const r=await tx.creativeAssetRevision.findFirst({where:{organizationId:org,id:ref},select:{offlineRasterBase64:true,rightsExpiresAt:true,asset:{select:{status:true}}}});
   if(!r||r.asset.status!=='ACTIVE')err('IMAGE_NOT_FOUND','Image '+ref+' is not an active asset revision');
   else if(!r.offlineRasterBase64)err('IMAGE_NOT_RASTER','Image '+ref+' has no stored picture');
   else if(r.rightsExpiresAt<=now)err('IMAGE_RIGHTS_EXPIRED','Image '+ref+' rights have expired');
  }
  for(const ref of report.refs.rights){
   const r=await tx.creativeRightsRecord.findFirst({where:{organizationId:org,id:ref},select:{status:true,expiresAt:true}});
   if(!r||r.status!=='GRANTED'||!r.expiresAt||r.expiresAt<=now)err('QUOTE_CONSENT','Testimonial consent '+ref+' is not a current granted rights record');
  }
  if(sb.music){
   if(!track)err('MUSIC_NOT_FOUND','Music track not found');
   else{
    const r=await tx.creativeRightsRecord.findFirst({where:{organizationId:org,id:track.rightsRecordId},select:{status:true,expiresAt:true}});
    if(!r||r.status!=='GRANTED'||!r.expiresAt||r.expiresAt<=now)err('MUSIC_RIGHTS','The music licence is not a current granted rights record');
   }
  }
  // Close-out Z3: images and testimonial consent must also be clear in the asset-wide rights ledger.
  const rc=await rightsClearance(tx,org,{assetRevisionIds:report.refs.images.filter(ref=>!report.issues.some(i=>i.code==='IMAGE_NOT_FOUND'&&i.detail.includes(ref)))});
  for(const reason of rc.reasons)err('RIGHTS_NOT_CLEAR',reason);
  return{...report,ok:!report.issues.some(i=>i.severity==='ERROR'),track:track?{id:track.id,name:track.name,durationSeconds:track.durationSeconds}:null};
 }

 async submit(a:VerifiedIdentity,id:unknown,raw:unknown){
  need(a,'creative:edit');
  const b=exact(raw,['expectedVersion']),org=a.organizationId,expected=ver(b.expectedVersion,1);
  return withMarketingTenant(this.db,org,async tx=>{
   const p=await tx.motionProject.findFirst({where:{organizationId:org,id:idOf(id)}});
   if(!p)throw new NotFoundException('Motion project not found');
   if(p.version!==expected)throw new ConflictException('Project changed since you opened it; reload');
   if(p.status!=='DRAFT')throw new ConflictException('Only a draft can be submitted');
   if(p.createdBy!==a.userId)throw new ForbiddenException('The project author submits it for review');
   const c=await this.check(tx,org,p.storyboard as Storyboard);
   if(!c.ok)throw new ConflictException('Fix the storyboard first: '+c.issues.filter(i=>i.severity==='ERROR').map(i=>i.detail).join('; '));
   const approval=await createGovernedApproval(tx,{organizationId:org,objectType:'MotionProject',objectId:p.id,scopeDigest:p.storyboardDigest,requestedBy:a.userId,
    requiredAuthority:'CREATIVE_REVIEW',riskLevel:'R2',scope:{version:p.version+1,digest:p.storyboardDigest}});
   await tx.motionProject.update({where:{id:p.id},data:{status:'IN_REVIEW',approvalId:approval.id,version:{increment:1}}});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:a.userId,action:'MOTION_PROJECT_SUBMITTED',objectType:'MotionProject',objectId:p.id,
    correlationId:approval.id,after:json({digest:p.storyboardDigest})}});
   return{...await tx.motionProject.findFirstOrThrow({where:{organizationId:org,id:p.id}}),...offline};
  });
 }

 async decide(a:VerifiedIdentity,id:unknown,raw:unknown){
  need(a,'creative:approve');
  const b=exact(raw,['expectedVersion','decision'],['rationale','regulatory']),org=a.organizationId,expected=ver(b.expectedVersion,1);
  if(b.decision!=='APPROVED'&&b.decision!=='REJECTED')throw new BadRequestException('decision: APPROVED or REJECTED');
  return withMarketingTenant(this.db,org,async tx=>{
   const p=await tx.motionProject.findFirst({where:{organizationId:org,id:idOf(id)}});
   if(!p)throw new NotFoundException('Motion project not found');
   if(p.version!==expected)throw new ConflictException('Project changed since you opened it; reload');
   if(p.status!=='IN_REVIEW'||!p.approvalId)throw new ConflictException('The project is not waiting for review');
   let gate=null;
   if(b.decision==='APPROVED'&&await regulatedTenant(tx,org)){
    need(a,'claims:review');
    gate=await this.regulatedGate(tx,org,p.storyboard as Storyboard,b.regulatory);
    if(!gate.releasable)throw new ConflictException(gateRefusal(gate));
   }
   const approval=await decideGovernedApproval(tx,{organizationId:org,approvalId:p.approvalId,objectType:'MotionProject',objectId:p.id,scopeDigest:p.storyboardDigest,
    deciderUserId:a.userId,decision:b.decision as 'APPROVED'|'REJECTED',rationale:typeof b.rationale==='string'?b.rationale:''});
   await tx.motionProject.update({where:{id:p.id},data:{status:approval.decision==='APPROVED'?'APPROVED':'DRAFT',version:{increment:1}}});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:a.userId,action:'MOTION_PROJECT_DECIDED',objectType:'MotionProject',objectId:p.id,
    correlationId:approval.id,after:json({decision:approval.decision,regulatedCheck:gate?{verdict:gate.verdict,rulebookId:gate.rulebookId}:null})}});
   return{...await tx.motionProject.findFirstOrThrow({where:{organizationId:org,id:p.id}}),...offline};
  });
 }
 /** All on-screen text goes through the E40 rulebook (same owner as collateral). */
 private async regulatedGate(tx:Prisma.TransactionClient,org:string,sb:Storyboard,override:unknown){
  const sel=override&&typeof override==='object'?override as {jurisdiction:string;productType:string;audience:string}:{jurisdiction:'GLOBAL',productType:'GENERAL',audience:'GENERAL'};
  const text=compileStoryboard(sb).text;
  const e=await evaluateRegulatedContent(tx,org,{...sel,content:{headline:sb.title,body:text.join('\n'),claims:[],sections:{}}});
  return{verdict:e.checks.verdict,rulebookId:e.rb?.id??null,results:e.checks.results,releasable:e.checks.verdict==='CHECKS_PASSED_HUMAN_SIGNOFF_REQUIRED'};
 }

 async render(a:VerifiedIdentity,id:unknown,raw:unknown){
  need(a,'creative:edit');
  if(!motionRenderingEnabled(process.env))throw new ConflictException(MOTION_RENDER_DISABLED);
  const b=exact(raw,['expectedVersion','format'],['proof','locale']),org=a.organizationId,expected=ver(b.expectedVersion,1);
  const format=b.format as FormatId;
  if(b.locale!==undefined&&(typeof b.locale!=='string'||!/^[a-z]{2}(-[A-Z]{2})?$/.test(b.locale)))throw new BadRequestException('locale such as en or ar-EG');
  if(!Object.hasOwn(FORMATS,format))throw new BadRequestException('format must be one of '+Object.keys(FORMATS).join(', '));
  if(b.proof!==undefined&&typeof b.proof!=='boolean')throw new BadRequestException('proof must be true or false');
  const job=await withMarketingTenant(this.db,org,async tx=>{
   const p=await tx.motionProject.findFirst({where:{organizationId:org,id:idOf(id)}});
   if(!p)throw new NotFoundException('Motion project not found');
   if(p.version!==expected)throw new ConflictException('Project changed since you opened it; reload');
   const sb=p.storyboard as Storyboard;
   if(!sb.formats.includes(format))throw new BadRequestException('This storyboard is not set up for '+FORMATS[format].label);
   const proof=b.proof===undefined?p.status!=='APPROVED':b.proof as boolean;
   if(!proof&&p.status!=='APPROVED')throw new ConflictException('Only an approved storyboard can be rendered without the proof mark');
   const c=await this.check(tx,org,sb);
   if(!c.ok)throw new ConflictException('Fix the storyboard first: '+c.issues.filter(i=>i.severity==='ERROR').map(i=>i.detail).join('; '));
   const locale=b.locale===undefined||b.locale===sb.locale?null:b.locale as string;
   if(locale&&!c.locales.includes(locale))throw new BadRequestException('This storyboard has no '+locale+' version');
   if(!proof&&await regulatedTenant(tx,org)){const g=await this.regulatedGate(tx,org,sb,undefined);if(!g.releasable)throw new ConflictException(gateRefusal(g));}
   const brandMasterVersion=await currentBrandMaster(tx,org);
   const busy=await tx.motionRenderJob.count({where:{organizationId:org,status:{in:['QUEUED','RENDERING']}}});
   if(busy>=3)throw new ConflictException('Three renders are already running for your organization; wait for one to finish');
   const row=await tx.motionRenderJob.create({data:{organizationId:org,projectId:p.id,projectVersion:p.version,storyboardDigest:p.storyboardDigest,format,proof,locale,requestedBy:a.userId}});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:a.userId,action:'MOTION_RENDER_REQUESTED',objectType:'MotionProject',objectId:p.id,
    correlationId:row.id,after:json({format,proof,locale,digest:p.storyboardDigest,brandMasterVersion})}});
   return row;
  });
  // Close-out Z1: API replicas set MARKETING_MOTION_INLINE_RENDER=false and leave rendering to MotionRenderWorker.
  if(process.env.MARKETING_MOTION_INLINE_RENDER!=='false')setImmediate(()=>{void this.runJob(org,job.id).catch(e=>this.log.error('Motion render '+job.id+' failed: '+(e as Error).message));});
  return{...job,...offline};
 }

 /** Close-out Z1: SRT or WebVTT captions for one language, from the same timeline the video uses. */
 async captions(a:VerifiedIdentity,id:unknown,locale:unknown,format:unknown){
  need(a,'creative:view');
  if(format!=='srt'&&format!=='vtt')throw new BadRequestException('format: srt or vtt');
  if(typeof locale!=='string'||!/^[a-z]{2}(-[A-Z]{2})?$/.test(locale))throw new BadRequestException('locale such as en or ar-EG');
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   const p=await tx.motionProject.findFirst({where:{organizationId:org,id:idOf(id)}});
   if(!p)throw new NotFoundException('Motion project not found');
   const sb=p.storyboard as Storyboard;
   const view=localize(sb,locale),cues=captionCues(view,compileStoryboard(view));
   if(!cues.length)throw new ConflictException('This storyboard has no captions');
   return{projectId:p.id,version:p.version,locale,format,cues:cues.length,mime:format==='srt'?'application/x-subrip':'text/vtt',
    name:p.title.replace(/[^A-Za-z0-9 _-]/g,'').trim().replace(/\s+/g,'-').slice(0,50)+'-'+locale+'.'+format,text:format==='srt'?toSrt(cues):toVtt(cues),
    approved:p.status==='APPROVED',...offline};
  });
 }

 /** Close-out Z1: worker entry point. Runs the oldest claimable job for one tenant (queued, or a crashed render whose lease expired). */
 async runDueRenders(org:string){
  const next=await withMarketingTenant(this.db,org,tx=>tx.motionRenderJob.findFirst({where:{organizationId:org,
   OR:[{status:'QUEUED'},{status:'RENDERING',leaseExpiresAt:{lt:new Date()}}]},orderBy:{createdAt:'asc'},select:{id:true}}));
  if(!next)return{rendered:0};
  await this.runJob(org,next.id);
  return{rendered:1};
 }

 async job(a:VerifiedIdentity,id:unknown){
  need(a,'creative:view');
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   const j=await tx.motionRenderJob.findFirst({where:{organizationId:org,id:idOf(id)}});
   if(!j)throw new NotFoundException('Render job not found');
   return{...j,...offline};
  });
 }

 /** Claims and runs one queued job (lease-fenced so two workers never render the same job). */
 async runJob(org:string,jobId:string){
  const lease=new Date(Date.now()+20*60_000);
  const claimed=await withMarketingTenant(this.db,org,tx=>tx.motionRenderJob.updateMany({where:{organizationId:org,id:jobId,
   OR:[{status:'QUEUED'},{status:'RENDERING',leaseExpiresAt:{lt:new Date()}}]},data:{status:'RENDERING',leaseExpiresAt:lease,error:null}}));
  if(claimed.count!==1)return;
  try{
   const input=await withMarketingTenant(this.db,org,async tx=>{
    const j=await tx.motionRenderJob.findFirstOrThrow({where:{organizationId:org,id:jobId}});
    const p=await tx.motionProject.findFirstOrThrow({where:{organizationId:org,id:j.projectId}});
    if(p.storyboardDigest!==j.storyboardDigest)throw new ConflictException('The storyboard changed after this render was requested');
    const req=await tx.auditEvent.findFirst({where:{organizationId:org,correlationId:j.id,action:'MOTION_RENDER_REQUESTED'},select:{after:true}});
    const pinned=(req?.after as {brandMasterVersion?:unknown}|null)?.brandMasterVersion;
    if(typeof pinned==='number'&&pinned!==await currentBrandMaster(tx,org))throw new ConflictException('The Brand Master changed after this render was requested; request it again');
    const sb=p.storyboard as Storyboard;
    const c=await this.check(tx,org,sb);
    if(!c.ok)throw new ConflictException('Storyboard no longer passes its checks');
    const images:Record<string,string>={};
    let rightsUntil=new Date(Date.now()+365*DAY);
    for(const ref of c.refs.images){
     const r=await tx.creativeAssetRevision.findFirstOrThrow({where:{organizationId:org,id:ref},select:{offlineRasterBase64:true,rightsExpiresAt:true}});
     images[ref]='data:image/png;base64,'+r.offlineRasterBase64;
     if(r.rightsExpiresAt<rightsUntil)rightsUntil=r.rightsExpiresAt;
    }
    for(const ref of c.refs.rights){const r=await tx.creativeRightsRecord.findFirstOrThrow({where:{organizationId:org,id:ref}});if(r.expiresAt&&r.expiresAt<rightsUntil)rightsUntil=r.expiresAt;}
    const track=sb.music?await tx.motionAudioTrack.findFirstOrThrow({where:{organizationId:org,id:sb.music.trackId}}):null;
    if(track){const r=await tx.creativeRightsRecord.findFirstOrThrow({where:{organizationId:org,id:track.rightsRecordId}});if(r.expiresAt&&r.expiresAt<rightsUntil)rightsUntil=r.expiresAt;}
    return{j,p,sb,compiled:c,images,track,rightsUntil};
   });
   const audio=input.track?{bytes:await load(input.track),mime:input.track.mime,offsetSeconds:input.sb.music!.offsetSeconds}:null;
   const view=input.j.locale?localize(input.sb,input.j.locale):input.sb;
   const compiled=input.j.locale?compileStoryboard(view,input.track?.durationSeconds??null):input.compiled;
   const out=await renderMotion(view,compiled,input.j.format as FormatId,input.images,{proof:input.j.proof,audio});
   const artifactId=randomUUID(),key=await store(org,artifactId,'video/mp4',out.mp4);
   await withMarketingTenant(this.db,org,async tx=>{
    let revisionId:string|null=null;
    if(!input.j.proof){
     // Final renders become a new DAM revision with no approval of its own.
     let assetId=input.p.assetId;
     if(!assetId){
      const asset=await tx.creativeAsset.create({data:{organizationId:org,brandId:input.p.brandId,title:input.p.title,status:'ACTIVE',version:0,createdBy:input.j.requestedBy}});
      assetId=asset.id;
      await tx.motionProject.update({where:{id:input.p.id},data:{assetId}});
     }
     const asset=await tx.creativeAsset.findFirstOrThrow({where:{organizationId:org,id:assetId}});
     const bumped=await tx.creativeAsset.updateMany({where:{organizationId:org,id:assetId,version:asset.version},data:{version:{increment:1}}});
     if(bumped.count!==1)throw new ConflictException('Asset changed during render');
     revisionId=randomUUID();
     await tx.creativeAssetRevision.create({data:{id:revisionId,organizationId:org,assetId,version:asset.version+1,sourceKind:'VIDEO_RENDER',
      sourceRef:'internal:motion-render/'+jobId,renditionDigest:out.qa.digest,rightsExpiresAt:input.rightsUntil,createdBy:input.j.requestedBy}});
    }
    await tx.renderedArtifact.create({data:{id:artifactId,organizationId:org,kind:'VIDEO',sourceType:'MotionProject',sourceId:input.p.id,sourceVersion:input.j.projectVersion,
     sourceDigest:input.j.storyboardDigest,outputRevisionId:revisionId,name:input.p.title.replace(/[^A-Za-z0-9 _-]/g,'').trim().replace(/\s+/g,'-').slice(0,50)+'-'+
      input.j.format.toLowerCase()+(input.j.locale?'-'+input.j.locale:'')+(input.j.proof?'-PROOF':'')+'.mp4',mime:'video/mp4',size:out.mp4.length,digest:out.qa.digest,storageKey:key,proof:input.j.proof,
     qa:json(out.qa),createdBy:input.j.requestedBy}});
    await tx.motionRenderJob.update({where:{id:jobId},data:{status:'DONE',artifactId,revisionId,qa:json(out.qa),leaseExpiresAt:null}});
    await tx.auditEvent.create({data:{organizationId:org,actorType:'SYSTEM',actorId:'motion-renderer',action:'MOTION_RENDERED',objectType:'MotionProject',
     objectId:input.p.id,correlationId:jobId,after:json({artifactId,revisionId,digest:out.qa.digest,proof:input.j.proof,qa:out.qa.checks})}});
   });
  }catch(e){
   const message=(e as Error).message.slice(0,500);
   await withMarketingTenant(this.db,org,tx=>tx.motionRenderJob.update({where:{id:jobId},data:{status:'FAILED',error:message,leaseExpiresAt:null}})).catch(()=>undefined);
   throw e;
  }
 }

 async uploadTrack(a:VerifiedIdentity,raw:unknown){
  need(a,'creative:edit');
  const b=exact(raw,['rightsRecordId','name','mime','base64']),org=a.organizationId,rid=idOf(b.rightsRecordId);
  if(typeof b.name!=='string'||b.name.trim().length<2||b.name.length>120)throw new BadRequestException('name: 2-120 characters');
  const mime=b.mime as typeof AUDIO_MIME[number];
  if(!AUDIO_MIME.includes(mime))throw new BadRequestException('mime must be one of '+AUDIO_MIME.join(', '));
  if(typeof b.base64!=='string'||!/^[A-Za-z0-9+/]*={0,2}$/.test(b.base64))throw new BadRequestException('base64 audio required');
  const bytes=Buffer.from(b.base64,'base64');
  if(!bytes.length||bytes.length>MAX_AUDIO_BYTES)throw new BadRequestException('Audio must be at most 10 MB');
  if(!audioSignature(bytes,mime))throw new BadRequestException('The file does not look like '+mime);
  await withMarketingTenant(this.db,org,async tx=>{
   const r=await tx.creativeRightsRecord.findFirst({where:{organizationId:org,id:rid},select:{status:true,expiresAt:true}});
   if(!r||r.status!=='GRANTED'||!r.expiresAt||r.expiresAt<=new Date())throw new ConflictException('Music needs a current granted rights record (licence evidence) first');
  });
  const dir=await mkdtemp(join(tmpdir(),'medsol-track-'));
  let duration:number;
  try{
   const f=join(dir,'track');await writeFile(f,bytes);
   const probe=JSON.parse((await run('ffprobe',['-v','error','-show_entries','format=duration:stream=codec_type','-of','json',f],{timeout:30_000})).stdout) as
    {streams:{codec_type:string}[];format:{duration:string}};
   duration=Number(probe.format.duration);
   if(!probe.streams.some(s=>s.codec_type==='audio')||!Number.isFinite(duration)||duration<1||duration>600)throw new BadRequestException('Audio must be 1 second to 10 minutes');
  }catch(e){if(e instanceof BadRequestException)throw e;throw new BadRequestException('The audio file could not be read');}
  finally{await rm(dir,{recursive:true,force:true});}
  const id=randomUUID(),key=await store(org,id,mime,bytes);
  return withMarketingTenant(this.db,org,async tx=>{
   const row=await tx.motionAudioTrack.create({data:{id,organizationId:org,rightsRecordId:rid,name:b.name as string,mime,size:bytes.length,digest:sha256(bytes),
    storageKey:key,durationSeconds:Math.round(duration*100)/100,createdBy:a.userId}});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:a.userId,action:'MOTION_TRACK_UPLOADED',objectType:'MotionAudioTrack',objectId:id,
    correlationId:id,after:json({rightsRecordId:rid,digest:row.digest,durationSeconds:row.durationSeconds})}});
   const {storageKey:_k,...view}=row;
   return{...view,...offline};
  });
 }
}
