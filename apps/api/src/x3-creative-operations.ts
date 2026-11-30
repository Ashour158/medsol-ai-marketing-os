import {holdsFine} from './effective-permissions.js';
import {BadRequestException,ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import {Prisma,type CollateralDocument,type CreativeRightsRecord} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {authorize,exact,str,choice,list,identifier,integer,date,assertVersion,json,hash,offline} from './x1-work-planning-domain.js';
import {effectiveSettingsInTransaction} from './settings.service.js';
import {isIndustryId,requiredClaimsReview} from '@medsol/contracts';
import {gateRefusal,regulatedCollateralGate} from './regulated-release-gate.js';
// Close-out Z6b
import {enforceBrandClaimPolicy} from './brand-claim-policy.js';
import {MATERIAL_SECTIONS} from './k6-compliance.js';
export const FORMATS=[{id:'A4',width:210,height:297},{id:'A5',width:148,height:210},{id:'LETTER',width:216,height:279},{id:'TRIFOLD',width:297,height:210},{id:'LEAFLET',width:105,height:210},{id:'POSTER',width:420,height:594},{id:'ROLLUP',width:850,height:2000},{id:'SLIDES',width:320,height:180}] as const;
const audiences=['PROFESSIONAL','PATIENT_CONSUMER','DISTRIBUTOR','TENDER','INTERNAL','GENERAL'] as const;
export function collateralContent(raw:unknown){
 const b=exact(raw,['headline','body','bullets','footer','references'],['sections','claims']);
 const claims=b.claims===undefined?undefined:list(b.claims,entry=>{
  const claim=exact(entry,['text','claimRefId']);
  return {text:str(claim.text,600),claimRefId:identifier(claim.claimRefId)};
 },20);
 const base={headline:str(b.headline,180),body:str(b.body,4000),bullets:list(b.bullets,x=>str(x,240),12),footer:str(b.footer,600,0),references:list(b.references,x=>str(x,300),20),...(claims?{claims}:{})};
 // Close-out K8: optional regulated sections (E40 names), so regulated collateral can pass its rulebook.
 if(b.sections===undefined)return base;
 if(!b.sections||typeof b.sections!=='object'||Array.isArray(b.sections))throw new BadRequestException('sections must be an object');
 const sections:Record<string,string>={};
 for(const [k,v] of Object.entries(b.sections as Record<string,unknown>)){
  if(!(MATERIAL_SECTIONS as readonly string[]).includes(k))throw new BadRequestException('Unknown section '+k+'; use '+MATERIAL_SECTIONS.join(', '));
  sections[k]=str(v,4000);
 }
 return{...base,sections};
}
export const layoutDirection=(locale:string)=>/^(ar|he|fa|ur)(-|$)/i.test(locale)?'rtl':'ltr';
export function draftPreview(doc:{title:string;format:string;locale:string;content:unknown}){const content=collateralContent(doc.content),format=FORMATS.find(f=>f.id===doc.format);if(!format)throw new BadRequestException('Unknown template');return{title:doc.title,format,dir:layoutDirection(doc.locale),content,watermark:'DRAFT – NOT APPROVED',renderedFile:false,...offline};}
export function rightsInput(raw:unknown){const b=exact(raw,['channels','territories','expiresAt','evidence','minor','guardianEvidence']);if(typeof b.minor!=='boolean')throw new BadRequestException('Minor flag required');const expiresAt=date(b.expiresAt),guardianEvidence=str(b.guardianEvidence,1000,0);if(expiresAt<=new Date()||b.minor&&!guardianEvidence)throw new BadRequestException('Current rights and guardian evidence required');return{channels:list(b.channels,x=>str(x,80),20,1),territories:list(b.territories,x=>str(x,80),20,1),expiresAt:expiresAt.toISOString(),evidence:str(b.evidence,2000,12),minor:b.minor,guardianEvidence};}
export function rightsUsable(row:{status:string;expiresAt:Date|null;rights:unknown},channel:string,territory:string,now=new Date()){if(row.status!=='GRANTED'||!row.expiresAt||row.expiresAt<=now||!row.rights)return false;const r=row.rights as ReturnType<typeof rightsInput>;return Array.isArray(r.channels)&&Array.isArray(r.territories)&&r.channels.includes(channel)&&r.territories.includes(territory)&&(!r.minor||!!r.guardianEvidence);}
export function editRecipe(raw:unknown){const b=exact(raw,['kind','preset'],['rotation','crop','text','backgroundRemoval','trimStartMs','trimEndMs','captions']);const kind=choice(b.kind,['PHOTO','VIDEO'] as const),preset=choice(b.preset,['SQUARE','PORTRAIT','STORY','LANDSCAPE','A4'] as const);if(kind==='PHOTO'){if(b.trimStartMs!==undefined||b.trimEndMs!==undefined||b.captions!==undefined)throw new BadRequestException('Photo cannot include video trim');let crop=null;if(b.crop!==undefined){const c=exact(b.crop,['x','y','width','height']);crop={x:integer(c.x,0,9999),y:integer(c.y,0,9999),width:integer(c.width,1,10000),height:integer(c.height,1,10000)};if(crop.x+crop.width>10000||crop.y+crop.height>10000)throw new BadRequestException('Crop outside normalized canvas');}if(b.backgroundRemoval!==undefined&&typeof b.backgroundRemoval!=='boolean')throw new BadRequestException('Boolean background removal required');return{kind,preset,rotation:choice(String(b.rotation??0),['0','90','180','270'] as const),crop,text:str(b.text??'',500,0),backgroundRemoval:b.backgroundRemoval===true?'REQUIRES_ENGINE':'NONE'};}
 if(b.crop!==undefined||b.rotation!==undefined||b.text!==undefined||b.backgroundRemoval!==undefined)throw new BadRequestException('Video recipe only accepts trim and captions');const trimStartMs=integer(b.trimStartMs,0,3600000),trimEndMs=integer(b.trimEndMs,1,3600000);if(trimEndMs<=trimStartMs)throw new BadRequestException('Invalid trim interval');return{kind,preset,trimStartMs,trimEndMs,captions:str(b.captions??'',8000,0)};}
const docDigest=(d:CollateralDocument)=>hash([d.id,d.version,d.brandId,d.brandRevisionId,d.title,d.format,d.locale,d.market,d.audience,d.content,
 ...(d.brandPolicyPin?[d.brandPolicyPin]:[])]);
const rightsDigest=(r:CreativeRightsRecord)=>hash([r.id,r.version,r.kind,r.title,r.sourceRef,r.creator,r.rights,r.expiresAt?.toISOString()??null]);
async function audit(tx:Prisma.TransactionClient,a:VerifiedIdentity,action:string,objectType:string,objectId:string,data:unknown){await tx.auditEvent.create({data:{organizationId:a.organizationId,actorType:'HUMAN',actorId:a.userId,action:'X3_'+action,objectType,objectId,correlationId:randomUUID(),after:json({data,...offline})}});}
const lock=async(tx:Prisma.TransactionClient,org:string)=>{await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'x3:'+org}))::text`;};
async function review(tx:Prisma.TransactionClient,a:VerifiedIdentity,type:string,id:string,digest:string,version:number,authority:string){return (await import('./approval.service.js')).createGovernedApproval(tx,{organizationId:a.organizationId,objectType:type,objectId:id,scopeDigest:digest,requestedBy:a.userId,requiredAuthority:authority,riskLevel:'R2',scope:{version}});}
async function decide(tx:Prisma.TransactionClient,a:VerifiedIdentity,type:string,id:string,approvalId:string|null,digest:string,b:Record<string,unknown>){if(!approvalId)throw new ConflictException('No pending approval');return (await import('./approval.service.js')).decideGovernedApproval(tx,{organizationId:a.organizationId,objectType:type,objectId:id,approvalId,scopeDigest:digest,deciderUserId:a.userId,decision:choice(b.decision,['APPROVED','REJECTED'] as const),rationale:str(b.rationale,2000,0)});}
async function brandPin(tx:Prisma.TransactionClient,org:string,brandId:string){if(!await tx.brand.findFirst({where:{organizationId:org,id:brandId,status:'ACTIVE'}}))throw new NotFoundException('Active tenant brand required');const master=await tx.brandMasterRevision.findFirst({where:{organizationId:org,status:'APPROVED'},orderBy:{version:'desc'}});if(!master)throw new ConflictException('Current approved Brand Master required');return master;}
async function regulated(tx:Prisma.TransactionClient,org:string){const settings=await effectiveSettingsInTransaction(tx,org),packs=Array.isArray(settings['org.industryPacks'])?settings['org.industryPacks'].filter(isIndustryId):[];return requiredClaimsReview(packs).level==='REGULATED';}
export class X3CreativeOperations{
 constructor(private readonly db:PrismaService){}
 async collateral(a:VerifiedIdentity){const org=a.organizationId;return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,a,'collateral:view');return{formats:FORMATS,documents:await tx.collateralDocument.findMany({where:{organizationId:org},take:100,orderBy:{updatedAt:'desc'}}),brands:await tx.brand.findMany({where:{organizationId:org,status:'ACTIVE'},select:{id:true,name:true},take:200}),...offline};});}
 async save(a:VerifiedIdentity,raw:unknown){const b=exact(raw,['brandId','title','format','locale','market','audience','content','expectedVersion'],['id']),org=a.organizationId,brandId=identifier(b.brandId),locale=str(b.locale,20);if(!/^[a-z]{2,3}(-[A-Z]{2})?$/.test(locale))throw new BadRequestException('Locale must use language or language-country');const data={brandId,title:str(b.title,160),format:choice(b.format,FORMATS.map(f=>f.id)),locale,market:str(b.market,100),audience:choice(b.audience,audiences),content:json(collateralContent(b.content))};return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,a,'collateral:edit');await lock(tx,org);const master=await brandPin(tx,org,brandId),prior=b.id?await tx.collateralDocument.findFirst({where:{organizationId:org,id:identifier(b.id)}}):null;if(b.id&&!prior)throw new NotFoundException('Collateral not found');if((prior?.version??0)!==integer(b.expectedVersion))throw new ConflictException('Version changed');if(prior&&prior.createdBy!==a.userId)throw new ForbiddenException('Draft owner required');const patch={...data,brandRevisionId:master.id,brandPolicyPin:Prisma.DbNull,status:'DRAFT',approvalId:null};const row=prior?await tx.collateralDocument.update({where:{id:prior.id},data:{...patch,version:{increment:1}}}):await tx.collateralDocument.create({data:{organizationId:org,createdBy:a.userId,...patch}});await audit(tx,a,'COLLATERAL_SAVED','CollateralDocument',row.id,{version:row.version,digest:docDigest(row)});return{...row,...offline};});}
 /** Close-out K8: the E40 check a reviewer will face, before deciding (advisory, never certifies). */
 async collateralCompliance(a:VerifiedIdentity,id:unknown,q:Record<string,unknown>={}){
  const org=a.organizationId;
  const override=q.jurisdiction===undefined&&q.productType===undefined&&q.audience===undefined?undefined:q;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'collateral:view');await authorize(tx,a,'compliance:view');
   const d=await tx.collateralDocument.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!d)throw new NotFoundException('Collateral not found');
   return{collateralId:d.id,version:d.version,regulatedTenant:await regulated(tx,org),...await regulatedCollateralGate(tx,org,d,override)};
  });
 }
 async preview(a:VerifiedIdentity,id:unknown){return withMarketingTenant(this.db,a.organizationId,async tx=>{await authorize(tx,a,'collateral:view');const d=await tx.collateralDocument.findFirst({where:{organizationId:a.organizationId,id:identifier(id)}});if(!d)throw new NotFoundException('Collateral not found');return draftPreview(d);});}
 async collateralReview(a:VerifiedIdentity,id:unknown,raw:unknown,decision=false){
  const b=decision?exact(raw,['expectedVersion','decision','rationale'],['regulatory']):exact(raw,['expectedVersion']);
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,decision?'creative:approve':'collateral:edit');
   await lock(tx,org);
   const d=await tx.collateralDocument.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!d)throw new NotFoundException('Collateral not found');
   assertVersion(d,b.expectedVersion);
   const m=await brandPin(tx,org,d.brandId);
   if(m.id!==d.brandRevisionId)throw new ConflictException('Brand Master changed; resave draft');
   if(decision){
    if(d.status!=='IN_REVIEW'||d.createdBy===a.userId)throw new ForbiddenException('Independent pending review required');
    // Close-out Z6b
    if(b.decision==='APPROVED'){
     const current=await enforceBrandClaimPolicy(tx,org,d.brandId,d.content);
     if(hash(current)!==hash(d.brandPolicyPin))throw new ConflictException('Brand policy changed; resubmit collateral');
    }
    // Close-out K8: regulated release needs the E40 rulebook check to pass.
    let gate:Awaited<ReturnType<typeof regulatedCollateralGate>>|null=null;
    if(await regulated(tx,org)){
     await authorize(tx,a,'claims:review');
     if(b.decision==='APPROVED'){
      gate=await regulatedCollateralGate(tx,org,d,b.regulatory);
      if(!gate.releasable)throw new ConflictException(gateRefusal(gate));
     }
    }
    const approval=await decide(tx,a,'CollateralDocument',d.id,d.approvalId,docDigest(d),b);
    const row=await tx.collateralDocument.update({where:{id:d.id},data:{
     status:approval.decision==='APPROVED'?'INTERNAL_REVIEW_ACCEPTED':'DRAFT',version:{increment:1},
    }});
    await audit(tx,a,'COLLATERAL_DECIDED','CollateralDocument',row.id,{
     status:row.status,approvalId:approval.id,regulatedCheck:gate?{
      verdict:gate.verdict,rulebookId:gate.rulebookId,selector:gate.selector,needsHuman:gate.needsHuman,
     }:null,
    });
    return {...row,regulatedCheck:gate,externalExportAllowed:false,...offline};
   }
   if(d.status!=='DRAFT'||d.createdBy!==a.userId)throw new ConflictException('Owner submits draft');
   // Close-out Z6b
   const brandPolicyPin=await enforceBrandClaimPolicy(tx,org,d.brandId,d.content);
   const approval=await review(tx,a,'CollateralDocument',d.id,
    docDigest({...d,brandPolicyPin,version:d.version+1}),d.version+1,'COLLATERAL_INTERNAL_REVIEW');
   const row=await tx.collateralDocument.update({where:{id:d.id},data:{
    status:'IN_REVIEW',approvalId:approval.id,brandPolicyPin:brandPolicyPin?json(brandPolicyPin):Prisma.DbNull,version:{increment:1},
   }});
   await audit(tx,a,'COLLATERAL_SUBMITTED','CollateralDocument',row.id,{approvalId:approval.id,brandPolicyPin});
   return {...row,externalExportAllowed:false,...offline};
  });
 }
 async rights(a:VerifiedIdentity){
  const organizationId=a.organizationId;
  return withMarketingTenant(this.db,organizationId,async tx=>{
   await authorize(tx,a,'ugc:view');
   const now=new Date(),canAttach=holdsFine(a,'ugc:manage');
   const [items,collateral,revisions,campaigns]=await Promise.all([
    tx.creativeRightsRecord.findMany({where:{organizationId},take:200,orderBy:{updatedAt:'desc'}}),
    canAttach&&holdsFine(a,'collateral:view')?tx.collateralDocument.findMany({where:{organizationId},select:{id:true,title:true},orderBy:{title:'asc'},take:200}):[],
    canAttach&&holdsFine(a,'creative:view')?tx.creativeAssetRevision.findMany({where:{organizationId},select:{id:true,version:true,asset:{select:{title:true}}},orderBy:{createdAt:'desc'},take:200}):[],
    canAttach&&holdsFine(a,'campaign:view')?tx.campaign.findMany({where:{organizationId},select:{id:true,name:true},orderBy:{name:'asc'},take:200}):[],
   ]);
   return {items:items.map(row=>({...row,effectiveStatus:row.expiresAt&&row.expiresAt<=now?'EXPIRED':row.status})),
    COLLATERAL:collateral.map(row=>({id:row.id,name:row.title})),
    ASSET_REVISION:revisions.map(row=>({id:row.id,name:row.asset.title+' · v'+row.version})),
    CAMPAIGN:campaigns,...offline};
  });
 }
 async discover(a:VerifiedIdentity,raw:unknown){const b=exact(raw,['kind','title','sourceRef','creator']),org=a.organizationId;return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,a,'ugc:manage');const sourceRef=str(b.sourceRef,500);if(/^(javascript|data|file):/i.test(sourceRef))throw new BadRequestException('Unsafe source reference');const row=await tx.creativeRightsRecord.create({data:{organizationId:org,kind:choice(b.kind,['UGC','LICENSED_RESOURCE','OWNED_RESOURCE'] as const),title:str(b.title,160),sourceRef,creator:str(b.creator,160),createdBy:a.userId}});await audit(tx,a,'RIGHTS_DISCOVERED','CreativeRightsRecord',row.id,{kind:row.kind});return{...row,...offline};});}
 async grant(a:VerifiedIdentity,id:unknown,raw:unknown){const b=exact(raw,['expectedVersion','rights']),rights=rightsInput(b.rights),org=a.organizationId;return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,a,'ugc:manage');await lock(tx,org);const r=await tx.creativeRightsRecord.findFirst({where:{organizationId:org,id:identifier(id)}});if(!r)throw new NotFoundException('Rights record not found');assertVersion(r,b.expectedVersion);if(!['DISCOVERED','DECLINED'].includes(r.status)||r.createdBy!==a.userId)throw new ConflictException('Owner may submit discovered rights evidence');const expiresAt=new Date(rights.expiresAt),next={...r,rights:json(rights) as Prisma.JsonValue,expiresAt,version:r.version+1};const approval=await review(tx,a,'CreativeRightsRecord',r.id,rightsDigest(next),next.version,'CREATIVE_RIGHTS_REVIEW');const row=await tx.creativeRightsRecord.update({where:{id:r.id},data:{rights:json(rights),expiresAt,approvalId:approval.id,status:'IN_REVIEW',version:{increment:1}}});await audit(tx,a,'RIGHTS_SUBMITTED','CreativeRightsRecord',r.id,{approvalId:approval.id});return{...row,...offline};});}
 async rightsDecision(a:VerifiedIdentity,id:unknown,raw:unknown){const b=exact(raw,['expectedVersion','decision','rationale']),org=a.organizationId;return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,a,'ugc:manage');await authorize(tx,a,'creative:approve');await lock(tx,org);const r=await tx.creativeRightsRecord.findFirst({where:{organizationId:org,id:identifier(id)}});if(!r)throw new NotFoundException('Rights record not found');assertVersion(r,b.expectedVersion);if(r.status!=='IN_REVIEW'||r.createdBy===a.userId)throw new ForbiddenException('Independent pending rights review required');if(!r.expiresAt||r.expiresAt<=new Date())throw new ConflictException('Rights expired');const approval=await decide(tx,a,'CreativeRightsRecord',r.id,r.approvalId,rightsDigest(r),b);const row=await tx.creativeRightsRecord.update({where:{id:r.id},data:{status:approval.decision==='APPROVED'?'GRANTED':'DECLINED',version:{increment:1}}});await audit(tx,a,'RIGHTS_DECIDED','CreativeRightsRecord',r.id,{status:row.status});return{...row,...offline};});}
 async withdraw(a:VerifiedIdentity,id:unknown,raw:unknown){const b=exact(raw,['expectedVersion','reason']),org=a.organizationId;return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,a,'ugc:manage');await lock(tx,org);const r=await tx.creativeRightsRecord.findFirst({where:{organizationId:org,id:identifier(id)}});if(!r)throw new NotFoundException('Rights record not found');assertVersion(r,b.expectedVersion);if(r.status==='WITHDRAWN')throw new ConflictException('Already withdrawn');const row=await tx.creativeRightsRecord.update({where:{id:r.id},data:{status:'WITHDRAWN',version:{increment:1}}});await audit(tx,a,'RIGHTS_WITHDRAWN','CreativeRightsRecord',r.id,{reason:str(b.reason,1000,3)});return{...row,...offline};});}
 // Close-out Y6
 async media(a:VerifiedIdentity){
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'creative:view');
   const sources=await tx.$queryRaw<{
    id:string;assetId:string;version:number;renditionDigest:string;rightsExpiresAt:Date;title:string
   }[]>`
    SELECT r."id",r."assetId",r."version",r."renditionDigest",r."rightsExpiresAt",a."title"
    FROM "CreativeAssetRevision" r
    JOIN "CreativeAsset" a ON a."organizationId"=r."organizationId" AND a."id"=r."assetId" AND a."version"=r."version"
    WHERE r."organizationId"=${org} AND a."status"='ACTIVE'
      AND r."rightsExpiresAt">(CURRENT_TIMESTAMP AT TIME ZONE 'UTC')
    ORDER BY r."createdAt" DESC,r."id" ASC LIMIT 200
   `;
   const revisions=sources.map(({title,...r})=>({...r,asset:{title,version:r.version}}));
   const proposals=await tx.creativeEditProposal.findMany({
    where:{organizationId:org},take:100,orderBy:[{createdAt:'desc'},{id:'asc'}]
   });
   return{revisions,proposals,...offline};
  });
 }

 async proposeEdit(a:VerifiedIdentity,raw:unknown){
  const body=exact(raw,['revisionId','expectedAssetVersion','recipe']);
  const org=a.organizationId;
  const revisionId=identifier(body.revisionId);
  const expected=integer(body.expectedAssetVersion);
  const recipe=editRecipe(body.recipe);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'media:edit');
   const revision=await tx.creativeAssetRevision.findFirst({where:{organizationId:org,id:revisionId}});
   if(!revision)throw new NotFoundException('Source revision not found');
   const [asset]=await tx.$queryRaw<{status:string;version:number}[]>`
    SELECT "status","version" FROM "CreativeAsset"
    WHERE "organizationId"=${org} AND "id"=${revision.assetId} FOR UPDATE
   `;
   if(asset?.status!=='ACTIVE'||asset.version!==revision.version||revision.version!==expected||revision.rightsExpiresAt<=new Date())
    throw new ConflictException('Current unexpired asset revision required');
   const row=await tx.creativeEditProposal.create({
    data:{organizationId:org,revisionId,sourceDigest:revision.renditionDigest,recipe:json(recipe),createdBy:a.userId}
   });
   await audit(tx,a,'MEDIA_EDIT_PROPOSED','CreativeEditProposal',row.id,{revisionId,sourceDigest:revision.renditionDigest});
   return{...row,assetVersionCreated:false,rendered:false,...offline};
  });
 }

 async cancelEdit(a:VerifiedIdentity,id:unknown,raw:unknown){
  const body=exact(raw,['expectedVersion']);
  const org=a.organizationId;
  const proposalId=identifier(id);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'media:edit');
   const row=await tx.creativeEditProposal.findFirst({where:{organizationId:org,id:proposalId}});
   if(!row)throw new NotFoundException('Media edit proposal not found');
   assertVersion(row,body.expectedVersion);
   if(row.status!=='RENDER_PENDING_NO_ENGINE')throw new ConflictException('Only pending edit proposals can be cancelled');
   const result=await tx.creativeEditProposal.updateMany({
    where:{organizationId:org,id:proposalId,status:row.status,version:row.version},
    data:{status:'CANCELLED',version:{increment:1}}
   });
   if(result.count!==1)throw new ConflictException('Edit proposal changed; reload before retrying');
   const version=row.version+1;
   await audit(tx,a,'MEDIA_EDIT_CANCELLED','CreativeEditProposal',proposalId,{
    revisionId:row.revisionId,sourceDigest:row.sourceDigest,previousStatus:row.status,status:'CANCELLED',version
   });
   return{id:proposalId,status:'CANCELLED',version,assetVersionCreated:false,rendered:false,...offline};
  });
 }
}
