import {createHash,randomUUID} from 'node:crypto';
import {ConflictException,ForbiddenException} from '@nestjs/common';
import type {Approval,Prisma} from '@prisma/client';
import {type ApprovalContext,type ApprovalStep} from '@medsol/contracts';
import {approvalReviewerIn,countApprovalVote,floorPermissionOf,reroutedManagersFor,snapshotApprovalSteps,soleFloorHolderIn,type CountedVote} from './c1-approval-steps.js';
import {requireApprovalBrand} from './brand-access.js';
import {approvalExpiryIn} from './campaign-phase.js';

export const CONFIGURED_GATE_TYPES=['PublicationPlan','EmailSend','CustomMomentPlan'] as const;
const hash=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');

/** A budget is comparable only when every authoritative row is in one currency. */
export function comparableBudget(rows:readonly {currency:string;plannedMinor:number}[]):Pick<ApprovalContext,'budgetCurrency'|'budgetMinor'>{
 if(!rows.length||!rows.every(row=>row.currency===rows[0]!.currency&&Number.isSafeInteger(row.plannedMinor)&&row.plannedMinor>=0))return{};
 const value=rows.reduce((sum,row)=>sum+row.plannedMinor,0);
 return Number.isSafeInteger(value)?{budgetCurrency:rows[0]!.currency,budgetMinor:value}:{};
}
export async function campaignApprovalBudget(tx:Prisma.TransactionClient,organizationId:string,campaignId:string){
 const rows=await tx.marketingPlanLine.findMany({where:{organizationId,campaignId,status:'APPROVED'},select:{currency:true,plannedMinor:true}});
 return comparableBudget(rows);
}

/** Create an exact proposal only when tenant rules match. Replay cannot substitute evidence or the requesting actor. */
export async function requestConfiguredGate(tx:Prisma.TransactionClient,p:{organizationId:string;requestedBy:string;
 objectType:typeof CONFIGURED_GATE_TYPES[number];objectId:string;key:string;context:ApprovalContext;evidence:unknown;subjectVersion?:number;resume?:Prisma.InputJsonObject}){
 const digest=hash([p.objectId,p.requestedBy,p.context,p.evidence]);
 const id='policy-'+hash([p.organizationId,p.objectType,p.key]);
 const existing=await tx.approval.findFirst({where:{organizationId:p.organizationId,id,objectType:p.objectType}});
 if(existing){
  if(existing.scopeDigest!==digest)throw new ConflictException('Approval scope changed; submit a new request');
  if(existing.scopeExpiresAt&&existing.scopeExpiresAt<=new Date())throw new ConflictException('Approval expired; submit a new request');
  if(existing.decision==='REJECTED')throw new ConflictException('Independent approval was declined; revise and submit a new request');
  return existing.decision==='APPROVED'?null:existing.id;
 }
 const steps=await snapshotApprovalSteps(tx,p.organizationId,p.context,p.requestedBy,true);
 if(!Array.isArray(steps)||!steps.length)return null;
 await tx.approval.create({data:{id,organizationId:p.organizationId,objectType:p.objectType,objectId:p.objectId,
  requestedBy:p.requestedBy,requiredAuthority:'HUMAN_MARKETING_AUTHORITY',riskLevel:p.context.risk,requiredSteps:steps,
  scopeDigest:digest,scopeExpiresAt:await approvalExpiryIn(tx,p.organizationId),scope:{...p.context,...(p.resume?{resume:p.resume}:{}),...(p.subjectVersion===undefined?{}:{subjectVersion:p.subjectVersion}),externalEffectsAuthorized:false}}});
 await tx.auditEvent.create({data:{organizationId:p.organizationId,actorType:'HUMAN',actorId:p.requestedBy,
  action:'CONFIGURED_APPROVAL_REQUESTED',objectType:p.objectType,objectId:p.objectId,correlationId:id,after:{approvalId:id,scopeDigest:digest}}});
 return id;
}

/** The generic and owner-specific decision paths share the same persisted vote rules. */
export async function recordConfiguredVote(tx:Prisma.TransactionClient,a:Approval,reviewer:{id:string;email:string;role:string;oidcSubject:string|null},decision:string,correlationId:string=randomUUID()){
 if(a.requiredSteps===null)return true;
 if(!reviewer.oidcSubject)throw new ForbiddenException('Verified independent approval reviewer required');
 if(!Array.isArray(a.requiredSteps)||!a.requiredSteps.length||a.stepVotes!==null&&!Array.isArray(a.stepVotes))throw new ConflictException('Invalid persisted approval steps');
 if(a.scopeExpiresAt&&a.scopeExpiresAt<=new Date())throw new ConflictException('Approval request has expired');
 const steps=a.requiredSteps as unknown as ApprovalStep[];
 const identity={organizationId:a.organizationId,userId:reviewer.id,email:reviewer.email,role:reviewer.role,subject:reviewer.oidcSubject};
 const voter=await approvalReviewerIn(tx,identity);
 await requireApprovalBrand(tx,a.organizationId,a.id,voter.brandScope);
 const selfApproval=reviewer.id===a.requestedBy?(await soleFloorHolderIn(tx,a.organizationId,floorPermissionOf(steps),a.requestedBy)).sole:false;
 const vote=countApprovalVote(steps,(a.stepVotes??[]) as unknown as CountedVote[],a.requestedBy,voter,
  await reroutedManagersFor(tx,a.organizationId,steps,a.requestedBy),{selfApproval});
 if(decision==='APPROVED'){
  await tx.approval.update({where:{id:a.id},data:{stepVotes:vote.votes as unknown as Prisma.InputJsonValue}});
  for(const ruleId of vote.stepIds)await tx.auditEvent.create({data:{organizationId:a.organizationId,actorType:'HUMAN',actorId:reviewer.id,action:'APPROVAL_STEP_VOTED',
   objectType:a.objectType,objectId:a.objectId,correlationId,after:{approvalId:a.id,ruleId,complete:vote.complete,selfApproved:vote.selfApproved}}});
 }
 return decision!=='APPROVED'||vote.complete;
}
