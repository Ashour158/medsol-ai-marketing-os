import {ConflictException,ForbiddenException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import {requiredApprovalSteps,isPermissionId,type ApprovalContext,type ApprovalStep} from '@medsol/contracts';
import {validateApprovalRuleInput} from './c1-rule-validation.js';

/** Context comes from authoritative persisted metadata, not arbitrary route
 * parameters. Missing context remains unknown rather than being invented. */
export function approvalMetadataContext(raw:unknown):Pick<ApprovalContext,'budgetMinor'|'channel'|'country'|'regulatedClaims'>{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return {};
 const v=raw as Record<string,unknown>;
 return{...(typeof v.budgetMinor==='number'&&Number.isSafeInteger(v.budgetMinor)&&v.budgetMinor>=0?{budgetMinor:v.budgetMinor}:{}),...(typeof v.channel==='string'&&/^[A-Za-z0-9_-]{1,60}$/.test(v.channel)?{channel:v.channel}:{}),...(typeof v.country==='string'&&/^[A-Z]{2}$/.test(v.country)?{country:v.country}:{}),...(typeof v.regulatedClaims==='boolean'?{regulatedClaims:v.regulatedClaims}:{})};
}
export async function snapshotApprovalSteps(tx:Prisma.TransactionClient,organizationId:string,context:ApprovalContext){
 const rows=await tx.approvalRuleDefinition.findMany({where:{organizationId,objectType:context.objectType,enabled:true},orderBy:{ruleId:'asc'}});
 const rules=rows.map(r=>validateApprovalRuleInput(r.ruleId,{name:r.name,objectType:r.objectType,enabled:r.enabled,when:r.when,require:r.require}));
 // Existing campaign and creative approvals always require a human even if
 // their risk is below the configured platform floor.
 const steps=requiredApprovalSteps(rules,context);
 if(!steps.length)steps.push({ruleId:'legacy-floor',name:'Independent approval',permission:context.objectType==='CREATIVE'?'creative:approve':'campaign:approve',approvals:1,roleKeys:[]});
 return steps as unknown as Prisma.InputJsonValue;
}
export type CountedVote={approverId:string;ruleId:string};
export function countApprovalVote(steps:readonly ApprovalStep[],votes:readonly CountedVote[],requester:string|null,reviewer:{id:string;permissions:readonly string[];roleKey:string|null}){
 if(!requester||requester===reviewer.id)throw new ForbiddenException('Independent approval reviewer required');
 if(!steps.length||new Set(steps.map(s=>s.ruleId)).size!==steps.length||steps.some(s=>!s.ruleId||!isPermissionId(s.permission)||!Number.isInteger(s.approvals)||s.approvals<1||s.approvals>5||!Array.isArray(s.roleKeys))||new Set(votes.map(v=>v.approverId)).size!==votes.length||votes.some(v=>v.approverId===requester||!steps.some(s=>s.ruleId===v.ruleId)))throw new ConflictException('Invalid approval step evidence');
 if(votes.some(v=>v.approverId===reviewer.id))throw new ForbiddenException('Reviewer already approved this approval');
 const step=steps.find(s=>reviewer.permissions.includes(s.permission)&&(!s.roleKeys.length||(reviewer.roleKey!==null&&s.roleKeys.includes(reviewer.roleKey)))&&votes.filter(v=>v.ruleId===s.ruleId).length<s.approvals);
 if(!step)throw new ForbiddenException('No outstanding approval step for this reviewer');
 const next=[...votes,{approverId:reviewer.id,ruleId:step.ruleId}];
 return{votes:next,stepId:step.ruleId,complete:steps.every(s=>next.filter(v=>v.ruleId===s.ruleId).length>=s.approvals)};
}
