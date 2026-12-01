import {ConflictException,ForbiddenException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import {openApprovalSteps,requiredApprovalSteps,isPermissionId,type ApprovalContext,type ApprovalStep} from '@medsol/contracts';
import {lineManagerOf,type OrgPerson,type OrgUnitNode} from './org-structure.js';
import {validateApprovalRuleInput} from './c1-rule-validation.js';

/** Context comes from authoritative persisted metadata, not arbitrary route
 * parameters. Missing context remains unknown rather than being invented. */
export function approvalMetadataContext(raw:unknown):Pick<ApprovalContext,'budgetMinor'|'channel'|'country'|'regulatedClaims'>{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return {};
 const v=raw as Record<string,unknown>;
 return{...(typeof v.budgetMinor==='number'&&Number.isSafeInteger(v.budgetMinor)&&v.budgetMinor>=0?{budgetMinor:v.budgetMinor}:{}),...(typeof v.channel==='string'&&/^[A-Za-z0-9_-]{1,60}$/.test(v.channel)?{channel:v.channel}:{}),...(typeof v.country==='string'&&/^[A-Z]{2}$/.test(v.country)?{country:v.country}:{}),...(typeof v.regulatedClaims==='boolean'?{regulatedClaims:v.regulatedClaims}:{})};
}
export async function snapshotApprovalSteps(tx:Prisma.TransactionClient,organizationId:string,context:ApprovalContext,requesterId?:string){
 const rows=await tx.approvalRuleDefinition.findMany({where:{organizationId,objectType:context.objectType,enabled:true},orderBy:{ruleId:'asc'}});
 const rules=rows.map(r=>validateApprovalRuleInput(r.ruleId,{name:r.name,objectType:r.objectType,enabled:r.enabled,when:r.when,require:r.require}));
 // Existing campaign and creative approvals always require a human even if
 // their risk is below the configured platform floor.
 const steps=requiredApprovalSteps(rules,context);
 if(!steps.length)steps.push({ruleId:'legacy-floor',name:'Independent approval',permission:context.objectType==='CREATIVE'?'creative:approve':'campaign:approve',approvals:1,roleKeys:[]});
 // Line-manager steps are pinned to the requester's manager when the request is made (a later re-org does not reroute it).
 if(steps.some(s=>s.approver==='LINE_MANAGER')){
  const manager=requesterId?await managerFor(tx,organizationId,requesterId):null;
  for(const s of steps)if(s.approver==='LINE_MANAGER')s.managerUserId=manager;
 }
 return steps as unknown as Prisma.InputJsonValue;
}
async function managerFor(tx:Prisma.TransactionClient,organizationId:string,userId:string){
 const [people,units]=await Promise.all([
  tx.user.findMany({where:{organizationId},select:{id:true,managerUserId:true,orgUnitId:true,disabledAt:true},take:5000}),
  tx.orgUnit.findMany({where:{organizationId},select:{id:true,parentId:true,managerUserId:true,status:true},take:2000})]);
 return lineManagerOf(userId,new Map<string,OrgPerson>(people.map(p=>[p.id,p])),new Map<string,OrgUnitNode>(units.map(u=>[u.id,u])));
}
export type CountedVote={approverId:string;ruleId:string;onBehalfOf?:string};
export function countApprovalVote(steps:readonly ApprovalStep[],votes:readonly CountedVote[],requester:string|null,reviewer:{id:string;permissions:readonly string[];roleKey:string|null;actsFor?:readonly string[]}){
 if(!requester||requester===reviewer.id)throw new ForbiddenException('Independent approval reviewer required');
 if(!steps.length||new Set(steps.map(s=>s.ruleId)).size!==steps.length||steps.some(s=>!s.ruleId||!isPermissionId(s.permission)||!Number.isInteger(s.approvals)||s.approvals<1||s.approvals>5||!Array.isArray(s.roleKeys))||new Set(votes.map(v=>v.approverId)).size!==votes.length||votes.some(v=>v.approverId===requester||!steps.some(s=>s.ruleId===v.ruleId)))throw new ConflictException('Invalid approval step evidence');
 if(votes.some(v=>v.approverId===reviewer.id))throw new ForbiddenException('Reviewer already approved this approval');
 const count=(ruleId:string)=>votes.filter(v=>v.ruleId===ruleId).length;
 // A delegate acts only for the named manager and never gains permissions; the requester can never vote (checked above).
 const qualifies=(s:ApprovalStep)=>reviewer.permissions.includes(s.permission)&&(!s.roleKeys.length||(reviewer.roleKey!==null&&s.roleKeys.includes(reviewer.roleKey)))&&
  (s.approver!=='LINE_MANAGER'||!s.managerUserId||s.managerUserId===reviewer.id||(reviewer.actsFor??[]).includes(s.managerUserId));
 if(votes.some(v=>v.onBehalfOf&&v.onBehalfOf===reviewer.id))throw new ForbiddenException('Your delegate already approved this on your behalf');
 const open=openApprovalSteps(steps,count);
 const step=open.find(qualifies);
 if(!step){
  const later=steps.find(s=>count(s.ruleId)<s.approvals&&qualifies(s));
  if(later)throw new ForbiddenException('An earlier approval level must be completed first (level '+(open[0]?.level??1)+')');
  throw new ForbiddenException('No outstanding approval step for this reviewer');
 }
 const onBehalfOf=step.approver==='LINE_MANAGER'&&step.managerUserId&&step.managerUserId!==reviewer.id?step.managerUserId:undefined;
 if(onBehalfOf&&votes.some(v=>v.approverId===onBehalfOf))throw new ForbiddenException('The manager already approved this');
 const next=[...votes,{approverId:reviewer.id,ruleId:step.ruleId,...(onBehalfOf?{onBehalfOf}:{})}];
 return{votes:next,stepId:step.ruleId,complete:steps.every(s=>next.filter(v=>v.ruleId===s.ruleId).length>=s.approvals)};
}
