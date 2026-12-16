// Blueprint: WF06/S04/AG-CREATIVE
import {X3CreativeOperations} from './x3-creative-operations.js';
import {snapshotApprovalSteps,approvalMetadataContext} from './c1-approval-steps.js';
import {renderOfflineLayeredSpec,resolveLayeredImages,layeredImageRefs} from './offline-layered-design.js';
import {rasterizeSvg} from './media-render.js';
import {inspectLayeredDraftQuality} from './layered-draft-quality.js';
import {offlineWebmBytes} from './offline-webm.js';
import {persistVideoBytes} from './video-byte-readback.js';
import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException} from '@nestjs/common';
import {Prisma,type CreativeAssetRevision,type CreativeTemplate} from '@prisma/client';
import type {VerifiedIdentity} from './oidc-identity.js';
import {ContentLifecycleOperations} from './content-lifecycle-operations.js';
import type {ComplianceService} from './k6.service.js';
import {randomUUID,createHash} from 'node:crypto';
import {PrismaService,withSerializableRetry} from './prisma.service.js';
import {EXACT_APPROVAL_EXECUTION_GRACE_MS,exactCreativeScopeHash,isExactCreativeScope,type ExactCreativeScope} from './exact-creative-scope.js';

const clean=(v:unknown,name:string,max=150)=>{
 if(typeof v!=='string'||!v.trim()||v.trim().length>max)
  throw new BadRequestException('Invalid '+name);
 return v.trim();
};
const ident=(v:unknown,name:string)=>{
 const s=clean(v,name,128);
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(s))throw new BadRequestException('Invalid '+name);
 return s;
};
const internalRef=(v:unknown,prefix:string,name:string)=>{
 const s=clean(v,name,240);
 if(!s.startsWith(prefix)||!/^[a-zA-Z0-9:/_-]+$/.test(s))
  throw new BadRequestException('Approved internal '+name+' reference required: it must start with "'+prefix+'" and use only letters, digits and : / _ -');
 return s;
};
const date=(v:unknown,name:string,days=365)=>{
 const s=clean(v,name,48);const d=new Date(s);
 if(!Number.isFinite(d.getTime())||d.getTime()<Date.now()+60_000||
   d.getTime()>Date.now()+days*86400_000)throw new BadRequestException('Invalid '+name+' window');
 return d;
};
type OfflineCreativeReceipt={
 assetId:string;revisionId:string;version:number;brandId:string;
 renditionDigest:string;editableCopyDigest:string;rightsExpiresAt:string;
 sourceKind:'FLATTENED_EXPORT';layeredEditableImage:false;
 editableCopyAvailable:true;verifiedMediaRights:false;
 offlineOnly:true;externalEffectsAuthorized:false;
 requestDigest?:string;
};
/** Reused, bounded validation for initial and subsequent offline PNG revisions.
 * A PNG header check is not full decoding, C2PA, malware scanning or rights proof.
 */
function validatedOfflineRaster(v:Record<string,unknown>){
 const copy=clean(v.editableCopy,'editable copy',4000);
 if(copy.length<12)throw new BadRequestException('Editable copy must contain 12+ characters');
 const rightsExpiresAt=date(v.rightsExpiresAt,'rights expiry',730);
 if(typeof v.pngBase64!=='string'||v.pngBase64.length<140||
    v.pngBase64.length>1398104||!/^[A-Za-z0-9+/]+={0,2}$/.test(v.pngBase64))
  throw new BadRequestException('Bounded base64 PNG required; never an external asset URL');
 const bytes=Buffer.from(v.pngBase64,'base64');
 if(bytes.length<100||bytes.length>1048576||
    bytes.toString('base64')!==v.pngBase64||
    bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||
    bytes.subarray(12,16).toString('ascii')!=='IHDR'||
    bytes.readUInt32BE(16)<16||bytes.readUInt32BE(16)>4096||
    bytes.readUInt32BE(20)<16||bytes.readUInt32BE(20)>4096)
  throw new BadRequestException('Unsupported or malformed bounded offline PNG header');
 return{copy,rightsExpiresAt,
  renditionDigest:'sha256:'+createHash('sha256').update(bytes).digest('hex'),
  editableCopyDigest:'sha256:'+createHash('sha256').update(copy).digest('hex')};
}
/** Owns DAM metadata and approval requests; approval decisions still belong
 * exclusively to ApprovalService. There is no object download or publication.
 * Every query against RLS tables runs with transaction-local tenant context.
 */
@Injectable()
export class CreativeAssetService{
 creativeOperations(){return new X3CreativeOperations(this.db);}
 // Close-out Y1
 contentLifecycle(compliance:ComplianceService){return new ContentLifecycleOperations(this.db,compliance);}
 constructor(private readonly db:PrismaService){}
 private scoped<T>(org:string,callback:(tx:Prisma.TransactionClient)=>Promise<T>):Promise<T>{
  ident(org,'tenant');
  return withSerializableRetry(()=>this.db.$transaction(async tx=>{
   await tx.$queryRaw`SELECT set_config('app.marketing_tenant_id', ${org}, true)`;
   return callback(tx);
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable}));
 }
 async create(organizationId:string,actorId:string,input:{brandId?:unknown;title?:unknown}){
  ident(actorId,'actor');const brandId=ident(input?.brandId,'brand');
  const title=clean(input?.title,'asset title',160);
  return this.scoped(organizationId,async tx=>{
   const brand=await tx.brand.findFirst({where:{id:brandId,organizationId,status:'ACTIVE'}});
   if(!brand)throw new NotFoundException('Active tenant brand not found');
   const asset=await tx.creativeAsset.create({data:{
    id:randomUUID(),organizationId,brandId,title,createdBy:actorId
   }});
   await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',actorId,
    action:'CREATIVE_ASSET_CREATED',objectType:'CreativeAsset',objectId:asset.id,
    correlationId:asset.id,after:{brandId,title,version:0}}});
   return{id:asset.id,brandId,title,version:0,status:'ACTIVE',externalEffectsAuthorized:false};
  });
 }
 /**
  * Synthetic creative preview: real PNG bytes + editable textual copy stored
  * in the existing immutable DAM revision. NOT a layered design file,
  * legal rights attestation, malware scan or remote-publishable object.
  * CommandReceipt remains the one idempotency authority.
  */
 async createOfflineRasterDraft(organizationId:string,actorId:string,raw:unknown){
  ident(actorId,'actor');
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||
    Object.keys(raw).some(k=>![
     'brandId','title','editableCopy','pngBase64','requestKey','rightsExpiresAt'
    ].includes(k)))throw new BadRequestException('Only synthetic raster draft fields allowed');
  const v=raw as Record<string,unknown>;
  const brandId=ident(v.brandId,'brand');
  const title=clean(v.title,'draft title',160);
  const requestKey=ident(v.requestKey,'offline draft command key');
  const {copy,rightsExpiresAt,renditionDigest,editableCopyDigest}=
   validatedOfflineRaster(v);
  const commandId='offline-raster-'+requestKey;
  return this.scoped(organizationId,async tx=>{
   const previous=await tx.commandReceipt.findUnique({where:{
    organizationId_commandId:{organizationId,commandId}
   }});
   if(previous){
    const receipt=previous.response as OfflineCreativeReceipt;
    if(receipt.renditionDigest!==renditionDigest||receipt.brandId!==brandId||
       receipt.editableCopyDigest!==editableCopyDigest||
       receipt.rightsExpiresAt!==rightsExpiresAt.toISOString())
     throw new ConflictException('Offline creative idempotency key reused with different content');
    return {...receipt,replayed:true,externalEffectsAuthorized:false};
   }
   const brand=await tx.brand.findFirst({where:{organizationId,id:brandId,status:'ACTIVE'}});
   if(!brand)throw new NotFoundException('Active brand not found in tenant');
   const assetId=randomUUID(),revisionId=randomUUID(),sourceRef=
    'internal:creative-source/offline/'+revisionId;
   await tx.creativeAsset.create({data:{
    id:assetId,organizationId,brandId,title,createdBy:actorId,
    status:'ACTIVE',version:1
   }});
   await tx.creativeAssetRevision.create({data:{
    id:revisionId,organizationId,assetId,version:1,
    sourceKind:'FLATTENED_EXPORT',sourceRef,renditionDigest,
    offlineRasterBase64:v.pngBase64 as string,offlineEditableCopy:copy,
    rightsExpiresAt,createdBy:actorId
   }});
   const result={
    assetId,revisionId,version:1,brandId,renditionDigest,
    editableCopyDigest,
    rightsExpiresAt:rightsExpiresAt.toISOString(),
    sourceKind:'FLATTENED_EXPORT' as const,
    layeredEditableImage:false as const,
    editableCopyAvailable:true as const,
    verifiedMediaRights:false as const,
    offlineOnly:true as const,externalEffectsAuthorized:false as const
   };
   await tx.commandReceipt.create({data:{organizationId,
    commandId,commandType:'CreateOfflineRasterDraft',
    correlationId:revisionId,status:'COMPLETED',response:result}});
   await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',
    actorId,action:'OFFLINE_RASTER_CREATIVE_DRAFT_CREATED',
    objectType:'CreativeAssetRevision',objectId:revisionId,
    correlationId:revisionId,after:{assetId,brandId,renditionDigest,
     offlineOnly:true,layeredEditableImage:false,externalEffectsAuthorized:false}}});
   return {...result,replayed:false};
  });
 }
 /**
  * T4A — iterate an existing offline creative without creating another DAM
  * asset. Each saved edit appends an immutable raster+copy version. Independent
  * rights and exact-scope approval MUST be repeated for the new version.
  */
 async reviseOfflineRasterDraft(organizationId:string,actorId:string,
  assetIdInput:unknown,raw:unknown){
  ident(actorId,'actor');
  const assetId=ident(assetIdInput,'asset');
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||
     Object.keys(raw).some(k=>![
      'editableCopy','pngBase64','requestKey','rightsExpiresAt','expectedVersion','layeredParentRevisionId','layeredSourceDigest'
     ].includes(k)))
   throw new BadRequestException('Only bounded offline creative iteration fields allowed');
  const v=raw as Record<string,unknown>;
  const expected=v.expectedVersion;
  if(!Number.isSafeInteger(expected)||(expected as number)<1||
     (expected as number)>10000)
   throw new BadRequestException('Current immutable creative version required');
  const requestKey=ident(v.requestKey,'offline revision command key');
  const {copy,rightsExpiresAt,renditionDigest,editableCopyDigest}=
   validatedOfflineRaster(v);
  const derived=v.layeredParentRevisionId!==undefined||v.layeredSourceDigest!==undefined;
  const parentId=derived?ident(v.layeredParentRevisionId,'layered parent revision'):null;
  const parentDigest=derived?clean(v.layeredSourceDigest,'layered source digest',71):null;
  if(derived&&!/^sha256:[a-f0-9]{64}$/.test(parentDigest??''))throw new BadRequestException('Exact layered source digest required');
  const commandId='offline-raster-revision-'+requestKey;
  const requestDigest='sha256:'+createHash('sha256').update(JSON.stringify([
   't4a-offline-creative-revision-v1',organizationId,assetId,expected,
   renditionDigest,editableCopyDigest,rightsExpiresAt.toISOString(),...(derived?[parentId,parentDigest]:[])
  ])).digest('hex');
  return this.scoped(organizationId,async tx=>{
   const previous=await tx.commandReceipt.findUnique({where:{
    organizationId_commandId:{organizationId,commandId}
   }});
   if(previous){
    const receipt=previous.response as OfflineCreativeReceipt;
    if(previous.commandType!=='ReviseOfflineRasterDraft'||
       receipt?.requestDigest!==requestDigest)
     throw new ConflictException('Offline revision idempotency key reused with different content');
    return{...receipt,replayed:true,externalEffectsAuthorized:false as const};
   }
   const asset=await tx.creativeAsset.findFirst({where:{
    organizationId,id:assetId,status:'ACTIVE'
   }});
   if(!asset)throw new NotFoundException('Active creative asset not found in tenant');
   if(asset.version!==expected)
    throw new ConflictException('Creative was revised by another operator; refresh current version');
   const brand=await tx.brand.findFirst({where:{
    organizationId,id:asset.brandId,status:'ACTIVE'
   }});
   if(!brand)throw new ConflictException('Creative brand is no longer active');
   const current=await tx.creativeAssetRevision.findFirst({where:{
    organizationId,assetId,version:expected
   }});
   if(derived){
    if(!current||current.id!==parentId||!current.offlineLayeredSpec||current.offlineLayeredSourceDigest!==parentDigest)
     throw new ConflictException('Current exact layered parent required');
    const design=renderOfflineLayeredSpec(current.offlineLayeredSpec);
    if(design.spec.motion)throw new ConflictException('Motion storyboard cannot be flattened into a still release rendition');
    if(design.sourceDigest!==parentDigest||design.renditionDigest!==current.renditionDigest||copy!==`${design.spec.title}\n${design.spec.body}`.trim())
     throw new ConflictException('Layered source or copy changed');
    const bytes=Buffer.from(v.pngBase64 as string,'base64');
    const expectedHeight=design.spec.format==='PORTRAIT'?1350:1080;
    if(bytes.readUInt32BE(16)!==1080||bytes.readUInt32BE(20)!==expectedHeight)throw new BadRequestException('Rendition dimensions must match stored design');
   }else if(current?.sourceKind!=='FLATTENED_EXPORT'||
      !current.sourceRef.startsWith('internal:creative-source/offline/')||
      !current.offlineRasterBase64||!current.offlineEditableCopy||current.offlineRenditionParentRevisionId)
    throw new ConflictException('Only an existing offline raster creative can be iterated');
   const changed=await tx.creativeAsset.updateMany({where:{
    organizationId,id:assetId,status:'ACTIVE',version:expected as number
   },data:{version:{increment:1}}});
   if(changed.count!==1)
    throw new ConflictException('Concurrent creative version conflict');
   const revisionId=randomUUID(),version=(expected as number)+1;
   await tx.creativeAssetRevision.create({data:{
    id:revisionId,organizationId,assetId,version,
    sourceKind:'FLATTENED_EXPORT',
    sourceRef:'internal:creative-source/offline/'+revisionId,
    renditionDigest,offlineRasterBase64:v.pngBase64 as string,
    offlineEditableCopy:copy,rightsExpiresAt,createdBy:actorId,
    offlineRenditionParentRevisionId:parentId,offlineRenditionSourceDigest:parentDigest
   }});
   const result={assetId,revisionId,version,brandId:asset.brandId,
    renditionDigest,editableCopyDigest,requestDigest,
    offlineRenditionParentRevisionId:parentId,offlineRenditionSourceDigest:parentDigest,visualFidelityVerified:false,
    rightsExpiresAt:rightsExpiresAt.toISOString(),
    sourceKind:'FLATTENED_EXPORT' as const,layeredEditableImage:false as const,
    editableCopyAvailable:true as const,verifiedMediaRights:false as const,
    offlineOnly:true as const,externalEffectsAuthorized:false as const};
   await tx.commandReceipt.create({data:{organizationId,commandId,
    commandType:'ReviseOfflineRasterDraft',correlationId:revisionId,
    status:'COMPLETED',response:result}});
   await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',
    actorId,action:'OFFLINE_RASTER_CREATIVE_REVISION_CREATED',
    objectType:'CreativeAssetRevision',objectId:revisionId,correlationId:revisionId,
    after:{assetId,version,previousVersion:expected,
     renditionDigest,editableCopyDigest,offlineRenditionParentRevisionId:parentId,offlineRenditionSourceDigest:parentDigest,requiresIndependentRightsReview:true,
     previousApprovalsAreStale:true,offlineOnly:true,
     externalEffectsAuthorized:false}}});
   return{...result,replayed:false};
  });
 }
 /** New editable source is a new immutable DAM revision, not an approved
  * reconstruction of a flattened export. Approval and legal rights never inherit. */
 async appendOfflineLayeredDraft(org:string,actorId:string,assetIdInput:unknown,raw:unknown){
  const assetId=ident(assetIdInput,'asset'),actor=ident(actorId,'actor');
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).some(k=>!['parentRevisionId','expectedVersion','requestKey','spec','rightsExpiresAt'].includes(k)))
   throw new BadRequestException('Only structured layered draft fields allowed');
  const r=raw as Record<string,unknown>,parentRevisionId=ident(r.parentRevisionId,'parent revision'),
   key=ident(r.requestKey,'layered command key'),expected=r.expectedVersion;
  if(typeof expected!=='number'||!Number.isSafeInteger(expected)||expected<1||expected>10000)
   throw new BadRequestException('Current parent revision required');
  let design:ReturnType<typeof renderOfflineLayeredSpec>;
  try{design=renderOfflineLayeredSpec(r.spec);}catch(e){throw new BadRequestException(e instanceof Error?e.message:'Invalid layered source');}
  const expiry=date(r.rightsExpiresAt,'draft review expiry',730);
  const commandId='offline-layered-'+key,requestDigest='sha256:'+createHash('sha256').update(JSON.stringify([
   org,assetId,parentRevisionId,expected,design.sourceDigest,expiry.toISOString()
  ])).digest('hex');
  try{return await this.scoped(org,async tx=>{
   const prior=await tx.commandReceipt.findUnique({where:{organizationId_commandId:{organizationId:org,commandId}}});
   if(prior){
    const receipt=prior.response as Record<string,unknown>|null;
    if(prior.commandType!=='AppendOfflineLayeredDraft'||receipt?.requestDigest!==requestDigest)
     throw new ConflictException('Layered draft command reused with different evidence');
    return{...receipt,replayed:true,externalEffectsAuthorized:false};
   }
   const asset=await tx.creativeAsset.findFirst({where:{organizationId:org,id:assetId,status:'ACTIVE'}});
   if(!asset)throw new NotFoundException('Active creative asset not found');
   if(asset.version!==expected)throw new ConflictException('Current creative revision changed');
   const brand=await tx.brand.findFirst({where:{organizationId:org,id:asset.brandId,status:'ACTIVE'}});
   const parent=await tx.creativeAssetRevision.findFirst({where:{organizationId:org,id:parentRevisionId,assetId,version:expected}});
   if(!brand||!parent||(!parent.offlineRasterBase64&&!parent.offlineLayeredSpec))
    throw new ConflictException('Current same-asset offline parent and active brand required');
   const changed=await tx.creativeAsset.updateMany({where:{organizationId:org,id:assetId,version:expected,status:'ACTIVE'},data:{version:{increment:1}}});
   if(changed.count!==1)throw new ConflictException('Concurrent creative revision');
   const revisionId=randomUUID();
   await tx.creativeAssetRevision.create({data:{id:revisionId,organizationId:org,assetId,version:expected+1,
    sourceKind:'EDITABLE_SOURCE',sourceRef:'internal:creative-source/layered/'+revisionId,
    renditionDigest:design.renditionDigest,offlineLayeredSpec:design.spec,
    offlineLayeredSourceDigest:design.sourceDigest,offlineLayeredParentRevisionId:parentRevisionId,
    rightsExpiresAt:expiry,createdBy:actor}});
   const receipt={assetId,revisionId,version:expected+1,brandId:asset.brandId,parentRevisionId,requestDigest,
    sourceDigest:design.sourceDigest,renditionDigest:design.renditionDigest,sourceKind:'EDITABLE_SOURCE',
    rightsVerified:false,approvalInherited:false,offlineOnly:true,releaseAuthorized:false,externalEffectsAuthorized:false};
   await tx.commandReceipt.create({data:{organizationId:org,commandId,commandType:'AppendOfflineLayeredDraft',correlationId:revisionId,status:'COMPLETED',response:receipt}});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:actor,action:'OFFLINE_LAYERED_DRAFT_APPENDED',
    objectType:'CreativeAssetRevision',objectId:revisionId,correlationId:revisionId,after:receipt}});
   return{...receipt,replayed:false};
  });}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))
   throw new ConflictException('Concurrent layered revision; refresh before retry');throw e;}
 }
 async saveOfflineMotionVideo(org:string,actorId:string,assetIdInput:unknown,raw:unknown){
  const assetId=ident(assetIdInput,'asset'),actor=ident(actorId,'actor');
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).sort().join(',')!=='expectedVersion,parentRevisionId,requestKey,rightsExpiresAt,sourceDigest,videoBase64')
   throw new BadRequestException('Exact offline motion rendition required');
  const v=raw as Record<string,unknown>,parentId=ident(v.parentRevisionId,'parent revision'),requestKey=ident(v.requestKey,'motion command key');
  const sourceDigest=clean(v.sourceDigest,'source digest',71),expiry=date(v.rightsExpiresAt,'review expiry',730),expected=v.expectedVersion;
  if(!/^sha256:[a-f0-9]{64}$/.test(sourceDigest)||!Number.isSafeInteger(expected)||Number(expected)<1)throw new BadRequestException('Current exact motion source required');
  const bytes=offlineWebmBytes(v.videoBase64),renditionDigest='sha256:'+createHash('sha256').update(bytes).digest('hex');
  // E14: when a durable byte directory is configured, write the bytes once and verify the write by reading them back.
  const durableBytesHex=await persistVideoBytes(bytes);
  const commandId='offline-motion-'+requestKey,requestDigest='sha256:'+createHash('sha256').update(JSON.stringify([org,actor,assetId,parentId,expected,sourceDigest,renditionDigest,expiry.toISOString()])).digest('hex');
  return this.scoped(org,async tx=>{
   const prior=await tx.commandReceipt.findUnique({where:{organizationId_commandId:{organizationId:org,commandId}}});
   if(prior){const saved=prior.response as Record<string,unknown>|null;if(prior.commandType!=='SaveOfflineMotionVideo'||saved?.requestDigest!==requestDigest)throw new ConflictException('Motion command reused with changed scope');return{...saved,replayed:true};}
   const asset=await tx.creativeAsset.findFirst({where:{organizationId:org,id:assetId,status:'ACTIVE'}});
   if(!asset||asset.version!==expected)throw new ConflictException('Current active motion asset required');
   const parent=await tx.creativeAssetRevision.findFirst({where:{organizationId:org,id:parentId,assetId,version:Number(expected)}});
   if(!parent?.offlineLayeredSpec||parent.offlineLayeredSourceDigest!==sourceDigest)throw new ConflictException('Exact current motion parent required');
   const design=renderOfflineLayeredSpec(parent.offlineLayeredSpec);
   if(!design.motionFrames||design.sourceDigest!==sourceDigest||design.renditionDigest!==parent.renditionDigest)throw new ConflictException('Exact timed storyboard required');
   const brand=await tx.brand.findFirst({where:{organizationId:org,id:asset.brandId,status:'ACTIVE'}});
   if(!brand)throw new ConflictException('Active tenant brand required');
   if((await tx.creativeAsset.updateMany({where:{organizationId:org,id:assetId,version:Number(expected),status:'ACTIVE'},data:{version:{increment:1}}})).count!==1)throw new ConflictException('Concurrent motion revision');
   const revisionId=randomUUID();
   await tx.creativeAssetRevision.create({data:{id:revisionId,organizationId:org,assetId,version:Number(expected)+1,sourceKind:'FLATTENED_EXPORT',sourceRef:'internal:creative-source/motion/'+revisionId,renditionDigest,offlineMotionVideoBase64:v.videoBase64 as string,offlineRenditionParentRevisionId:parentId,offlineRenditionSourceDigest:sourceDigest,rightsExpiresAt:expiry,createdBy:actor}});
   const receipt={assetId,revisionId,version:Number(expected)+1,parentRevisionId:parentId,sourceDigest,renditionDigest,requestDigest,offlineOnly:true,videoEncodingVerified:false,releaseAuthorized:false,durableBytesStored:durableBytesHex!==null,externalEffectsAuthorized:false};
   await tx.commandReceipt.create({data:{organizationId:org,commandId,commandType:'SaveOfflineMotionVideo',correlationId:revisionId,status:'COMPLETED',response:receipt}});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:actor,action:'OFFLINE_MOTION_VIDEO_SAVED',objectType:'CreativeAssetRevision',objectId:revisionId,correlationId:revisionId,after:receipt}});
   return{...receipt,replayed:false};
  });
 }
 async offlineMotionVideoPreview(org:string,revisionInput:unknown){
  const id=ident(revisionInput,'revision');
  return this.scoped(org,async tx=>{
   const r=await tx.creativeAssetRevision.findFirst({where:{organizationId:org,id,sourceRef:{startsWith:'internal:creative-source/motion/'}}});
   if(!r?.offlineMotionVideoBase64||!r.offlineRenditionParentRevisionId)throw new NotFoundException('Offline motion video not found in tenant');
   const bytes=offlineWebmBytes(r.offlineMotionVideoBase64);
   if('sha256:'+createHash('sha256').update(bytes).digest('hex')!==r.renditionDigest)throw new ConflictException('Stored video digest mismatch');
   const asset=await tx.creativeAsset.findFirst({where:{organizationId:org,id:r.assetId,status:'ACTIVE'}});
   if(!asset)throw new NotFoundException('Active motion asset not found');
   return{revisionId:id,assetId:r.assetId,version:r.version,current:asset.version===r.version,parentRevisionId:r.offlineRenditionParentRevisionId,sourceDigest:r.offlineRenditionSourceDigest,renditionDigest:r.renditionDigest,videoDataUrl:'data:video/webm;base64,'+r.offlineMotionVideoBase64,offlineOnly:true,videoEncodingVerified:false,releaseAuthorized:false,externalEffectsAuthorized:false};
  });
 }
 async offlineLayeredPreview(org:string,revisionInput:unknown){
  const id=ident(revisionInput,'revision');
  return this.scoped(org,async tx=>{
   const revision=await tx.creativeAssetRevision.findFirst({where:{organizationId:org,id,sourceKind:'EDITABLE_SOURCE'}});
   if(!revision?.offlineLayeredSpec||!revision.offlineLayeredParentRevisionId)
    throw new NotFoundException('Offline layered draft not found');
   const asset=await tx.creativeAsset.findFirst({where:{organizationId:org,id:revision.assetId,status:'ACTIVE'}});
   if(!asset)throw new NotFoundException('Active creative asset not found');
   const design=renderOfflineLayeredSpec(revision.offlineLayeredSpec);
   if(design.sourceDigest!==revision.offlineLayeredSourceDigest||design.renditionDigest!==revision.renditionDigest)
    throw new ConflictException('Stored source/rendition digest mismatch');
   const policy=await tx.brandMasterRevision.findFirst({where:{organizationId:org,status:'APPROVED'},orderBy:{version:'desc'},
    select:{id:true,version:true,rules:true,proposedBy:true,approvedBy:true,approvedAt:true}});
   const quality=inspectLayeredDraftQuality(design.spec,design.sourceDigest,design.renditionDigest,policy);
   // Close-out Z1: pinned image layers are resolved from the tenant's DAM (digest-checked) and rasterised by the production renderer.
   const refs=layeredImageRefs(design.svg);let svg=design.svg,png:Buffer|null=null;
   if(refs.length){
    const bytes:Record<string,Buffer>={};
    for(const ref of refs){const r=await tx.creativeAssetRevision.findFirst({where:{organizationId:org,id:ref},select:{offlineRasterBase64:true}});
     if(!r?.offlineRasterBase64)throw new ConflictException('Pinned image '+ref+' is no longer available');bytes[ref]=Buffer.from(r.offlineRasterBase64,'base64');}
    try{svg=resolveLayeredImages(design.svg,bytes);}catch(e){throw new ConflictException((e as Error).message);}
    png=await rasterizeSvg(svg);
   }
   return{assetId:asset.id,revisionId:id,version:revision.version,current:asset.version===revision.version,
    quality,brandId:asset.brandId,parentRevisionId:revision.offlineLayeredParentRevisionId,
    spec:design.spec,sourceDigest:design.sourceDigest,renditionDigest:design.renditionDigest,
    svgDataUrl:'data:image/svg+xml;base64,'+Buffer.from(svg,'utf8').toString('base64'),
    ...(png?{pngDataUrl:'data:image/png;base64,'+png.toString('base64'),pinnedImages:refs}:{}),
    ...(design.motionFrames?{motionFrames:design.motionFrames.map(f=>({seconds:f.seconds,digest:f.digest,svgDataUrl:'data:image/svg+xml;base64,'+Buffer.from(f.svg,'utf8').toString('base64')})),motionDurationSeconds:design.motionFrames.reduce((n,f)=>n+f.seconds,0),motionOnly:true,videoEncodingVerified:false}:{}),
    offlineOnly:true,rightsVerified:false,releaseAuthorized:false,externalEffectsAuthorized:false};
  });
 }
 async offlinePreview(organizationId:string,revisionInput:unknown){
  const id=ident(revisionInput,'revision');
  return this.scoped(organizationId,async tx=>{
   const revision=await tx.creativeAssetRevision.findFirst({
    where:{id,organizationId,
     sourceRef:{startsWith:'internal:creative-source/offline/'}
    },select:{assetId:true,id:true,version:true,sourceKind:true,sourceRef:true,
      renditionDigest:true,offlineRasterBase64:true,offlineEditableCopy:true}
   });
   if(!revision?.offlineRasterBase64||!revision.offlineEditableCopy)
    throw new NotFoundException('Offline creative raster not found in tenant');
   const asset=await tx.creativeAsset.findFirst({where:{
    organizationId,id:revision.assetId,status:'ACTIVE'
   },select:{brandId:true,title:true,version:true}});
   if(!asset)throw new NotFoundException('Active offline creative asset not found');
   return {
    assetId:revision.assetId,revisionId:id,version:revision.version,
    current:asset.version===revision.version,brandId:asset.brandId,
    title:asset.title,editableCopy:revision.offlineEditableCopy,
    imageDataUrl:'data:image/png;base64,'+revision.offlineRasterBase64,
    renditionDigest:revision.renditionDigest,
    imageSourceKind:'FLATTENED_EXPORT' as const,editableImageLayers:false as const,
    offlineOnly:true as const,externalEffectsAuthorized:false as const
   };
  });
 }
 async list(organizationId:string,brandIdInput?:unknown){
  const brandId=brandIdInput===undefined?undefined:ident(brandIdInput,'brand');
  return this.scoped(organizationId,tx=>tx.creativeAsset.findMany({
   where:{organizationId,...(brandId?{brandId}:{})},take:100,
   orderBy:{createdAt:'desc'},
   select:{id:true,brandId:true,title:true,version:true,status:true,createdAt:true}
  }));
 }
 async detail(organizationId:string,assetIdInput:unknown){
  const assetId=ident(assetIdInput,'asset');
  return this.scoped(organizationId,async tx=>{
   const asset=await tx.creativeAsset.findFirst({where:{id:assetId,organizationId},
    include:{revisions:{orderBy:{version:'desc'},take:30,select:{
     id:true,version:true,sourceKind:true,renditionDigest:true,
     rightsExpiresAt:true,rightsReviewedBy:true,rightsReviewedAt:true,createdAt:true,
     sourceRef:true,offlineLayeredSpec:true,offlineLayeredSourceDigest:true,offlineLayeredParentRevisionId:true,offlineRenditionParentRevisionId:true,offlineRenditionSourceDigest:true
    }}}});
   if(!asset)throw new NotFoundException('Asset not found in tenant');
   const {revisions,...safe}=asset;
   return{...safe,revisions:revisions.map(({sourceRef,offlineLayeredSpec,...revision})=>({
    ...revision,motionVideo:sourceRef.startsWith('internal:creative-source/motion/'),motionDraft:!!offlineLayeredSpec&&typeof offlineLayeredSpec==='object'&&!Array.isArray(offlineLayeredSpec)&&'motion' in offlineLayeredSpec,layeredPreviewAvailable:sourceRef.startsWith('internal:creative-source/layered/'),offlinePreviewAvailable:sourceRef.startsWith(
     'internal:creative-source/offline/')
   })),externalEffectsAuthorized:false};
  });
 }
 async addRevision(organizationId:string,actorId:string,assetIdInput:unknown,input:{
  sourceKind?:unknown;sourceRef?:unknown;renditionDigest?:unknown;rightsExpiresAt?:unknown;
  expectedVersion?:unknown;
 }){
  ident(actorId,'actor');
  const assetId=ident(assetIdInput,'asset');
  const sourceKind=clean(input?.sourceKind,'source kind',40);
  if(!['EDITABLE_SOURCE','FLATTENED_EXPORT'].includes(sourceKind))
   throw new BadRequestException('Unsupported editable source/export classification');
  const sourceRef=internalRef(input?.sourceRef,'internal:creative-source/','source');
  if(sourceRef.startsWith('internal:creative-source/motion/'))throw new BadRequestException('Use the canonical offline motion route');
  if(sourceRef.startsWith('internal:creative-source/layered/'))throw new BadRequestException('Use the canonical layered draft route');
  const renditionDigest=clean(input?.renditionDigest,'SHA-256 digest',72);
  if(!/^sha256:[0-9a-f]{64}$/.test(renditionDigest))
   throw new BadRequestException('Exact rendition SHA-256 is required');
  const rightsExpiresAt=date(input?.rightsExpiresAt,'rights expiry',730);
  const expected=input?.expectedVersion;
  if(!Number.isSafeInteger(expected)||(expected as number)<0)
   throw new BadRequestException('Current asset version required');
  return this.scoped(organizationId,async tx=>{
   const asset=await tx.creativeAsset.findFirst({where:{organizationId,id:assetId,status:'ACTIVE'}});
   if(!asset)throw new NotFoundException('Active asset not found in tenant');
   if(asset.version!==expected)throw new ConflictException('Asset version has changed');
   const changed=await tx.creativeAsset.updateMany({
    where:{organizationId,id:assetId,status:'ACTIVE',version:asset.version},
    data:{version:{increment:1}}
   });
   if(changed.count!==1)throw new ConflictException('Concurrent asset revision');
   const revision=await tx.creativeAssetRevision.create({data:{
    id:randomUUID(),organizationId,assetId,version:asset.version+1,
    sourceKind,sourceRef,renditionDigest,rightsExpiresAt,createdBy:actorId
   }});
   await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',actorId,
    action:'CREATIVE_ASSET_REVISION_CREATED',objectType:'CreativeAssetRevision',objectId:revision.id,
    correlationId:revision.id,after:{assetId,version:revision.version,
     sourceKind,renditionDigest,rightsExpiresAt:revision.rightsExpiresAt.toISOString(),
     rightsVerified:false,publicationAuthorized:false}}});
   return{revisionId:revision.id,assetId,version:revision.version,rightsVerified:false,
    externalEffectsAuthorized:false};
  });
 }
 async reviewRights(organizationId:string,reviewerId:string,revisionIdInput:unknown,reasonRaw:unknown,comparison?:unknown){
  ident(reviewerId,'reviewer');
  const revisionId=ident(revisionIdInput,'revision');
  const reason=clean(reasonRaw,'rights review rationale',500);
  if(reason.length<12)throw new BadRequestException('Rights review rationale must have 12+ characters');
  return this.scoped(organizationId,async tx=>{
   const revision=await tx.creativeAssetRevision.findFirst({where:{id:revisionId,organizationId}});
   if(!revision)throw new NotFoundException('Asset revision not found in tenant');
   const reviewer=await tx.user.findFirst({where:{id:reviewerId,organizationId,disabledAt:null},
    select:{role:true}});
   if(!reviewer||!['ADMIN','SUPER_ADMIN','MARKETING_DIRECTOR','CMO'].includes(reviewer.role.toUpperCase()))
    throw new ForbiddenException('Qualified independent reviewer required');
   const asset=await tx.creativeAsset.findFirst({where:{
    organizationId,id:revision.assetId}});
   if(!asset)throw new NotFoundException('Asset not found in tenant');
   if(revision.createdBy===reviewerId||asset.createdBy===reviewerId)
    throw new ForbiddenException('Asset creator cannot review own rights');
   const motion=revision.offlineLayeredSpec?renderOfflineLayeredSpec(revision.offlineLayeredSpec):null;
   if(motion?.motionFrames){
    const a=comparison as {motionReviewed?:unknown;sourceDigest?:unknown;renditionDigest?:unknown;frameDigests?:unknown}|undefined;
    if(asset.version!==revision.version||motion.sourceDigest!==revision.offlineLayeredSourceDigest||motion.renditionDigest!==revision.renditionDigest||a?.motionReviewed!==true||a.sourceDigest!==motion.sourceDigest||a.renditionDigest!==motion.renditionDigest||JSON.stringify(a.frameDigests)!==JSON.stringify(motion.motionFrames.map(f=>f.digest)))throw new ConflictException('Independent exact motion scene comparison required');
   }
   if(revision.offlineMotionVideoBase64){
    const a=comparison as {motionVideoReviewed?:unknown;sourceDigest?:unknown;renditionDigest?:unknown;parentRevisionId?:unknown;frameDigests?:unknown}|undefined;
    const p=await tx.creativeAssetRevision.findFirst({where:{organizationId,id:revision.offlineRenditionParentRevisionId??'',assetId:asset.id}});
    const d=p?.offlineLayeredSpec?renderOfflineLayeredSpec(p.offlineLayeredSpec):null;
    const proof=await tx.verifiedMediaEvidence.findUnique({where:{organizationId_creativeAssetRevisionId:{organizationId,creativeAssetRevisionId:revisionId}}});
    if(asset.version!==revision.version||!p||p.createdBy===reviewerId||!d?.motionFrames||d.sourceDigest!==revision.offlineRenditionSourceDigest||a?.motionVideoReviewed!==true||a.parentRevisionId!==p.id||a.sourceDigest!==d.sourceDigest||a.renditionDigest!==revision.renditionDigest||JSON.stringify(a.frameDigests)!==JSON.stringify(d.motionFrames.map(f=>f.digest))||proof?.status!=='VERIFIED_READBACK'||proof.evidenceOrigin!=='OFFLINE_DB_VIDEO'||proof.sha256Digest!==revision.renditionDigest)throw new ConflictException('Independent exact video comparison and current byte readback required');
   }else if(revision.offlineRenditionParentRevisionId){
    const attestation=comparison as {parentRevisionId?:unknown;sourceDigest?:unknown;renditionDigest?:unknown;visuallyCompared?:unknown}|undefined;
    const parent=await tx.creativeAssetRevision.findFirst({where:{id:revision.offlineRenditionParentRevisionId,organizationId,assetId:asset.id}});
    const media=await tx.verifiedMediaEvidence.findUnique({where:{organizationId_creativeAssetRevisionId:{organizationId,creativeAssetRevisionId:revisionId}}});
    if(!parent||parent.createdBy===reviewerId||asset.version!==revision.version||attestation?.visuallyCompared!==true||attestation.parentRevisionId!==parent.id||attestation.sourceDigest!==revision.offlineRenditionSourceDigest||attestation.renditionDigest!==revision.renditionDigest||media?.status!=='VERIFIED_READBACK'||media.evidenceOrigin!=='OFFLINE_DB_RASTER'||media.sha256Digest!==revision.renditionDigest)
     throw new ConflictException('Independent exact source comparison and current raster readback required');
   }
   if(revision.rightsReviewedAt)return{revisionId,alreadyReviewed:true,externalEffectsAuthorized:false};
   if(revision.rightsExpiresAt<=new Date())throw new ConflictException('Rights have expired');
   const changed=await tx.creativeAssetRevision.updateMany({
    where:{id:revisionId,organizationId,rightsReviewedAt:null},
    data:{rightsReviewedBy:reviewerId,rightsReviewedAt:new Date()}
   });
   if(changed.count!==1)throw new ConflictException('Rights review decided concurrently');
   await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',actorId:reviewerId,
    action:'CREATIVE_RIGHTS_REVIEWED',objectType:'CreativeAssetRevision',objectId:revisionId,
    correlationId:revisionId,after:{reviewerId,reason,rightsExpiresAt:revision.rightsExpiresAt.toISOString(),
     ...(revision.offlineMotionVideoBase64?{motionVideoComparisonAttested:true,parentRevisionId:revision.offlineRenditionParentRevisionId,sourceDigest:revision.offlineRenditionSourceDigest,renditionDigest:revision.renditionDigest,videoEncodingVerified:false,releaseAuthorized:false}:revision.offlineRenditionParentRevisionId?{visualComparisonAttested:true,parentRevisionId:revision.offlineRenditionParentRevisionId,sourceDigest:revision.offlineRenditionSourceDigest,renditionDigest:revision.renditionDigest}:{}),
     ...(motion?.motionFrames?{motionReviewed:true,sourceDigest:motion.sourceDigest,renditionDigest:motion.renditionDigest,frameDigests:motion.motionFrames.map(f=>f.digest),videoEncodingVerified:false,releaseAuthorized:false}:{}),
     externalEffectsAuthorized:false}}});
   return{revisionId,rightsReviewed:true,externalEffectsAuthorized:false};
  });
 }
 async submitForApproval(organizationId:string,actorId:string,revisionIdInput:unknown,input:CreativeApprovalInput){
  return this.scoped(organizationId,tx=>submitCreativeApprovalIn(tx,organizationId,actorId,revisionIdInput,input));
 }
 async reviewApprovalState(organizationId:string,approvalIdInput:unknown){
  const approvalId=ident(approvalIdInput,'approval');
  return this.scoped(organizationId,async tx=>{
   const approval=await tx.approval.findFirst({where:{
    id:approvalId,organizationId,objectType:'CreativeAssetRevision'}});
   if(!approval||!approval.creativeAssetRevisionId)
    throw new NotFoundException('Creative approval not found');
   const revision=await tx.creativeAssetRevision.findFirst({where:{
    id:approval.creativeAssetRevisionId,organizationId}});
   const asset=revision&&await tx.creativeAsset.findFirst({where:{
    id:revision.assetId,organizationId,status:'ACTIVE'}});
   const scope=approval.scope;
   const brandMaster=await tx.brandMasterRevision.findFirst({where:{
    organizationId,status:'APPROVED'},orderBy:{version:'desc'},select:{version:true}});
   const brand=asset&&await tx.brand.findFirst({where:{
    id:asset.brandId,organizationId,status:'ACTIVE'},select:{id:true}});
   const current=!!revision&&!!asset&&!!brand&&!!brandMaster&&isExactCreativeScope(scope)&&
    scope.policyVersion==='v'+brandMaster.version&&
    asset.version===revision.version&&revision.rightsReviewedAt!==null&&
    revision.rightsExpiresAt>new Date()&&approval.scopeExpiresAt!==null&&
    approval.scopeExpiresAt>new Date()&&
    Date.parse(scope.expiresAt)>Date.parse(scope.scheduledAt)+EXACT_APPROVAL_EXECUTION_GRACE_MS&&
    approval.scopeExpiresAt.getTime()===Date.parse(scope.expiresAt)&&
    scope.revisionId===revision.id&&scope.brandId===asset.brandId&&
    scope.renditionDigest===revision.renditionDigest&&scope.sourceRef===revision.sourceRef&&
    scope.revisionVersion===revision.version&&
    exactCreativeScopeHash(scope)===approval.scopeDigest;
   return{approvalId,decision:approval.decision,scopeCurrent:current,
    humanDecisionValid:current&&approval.decision==='APPROVED',
    externallyExecutable:false,externalEffectsAuthorized:false};
  });
 }
}

/** Close-out Y1: native DAM creation from an independently qualified structured template.
 * The caller has validated the exact source, grant, brand, template and reviewer pins
 * inside this transaction. New asset and revision deliberately have no approval or rights review.
 */
export async function createTemplateDraftIn(tx:Prisma.TransactionClient,actor:VerifiedIdentity,
 source:CreativeAssetRevision&{asset:{brandId:string}},template:CreativeTemplate,
 design:ReturnType<typeof renderOfflineLayeredSpec>,rightsExpiresAt:Date){
 const organizationId=actor.organizationId,assetId=randomUUID(),revisionId=randomUUID();
 await tx.creativeAsset.create({data:{id:assetId,organizationId,brandId:source.asset.brandId,
  title:template.title,status:'ACTIVE',version:1,createdBy:actor.userId}});
 await tx.creativeAssetRevision.create({data:{id:revisionId,organizationId,assetId,version:1,
  sourceKind:'EDITABLE_SOURCE',sourceRef:'internal:creative-source/layered/'+revisionId,
  renditionDigest:design.renditionDigest,offlineLayeredSpec:design.spec,
  offlineLayeredSourceDigest:design.sourceDigest,offlineLayeredParentRevisionId:source.id,
  rightsExpiresAt,createdBy:actor.userId}});
 const receipt={assetId,revisionId,version:1,sourceRevisionId:source.id,sourceDigest:design.sourceDigest,
  renditionDigest:design.renditionDigest,approvalInherited:false,rightsVerified:false,externalEffectsAuthorized:false};
 await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',actorId:actor.userId,
  action:'Y1_TEMPLATE_DRAFT_CREATED',objectType:'CreativeAssetRevision',objectId:revisionId,
  correlationId:revisionId,after:receipt}});
 return receipt;
}

export type CreativeApprovalInput={channel?:unknown;destinationRef?:unknown;audienceRef?:unknown;policyVersion?:unknown;scheduledAt?:unknown;expiresAt?:unknown};
/** Close-out round 2 (E07): the exact creative approval request, usable inside a caller's tenant transaction. */
export async function submitCreativeApprovalIn(tx:Prisma.TransactionClient,organizationId:string,actorId:string,revisionIdInput:unknown,input:CreativeApprovalInput){
  ident(actorId,'actor');const revisionId=ident(revisionIdInput,'revision');
  const channel=clean(input?.channel,'channel',20);
  if(!['SOCIAL','EMAIL','WEB'].includes(channel))
   throw new BadRequestException('Supported campaign channel required');
  const destinationRef=internalRef(input?.destinationRef,'internal:connected-destination/','destination');
  const audienceRef=internalRef(input?.audienceRef,'internal:audience-snapshot/','audience');
  const policyVersion=clean(input?.policyVersion,'policy version',24);
  if(!/^v[0-9]{1,9}$/.test(policyVersion))throw new BadRequestException('Policy version required');
  const scheduledAt=date(input?.scheduledAt,'schedule',90);
  const expiresAt=date(input?.expiresAt,'approval expiry',90);
  if(expiresAt.getTime()<=scheduledAt.getTime()+EXACT_APPROVAL_EXECUTION_GRACE_MS)
   throw new BadRequestException('Approval expiry must extend at least five minutes after the scheduled release');
  {
   const revision=await tx.creativeAssetRevision.findFirst({where:{id:revisionId,organizationId}});
   if(!revision)throw new NotFoundException('Asset revision not found in tenant');
   if(revision.offlineMotionVideoBase64||revision.sourceRef.startsWith('internal:creative-source/motion/'))throw new ConflictException('Offline motion video cannot authorize publication');
   if(revision.offlineLayeredSpec!=null)throw new ConflictException('Layered draft requires a separately verified release rendition; no publication approval');
   const asset=await tx.creativeAsset.findFirst({where:{id:revision.assetId,organizationId,status:'ACTIVE'}});
   const brand=asset&&await tx.brand.findFirst({where:{
    id:asset.brandId,organizationId,status:'ACTIVE'}});
   if(!asset||!brand||asset.version!==revision.version)
    throw new ConflictException('Current active brand/asset revision required');
   const brandMaster=await tx.brandMasterRevision.findFirst({where:{
    organizationId,status:'APPROVED'},orderBy:{version:'desc'},select:{version:true,rules:true}});
   if(!brandMaster||policyVersion!=='v'+brandMaster.version)
    throw new ConflictException('Current approved Brand Master version required');
   if(!revision.rightsReviewedAt||revision.rightsExpiresAt<=scheduledAt)
    throw new ConflictException('Reviewed rights must cover the scheduled campaign');
   const scope:ExactCreativeScope={
    assetId:asset.id,revisionId,revisionVersion:revision.version,brandId:asset.brandId,
    renditionDigest:revision.renditionDigest,sourceRef:revision.sourceRef,
    channel:channel as ExactCreativeScope['channel'],destinationRef,audienceRef,
    policyVersion,scheduledAt:scheduledAt.toISOString(),expiresAt:expiresAt.toISOString()
   };
   if(!isExactCreativeScope(scope))throw new BadRequestException('Invalid immutable approval scope');
   const scopeDigest=exactCreativeScopeHash(scope);
   const pending=await tx.approval.findFirst({where:{
    organizationId,objectType:'CreativeAssetRevision',objectId:revision.id,decision:'PENDING'
   }});
   if(pending){
    if(pending.scopeDigest===scopeDigest)return{
     approvalId:pending.id,scopeDigest,replay:true,externalEffectsAuthorized:false};
    throw new ConflictException('A different pending approval scope already exists');
   }
   const approval=await tx.approval.create({data:{
    id:randomUUID(),organizationId,objectType:'CreativeAssetRevision',objectId:revision.id,
    creativeAssetRevisionId:revision.id,requiredAuthority:'HUMAN_CREATIVE_RELEASE',
    riskLevel:'R2',requestedBy:actorId,scopeDigest,scope,scopeExpiresAt:expiresAt,requiredSteps:await snapshotApprovalSteps(tx,organizationId,{objectType:'CREATIVE',risk:'R2',...approvalMetadataContext(brandMaster.rules),channel:scope.channel},actorId)
   }});
   await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',actorId,
    action:'CREATIVE_APPROVAL_REQUESTED',objectType:'CreativeAssetRevision',objectId:revision.id,
    correlationId:approval.id,after:{scopeDigest,approvalId:approval.id,
     brandId:asset.brandId,revisionVersion:revision.version,channel,
     externalEffectsAuthorized:false}}});
   return{approvalId:approval.id,scopeDigest,replay:false,externalEffectsAuthorized:false};
  }
}
