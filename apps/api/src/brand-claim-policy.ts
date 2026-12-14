import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import type {ClaimReference,Prisma} from '@prisma/client';
import type {VerifiedIdentity} from './oidc-identity.js';
import {holdsFine} from './effective-permissions.js';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {parseRules} from './brand-master.service.js';
import {GovernedProfileService} from './k6-profiles.service.js';
import {createGovernedApproval,decideGovernedApproval} from './approval.service.js';
import {assertVersion,audit,authorize,choice,exact,hash,identifier,integer,lock,offline,str} from './x1-work-planning-domain.js';

const policyKind='BRAND_POLICY';
function parsePolicy(raw:unknown){
 const b=exact(raw,['sourceReference','rules']);
 const sourceReference=str(b.sourceReference,1000);
 if(!/^internal:[A-Za-z0-9][A-Za-z0-9:/_.-]*$/.test(sourceReference))throw new BadRequestException('Internal brand policy source reference required');
 return {sourceReference,rules:parseRules(b.rules)};
}
function contentText(value:unknown):string[]{
 if(typeof value==='string')return [value];
 if(Array.isArray(value))return value.flatMap(contentText);
 if(!value||typeof value!=='object')return [];
 return Object.values(value).flatMap(contentText);
}
async function activeBrand(tx:Prisma.TransactionClient,organizationId:string,id:unknown){
 const brand=await tx.brand.findFirst({where:{organizationId,id:identifier(id),status:'ACTIVE'},select:{id:true,name:true}});
 if(!brand)throw new NotFoundException('Active tenant brand not found');
 return brand;
}
async function liveEvidence(tx:Prisma.TransactionClient,org:string,id:string,now=new Date()){
 return tx.knowledgeDocument.findFirst({
  where:{organizationId:org,id,status:'REVIEWED',OR:[{expiresAt:null},{expiresAt:{gt:now}}]},
  select:{id:true,title:true,contentDigest:true},
 });
}
const claimDigest=(r:ClaimReference)=>hash([
 r.id,r.version,r.claimText,r.referenceType,r.citation,r.brandId,r.brandPolicyId,r.evidenceDocumentId,
 r.evidenceDigest,r.priorClaimId,r.productRef,r.validUntil?.toISOString()??null,
]);

export async function enforceBrandClaimPolicy(
 tx:Prisma.TransactionClient,org:string,brandId:string,content:unknown,additionalText:readonly string[]=[],
){
 const policy=await GovernedProfileService.approvedIn(tx,org,policyKind,brandId);
 const supplied=content&&typeof content==='object'?content as {claims?:unknown[]}:null;
 const claims=Array.isArray(supplied?.claims)?supplied.claims:[];
 const ids=claims.flatMap(item=>item&&typeof item==='object'&&'claimRefId' in item&&typeof item.claimRefId==='string'
  ?[item.claimRefId]:[]);
 const refs=ids.length?await tx.claimReference.findMany({where:{organizationId:org,id:{in:ids}}}):[];
 for(const ref of refs.filter(row=>row.brandId!==null)){
  if(ref.brandId!==brandId||ref.status!=='ACTIVE'||ref.brandPolicyId!==policy?.id||
   !ref.evidenceDocumentId||ref.validUntil&&ref.validUntil<=new Date())
   throw new ConflictException('Branded claim is outside its approved brand policy or validity');
  if((await liveEvidence(tx,org,ref.evidenceDocumentId))?.contentDigest!==ref.evidenceDigest)
   throw new ConflictException('Branded claim source evidence is no longer current');
 }
 if(!policy)return null;
 const byId=new Map(refs.map(ref=>[ref.id,ref]));
 for(const item of claims){
  if(!item||typeof item!=='object'||!('claimRefId' in item)||typeof item.claimRefId!=='string')continue;
  const ref=byId.get(item.claimRefId);
  if(ref?.brandId&&(!('text' in item)||item.text!==ref.claimText))throw new ConflictException('Claim wording differs from its reviewed reference');
 }
 const rules=parsePolicy(policy.content).rules;
 const text=[...contentText(content),...additionalText].join(' ').normalize('NFKC').toLowerCase();
 const contains=(value:string)=>text.includes(value.normalize('NFKC').toLowerCase());
 const hit=rules.prohibitedClaims.find(contains);
 if(hit)throw new ConflictException('Brand policy prohibits the claim "'+hit+'" in this content: remove or reword it');
 if(rules.requiredDisclaimers.some(disclaimer=>!contains(disclaimer)))throw new ConflictException('Brand policy requires a disclaimer in this content');
 if(claims.length&&(ids.length!==claims.length||refs.length!==new Set(ids).size||refs.some(ref=>ref.brandId!==brandId)))
  throw new ConflictException('Brand policy requires approved brand-specific claim lineage');
 return {id:policy.id,version:policy.version,digest:policy.digest};
}

export class BrandClaimPolicyOperations{
 private readonly profiles:GovernedProfileService;
 constructor(private readonly db:PrismaService){this.profiles=new GovernedProfileService(db);}

 async list(actor:VerifiedIdentity,query:unknown){
  const q=exact(query,[],['brandId']);
  const org=actor.organizationId;
  const refs=await withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,actor,'brand:view');
   const brands=await tx.brand.findMany({
    where:{organizationId:org,status:'ACTIVE'},select:{id:true,name:true},orderBy:{name:'asc'},take:200,
   });
   if(!q.brandId)return {brands,claims:[],sources:[]};
   const brand=await activeBrand(tx,org,q.brandId);
   if(!holdsFine(actor,'compliance:view'))return {brands,claims:[],sources:[]};
   const claims=await tx.claimReference.findMany({where:{organizationId:org,brandId:brand.id},orderBy:{createdAt:'desc'},take:100});
   if(!holdsFine(actor,'compliance:manage')||!holdsFine(actor,'knowledge:view'))return {brands,claims,sources:[]};
   const sources=await tx.knowledgeDocument.findMany({
    where:{organizationId:org,status:'REVIEWED',OR:[{expiresAt:null},{expiresAt:{gt:new Date()}}]},
    select:{id:true,title:true},orderBy:{reviewedAt:'desc'},take:100,
   });
   return {brands,claims,sources};
  });
  const profile=q.brandId?await this.profiles.state(actor,policyKind,q.brandId):null;
  return {...refs,profile,...offline};
 }

 async savePolicy(actor:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','policy']);
  const brand=await withMarketingTenant(this.db,actor.organizationId,async tx=>{
   await authorize(tx,actor,'brand:manage');
   return activeBrand(tx,actor.organizationId,id);
  });
  return {...await this.profiles.saveDraft(actor,policyKind,brand.id,b.policy,b.expectedVersion,parsePolicy),...offline};
 }

 async reviewPolicy(actor:VerifiedIdentity,id:unknown,raw:unknown){
  const input=exact(raw,['expectedVersion','action'],['decision','rationale']);
  const action=choice(input.action,['SUBMIT','DECIDE'] as const),version=integer(input.expectedVersion,1);
  await withMarketingTenant(this.db,actor.organizationId,async tx=>{
   await authorize(tx,actor,'brand:manage');
   if(action==='DECIDE')await authorize(tx,actor,'approvals:decide');
   const profile=await tx.governedProfile.findFirst({where:{organizationId:actor.organizationId,kind:policyKind,id:identifier(id)}});
   if(!profile)throw new NotFoundException('Tenant brand policy not found');
   await activeBrand(tx,actor.organizationId,profile.scopeKey);
  });
  if(action==='SUBMIT'){
   exact(raw,['expectedVersion','action']);
   return {...await this.profiles.submit(actor,policyKind,id,undefined,version),...offline};
  }
  const b=exact(raw,['expectedVersion','action','decision','rationale']);
  const body={decision:choice(b.decision,['APPROVED','REJECTED'] as const),rationale:str(b.rationale,1000,3)};
  return {...await this.profiles.decide(actor,policyKind,id,body,version),...offline};
 }

 async proposeClaim(actor:VerifiedIdentity,brandInput:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','claimText','referenceType','citation','evidenceDocumentId'],['priorClaimId','productId']);
  const org=actor.organizationId,evidenceId=identifier(b.evidenceDocumentId);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,actor,'compliance:manage');
   await lock(tx,org,'brand-claims');
   const brand=await activeBrand(tx,org,brandInput);
   const policy=await GovernedProfileService.approvedIn(tx,org,policyKind,brand.id);
   const evidence=await liveEvidence(tx,org,evidenceId);
   if(!policy||!evidence)throw new ConflictException('Approved brand policy and current reviewed source evidence required');
   const prior=b.priorClaimId===undefined?null:await tx.claimReference.findFirst({
    where:{organizationId:org,brandId:brand.id,id:identifier(b.priorClaimId),status:'ACTIVE'},
   });
   if(b.priorClaimId!==undefined&&!prior)throw new NotFoundException('Current predecessor claim not found');
   if((prior?.version??0)!==integer(b.expectedVersion))throw new ConflictException('Claim lineage version changed');
   const productRef=b.productId===undefined?prior?.productRef??null:identifier(b.productId);
   if(productRef&&!await tx.marketingProduct.findFirst({where:{organizationId:org,id:productRef}}))throw new NotFoundException('Tenant product not found');
   const row=await tx.claimReference.create({data:{
    organizationId:org,brandId:brand.id,brandPolicyId:policy.id,evidenceDocumentId:evidence.id,evidenceDigest:evidence.contentDigest,
    priorClaimId:prior?.id??null,documentRef:evidence.id,productRef,claimText:str(b.claimText,600),citation:str(b.citation,1000),
    referenceType:choice(b.referenceType,['LABEL','STUDY','APPROVED_CLAIM','GUIDELINE','OTHER'] as const),
    status:'IN_REVIEW',createdBy:actor.userId,
   }});
   const approval=await createGovernedApproval(tx,{
    organizationId:org,objectType:'BrandedClaimReference',objectId:row.id,scopeDigest:claimDigest(row),
    requestedBy:actor.userId,requiredAuthority:'CLAIMS_REVIEW',riskLevel:'R2',scope:{version:row.version,priorVersion:prior?.version??0},
   });
   const saved=await tx.claimReference.update({where:{id:row.id},data:{approvalId:approval.id}});
   await audit(tx,actor,'BRANDED_CLAIM_PROPOSED','ClaimReference',row.id,{brandId:brand.id,policyId:policy.id,evidenceId:evidence.id});
   return {...saved,...offline};
  });
 }

 async reviewClaim(actor:VerifiedIdentity,idInput:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','decision','rationale']),org=actor.organizationId,id=identifier(idInput);
  const decision=choice(b.decision,['APPROVED','REJECTED'] as const);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,actor,'claims:review');
   await authorize(tx,actor,'approvals:decide');
   await lock(tx,org,'brand-claims');
   const row=await tx.claimReference.findFirst({where:{organizationId:org,id,brandId:{not:null}}});
   if(!row)throw new NotFoundException('Tenant branded claim not found');
   assertVersion(row,b.expectedVersion);
   if(row.status!=='IN_REVIEW'||!row.approvalId)throw new ConflictException('Pending branded claim required');
   const approval=await decideGovernedApproval(tx,{
    organizationId:org,objectType:'BrandedClaimReference',objectId:id,approvalId:row.approvalId,scopeDigest:claimDigest(row),
    deciderUserId:actor.userId,decision,rationale:str(b.rationale,1000,3),
   });
   if(decision==='APPROVED'){
    const policy=await GovernedProfileService.approvedIn(tx,org,policyKind,row.brandId!);
    if(policy?.id!==row.brandPolicyId||(await liveEvidence(tx,org,row.evidenceDocumentId!))?.contentDigest!==row.evidenceDigest)
     throw new ConflictException('Brand policy or source evidence changed after claim submission');
    if(row.priorClaimId){
     const changed=await tx.claimReference.updateMany({where:{
      organizationId:org,id:row.priorClaimId,brandId:row.brandId,status:'ACTIVE',
      version:(approval.scope as {priorVersion:number}).priorVersion,
     },data:{status:'SUPERSEDED',version:{increment:1}}});
     if(changed.count!==1)throw new ConflictException('Predecessor claim changed after submission');
    }
   }
   const saved=await tx.claimReference.update({where:{id},data:{status:decision==='APPROVED'?'ACTIVE':'REJECTED',version:{increment:1}}});
   await audit(tx,actor,'BRANDED_CLAIM_DECIDED','ClaimReference',id,{decision,priorClaimId:row.priorClaimId});
   return {...saved,...offline};
  });
 }
}
