import {ConflictException,ForbiddenException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import {openApprovalSteps,requiredApprovalSteps,isPermissionId,legacyRoleTemplate,type ApprovalContext,type ApprovalStep} from '@medsol/contracts';
import {actingFor,approvingManagerOf,type OrgPerson,type OrgUnitNode} from './org-structure.js';
import {assignedRole,projectFinePermissions} from './effective-permissions.js';
import {resolveEffectivePermissions} from './effective-permissions.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {validateApprovalRuleInput} from './c1-rule-validation.js';

/** Context comes from authoritative persisted metadata, not arbitrary route
 * parameters. Missing context remains unknown rather than being invented. */
export function approvalMetadataContext(raw:unknown):Pick<ApprovalContext,'budgetMinor'|'budgetCurrency'|'channel'|'country'|'regulatedClaims'>{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return {};
 const v=raw as Record<string,unknown>;
 return{...(typeof v.currency==='string'&&/^[A-Z]{3}$/.test(v.currency)?{budgetCurrency:v.currency}:{}),...(typeof v.budgetMinor==='number'&&Number.isSafeInteger(v.budgetMinor)&&v.budgetMinor>=0?{budgetMinor:v.budgetMinor}:{}),...(typeof v.channel==='string'&&/^[A-Za-z0-9_-]{1,60}$/.test(v.channel)?{channel:v.channel}:{}),...(typeof v.country==='string'&&/^[A-Z]{2}$/.test(v.country)?{country:v.country}:{}),...(typeof v.regulatedClaims==='boolean'?{regulatedClaims:v.regulatedClaims}:{})};
}
export async function snapshotApprovalSteps(tx:Prisma.TransactionClient,organizationId:string,context:ApprovalContext,requesterId?:string,configuredOnly=false){
 const rows=await tx.approvalRuleDefinition.findMany({where:{organizationId,objectType:context.objectType,enabled:true},orderBy:{ruleId:'asc'}});
 const rules=rows.map(r=>validateApprovalRuleInput(r.ruleId,{name:r.name,objectType:r.objectType,enabled:r.enabled,when:r.when,require:r.require}));
 // Existing campaign and creative approvals always require a human even if
 // their risk is below the configured platform floor.
 const steps=requiredApprovalSteps(rules,context).filter(step=>!configuredOnly||step.ruleId!=='platform-floor');
 if(!configuredOnly&&!steps.length)steps.push({ruleId:'legacy-floor',name:'Independent approval',permission:context.objectType==='CREATIVE'?'creative:approve':'campaign:approve',approvals:1,roleKeys:[]});
 // Line-manager steps are pinned to the requester's manager when the request is made (a later re-org does not reroute it).
 if(steps.some(s=>s.approver==='LINE_MANAGER')){
  for(const s of steps)if(s.approver==='LINE_MANAGER')s.managerUserId=requesterId?await managerFor(tx,organizationId,requesterId,s.permission):null;
 }
 return steps as unknown as Prisma.InputJsonValue;
}
/** Same authority test as voting: an approver base role, the step's permission, company-wide scope and an active sign-in. */
const APPROVER_ROLES=new Set(['ADMIN','SUPER_ADMIN','MARKETING_DIRECTOR','CMO']);
export async function managerFor(tx:Prisma.TransactionClient,organizationId:string,userId:string,permission?:string){
 const [people,units]=await Promise.all([
  tx.user.findMany({where:{organizationId},select:{id:true,managerUserId:true,orgUnitId:true,disabledAt:true,role:true,templateKey:true,tenantRoleDefinitionId:true,tenantRole:true,brandIds:true,oidcSubject:true},take:5000}),
  tx.orgUnit.findMany({where:{organizationId},select:{id:true,parentId:true,managerUserId:true,status:true},take:2000})]);
 const byId=new Map(people.map(p=>[p.id,p]));
 const canApprove=(id:string)=>{const u=byId.get(id);if(!u||u.disabledAt||!u.oidcSubject||u.brandIds!==null||!APPROVER_ROLES.has(u.role.toUpperCase()))return false;
  return !permission||(projectFinePermissions(u,assignedRole(u)) as readonly string[]).includes(permission);};
 return approvingManagerOf(userId,new Map<string,OrgPerson>(people.map(p=>[p.id,p])),new Map<string,OrgUnitNode>(units.map(u=>[u.id,u])),canApprove);
}
export type CountedVote={approverId:string;ruleId:string;onBehalfOf?:string};
export type ApprovalReviewer={id:string;permissions:readonly string[];roleKey:string|null;actsFor?:readonly string[]};
const denied=(reason:string,invalid=false)=>({ok:false as const,reason,invalid});
export const isLegacyApprovalFloor=(steps:readonly ApprovalStep[])=>steps.length===1&&
 ['platform-floor','legacy-floor'].includes(steps[0]!.ruleId)&&steps[0]!.approvals===1;
export function approvalVoteEligibility(steps:readonly ApprovalStep[],votes:readonly CountedVote[],requester:string|null,reviewer:ApprovalReviewer,reroutedManagers:Readonly<Record<string,string|null>>={}){
 if(!requester||requester===reviewer.id)return denied('Independent approval reviewer required');
 if(!steps.length||new Set(steps.map(s=>s.ruleId)).size!==steps.length||steps.some(s=>!s.ruleId||!isPermissionId(s.permission)||!Number.isInteger(s.approvals)||s.approvals<1||s.approvals>5||!Array.isArray(s.roleKeys))||new Set(votes.map(v=>v.approverId)).size!==votes.length||votes.some(v=>v.approverId===requester||!steps.some(s=>s.ruleId===v.ruleId)))return denied('Invalid approval step evidence',true);
 if(votes.some(v=>v.approverId===reviewer.id))return denied('Reviewer already approved this approval');
 const count=(ruleId:string)=>votes.filter(v=>v.ruleId===ruleId).length;
 // A delegate acts only for the named manager and never gains permissions; the requester can never vote (checked above).
 // A step pinned to a manager who has since been disabled goes to the requester's current line manager (steps stay immutable).
 const managerOf=(s:ApprovalStep)=>Object.hasOwn(reroutedManagers,s.ruleId)?reroutedManagers[s.ruleId]??null:s.managerUserId??null;
 const qualifies=(s:ApprovalStep)=>{const m=managerOf(s);return reviewer.permissions.includes(s.permission)&&(!s.roleKeys.length||(reviewer.roleKey!==null&&s.roleKeys.includes(reviewer.roleKey)))&&
  (s.approver!=='LINE_MANAGER'||!m||m===reviewer.id||m!==requester&&(reviewer.actsFor??[]).includes(m));};
 if(votes.some(v=>v.onBehalfOf&&v.onBehalfOf===reviewer.id))return denied('Your delegate already approved this on your behalf');
 const open=openApprovalSteps(steps,count);
 const step=open.find(qualifies);
 if(!step){
  const later=steps.find(s=>count(s.ruleId)<s.approvals&&qualifies(s));
  if(later)return denied('An earlier approval level must be completed first (level '+(open[0]?.level??1)+')');
  return denied('No outstanding approval step for this reviewer');
 }
 const manager=managerOf(step);
 const onBehalfOf=step.approver==='LINE_MANAGER'&&manager&&manager!==reviewer.id?manager:undefined;
 if(onBehalfOf&&votes.some(v=>v.approverId===onBehalfOf||v.onBehalfOf===onBehalfOf))return denied('The manager already approved this');
 const next=[...votes,{approverId:reviewer.id,ruleId:step.ruleId,...(onBehalfOf?{onBehalfOf}:{})}];
 return{ok:true as const,votes:next,stepId:step.ruleId,level:step.level??1,onBehalfOf,complete:steps.every(s=>next.filter(v=>v.ruleId===s.ruleId).length>=s.approvals)};
}

export function countApprovalVote(...input:Parameters<typeof approvalVoteEligibility>){
 const result=approvalVoteEligibility(...input);
 if(!result.ok){
  if(result.invalid)throw new ConflictException(result.reason);
  throw new ForbiddenException(result.reason);
 }
 return {votes:result.votes,stepId:result.stepId,complete:result.complete};
}
export async function approvalReviewerIn(tx:Prisma.TransactionClient,actor:VerifiedIdentity,now=new Date()){
 const effective=await resolveEffectivePermissions(tx,actor);
 const delegations=await tx.approvalDelegation.findMany({where:{organizationId:actor.organizationId,delegateUserId:actor.userId,
  status:'ACTIVE',startsAt:{lte:now},endsAt:{gt:now}},select:{delegatorUserId:true,delegateUserId:true,startsAt:true,endsAt:true,status:true}});
 return {id:actor.userId,permissions:effective.permissions,roleKey:effective.roleKey??legacyRoleTemplate(effective.role).key,
  actsFor:actingFor(delegations,actor.userId,now),brandScope:effective.brandScope};
}

/** Current replacements for line-manager steps whose pinned manager is now disabled (requester's current line manager). */
export async function reroutedManagersFor(tx:Prisma.TransactionClient,organizationId:string,steps:readonly ApprovalStep[],requester:string|null){
 const pinned=steps.filter(st=>st.approver==='LINE_MANAGER'&&st.managerUserId);
 if(!pinned.length)return {};
 const active=new Set((await tx.user.findMany({where:{organizationId,id:{in:pinned.map(st=>st.managerUserId!)},disabledAt:null},select:{id:true}})).map(u=>u.id));
 const stale=pinned.filter(st=>!active.has(st.managerUserId!));
 if(!stale.length)return {};
 const out:Record<string,string|null>={};
 for(const st of stale){const next=requester?await managerFor(tx,organizationId,requester,st.permission):null;out[st.ruleId]=next===st.managerUserId?null:next;}
 return out;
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
