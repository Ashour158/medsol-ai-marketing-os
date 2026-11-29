import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import type {PermissionId} from '@medsol/contracts';
import {randomUUID} from 'node:crypto';
import {constants} from 'node:fs';
import {mkdir,open} from 'node:fs/promises';
import {resolve} from 'node:path';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {holdsFine} from './effective-permissions.js';
import {effectiveSettingsInTransaction} from './settings.service.js';
import {isIndustryId,requiredClaimsReview} from '@medsol/contracts';
import {regulatedCollateralGate,gateRefusal} from './regulated-release-gate.js';
import {openFile,sealFile,storageKey} from './y2-admin-domain.js';
import {assertRightsClear,expireDueRights,rightsClearance} from './rights-clearance.js';
import {renderCollateralPdf,renderCollateralPptx,renderPhoto,sha256,trimVideo,type CollateralForRender,type PhotoRecipe,type VideoRecipe} from './media-render.js';

const offline={externalEffectsAuthorized:false as const,sentToVendor:false as const};
const json=(v:unknown)=>v as Prisma.InputJsonValue;
const MIME={PDF:'application/pdf',PPTX:'application/vnd.openxmlformats-officedocument.presentationml.presentation',PNG:'image/png'} as const;
const APPROVED_COLLATERAL='INTERNAL_REVIEW_ACCEPTED';
const PENDING_PROPOSAL='RENDER_PENDING_NO_ENGINE';

function need(a:VerifiedIdentity,p:PermissionId){if(!holdsFine(a,p))throw new ForbiddenException('Marketing permission denied: '+p);}
function exact(raw:unknown,required:readonly string[],optional:readonly string[]=[]){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException('Body must be an object');
 const o=raw as Record<string,unknown>;
 const missing=required.filter(k=>!Object.hasOwn(o,k)),unknown=Object.keys(o).filter(k=>![...required,...optional].includes(k));
 if(missing.length||unknown.length)throw new BadRequestException((missing.length?'Missing field(s) '+missing.join(', ')+'. ':'')+(unknown.length?'Unknown field(s) '+unknown.join(', '):''));
 return o;
}
const idOf=(v:unknown)=>{if(typeof v!=='string'||!/^[A-Za-z0-9_-]{3,160}$/.test(v))throw new BadRequestException('Invalid id');return v;};
const ver=(v:unknown)=>{if(!Number.isSafeInteger(v)||(v as number)<1)throw new BadRequestException('expectedVersion must be a positive whole number');return v as number;};
const label=(v:unknown,at:string)=>{if(typeof v!=='string'||!/^[A-Za-z0-9 _&-]{2,80}$/.test(v.trim()))throw new BadRequestException(at+': 2-80 letters, digits, spaces');return v.trim();};

/** Encrypted file storage for rendered outputs, beside the Y2 document vault (same key, separate folder). */
const renderDir=()=>{const d=process.env.MARKETING_DOC_STORAGE_DIR;if(!d||!d.startsWith('/'))throw new ConflictException('Document storage directory not configured');return resolve(d,'rendered');};
const aad=(org:string,id:string,mime:string)=>JSON.stringify(['render',org,id,mime]);
export async function store(org:string,id:string,mime:string,bytes:Buffer){
 const dir=renderDir();await mkdir(dir,{recursive:true,mode:0o700});
 const key=randomUUID(),f=await open(resolve(dir,key),constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);
 try{await f.writeFile(sealFile(bytes,storageKey(),aad(org,id,mime)));await f.sync();}finally{await f.close();}
 return key;
}
export async function load(row:{organizationId:string;id:string;mime:string;storageKey:string;digest:string;size:number}){
 if(!/^[a-f0-9-]{36}$/.test(row.storageKey))throw new ConflictException('Invalid file reference');
 const f=await open(resolve(renderDir(),row.storageKey),constants.O_RDONLY|constants.O_NOFOLLOW);
 try{return openFile(await f.readFile(),storageKey(),aad(row.organizationId,row.id,row.mime),row.digest.replace(/^sha256:/,''),row.size);}
 finally{await f.close();}
}
async function regulatedTenant(tx:Prisma.TransactionClient,org:string){
 const s=await effectiveSettingsInTransaction(tx,org);
 const packs=Array.isArray(s['org.industryPacks'])?s['org.industryPacks'].filter(isIndustryId):[];
 return requiredClaimsReview(packs).level==='REGULATED';
}
const RIGHTS_TARGETS=['COLLATERAL','ASSET_REVISION','CAMPAIGN'] as const;

/**
 * Close-out Y6: real rendering (E41/WF46, E42), rights enforcement (E43/WF48/WF81) and
 * document extraction (WF71, wired into Y2 ingest). Extends the X3 collateral, DAM and rights
 * owners; outputs are internal files and every new image is a new DAM revision needing approval.
 */
@Injectable()
export class Y6RenderingService{
 constructor(private readonly db:PrismaService){}

 async renderCollateral(a:VerifiedIdentity,docId:unknown,raw:unknown){
  need(a,'collateral:edit');
  const b=exact(raw,['expectedVersion','format'],['proof','regulatory']),org=a.organizationId,id=idOf(docId),expected=ver(b.expectedVersion);
  if(b.format!=='PDF'&&b.format!=='PPTX')throw new BadRequestException('format must be PDF or PPTX');
  if(b.proof!==undefined&&typeof b.proof!=='boolean')throw new BadRequestException('proof must be true or false');
  const format=b.format as 'PDF'|'PPTX',proofIn=b.proof as boolean|undefined;
  const doc=await withMarketingTenant(this.db,org,async tx=>{
   const d=await tx.collateralDocument.findFirst({where:{organizationId:org,id}});
   if(!d)throw new NotFoundException('Collateral not found');
   if(d.version!==expected)throw new ConflictException('Collateral changed since you opened it; reload');
   const approved=d.status===APPROVED_COLLATERAL;
   const proof=proofIn===undefined?!approved:proofIn;
   if(!proof&&!approved)throw new ConflictException('Only approved collateral can be exported without proof marks');
   let gate=null;
   if(!proof&&await regulatedTenant(tx,org)){
    // Re-check at export: a rulebook can change after the approval decision.
    gate=await regulatedCollateralGate(tx,org,d,b.regulatory);
    if(!gate.releasable)throw new ConflictException(gateRefusal(gate));
   }
   // Close-out Z3: a clean (releasable) export needs the collateral's attached rights to be current.
   if(!proof)await assertRightsClear(tx,org,{collateralIds:[d.id]});
   return{d,proof,gate};
  });
  const content=doc.d.content as CollateralForRender['content'];
  const input={title:doc.d.title,format:doc.d.format,locale:doc.d.locale,content};
  const bytes=format==='PDF'?await renderCollateralPdf(input,{proof:doc.proof}):await renderCollateralPptx(input,{proof:doc.proof});
  const mime=format==='PDF'?MIME.PDF:MIME.PPTX,artifactId=randomUUID();
  const key=await store(org,artifactId,mime,bytes);
  return withMarketingTenant(this.db,org,async tx=>{
   const still=await tx.collateralDocument.findFirst({where:{organizationId:org,id,version:expected},select:{id:true}});
   if(!still)throw new ConflictException('Collateral changed while rendering; render again');
   const row=await tx.renderedArtifact.create({data:{id:artifactId,organizationId:org,kind:'COLLATERAL_'+format,sourceType:'CollateralDocument',sourceId:id,
    sourceVersion:expected,sourceDigest:sha256(Buffer.from(JSON.stringify([doc.d.content,doc.d.brandRevisionId,doc.d.format,doc.d.locale]))),
    name:doc.d.title.replace(/[^A-Za-z0-9 _-]/g,'').trim().replace(/\s+/g,'-').slice(0,60)+'-v'+expected+(doc.proof?'-PROOF':'')+'.'+format.toLowerCase(),
    mime,size:bytes.length,digest:sha256(bytes),storageKey:key,proof:doc.proof,
    qa:json({bytes:bytes.length,regulatedCheck:doc.gate?{verdict:doc.gate.verdict,rulebookId:doc.gate.rulebookId}:null,printProofIsNotVendorProof:true}),createdBy:a.userId}});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:a.userId,action:'COLLATERAL_RENDERED',objectType:'CollateralDocument',objectId:id,
    correlationId:row.id,after:json({artifactId:row.id,format,proof:doc.proof,digest:row.digest})}});
   return{...this.meta(row),...offline};
  });
 }

 async renders(a:VerifiedIdentity){
  if(!holdsFine(a,'collateral:view')&&!holdsFine(a,'creative:view'))throw new ForbiddenException('Marketing permission denied: collateral:view');
  const org=a.organizationId;
  const rows=await withMarketingTenant(this.db,org,tx=>tx.renderedArtifact.findMany({where:{organizationId:org},orderBy:{createdAt:'desc'},take:100}));
  return{renders:rows.filter(r=>this.canSee(a,r.sourceType)).map(r=>this.meta(r)),...offline};
 }
 async download(a:VerifiedIdentity,artifactId:unknown){
  const org=a.organizationId,id=idOf(artifactId);
  const row=await withMarketingTenant(this.db,org,async tx=>{
   const r=await tx.renderedArtifact.findFirst({where:{organizationId:org,id}});
   if(!r||!this.canSee(a,r.sourceType))throw new NotFoundException('Rendered file not found');
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:a.userId,action:'RENDER_DOWNLOADED',objectType:'RenderedArtifact',objectId:r.id,
    correlationId:r.id,after:json({digest:r.digest})}});
   return r;
  });
  const bytes=await load(row);
  return{...this.meta(row),base64:bytes.toString('base64'),...offline};
 }

 async renderMedia(a:VerifiedIdentity,proposalId:unknown,raw:unknown){
  need(a,'media:edit');
  const b=exact(raw,['expectedVersion']),org=a.organizationId,id=idOf(proposalId),expected=ver(b.expectedVersion);
  const src=await withMarketingTenant(this.db,org,async tx=>{
   const p=await tx.creativeEditProposal.findFirst({where:{organizationId:org,id}});
   if(!p)throw new NotFoundException('Edit proposal not found');
   if(p.version!==expected)throw new ConflictException('Proposal changed since you opened it; reload');
   if(p.status!==PENDING_PROPOSAL)throw new ConflictException('Only a pending proposal can be rendered');
   const rev=await tx.creativeAssetRevision.findFirst({where:{organizationId:org,id:p.revisionId},include:{asset:{select:{id:true,status:true,version:true}}}});
   if(!rev||rev.asset.status!=='ACTIVE')throw new ConflictException('Source asset is not active');
   if(rev.version!==rev.asset.version)throw new ConflictException('A newer revision exists; create a proposal from the current revision');
   if(rev.rightsExpiresAt<=new Date())throw new ConflictException('Source rights have expired');
   await assertRightsClear(tx,org,{assetRevisionIds:[rev.id]}); // Close-out Z3: asset-wide attached rights
   if(rev.renditionDigest!==p.sourceDigest)throw new ConflictException('Source changed after the proposal was made');
   const recipe=p.recipe as {kind:string};
   if(recipe.kind==='VIDEO'){
    // Close-out M1: video in the DAM is a Motion Studio render; its bytes live in the encrypted render store.
    if(rev.sourceKind!=='VIDEO_RENDER')throw new ConflictException('Video edits need a video revision (a Motion Studio render)');
    const file=await tx.renderedArtifact.findFirst({where:{organizationId:org,outputRevisionId:rev.id,mime:'video/mp4'}});
    if(!file)throw new ConflictException('The stored video for this revision was not found');
    return{p,rev,video:file,recipe:p.recipe as VideoRecipe};
   }
   if(!rev.offlineRasterBase64)throw new ConflictException('Source revision has no stored image');
   return{p,rev,video:null,recipe:p.recipe as PhotoRecipe};
  });
  if(src.video)return this.renderVideoEdit(a,id,expected,src.rev,src.video,src.recipe as VideoRecipe);
  const out=await renderPhoto(Buffer.from(src.rev.offlineRasterBase64!,'base64'),src.recipe as PhotoRecipe);
  const artifactId=randomUUID(),key=await store(org,artifactId,MIME.PNG,out.png);
  return withMarketingTenant(this.db,org,async tx=>{
   const bumped=await tx.creativeAsset.updateMany({where:{organizationId:org,id:src.rev.assetId,status:'ACTIVE',version:src.rev.version},data:{version:{increment:1}}});
   if(bumped.count!==1)throw new ConflictException('Asset changed while rendering; render again');
   const done=await tx.creativeEditProposal.updateMany({where:{organizationId:org,id,version:expected,status:PENDING_PROPOSAL},data:{status:'RENDERED',version:{increment:1}}});
   if(done.count!==1)throw new ConflictException('Proposal changed while rendering');
   const revisionId=randomUUID();
   // A new revision with lineage; it has no approval of its own, so the edit re-opens review.
   await tx.creativeAssetRevision.create({data:{id:revisionId,organizationId:org,assetId:src.rev.assetId,version:src.rev.version+1,sourceKind:'FLATTENED_EXPORT',
    sourceRef:'internal:creative-source/offline/'+revisionId,renditionDigest:out.qa.digest,offlineRasterBase64:out.png.toString('base64'),
    offlineEditableCopy:(src.rev.offlineEditableCopy??'').length>=12?src.rev.offlineEditableCopy:'Rendered edit of revision '+src.rev.id,rightsExpiresAt:src.rev.rightsExpiresAt,createdBy:a.userId}});
   // Lineage for a raster edit lives in RenderedArtifact (proposal -> source revision -> output revision) and audit;
   // the DB reserves offlineRenditionParent* for layered-source renditions.
   const row=await tx.renderedArtifact.create({data:{id:artifactId,organizationId:org,kind:'IMAGE',sourceType:'CreativeEditProposal',sourceId:id,sourceVersion:expected,
    sourceDigest:src.rev.renditionDigest,outputRevisionId:revisionId,name:'edit-'+id.slice(0,8)+'.png',mime:MIME.PNG,size:out.png.length,digest:out.qa.digest,
    storageKey:key,proof:false,qa:json({...out.qa,sourceRevisionId:src.rev.id}),createdBy:a.userId}});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:a.userId,action:'MEDIA_RENDERED',objectType:'CreativeAssetRevision',objectId:revisionId,
    correlationId:id,after:json({proposalId:id,parentRevisionId:src.rev.id,digest:out.qa.digest,qa:out.qa,approvalRequired:true})}});
   return{proposalId:id,revisionId,version:src.rev.version+1,artifact:this.meta(row),qa:out.qa,approvalRequired:true,...offline};
  });
 }

 /** Close-out M1: trims a stored video revision into a new VIDEO_RENDER revision (same lineage and review rules as photo edits). */
 private async renderVideoEdit(a:VerifiedIdentity,id:string,expected:number,rev:{id:string;assetId:string;version:number;renditionDigest:string;rightsExpiresAt:Date},
  file:{organizationId:string;id:string;mime:string;storageKey:string;digest:string;size:number},recipe:VideoRecipe){
  const org=a.organizationId;
  const out=await trimVideo(await load(file),recipe);
  const artifactId=randomUUID(),key=await store(org,artifactId,'video/mp4',out.mp4);
  return withMarketingTenant(this.db,org,async tx=>{
   const bumped=await tx.creativeAsset.updateMany({where:{organizationId:org,id:rev.assetId,status:'ACTIVE',version:rev.version},data:{version:{increment:1}}});
   if(bumped.count!==1)throw new ConflictException('Asset changed while rendering; render again');
   const done=await tx.creativeEditProposal.updateMany({where:{organizationId:org,id,version:expected,status:PENDING_PROPOSAL},data:{status:'RENDERED',version:{increment:1}}});
   if(done.count!==1)throw new ConflictException('Proposal changed while rendering');
   const revisionId=randomUUID();
   await tx.creativeAssetRevision.create({data:{id:revisionId,organizationId:org,assetId:rev.assetId,version:rev.version+1,sourceKind:'VIDEO_RENDER',
    sourceRef:'internal:motion-render/'+artifactId,renditionDigest:out.qa.digest,rightsExpiresAt:rev.rightsExpiresAt,createdBy:a.userId}});
   const row=await tx.renderedArtifact.create({data:{id:artifactId,organizationId:org,kind:'VIDEO',sourceType:'CreativeEditProposal',sourceId:id,sourceVersion:expected,
    sourceDigest:rev.renditionDigest,outputRevisionId:revisionId,name:'trim-'+id.slice(0,8)+'.mp4',mime:'video/mp4',size:out.mp4.length,digest:out.qa.digest,
    storageKey:key,proof:false,qa:json({...out.qa,sourceRevisionId:rev.id}),createdBy:a.userId}});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:a.userId,action:'MEDIA_RENDERED',objectType:'CreativeAssetRevision',objectId:revisionId,
    correlationId:id,after:json({proposalId:id,parentRevisionId:rev.id,digest:out.qa.digest,qa:out.qa,approvalRequired:true})}});
   return{proposalId:id,revisionId,version:rev.version+1,artifact:this.meta(row),qa:out.qa,approvalRequired:true,...offline};
  });
 }

 // ── E43 / WF48 / WF81: rights-bound attachment, where-used index and expiry sweep ──
 async attach(a:VerifiedIdentity,rightsId:unknown,raw:unknown){
  need(a,'ugc:manage');
  const b=exact(raw,['targetType','targetId','channel','territory']),org=a.organizationId,rid=idOf(rightsId);
  const targetType=b.targetType as typeof RIGHTS_TARGETS[number];
  if(!RIGHTS_TARGETS.includes(targetType))throw new BadRequestException('targetType must be one of '+RIGHTS_TARGETS.join(', '));
  const targetId=idOf(b.targetId),channel=label(b.channel,'channel'),territory=label(b.territory,'territory');
  return withMarketingTenant(this.db,org,async tx=>{
   const r=await tx.creativeRightsRecord.findFirst({where:{organizationId:org,id:rid}});
   if(!r)throw new NotFoundException('Rights record not found');
   const rights=(r.rights??{}) as {channels?:string[];territories?:string[]};
   const has=(list:string[]|undefined,v:string)=>(list??[]).some(x=>x.trim().toLowerCase()===v.toLowerCase()||x.trim().toUpperCase()==='ALL');
   const reason=r.status!=='GRANTED'?'the grant is '+r.status.toLowerCase().replace(/_/g,' '):!r.expiresAt||r.expiresAt<=new Date()?'the grant has expired'
    :!has(rights.channels,channel)?'channel '+channel+' is outside the granted scope':!has(rights.territories,territory)?'territory '+territory+' is outside the granted scope':null;
   if(reason)throw new ConflictException('Attachment refused: '+reason);
   const exists=targetType==='COLLATERAL'?await tx.collateralDocument.findFirst({where:{organizationId:org,id:targetId},select:{id:true}})
    :targetType==='ASSET_REVISION'?await tx.creativeAssetRevision.findFirst({where:{organizationId:org,id:targetId},select:{id:true}})
    :await tx.campaign.findFirst({where:{organizationId:org,id:targetId},select:{id:true}});
   if(!exists)throw new NotFoundException('Attachment target not found');
   try{
    const row=await tx.rightsAttachment.create({data:{organizationId:org,rightsRecordId:rid,targetType,targetId,channel,territory,attachedBy:a.userId}});
    await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:a.userId,action:'RIGHTS_ATTACHED',objectType:'CreativeRightsRecord',objectId:rid,
     correlationId:row.id,after:json({targetType,targetId,channel,territory})}});
    return{...row,...offline};
   }catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2002')throw new ConflictException('Already attached for this channel and territory');throw e;}
  });
 }
 async whereUsed(a:VerifiedIdentity,rightsId:unknown){
  need(a,'ugc:view');
  const org=a.organizationId,rid=idOf(rightsId);
  return withMarketingTenant(this.db,org,async tx=>{
   const r=await tx.creativeRightsRecord.findFirst({where:{organizationId:org,id:rid},select:{id:true,title:true,status:true,expiresAt:true}});
   if(!r)throw new NotFoundException('Rights record not found');
   const uses=await tx.rightsAttachment.findMany({where:{organizationId:org,rightsRecordId:rid},orderBy:{createdAt:'desc'},take:500});
   return{rights:r,uses,activeUses:uses.filter(u=>u.status==='ACTIVE').length,...offline};
  });
 }
 /** Close-out Z3 (WF60): every place an asset is used, across all its revisions and owners, with its rights clearance. */
 async assetWhereUsed(a:VerifiedIdentity,assetId:unknown){
  need(a,'creative:view');
  const org=a.organizationId,id=idOf(assetId);
  return withMarketingTenant(this.db,org,async tx=>{
   const asset=await tx.creativeAsset.findFirst({where:{organizationId:org,id},select:{id:true,title:true,status:true,version:true}});
   if(!asset)throw new NotFoundException('Asset not found');
   const revs=await tx.creativeAssetRevision.findMany({where:{organizationId:org,assetId:id},select:{id:true,version:true,sourceKind:true,rightsExpiresAt:true},orderBy:{version:'asc'}});
   const ids=revs.map(r=>r.id),has=(v:unknown)=>{const t=JSON.stringify(v??null);return ids.some(x=>t.includes('"'+x+'"'));};
   const [derivatives,templates,publications,renders,attachments,projects,layered]=await Promise.all([
    tx.contentDerivative.findMany({where:{organizationId:org,sourceRevisionId:{in:ids}},select:{id:true,kind:true,market:true,channel:true,status:true},take:500}),
    tx.creativeTemplate.findMany({where:{organizationId:org,sourceRevisionId:{in:ids}},select:{id:true,title:true,status:true},take:500}),
    tx.campaignPublication.findMany({where:{organizationId:org,creativeAssetRevisionId:{in:ids}},select:{id:true,campaignId:true,status:true},take:500}),
    tx.renderedArtifact.findMany({where:{organizationId:org,OR:[{outputRevisionId:{in:ids}},{sourceType:'CreativeEditProposal'}]},select:{id:true,kind:true,name:true,outputRevisionId:true,qa:true},take:1000}),
    tx.rightsAttachment.findMany({where:{organizationId:org,targetType:'ASSET_REVISION',targetId:{in:ids}},select:{id:true,rightsRecordId:true,channel:true,territory:true,status:true},take:500}),
    tx.motionProject.findMany({where:{organizationId:org},select:{id:true,title:true,status:true,storyboard:true},take:1000}),
    tx.creativeAssetRevision.findMany({where:{organizationId:org,offlineLayeredSpec:{not:Prisma.DbNull}},select:{id:true,assetId:true,offlineLayeredSpec:true},take:1000}),
   ]);
   const clearance=await rightsClearance(tx,org,{assetRevisionIds:ids});
   const uses={
    derivatives,templates,publications,
    renders:renders.filter(r=>ids.includes(r.outputRevisionId??'')||ids.includes((r.qa as {sourceRevisionId?:string}|null)?.sourceRevisionId??'')).map(({qa:_q,...r})=>r),
    motionProjects:projects.filter(p=>has(p.storyboard)).map(({storyboard:_s,...p})=>p),
    designsPinningImage:layered.filter(l=>ids.includes((l.offlineLayeredSpec as {image?:{revisionId?:string}}|null)?.image?.revisionId??'')).map(l=>({revisionId:l.id,assetId:l.assetId})),
    rightsAttachments:attachments,
   };
   const total=Object.values(uses).reduce((n,list)=>n+list.length,0);
   return{asset,revisions:revs,uses,total,clearance,...offline};
  });
 }
 async expirySweep(a:VerifiedIdentity,raw:unknown){
  need(a,'ugc:manage');
  exact(raw??{},[]);
  const org=a.organizationId,now=new Date();
  return withMarketingTenant(this.db,org,async tx=>{
   const r=await expireDueRights(tx,org,{type:'HUMAN',id:a.userId},now); // Close-out Z3: shared with the scheduled sweep
   return{...r,checkedAt:now.toISOString(),...offline};
  });
 }

 private canSee(a:VerifiedIdentity,sourceType:string){
  return sourceType==='CollateralDocument'?holdsFine(a,'collateral:view'):holdsFine(a,'creative:view');
 }
 private meta(r:{id:string;kind:string;sourceType:string;sourceId:string;sourceVersion:number;outputRevisionId:string|null;name:string;mime:string;size:number;
  digest:string;proof:boolean;qa:Prisma.JsonValue;createdBy:string;createdAt:Date}){
  return{id:r.id,kind:r.kind,sourceType:r.sourceType,sourceId:r.sourceId,sourceVersion:r.sourceVersion,outputRevisionId:r.outputRevisionId,name:r.name,mime:r.mime,
   size:r.size,digest:r.digest,proof:r.proof,qa:r.qa,createdBy:r.createdBy,createdAt:r.createdAt.toISOString()};
 }
}
