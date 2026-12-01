import {brandedApprovalsWhere} from './brand-access.js';
import {campaignReviewerIssue} from './campaign-segregation.js';
import {BadRequestException} from '@nestjs/common';
import type {Prisma,RiskLevel} from '@prisma/client';
import {openApprovalSteps,permissionDefinition,type ApprovalStep} from '@medsol/contracts';
import type {VerifiedIdentity} from './oidc-identity.js';
import {approvalReviewerIn,approvalVoteEligibility,isLegacyApprovalFloor,reroutedManagersFor,type CountedVote} from './c1-approval-steps.js';
import {COMMUNITY_REVIEW_OBJECT,communityReviewMatches} from './community-review-scope.js';

const pageSize=25;
const batchSize=100;
const scanLimit=400;
const campaignObjects=['Campaign','PublicationPlan','EmailSend'];
const directObjects=['Campaign','CreativeAssetRevision','PublicationPlan','EmailSend','CustomMomentPlan','SyntheticPricePromotionProposal'];
const approverRoles=new Set(['ADMIN','SUPER_ADMIN','MARKETING_DIRECTOR','CMO']);
const cursorFor=(r:{createdAt:Date;id:string})=>Buffer.from(JSON.stringify([r.createdAt.toISOString(),r.id])).toString('base64url');
function parseCursor(value:string|undefined){
 if(!value)return null;
 try{
  if(!/^[A-Za-z0-9_-]{1,420}$/.test(value))throw new Error();
  const [iso,id]=JSON.parse(Buffer.from(value,'base64url').toString('utf8')) as unknown[];
  if(typeof iso!=='string'||typeof id!=='string'||!/^[A-Za-z0-9_-]{1,160}$/.test(id))throw new Error();
  const createdAt=new Date(iso);
  if(!Number.isFinite(createdAt.getTime())||createdAt.toISOString()!==iso)throw new Error();
  return {createdAt,id};
 }catch{throw new BadRequestException('Invalid approval cursor');}
}
export function parseApprovalInboxQuery(raw:Record<string,unknown>){
 const allowed=new Set(['view','objectType','brandId','risk','age','cursor']);
 if(Object.entries(raw).some(([key,value])=>!allowed.has(key)||typeof value!=='string'))throw new BadRequestException('Invalid approval filters');
 const {view='mine',objectType,brandId,risk,age,cursor}=raw as Record<string,string>;
 if(!['mine','all'].includes(view)||(objectType&&!/^[A-Za-z][A-Za-z0-9:]{1,70}$/.test(objectType))||
  (brandId&&!/^[A-Za-z0-9_-]{1,128}$/.test(brandId))||(risk&&!/^R[0-4]$/.test(risk))||(age&&!['1','7','30'].includes(age)))
  throw new BadRequestException('Invalid approval filters');
 return {view,objectType,brandId,risk:risk as RiskLevel|undefined,ageDays:age?Number(age):undefined,cursor:parseCursor(cursor)};
}

function pageRows(tx:Prisma.TransactionClient,where:Prisma.ApprovalWhereInput,after:{createdAt:Date;id:string}|null){
 return tx.approval.findMany({where:after?{AND:[where,{OR:[{createdAt:{lt:after.createdAt}},{createdAt:after.createdAt,id:{lt:after.id}}]}]}:where,
  orderBy:[{createdAt:'desc'},{id:'desc'}],take:batchSize,include:{creativeAssetRevision:{select:{createdBy:true,asset:{select:{title:true,createdBy:true,brandId:true}}}}}});
}

export async function approvalInboxPage(tx:Prisma.TransactionClient,actor:VerifiedIdentity,raw:Record<string,unknown>,now=new Date()){
 const q=parseApprovalInboxQuery(raw),organizationId=actor.organizationId;
 const reviewer=await approvalReviewerIn(tx,actor,now);
 const brands=await tx.brand.findMany({where:{organizationId,status:'ACTIVE',...(reviewer.brandScope==='ALL'?{}:{id:{in:reviewer.brandScope}})},select:{id:true,name:true},orderBy:[{name:'asc'},{id:'asc'}]});
 const filter:Prisma.ApprovalWhereInput={organizationId,decision:'PENDING',...(q.objectType?{objectType:q.objectType}:{}),
  ...(q.risk?{riskLevel:q.risk}:{}),...(q.ageDays?{createdAt:{lte:new Date(now.getTime()-q.ageDays*86400000)}}:{})};
 const brandIds=q.brandId?(reviewer.brandScope==='ALL'||reviewer.brandScope.includes(q.brandId)?[q.brandId]:[]):reviewer.brandScope;
 Object.assign(filter,await brandedApprovalsWhere(tx,organizationId,brandIds));
 const choiceScope=reviewer.brandScope==='ALL'?{}:{OR:filter.OR??[]};
 const kinds=await tx.approval.groupBy({by:['objectType'],where:{organizationId,decision:'PENDING',...choiceScope},orderBy:{objectType:'asc'}});
 const items=[];
 let after=q.cursor;
 for(let offset=0;offset<scanLimit;offset+=batchSize){
  const rows=await pageRows(tx,filter,after);
  const campaignIds=rows.filter(a=>campaignObjects.includes(a.objectType)).map(a=>a.objectId);
  const caseIds=rows.filter(a=>a.objectType===COMMUNITY_REVIEW_OBJECT).map(a=>a.objectId);
  const [campaigns,makers,cases,requesters,planAmounts]=await Promise.all([
   tx.campaign.findMany({where:{organizationId,id:{in:campaignIds}},select:{id:true,name:true,brandId:true,status:true}}),
   tx.auditEvent.findMany({where:{organizationId,action:{in:['CAMPAIGN_CREATED','CAMPAIGN_STATUS_CHANGED']},objectType:'Campaign',objectId:{in:campaignIds}},select:{objectId:true,actorType:true,actorId:true,action:true},orderBy:{occurredAt:'asc'}}),
   tx.socialCommunityCase.findMany({where:{organizationId,id:{in:caseIds},status:'PENDING_REVIEW'}}),
   tx.user.findMany({where:{organizationId,id:{in:rows.flatMap(row=>row.requestedBy?[row.requestedBy]:[])}},select:{id:true,name:true}}),
   tx.marketingPlanLine.groupBy({where:{organizationId,campaignId:{in:campaignIds},status:'APPROVED'},by:['campaignId','currency'],_sum:{plannedMinor:true}}),
  ]);
  const referencedBrands=await tx.brand.findMany({where:{organizationId,id:{in:[...campaigns.map(c=>c.brandId),...rows.map(row=>row.creativeAssetRevision?.asset.brandId)].filter((id):id is string=>!!id)}},select:{id:true,name:true}});
  for(const row of rows){
   after=row;
   if(row.objectType===COMMUNITY_REVIEW_OBJECT&&!cases.some(c=>communityReviewMatches(c,row)))continue;
   const campaign=campaigns.find(c=>c.id===row.objectId),creative=row.creativeAssetRevision;
   const steps=Array.isArray(row.requiredSteps)?row.requiredSteps as unknown as ApprovalStep[]:[];
   const votes=Array.isArray(row.stepVotes)?row.stepVotes as unknown as CountedVote[]:[];
   const expired=row.scopeExpiresAt!==null&&row.scopeExpiresAt<=now;
   const permission=row.objectType==='Campaign'?'campaign:approve':row.objectType==='CreativeAssetRevision'?'creative:approve':null;
   const independentlyReviewable=(row.objectType!=='Campaign'||campaign?.status==='APPROVAL_PENDING')&&row.requestedBy!==actor.userId&&
    (row.objectType!=='Campaign'||!campaignReviewerIssue(actor.userId,makers.filter(m=>m.objectId===row.objectId)))&&creative?.createdBy!==actor.userId&&creative?.asset.createdBy!==actor.userId;
   const eligible=!expired&&directObjects.includes(row.objectType)&&approverRoles.has(actor.role.toUpperCase())&&independentlyReviewable&&
    reviewer.permissions.some(p=>permissionDefinition(p).legacy==='DECIDE_APPROVAL');
   const configured=steps.length>0&&!isLegacyApprovalFloor(steps);
   const rerouted=eligible&&configured?await reroutedManagersFor(tx,organizationId,steps,row.requestedBy):{};
   const vote=eligible&&configured?approvalVoteEligibility(steps,votes,row.requestedBy,reviewer,rerouted):null;
   const canVote=eligible&&(configured?vote?.ok===true:permission!==null&&reviewer.permissions.includes(permission));
   if(q.view==='mine'&&!canVote)continue;
   const votesFor=(ruleId:string)=>votes.filter(v=>v.ruleId===ruleId).length;
   const open=openApprovalSteps(steps,votesFor);
   const scope=row.scope as {contract?:{label?:string};budgetMinor?:unknown;budgetCurrency?:unknown}|null;
   const brandId=campaign?.brandId??creative?.asset.brandId??null;
   const amounts=typeof scope?.budgetMinor==='number'&&Number.isSafeInteger(scope.budgetMinor)&&typeof scope.budgetCurrency==='string'&&/^[A-Z]{3}$/.test(scope.budgetCurrency)
    ?[{amountMinor:scope.budgetMinor,currency:scope.budgetCurrency}]
    :row.objectType==='Campaign'?planAmounts.filter(a=>a.campaignId===campaign?.id&&a._sum.plannedMinor!==null).map(a=>({amountMinor:a._sum.plannedMinor!,currency:a.currency})):[];
   items.push({id:row.id,objectType:row.objectType,objectId:row.objectId,riskLevel:row.riskLevel,
    title:campaign?.name??creative?.asset.title??scope?.contract?.label??null,requestedBy:row.requestedBy,
    requesterName:requesters.find(u=>u.id===row.requestedBy)?.name??null,campaignName:campaign?.name??null,
    brandId,brandName:referencedBrands.find(b=>b.id===brandId)?.name??null,amounts,createdAt:row.createdAt,scopeExpiresAt:row.scopeExpiresAt,
    expired,canVote,actingFor:vote?.ok?vote.onBehalfOf??null:null,openLevel:open[0]?(open[0].level??1):null,
    steps:steps.map(s=>({name:s.name,level:s.level??1,votes:votesFor(s.ruleId),required:s.approvals}))});
   if(items.length===pageSize)return{items,brands,objectTypes:kinds.map(k=>k.objectType),nextCursor:cursorFor(row)};
  }
  if(rows.length<batchSize)return{items,brands,objectTypes:kinds.map(k=>k.objectType),nextCursor:null};
 }
 return{items,brands,objectTypes:kinds.map(k=>k.objectType),nextCursor:after?cursorFor(after):null};
}
