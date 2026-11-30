import {ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import type {Prisma} from '@prisma/client';
import {createGovernedApproval,decideGovernedApproval} from './approval.service.js';
import {fallbackFinePermissions,resolveEffectivePermissions} from './effective-permissions.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {type PrismaService,withMarketingTenant} from './prisma.service.js';
import {assertVersion,audit,authorize,choice,exact,hash,identifier,lock,offline,record,str} from './x1-work-planning-domain.js';

export const TREND_REVIEW_KIND='TrendDraftReview';
export const TREND_APPROVAL_TYPE='Governed:'+TREND_REVIEW_KIND;
export function assignedTrendReviewer(scope:unknown):string|null{
 const reviewer=(scope as {reviewerId?:unknown}|null)?.reviewerId;
 return typeof reviewer==='string'?reviewer:null;
}
const digest=(draft:{id:string;title:string;content:unknown},version:number,reviewerId:string,deadline:string)=>
 hash([draft.id,draft.title,draft.content,version,reviewerId,deadline]);

function canReview(member:Parameters<typeof fallbackFinePermissions>[0]){
 const permissions=fallbackFinePermissions(member);
 return permissions.includes('creative:approve')&&permissions.includes('approvals:decide');
}

async function findDraft(tx:Prisma.TransactionClient,organizationId:string,id:string){
 const draft=await tx.contentDraft.findFirst({where:{organizationId,id,kind:'SOCIAL_POST',brandId:null,status:'DRAFT'}});
 if(!draft)throw new NotFoundException('Trend draft not found');
 return draft;
}

export class TrendReviews{
 constructor(private readonly db:PrismaService){}

 async list(actor:VerifiedIdentity){
  const organizationId=actor.organizationId;
  return withMarketingTenant(this.db,organizationId,async tx=>{
   await authorize(tx,actor,'trends:view');
   const {permissions}=await resolveEffectivePermissions(tx,actor);
   const reviews=await tx.approval.findMany({where:{
    organizationId,objectType:TREND_APPROVAL_TYPE,
    OR:[{requestedBy:actor.userId},{scope:{path:['reviewerId'],equals:actor.userId}}],
   },orderBy:[{decision:'asc'},{scopeExpiresAt:'asc'}],take:100});
   const drafts=await tx.contentDraft.findMany({where:{
    organizationId,id:{in:reviews.map(review=>review.objectId)},kind:'SOCIAL_POST',brandId:null,
   },select:{id:true,title:true,content:true,version:true,status:true}});
   const byId=new Map(drafts.map(draft=>[draft.id,draft]));
   const members=permissions.includes('agents:run')?await tx.user.findMany({
    where:{organizationId,id:{not:actor.userId},disabledAt:null,oidcSubject:{not:null}},
    select:{id:true,name:true,role:true,templateKey:true,tenantRoleDefinitionId:true,tenantRole:{select:{status:true,permissions:true}}},
    orderBy:{name:'asc'},take:300,
   }):[];
   const reviewers=members.filter(canReview).map(({id,name})=>({id,name}));
   return {reviewers,reviews:reviews.flatMap(review=>{
    const draft=byId.get(review.objectId);
    if(!draft)return [];
    const scope=record(review.scope);
    const current=draft.status==='DRAFT'&&draft.version===scope.version;
    const overdue=!!review.scopeExpiresAt&&review.scopeExpiresAt<=new Date();
    const assigned=scope.reviewerId===actor.userId&&canReview(actor);
    return [{
     id:review.id,title:draft.title,decision:review.decision,dueAt:review.scopeExpiresAt,
     version:scope.version,current,overdue,canDecide:current&&assigned&&!overdue&&review.decision==='PENDING',
     content:current&&(assigned||review.requestedBy===actor.userId)?draft.content:null,
    }];
   }),...offline};
  });
 }

 async submit(actor:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['draftId','reviewerId','expectedVersion']);
  const organizationId=actor.organizationId,id=identifier(b.draftId),reviewerId=identifier(b.reviewerId);
  return withMarketingTenant(this.db,organizationId,async tx=>{
   await authorize(tx,actor,'trends:view');
   await authorize(tx,actor,'agents:run');
   if(reviewerId===actor.userId)throw new ForbiddenException('Independent creative reviewer required');
   await lock(tx,organizationId,'trend-review:'+id);
   const draft=await findDraft(tx,organizationId,id);
   if(draft.createdBy!==actor.userId)throw new NotFoundException('Trend draft not found');
   assertVersion(draft,b.expectedVersion);
   const evidence=await tx.auditEvent.findFirst({where:{organizationId,objectId:id,action:'CONTENT_DRAFT_GENERATED'}});
   const trendReviewEnd=(evidence?.after as {trendReviewEnd?:unknown}|null)?.trendReviewEnd;
   if(typeof trendReviewEnd!=='string')throw new ConflictException('An active trend fast-lane draft is required');
   const now=new Date();
   const cutoff=Date.parse(trendReviewEnd+'T23:59:59.999Z');
   if(!Number.isFinite(cutoff)||cutoff<=now.getTime())throw new ConflictException('Trend review window has closed');
   if(Array.isArray(draft.qualityFlags)&&draft.qualityFlags.some(flag=>(flag as {severity?:unknown}|null)?.severity==='BLOCKER'))
    throw new ConflictException('Resolve the draft quality blockers before requesting review');
   const reviewer=await tx.user.findFirst({where:{organizationId,id:reviewerId,disabledAt:null}});
   if(!reviewer?.oidcSubject)throw new NotFoundException('Creative reviewer not found');
   const checker={organizationId,userId:reviewer.id,subject:reviewer.oidcSubject,email:reviewer.email,role:reviewer.role};
   await authorize(tx,checker,'creative:approve');
   await authorize(tx,checker,'approvals:decide');
   await authorize(tx,checker,'trends:view');
   const version=draft.version+1;
   const dueAt=new Date(Math.min(now.getTime()+4*3_600_000,cutoff));
   const deadline=dueAt.toISOString();
   const updated=await tx.contentDraft.updateMany({where:{organizationId,id,status:'DRAFT',version:draft.version},
    data:{version:{increment:1}}});
   if(updated.count!==1)throw new ConflictException('Draft changed; reload before requesting review');
   const approval=await createGovernedApproval(tx,{
    organizationId,objectType:TREND_REVIEW_KIND,objectId:id,scopeDigest:digest(draft,version,reviewerId,deadline),
    requestedBy:actor.userId,requiredAuthority:'CREATIVE_REVIEW',riskLevel:'R3',scope:{version,reviewerId,deadline},
   });
   await tx.approval.update({where:{id:approval.id},data:{scopeExpiresAt:dueAt}});
   await audit(tx,actor,'Z4B_TREND_REVIEW_REQUESTED','ContentDraft',id,{approvalId:approval.id,version,reviewerId,deadline});
   return {id:approval.id,version,dueAt,decision:approval.decision,...offline};
  });
 }

 async decide(actor:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['id','expectedVersion','decision','rationale']);
  const organizationId=actor.organizationId,id=identifier(b.id);
  const decision=choice(b.decision,['APPROVED','REJECTED'] as const),rationale=str(b.rationale,2000,3);
  return withMarketingTenant(this.db,organizationId,async tx=>{
   await authorize(tx,actor,'creative:approve');
   await authorize(tx,actor,'approvals:decide');
   const approval=await tx.approval.findFirst({where:{organizationId,id,objectType:TREND_APPROVAL_TYPE}});
   if(!approval)throw new NotFoundException('Trend review not found');
   if(approval.requestedBy===actor.userId)throw new ForbiddenException('Independent reviewer required');
   await lock(tx,organizationId,'trend-review:'+approval.objectId);
   const scope=record(approval.scope);
   if(scope.reviewerId!==actor.userId)throw new ForbiddenException('Assigned creative reviewer required');
   if(!approval.scopeExpiresAt||approval.scopeExpiresAt<=new Date())throw new ConflictException('Trend review window has closed');
   await tx.$queryRaw`SELECT "id" FROM "ContentDraft" WHERE "organizationId"=${organizationId} AND "id"=${approval.objectId} FOR UPDATE`;
   const draft=await findDraft(tx,organizationId,approval.objectId);
   assertVersion(draft,b.expectedVersion);
   if(draft.version!==scope.version)throw new ConflictException('The draft changed; request a new review');
   const outcome=await decideGovernedApproval(tx,{
    organizationId,approvalId:id,objectType:TREND_REVIEW_KIND,objectId:draft.id,
    scopeDigest:digest(draft,draft.version,actor.userId,approval.scopeExpiresAt.toISOString()),
    deciderUserId:actor.userId,decision,rationale,
   });
   await audit(tx,actor,'Z4B_TREND_REVIEW_DECIDED','ContentDraft',draft.id,{id,version:draft.version,decision:outcome.decision});
   return {id,version:draft.version,decision:outcome.decision,...offline};
  });
 }
}
