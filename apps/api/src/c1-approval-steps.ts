import {ConflictException,ForbiddenException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import {openApprovalSteps,requiredApprovalSteps,isPermissionId,type ApprovalContext,type ApprovalStep} from '@medsol/contracts';
import {lineManagerOf,type OrgPerson,type OrgUnitNode} from './org-structure.js';
import {validateApprovalRuleInput} from './c1-rule-validation.js';

/** Context comes from authoritative persisted metadata, not arbitrary route
 * parameters. Missing context remains unknown rather than being invented. */
export function approvalMetadataContext(raw:unknown):Pick<ApprovalContext,'budgetMinor'|'budgetCurrency'|'channel'|'country'|'regulatedClaims'>{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return {};
 const v=raw as Record<string,unknown>;
 return{...(typeof v.currency==='string'&&/^[A-Z]{3}$/.test(v.currency)?{budgetCurrency:v.currency}:{}),...(typeof v.budgetMinor==='number'&&Number.isSafeInteger(v.budgetMinor)&&v.budgetMinor>=0?{budgetMinor:v.budgetMinor}:{}),...(typeof v.channel==='string'&&/^[A-Za-z0-9_-]{1,60}$/.test(v.channel)?{channel:v.channel}:{}),...(typeof v.country==='string'&&/^[A-Z]{2}$/.test(v.country)?{country:v.country}:{}),...(typeof v.regulatedClaims==='boolean'?{regulatedClaims:v.regulatedClaims}:{})};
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
export async function managerFor(tx:Prisma.TransactionClient,organizationId:string,userId:string){
 const [people,units]=await Promise.all([
  tx.user.findMany({where:{organizationId},select:{id:true,managerUserId:true,orgUnitId:true,disabledAt:true},take:5000}),
  tx.orgUnit.findMany({where:{organizationId},select:{id:true,parentId:true,managerUserId:true,status:true},take:2000})]);
 return lineManagerOf(userId,new Map<string,OrgPerson>(people.map(p=>[p.id,p])),new Map<string,OrgUnitNode>(units.map(u=>[u.id,u])));
}
export type CountedVote={approverId:string;ruleId:string;onBehalfOf?:string};
export function countApprovalVote(steps:readonly ApprovalStep[],votes:readonly CountedVote[],requester:string|null,reviewer:{id:string;permissions:readonly string[];roleKey:string|null;actsFor?:readonly string[]},reroutedManagers:Readonly<Record<string,string|null>>={}){
 if(!requester||requester===reviewer.id)throw new ForbiddenException('Independent approval reviewer required');
 if(!steps.length||new Set(steps.map(s=>s.ruleId)).size!==steps.length||steps.some(s=>!s.ruleId||!isPermissionId(s.permission)||!Number.isInteger(s.approvals)||s.approvals<1||s.approvals>5||!Array.isArray(s.roleKeys))||new Set(votes.map(v=>v.approverId)).size!==votes.length||votes.some(v=>v.approverId===requester||!steps.some(s=>s.ruleId===v.ruleId)))throw new ConflictException('Invalid approval step evidence');
 if(votes.some(v=>v.approverId===reviewer.id))throw new ForbiddenException('Reviewer already approved this approval');
 const count=(ruleId:string)=>votes.filter(v=>v.ruleId===ruleId).length;
 // A delegate acts only for the named manager and never gains permissions; the requester can never vote (checked above).
 // A step pinned to a manager who has since been disabled goes to the requester's current line manager (steps stay immutable).
 const managerOf=(s:ApprovalStep)=>Object.hasOwn(reroutedManagers,s.ruleId)?reroutedManagers[s.ruleId]??null:s.managerUserId??null;
 const qualifies=(s:ApprovalStep)=>{const m=managerOf(s);return reviewer.permissions.includes(s.permission)&&(!s.roleKeys.length||(reviewer.roleKey!==null&&s.roleKeys.includes(reviewer.roleKey)))&&
  (s.approver!=='LINE_MANAGER'||!m||m===reviewer.id||(reviewer.actsFor??[]).includes(m));};
 if(votes.some(v=>v.onBehalfOf&&v.onBehalfOf===reviewer.id))throw new ForbiddenException('Your delegate already approved this on your behalf');
 const open=openApprovalSteps(steps,count);
 const step=open.find(qualifies);
 if(!step){
  const later=steps.find(s=>count(s.ruleId)<s.approvals&&qualifies(s));
  if(later)throw new ForbiddenException('An earlier approval level must be completed first (level '+(open[0]?.level??1)+')');
  throw new ForbiddenException('No outstanding approval step for this reviewer');
 }
 const manager=managerOf(step);
 const onBehalfOf=step.approver==='LINE_MANAGER'&&manager&&manager!==reviewer.id?manager:undefined;
 if(onBehalfOf&&votes.some(v=>v.approverId===onBehalfOf))throw new ForbiddenException('The manager already approved this');
 const next=[...votes,{approverId:reviewer.id,ruleId:step.ruleId,...(onBehalfOf?{onBehalfOf}:{})}];
 return{votes:next,stepId:step.ruleId,complete:steps.every(s=>next.filter(v=>v.ruleId===s.ruleId).length>=s.approvals)};
}

/** Current replacements for line-manager steps whose pinned manager is now disabled (requester's current line manager). */
export async function reroutedManagersFor(tx:Prisma.TransactionClient,organizationId:string,steps:readonly ApprovalStep[],requester:string|null){
 const pinned=steps.filter(st=>st.approver==='LINE_MANAGER'&&st.managerUserId);
 if(!pinned.length)return {};
 const active=new Set((await tx.user.findMany({where:{organizationId,id:{in:pinned.map(st=>st.managerUserId!)},disabledAt:null},select:{id:true}})).map(u=>u.id));
 const stale=pinned.filter(st=>!active.has(st.managerUserId!));
 if(!stale.length)return {};
 const next=requester?await managerFor(tx,organizationId,requester):null;
 return Object.fromEntries(stale.map(st=>[st.ruleId,next===st.managerUserId?null:next]));
}
/**
 * R5c (E25/WF22): when a person is disabled, pending steps pinned to them as line manager are counted against the
 * requester's current line manager instead (see reroutedManagersFor). Steps stay immutable; each affected approval is audited.
 */
export async function reroutePinnedSteps(tx:Prisma.TransactionClient,organizationId:string,disabledUserId:string,actorId:string){
 const pending=await tx.approval.findMany({where:{organizationId,decision:'PENDING',requiredSteps:{not:Prisma.AnyNull}},select:{id:true,requestedBy:true,requiredSteps:true},take:1000});
 let moved=0;
 for(const a of pending){
  const steps=Array.isArray(a.requiredSteps)?a.requiredSteps as unknown as ApprovalStep[]:[];
  if(!steps.some(st=>st.approver==='LINE_MANAGER'&&st.managerUserId===disabledUserId))continue;
  const to=await reroutedManagersFor(tx,organizationId,steps,a.requestedBy);
  await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',actorId,action:'APPROVAL_REROUTED',objectType:'Approval',objectId:a.id,correlationId:a.id,
   after:{from:disabledUserId,to:Object.values(to)[0]??null,steps:Object.keys(to)}}});
  moved++;
 }
 return moved;
}
