import {brandWhere,requireCampaignBrand} from './brand-access.js';
import {resolveEffectivePermissions} from './effective-permissions.js';
// Close-out Z6b
import {enforceBrandClaimPolicy} from './brand-claim-policy.js';
import {assertRegionalEntitlement} from './product-portfolio.js';
import {BadRequestException,ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import {Prisma,type ContentDerivative,type CreativeTemplate,type CopyVariant} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {authorize,authorizeBranded,exact,str,choice,identifier,integer,date,assertVersion,json,hash,offline,record} from './x1-work-planning-domain.js';
import {createGovernedApproval,decideGovernedApproval} from './approval.service.js';
import {rightsUsable} from './x3-creative-operations.js';
import {isExactCreativeScope,exactCreativeScopeHash} from './exact-creative-scope.js';
import {effectiveSettingsInTransaction} from './settings.service.js';
import {isIndustryId,requiredClaimsReview} from '@medsol/contracts';
import {approvedVoiceProfile,ComplianceService} from './k6.service.js';
import {CHANNELS,FORMATS,locale,derivativeContent,contentQuality,evergreenProposal,
 templateFit,populateTemplate,copyContent,assertReviewTransition} from './content-lifecycle-domain.js';

type Tx=Prisma.TransactionClient;
type Actor=VerifiedIdentity;
type Kind='REPURPOSING'|'LOCALIZATION';
type Item=ContentDerivative|CreativeTemplate|CopyVariant;
const options={isolationLevel:Prisma.TransactionIsolationLevel.Serializable};
async function references(tx:Tx,org:string){
 const [revisions,rights]=await Promise.all([
  tx.creativeAssetRevision.findMany({where:{organizationId:org,asset:{status:'ACTIVE'}},select:{
   id:true,version:true,sourceKind:true,sourceRef:true,assetId:true,
   asset:{select:{title:true,version:true}},rightsExpiresAt:true,rightsReviewedAt:true},take:200}),
  tx.creativeRightsRecord.findMany({where:{organizationId:org,status:'GRANTED',expiresAt:{gt:new Date()}},
   select:{id:true,title:true,sourceRef:true,expiresAt:true},take:200})
 ]);
 return {revisions:revisions.filter(r=>r.version===r.asset.version&&r.rightsReviewedAt),rights};
}
const audit=async(tx:Tx,a:Actor,action:string,type:string,id:string,after:unknown)=>{
 await tx.auditEvent.create({data:{organizationId:a.organizationId,actorType:'HUMAN',actorId:a.userId,
  action:'Y1_'+action,objectType:type,objectId:id,correlationId:randomUUID(),after:json({data:after,...offline})}});
};
async function lock(tx:Tx,org:string){
 await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'y1:'+org}))::text`;
}
async function regulated(tx:Tx,org:string){
 const s=await effectiveSettingsInTransaction(tx,org);
 const packs=Array.isArray(s['org.industryPacks'])?s['org.industryPacks'].filter(isIndustryId):[];
 return requiredClaimsReview(packs).level==='REGULATED';
}
async function source(tx:Tx,org:string,revisionId:string,rightsId:string,market:string,channel:string,approved:boolean){
 const revision=await tx.creativeAssetRevision.findFirst({where:{organizationId:org,id:revisionId},include:{asset:true}});
 if(!revision)throw new NotFoundException('Source revision not found');
 const brand=await tx.brand.findFirst({where:{organizationId:org,id:revision.asset.brandId,status:'ACTIVE'}});
 const master=await tx.brandMasterRevision.findFirst({where:{organizationId:org,status:'APPROVED'},orderBy:{version:'desc'}});
 const grant=await tx.creativeRightsRecord.findFirst({where:{organizationId:org,id:rightsId}});
 if(!brand||!master||revision.asset.status!=='ACTIVE'||revision.asset.version!==revision.version||
  !revision.rightsReviewedAt||revision.rightsExpiresAt<=new Date())
  throw new ConflictException('Current source revision, approved brand and reviewed rights required');
 if(!grant||grant.sourceRef!==revision.sourceRef||!rightsUsable(grant,channel,market))
  throw new ConflictException('Exact source rights do not cover this channel and market');
 if(approved){
  const decisions=await tx.approval.findMany({where:{organizationId:org,objectType:'CreativeAssetRevision',
   creativeAssetRevisionId:revision.id,decision:'APPROVED',scopeExpiresAt:{gt:new Date()}},take:100});
  const valid=decisions.some(a=>{
   const scope=a.scope;
   return isExactCreativeScope(scope)&&scope.revisionId===revision.id&&scope.assetId===revision.assetId&&
    scope.revisionVersion===revision.version&&scope.brandId===revision.asset.brandId&&
    scope.renditionDigest===revision.renditionDigest&&scope.sourceRef===revision.sourceRef&&
    scope.policyVersion==='v'+master.version&&a.scopeDigest===exactCreativeScopeHash(scope)&&
    a.scopeExpiresAt?.toISOString()===scope.expiresAt;
  });
  if(!valid)throw new ConflictException('Current exact source approval required');
 }
 return {revision,grant,master};
}
type Source=Awaited<ReturnType<typeof source>>;
function assertPin(row:ContentDerivative|CreativeTemplate,s:Source){
 if(row.sourceVersion!==s.revision.version||row.sourceDigest!==s.revision.renditionDigest||
  row.rightsVersion!==s.grant.version||row.brandRevisionId!==s.master.id)
  throw new ConflictException('Source, rights or brand pin changed; prepare a new draft');
}
// Close-out Z6b
export async function reusableContentIn(tx:Tx,org:string,derivativeId:string,version:number|undefined,now=new Date()){
 const row=await tx.contentDerivative.findFirst({where:{organizationId:org,id:derivativeId}});
 if(!row)throw new NotFoundException('Tenant content derivative not found');
 if(version!==undefined&&row.version!==version)throw new ConflictException('Content derivative version changed');
 if(row.status!=='APPROVED'||row.reviewDueAt<=now)throw new ConflictException('Current approved derivative required');
 const pinned=await source(tx,org,row.sourceRevisionId,row.rightsRecordId,row.market,row.channel,true);
 assertPin(row,pinned);
 const snapshot=record(row.content);
 const copy=snapshot.copy;
 const policy=await enforceBrandClaimPolicy(tx,org,pinned.revision.asset.brandId,copy);
 const productId=typeof snapshot.productId==='string'?snapshot.productId:null;
 const entitlement=productId?await assertRegionalEntitlement(tx,org,productId,row.market,row.locale,now):null;
 const checked=record(row.checks);
 if(hash(policy)!==hash(checked.policy??null)||hash(entitlement)!==hash(checked.entitlement??null))
  throw new ConflictException('Content policy or entitlement changed; review the source again');
 return {row,pinned,copy};
}
const digest=(row:Item)=>{
 const {status,approvalId,updatedAt,createdAt,...scope}=row;
 return hash({...scope,...('reviewDueAt' in scope?{reviewDueAt:scope.reviewDueAt.toISOString()}:{} )});
};
async function review(tx:Tx,a:Actor,type:string,row:Item,raw:Record<string,unknown>,action:string){
 if(action==='SUBMIT'){
  if(row.createdBy!==a.userId)throw new ForbiddenException('Draft owner submits');
  const next={...row,version:row.version+1};
  const receipt=await createGovernedApproval(tx,{organizationId:a.organizationId,objectType:type,objectId:row.id,
   scopeDigest:digest(next),requestedBy:a.userId,requiredAuthority:'CONTENT_INTERNAL_REVIEW',
   riskLevel:'R2',scope:{version:next.version}});
  return {status:'IN_REVIEW',approvalId:receipt.id,version:{increment:1}};
 }
 if(!row.approvalId)throw new ConflictException('Pending approval required');
 const decision=await decideGovernedApproval(tx,{organizationId:a.organizationId,objectType:type,objectId:row.id,
  approvalId:row.approvalId,scopeDigest:digest(row),deciderUserId:a.userId,
  decision:choice(raw.decision,['APPROVED','REJECTED'] as const),rationale:str(raw.reason,2000,3)});
 return {status:decision.decision,version:{increment:1}};
}
async function derivativeChecks(tx:Tx,org:string,s:Source,market:string,language:string,raw:unknown,compliance:ComplianceService){
 const b=exact(raw,['copy','productType','audience','productId']);
 const content=derivativeContent(b.copy);
 const productId=b.productId===null?null:identifier(b.productId);
 if(productId&&!await tx.marketingProduct.findFirst({where:{organizationId:org,id:productId,lifecycle:'ACTIVE'}}))
  throw new BadRequestException('Active tenant product required');
 const entitlement=productId?await assertRegionalEntitlement(tx,org,productId,market,language):null;
 const refs=await tx.claimReference.findMany({where:{organizationId:org,status:'ACTIVE',
  id:{in:content.claims.flatMap(c=>c.claimRefId?[c.claimRefId]:[])},
  OR:[{validUntil:null},{validUntil:{gt:new Date()}}]}});
 const active=refs.filter(c=>c.productRef===null||c.productRef===productId).map(c=>c.id);
 const voice=await approvedVoiceProfile(tx,org,s.revision.asset.brandId);
 const text=s.revision.offlineEditableCopy??JSON.stringify(s.revision.offlineLayeredSpec??'');
 const quality=contentQuality(content,text,language,active,voice?.profile.bannedWords??[],voice?.profile.preferredWords??[]);
 const policy=await enforceBrandClaimPolicy(tx,org,s.revision.asset.brandId,content);
 const regulatedPack=await regulated(tx,org);
 const material={headline:content.headline,body:content.body,claims:content.claims,sections:content.sections};
 const result=regulatedPack?await compliance.checkContentIn(tx,org,{jurisdiction:market,
  productType:b.productType,audience:b.audience,content:material}):null;
 const normalized={copy:content,productType:str(b.productType,40),audience:str(b.audience,40),productId};
 return {normalized,quality,regulatedPack,compliance:result,...(entitlement?{entitlement}:{}),...(policy?{policy}:{})};
}
function ready(checks:Awaited<ReturnType<typeof derivativeChecks>>){
 if(!checks.quality.directionMatches||!checks.quality.contrastPass||!checks.quality.altTextPresent||
  !checks.quality.linkTextPass||checks.quality.missingClaimReferences.length||checks.quality.bannedTerms.length)
  throw new ConflictException('Content quality requires correction before review');
 if(checks.regulatedPack&&checks.compliance?.verdict!=='CHECKS_PASSED_HUMAN_SIGNOFF_REQUIRED')
  throw new ConflictException('Regional rulebook checks must pass before review');
}
export class ContentLifecycleOperations{
 constructor(private readonly db:PrismaService,private readonly compliance:ComplianceService){}
 async listDerivatives(a:Actor,kind:Kind){
  return withMarketingTenant(this.db,a.organizationId,async tx=>{
   await authorize(tx,a,'creative:view');
   const rows=await tx.contentDerivative.findMany({where:{organizationId:a.organizationId,kind},take:200,
    orderBy:{updatedAt:'desc'}});
   const items=[];
   for(const row of rows){
    let current=true;
    try{assertPin(row,await source(tx,a.organizationId,row.sourceRevisionId,row.rightsRecordId,row.market,row.channel,true));}
    catch(e){if(!(e instanceof ConflictException||e instanceof NotFoundException))throw e;current=false;}
    items.push({...row,sourceCurrent:current,approvalInherited:false,
     proposedAction:evergreenProposal(row.status,current,current,row.reviewDueAt,new Date())});
   }
   await authorize(tx,a,'ugc:view');
   const claimRefs=await tx.claimReference.findMany({where:{organizationId:a.organizationId,status:'ACTIVE',
    OR:[{validUntil:null},{validUntil:{gt:new Date()}}]},select:{id:true,claimText:true},
    orderBy:[{claimText:'asc'},{id:'asc'}],take:200});
   return {items,claims:claimRefs.map(row=>({id:row.id,name:row.claimText})),...await references(tx,a.organizationId),...offline};
  });
 }
 async saveDerivative(a:Actor,kind:Kind,raw:unknown){
  const b=exact(raw,['sourceRevisionId','rightsRecordId','market','channel','locale','format','content',
   'reviewDueAt','expectedVersion'],['id']);
  const org=a.organizationId;
  const market=str(b.market,20),channel=choice(b.channel,CHANNELS),language=locale(b.locale);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'creative:edit');
   await lock(tx,org);
   const prior=b.id?await tx.contentDerivative.findFirst({where:{organizationId:org,id:identifier(b.id),kind}}):null;
   if(b.id&&!prior)throw new NotFoundException('Derivative not found');
   if((prior?.version??0)!==integer(b.expectedVersion))throw new ConflictException('Version changed');
   if(prior&&(prior.createdBy!==a.userId||prior.status==='RETIRED'))
    throw new ForbiddenException('Draft owner required; retired content cannot be edited');
   const s=await source(tx,org,identifier(b.sourceRevisionId),identifier(b.rightsRecordId),market,channel,true);
   const checks=await derivativeChecks(tx,org,s,market,language,b.content,this.compliance);
   const reviewDueAt=date(b.reviewDueAt);
   if(reviewDueAt<=new Date())throw new BadRequestException('Future review deadline required');
   const data={kind,sourceRevisionId:s.revision.id,sourceVersion:s.revision.version,sourceDigest:s.revision.renditionDigest,
    rightsRecordId:s.grant.id,rightsVersion:s.grant.version,brandRevisionId:s.master.id,market,channel,locale:language,
    format:choice(b.format,FORMATS),content:json(checks.normalized),checks:json({...checks,translationReview:null}),
    reviewDueAt,status:'DRAFT',approvalId:null};
   const row=prior?await tx.contentDerivative.update({where:{id:prior.id},data:{...data,version:{increment:1}}}):
    await tx.contentDerivative.create({data:{...data,organizationId:org,createdBy:a.userId}});
   await audit(tx,a,'DERIVATIVE_SAVED','ContentDerivative',row.id,{kind,version:row.version,sourceRevisionId:s.revision.id});
   return {...row,approvalInherited:false,...offline};
  },options);
 }
 async derivativeAction(a:Actor,kind:Kind,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','action','reason'],['decision','reviewDueAt']);
  const action=choice(b.action,['TRANSLATION_REVIEW','SUBMIT','DECIDE','KEEP','REFRESH','RETIRE'] as const);
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,['DECIDE','TRANSLATION_REVIEW','KEEP','RETIRE'].includes(action)?'creative:approve':'creative:edit');
   await lock(tx,org);
   const row=await tx.contentDerivative.findFirst({where:{organizationId:org,id:identifier(id),kind}});
   if(!row)throw new NotFoundException('Derivative not found');
   assertVersion(row,b.expectedVersion);
   const reason=str(b.reason,2000,3);
   let data:Prisma.ContentDerivativeUpdateInput;
   if(action==='RETIRE'||action==='REFRESH'){
    if(row.status==='RETIRED')throw new ConflictException('Already retired');
    data={status:action==='RETIRE'?'RETIRED':'REVIEW_REQUIRED',version:{increment:1}};
   }else{
    const s=await source(tx,org,row.sourceRevisionId,row.rightsRecordId,row.market,row.channel,true);
    assertPin(row,s);
    const checks=await derivativeChecks(tx,org,s,row.market,row.locale,row.content,this.compliance);
    ready(checks);
    const stored=record(row.checks);
    if(hash({...stored,translationReview:null})!==hash({...checks,translationReview:null}))
     throw new ConflictException('Quality evidence changed; refresh the draft');
    if(action==='TRANSLATION_REVIEW'){
     if(kind!=='LOCALIZATION'||row.createdBy===a.userId||row.status!=='DRAFT')
      throw new ForbiddenException('Independent translation reviewer required for a draft');
     data={checks:json({...stored,translationReview:{reviewerId:a.userId,reason,contentDigest:hash(row.content)}}),
      version:{increment:1}};
    }else if(action==='KEEP'){
     if(row.status!=='APPROVED')throw new ConflictException('Only approved content can be kept');
     const due=date(b.reviewDueAt);
     if(due<=new Date())throw new BadRequestException('Future review date required');
     // Keep is a new review requirement, not an extension of approval scope.
     data={reviewDueAt:due,status:'REVIEW_REQUIRED',version:{increment:1}};
    }else{
     assertReviewTransition(row.status,action);
     if(kind==='LOCALIZATION'){
      const t=stored.translationReview as {reviewerId?:string;contentDigest?:string}|null;
      if(!t?.reviewerId||t.reviewerId===row.createdBy||t.contentDigest!==hash(row.content))
       throw new ConflictException('Independent exact translation review required');
      if(action==='DECIDE'&&t.reviewerId===a.userId)
       throw new ForbiddenException('Regional approval requires a different reviewer from translation review');
      const reviewer=await tx.user.findFirst({where:{organizationId:org,id:t.reviewerId,disabledAt:null},
       select:{id:true,role:true,email:true,oidcSubject:true}});
      if(!reviewer?.oidcSubject)throw new ConflictException('An active translation reviewer is required');
      await authorize(tx,{organizationId:org,userId:reviewer.id,role:reviewer.role,
       email:reviewer.email,subject:reviewer.oidcSubject},'creative:approve');
     }
     if(action==='DECIDE'&&checks.regulatedPack)await authorize(tx,a,'claims:review');
     data=await review(tx,a,'ContentDerivative',row,b,action);
    }
   }
   const updated=await tx.contentDerivative.update({where:{id:row.id},data});
   await audit(tx,a,'DERIVATIVE_'+action,'ContentDerivative',row.id,{reason,version:updated.version,status:updated.status});
   return {...updated,approvalInherited:false,regionalReleaseExternal:false,...offline};
  },options);
 }
 async withdrawSource(a:Actor,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','reason']),org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'creative:approve');
   await lock(tx,org);
   const asset=await tx.creativeAsset.findFirst({where:{organizationId:org,id:identifier(id),status:'ACTIVE'}});
   if(!asset)throw new NotFoundException('Active source asset not found');
   assertVersion(asset,b.expectedVersion);
   const retired=await tx.creativeAsset.updateMany({
    where:{organizationId:org,id:asset.id,version:asset.version,status:'ACTIVE'},data:{status:'RETIRED'}
   });
   if(retired.count!==1)throw new ConflictException('Source changed before withdrawal');
   const revisionIds=(await tx.creativeAssetRevision.findMany({where:{organizationId:org,assetId:asset.id},
    select:{id:true}})).map(r=>r.id);
   const derivatives=await tx.contentDerivative.updateMany({where:{organizationId:org,sourceRevisionId:{in:revisionIds},
    status:{not:'RETIRED'}},data:{status:'REVIEW_REQUIRED',version:{increment:1}}});
   const templates=await tx.creativeTemplate.updateMany({where:{organizationId:org,sourceRevisionId:{in:revisionIds},
    status:{not:'RETIRED'}},data:{status:'REVIEW_REQUIRED',version:{increment:1}}});
   await audit(tx,a,'SOURCE_WITHDRAWN','CreativeAsset',asset.id,
    {reason:str(b.reason,2000,3),revisionIds,derivatives:derivatives.count,templates:templates.count});
   return {assetId:asset.id,derivativesFlagged:derivatives.count,templatesFlagged:templates.count,...offline};
  },options);
 }
 async templates(a:Actor){
  return withMarketingTenant(this.db,a.organizationId,async tx=>{
   await authorize(tx,a,'creative:view');
   await authorize(tx,a,'ugc:view');
   return {...await references(tx,a.organizationId),items:await tx.creativeTemplate.findMany({where:{organizationId:a.organizationId},
    take:200,orderBy:{updatedAt:'desc'}}),...offline};
  });
 }
 async saveTemplate(a:Actor,raw:unknown){
  const b=exact(raw,['sourceRevisionId','rightsRecordId','market','channel','title','slots','formats','locales','expectedVersion'],['id']);
  const org=a.organizationId,market=str(b.market,20),channel=choice(b.channel,CHANNELS);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'creative:edit');
   await lock(tx,org);
   const prior=b.id?await tx.creativeTemplate.findFirst({where:{organizationId:org,id:identifier(b.id)}}):null;
   if(b.id&&!prior)throw new NotFoundException('Template not found');
   if((prior?.version??0)!==integer(b.expectedVersion))throw new ConflictException('Version changed');
   if(prior&&(prior.createdBy!==a.userId||prior.status==='RETIRED'))throw new ForbiddenException('Draft owner required');
   const s=await source(tx,org,identifier(b.sourceRevisionId),identifier(b.rightsRecordId),market,channel,false);
   if(s.revision.sourceKind!=='EDITABLE_SOURCE'||!s.revision.offlineLayeredSpec)
    throw new ConflictException('A real structured layered source is required, never a flattened export');
   const fit=templateFit(s.revision.offlineLayeredSpec,b.slots,b.formats,b.locales);
   if(fit.sourceDigest!==s.revision.offlineLayeredSourceDigest||fit.renditionDigest!==s.revision.renditionDigest)
    throw new ConflictException('Stored source or rendition digest changed');
   const data={sourceRevisionId:s.revision.id,sourceVersion:s.revision.version,sourceDigest:s.revision.renditionDigest,
    rightsRecordId:s.grant.id,rightsVersion:s.grant.version,brandRevisionId:s.master.id,market,channel,
    title:str(b.title,160),slots:json(fit.slots),formats:json(fit.formats),locales:json(fit.locales),status:'DRAFT',approvalId:null};
   const row=prior?await tx.creativeTemplate.update({where:{id:prior.id},data:{...data,version:{increment:1}}}):
    await tx.creativeTemplate.create({data:{...data,organizationId:org,createdBy:a.userId}});
   await audit(tx,a,'TEMPLATE_SAVED','CreativeTemplate',row.id,{version:row.version,sourceRevisionId:s.revision.id});
   return {...row,fixtureRenderPassed:true,...offline};
  },options);
 }
 async templateAction(a:Actor,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','action','reason'],['decision','values','requestKey']);
  const action=choice(b.action,['SUBMIT','DECIDE','RETIRE','REUSE'] as const),org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,['DECIDE','RETIRE'].includes(action)?'creative:approve':'creative:edit');
   await lock(tx,org);
   const row=await tx.creativeTemplate.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!row)throw new NotFoundException('Template not found');
   assertVersion(row,b.expectedVersion);
   const reason=str(b.reason,2000,3);
   if(action==='RETIRE'){
    assertReviewTransition(row.status,action);
    const result=await tx.creativeTemplate.update({where:{id:row.id},data:{status:'RETIRED',version:{increment:1}}});
    await audit(tx,a,'TEMPLATE_RETIRED','CreativeTemplate',row.id,{reason});
    return {...result,...offline};
   }
   const s=await source(tx,org,row.sourceRevisionId,row.rightsRecordId,row.market,row.channel,false);
   assertPin(row,s);
   const fit=templateFit(s.revision.offlineLayeredSpec,row.slots,row.formats,row.locales);
   if(fit.renditionDigest!==row.sourceDigest)throw new ConflictException('Template source no longer matches');
   if(action==='REUSE'){
    if(row.status!=='APPROVED'||!row.approvalId)throw new ConflictException('Approved template required');
    const approval=await tx.approval.findFirst({where:{organizationId:org,id:row.approvalId,decision:'APPROVED',
     objectType:'Governed:CreativeTemplate',objectId:row.id}});
    if(!approval||approval.scopeDigest!==digest({...row,version:row.version-1}))
     throw new ConflictException('Exact template approval required');
    // Close-out Z1: an image slot takes a current, active raster revision in this tenant, pinned by digest.
    let imageRightsUntil:Date|null=null;const images:Record<string,string>={};
    const imageId=b.values&&typeof b.values==='object'?(b.values as Record<string,unknown>).image:undefined;
    if(typeof imageId==='string'&&/^[A-Za-z0-9_-]{3,160}$/.test(imageId)){
     const img=await tx.creativeAssetRevision.findFirst({where:{organizationId:org,id:imageId,offlineRasterBase64:{not:null},rightsExpiresAt:{gt:new Date()},
      asset:{status:'ACTIVE'}},select:{id:true,renditionDigest:true,rightsExpiresAt:true}});
     if(img){images[img.id]=img.renditionDigest;imageRightsUntil=img.rightsExpiresAt;}
    }
    const design=populateTemplate(s.revision.offlineLayeredSpec,row.slots,row.formats,row.locales,b.values,images);
    const key='y1-template-'+identifier(b.requestKey),requestDigest=hash([row.id,row.version,design.sourceDigest,a.userId]);
    const receipt=await tx.commandReceipt.findUnique({where:{organizationId_commandId:{organizationId:org,commandId:key}}});
    if(receipt){
     const old=record(receipt.response);
     if(old.requestDigest!==requestDigest)throw new ConflictException('Reuse key has different content');
     return {...old,replayed:true,...offline};
    }
    const {createTemplateDraftIn}=await import('./creative-asset.service.js');
    const result=await createTemplateDraftIn(tx,a,s.revision,row,design,
     new Date(Math.min(s.grant.expiresAt!.getTime(),s.revision.rightsExpiresAt.getTime(),imageRightsUntil?.getTime()??Infinity)));
    const response={...result,templateId:row.id,templateVersion:row.version,requestDigest,approvalInherited:false,...offline};
    await tx.commandReceipt.create({data:{organizationId:org,commandId:key,commandType:'Y1TemplateReuse',
     correlationId:result.revisionId,status:'COMPLETED',response:json(response)}});
    await audit(tx,a,'TEMPLATE_REUSED','CreativeTemplate',row.id,{revisionId:result.revisionId,reason});
    return response;
   }
   assertReviewTransition(row.status,action);
   const data=await review(tx,a,'CreativeTemplate',row,b,action);
   const updated=await tx.creativeTemplate.update({where:{id:row.id},data});
   await audit(tx,a,'TEMPLATE_'+action,'CreativeTemplate',row.id,{status:updated.status,reason});
   return {...updated,...offline};
  },options);
 }
 async copies(a:Actor){
  return withMarketingTenant(this.db,a.organizationId,async tx=>{
   const scope=await authorizeBranded(tx,a,'creative:view');
   const campaigns=await tx.campaign.findMany({where:{organizationId:a.organizationId,...brandWhere(scope)},select:{id:true,name:true},take:200});
   const items=await tx.copyVariant.findMany({where:{organizationId:a.organizationId,...(scope==='ALL'?{}:{campaignId:{in:campaigns.map(c=>c.id)}})},
    take:200,orderBy:{updatedAt:'desc'}});
   // G1-006: a returned or approved copy variant carries its reviewer's note, so the author sees why.
   const ids=items.map(i=>i.approvalId).filter((x):x is string=>!!x);
   const notes=new Map((ids.length?await tx.approval.findMany({where:{organizationId:a.organizationId,id:{in:ids},decision:{not:'PENDING'}},select:{id:true,decision:true,rationale:true,decidedAt:true}}):[]).map(r=>[r.id,r]));
   return {campaigns,items:items.map(i=>{const n=i.approvalId?notes.get(i.approvalId):undefined;return n?{...i,reviewerDecision:{decision:n.decision,rationale:n.rationale,decidedAt:n.decidedAt}}:i;}),...offline};
  });
 }
 async saveCopy(a:Actor,raw:unknown){
  const b=exact(raw,['campaignId','channel','content','expectedVersion'],['id','experimentRef']);
  const org=a.organizationId,campaignId=identifier(b.campaignId);
  return withMarketingTenant(this.db,org,async tx=>{
   const scope=await authorizeBranded(tx,a,'creative:edit');
   await lock(tx,org);
   if(!await tx.campaign.findFirst({where:{organizationId:org,id:campaignId,...brandWhere(scope)}}))
    throw new NotFoundException('Tenant campaign not found');
   const prior=b.id?await tx.copyVariant.findFirst({where:{organizationId:org,id:identifier(b.id)}}):null;
   if(b.id&&!prior)throw new NotFoundException('Copy variant not found');
   if(prior)await requireCampaignBrand(tx,org,prior.campaignId,scope);
   if((prior?.version??0)!==integer(b.expectedVersion))throw new ConflictException('Version changed');
   if(prior&&(prior.createdBy!==a.userId||prior.status==='RETIRED'))throw new ForbiddenException('Draft owner required');
   // No new experiment owner; optional opaque reference is not verified as an experiment.
   const experimentRef=b.experimentRef===undefined||b.experimentRef===null?null:identifier(b.experimentRef);
   const data={campaignId,channel:choice(b.channel,CHANNELS),content:json(copyContent(b.content)),
    experimentRef,status:'DRAFT',approvalId:null};
   const row=prior?await tx.copyVariant.update({where:{id:prior.id},data:{...data,version:{increment:1}}}):
    await tx.copyVariant.create({data:{...data,organizationId:org,createdBy:a.userId}});
   await audit(tx,a,'COPY_SAVED','CopyVariant',row.id,{version:row.version,campaignId});
   return {...row,experimentReferenceVerified:false,...offline};
  },options);
 }
 async copyAction(a:Actor,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','action','reason'],['decision']),org=a.organizationId;
  const action=choice(b.action,['SUBMIT','DECIDE','RETIRE'] as const);
  return withMarketingTenant(this.db,org,async tx=>{
   const scope=await authorizeBranded(tx,a,action==='SUBMIT'?'creative:edit':'creative:approve');
   await lock(tx,org);
   const row=await tx.copyVariant.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!row)throw new NotFoundException('Copy variant not found');
   await requireCampaignBrand(tx,org,row.campaignId,scope);
   assertVersion(row,b.expectedVersion);
   assertReviewTransition(row.status,action);
   const reason=str(b.reason,2000,3);
   // G1-004: the approved brand policy (prohibited claims, required disclaimers) gates copy at submit and at approval, as it already does for creative assets.
   if(action!=='RETIRE'){
    const brandId=(await tx.campaign.findFirst({where:{organizationId:org,id:row.campaignId},select:{brandId:true}}))?.brandId;
    if(brandId)await enforceBrandClaimPolicy(tx,org,brandId,row.content);
   }
   const data=action==='RETIRE'?{status:'RETIRED',version:{increment:1}}:
    await review(tx,a,'CopyVariant',row,b,action);
   const updated=await tx.copyVariant.update({where:{id:row.id},data});
   await audit(tx,a,'COPY_'+action,'CopyVariant',row.id,{status:updated.status,reason});
   return {...updated,...offline};
  },options);
 }
}
