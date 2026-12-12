// Blueprint: E15/AG-SOCIAL
import {requireBrand,requireApprovalBrand,brandedApprovalsWhere} from './brand-access.js';
import { credentialExpiredAt } from './credential-expiry.js';
import {generationPublishReasons} from './generation-publish.guard.js';
import {resolveEffectivePermissions} from './effective-permissions.js';
import {campaignApprovalBudget,requestConfiguredGate} from './configured-approval-gates.js';
import {rightsClearance} from './rights-clearance.js';
import {CAMPAIGN_EXECUTABLE_STATUSES,isCampaignExecutable} from '@medsol/domain';
import {effectiveSettingsInTransaction,externalEffectsDenied} from './settings.service.js';
import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import {createHash,randomUUID} from 'node:crypto';
import {PrismaService} from './prisma.service.js';
import {EXACT_APPROVAL_EXECUTION_GRACE_MS,exactCreativeScopeHash,isExactCreativeScope} from './exact-creative-scope.js';
import {providerClaimDigest} from './provider-claim-digest.js';
import {assertSocialSimulationScenario,simulateProviderTransport} from './social-provider-simulation.js';
import {liveConnectorDecision} from '@medsol/contracts';
import {ConnectorBlockedError,type HttpTransport} from './connectors/live-connector-transport.js';
import {isApprovedSocialProvider,SOCIAL_CONNECTOR_FOR_PROVIDER,socialAdapterFor} from './connectors/social-adapters.js';
import type {OfficialSocialPublishingAdapter} from './official-social-publishing.port.js';
import {
 authorizeCommercialScope,evaluateSocialPublishingRelease
} from '@medsol/policy';
import {hasMarketingPermission} from './marketing-permissions.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {editorialCalendar,type EditorialEntry} from './editorial-calendar.js';
import {parseRescheduleTime,requestRescheduleIn,supersededApprovalIds} from './calendar-reschedule.js';
import {assertActorPermissionInTenantTransaction} from './tenant-role-policy.service.js';

/**
 * R2 publication intent is the owner of the *desired* campaign channel action.
 * It is not the event transport, creative store, approval ledger, metrics store
 * or provider connector. No outbound API or external-effect escape hatch exists.
 */
const id=(v:unknown,name:string,max=128)=>{
 if(typeof v!=='string'||!v.trim()||v.length>max||!/^[A-Za-z0-9_-]+$/.test(v))
  throw new BadRequestException('Invalid '+name);
 return v;
};
const SANDBOX_LIMITATIONS=[
 'unverified_media_bytes_and_editable_source',
 'provider_account_credentials_and_scopes_unconnected',
 'audience_consent_and_suppression_not_verified',
 'customer_tenant_identity_and_global_row_level_security_incomplete',
 'external_delivery_feature_flag_permanently_disabled_in_this_tranche'
] as const;
/** Live dispatch may only run inside the approved execution window: at/after the approved
 * scheduledAt and strictly before both the approved scope expiry and any approval scopeExpiresAt. */
export function liveDispatchWindowBlock(scope:{scheduledAt:string;expiresAt:string},approvalExpiresAt:Date|null,now:number):string|null{
 const scheduled=Date.parse(scope.scheduledAt),expires=Date.parse(scope.expiresAt);
 if(!Number.isFinite(scheduled)||!Number.isFinite(expires))return 'Approved schedule window is invalid';
 if(now<scheduled)return 'Live dispatch refused: the approved schedule time ('+scope.scheduledAt+') has not been reached';
 const limit=Math.min(expires,approvalExpiresAt?approvalExpiresAt.getTime():Infinity);
 if(now>=limit)return 'Live dispatch refused: the approval or publication window has expired';
 return null;
}
/** The live adapters send text only (no media hosting/upload exists yet). A publication whose
 * approved creative revision carries media (raster image, layered design or video render) would be
 * posted WITHOUT the approved creative, so it is refused. Only reference-only (no stored media)
 * revisions, whose approved content is the copy text, can go live. */
export function liveDispatchMediaBlock(revision:{sourceKind:string;offlineRasterBase64:string|null;offlineLayeredSpec:unknown}):string|null{
 const hasMedia=revision.sourceKind==='VIDEO_RENDER'||revision.offlineRasterBase64!==null||
  (revision.offlineLayeredSpec!==null&&revision.offlineLayeredSpec!==undefined);
 return hasMedia?'Live dispatch refused: the approved creative includes an image or video, and media upload to providers is not available yet. Only text-only publications can be sent live.':null;
}
export type PublicationPreflight={
 publicationId:string;internalReady:boolean;externalReady:false;
 independentlyVerified:false;externalEffectsAuthorized:false;
 reasons:string[];limitations:readonly string[];
 integrationEvidence:{
  destinationRegistered:boolean;destinationStatus:string|null;providerKey:string|null;
  mediaBytesReadbackVerified:boolean;mediaObjectVersion:string|null;
  mediaMalwareScanClean:boolean;mediaSyntheticOnly:boolean;
  encryptedTokenReceivedPendingAttestation:boolean;
  accountReadbackObserved:boolean;accountReadbackFresh:boolean;
  customerDestinationBound:false;
  providerCredentialsVerified:false;providerPublishingCapabilityVerified:false;
  verifiedExternalDestination:false;
 };
};
type Tx=Prisma.TransactionClient;
@Injectable()
export class CampaignPublicationService{
 constructor(private readonly db:PrismaService){}
 /** E16 test seams only: server env and HTTP transport for live connectors. */
 connectorEnv:Readonly<Record<string,string|undefined>>|undefined;
 connectorTransport:HttpTransport|undefined;
 private liveAdapter(provider:'META_GRAPH'|'LINKEDIN',settings:Record<string,unknown>,connectionId:string,accountRef:string):OfficialSocialPublishingAdapter{
  return socialAdapterFor(provider,{ctx:{companySettings:settings,
   ...(this.connectorEnv?{env:this.connectorEnv}:{}),...(this.connectorTransport?{transport:this.connectorTransport}:{})},
   accountRefFor:id=>{if(id!==connectionId)throw new ConflictException('Connection mismatch');return accountRef;}});
 }
 private scoped<T>(organizationId:string,work:(tx:Tx)=>Promise<T>):Promise<T>{
  id(organizationId,'tenant');
  // The callback is database-only and rollback-atomic: never include provider
  // calls or any external effect in this bounded serialization retry.
  return (async()=>{
   for(let attempt=0;attempt<4;attempt++){
    try{
     return await this.db.$transaction(async tx=>{
      await tx.$queryRaw`SELECT set_config('app.marketing_tenant_id', ${organizationId}, true)`;
      return work(tx);
     },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
    }catch(error){
     if((error as {code?:string})?.code!=='P2034'||attempt===3)throw error;
     await new Promise(resolve=>setTimeout(resolve,10*(attempt+1)));
    }
   }
   throw new Error('Publication transaction retry budget exhausted');
  })();
 }
 private async check(tx:Tx,organizationId:string,pub:{
  id:string;campaignId:string;creativeAssetRevisionId:string;approvalId:string;scopeDigest:string;copyVariantId:string|null;copyVariantVersion:number|null
 }):Promise<PublicationPreflight>{
  const reasons:string[]=[];
  const [campaign,revision,approval,master,campaignApproval,copy]=await Promise.all([
   tx.campaign.findFirst({where:{organizationId,id:pub.campaignId}}),
   tx.creativeAssetRevision.findFirst({where:{organizationId,id:pub.creativeAssetRevisionId}}),
   tx.approval.findFirst({where:{organizationId,id:pub.approvalId}}),
   tx.brandMasterRevision.findFirst({where:{organizationId,status:'APPROVED'},
    orderBy:{version:'desc'},select:{version:true}}),
   tx.approval.findFirst({where:{organizationId,objectType:'Campaign',objectId:pub.campaignId,
    decision:'APPROVED'},select:{id:true,decidedBy:true}}),
   pub.copyVariantId?tx.copyVariant.findFirst({where:{organizationId,id:pub.copyVariantId,campaignId:pub.campaignId,channel:'SOCIAL',status:'APPROVED'},select:{version:true}}):null
  ]);
  if(!copy||copy.version!==pub.copyVariantVersion)reasons.push('current_approved_campaign_copy_required');
  if(!campaign||!isCampaignExecutable(campaign.status))reasons.push('human_approved_campaign_required');
  if(!campaignApproval?.decidedBy)reasons.push('recorded_campaign_human_approval_required');
  if(!campaign?.brandId)reasons.push('campaign_must_bind_tenant_brand');
  if(!revision)reasons.push('creative_revision_missing');
  // Close-out round 2 (E07): a slot that was moved to a new approved time can no longer be published at the old one.
  if((await supersededApprovalIds(tx,organizationId,[pub.approvalId])).size)reasons.push('approval_superseded_by_reschedule');
  if(!approval||approval.decision!=='APPROVED'||approval.objectType!=='CreativeAssetRevision'||
      approval.objectId!==pub.creativeAssetRevisionId||
      approval.creativeAssetRevisionId!==pub.creativeAssetRevisionId)
   reasons.push('independent_human_creative_approval_required');
  const asset=revision?await tx.creativeAsset.findFirst({where:{
   organizationId,id:revision.assetId,status:'ACTIVE'}}):null;
  const brand=asset?await tx.brand.findFirst({where:{
   organizationId,id:asset.brandId,status:'ACTIVE'}}):null;
  if(!asset||!brand||campaign?.brandId!==asset.brandId||asset.version!==revision?.version)
   reasons.push('current_same_brand_asset_required');
  // A generated asset is held to the digest its own approval covers, through this path and not only through
  // the guard's direct callers: a job that was approved and then had its bytes swapped is refused here.
  if(revision){
   const generationJob=await tx.generationJob.findFirst({where:{organizationId,assetRevisionId:revision.id},
    select:{id:true,state:true,assetDigest:true,assetRevisionId:true,approvalId:true,scopeDigest:true}});
   if(generationJob){
    const generationApproval=generationJob.approvalId?await tx.approval.findFirst({where:{organizationId,id:generationJob.approvalId},
     select:{id:true,decision:true,scopeDigest:true}}):null;
    reasons.push(...generationPublishReasons(generationJob,{id:revision.id,renditionDigest:revision.renditionDigest},generationApproval));
   }
  }
  const scope=approval?.scope;
  if(!isExactCreativeScope(scope)||!approval?.scopeDigest||
      approval.scopeDigest!==pub.scopeDigest||
      (isExactCreativeScope(scope)&&exactCreativeScopeHash(scope)!==pub.scopeDigest))
   reasons.push('unchanged_exact_version_approval_digest_required');
  if(isExactCreativeScope(scope)){
   if(scope.channel!=='SOCIAL')reasons.push('only_social_sandbox_supported');
   if(!revision||!asset||scope.assetId!==asset.id||scope.revisionId!==revision.id||
      scope.revisionVersion!==revision.version||
      scope.brandId!==asset.brandId||scope.renditionDigest!==revision.renditionDigest||
      scope.sourceRef!==revision.sourceRef)
    reasons.push('creative_approval_source_mismatch');
   if(!master||scope.policyVersion!=='v'+master.version)
    reasons.push('current_approved_brand_master_required');
   const now=Date.now();
   if(Date.parse(scope.expiresAt)<=now||Date.parse(scope.scheduledAt)<=now||
      Date.parse(scope.expiresAt)<=Date.parse(scope.scheduledAt)+EXACT_APPROVAL_EXECUTION_GRACE_MS||
      !approval?.scopeExpiresAt||approval.scopeExpiresAt.getTime()!==Date.parse(scope.expiresAt))
    reasons.push('current_schedule_and_approval_expiry_required');
   if(!revision?.rightsReviewedAt||revision.rightsExpiresAt.getTime()<=Date.parse(scope.scheduledAt))
    reasons.push('reviewed_media_rights_covering_scheduled_time_required');
   if(approval?.requestedBy&&approval.requestedBy===approval.decidedBy)
    reasons.push('maker_checker_separation_required');
   if(asset&&(approval?.decidedBy===asset.createdBy||approval?.decidedBy===revision?.createdBy))
    reasons.push('independent_media_approver_required');
  }
  // Close-out Z3: one rights owner for every release path (asset-wide attachments, flagged uses, expiry).
  if(!(await rightsClearance(tx,organizationId,{assetRevisionIds:[pub.creativeAssetRevisionId],campaignIds:[pub.campaignId]})).clear)
   reasons.push('rights_clearance_required');
  // Observation-only R2B preflight: the absence of verified provider
  // credentials cannot be filled by a model, client-declared capability,
  // registered destination or the synthetic sandbox receipt.
  const connection=isExactCreativeScope(scope)?await tx.integrationConnection.findFirst({
   where:{organizationId,brandId:scope.brandId,destinationRef:scope.destinationRef}}):null;
  const evidence=isExactCreativeScope(scope)?await tx.verifiedMediaEvidence.findUnique({
   where:{organizationId_creativeAssetRevisionId:{
    organizationId,creativeAssetRevisionId:scope.revisionId}}}):null;
  const pendingCredential=connection?await tx.providerCredential.findUnique({where:{
   organizationId_integrationConnectionId:{
    organizationId,integrationConnectionId:connection.id
   }},select:{status:true,tokenExpiresAt:true}}):null;
  const accountObservation=connection?await tx.providerAccountObservation.findFirst({where:{
   organizationId,integrationConnectionId:connection.id},
   select:{status:true,expiresAt:true,providerCredentialId:true}}):null;
  const matchingEvidence=!!evidence&&evidence.status==='VERIFIED_READBACK'&&
   !!revision&&evidence.sourceRef===revision.sourceRef&&
   evidence.sha256Digest===revision.renditionDigest&&
   isExactCreativeScope(scope)&&evidence.sha256Digest===scope.renditionDigest;
  return{publicationId:pub.id,internalReady:reasons.length===0,externalReady:false,
   independentlyVerified:false,externalEffectsAuthorized:false,reasons,
   limitations:SANDBOX_LIMITATIONS,
   integrationEvidence:{
    destinationRegistered:!!connection,
    destinationStatus:connection?.status??null,
    providerKey:connection?.providerKey??null,
    mediaBytesReadbackVerified:matchingEvidence,
    mediaObjectVersion:matchingEvidence?evidence!.objectVersion:null,
    mediaMalwareScanClean:matchingEvidence&&evidence?.malwareScanStatus==='CLEAN',
    mediaSyntheticOnly:evidence?.evidenceOrigin==='OFFLINE_DB_RASTER',
    encryptedTokenReceivedPendingAttestation:connection?.status==='PENDING_VERIFICATION'&&
      pendingCredential?.status==='PENDING_ATTESTATION'&&
      !credentialExpiredAt(pendingCredential.tokenExpiresAt,new Date()),
    accountReadbackObserved:!!accountObservation,
    accountReadbackFresh:connection?.status==='PENDING_VERIFICATION'&&
      pendingCredential?.status==='PENDING_ATTESTATION'&&
      !credentialExpiredAt(pendingCredential.tokenExpiresAt,new Date())&&
      !!accountObservation&&accountObservation.status==='OBSERVED'&&
      accountObservation.expiresAt>new Date(),
    customerDestinationBound:false as const,
    providerCredentialsVerified:false as const,
    providerPublishingCapabilityVerified:false as const,
    verifiedExternalDestination:false as const
   }};
 }
 async prepare(organizationId:string,actorId:string,raw:{
  campaignId?:unknown;approvalId?:unknown;requestKey?:unknown;copyVariantId?:unknown
 }){
  id(actorId,'authenticated actor');
  const campaignId=id(raw?.campaignId,'campaign'),approvalId=id(raw?.approvalId,'approval');
  const requestKey=id(raw?.requestKey,'idempotency key',160);
  const copyVariantId=raw.copyVariantId===undefined?undefined:id(raw.copyVariantId,'copy variant');
  const oneAttempt=()=>this.scoped(organizationId,async tx=>{
   const existing=await tx.campaignPublication.findUnique({where:{
    organizationId_requestKey:{organizationId,requestKey}}});
   if(existing){
    if(existing.campaignId!==campaignId||existing.approvalId!==approvalId||copyVariantId!==undefined&&existing.copyVariantId!==copyVariantId)
     throw new ConflictException('Idempotency key reused with different publication scope');
    return{publicationId:existing.id,status:existing.status,replayed:true,
     externalEffectsAuthorized:false};
   }
   const approval=await tx.approval.findFirst({where:{organizationId,id:approvalId}});
   if(!approval||!approval.creativeAssetRevisionId||!approval.scopeDigest)
    throw new NotFoundException('Exact creative approval not found in tenant');
   const copy=await tx.copyVariant.findFirst({where:{organizationId,campaignId,channel:'SOCIAL',status:'APPROVED',...(copyVariantId?{id:copyVariantId}:{})},orderBy:[{updatedAt:'desc'},{id:'desc'}],select:{id:true,version:true}});
   if(!copy)throw new ConflictException('Approved copy for this campaign is required');
   const publication={id:randomUUID(),campaignId,copyVariantId:copy.id,copyVariantVersion:copy.version,creativeAssetRevisionId:approval.creativeAssetRevisionId,
    approvalId,scopeDigest:approval.scopeDigest};
   const preflight=await this.check(tx,organizationId,publication);
   if(!preflight.internalReady)
    throw new ConflictException('Creative publication preflight denied: '+preflight.reasons.join(', '));
   const pendingApprovalId=await requestConfiguredGate(tx,{organizationId,requestedBy:actorId,objectType:'PublicationPlan',objectId:campaignId,
    key:requestKey,context:{objectType:'PUBLICATION',risk:'R2',channel:'SOCIAL',...await campaignApprovalBudget(tx,organizationId,campaignId)},
    resume:{campaignId,approvalId,requestKey},
    evidence:[approvalId,approval.scopeDigest,copy.id,copy.version]});

   if(pendingApprovalId)return{publicationId:null,status:'APPROVAL_PENDING' as const,approvalId:pendingApprovalId,replayed:false,externalEffectsAuthorized:false};
   try{
    const created=await tx.campaignPublication.create({data:{
     ...publication,organizationId,requestKey,createdBy:actorId,status:'PREPARED'
    }});
    await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',actorId,
     action:'CAMPAIGN_PUBLICATION_PREPARED',objectType:'CampaignPublication',objectId:created.id,
     correlationId:created.id,after:{campaignId,approvalId,copyVariantId:copy.id,copyVariantVersion:copy.version,scopeDigest:approval.scopeDigest,
      status:'PREPARED',externalEffectsAuthorized:false}}});
    await tx.outboxEvent.create({data:{organizationId,eventId:randomUUID(),
     eventType:'CampaignPublicationPreparedInternal',aggregateType:'CampaignPublication',
     aggregateId:created.id,correlationId:created.id,
     payload:{publicationId:created.id,campaignId,scopeDigest:approval.scopeDigest,
      mode:'SANDBOX_ONLY',externalEffectsAuthorized:false}}});
    return{publicationId:created.id,status:'PREPARED',replayed:false,
     externalEffectsAuthorized:false};
   }catch(e){
    if((e as {code?:string})?.code==='P2002')
     throw new ConflictException('Publication plan already exists for this exact approval or request key');
    throw e;
   }
  });
  // Only internal creation is retried: no provider invocation, uncertain remote
  // outcome, approval decision or irreversible effect occurs in this scope.
  // PostgreSQL SSI can abort a valid serializable transaction under concurrent
  // readers/workers. Existing requestKey+approval uniqueness provides replay fence.
  for(let attempt=0;attempt<3;attempt++){
   try{return await oneAttempt();}
   catch(error){
    if((error as {code?:string})?.code!=='P2034'||attempt===2)throw error;
   }
  }
  throw new ConflictException('Internal publication prepare exhausted safe retry budget');
 }
 async list(organizationId:string,campaignIdInput?:unknown){
  const campaignId=campaignIdInput===undefined?undefined:id(campaignIdInput,'campaign');
  return this.scoped(organizationId,tx=>tx.campaignPublication.findMany({
   where:{organizationId,...(campaignId?{campaignId}:{})},take:100,
   orderBy:{createdAt:'desc'},select:{id:true,campaignId:true,approvalId:true,
    creativeAssetRevisionId:true,status:true,version:true,createdAt:true,updatedAt:true}
  }));
 }
 async creativeChoices(identity:VerifiedIdentity,raw:unknown){
  const query=raw as Record<string,unknown>|undefined;
  if(!query||Object.keys(query).some(key=>key!=='campaignId'))throw new BadRequestException('Choose an approved campaign');
  const organizationId=identity.organizationId,campaignId=id(query.campaignId,'campaign'),now=new Date();
  return this.scoped(organizationId,async tx=>{
   await assertActorPermissionInTenantTransaction(tx,identity,'MANAGE_CAMPAIGN');
   const campaign=await tx.campaign.findFirst({where:{organizationId,id:campaignId,status:{in:[...CAMPAIGN_EXECUTABLE_STATUSES]}},select:{brandId:true}});
   if(!campaign?.brandId)return [];
   const candidates=await tx.approval.findMany({where:{organizationId,objectType:'CreativeAssetRevision',decision:'APPROVED',
    scopeExpiresAt:{gt:now},
    creativeAssetRevision:{asset:{brandId:campaign.brandId}}},orderBy:[{decidedAt:'desc'},{id:'asc'}],take:200,
    include:{creativeAssetRevision:{include:{asset:{select:{id:true,title:true,status:true,version:true}}}}}});
   const superseded=await supersededApprovalIds(tx,organizationId,candidates.map(row=>row.id));
   return candidates.flatMap(row=>{
    const scope=row.scope,revision=row.creativeAssetRevision,asset=revision?.asset;
    if(!isExactCreativeScope(scope)||!revision||!asset||asset.status!=='ACTIVE'||asset.version!==revision.version||
     scope.brandId!==campaign.brandId||scope.revisionId!==revision.id||scope.revisionVersion!==revision.version||
     exactCreativeScopeHash(scope)!==row.scopeDigest||superseded.has(row.id))return [];
    return [{id:row.id,name:asset.title+' · v'+revision.version+' · '+scope.channel}];
   });
  });
 }
 /** Derive the editorial calendar from the existing immutable approval
  * schedule, not a parallel calendar database or mutable dispatch authority. */
 async editorialCalendarBrands(identity:VerifiedIdentity){
  const organizationId=identity.organizationId;
  return this.scoped(organizationId,async tx=>{
   await assertActorPermissionInTenantTransaction(tx,identity,'READ_AUDIT');
   const scope=(await resolveEffectivePermissions(tx,identity)).brandScope;
   return {
    brands:await tx.brand.findMany({
     where:{organizationId,status:'ACTIVE',...(scope==='ALL'?{}:{id:{in:scope}})},select:{id:true,name:true},orderBy:[{name:'asc'},{id:'asc'}],take:200,
    }),
    externalEffectsAuthorized:false,
   };
  });
 }

 async calendar(organizationId:string,identity:VerifiedIdentity,raw:unknown){
  if(!identity||identity.organizationId!==organizationId)throw new ForbiddenException('Verified editorial operator required');
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).some(k=>!['brandId','start','end','spacingMinutes'].includes(k)))
   throw new BadRequestException('Bounded editorial calendar query required');
  const r=raw as Record<string,unknown>,brandId=id(r.brandId,'brand');
  const now=new Date();
  const parse=(value:unknown)=>{
   if(typeof value!=='string'||!Number.isFinite(Date.parse(value))||new Date(value).toISOString()!==value)
    throw new BadRequestException('Exact UTC ISO calendar bounds required');
   return value;
  };
  const start=parse(r.start),end=parse(r.end),spacing=Number(r.spacingMinutes);
  if(Date.parse(start)<now.getTime()-86400000||Date.parse(end)>now.getTime()+90*86400000||
     Date.parse(end)<=Date.parse(start)||Date.parse(end)-Date.parse(start)>31*86400000||
     typeof r.spacingMinutes!=='string'||!/^\d{2,4}$/.test(r.spacingMinutes)||!Number.isSafeInteger(spacing)||spacing<15||spacing>1440)
   throw new BadRequestException('Calendar window maximum 31 days; 15–1440 minute spacing required');
  return this.scoped(organizationId,async tx=>{
   await assertActorPermissionInTenantTransaction(tx,identity,'READ_AUDIT');
   requireBrand((await resolveEffectivePermissions(tx,identity)).brandScope,brandId);
   const brand=await tx.brand.findFirst({where:{organizationId,id:brandId,status:'ACTIVE'}});
   if(!brand)throw new NotFoundException('Active tenant brand not found');
   const master=await tx.brandMasterRevision.findFirst({where:{organizationId,status:'APPROVED'},orderBy:{version:'desc'},select:{version:true}});
   const approvals=await tx.approval.findMany({where:{organizationId,objectType:'CreativeAssetRevision',
    decision:{in:['PENDING','APPROVED']},scopeExpiresAt:{gt:now},creativeAssetRevision:{asset:{brandId}}},
    orderBy:{id:'asc'},take:201,include:{creativeAssetRevision:{include:{asset:true}},
    publications:{select:{status:true,scopeDigest:true,campaign:{select:{name:true}}},take:2}}});
   if(approvals.length>200)throw new ConflictException('Editorial approval window exceeds 200 active candidates; no incomplete schedule proposed');
   const superseded=await supersededApprovalIds(tx,organizationId,approvals.map(a=>a.id));
   const moves=await tx.calendarReschedule.findMany({where:{organizationId,status:'PENDING',fromApprovalId:{in:approvals.map(a=>a.id)}},
    select:{id:true,fromApprovalId:true,toApprovalId:true,toScheduledAt:true,source:true}});
   const entries:(EditorialEntry&{assetName:string;campaignName:string|null})[]=approvals.filter(a=>!superseded.has(a.id)).flatMap(approval=>{
    const scope=approval.scope,revision=approval.creativeAssetRevision,asset=revision?.asset;
    if(!isExactCreativeScope(scope)||!revision||!asset||scope.brandId!==brandId||
     scope.assetId!==asset.id||scope.revisionId!==revision.id||scope.revisionVersion!==revision.version||
     scope.renditionDigest!==revision.renditionDigest||scope.sourceRef!==revision.sourceRef||
     exactCreativeScopeHash(scope)!==approval.scopeDigest||approval.scopeExpiresAt?.toISOString()!==scope.expiresAt)return[];
    const linked=approval.publications;
    const current=!!master&&asset.status==='ACTIVE'&&asset.version===revision.version&&revision.rightsReviewedAt!==null&&
     revision.rightsExpiresAt.getTime()>Date.parse(scope.scheduledAt)&&scope.policyVersion==='v'+master.version&&
     Date.parse(scope.scheduledAt)>now.getTime()&&linked.length<=1&&(!linked[0]||linked[0].scopeDigest===approval.scopeDigest);
    return[{approvalId:approval.id,assetId:asset.id,assetName:asset.title,campaignName:linked[0]?.campaign.name??null,revisionId:revision.id,channel:scope.channel,destinationRef:scope.destinationRef,
     scheduledAt:scope.scheduledAt,expiresAt:scope.expiresAt,approvalDecision:approval.decision,publicationStatus:linked[0]?.status??null,current}];
   });
   return{organizationId,brandId,start,end,asOf:now.toISOString(),...editorialCalendar(entries,start,end,spacing),
    pendingMoves:moves.map(m=>({...m,toScheduledAt:m.toScheduledAt.toISOString()})),
    source:'EXISTING_EXACT_CREATIVE_APPROVALS',providerOptimizationVerified:false};
  });
 }
 /**
  * Close-out round 2 (E07): move an approved slot. Requests a new exact approval at the new time; the calendar changes
  * only when an independent reviewer approves it (see calendar-reschedule.ts).
  */
 async requestReschedule(organizationId:string,identity:VerifiedIdentity,raw:unknown){
  if(!identity||identity.organizationId!==organizationId)throw new ForbiddenException('Verified editorial operator required');
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).some(k=>!['approvalId','scheduledAt','reason'].includes(k)))
   throw new BadRequestException('approvalId, scheduledAt and reason are required');
  const r=raw as Record<string,unknown>,approvalId=id(r.approvalId,'approval');
  const reason=typeof r.reason==='string'&&r.reason.trim().length>=5&&r.reason.length<=500?r.reason.trim():(()=>{throw new BadRequestException('reason required (5-500 characters)');})();
  const scheduledAt=parseRescheduleTime(r.scheduledAt,new Date());
  return this.scoped(organizationId,async tx=>{
   await assertActorPermissionInTenantTransaction(tx,identity,'MANAGE_CAMPAIGN');
   await requireApprovalBrand(tx,organizationId,approvalId,(await resolveEffectivePermissions(tx,identity)).brandScope);
   return requestRescheduleIn(tx,organizationId,identity.userId,{approvalId,scheduledAt,reason,source:'MANUAL'});
  });
 }
 /**
  * Close-out round 2 (E08): automatic rescheduling. Turns every spacing conflict in the window into a move request to the
  * first free 15-minute slot (the calendar's advisory suggestion). Each move still needs an independent approval; nothing
  * is approved or moved automatically. Platform timing rules are not known until channels are connected.
  */
 async proposeRescheduleFixes(organizationId:string,identity:VerifiedIdentity,raw:unknown){
  const view=await this.calendar(organizationId,identity,raw);
  const approvedIds=new Set(view.entries.filter(e=>e.approvalDecision==='APPROVED').map(e=>e.approvalId));
  const pendingFrom=new Set(view.pendingMoves.map(m=>m.fromApprovalId));
  const results:{approvalId:string;outcome:string;toApprovalId?:string;to?:string}[]=[];
  for(const sgn of view.suggestions){
   if(!approvedIds.has(sgn.approvalId)){results.push({approvalId:sgn.approvalId,outcome:'SKIPPED_NOT_APPROVED'});continue;}
   // A pending move on either side of a conflicting pair already resolves it once approved.
   const pairs=view.conflicts.filter(c=>c.approvalId===sgn.approvalId||c.conflictingApprovalId===sgn.approvalId);
   if(pendingFrom.has(sgn.approvalId)||(pairs.length>0&&pairs.every(c=>pendingFrom.has(c.approvalId)||pendingFrom.has(c.conflictingApprovalId)))){
    results.push({approvalId:sgn.approvalId,outcome:'SKIPPED_MOVE_PENDING'});continue;}
   if(!sgn.proposedScheduledAt){results.push({approvalId:sgn.approvalId,outcome:'NO_FREE_SLOT_IN_WINDOW'});continue;}
   const other=view.conflicts.find(c=>c.approvalId===sgn.approvalId||c.conflictingApprovalId===sgn.approvalId);
   try{
    const moved=await this.scoped(organizationId,async tx=>{
     await assertActorPermissionInTenantTransaction(tx,identity,'MANAGE_CAMPAIGN');
     await requireApprovalBrand(tx,organizationId,sgn.approvalId,(await resolveEffectivePermissions(tx,identity)).brandScope);
     return requestRescheduleIn(tx,organizationId,identity.userId,{approvalId:sgn.approvalId,scheduledAt:new Date(sgn.proposedScheduledAt!),source:'CONFLICT_SUGGESTION',
      reason:'Keep '+view.spacingMinutes+' minutes from slot '+(other?(other.approvalId===sgn.approvalId?other.conflictingApprovalId:other.approvalId):'nearby')});
    });
    results.push({approvalId:sgn.approvalId,outcome:'MOVE_REQUESTED',toApprovalId:moved.toApprovalId,to:moved.to});
    // One side of a conflicting pair is enough: once it moves, the pair is resolved.
    if(other)pendingFrom.add(other.approvalId===sgn.approvalId?other.conflictingApprovalId:other.approvalId);
   }catch(e){
    if(!(e instanceof ConflictException||e instanceof BadRequestException||e instanceof NotFoundException))throw e;
    results.push({approvalId:sgn.approvalId,outcome:'REFUSED: '+e.message});
   }
  }
  return{organizationId,conflicts:view.conflicts.length,results,requiresIndependentApproval:true as const,platformTimingVerified:false as const,externalEffectsAuthorized:false as const};
 }
 async reschedules(organizationId:string,identity:VerifiedIdentity){
  if(!identity||identity.organizationId!==organizationId)throw new ForbiddenException('Verified editorial operator required');
  return this.scoped(organizationId,async tx=>{
   await assertActorPermissionInTenantTransaction(tx,identity,'READ_PORTFOLIO');
   const scope=(await resolveEffectivePermissions(tx,identity)).brandScope;
   const source=scope==='ALL'?{}:{fromApprovalId:{in:(await tx.approval.findMany({where:{organizationId,...await brandedApprovalsWhere(tx,organizationId,scope)},select:{id:true}})).map(a=>a.id)}};
   const rows=await tx.calendarReschedule.findMany({where:{organizationId,...source},orderBy:{createdAt:'desc'},take:200});
   return{organizationId,reschedules:rows.map(r=>({...r,fromScheduledAt:r.fromScheduledAt.toISOString(),toScheduledAt:r.toScheduledAt.toISOString(),
    decidedAt:r.decidedAt?.toISOString()??null,createdAt:r.createdAt.toISOString(),updatedAt:r.updatedAt.toISOString()})),externalEffectsAuthorized:false as const};
  });
 }
 async detail(organizationId:string,publicationIdInput:unknown){
  const publicationId=id(publicationIdInput,'publication');
  return this.scoped(organizationId,async tx=>{
   const row=await tx.campaignPublication.findFirst({where:{organizationId,id:publicationId},
    include:{attempts:{take:20,orderBy:{sequence:'asc'}}}});
   if(!row)throw new NotFoundException('Publication not found in tenant');
   const preflight=await this.check(tx,organizationId,row);
   return{id:row.id,campaignId:row.campaignId,approvalId:row.approvalId,
    creativeAssetRevisionId:row.creativeAssetRevisionId,status:row.status,
    version:row.version,scopeDigest:row.scopeDigest,copyVariantId:row.copyVariantId,copyVariantVersion:row.copyVariantVersion,
    createdAt:row.createdAt,updatedAt:row.updatedAt,
    preflight,attempts:row.attempts.map(a=>({
     id:a.id,sequence:a.sequence,mode:a.mode,outcome:a.outcome,
     evidenceRef:a.evidenceRef,recordedAt:a.createdAt
    })),externalEffectsAuthorized:false};
  });
 }

 /**
  * R2E-C read-only correlation. The canonical PublicationAttempt table is
  * still SANDBOX-only at the database layer. A provider-signed post claim
  * has no authenticated outbound attempt to attach to, so this can never
  * report a confirmed remote publication in R2E-C.
  *
  * No second receipt ledger, fabricated remote success, or external effect.
  */
 async reconcileProviderDelivery(organizationId:string,publicationIdInput:unknown){
  const publicationId=id(publicationIdInput,'publication');
  return this.scoped(organizationId,async tx=>{
   const pub=await tx.campaignPublication.findFirst({where:{
    organizationId,id:publicationId}});
   if(!pub)throw new NotFoundException('Publication not found in tenant');
   const approval=await tx.approval.findFirst({where:{
    organizationId,id:pub.approvalId},select:{scope:true,scopeDigest:true}});
   const scope=approval?.scope;
   const exactScope=isExactCreativeScope(scope)&&
    approval?.scopeDigest===pub.scopeDigest&&
    exactCreativeScopeHash(scope)===pub.scopeDigest;
   const connection=exactScope?await tx.integrationConnection.findFirst({where:{
    organizationId,brandId:scope.brandId,destinationRef:scope.destinationRef
   },select:{id:true,providerKey:true,status:true}}):null;
   const base={organizationId,...(connection?{integrationConnectionId:connection.id}:{})};
   const [allSigned,postClaims,latest,remoteAttempts,observedAccount]=await Promise.all([
    connection?tx.providerWebhookObservation.count({where:base}):Promise.resolve(0),
    connection?tx.providerWebhookObservation.count({where:{
     ...base,candidatePostDigest:{not:null}
    }}):Promise.resolve(0),
    connection?tx.providerWebhookObservation.findFirst({where:base,
     orderBy:{verifiedAt:'desc'},select:{verifiedAt:true}}):Promise.resolve(null),
    tx.publicationAttempt.count({where:{
     organizationId,publicationId,mode:'REMOTE'
    }}),
    connection?tx.providerAccountObservation.findFirst({where:{
     organizationId,integrationConnectionId:connection.id,status:'OBSERVED',
     expiresAt:{gt:new Date()}
    },select:{providerAccountRef:true}}):Promise.resolve(null)
   ]);
   let accountClaimMatchCount=0;
   if(connection&&connection.providerKey==='META_GRAPH'&&
      observedAccount&&/^[0-9]{4,32}$/.test(observedAccount.providerAccountRef)){
    const candidateAccountDigest=providerClaimDigest(organizationId,
     connection.id,'ACCOUNT',observedAccount.providerAccountRef);
    accountClaimMatchCount=await tx.providerWebhookObservation.count({where:{
     ...base,candidateAccountDigest,candidatePostDigest:{not:null}
    }});
   }
   // Reuse the canonical human/brand/rights/creative policy preflight;
   // correlation must never become an alternate approval decision engine.
   const existingGate=await this.check(tx,organizationId,pub);
   const [heldFence,preauthorization]=await Promise.all([
    tx.publicationAttempt.findFirst({where:{
     organizationId,publicationId,mode:'RELEASE_FENCE'
    },select:{id:true,createdAt:true}}),
    tx.publicationAttempt.findFirst({where:{
     organizationId,publicationId,mode:'DISPATCH_RESERVATION'
    },select:{id:true,createdAt:true,reservationExpiresAt:true}})
   ]);
   const reasons:string[]=[...existingGate.reasons];
   if(preauthorization)reasons.push('preauthorization_reservation_is_not_a_remote_send');
   if(heldFence)reasons.push('operator_dispatch_hold_permanently_active');
   if(!exactScope)reasons.push('exact_publication_approval_scope_invalid');
   if(!connection)reasons.push('registered_provider_destination_not_found');
   if(connection?.status!=='PENDING_VERIFICATION')
    reasons.push('provider_destination_not_pending_verification');
   if(!observedAccount)reasons.push('no_fresh_provider_account_observation');
   reasons.push('no_verified_customer_destination_binding');
   if(remoteAttempts===0)reasons.push('no_authorized_remote_dispatch_evidence');
   reasons.push('no_independent_provider_delivery_receipt_readback');
   if(allSigned>0)reasons.push('signed_webhook_is_not_proof_of_publication');
   if(postClaims>0)reasons.push('provider_post_claim_not_linked_to_outbound_dispatch');
   return{
    publicationId,publicationStatus:pub.status,
    approvalPreflightReady:existingGate.internalReady,
    scopeDigest:pub.scopeDigest,providerKey:connection?.providerKey??null,
    connectionStatus:connection?.status??null,
    correlationState:remoteAttempts>0?'OUTCOME_UNKNOWN':'NO_AUTHORIZED_REMOTE_ATTEMPT',
    signedWebhookObservations:allSigned,
    signedPostAddCandidates:postClaims,
    postClaimsMatchingObservedAccount:accountClaimMatchCount,
    lastSignedWebhookAt:latest?.verifiedAt??null,
    authorizedRemoteAttempts:remoteAttempts,
    releaseFenceActive:!!heldFence,
    releaseFenceRecordedAt:heldFence?.createdAt??null,
    preauthorizationReservationPresent:!!preauthorization,
    preauthorizationExpiresAt:preauthorization?.reservationExpiresAt??null,
    verifiedRemoteReceipts:0,
    providerReceiptVerified:false as const,
    customerDestinationBound:false as const,
    externallyPublished:false as const,
    externalEffectsAuthorized:false as const,
    reasons
   };
  });
 }

 /**
  * R2F-A: non-mutating release eligibility; strictly server-side evidence.
  * The R2 PublicationAttempt schema still allows SANDBOX only, so a positive
  * checklist in an isolated test can NEVER authorize a provider API call.
  * No agent, browser or caller-provided grant can promote these fields.
  */
 async releaseReadiness(organizationId:string,identity:VerifiedIdentity,
  publicationIdInput:unknown){
  const publicationId=id(publicationIdInput,'publication');
  if(!identity||identity.organizationId!==organizationId||
     !identity.userId||!identity.subject)
   throw new BadRequestException('Verified tenant-scoped human required');
  return this.scoped(organizationId,async tx=>{
   const pub=await tx.campaignPublication.findFirst({where:{
    organizationId,id:publicationId
   }});
   if(!pub)throw new NotFoundException('Publication not found in tenant');
   const [user,tenant,approval,existingRemoteAttempts]=await Promise.all([
    tx.user.findFirst({where:{
     id:identity.userId,organizationId,
     oidcSubject:identity.subject,disabledAt:null
    },select:{id:true,role:true,tenantRoleDefinitionId:true}}),
    tx.organization.findUnique({where:{id:organizationId},select:{id:true}}),
    tx.approval.findFirst({where:{organizationId,id:pub.approvalId}}),
    tx.publicationAttempt.count({where:{
     organizationId,publicationId,mode:'REMOTE'
    }})
   ]);
   const scope=approval?.scope;
   const exactScope=isExactCreativeScope(scope)&&approval?.scopeDigest===pub.scopeDigest&&
    exactCreativeScopeHash(scope)===pub.scopeDigest;
   const [connection,media,revision,accountObs,credentials,brand]=await (async()=>{
    const conn=exactScope?await tx.integrationConnection.findFirst({where:{
     organizationId,brandId:scope.brandId,destinationRef:scope.destinationRef
    }}):null;
    const [m,r,o,cred,b]=await Promise.all([
     tx.verifiedMediaEvidence.findUnique({where:{
      organizationId_creativeAssetRevisionId:{
       organizationId,creativeAssetRevisionId:pub.creativeAssetRevisionId
      }
     }}),
     tx.creativeAssetRevision.findFirst({where:{
      organizationId,id:pub.creativeAssetRevisionId
     }}),
     conn?tx.providerAccountObservation.findFirst({where:{
      organizationId,integrationConnectionId:conn.id,status:'OBSERVED'
     }}):Promise.resolve(null),
     conn?tx.providerCredential.findUnique({where:{
      organizationId_integrationConnectionId:{
       organizationId,integrationConnectionId:conn.id
      }
     }}):Promise.resolve(null),
     exactScope?tx.brand.findFirst({where:{
      organizationId,id:scope.brandId,status:'ACTIVE'
     }}):Promise.resolve(null)
    ]);
    return[conn,m,r,o,cred,b] as const;
   })();
   const preflight=await this.check(tx,organizationId,pub);
   const canAct=!!user&&user.role.toUpperCase()===identity.role.toUpperCase()&&
    hasMarketingPermission(identity,'MANAGE_CAMPAIGN');
   const now=Date.now();
   const cleanMedia=!!media&&!!revision&&!!exactScope&&
    media.status==='VERIFIED_READBACK'&&
    media.evidenceOrigin==='VERSIONED_OBJECT_STORE'&&
    media.malwareScanStatus==='CLEAN'&&
    media.sourceRef===revision.sourceRef&&
    media.sha256Digest===revision.renditionDigest&&
    scope.renditionDigest===revision.renditionDigest;
   const knownVersion=cleanMedia&&typeof media.objectVersion==='string'&&
    media.objectVersion.length>3;
   const pendingProviderCredential=!!credentials&&!!connection&&
    credentials.integrationConnectionId===connection.id&&
    credentials.providerKey===connection.providerKey&&
    credentials.status==='PENDING_ATTESTATION'&&
    !credentialExpiredAt(credentials.tokenExpiresAt,new Date(now),60000);
   const isObserved=!!accountObs&&accountObs.expiresAt.getTime()>now&&
    accountObs.status==='OBSERVED'&&
    accountObs.providerCredentialId===credentials?.id;
   // Existing current R2C metadata cannot constitute provider approval.
   // No account-owner binding, reviewed app, live scope/readback or
   // commercial entitlement authority has been installed yet.
   const evidence={
    authenticatedHuman:!!user&&identity.organizationId===organizationId,
    activeMemberAndRole:canAct,
    tenantSubscriptionEntitled:false,
    delegatedAgencyScopeValid:identity.organizationId===organizationId,
    tenantAndBrandActive:!!tenant&&!!brand,
    independentExactApprovalCurrent:preflight.internalReady&&
     exactScope&&!!approval?.decidedBy&&
     !!approval.requestedBy&&approval.decidedBy!==approval.requestedBy,
    currentCampaignAndCreative:preflight.internalReady&&pub.status==='PREPARED',
    verifiedUnexpiredRights:preflight.internalReady&&!!revision&&
     !!revision.rightsReviewedAt&&revision.rightsExpiresAt.getTime()>now,
    sameApprovedDestination:exactScope&&!!connection&&
     connection.brandId===scope.brandId&&
     connection.destinationRef===scope.destinationRef&&
     connection.status==='VERIFIED',
    cleanImmutableMediaReadback:cleanMedia,
    mediaVersionStillCurrent:!!knownVersion,
    providerAppReviewed:false,
    providerCredentialFresh:pendingProviderCredential,
    providerScopesAndCapabilitiesVerified:false,
    accountOwnershipVerified:false,
    customerDestinationBound:false,
    providerRegionAndPurposePermitted:false,
    audiencePolicyAndConsentResolved:false,
    // Approval must remain valid AT the scheduled release time. Current
    // sandbox scopes may expire earlier; such plans are never live-ready.
    scheduleWithinApprovedWindow:exactScope&&
     Number.isFinite(Date.parse(scope.scheduledAt))&&
     Date.parse(scope.scheduledAt)+EXACT_APPROVAL_EXECUTION_GRACE_MS<Date.parse(scope.expiresAt)&&
     Date.parse(scope.expiresAt)>now,
    noTenantOrBrandEmergencyHold:false,
    operatorEgressUnlocked:false,
    noPriorRemoteAttemptOrUnknownOutcome:existingRemoteAttempts===0&&
     pub.status==='PREPARED',
    noProviderKillSwitch:false
   };
   const settings=await effectiveSettingsInTransaction(tx,organizationId);
   const settingsKillSwitch=externalEffectsDenied(settings,false);
   const gate=evaluateSocialPublishingRelease(evidence);
   // R1 canonical commercial policy is additional AND authorization. Its
   // subscription and provider context are deliberately absent here.
   const commercial=authorizeCommercialScope({
    action:'APPROVED_PUBLISH',
    identity:{humanId:identity.userId,homeTenantId:identity.organizationId,
     verified:true,grantedActions:canAct?['APPROVED_PUBLISH']:[]},
    resource:{tenantId:organizationId,
     brandId:exactScope?scope.brandId:null,classification:'INTERNAL'},
    tenant:{active:!!tenant,entitledActions:[],emergencyHold:true},
    brand:exactScope?{brandId:scope.brandId,authorized:!!brand,policyHold:true}:null,
    dataUse:{permitted:false,regionAllowed:false},
    external:{providerCapabilityVerified:false,destinationAuthorized:false,
     exactApproval:null}
   });
   const blockers=[...new Set([
    ...preflight.reasons,...gate.missing,...commercial.reasons,
    ...(isObserved?[]:['trusted_provider_observation_not_current']),
    ...(media?.evidenceOrigin==='OFFLINE_DB_RASTER'?
       ['synthetic_db_raster_cannot_authorize_real_provider_delivery']:[]),
    ...(settingsKillSwitch?['organization_external_effects_kill_switch']:[]),
    'real_provider_dispatch_and_receipt_adapter_not_activated'
   ])];
   return{
    publicationId,publicationStatus:pub.status,
    scopeDigest:pub.scopeDigest,connectionId:connection?.id??null,
    providerKey:connection?.providerKey??null,
    candidateEncryptedTokenPresent:pendingProviderCredential,
    trustedAccountObservationFresh:isObserved,
    mediaReadbackClean:cleanMedia,mediaObjectVersionVerified:!!knownVersion,
    releasePrerequisitesMet:gate.eligible&&!settingsKillSwitch,
    commercialPolicyEligible:commercial.allowed,
    externalReady:false as const,externalEffectsAuthorized:false as const,
    outgoingProviderCallsMade:0 as const,
    existingAuthorizedRemoteAttempts:existingRemoteAttempts,
    releaseBlocked:true as const,
    checks:gate.evidenceChecks,blockers
   };
  });
 }
 /**
  * Absolute R2F-A barrier: network dispatch is absent. Do not add a public
  * POST route until the provider-specific approved worker + durable attempt
  * fence, global IAM, verified customer ownership and staged adapter exist.
  */

 /**
  * Durable one-use DENIAL fence (NOT an outbound dispatch reservation). The
  * only permitted write is a non-dispatchable RELEASE_FENCE / BLOCKED evidence
  * row inside the canonical PublicationAttempt authority.
  */

 /**
  * R2F-D: one-use PRE-AUTHORIZATION escrow. This is NOT a REMOTE attempt,
  * an approved send, a permission to call an adapter, or an implicit retry.
  * The canonical publication and attempt ledger own the entire transition.
  */
 async reserveDispatchPreauthorization(organizationId:string,identity:VerifiedIdentity,
  publicationIdInput:unknown,input:{
   expectedVersion?:unknown;requestKey?:unknown;reason?:unknown
  }){
  const publicationId=id(publicationIdInput,'publication');
  if(!identity||identity.organizationId!==organizationId||!identity.userId||
     !identity.subject||!hasMarketingPermission(identity,'MANAGE_TENANT'))
   throw new ForbiddenException('Tenant OIDC administrator required');
  if(!Number.isSafeInteger(input?.expectedVersion)||(input.expectedVersion as number)<1)
   throw new BadRequestException('Expected publication version required');
  const expectedVersion=input.expectedVersion as number;
  const requestKey=id(input?.requestKey,'preauthorization idempotency key',160);
  if(requestKey.length<12)throw new BadRequestException('Preauthorization key must have 12+ characters');
  const reason=typeof input?.reason==='string'?input.reason.trim():'';
  if(reason.length<12||reason.length>500)
   throw new BadRequestException('Specific preauthorization rationale (12–500 characters) required');
  const work=async(tx:Tx)=>{
   const actor=await tx.user.findFirst({where:{
    organizationId,id:identity.userId,oidcSubject:identity.subject,disabledAt:null
   },select:{role:true}});
   if(!actor||actor.role.toUpperCase()!==identity.role.toUpperCase()||
      !['ADMIN','SUPER_ADMIN'].includes(actor.role.toUpperCase()))
    throw new ForbiddenException('Active matching OIDC tenant administrator required');
   const pub=await tx.campaignPublication.findFirst({where:{
    organizationId,id:publicationId
   }});
   if(!pub)throw new NotFoundException('Publication not found in tenant');
   const previous=await tx.publicationAttempt.findFirst({where:{
    organizationId,publicationId,mode:'DISPATCH_RESERVATION'
   }});
   if(previous){
    const digest=createHash('sha256').update(JSON.stringify([
     'medsol-r2f-d-reservation-v1',organizationId,publicationId,
     previous.integrationConnectionId,requestKey
    ])).digest('hex');
    if(previous.evidenceRef!=='internal:dispatch-reservation/'+digest)
     throw new ConflictException('Preauthorization reservation idempotency key differs');
    if(!['AWAITING_AUTHORIZATION','BLOCKED'].includes(pub.status))
     throw new ConflictException('Preauthorization reservation state inconsistent');
    return{publicationId,status:pub.status,attemptId:previous.id,
     expiresAt:previous.reservationExpiresAt,replayed:true,
     authorizedRemoteAttempt:false,providerRequestsMade:0,
     automaticRetryAllowed:false,externalEffectsAuthorized:false};
   }
   if(pub.status!=='PREPARED'||pub.version!==expectedVersion)
    throw new ConflictException('Only current unexecuted publication may be reserved');
   const prior=await tx.publicationAttempt.count({where:{organizationId,publicationId}});
   if(prior!==0)throw new ConflictException('Preauthorization requires no prior attempt');
   const approval=await tx.approval.findFirst({where:{
    organizationId,id:pub.approvalId
   }});
   if(!approval||!isExactCreativeScope(approval.scope)||
      approval.scopeDigest!==pub.scopeDigest||
      exactCreativeScopeHash(approval.scope)!==pub.scopeDigest)
    throw new ConflictException('Current exact approval scope required');
   const scope=approval.scope;
   const preflight=await this.check(tx,organizationId,pub);
   if(!preflight.internalReady)
    throw new ConflictException('Internal approval and rights preflight denied: '+
     preflight.reasons.join(', '));
   const connection=await tx.integrationConnection.findFirst({where:{
    organizationId,brandId:scope.brandId,
    destinationRef:scope.destinationRef,status:'PENDING_VERIFICATION'
   },select:{id:true,providerKey:true}});
   if(!connection)throw new ConflictException('Tenant provider connection unavailable');
   const fingerprint=createHash('sha256').update(JSON.stringify([
    'medsol-r2f-d-reservation-v1',organizationId,publicationId,
    connection.id,requestKey
   ])).digest('hex');
   // 10 minute time-bounded *administrative reservation*, not a lease to send.
   const reservationExpiresAt=new Date(Date.now()+10*60_000);
   const attempt=await tx.publicationAttempt.create({data:{
    id:randomUUID(),organizationId,publicationId,sequence:1,
    mode:'DISPATCH_RESERVATION',outcome:'AWAITING_AUTHORIZATION',
    evidenceRef:'internal:dispatch-reservation/'+fingerprint,
    inputDigest:pub.scopeDigest,recordedBy:identity.userId,
    integrationConnectionId:connection.id,providerKey:connection.providerKey,
    reservationExpiresAt
   }});
   const updated=await tx.campaignPublication.updateMany({where:{
    organizationId,id:publicationId,status:'PREPARED',version:pub.version
   },data:{status:'AWAITING_AUTHORIZATION',version:{increment:1}}});
   if(updated.count!==1)throw new ConflictException('Concurrent publication reservation claim');
   await tx.auditEvent.create({data:{
    organizationId,actorType:'HUMAN',actorId:identity.userId,
    action:'CAMPAIGN_PUBLICATION_PREAUTHORIZATION_RESERVED',
    objectType:'CampaignPublication',objectId:publicationId,
    correlationId:attempt.id,
    after:{reason,attemptId:attempt.id,scopeDigest:pub.scopeDigest,
     connectionId:connection.id,providerKey:connection.providerKey,
     expiresAt:reservationExpiresAt.toISOString(),remoteAttempt:false,
     providerRequestsMade:0,externalEffectsAuthorized:false}
   }});
   await tx.outboxEvent.create({data:{
    organizationId,eventId:randomUUID(),
    eventType:'CampaignPublicationPreauthorizationReservedInternal',
    aggregateType:'CampaignPublication',aggregateId:publicationId,
    correlationId:attempt.id,version:pub.version+1,
    payload:{publicationId,attemptId:attempt.id,expiresAt:reservationExpiresAt.toISOString(),
     mode:'DISPATCH_RESERVATION',externalEffectsAuthorized:false}
   }});
   return{publicationId,status:'AWAITING_AUTHORIZATION' as const,
    attemptId:attempt.id,expiresAt:reservationExpiresAt,replayed:false,
    authorizedRemoteAttempt:false,providerRequestsMade:0,
    automaticRetryAllowed:false,externalEffectsAuthorized:false};
  };
  // The reservation only writes the internal publication/attempt/audit/outbox
  // ledgers; it does not call a provider or grant remote dispatch.
  // PostgreSQL serializable SSI may abort a concurrent safe claim (P2034).
  // Retry this exact idempotency key at most four times; never retry remote
  // effects or unknown outcomes. Any winner's receipt is replayed instead.
  try{
   for(let attempt=0;attempt<4;attempt++){
    try{return await this.scoped(organizationId,work);}
    catch(error){
     if((error as {code?:string})?.code!=='P2034'||attempt===3)throw error;
    }
   }
   throw new ConflictException('Internal reservation retry budget exhausted');
  }
  catch(error){
   const code=(error as {code?:string})?.code;
   if(code!=='P2002'&&code!=='P2034'&&!(error instanceof ConflictException))
    throw error;
   return this.scoped(organizationId,async tx=>{
    const actor=await tx.user.findFirst({where:{
     organizationId,id:identity.userId,oidcSubject:identity.subject,disabledAt:null
    },select:{role:true}});
    if(!actor||actor.role.toUpperCase()!==identity.role.toUpperCase()||
       !['ADMIN','SUPER_ADMIN'].includes(actor.role.toUpperCase()))throw error;
    const [pub,prior]=await Promise.all([
     tx.campaignPublication.findFirst({where:{organizationId,id:publicationId}}),
     tx.publicationAttempt.findFirst({where:{
      organizationId,publicationId,mode:'DISPATCH_RESERVATION'
     }})
    ]);
    if(!pub||!prior||!['AWAITING_AUTHORIZATION','BLOCKED'].includes(pub.status))
     throw error;
    const fingerprint=createHash('sha256').update(JSON.stringify([
     'medsol-r2f-d-reservation-v1',organizationId,publicationId,
     prior.integrationConnectionId,requestKey
    ])).digest('hex');
    if(prior.evidenceRef!=='internal:dispatch-reservation/'+fingerprint)
     throw error;
    return{publicationId,status:pub.status,attemptId:prior.id,
     expiresAt:prior.reservationExpiresAt,replayed:true,
     authorizedRemoteAttempt:false,providerRequestsMade:0,
     automaticRetryAllowed:false,externalEffectsAuthorized:false};
   });
  }
 }
 /**
  * Crash recovery: observation never retries egress. On expiry, a verified
  * administrator can atomically close a stale authorization escrow as BLOCKED.
  * An existing committed record is immutable; no hidden lease renewal.
  */
 async expireDispatchPreauthorization(organizationId:string,identity:VerifiedIdentity,
  publicationIdInput:unknown,expectedVersionInput:unknown){
  const publicationId=id(publicationIdInput,'publication');
  if(!identity||identity.organizationId!==organizationId||!identity.userId||
     !identity.subject||!hasMarketingPermission(identity,'MANAGE_TENANT'))
   throw new ForbiddenException('Verified OIDC administrator required');
  if(!Number.isSafeInteger(expectedVersionInput)||(expectedVersionInput as number)<1)
   throw new BadRequestException('Expected reservation publication version required');
  return this.scoped(organizationId,async tx=>{
   const actor=await tx.user.findFirst({where:{
    organizationId,id:identity.userId,oidcSubject:identity.subject,disabledAt:null
   },select:{role:true}});
   if(!actor||actor.role.toUpperCase()!==identity.role.toUpperCase()||
      !['ADMIN','SUPER_ADMIN'].includes(actor.role.toUpperCase()))
    throw new ForbiddenException('Current OIDC tenant administrator required');
   const [pub,attempt]=await Promise.all([
    tx.campaignPublication.findFirst({where:{organizationId,id:publicationId}}),
    tx.publicationAttempt.findFirst({where:{
     organizationId,publicationId,mode:'DISPATCH_RESERVATION'
    }})
   ]);
   if(!pub||!attempt)throw new NotFoundException('Preauthorization reservation not found');
   if(pub.status==='BLOCKED')
    return{publicationId,status:'BLOCKED' as const,replayed:true,
     authorizedRemoteAttempt:false,externalEffectsAuthorized:false};
   if(pub.status!=='AWAITING_AUTHORIZATION'||pub.version!==expectedVersionInput)
    throw new ConflictException('Preauthorization reservation version changed');
   if(!attempt.reservationExpiresAt||
      attempt.reservationExpiresAt.getTime()>Date.now())
    throw new ConflictException('Preauthorization is not yet expired');
   const changed=await tx.campaignPublication.updateMany({where:{
    organizationId,id:publicationId,status:'AWAITING_AUTHORIZATION',version:pub.version
   },data:{status:'BLOCKED',version:{increment:1}}});
   if(changed.count!==1)throw new ConflictException('Concurrent reservation closure');
   await tx.auditEvent.create({data:{
    organizationId,actorType:'HUMAN',actorId:identity.userId,
    action:'CAMPAIGN_PUBLICATION_PREAUTHORIZATION_EXPIRED',
    objectType:'CampaignPublication',objectId:publicationId,
    correlationId:attempt.id,
    after:{attemptId:attempt.id,reason:'expired_not_dispatched',
     remoteAttempt:false,externalEffectsAuthorized:false}
   }});
   await tx.outboxEvent.create({data:{
    organizationId,eventId:randomUUID(),
    eventType:'CampaignPublicationPreauthorizationExpiredInternal',
    aggregateType:'CampaignPublication',aggregateId:publicationId,
    correlationId:attempt.id,version:pub.version+1,
    payload:{publicationId,attemptId:attempt.id,status:'BLOCKED',
     reason:'expired_not_dispatched',externalEffectsAuthorized:false}
   }});
   return{publicationId,status:'BLOCKED' as const,replayed:false,
    authorizedRemoteAttempt:false,externalEffectsAuthorized:false};
  });
 }
 /** Read-only recovery projection: no refresh, retry, send or status update. */
 async dispatchReservationStatus(organizationId:string,publicationIdInput:unknown){
  const publicationId=id(publicationIdInput,'publication');
  return this.scoped(organizationId,async tx=>{
   const pub=await tx.campaignPublication.findFirst({where:{organizationId,id:publicationId}});
   if(!pub)throw new NotFoundException('Publication not found in tenant');
   const attempt=await tx.publicationAttempt.findFirst({where:{
    organizationId,publicationId,mode:'DISPATCH_RESERVATION'
   }});
   return{publicationId,status:pub.status,
    reservationPresent:!!attempt,
    reservationExpiresAt:attempt?.reservationExpiresAt??null,
    authorizationEscrowState:!attempt?'NO_RESERVATION':
     pub.status==='BLOCKED'?'CLOSED_NOT_SENT':
     (attempt.reservationExpiresAt&&attempt.reservationExpiresAt.getTime()<=Date.now())?
      'EXPIRED_NOT_SENT':'WAITING_FOR_AUTHORIZATION',
    requiresIndependentProviderAuthorization:true,
    authorizedRemoteAttempt:false,providerRequestsMade:0,
    safeToAutomaticallyRetry:false,externalEffectsAuthorized:false};
  });
 }
 async placeDispatchHold(organizationId:string,identity:VerifiedIdentity,
  publicationIdInput:unknown,input:{expectedVersion?:unknown;requestKey?:unknown;reason?:unknown}){
  const publicationId=id(publicationIdInput,'publication');
  if(!identity||identity.organizationId!==organizationId||!identity.userId||
     !identity.subject||!hasMarketingPermission(identity,'MANAGE_TENANT'))
   throw new ForbiddenException('Verified tenant administrator required');
  if(!Number.isSafeInteger(input?.expectedVersion)||(input.expectedVersion as number)<1)
   throw new BadRequestException('Expected publication version required');
  const expectedVersion=input.expectedVersion as number;
  const requestKey=id(input?.requestKey,'hold idempotency key',160);
  if(requestKey.length<12)throw new BadRequestException('Hold key must have 12+ characters');
  const reason=typeof input?.reason==='string'?input.reason.trim():'';
  if(reason.length<12||reason.length>500)
   throw new BadRequestException('Specific release-hold rationale (12–500 characters) required');
  const fenceRef='internal:release-fence/'+createHash('sha256').update(JSON.stringify([
   'medsol-r2f-c-fence-v1',organizationId,publicationId,requestKey
  ])).digest('hex');
  const work=async(tx:Tx)=>{
   const actor=await tx.user.findFirst({where:{
    organizationId,id:identity.userId,oidcSubject:identity.subject,disabledAt:null
   },select:{role:true}});
   if(!actor||actor.role.toUpperCase()!==identity.role.toUpperCase()||
      !['ADMIN','SUPER_ADMIN'].includes(actor.role.toUpperCase()))
    throw new ForbiddenException('Active matching OIDC tenant administrator required');
   const row=await tx.campaignPublication.findFirst({where:{organizationId,id:publicationId}});
   if(!row)throw new NotFoundException('Publication not found in tenant');
   const prior=await tx.publicationAttempt.findFirst({where:{
    organizationId,publicationId,mode:'RELEASE_FENCE'
   }});
   if(prior){
    if(prior.evidenceRef!==fenceRef||row.status!=='BLOCKED')
     throw new ConflictException('Release fence does not match idempotency key');
    return{publicationId,status:'BLOCKED' as const,attemptId:prior.id,
     replayed:true,releaseFenceDurable:true,remoteAttemptCreated:false,
     automaticRetryAllowed:false,externalEffectsAuthorized:false};
   }
   if(row.status!=='PREPARED'||row.version!==expectedVersion)
    throw new ConflictException('Only current unexecuted publication may be held');
   const count=await tx.publicationAttempt.count({where:{organizationId,publicationId}});
   if(count!==0)throw new ConflictException('Existing attempt prevents a new release fence');
   const attempt=await tx.publicationAttempt.create({data:{
    id:randomUUID(),organizationId,publicationId,sequence:1,
    mode:'RELEASE_FENCE',outcome:'BLOCKED',evidenceRef:fenceRef,
    inputDigest:row.scopeDigest,recordedBy:identity.userId
   }});
   const updated=await tx.campaignPublication.updateMany({where:{
    organizationId,id:publicationId,status:'PREPARED',version:row.version
   },data:{status:'BLOCKED',version:{increment:1}}});
   if(updated.count!==1)throw new ConflictException('Concurrent publication transition');
   await tx.auditEvent.create({data:{
    organizationId,actorType:'HUMAN',actorId:identity.userId,
    action:'CAMPAIGN_PUBLICATION_DISPATCH_HELD',objectType:'CampaignPublication',
    objectId:publicationId,correlationId:attempt.id,
    after:{reason,attemptId:attempt.id,scopeDigest:row.scopeDigest,
     mode:'RELEASE_FENCE',remoteAttemptCreated:false,externalEffectsAuthorized:false}
   }});
   await tx.outboxEvent.create({data:{
    organizationId,eventId:randomUUID(),
    eventType:'CampaignPublicationDispatchHeldInternal',
    aggregateType:'CampaignPublication',aggregateId:publicationId,
    correlationId:attempt.id,version:row.version+1,
    payload:{publicationId,attemptId:attempt.id,mode:'RELEASE_FENCE',
     reason,automaticRetryAllowed:false,externalEffectsAuthorized:false}
   }});
   return{publicationId,status:'BLOCKED' as const,attemptId:attempt.id,
    replayed:false,releaseFenceDurable:true,remoteAttemptCreated:false,
    automaticRetryAllowed:false,externalEffectsAuthorized:false};
  };
  try{return await this.scoped(organizationId,work);}
  catch(error){
   const code=(error as {code?:string})?.code;
   if(code!=='P2002'&&code!=='P2034'&&!(error instanceof ConflictException))
    throw error;
   return this.scoped(organizationId,async tx=>{
    const actor=await tx.user.findFirst({where:{
     organizationId,id:identity.userId,oidcSubject:identity.subject,disabledAt:null
    },select:{role:true}});
    if(!actor||actor.role.toUpperCase()!==identity.role.toUpperCase()||
       !['ADMIN','SUPER_ADMIN'].includes(actor.role.toUpperCase()))throw error;
    const [row,prior]=await Promise.all([
     tx.campaignPublication.findFirst({where:{organizationId,id:publicationId}}),
     tx.publicationAttempt.findFirst({where:{
      organizationId,publicationId,mode:'RELEASE_FENCE'
     }})
    ]);
    if(!row||row.status!=='BLOCKED'||!prior||prior.evidenceRef!==fenceRef)
     throw error;
    return{publicationId,status:'BLOCKED' as const,attemptId:prior.id,
     replayed:true,releaseFenceDurable:true,remoteAttemptCreated:false,
     automaticRetryAllowed:false,externalEffectsAuthorized:false};
   });
  }
 }
 /**
  * Absolute external adapter boundary. Neither a sandbox attempt nor a
  * release fence is a provider-write permit. No HTTP adapter is invoked.
  */
 async assertProviderDispatchUnavailable(organizationId:string,
  identity:VerifiedIdentity,publicationIdInput:unknown){
  const readiness=await this.releaseReadiness(organizationId,identity,publicationIdInput);
  throw new ConflictException('Official provider dispatch unavailable: '+
   [...new Set([...readiness.blockers,'no_durable_authorized_remote_attempt',
    'provider_egress_disabled_in_database'])].join(', '));
 }
 async assertExternalDispatchBlocked(organizationId:string,identity:VerifiedIdentity,
  publicationIdInput:unknown){
  const result=await this.releaseReadiness(organizationId,identity,publicationIdInput);
  throw new ConflictException('External publication disabled: '+result.blockers.join(', '));
 }
 async preflight(organizationId:string,publicationIdInput:unknown){
  const publicationId=id(publicationIdInput,'publication');
  return this.scoped(organizationId,async tx=>{
   const row=await tx.campaignPublication.findFirst({where:{organizationId,id:publicationId}});
   if(!row)throw new NotFoundException('Publication not found in tenant');
   const check=await this.check(tx,organizationId,row);
   if(row.status!=='PREPARED')check.reasons.push('publication_not_prepared');
   return{...check,internalReady:check.internalReady&&row.status==='PREPARED'};
  });
 }
 async simulate(organizationId:string,actorId:string,publicationIdInput:unknown,
  expectedVersionInput:unknown,scenarioInput?:unknown,simulationKeyInput?:unknown){
  id(actorId,'actor');const publicationId=id(publicationIdInput,'publication');
  if(!Number.isSafeInteger(expectedVersionInput)||(expectedVersionInput as number)<1)
   throw new BadRequestException('Expected publication version required');
  const expectedVersion=expectedVersionInput as number;
  const simulationRequested=scenarioInput!==undefined;
  let scenario:ReturnType<typeof assertSocialSimulationScenario>|null=null;
  let simulationKey:string|null=null;
  if(simulationRequested){
   try{scenario=assertSocialSimulationScenario(scenarioInput);}
   catch{throw new BadRequestException('Unsupported provider simulation scenario');}
   simulationKey=id(simulationKeyInput,'simulation request key',160);
   if(simulationKey.length<12)throw new BadRequestException('Simulation key must have 12+ characters');
  }else if(simulationKeyInput!==undefined)
   throw new BadRequestException('Simulation key requires an explicit scenario');
  return this.scoped(organizationId,async tx=>{
   const row=await tx.campaignPublication.findFirst({where:{organizationId,id:publicationId}});
   if(!row)throw new NotFoundException('Publication not found in tenant');
   let synthetic:ReturnType<typeof simulateProviderTransport>|null=null;
   if(scenario&&simulationKey){
    const approval=await tx.approval.findFirst({where:{organizationId,id:row.approvalId}});
    if(!approval||!isExactCreativeScope(approval.scope)||
       approval.scopeDigest!==row.scopeDigest||
       exactCreativeScopeHash(approval.scope)!==row.scopeDigest)
     throw new ConflictException('Exact immutable creative approval required for simulation');
    const connection=await tx.integrationConnection.findFirst({where:{
     organizationId,brandId:approval.scope.brandId,
     destinationRef:approval.scope.destinationRef
    }});
    if(!connection)throw new ConflictException('Registered tenant provider required for simulation');
    synthetic=simulateProviderTransport({
     organizationId,publicationId,integrationConnectionId:connection.id,
     providerKey:connection.providerKey,scopeDigest:row.scopeDigest,
     scenario,requestKey:simulationKey
    });
   }
   // The same canonical PublicationAttempt remains the only attempt owner.
   // Synthetic results never create a live provider dispatch or remote receipt.
   const receiptRef=synthetic?'internal:sandbox/'+createHash('sha256').update(JSON.stringify([
    'medsol-provider-simulation-receipt-v1',synthetic.providerRequestRef,
    organizationId,publicationId,row.scopeDigest
   ])).digest('hex'):'internal:sandbox/'+createHash('sha256').update(
    [organizationId,row.id,row.scopeDigest,'SANDBOX_V1'].join('|')).digest('hex');
   const status=synthetic?synthetic.outcome:'SIMULATED';
   if(row.status!=='PREPARED'){
    if(!synthetic&&row.status==='SIMULATED')
     return{publicationId,status:'SIMULATED',replayed:true,
      sandboxReceiptOnly:true,externalEffectsAuthorized:false};
    const prior=synthetic?await tx.publicationAttempt.findFirst({where:{
     organizationId,publicationId,mode:'SANDBOX'
    }}):null;
    if(synthetic&&prior?.evidenceRef===receiptRef&&
       prior.outcome===status&&row.status===status)
     return{publicationId,status,replayed:true,sandboxReceiptOnly:true,
      simulation:synthetic,externalEffectsAuthorized:false};
    throw new ConflictException(synthetic?
     'Publication already executed or held under different simulation intent':
     'Publication no longer ready for this simulation');
   }
   if(row.version!==expectedVersion)
    throw new ConflictException('Publication no longer ready for this simulation');
   const preflight=await this.check(tx,organizationId,row);
   if(!preflight.internalReady)
    throw new ConflictException('Publication preflight no longer valid: '+preflight.reasons.join(', '));
   const previous=await tx.publicationAttempt.count({where:{organizationId,publicationId}});
   if(previous>0)throw new ConflictException('Publication already owns attempt evidence');
   const attempt=await tx.publicationAttempt.create({data:{id:randomUUID(),
    organizationId,publicationId,sequence:1,mode:'SANDBOX',outcome:status,
    evidenceRef:receiptRef,inputDigest:row.scopeDigest,recordedBy:actorId}});
   const changed=await tx.campaignPublication.updateMany({where:{id:publicationId,
    organizationId,status:'PREPARED',version:row.version},
    data:{status,version:{increment:1}}});
   if(changed.count!==1)throw new ConflictException('Concurrent simulation claim');
   await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',actorId,
    action:synthetic?'CAMPAIGN_PROVIDER_SIMULATION_RECORDED':'PUBLICATION_SANDBOX_SIMULATED',
    objectType:'CampaignPublication',objectId:publicationId,
    correlationId:publicationId,
    after:{status,receiptRef,attemptId:attempt.id,
     ...(synthetic?{syntheticProviderKey:synthetic.providerKey,
      syntheticScenario:synthetic.scenario,syntheticTransport:synthetic.transport,
      syntheticReadback:synthetic.readback,
      virtualCallbackCount:synthetic.virtualCallbackCount,
      virtualReadbackMatchesApprovedScope:synthetic.virtualReadbackMatchesApprovedScope,
      syntheticProviderRequestRef:synthetic.providerRequestRef,
      syntheticPostRef:synthetic.simulatedRemotePostRef}:{}),
     actualPlatformDelivery:false,verifiedRemoteReceipts:0,
     externalEffectsAuthorized:false}}});
   await tx.outboxEvent.create({data:{organizationId,eventId:randomUUID(),
    eventType:synthetic?'CampaignProviderSimulationRecordedInternal':
     'CampaignPublicationSandboxSimulatedInternal',
    aggregateType:'CampaignPublication',aggregateId:publicationId,
    correlationId:publicationId,
    payload:{publicationId,attemptId:attempt.id,receiptRef,status,
     ...(synthetic?{scenario:synthetic.scenario,providerKey:synthetic.providerKey,
      readback:synthetic.readback,
      simulatedRemotePostRef:synthetic.simulatedRemotePostRef,
      virtualCallbackCount:synthetic.virtualCallbackCount,
      deduplicatedVirtualCallbackCount:synthetic.deduplicatedVirtualCallbackCount}:{}),
     actualPlatformDelivery:false,verifiedRemoteReceipts:0,
     externalEffectsAuthorized:false},version:row.version+1}});
   return{publicationId,status,replayed:false,sandboxReceiptOnly:true,
    receiptRef,...(synthetic?{simulation:synthetic}:{}),externalEffectsAuthorized:false};
  });
 }
 /**
  * E16 / WF08 live dispatch (OFF by default). Runs only when liveConnectorDecision
  * allows social.meta|social.linkedin for this deployment AND company, and every
  * existing gate passes: verified human with MANAGE_CAMPAIGN, PREPARED publication
  * at the expected version, current exact approval, approved copy, maker≠checker,
  * no dispatch hold/reservation, company kill switch off, VERIFIED destination with
  * a fresh provider account observation. The intent and audit commit BEFORE the
  * provider call; the publication moves straight to OUTCOME_UNKNOWN (dispatch cannot be retried) so
  * it can never be dispatched twice. An accepted HTTP response is NOT delivery;
  * only verifyLiveDispatch (GET readback) can record a verified receipt.
  * When the connector is not allowed, nothing is written and the simulated path
  * (simulate) remains the only path, unchanged.
  */
 async dispatchLive(organizationId:string,identity:VerifiedIdentity,publicationIdInput:unknown,
  expectedVersionInput:unknown,requestKeyInput:unknown){
  const publicationId=id(publicationIdInput,'publication');
  const requestKey=id(requestKeyInput,'dispatch request key',160);
  if(requestKey.length<12)throw new BadRequestException('Dispatch request key must have 12+ characters');
  if(!Number.isSafeInteger(expectedVersionInput)||(expectedVersionInput as number)<1)
   throw new BadRequestException('Expected publication version required');
  if(!identity||identity.organizationId!==organizationId||!identity.userId||!identity.subject)
   throw new ForbiddenException('Verified tenant-scoped human required');
  const providerRequestId='medsol-'+createHash('sha256').update(JSON.stringify([
   'medsol-live-social-dispatch-v1',organizationId,publicationId,requestKey])).digest('hex').slice(0,48);
  const intent=await this.scoped(organizationId,async tx=>{
   await assertActorPermissionInTenantTransaction(tx,identity,'MANAGE_CAMPAIGN');
   const prior=await tx.auditEvent.findFirst({where:{organizationId,objectType:'CampaignPublication',
    objectId:publicationId,action:'CAMPAIGN_PROVIDER_LIVE_DISPATCH_INTENT'}});
   if(prior){
    const after=(prior.after??{}) as Record<string,unknown>;
    if(after.providerRequestId!==providerRequestId)throw new ConflictException('Publication already dispatched under a different request key');
    const [outcome,publication]=await Promise.all([
     tx.auditEvent.findFirst({where:{organizationId,objectType:'CampaignPublication',
      objectId:publicationId,action:'CAMPAIGN_PROVIDER_LIVE_DISPATCH_OUTCOME'}}),
     tx.campaignPublication.findFirst({where:{organizationId,id:publicationId},select:{status:true}})
    ]);
    if(!publication)throw new NotFoundException('Publication not found in tenant');
    return{replay:true as const,status:publication.status,outcome:(outcome?.after??null) as Record<string,unknown>|null};
   }
   const row=await tx.campaignPublication.findFirst({where:{organizationId,id:publicationId}});
   if(!row)throw new NotFoundException('Publication not found in tenant');
   if(row.status!=='PREPARED'||row.version!==expectedVersionInput)
    throw new ConflictException('Publication no longer ready for dispatch');
   const preflight=await this.check(tx,organizationId,row);
   if(!preflight.internalReady)throw new ConflictException('Publication preflight no longer valid: '+preflight.reasons.join(', '));
   const approval=await tx.approval.findFirst({where:{organizationId,id:row.approvalId}});
   if(!approval||!isExactCreativeScope(approval.scope)||approval.scopeDigest!==row.scopeDigest||
      exactCreativeScopeHash(approval.scope)!==row.scopeDigest)
    throw new ConflictException('Exact immutable creative approval required for dispatch');
   if(!approval.decidedBy||!approval.requestedBy||approval.decidedBy===approval.requestedBy)
    throw new ForbiddenException('Maker and checker must be different people');
   const windowBlock=liveDispatchWindowBlock(approval.scope,approval.scopeExpiresAt??null,Date.now());
   if(windowBlock)throw new ConflictException(windowBlock);
   const revision=await tx.creativeAssetRevision.findFirst({where:{organizationId,id:row.creativeAssetRevisionId},
    select:{sourceKind:true,offlineRasterBase64:true,offlineLayeredSpec:true}});
   if(!revision)throw new ConflictException('Approved creative revision not found in tenant');
   const mediaBlock=liveDispatchMediaBlock(revision);
   if(mediaBlock)throw new ConflictException(mediaBlock);
   const attempts=await tx.publicationAttempt.count({where:{organizationId,publicationId}});
   if(attempts>0)throw new ConflictException('Publication already owns attempt, hold or reservation evidence');
   const settings=await effectiveSettingsInTransaction(tx,organizationId) as Record<string,unknown>;
   if(externalEffectsDenied(settings,false))throw new ConflictException('Company kill switch for external effects is on');
   const scope=approval.scope;
   const connection=await tx.integrationConnection.findFirst({where:{organizationId,
    brandId:scope.brandId,destinationRef:scope.destinationRef}});
   if(!connection||connection.status!=='VERIFIED'||!isApprovedSocialProvider(connection.providerKey))
    throw new ConflictException('Verified Meta or LinkedIn destination required for live dispatch');
   const provider=connection.providerKey;
   const connectorId=SOCIAL_CONNECTOR_FOR_PROVIDER[provider];
   const decision=liveConnectorDecision(connectorId,this.connectorEnv??process.env,settings);
   if(!decision.allowed)throw new ConnectorBlockedError(connectorId,decision.blocks);
   const observed=await tx.providerAccountObservation.findFirst({where:{organizationId,
    integrationConnectionId:connection.id,status:'OBSERVED'},orderBy:{expiresAt:'desc'}});
   if(!observed||observed.expiresAt.getTime()<=Date.now())
    throw new ConflictException('Fresh provider account observation required');
   const copy=row.copyVariantId?await tx.copyVariant.findFirst({where:{organizationId,id:row.copyVariantId,
    status:'APPROVED',version:row.copyVariantVersion??-1}}):null;
   const c=(copy?.content??{}) as Record<string,unknown>;
   const message=['headline','body','cta'].map(k=>typeof c[k]==='string'?(c[k] as string).trim():'').filter(Boolean).join('\n\n');
   if(!message)throw new ConflictException('Current approved copy text required for dispatch');
   const changed=await tx.campaignPublication.updateMany({where:{organizationId,id:publicationId,
    status:'PREPARED',version:row.version},data:{status:'OUTCOME_UNKNOWN',version:{increment:1}}});
   if(changed.count!==1)throw new ConflictException('Concurrent dispatch claim');
   const record={providerRequestId,connectorId,providerKey:provider,connectionId:connection.id,
    scopeDigest:row.scopeDigest,copyVariantId:row.copyVariantId,copyVariantVersion:row.copyVariantVersion,
    approvalId:approval.id,expectedProviderAccountRef:observed.providerAccountRef,
    remoteDeliveryVerified:false,externalEffectsAuthorized:true};
   await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',actorId:identity.userId,
    action:'CAMPAIGN_PROVIDER_LIVE_DISPATCH_INTENT',objectType:'CampaignPublication',
    objectId:publicationId,correlationId:publicationId,after:record}});
   await tx.outboxEvent.create({data:{organizationId,eventId:randomUUID(),
    eventType:'CampaignProviderLiveDispatchIntended',aggregateType:'CampaignPublication',
    aggregateId:publicationId,correlationId:publicationId,payload:record,version:row.version+1}});
   return{replay:false as const,settings,provider,connectionId:connection.id,
    accountRef:observed.providerAccountRef,message,row};
  });
  if(intent.replay)return{publicationId,providerRequestId,replayed:true,status:intent.status,
   outcome:intent.outcome,remoteDeliveryVerified:intent.status==='PUBLISHED_VERIFIED'};
  const adapter=this.liveAdapter(intent.provider,intent.settings,intent.connectionId,intent.accountRef);
  let observation;
  try{
   observation=await adapter.publish({organizationId,connectionId:intent.connectionId,publicationId,
    scopeDigest:intent.row.scopeDigest,mediaDigest:intent.row.scopeDigest,mediaObjectVersion:'not-sent',
    expectedProviderAccountRef:intent.accountRef,providerRequestId,message:intent.message,
    target:intent.provider==='META_GRAPH'?'FACEBOOK_PAGE':'LINKEDIN_ORGANIZATION'});
  }catch(error){
   observation={providerKey:intent.provider,providerRequestId,remoteDeliveryVerified:false as const,
    transportOutcome:'UNKNOWN' as const,failure:error instanceof Error?error.message.slice(0,200):'unknown'};
  }
  const outcome={providerRequestId,providerKey:observation.providerKey,
   transportOutcome:observation.transportOutcome,remotePostRef:observation.remotePostRef??null,
   providerTraceRef:observation.providerTraceRef??null,
   ...('failure' in observation?{failure:observation.failure}:{}),
   remoteDeliveryVerified:false,automaticRetryAllowed:false};
  await this.scoped(organizationId,async tx=>{
   await tx.auditEvent.create({data:{organizationId,actorType:'SYSTEM',actorId:'live-social-dispatch',
    action:'CAMPAIGN_PROVIDER_LIVE_DISPATCH_OUTCOME',objectType:'CampaignPublication',
    objectId:publicationId,correlationId:publicationId,after:outcome}});
   await tx.outboxEvent.create({data:{organizationId,eventId:randomUUID(),
    eventType:'CampaignProviderLiveDispatchObserved',aggregateType:'CampaignPublication',
    aggregateId:publicationId,correlationId:publicationId,payload:outcome,version:intent.row.version+1}});
  });
  return{publicationId,providerRequestId,replayed:false,status:'OUTCOME_UNKNOWN',outcome,remoteDeliveryVerified:false};
 }
 /** GET-only provider readback. Records VERIFIED only when the provider returns the
  * same post owned by the observed account; mismatches are recorded, never hidden. */
 async verifyLiveDispatch(organizationId:string,identity:VerifiedIdentity,publicationIdInput:unknown){
  const publicationId=id(publicationIdInput,'publication');
  if(!identity||identity.organizationId!==organizationId||!identity.userId||!identity.subject)
   throw new ForbiddenException('Verified tenant-scoped human required');
  const ctx=await this.scoped(organizationId,async tx=>{
   await assertActorPermissionInTenantTransaction(tx,identity,'MANAGE_CAMPAIGN');
   const [intent,outcome,verified]=await Promise.all(['INTENT','OUTCOME','READBACK_VERIFIED'].map(a=>
    tx.auditEvent.findFirst({where:{organizationId,objectType:'CampaignPublication',objectId:publicationId,
     action:'CAMPAIGN_PROVIDER_LIVE_'+(a==='READBACK_VERIFIED'?a:'DISPATCH_'+a)}})));
   if(!intent||!outcome)throw new ConflictException('No recorded live dispatch for this publication');
   const i=intent.after as Record<string,unknown>,o=outcome.after as Record<string,unknown>;
   if(verified)return{done:verified.after as Record<string,unknown>};
   if(typeof o.remotePostRef!=='string')throw new ConflictException('Provider returned no post reference; outcome stays unknown');
   if(!isApprovedSocialProvider(i.providerKey))throw new ConflictException('Unsupported provider');
   const settings=await effectiveSettingsInTransaction(tx,organizationId) as Record<string,unknown>;
   return{done:null,settings,provider:i.providerKey,connectionId:String(i.connectionId),
    accountRef:String(i.expectedProviderAccountRef),remotePostRef:o.remotePostRef,providerRequestId:String(i.providerRequestId)};
  });
  let result=ctx.done;
  if(!result){
   const read=await this.liveAdapter(ctx.provider!,ctx.settings!,ctx.connectionId!,ctx.accountRef!)
    .inspectRemotePost({connectionId:ctx.connectionId!,remotePostRef:ctx.remotePostRef!,
     target:ctx.provider==='META_GRAPH'?'FACEBOOK_PAGE':'LINKEDIN_ORGANIZATION'});
   const matches=read.verifiedCustomerAccountRef===ctx.accountRef&&
    (read.remotePostRef===ctx.remotePostRef||read.remotePostRef.endsWith('_'+ctx.remotePostRef)||ctx.remotePostRef!.endsWith('_'+read.remotePostRef));
   result={providerRequestId:ctx.providerRequestId,remotePostRef:read.remotePostRef,
    observedAccountRef:read.verifiedCustomerAccountRef,observedAt:read.observedAt.toISOString(),
    remoteDeliveryVerified:matches,mediaDigestVerified:false};
  }
  const readback=result;
  return this.scoped(organizationId,async tx=>{
   await tx.$queryRaw`SELECT "id" FROM "CampaignPublication"
    WHERE "organizationId"=${organizationId} AND "id"=${publicationId} FOR UPDATE`;
   const row=await tx.campaignPublication.findFirst({where:{organizationId,id:publicationId}});
   if(!row)throw new NotFoundException('Publication not found');
   const verified=await tx.auditEvent.findFirst({where:{
    organizationId,objectType:'CampaignPublication',objectId:publicationId,
    action:'CAMPAIGN_PROVIDER_LIVE_READBACK_VERIFIED',
   }});
   const receipt=verified?verified.after as Record<string,unknown>:readback;
   const matches=receipt.remoteDeliveryVerified===true;
   if(!verified){
    await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',actorId:identity.userId,
     action:matches?'CAMPAIGN_PROVIDER_LIVE_READBACK_VERIFIED':'CAMPAIGN_PROVIDER_LIVE_READBACK_MISMATCH',
     objectType:'CampaignPublication',objectId:publicationId,correlationId:publicationId,after:receipt as Prisma.InputJsonValue}});
   }
   if(matches&&row.status==='OUTCOME_UNKNOWN'){
    const changed=await tx.campaignPublication.updateMany({where:{
     organizationId,id:publicationId,status:'OUTCOME_UNKNOWN',version:row.version,
    },data:{status:'PUBLISHED_VERIFIED',version:{increment:1}}});
    if(changed.count!==1)throw new ConflictException('Publication changed during provider readback');
   }
   return{publicationId,replayed:!!verified,...receipt,remoteDeliveryVerified:matches,
    status:matches&&row.status==='OUTCOME_UNKNOWN'?'PUBLISHED_VERIFIED':row.status};
  });
 }
 async cancel(organizationId:string,actorId:string,publicationIdInput:unknown,
  expectedVersionInput:unknown,reasonInput:unknown){
  id(actorId,'actor');const publicationId=id(publicationIdInput,'publication');
  const reason=typeof reasonInput==='string'?reasonInput.trim():'';
  if(reason.length<12||reason.length>500)throw new BadRequestException('Reason must be 12–500 characters');
  if(!Number.isSafeInteger(expectedVersionInput)||(expectedVersionInput as number)<1)
   throw new BadRequestException('Expected publication version required');
  return this.scoped(organizationId,async tx=>{
   const row=await tx.campaignPublication.findFirst({where:{organizationId,id:publicationId}});
   if(!row)throw new NotFoundException('Publication not found');
   if(row.status==='CANCELLED')return{publicationId,status:'CANCELLED',replayed:true};
   if(row.status!=='PREPARED'||row.version!==expectedVersionInput)
    throw new ConflictException('Only unexecuted publication can be cancelled');
   const changed=await tx.campaignPublication.updateMany({where:{
    organizationId,id:publicationId,status:'PREPARED',version:row.version},
    data:{status:'CANCELLED',version:{increment:1}}});
   if(changed.count!==1)throw new ConflictException('Concurrent cancellation');
   await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',actorId,
    action:'CAMPAIGN_PUBLICATION_CANCELLED',objectType:'CampaignPublication',objectId:publicationId,
    correlationId:publicationId,after:{reason,status:'CANCELLED',
     externalEffectsAuthorized:false}}});
   await tx.outboxEvent.create({data:{organizationId,eventId:randomUUID(),
    eventType:'CampaignPublicationCancelledInternal',aggregateType:'CampaignPublication',
    aggregateId:publicationId,correlationId:publicationId,
    payload:{publicationId,status:'CANCELLED',externalEffectsAuthorized:false},
    version:row.version+1}});
   return{publicationId,status:'CANCELLED',replayed:false,externalEffectsAuthorized:false};
  });
 }
}
