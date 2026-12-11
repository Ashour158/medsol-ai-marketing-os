import {brandedApprovalsWhere} from './brand-access.js';
import {campaignReviewerIssue} from './campaign-segregation.js';
import {BadRequestException} from '@nestjs/common';
import type {Prisma,RiskLevel} from '@prisma/client';
import {openApprovalSteps,permissionDefinition,type ApprovalStep} from '@medsol/contracts';
import type {VerifiedIdentity} from './oidc-identity.js';
import {approvalReviewerIn,approvalVoteEligibility,floorPermissionOf,isLegacyApprovalFloor,reroutedManagersFor,soleFloorHolderIn,type CountedVote} from './c1-approval-steps.js';
import {COMMUNITY_REVIEW_OBJECT,communityReviewMatches} from './community-review-scope.js';
import {GOVERNED_PREFIX,inboxRule,inboxSubjects,legacyRouteFor,type InboxTypeRule,workspacePath} from './approval-inbox-types.js';
import {hasMarketingPermission} from './marketing-permissions.js';
import {holdsFine} from './effective-permissions.js';

const pageSize=25;
const batchSize=100;
const scanLimit=400;
const campaignObjects=['Campaign','PublicationPlan','EmailSend'];
const approverRoles=new Set(['ADMIN','SUPER_ADMIN','MARKETING_DIRECTOR','CMO']);
/** The reviewer named by an assignment pin or trend review, when the owner restricts the decision to one person. */
function assignedReviewer(rule:InboxTypeRule,scope:unknown){
 if(!rule.assignedReviewer||!scope||typeof scope!=='object')return null;
 const value=(scope as Record<string,unknown>)[rule.assignedReviewer];
 if(typeof value==='string')return value;
 const pinned=value&&typeof value==='object'?(value as {reviewerUserId?:unknown}).reviewerUserId:undefined;
 return typeof pinned==='string'?pinned:null;
}
/**
 * Whether the viewer passes the owning decide path's own gates for this type: its route's role gate,
 * the fine permissions its service checks, brand scope and the assigned reviewer. Maker ≠ checker
 * and configured steps are applied by the caller.
 */
export function ownerGatesAllow(rule:InboxTypeRule|null,actor:VerifiedIdentity,brandScope:'ALL'|readonly string[],scope:unknown){
 if(!rule)return false;
 const legacy=legacyRouteFor(rule);
 if(legacy&&!hasMarketingPermission(actor,legacy))return false;
 if(rule.alsoLegacy?.some(p=>!hasMarketingPermission(actor,p)))return false;
 if(rule.permissions.some(p=>!holdsFine(actor,p)))return false;
 if(rule.allBrands&&brandScope!=='ALL')return false;
 const assigned=assignedReviewer(rule,scope);
 return assigned===null||assigned===actor.userId;
}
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
  const subjects=await inboxSubjects(tx,organizationId,rows);
  const referencedBrands=await tx.brand.findMany({where:{organizationId,id:{in:[...campaigns.map(c=>c.brandId),...rows.map(row=>row.creativeAssetRevision?.asset.brandId)].filter((id):id is string=>!!id)}},select:{id:true,name:true}});
  for(const row of rows){
   after=row;
   if(row.objectType===COMMUNITY_REVIEW_OBJECT&&!cases.some(c=>communityReviewMatches(c,row)))continue;
   const campaign=campaigns.find(c=>c.id===row.objectId),creative=row.creativeAssetRevision,rule=inboxRule(row.objectType);
   const governed=row.objectType.startsWith(GOVERNED_PREFIX);
   const steps=Array.isArray(row.requiredSteps)?row.requiredSteps as unknown as ApprovalStep[]:[];
   const votes=Array.isArray(row.stepVotes)?row.stepVotes as unknown as CountedVote[]:[];
   const expired=row.scopeExpiresAt!==null&&row.scopeExpiresAt<=now;
   const configured=steps.length>0&&!isLegacyApprovalFloor(steps);
   // A requester sees their own approval only when nobody else in the tenant holds its floor permission.
   const selfApproval=configured&&actor.userId===row.requestedBy?(await soleFloorHolderIn(tx,organizationId,floorPermissionOf(steps),actor.userId)).sole:false;
   // Maker ≠ checker: the requester, the record's own makers and, for campaigns and creative, their creators.
   const makersOf=[row.requestedBy,...subjects.makers(row.objectType,row.objectId),creative?.createdBy,creative?.asset.createdBy,
    ...cases.filter(c=>c.id===row.objectId).flatMap(c=>[c.createdBy,c.assignedTo])];
   const independentlyReviewable=(row.objectType!=='Campaign'||campaign?.status==='APPROVAL_PENDING')&&(!governed||!!row.requestedBy)&&(selfApproval||!makersOf.includes(actor.userId))&&
    (row.objectType!=='Campaign'||!campaignReviewerIssue(actor.userId,makers.filter(m=>m.objectId===row.objectId)));
   // Governed owners check fine permissions only; the shared decide path also requires a marketing approver role.
   const eligible=!expired&&!!rule&&independentlyReviewable&&ownerGatesAllow(rule,actor,reviewer.brandScope,row.scope)&&
    (governed||approverRoles.has(actor.role.toUpperCase())&&reviewer.permissions.some(p=>permissionDefinition(p).legacy==='DECIDE_APPROVAL'));
   const rerouted=eligible&&configured?await reroutedManagersFor(tx,organizationId,steps,row.requestedBy):{};
   const vote=eligible&&configured?approvalVoteEligibility(steps,votes,row.requestedBy,reviewer,rerouted,{selfApproval}):null;
   const decidable=eligible&&(configured?vote?.ok===true:governed||rule!.permissions.every(p=>reviewer.permissions.includes(p)));
   const canVote=decidable&&rule!.decideIn==='INBOX';
   const canDecideInWorkspace=decidable&&rule!.decideIn==='WORKSPACE';
   if(q.view==='mine'&&!decidable)continue;
   const votesFor=(ruleId:string)=>votes.filter(v=>v.ruleId===ruleId).length;
   const open=openApprovalSteps(steps,votesFor);
   const scope=row.scope as {contract?:{label?:string};budgetMinor?:unknown;budgetCurrency?:unknown}|null;
   const brandId=campaign?.brandId??creative?.asset.brandId??null;
   const amounts=typeof scope?.budgetMinor==='number'&&Number.isSafeInteger(scope.budgetMinor)&&typeof scope.budgetCurrency==='string'&&/^[A-Z]{3}$/.test(scope.budgetCurrency)
    ?[{amountMinor:scope.budgetMinor,currency:scope.budgetCurrency}]
    :row.objectType==='Campaign'?planAmounts.filter(a=>a.campaignId===campaign?.id&&a._sum.plannedMinor!==null).map(a=>({amountMinor:a._sum.plannedMinor!,currency:a.currency})):[];
   items.push({id:row.id,objectType:row.objectType,objectId:row.objectId,riskLevel:row.riskLevel,
    // The floor is a requirement on the approver, not a step: the screen shows what authority it takes.
    floorPermission:floorPermissionOf(steps),
    title:campaign?.name??creative?.asset.title??subjects.title(row.objectType,row.objectId)??scope?.contract?.label??null,requestedBy:row.requestedBy,
    requesterName:requesters.find(u=>u.id===row.requestedBy)?.name??null,campaignName:campaign?.name??null,
    brandId,brandName:referencedBrands.find(b=>b.id===brandId)?.name??null,amounts,createdAt:row.createdAt,scopeExpiresAt:row.scopeExpiresAt,
    expired,canVote,canDecideInWorkspace,decideIn:rule?.decideIn??'WORKSPACE',workspacePath:workspacePath(row.objectType),actingFor:vote?.ok?vote.onBehalfOf??null:null,openLevel:open[0]?(open[0].level??1):null,
    steps:steps.map(s=>({name:s.name,level:s.level??1,votes:votesFor(s.ruleId),required:s.approvals}))});
   if(items.length===pageSize)return{items,brands,objectTypes:kinds.map(k=>k.objectType),nextCursor:cursorFor(row)};
  }
  if(rows.length<batchSize)return{items,brands,objectTypes:kinds.map(k=>k.objectType),nextCursor:null};
 }
 return{items,brands,objectTypes:kinds.map(k=>k.objectType),nextCursor:after?cursorFor(after):null};
}
