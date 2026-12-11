import {BadRequestException,ConflictException,ForbiddenException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import {floorRequirementOf,openApprovalSteps,requiredApprovalSteps,isPermissionId,legacyRoleTemplate,votableSteps,type ApprovalContext,type ApprovalRule,type ApprovalStep,type PermissionId} from '@medsol/contracts';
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
 // configuredOnly means "only gate when a tenant rule matched", not "drop the platform floor": when a rule
 // matched, the floor still applies beside it, so a weak rule cannot lower the minimum.
 const resolved=requiredApprovalSteps(rules,context);
 const steps=configuredOnly&&!resolved.some(step=>step.ruleId!=='platform-floor')?[]:resolved;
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
export type CountedVote={approverId:string;ruleId:string;onBehalfOf?:string;selfApproved?:true};
export type ApprovalReviewer={id:string;permissions:readonly string[];roleKey:string|null;actsFor?:readonly string[]};
const denied=(reason:string,invalid=false)=>({ok:false as const,reason,invalid});
export const isLegacyApprovalFloor=(steps:readonly ApprovalStep[])=>steps.length===1&&
 ['platform-floor','legacy-floor'].includes(steps[0]!.ruleId)&&steps[0]!.approvals===1;
export type VoteOptions={
 /** Set only when the reviewer is the requester and nobody else in the tenant holds the floor permission. */
 selfApproval?:boolean;
};
export function approvalVoteEligibility(steps:readonly ApprovalStep[],votes:readonly CountedVote[],requester:string|null,reviewer:ApprovalReviewer,reroutedManagers:Readonly<Record<string,string|null>>={},options:VoteOptions={}){
 if(!requester)return denied('Independent approval reviewer required');
 const self=reviewer.id===requester;
 // Separation of duties, with one exception: a tenant where nobody else holds the floor permission would
 // otherwise deadlock. The vote is recorded as self-approved so the history shows who approved their own work.
 if(self&&!options.selfApproval)return denied('Independent approval reviewer required');
 if(!steps.length||new Set(steps.map(s=>s.ruleId)).size!==steps.length||steps.some(s=>!s.ruleId||!isPermissionId(s.permission)||!Number.isInteger(s.approvals)||s.approvals<1||s.approvals>5||!Array.isArray(s.roleKeys))||new Set(votes.map(v=>v.approverId)).size!==votes.length||votes.some(v=>v.approverId===requester&&!v.selfApproved||!steps.some(s=>s.ruleId===v.ruleId)))return denied('Invalid approval step evidence',true);
 // One vote per person per approval, self-approval included.
 if(votes.some(v=>v.approverId===reviewer.id))return denied('Reviewer already approved this approval');
 const count=(ruleId:string)=>votes.filter(v=>v.ruleId===ruleId).length;
 // A delegate acts only for the named manager and never gains permissions; the requester can never vote (checked above).
 // A step pinned to a manager who has since been disabled goes to the requester's current line manager (steps stay immutable).
 const managerOf=(s:ApprovalStep)=>Object.hasOwn(reroutedManagers,s.ruleId)?reroutedManagers[s.ruleId]??null:s.managerUserId??null;
 const qualifies=(s:ApprovalStep)=>{const m=managerOf(s);return reviewer.permissions.includes(s.permission)&&(!s.roleKeys.length||(reviewer.roleKey!==null&&s.roleKeys.includes(reviewer.roleKey)))&&
  (s.approver!=='LINE_MANAGER'||!m||m===reviewer.id||m!==requester&&(reviewer.actsFor??[]).includes(m));};
 if(votes.some(v=>v.onBehalfOf&&v.onBehalfOf===reviewer.id))return denied('Your delegate already approved this on your behalf');
 // The floor is a requirement on the voter, not a step to vote: every approver must hold it, and their
 // vote satisfies it. It never competes for the voter's single vote, so a voter entitled at two levels can
 // still take the level that is open.
 const floor=floorRequirementOf(steps);
 if(floor&&!reviewer.permissions.includes(floor.permission))
  return denied('Approving this needs the '+floor.permission+' permission');
 const pending=(s:ApprovalStep)=>count(s.ruleId)<s.approvals;
 const open=openApprovalSteps(steps,count);
 // One action settles every step this reviewer qualifies for among the steps open at this level: the floor
 // is a permission requirement rather than a headcount one, so a qualified voter takes every open step they
 // hold rather than one of them.
 const targets=open.filter(qualifies);
 if(!targets.length){
  const later=steps.find(s=>pending(s)&&qualifies(s));
  if(later)return denied('An earlier approval level must be completed first (level '+(open[0]?.level??1)+')');
  return denied('No outstanding approval step for this reviewer');
 }
 const onBehalfFor=(s:ApprovalStep)=>{const m=managerOf(s);return s.approver==='LINE_MANAGER'&&m&&m!==reviewer.id?m:undefined;};
 for(const s of targets){const ob=onBehalfFor(s);if(ob&&votes.some(v=>v.approverId===ob||v.onBehalfOf===ob))return denied('The manager already approved this');}
 const next=[...votes,...targets.map(s=>{const ob=onBehalfFor(s);return{approverId:reviewer.id,ruleId:s.ruleId,...(ob?{onBehalfOf:ob}:{}),...(self?{selfApproved:true as const}:{})};})];
 return{ok:true as const,votes:next,stepIds:targets.map(s=>s.ruleId),stepId:targets[0]!.ruleId,level:targets[0]!.level??1,onBehalfOf:onBehalfFor(targets[0]!),selfApproved:self,
  complete:votableSteps(steps).every(s=>next.filter(v=>v.ruleId===s.ruleId).length>=s.approvals)};
}

/** The floor step's permission, which is the authority this approval's separation of duties protects. */
export const floorPermissionOf=(steps:readonly ApprovalStep[]):PermissionId|null=>{
 const floor=floorRequirementOf(steps)??steps.find(s=>s.ruleId==='platform-floor')??null;
 return floor&&isPermissionId(floor.permission)?floor.permission:null;
};
/**
 * True only when the requester is the single active company-wide holder of this approval's floor permission.
 * Company-wide matters: a holder scoped to one brand cannot approve another brand's work, so they do not count
 * as cover for this request. Disabled users and users without an OIDC subject cannot approve anything.
 */
const roleKeyOf=(u:{role:string;templateKey?:string|null;tenantRole?:{key?:string}|null}):string|null=>u.tenantRole?.key??u.templateKey??legacyRoleTemplate(u.role).key??null;
/**
 * Distinct company-wide holders of a rule's required authority, projected exactly as the vote projects it.
 * Brand-scoped users do not count: they cannot approve another brand's work, so counting them would let a
 * tenant save a rule that looks satisfiable and can never complete.
 */
export async function ruleApproverHoldersIn(tx:Prisma.TransactionClient,organizationId:string,requirement:{permission:PermissionId;roleKeys?:readonly string[]}){
 const users=await tx.user.findMany({where:{organizationId,disabledAt:null,oidcSubject:{not:null}},include:{tenantRole:true},take:5000});
 const keys=requirement.roleKeys??[];
 return users.filter(u=>u.brandIds===null&&(projectFinePermissions(u,assignedRole(u)) as readonly string[]).includes(requirement.permission)&&
  (!keys.length||keys.includes(roleKeyOf(u)??''))).map(u=>u.id);
}
/**
 * Refused at the point of configuration, where the mistake is made. A rule that asks for more distinct
 * approvers than the tenant has holders of its permission can never complete; refusing the save says so in
 * numbers, and the author either adds a holder or writes a rule they can meet.
 *
 * ONLY CALLER TODAY: TenantRolePolicyService.saveRule, inside its transaction, before the write. That is the
 * single save path for approval rules. Any future path that writes ApprovalRuleDefinition directly (pack
 * import, seeding, a migration, a bulk admin endpoint) MUST call this too, or it becomes a way to configure
 * a rule nobody can satisfy and the deadlock comes back at approval time where it is invisible.
 */
export async function assertRuleSatisfiable(tx:Prisma.TransactionClient,organizationId:string,rule:Pick<ApprovalRule,'require'>){
 const holders=await ruleApproverHoldersIn(tx,organizationId,rule.require);
 const need=rule.require.approvals,have=holders.length;
 if(need<=have)return;
 const who=have===0?'nobody holds':have===1?'1 person holds':have+' people hold';
 throw new BadRequestException('This rule needs '+need+' approvers and '+who+' '+rule.require.permission+
  ' in this workspace. Add another holder, or set the rule to '+have+' or fewer approvers.');
}
export async function soleFloorHolderIn(tx:Prisma.TransactionClient,organizationId:string,permission:PermissionId|null,requesterId:string|null){
 if(!permission||!requesterId)return{sole:false,holders:0};
 const users=await tx.user.findMany({where:{organizationId,disabledAt:null,oidcSubject:{not:null}},include:{tenantRole:true},take:5000});
 const holders=users.filter(u=>u.brandIds===null&&(projectFinePermissions(u,assignedRole(u)) as readonly string[]).includes(permission)).map(u=>u.id);
 return{sole:holders.length===1&&holders[0]===requesterId,holders:holders.length};
};

export function countApprovalVote(...input:Parameters<typeof approvalVoteEligibility>){
 const result=approvalVoteEligibility(...input);
 if(!result.ok){
  if(result.invalid)throw new ConflictException(result.reason);
  throw new ForbiddenException(result.reason);
 }
 return {votes:result.votes,stepId:result.stepId,stepIds:result.stepIds,selfApproved:result.selfApproved,complete:result.complete};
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
