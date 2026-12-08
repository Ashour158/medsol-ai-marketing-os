import {BadRequestException,ConflictException,ForbiddenException,Injectable,Inject,forwardRef,NotFoundException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {requiredClaimsReview} from '@medsol/contracts';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {holdsFine} from './effective-permissions.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {GovernedProfileService,need} from './k6-profiles.service.js';
import {contextBriefForAgents,contextCompleteness,digestOf,proposeBrandFoundation,scoreVoice,validateMarketingContext,validateVoiceProfile,
 type MarketingContext,type VoiceProfile} from './k6-context.js';
import {STARTER_RULEBOOKS,approvalCode,approvalWindow,rulebookScopeKey,runRulebookChecks,validateMaterialContent,validateRulebook,
 JURISDICTIONS,PRODUCT_TYPES,MATERIAL_AUDIENCES,type Rulebook} from './k6-compliance.js';
import {competitorBenchmark,trendCards,trendDraftBrief,validateObservation,type Observation} from './k6-intel.js';
import {FLOW,INDEPENDENT_CLOSE,INITIAL,QUALITY_KINDS,SEVERITIES,TERMINAL,assertTransition,correctiveActionDueAt,
 dataQualityFindings,detectSafetySignals,type QualityKind} from './k6-quality.js';
import {createGovernedApproval,decideGovernedApproval} from './approval.service.js';
import {ANNOTATION_ACTIONS,annotationTransition,isSubmissionOverdue,roundSummary,submissionTransition,validateAnnotation,validateSubmission} from './mlr-rounds.js';
import {ContentDraftingService} from './content-drafting.service.js';
// Close-out Z4
import {authorize,exact,offline} from './x1-work-planning-domain.js';
// Close-out Z4b
import {canTakeOverSafety,captureSafetyCase} from './safety-intake-routing.js';
import {resolveEffectivePermissions} from './effective-permissions.js';

const ID=/^[A-Za-z0-9_-]{1,128}$/;
const id=(v:unknown,label='id')=>{if(typeof v!=='string'||!ID.test(v))throw new BadRequestException('Invalid '+label);return v;};
const obj=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=='object'||Array.isArray(v))throw new BadRequestException('Request body must be an object');
 if(Object.hasOwn(v,'organizationId'))throw new BadRequestException('organizationId comes from your sign-in, not the request');return v as Record<string,unknown>;};
const ver=(v:unknown)=>{if(!Number.isSafeInteger(v)||(v as number)<0)throw new BadRequestException('expectedVersion required');return v as number;};
/** Part XV (WF66): actor id used when the scheduled sweep runs the data checks. */
export const DATA_CHECK_SYSTEM_ACTOR='wf66-daily-data-checks';
const audit=(tx:Prisma.TransactionClient,org:string,actor:string,action:string,objectType:string,objectId:string,after:Record<string,unknown>,before?:Record<string,unknown>)=>
 tx.auditEvent.create({data:{organizationId:org,actorType:actor===DATA_CHECK_SYSTEM_ACTOR?'SYSTEM':'HUMAN',actorId:actor,action,objectType,objectId,correlationId:randomUUID(),
  after:after as Prisma.InputJsonValue,...(before?{before:before as Prisma.InputJsonValue}:{})}});

/** Approved marketing context for agents, inside an existing tenant transaction. */
export async function approvedMarketingContext(tx:Prisma.TransactionClient,organizationId:string){
 const p=await GovernedProfileService.approvedIn(tx,organizationId,'MARKETING_CONTEXT','org');
 return p?{version:p.version,context:p.content as MarketingContext}:null;
}
/** Approved brand voice (brand-specific first, then organization), inside a tenant transaction. */
export async function approvedVoiceProfile(tx:Prisma.TransactionClient,organizationId:string,brandId?:string|null){
 const p=(brandId?await GovernedProfileService.approvedIn(tx,organizationId,'BRAND_VOICE',brandId):null)??await GovernedProfileService.approvedIn(tx,organizationId,'BRAND_VOICE','org');
 return p?{version:p.version,scopeKey:p.scopeKey,profile:p.content as VoiceProfile}:null;
}

// ── WF44 + WF50 ─────────────────────────────────────────────────────────
@Injectable()
export class CompanyBrandService{
 constructor(private readonly db:PrismaService,@Inject(forwardRef(()=>GovernedProfileService)) private readonly profiles:GovernedProfileService){}
 async context(identity:VerifiedIdentity){
  const s=await this.profiles.state(identity,'MARKETING_CONTEXT','org');
  const current=(s.working??s.approved)?.content as MarketingContext|undefined;
  return{...s,completeness:current?contextCompleteness(current):null,
   agentBrief:s.approved?contextBriefForAgents(s.approved.content as MarketingContext,s.approved.version):null,
   setupRequired:!s.approved};
 }
 async saveContext(identity:VerifiedIdentity,body:unknown){const b=obj(body);return this.profiles.saveDraft(identity,'MARKETING_CONTEXT','org',b.context,b.expectedVersion,validateMarketingContext);}
 async submitContext(identity:VerifiedIdentity,pid:unknown){return this.profiles.submit(identity,'MARKETING_CONTEXT',pid);}
 async decideContext(identity:VerifiedIdentity,pid:unknown,body:unknown){return this.profiles.decide(identity,'MARKETING_CONTEXT',pid,obj(body));}
 private scope(raw:unknown){return raw===undefined||raw===''||raw==='org'?'org':id(raw,'brand');}
 async voice(identity:VerifiedIdentity,scope:unknown){return this.profiles.state(identity,'BRAND_VOICE',this.scope(scope));}
 async saveVoice(identity:VerifiedIdentity,body:unknown){
  const b=obj(body),scope=this.scope(b.scope);
  if(scope!=='org'){const org=identity.organizationId;
   const brand=await withMarketingTenant(this.db,org,tx=>tx.brand.findFirst({where:{organizationId:org,id:scope,status:'ACTIVE'},select:{id:true}}));
   if(!brand)throw new BadRequestException('Unknown active brand');}
  return this.profiles.saveDraft(identity,'BRAND_VOICE',scope,b.profile,b.expectedVersion,validateVoiceProfile);
 }
 async submitVoice(identity:VerifiedIdentity,pid:unknown){return this.profiles.submit(identity,'BRAND_VOICE',pid);}
 async decideVoice(identity:VerifiedIdentity,pid:unknown,body:unknown){return this.profiles.decide(identity,'BRAND_VOICE',pid,obj(body));}
 /** Scores text against the approved voice (or a draft profile supplied for preview). */
 async score(identity:VerifiedIdentity,body:unknown){
  need(identity,'brand:view');
  const b=obj(body);
  if(typeof b.text!=='string'||!b.text.trim()||b.text.length>20000)throw new BadRequestException('text required (up to 20,000 characters)');
  const org=identity.organizationId;
  const profile=b.profile!==undefined?validateVoiceProfile(b.profile):
   (await withMarketingTenant(this.db,org,tx=>approvedVoiceProfile(tx,org,b.brandId===undefined?null:id(b.brandId,'brand'))))?.profile;
  if(!profile)return{organizationId:org,scored:false,message:'No approved brand voice yet. Create one in Brand & voice.'};
  return{organizationId:org,scored:true,...scoreVoice(b.text,profile)};
 }
 async proposeFoundation(identity:VerifiedIdentity,body:unknown){
  need(identity,'brand:manage');
  const b=obj(body);const org=identity.organizationId;
  const arr=(v:unknown,at:string)=>{if(v===undefined)return [];if(!Array.isArray(v)||v.length>8||!v.every(x=>typeof x==='string'&&x.length<=60))throw new BadRequestException(at+' must be up to 8 short texts');return v as string[];};
  const ctx=await withMarketingTenant(this.db,org,tx=>approvedMarketingContext(tx,org));
  if(!ctx)throw new ConflictException('Approve the company setup first; the brand builder works from the approved marketing context.');
  return{organizationId:org,proposal:proposeBrandFoundation(ctx.context,{values:arr(b.values,'values'),personality:arr(b.personality,'personality')}),
   basedOnContextVersion:ctx.version,status:'PROPOSAL_FOR_BRAND_OWNER'};
 }
}

// ── E40 + WF45 ──────────────────────────────────────────────────────────
type MaterialRow=Prisma.RegulatedMaterialGetPayload<{}>;
/** Rulebook selector shared by regulated materials and any owner that releases regulated content. */
export type RegulatedSelector={jurisdiction:string;productType:string;audience:string};
/** The approved rulebook for one jurisdiction / product type / audience, or null. */
export async function approvedRulebookFor(tx:Prisma.TransactionClient,org:string,j:string,p:string,a:string){
 const pr=await GovernedProfileService.approvedIn(tx,org,'RULEBOOK',j+':'+p+':'+a);
 return pr?{id:pr.id,rulebook:pr.content as Rulebook}:null;
}
/**
 * E40 check inside the caller's tenant transaction. Used by ComplianceService and by the
 * Close-out K8 seam that gates regulated collateral (X3) release. Advisory: never certifies.
 */
export async function evaluateRegulatedContent(tx:Prisma.TransactionClient,org:string,m:RegulatedSelector&{content:unknown}){
 const content=validateMaterialContent(m.content);
 const rb=await approvedRulebookFor(tx,org,m.jurisdiction,m.productType,m.audience);
 const refIds=content.claims.map(c=>c.claimRefId).filter((x):x is string=>!!x);
 const refs=refIds.length?await tx.claimReference.findMany({where:{organizationId:org,id:{in:refIds}}}):[];
 return{content,rb,refs,refIds,checks:runRulebookChecks(rb?.rulebook??null,content,refs)};
}
@Injectable()
export class ComplianceService{
 constructor(private readonly db:PrismaService,@Inject(forwardRef(()=>GovernedProfileService)) private readonly profiles:GovernedProfileService){}
 async starterRulebooks(identity:VerifiedIdentity){need(identity,'compliance:view');
  return{templates:STARTER_RULEBOOKS.map(r=>({...r,scopeKey:rulebookScopeKey(r)})),status:'STARTER_REQUIRES_QUALIFIED_VALIDATION',
   note:'Templates are not used for checks until a qualified reviewer adapts, names themselves as validator and a second person approves.'};}
 async rulebooks(identity:VerifiedIdentity){
  need(identity,'compliance:view');const org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   const rows=await tx.governedProfile.findMany({where:{organizationId:org,kind:'RULEBOOK',status:{in:['APPROVED','DRAFT','IN_REVIEW']}},orderBy:[{scopeKey:'asc'},{version:'desc'}],take:200});
   return{organizationId:org,rulebooks:rows.map(r=>({id:r.id,scopeKey:r.scopeKey,version:r.version,status:r.status,name:(r.content as unknown as Rulebook).name,
    validatedBy:(r.content as unknown as Rulebook).validatedBy,checks:(r.content as unknown as Rulebook).checks.length}))};
  });
 }
 async rulebook(identity:VerifiedIdentity,scopeKey:unknown){return this.profiles.state(identity,'RULEBOOK',scopeKey);}
 async saveRulebook(identity:VerifiedIdentity,body:unknown){
  const b=obj(body);const rb=validateRulebook(b.rulebook);
  return this.profiles.saveDraft(identity,'RULEBOOK',rulebookScopeKey(rb),rb,b.expectedVersion,validateRulebook);
 }
 async submitRulebook(identity:VerifiedIdentity,pid:unknown){return this.profiles.submit(identity,'RULEBOOK',pid,c=>{
  if(!(c as Rulebook).validatedBy)throw new BadRequestException('Name the qualified reviewer who validated these rules (validatedBy) before submitting');});}
 async decideRulebook(identity:VerifiedIdentity,pid:unknown,body:unknown){return this.profiles.decide(identity,'RULEBOOK',pid,obj(body));}

 // Claim references
 async claimRefs(identity:VerifiedIdentity){need(identity,'compliance:view');const org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>({organizationId:org,references:(await tx.claimReference.findMany({where:{organizationId:org},orderBy:{createdAt:'desc'},take:500}))
   .map(r=>({...r,validUntil:r.validUntil?.toISOString()??null,createdAt:r.createdAt.toISOString(),updatedAt:r.updatedAt.toISOString(),expired:!!r.validUntil&&r.validUntil<new Date()}))}));}
 async addClaimRef(identity:VerifiedIdentity,body:unknown){
  need(identity,'compliance:manage');const b=obj(body),org=identity.organizationId;
  const t=(v:unknown,at:string,max:number,req=true)=>{if(v===undefined||v===null||v===''){if(req)throw new BadRequestException(at+' is required');return null;}
   if(typeof v!=='string'||v.length>max)throw new BadRequestException(at+' must be text up to '+max+' characters');return v.trim();};
  const type=b.referenceType;
  if(!['LABEL','STUDY','APPROVED_CLAIM','GUIDELINE','OTHER'].includes(type as string))throw new BadRequestException('referenceType must be LABEL, STUDY, APPROVED_CLAIM, GUIDELINE or OTHER');
  let validUntil:Date|null=null;
  if(b.validUntil!==undefined&&b.validUntil!==null){if(typeof b.validUntil!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(b.validUntil))throw new BadRequestException('validUntil must be YYYY-MM-DD');validUntil=new Date(b.validUntil+'T23:59:59Z');}
  return withMarketingTenant(this.db,org,async tx=>{
   const row=await tx.claimReference.create({data:{organizationId:org,claimText:t(b.claimText,'claimText',600)!,referenceType:type as string,citation:t(b.citation,'citation',1000)!,
    documentRef:t(b.documentRef,'documentRef',300,false),productRef:t(b.productRef,'productRef',120,false),validUntil,createdBy:identity.userId}});
   await audit(tx,org,identity.userId,'CLAIM_REFERENCE_ADDED','ClaimReference',row.id,{claimText:row.claimText,referenceType:row.referenceType});
   return row;
  });
 }
 /** Retiring a reference re-opens every approved material that relies on it. */
 async retireClaimRef(identity:VerifiedIdentity,rid:unknown,body:unknown){
  need(identity,'compliance:manage');const b=obj(body),org=identity.organizationId,refId=id(rid);
  if(typeof b.reason!=='string'||b.reason.trim().length<3)throw new BadRequestException('reason required');
  const reason=b.reason.trim().slice(0,500);
  return withMarketingTenant(this.db,org,async tx=>{
   const ref=await tx.claimReference.findFirst({where:{organizationId:org,id:refId}});
   if(!ref)throw new NotFoundException('Claim reference not found');
   if(ref.status==='RETIRED')throw new ConflictException('Already retired');
   await tx.claimReference.update({where:{id:ref.id},data:{status:'RETIRED',version:{increment:1}}});
   const affected=(await tx.regulatedMaterial.findMany({where:{organizationId:org,status:{in:['APPROVED','IN_REVIEW']}}}))
    .filter(m=>(m.claimRefIds as string[]).includes(ref.id));
   for(const m of affected){
    await tx.regulatedMaterial.update({where:{id:m.id},data:{status:'REVIEW_REQUIRED',withdrawnReason:'Claim reference retired: '+reason,version:{increment:1}}});
    if(m.approvalId)await tx.approval.updateMany({where:{organizationId:org,id:m.approvalId,decision:'PENDING'},data:{decision:'REJECTED',rationale:'Claim reference retired',decidedAt:new Date()}});
   }
   await audit(tx,org,identity.userId,'CLAIM_REFERENCE_RETIRED','ClaimReference',ref.id,{reason,materialsReopened:affected.map(m=>m.id)});
   return{retired:ref.id,materialsReopened:affected.map(m=>({id:m.id,title:m.title}))};
  });
 }

 // Materials
 private async rulebookFor(tx:Prisma.TransactionClient,org:string,j:string,p:string,a:string){
  return approvedRulebookFor(tx,org,j,p,a);
 }
 private async evaluate(tx:Prisma.TransactionClient,org:string,m:RegulatedSelector&{content:unknown}){
  return evaluateRegulatedContent(tx,org,m);
 }
 // Close-out Y1: transaction-local check using the same E40 selector and rulebook owner.
 async checkContentIn(tx:Prisma.TransactionClient,org:string,body:unknown){
  const b=obj(body),sel=this.selector(b);
  const e=await this.evaluate(tx,org,{...sel,content:b.content});
  return {rulebookId:e.rb?.id??null,...e.checks,externalEffectsAuthorized:false as const};
 }
 /** Stateless check used by collateral (X3) and drafting before a material exists. */
 async check(identity:VerifiedIdentity,body:unknown){
  need(identity,'compliance:view');const b=obj(body),org=identity.organizationId;
  const sel=this.selector(b);
  return withMarketingTenant(this.db,org,async tx=>{const e=await this.evaluate(tx,org,{...sel,content:b.content});
   return{organizationId:org,...sel,rulebookId:e.rb?.id??null,...e.checks};});
 }
 private selector(b:Record<string,unknown>){
  const pick=<T extends string>(v:unknown,at:string,o:readonly T[])=>{if(typeof v!=='string'||!o.includes(v as T))throw new BadRequestException(at+' must be one of '+o.join(', '));return v as T;};
  return{jurisdiction:pick(b.jurisdiction,'jurisdiction',JURISDICTIONS),productType:pick(b.productType,'productType',PRODUCT_TYPES),audience:pick(b.audience,'audience',MATERIAL_AUDIENCES)};
 }
 private mview(m:MaterialRow){return{...m,validFrom:m.validFrom?.toISOString()??null,expiresAt:m.expiresAt?.toISOString()??null,reviewDueAt:m.reviewDueAt?.toISOString()??null,
  createdAt:m.createdAt.toISOString(),updatedAt:m.updatedAt.toISOString(),certifiesCompliance:false as const,externalEffectsAuthorized:false as const};}
 async materials(identity:VerifiedIdentity,q:Record<string,unknown>={}){
  need(identity,'compliance:view');const org=identity.organizationId;
  const status=q.status===undefined||q.status===''?undefined:String(q.status);
  if(status&&!['DRAFT','CHECKS_FAILED','READY_FOR_REVIEW','IN_REVIEW','APPROVED','REJECTED','REVIEW_REQUIRED','EXPIRED','WITHDRAWN'].includes(status))throw new BadRequestException('Unknown status');
  return withMarketingTenant(this.db,org,async tx=>({organizationId:org,materials:(await tx.regulatedMaterial.findMany({where:{organizationId:org,...(status?{status}:{})},orderBy:{updatedAt:'desc'},take:300})).map(m=>this.mview(m))}));
 }
 async saveMaterial(identity:VerifiedIdentity,body:unknown){
  need(identity,'compliance:view');
  if(!holdsFine(identity,'collateral:edit')&&!holdsFine(identity,'campaign:edit'))throw new ForbiddenException('Marketing permission denied: collateral:edit');
  const b=obj(body),org=identity.organizationId,sel=this.selector(b);
  const title=typeof b.title==='string'&&b.title.trim().length>=2&&b.title.length<=200?b.title.trim():(()=>{throw new BadRequestException('title required (2–200 characters)');})();
  const type=typeof b.materialType==='string'&&/^[A-Z_]{3,40}$/.test(b.materialType)?b.materialType:'COLLATERAL';
  const objectRef=b.objectRef===undefined||b.objectRef===null?null:id(b.objectRef,'objectRef');
  return withMarketingTenant(this.db,org,async tx=>{
   const e=await this.evaluate(tx,org,{...sel,content:b.content});
   const digest=digestOf({...sel,content:e.content});
   const status=e.checks.verdict==='CHECKS_PASSED_HUMAN_SIGNOFF_REQUIRED'?'READY_FOR_REVIEW':'CHECKS_FAILED';
   const data={title,materialType:type,objectRef,...sel,content:e.content as unknown as Prisma.InputJsonValue,contentDigest:digest,rulebookProfileId:e.rb?.id??null,
    checks:e.checks as unknown as Prisma.InputJsonValue,claimRefIds:e.refIds as Prisma.InputJsonValue,status};
   if(b.id===undefined){
    const row=await tx.regulatedMaterial.create({data:{organizationId:org,...data,createdBy:identity.userId}});
    await audit(tx,org,identity.userId,'REGULATED_MATERIAL_CREATED','RegulatedMaterial',row.id,{status,verdict:e.checks.verdict,digest});
    return this.mview(row);
   }
   const mid=id(b.id),expected=ver(b.expectedVersion);
   await tx.$queryRaw`SELECT "id" FROM "RegulatedMaterial" WHERE "organizationId"=${org} AND "id"=${mid} FOR UPDATE`;
   const prior=await tx.regulatedMaterial.findFirst({where:{organizationId:org,id:mid}});
   if(!prior)throw new NotFoundException('Material not found');
   if(prior.version!==expected)throw new ConflictException('Someone else changed this material; reload it');
   if(prior.status==='WITHDRAWN')throw new ConflictException('A withdrawn material cannot be edited; create a new one');
   // Any change after review voids the approval: the decision was bound to the old digest.
   if(prior.approvalId&&prior.status==='IN_REVIEW')await tx.approval.updateMany({where:{organizationId:org,id:prior.approvalId,decision:'PENDING'},data:{decision:'REJECTED',rationale:'Material changed during review',decidedAt:new Date()}});
   const row=await tx.regulatedMaterial.update({where:{id:mid},data:{...data,version:{increment:1},approvalId:null,approvalCode:null,validFrom:null,expiresAt:null,reviewDueAt:null,withdrawnReason:null}});
   await audit(tx,org,identity.userId,'REGULATED_MATERIAL_REVISED','RegulatedMaterial',row.id,{status,verdict:e.checks.verdict,digest},{status:prior.status,digest:prior.contentDigest});
   return this.mview(row);
  });
 }
 async submitMaterial(identity:VerifiedIdentity,mid:unknown){
  need(identity,'compliance:view');const org=identity.organizationId,m=id(mid);
  return withMarketingTenant(this.db,org,async tx=>{
   const row=await this.lock(tx,org,m);
   if(row.status!=='READY_FOR_REVIEW')throw new ConflictException(row.status==='CHECKS_FAILED'?'Fix the failed checks before review':'Only a material that passed checks can be submitted');
   // Close-out round 2 (E40): a new review round starts only once every must-fix comment from earlier rounds is resolved.
   const blocking=await tx.materialAnnotation.count({where:{organizationId:org,materialId:row.id,status:'OPEN',severity:'MUST_FIX'}});
   if(blocking)throw new ConflictException(`Resolve the ${blocking} open must-fix review comment${blocking===1?'':'s'} before submitting`);
   const e=await this.evaluate(tx,org,row);
   if(e.checks.verdict!=='CHECKS_PASSED_HUMAN_SIGNOFF_REQUIRED')throw new ConflictException('Checks no longer pass (a reference or rulebook changed); revise the material');
   const approval=await createGovernedApproval(tx,{organizationId:org,objectType:'RegulatedMaterial',objectId:row.id,scopeDigest:row.contentDigest,requestedBy:identity.userId,
    requiredAuthority:'CLAIMS_REVIEW',riskLevel:'R3',scope:{jurisdiction:row.jurisdiction,productType:row.productType,audience:row.audience,rulebookProfileId:row.rulebookProfileId,
     humanChecks:e.checks.results.filter(r=>r.outcome==='NEEDS_HUMAN').map(r=>r.label)}});
   const updated=await tx.regulatedMaterial.update({where:{id:row.id},data:{status:'IN_REVIEW',approvalId:approval.id,checks:e.checks as unknown as Prisma.InputJsonValue}});
   await audit(tx,org,identity.userId,'REGULATED_MATERIAL_SUBMITTED','RegulatedMaterial',row.id,{approvalId:approval.id});
   return this.mview(updated);
  });
 }
 async decideMaterial(identity:VerifiedIdentity,mid:unknown,body:unknown){
  need(identity,'claims:review');const b=obj(body),org=identity.organizationId,m=id(mid);
  if(b.decision!=='APPROVED'&&b.decision!=='REJECTED')throw new BadRequestException('decision must be APPROVED or REJECTED');
  if(b.decision==='APPROVED'&&b.humanChecksConfirmed!==true)throw new BadRequestException('Confirm you completed the human checks (humanChecksConfirmed: true)');
  return withMarketingTenant(this.db,org,async tx=>{
   const row=await this.lock(tx,org,m);
   if(row.status!=='IN_REVIEW'||!row.approvalId)throw new ConflictException('This material is not waiting for review');
   if(b.decision==='APPROVED'){
    const blocking=await tx.materialAnnotation.count({where:{organizationId:org,materialId:row.id,status:'OPEN',severity:'MUST_FIX'}});
    if(blocking)throw new ConflictException(`${blocking} must-fix review comment${blocking===1?' is':'s are'} still open; reject for revision or wait for the fix`);
   }
   await decideGovernedApproval(tx,{organizationId:org,approvalId:row.approvalId,objectType:'RegulatedMaterial',objectId:row.id,scopeDigest:row.contentDigest,
    deciderUserId:identity.userId,decision:b.decision as 'APPROVED'|'REJECTED',rationale:typeof b.rationale==='string'?b.rationale.slice(0,1000):''});
   if(b.decision==='REJECTED'){
    const u=await tx.regulatedMaterial.update({where:{id:row.id},data:{status:'REJECTED'}});
    await audit(tx,org,identity.userId,'REGULATED_MATERIAL_REJECTED','RegulatedMaterial',row.id,{});return this.mview(u);
   }
   const e=await this.evaluate(tx,org,row);
   if(!e.rb||e.checks.verdict!=='CHECKS_PASSED_HUMAN_SIGNOFF_REQUIRED')throw new ConflictException('Checks no longer pass; the material cannot be approved');
   const now=new Date(),w=approvalWindow(e.rb.rulebook,e.refs,now);
   const seq=await tx.regulatedMaterial.count({where:{organizationId:org,approvalCode:{not:null}}})+1;
   const u=await tx.regulatedMaterial.update({where:{id:row.id},data:{status:'APPROVED',approvalCode:approvalCode(org,now,seq),...w}});
   await audit(tx,org,identity.userId,'REGULATED_MATERIAL_APPROVED','RegulatedMaterial',row.id,{approvalCode:u.approvalCode,expiresAt:w.expiresAt.toISOString(),digest:row.contentDigest});
   return this.mview(u);
  });
 }
 async withdrawMaterial(identity:VerifiedIdentity,mid:unknown,body:unknown){
  need(identity,'compliance:manage');const b=obj(body),org=identity.organizationId,m=id(mid);
  if(typeof b.reason!=='string'||b.reason.trim().length<3||b.reason.length>500)throw new BadRequestException('reason required');
  const reason=b.reason.trim();
  return withMarketingTenant(this.db,org,async tx=>{
   const row=await this.lock(tx,org,m);
   if(row.status==='WITHDRAWN')throw new ConflictException('Already withdrawn');
   const u=await tx.regulatedMaterial.update({where:{id:row.id},data:{status:'WITHDRAWN',withdrawnReason:reason,version:{increment:1}}});
   if(row.approvalId)await tx.approval.updateMany({where:{organizationId:org,id:row.approvalId,decision:'PENDING'},data:{decision:'REJECTED',rationale:'Withdrawn',decidedAt:new Date()}});
   // Close-out Z3 (WF45): field stock printed from this material stops moving at once and awaits a recorded recall (X2 owner).
   const stock=await tx.marketingMaterialStock.updateMany({where:{organizationId:org,regulatedMaterialId:row.id,status:'ACTIVE'},data:{status:'RECALL_REQUIRED',version:{increment:1}}});
   await audit(tx,org,identity.userId,'REGULATED_MATERIAL_WITHDRAWN','RegulatedMaterial',row.id,{reason,approvalCode:row.approvalCode,fieldStockFlagged:stock.count},{status:row.status});
   return{...this.mview(u),fieldStockFlagged:stock.count};
  });
 }
 // ── Close-out round 2 (E40): MLR annotation rounds ──────────────────
 private aview<T extends {createdAt:Date,updatedAt:Date,resolvedAt:Date|null}>(a:T){
  return{...a,createdAt:a.createdAt.toISOString(),updatedAt:a.updatedAt.toISOString(),resolvedAt:a.resolvedAt?.toISOString()??null};}
 async annotations(identity:VerifiedIdentity,mid:unknown){
  need(identity,'compliance:view');const org=identity.organizationId,m=id(mid);
  return withMarketingTenant(this.db,org,async tx=>{
   const row=await tx.regulatedMaterial.findFirst({where:{organizationId:org,id:m},select:{id:true,version:true,contentDigest:true,status:true}});
   if(!row)throw new NotFoundException('Material not found');
   const list=await tx.materialAnnotation.findMany({where:{organizationId:org,materialId:m},orderBy:[{round:'asc'},{createdAt:'asc'}],take:500});
   return{materialId:m,currentRound:row.version,contentDigest:row.contentDigest,summary:roundSummary(list),
    annotations:list.map(a=>({...this.aview(a),onCurrentContent:a.contentDigest===row.contentDigest})),certifiesCompliance:false as const};
  });
 }
 async annotate(identity:VerifiedIdentity,mid:unknown,body:unknown){
  need(identity,'claims:review');const b=obj(body),org=identity.organizationId,m=id(mid),v=validateAnnotation(b);
  return withMarketingTenant(this.db,org,async tx=>{
   const row=await this.lock(tx,org,m);
   if(row.status!=='IN_REVIEW')throw new ConflictException('Review comments are added while the material is in review');
   if(row.createdBy===identity.userId)throw new ForbiddenException('The author of a material cannot review it');
   const a=await tx.materialAnnotation.create({data:{organizationId:org,materialId:row.id,round:row.version,contentDigest:row.contentDigest,...v,createdBy:identity.userId}});
   await audit(tx,org,identity.userId,'MATERIAL_ANNOTATION_ADDED','MaterialAnnotation',a.id,{materialId:row.id,round:a.round,reviewRole:v.reviewRole,severity:v.severity,digest:row.contentDigest});
   return this.aview(a);
  });
 }
 async annotationAction(identity:VerifiedIdentity,aid:unknown,body:unknown){
  need(identity,'compliance:view');const b=obj(body),org=identity.organizationId,a=id(aid);
  if(typeof b.action!=='string'||!(ANNOTATION_ACTIONS as readonly string[]).includes(b.action))throw new BadRequestException('action must be one of '+ANNOTATION_ACTIONS.join(', '));
  const action=b.action as typeof ANNOTATION_ACTIONS[number],expected=ver(b.expectedVersion);
  const note=typeof b.note==='string'&&b.note.trim().length>=3&&b.note.length<=1000?b.note.trim():(()=>{throw new BadRequestException('note required (3–1000 characters)');})();
  return withMarketingTenant(this.db,org,async tx=>{
   await tx.$queryRaw`SELECT "id" FROM "MaterialAnnotation" WHERE "organizationId"=${org} AND "id"=${a} FOR UPDATE`;
   const ann=await tx.materialAnnotation.findFirst({where:{organizationId:org,id:a}});
   if(!ann)throw new NotFoundException('Review comment not found');
   if(ann.version!==expected)throw new ConflictException('Someone else changed this comment; reload it');
   const mat=await this.lock(tx,org,ann.materialId);
   if(mat.status==='WITHDRAWN')throw new ConflictException('The material was withdrawn');
   const isReviewer=holdsFine(identity,'claims:review'),isEditor=holdsFine(identity,'collateral:edit')||holdsFine(identity,'campaign:edit');
   const to=annotationTransition(ann,action,isReviewer,isEditor);
   if(action==='RESOLVE'&&ann.severity==='MUST_FIX'&&mat.contentDigest===ann.contentDigest)throw new ConflictException('Change the material first: a must-fix comment is resolved by a new version');
   if(action==='REOPEN'&&ann.createdBy!==identity.userId&&!holdsFine(identity,'compliance:manage'))throw new ForbiddenException('Only the reviewer who wrote the comment, or a compliance manager, can reopen it');
   const u=await tx.materialAnnotation.update({where:{id:ann.id},data:{status:to,version:{increment:1},
    ...(to==='OPEN'?{resolvedBy:null,resolution:null,resolvedAt:null}:{resolvedBy:identity.userId,resolution:note,resolvedAt:new Date()})}});
   await audit(tx,org,identity.userId,'MATERIAL_ANNOTATION_'+action,'MaterialAnnotation',ann.id,{status:to,note,materialDigest:mat.contentDigest},{status:ann.status});
   return this.aview(u);
  });
 }
 // ── Close-out round 2 (E40): regulator submission tracking (records only; nothing is sent) ──
 private sview<T extends {status:string,submittedAt:Date,dueAt:Date|null,createdAt:Date,updatedAt:Date}>(s:T,now=new Date()){
  return{...s,submittedAt:s.submittedAt.toISOString(),dueAt:s.dueAt?.toISOString()??null,createdAt:s.createdAt.toISOString(),updatedAt:s.updatedAt.toISOString(),
   overdue:isSubmissionOverdue(s,now),recordOnly:true as const,externalEffectsAuthorized:false as const};}
 async submissions(identity:VerifiedIdentity,q:Record<string,unknown>={}){
  need(identity,'compliance:view');const org=identity.organizationId;
  const materialId=q.materialId===undefined||q.materialId===''?undefined:id(q.materialId,'materialId');
  return withMarketingTenant(this.db,org,async tx=>({organizationId:org,
   submissions:(await tx.regulatorSubmission.findMany({where:{organizationId:org,...(materialId?{materialId}:{})},orderBy:{submittedAt:'desc'},take:300})).map(s=>this.sview(s))}));
 }
 async recordSubmission(identity:VerifiedIdentity,body:unknown,now=new Date()){
  need(identity,'compliance:manage');const b=obj(body),org=identity.organizationId,m=id(b.materialId,'materialId'),v=validateSubmission(b,now);
  return withMarketingTenant(this.db,org,async tx=>{
   const mat=await this.lock(tx,org,m);
   if(mat.status!=='APPROVED'||!mat.approvalCode)throw new ConflictException('Only an approved material (with its approval code) can be filed with an authority');
   const s=await tx.regulatorSubmission.create({data:{organizationId:org,materialId:mat.id,contentDigest:mat.contentDigest,approvalCode:mat.approvalCode,...v,
    history:[{at:now.toISOString(),by:identity.userId,to:'SUBMITTED',note:'Filing recorded'}] as Prisma.InputJsonValue,createdBy:identity.userId}});
   await audit(tx,org,identity.userId,'REGULATOR_SUBMISSION_RECORDED','RegulatorSubmission',s.id,{materialId:mat.id,authority:v.authority,approvalCode:mat.approvalCode,digest:mat.contentDigest});
   return this.sview(s,now);
  });
 }
 async submissionStatus(identity:VerifiedIdentity,sid:unknown,body:unknown,now=new Date()){
  need(identity,'compliance:manage');const b=obj(body),org=identity.organizationId,s=id(sid),expected=ver(b.expectedVersion);
  return withMarketingTenant(this.db,org,async tx=>{
   await tx.$queryRaw`SELECT "id" FROM "RegulatorSubmission" WHERE "organizationId"=${org} AND "id"=${s} FOR UPDATE`;
   const row=await tx.regulatorSubmission.findFirst({where:{organizationId:org,id:s}});
   if(!row)throw new NotFoundException('Submission not found');
   if(row.version!==expected)throw new ConflictException('Someone else changed this submission; reload it');
   const t=submissionTransition(row.status,b.status,b);
   if(t.status==='SUBMITTED'){ // responding to a query: the response must be about the same approved content
    const mat=await tx.regulatedMaterial.findFirst({where:{organizationId:org,id:row.materialId},select:{status:true,contentDigest:true}});
    if(!mat||mat.status!=='APPROVED'||mat.contentDigest!==row.contentDigest)throw new ConflictException('The material changed or is no longer approved; file a new submission for the new version');
   }
   const history=[...(Array.isArray(row.history)?row.history as unknown[]:[]),{at:now.toISOString(),by:identity.userId,from:row.status,to:t.status,note:t.note}];
   const u=await tx.regulatorSubmission.update({where:{id:row.id},data:{status:t.status,dueAt:t.dueAt,history:history as Prisma.InputJsonValue,version:{increment:1},
    ...(t.reference!==undefined?{reference:t.reference}:{})}});
   await audit(tx,org,identity.userId,'REGULATOR_SUBMISSION_'+t.status,'RegulatorSubmission',row.id,{status:t.status,note:t.note,dueAt:t.dueAt?.toISOString()??null},{status:row.status});
   return this.sview(u,now);
  });
 }
 /** Marks approved materials past expiry as EXPIRED and lists those due for periodic re-review. */
 async sweep(identity:VerifiedIdentity,now=new Date()){
  need(identity,'compliance:manage');const org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   const expired=await tx.regulatedMaterial.findMany({where:{organizationId:org,status:'APPROVED',expiresAt:{lt:now}}});
   for(const m of expired){await tx.regulatedMaterial.update({where:{id:m.id},data:{status:'EXPIRED',version:{increment:1}}});
    await audit(tx,org,identity.userId,'REGULATED_MATERIAL_EXPIRED','RegulatedMaterial',m.id,{approvalCode:m.approvalCode,expiresAt:m.expiresAt?.toISOString()});}
   const due=await tx.regulatedMaterial.findMany({where:{organizationId:org,status:'APPROVED',reviewDueAt:{lte:now}},select:{id:true,title:true,approvalCode:true,expiresAt:true}});
   return{organizationId:org,expired:expired.map(m=>({id:m.id,title:m.title,approvalCode:m.approvalCode})),
    reviewDue:due.map(d=>({...d,expiresAt:d.expiresAt?.toISOString()??null}))};
  });
 }
 private async lock(tx:Prisma.TransactionClient,org:string,mid:string){
  await tx.$queryRaw`SELECT "id" FROM "RegulatedMaterial" WHERE "organizationId"=${org} AND "id"=${mid} FOR UPDATE`;
  const row=await tx.regulatedMaterial.findFirst({where:{organizationId:org,id:mid}});
  if(!row)throw new NotFoundException('Material not found');return row;
 }
 /** Org needs regulated review when any selected industry pack is REGULATED (C3 setting). */
 static regulatedIndustries(industries:readonly string[]){return requiredClaimsReview(industries as never).level==='REGULATED';}
}

// ── E44, WF47, WF77 ─────────────────────────────────────────────────────
@Injectable()
export class MarketIntelService{
 constructor(private readonly db:PrismaService,private readonly drafting:ContentDraftingService){}
 private async load(org:string,kind:'TREND'|'COMPETITOR',days:number){
  return withMarketingTenant(this.db,org,async tx=>{
   const rows=await tx.marketObservation.findMany({where:{organizationId:org,kind,observedAt:{gte:new Date(Date.now()-days*86400000)}},orderBy:{observedAt:'desc'},take:2000});
   const ctx=await approvedMarketingContext(tx,org);
   return{ctx,rows,obs:rows.map(r=>({kind:r.kind as 'TREND'|'COMPETITOR',subject:r.subject,sourceLabel:r.sourceLabel,sourceRef:r.sourceRef,observedAt:r.observedAt,
    metrics:r.metrics as Record<string,number>,notes:r.notes}) as Observation)};
  });
 }
 async record(identity:VerifiedIdentity,body:unknown){
  need(identity,'trends:manage');const o=validateObservation(obj(body)),org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   const row=await tx.marketObservation.create({data:{organizationId:org,...o,metrics:o.metrics as Prisma.InputJsonValue,createdBy:identity.userId}});
   await audit(tx,org,identity.userId,'MARKET_OBSERVATION_RECORDED','MarketObservation',row.id,{kind:o.kind,subject:o.subject,source:o.sourceLabel});
   return{...row,observedAt:row.observedAt.toISOString(),createdAt:row.createdAt.toISOString()};
  });
 }
 async trends(identity:VerifiedIdentity){
  need(identity,'trends:view');const org=identity.organizationId,{ctx,obs}=await this.load(org,'TREND',60);
  return{organizationId:org,contextVersion:ctx?.version??null,cards:trendCards(obs,ctx?.context??null),
   note:ctx?'Relevance uses the approved marketing context.':'Approve the company setup to score relevance.',simulated:false,externalEffectsAuthorized:false};
 }
 async competitors(identity:VerifiedIdentity){
  need(identity,'trends:view');const org=identity.organizationId,{ctx,obs}=await this.load(org,'COMPETITOR',180);
  return{organizationId:org,...competitorBenchmark(obs,ctx?.context.companyName??null),knownCompetitors:ctx?.context.competitors.map(c=>c.name)??[]};
 }
 /** WF47: rising trend → reviewed draft (template or governed AI); never published. */
 async fastLane(identity:VerifiedIdentity,body:unknown){
  need(identity,'trends:view');const b=obj(body),org=identity.organizationId;
  if(typeof b.subject!=='string'||!b.subject.trim())throw new BadRequestException('subject required');
  if(b.reviewTemplate!==undefined&&typeof b.reviewTemplate!=='boolean')throw new BadRequestException('Invalid review template option');
  const channel=b.channel??'LINKEDIN';
  const {ctx,obs}=await this.load(org,'TREND',60);
  const card=trendCards(obs,ctx?.context??null).find(c=>c.subject.toLowerCase()===String(b.subject).trim().toLowerCase());
  if(!card)throw new NotFoundException('No recorded observations for this trend');
  const brief=trendDraftBrief(card,ctx?.context??null);
  const draft=await this.drafting.generate(identity,{kind:'SOCIAL_POST',channel,brief,industries:ctx?.context.industries??[]},{
   templateOnly:b.reviewTemplate===true,...(card.actBy?{trendReviewEnd:card.actBy}:{}),
  });
  return {organizationId:org,trend:card.subject,actBy:card.actBy,draft,nextStep:'Request independent review of the saved draft.',...offline};
 }
}

// ── WF63, WF64, WF66 ────────────────────────────────────────────────────
type CaseRow=Prisma.QualityCaseGetPayload<{}>;
@Injectable()
export class QualityService{
 constructor(private readonly db:PrismaService){}
 private cview(c:CaseRow){return{...c,dueAt:c.dueAt?.toISOString()??null,escalatedAt:c.escalatedAt?.toISOString()??null,createdAt:c.createdAt.toISOString(),
  updatedAt:c.updatedAt.toISOString(),overdue:!!c.dueAt&&c.dueAt<new Date()&&!TERMINAL.has(c.status),nextStatuses:FLOW[c.kind as QualityKind][c.status]??[]};}
 async list(identity:VerifiedIdentity,q:Record<string,unknown>={}){
  need(identity,'quality:view');const org=identity.organizationId;
  exact(q,[],['kind']);
  const kind=q.kind===undefined||q.kind===''?undefined:String(q.kind);
  if(kind&&!(QUALITY_KINDS as readonly string[]).includes(kind))throw new BadRequestException('Unknown kind');
  return withMarketingTenant(this.db,org,async tx=>{
   const permission=await resolveEffectivePermissions(tx,identity);
   const safety=permission.brandScope==='ALL'&&permission.permissions.includes('quality:manage');
   const rows=await tx.qualityCase.findMany({where:{
    organizationId:org,...(kind?{kind}:{}),
    OR:[{kind:{not:'SAFETY'}},...(safety?[{kind:'SAFETY',OR:[{ownerUserId:null},{ownerUserId:identity.userId}]}]:[])],
   },orderBy:[{updatedAt:'desc'}],take:500});
   const v=rows.map(r=>this.cview(r));
   const now=new Date();
   const escalations=safety&&(!kind||kind==='SAFETY')?(await tx.qualityCase.findMany({
    where:{organizationId:org,kind:'SAFETY',status:'REPORTED',dueAt:{lte:now},ownerUserId:{not:null}},
    select:{id:true,version:true,dueAt:true,status:true,actions:true,createdBy:true,ownerUserId:true},
    orderBy:{dueAt:'asc'},take:100,
   })).filter(row=>canTakeOverSafety(row,{id:identity.userId,role:permission.role},now))
    .map(row=>({id:row.id,version:row.version,dueAt:row.dueAt})): [];
   return{organizationId:org,cases:v,summary:{open:v.filter(c=>!TERMINAL.has(c.status)).length,overdue:v.filter(c=>c.overdue).length,
    safetyOpen:v.filter(c=>c.kind==='SAFETY'&&!TERMINAL.has(c.status)).length},escalations,...offline};
  });
 }
 async open(identity:VerifiedIdentity,body:unknown,viaIntake=false){
  const b=obj(body),org=identity.organizationId;
  const kind=b.kind as QualityKind;
  if(!(QUALITY_KINDS as readonly string[]).includes(kind))throw new BadRequestException('kind must be CAPA, SAFETY or DATA_QUALITY');
  // Anyone who can see quality can report a safety signal; CAPA and data cases need quality:manage.
  need(identity,kind==='SAFETY'?(viaIntake?'notifications:view':'quality:view'):'quality:manage');
  const t=(v:unknown,at:string,min:number,max:number)=>{if(typeof v!=='string'||v.trim().length<min||v.length>max)throw new BadRequestException(at+' must be '+min+'–'+max+' characters');return v.trim();};
  const title=t(b.title,'title',3,200),description=t(b.description,'description',3,10000);
  const severity=b.severity===undefined?'MEDIUM':String(b.severity);
  if(!(SEVERITIES as readonly string[]).includes(severity))throw new BadRequestException('severity must be LOW, MEDIUM, HIGH or CRITICAL');
  let dueAt:Date|null=null;
  if(kind==='CAPA')dueAt=correctiveActionDueAt(new Date());
  const sourceRef=b.sourceRef===undefined||b.sourceRef===null?null:t(b.sourceRef,'sourceRef',1,300);
  return withMarketingTenant(this.db,org,async tx=>{
   if(kind==='SAFETY'){
    const captured=await captureSafetyCase(tx,{
     organizationId:org,actorId:identity.userId,sourceRef:sourceRef?'direct:'+identity.userId+':'+sourceRef:null,
     text:title+'\n'+description,force:true,severity,
    });
    return {...this.cview(captured!.row),...offline};
   }
   const row=await tx.qualityCase.create({data:{organizationId:org,kind,title,description,severity,status:INITIAL[kind],sourceRef,dueAt,
    actions:[] as Prisma.InputJsonValue,createdBy:identity.userId}});
   await audit(tx,org,identity.userId,'QUALITY_CASE_OPENED','QualityCase',row.id,{kind,severity,title});
   return this.cview(row);
  });
 }
 /** WF64 intake: screens free text (e.g. a comment or email) and opens a SAFETY case when a signal is found. */
 async safetyIntake(identity:VerifiedIdentity,body:unknown){
  // Anyone signed in can report a possible safety signal; they cannot read other cases.
  need(identity,'notifications:view');const b=obj(body);
  if(typeof b.text!=='string'||b.text.trim().length<3||b.text.length>20000)throw new BadRequestException('text required');
  const s=detectSafetySignals(b.text);
  if(!s.escalate)return{escalated:false,...s,...offline};
  const opened=await this.open(identity,{kind:'SAFETY',title:'Safety signal: '+s.signals.join(', '),description:b.text,severity:s.severity,
   ...(b.sourceRef!==undefined?{sourceRef:b.sourceRef}:{})},true);
  return{escalated:true,...s,case:{id:opened.id,status:opened.status,severity:opened.severity,dueAt:opened.dueAt,version:opened.version},...offline};
 }
 async transition(identity:VerifiedIdentity,cid:unknown,body:unknown){
  need(identity,'quality:manage');const b=obj(body),org=identity.organizationId,caseId=id(cid),expected=ver(b.expectedVersion);
  if(typeof b.status!=='string')throw new BadRequestException('status required');
  return withMarketingTenant(this.db,org,async tx=>{
   await tx.$queryRaw`SELECT "id" FROM "QualityCase" WHERE "organizationId"=${org} AND "id"=${caseId} FOR UPDATE`;
   const c=await tx.qualityCase.findFirst({where:{organizationId:org,id:caseId}});
   if(!c)throw new NotFoundException('Case not found');
   const now=new Date();
   if(c.kind==='SAFETY'){
    await authorize(tx,identity,'quality:manage');
    const backup=b.status==='ACKNOWLEDGED'&&canTakeOverSafety(c,{id:identity.userId,role:identity.role},now);
    if(c.ownerUserId!==null&&c.ownerUserId!==identity.userId&&!backup)
     throw new ForbiddenException('Assigned specialist with quality:manage required');
    if(b.status==='ACKNOWLEDGED'&&c.createdBy===identity.userId)throw new ForbiddenException('Independent specialist acknowledgment required');
   }
   if(c.version!==expected)throw new ConflictException('Someone else changed this case; reload it');
   assertTransition(c.kind as QualityKind,c.status,b.status as string);
   if(INDEPENDENT_CLOSE.has(b.status as string)&&c.createdBy===identity.userId)throw new ForbiddenException('Independent closure required: someone other than the reporter must close this case');
   const note=b.note===undefined?null:typeof b.note==='string'&&b.note.length<=4000?b.note.trim():(()=>{throw new BadRequestException('note up to 4000 characters');})();
   // Close-out Z4
   const reopening=c.kind==='CAPA'&&c.status==='CLOSED'&&b.status==='INVESTIGATING';
   if(reopening){
    await authorize(tx,identity,'quality:manage');
    if(!note||note.length<3)throw new BadRequestException('Reason for reopening is required');
   }
   if(b.status==='FORWARDED'&&!note)throw new BadRequestException('Record where the case was forwarded (note), e.g. the safety database reference');
   if((b.status==='CLOSED'||b.status==='RESOLVED')&&!note)throw new BadRequestException('A closure note is required');
   const actions=[...(c.actions as unknown[]),{at:now.toISOString(),by:identity.userId,from:c.status,to:b.status,note}];
   const rca=c.rootCauseEvidence as {effectivenessDays?:number}|null;
   const reviewDays=rca?.effectivenessDays;
   const effectivenessDueAt=c.kind==='CAPA'&&b.status==='CLOSED'&&Number.isInteger(reviewDays)&&reviewDays!>=1&&reviewDays!<=365
    ?new Date(now.getTime()+reviewDays!*86400000):null;
   const u=await tx.qualityCase.update({where:{id:c.id},data:{status:b.status as string,actions:actions as Prisma.InputJsonValue,version:{increment:1},
    ...(c.kind==='SAFETY'&&b.status==='ACKNOWLEDGED'?{ownerUserId:identity.userId}:{}),
    ...(c.kind==='CAPA'&&b.status==='CLOSED'?{effectivenessDueAt,effectivenessReview:Prisma.DbNull}:{}),
    ...(reopening?{dueAt:correctiveActionDueAt(now),closure:null,closedBy:null,effectivenessDueAt:null,effectivenessReview:Prisma.DbNull}:{}),
    ...(b.rootCause!==undefined?{rootCause:String(b.rootCause).slice(0,4000)}:{}),
    ...(TERMINAL.has(b.status as string)?{closure:note,closedBy:identity.userId}:{})}});
   await audit(tx,org,identity.userId,reopening?'QUALITY_CASE_REOPENED':'QUALITY_CASE_'+String(b.status),'QualityCase',c.id,
    {to:b.status,note,dueAt:u.dueAt?.toISOString()??null,ownerUserId:u.ownerUserId},{status:c.status,ownerUserId:c.ownerUserId});
   return {...this.cview(u),...offline};
  });
 }
 /** WF66: runs data-quality rules and opens or refreshes one DATA_QUALITY case per finding (deduped by source). */
 async runDataChecks(identity:VerifiedIdentity,now=new Date()){
  need(identity,'quality:manage');
  return runDataChecksIn(this.db,identity.organizationId,identity.userId,now);
 }
}
/** WF66 core, shared by the button and the scheduled sweep (Part XV). The actor is the person, or SYSTEM for the sweep. */
export async function runDataChecksIn(db:PrismaService,org:string,actorId:string,now=new Date()){
  return withMarketingTenant(db,org,async tx=>{
   const DAY=86400000;
   const findings=dataQualityFindings({
    staleReservations:await tx.modelUsage.findMany({where:{organizationId:org,status:'RESERVED',createdAt:{lt:new Date(now.getTime()-DAY)}},select:{id:true,agentId:true,createdAt:true},take:100}),
    oldPendingApprovals:await tx.approval.findMany({where:{organizationId:org,decision:'PENDING',createdAt:{lt:new Date(now.getTime()-7*DAY)}},select:{id:true,objectType:true,createdAt:true},take:100}),
    expiredActiveClaimRefs:(await tx.claimReference.findMany({where:{organizationId:org,status:'ACTIVE',validUntil:{lt:now}},select:{id:true,claimText:true,validUntil:true},take:100}))
     .map(r=>({...r,validUntil:r.validUntil!})),
    expiredApprovedMaterials:(await tx.regulatedMaterial.findMany({where:{organizationId:org,status:'APPROVED',expiresAt:{lt:now}},select:{id:true,title:true,expiresAt:true},take:100}))
     .map(r=>({...r,expiresAt:r.expiresAt!})),
    futureObservations:await tx.marketObservation.findMany({where:{organizationId:org,observedAt:{gt:new Date(now.getTime()+DAY)}},select:{id:true,subject:true,observedAt:true},take:100}),
    // Part XV (WF66): figure checks over the last 14 days of metric observations.
    figures:await tx.marketingMetricObservation.findMany({where:{organizationId:org,observedAt:{gte:new Date(now.getTime()-14*DAY),lte:now},status:{in:['REVIEWED','QUARANTINED']}},
     select:{id:true,campaignId:true,sourceSystem:true,sourceRecordId:true,metricKey:true,currency:true,observedAt:true},orderBy:{observedAt:'asc'},take:20000}),
    strategyCurrencies:new Map((await tx.governedProfile.findMany({where:{organizationId:org,kind:'CAMPAIGN_STRATEGY',status:'APPROVED'},orderBy:{version:'asc'},select:{scopeKey:true,content:true},take:2000}))
     .flatMap(p=>{const c=(p.content as {currency?:unknown}|null)?.currency;return typeof c==='string'?[[p.scopeKey,c] as [string,string]]:[];})),
   });
   let opened=0,existing=0;
   for(const f of findings){
    const open=await tx.qualityCase.findFirst({where:{organizationId:org,kind:'DATA_QUALITY',sourceRef:f.sourceRef,status:{in:['OPEN','FIXING']}}});
    if(open){existing++;continue;}
    const row=await tx.qualityCase.create({data:{organizationId:org,kind:'DATA_QUALITY',title:f.title,description:f.description,severity:f.severity,status:'OPEN',
     sourceRef:f.sourceRef,dueAt:new Date(now.getTime()+7*DAY),actions:[] as Prisma.InputJsonValue,createdBy:actorId}});
    await audit(tx,org,actorId,'QUALITY_CASE_OPENED','QualityCase',row.id,{kind:'DATA_QUALITY',sourceRef:f.sourceRef});
    opened++;
   }
   return{organizationId:org,findings:findings.length,opened,alreadyOpen:existing,ranAt:now.toISOString()};
  });
}
