import {reroutePinnedSteps,assertRuleSatisfiable} from './c1-approval-steps.js';
import {flagStrandedApprovalsIn} from './stranded-approvals.js';
import {effectiveSettingsInTransaction} from './settings.service.js';
import {assertSeatAvailableIn} from './y2-seat-entitlement.js'; // Close-out Y2
import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import {ROLE_TEMPLATES,validateRolePermissions,permissionDefinition,isPermissionId,hasUnsafeTextCharacters} from '@medsol/contracts';
import {resolveEffectivePermissions,projectFinePermissions,assignedRole,verifiedSessionCreatedAt} from './effective-permissions.js';
import {revokeUserSessionsInTransaction} from './auth-session.service.js';
import {assertNoLockout,assertSelfProtection,assertFreshGrant} from './c1-access-guards.js';
import {validateApprovalRuleInput} from './c1-rule-validation.js';
import {randomUUID} from 'node:crypto';
import {PrismaService,withSerializableRetry} from './prisma.service.js';
import {hasMarketingPermission,isMarketingPermission,type MarketingPermission} from './marketing-permissions.js';
import type {VerifiedIdentity} from './oidc-identity.js';

type RoleInput={key?:unknown;name?:unknown;permissions?:unknown};
const identifier=(v:unknown,name:string,max=128):string=>{
 if(typeof v!=='string'||v.length>max||!/^[A-Za-z0-9_-]{1,128}$/.test(v))
  throw new BadRequestException('Invalid '+name);
 return v;
};
const rolePermissions=(value:unknown):MarketingPermission[]=>{
 if(!Array.isArray(value)||value.length===0||value.length>12||
    !value.every(isMarketingPermission)||new Set(value).size!==value.length)
  throw new BadRequestException('Known, distinct role permissions required');
 return value;
};
/** Same restrictive IAM check, reusable inside an already tenant-scoped transaction. */
/** security.invitationExpiryDays (default 14): a pending invitation older than this no longer binds at first sign-in. */
export async function invitationExpiryDaysIn(tx:Prisma.TransactionClient,organizationId:string){
 const v=Number((await effectiveSettingsInTransaction(tx,organizationId))['security.invitationExpiryDays']??14);
 return Number.isInteger(v)&&v>=1&&v<=90?v:14;
}
export async function assertActorPermissionInTenantTransaction(tx:Prisma.TransactionClient,actor:VerifiedIdentity,permission:MarketingPermission,operation?:"createCampaignObjective"):Promise<void>{
 if(!hasMarketingPermission(actor,permission))
  throw new ForbiddenException('Marketing permission denied: '+permission);
 // Recheck current User state on every authorized API call rather than
 // trusting a stale role in an otherwise valid JWT/session.
 const user=await tx.user.findFirst({where:{id:actor.userId,organizationId:actor.organizationId,
  disabledAt:null,oidcSubject:actor.subject},select:{
   role:true,tenantRoleDefinitionId:true,templateKey:true}});
 if(!user||user.role.toUpperCase()!==actor.role.toUpperCase())
  throw new ForbiddenException('OIDC user permissions changed or disabled');
 if(!user.tenantRoleDefinitionId){
  if(process.env.MARKETING_REQUIRE_TENANT_ROLE==='true'&&
     !user.templateKey&&!['ADMIN','SUPER_ADMIN'].includes(user.role.toUpperCase()))
   throw new ForbiddenException('Explicit tenant role assignment required');
  // WF04. The built-in manager can plan campaigns without controlling budget allocations.
  // This exception is confined to creating a standalone objective. Custom roles follow their stored grants below.
  if(operation==="createCampaignObjective"&&permission==="MANAGE_OBJECTIVE"&&
     user.templateKey==="marketing-manager"&&user.role.toUpperCase()==="MARKETING_MANAGER"&&
     projectFinePermissions(actor,assignedRole(user)).includes("campaign:edit"))return;
  if(user.templateKey&&!projectFinePermissions(actor,assignedRole(user)).some(p=>permissionDefinition(p).legacy===permission))throw new ForbiddenException('Tenant role policy denies: '+permission);
  return;
 }
 const role=await tx.tenantRoleDefinition.findFirst({where:{id:user.tenantRoleDefinitionId,
  organizationId:actor.organizationId,status:'ACTIVE'},select:{permissions:true}});
 if(!role||!Array.isArray(role.permissions)||!(role.permissions.every(isMarketingPermission)?role.permissions.includes(permission):role.permissions.every(isPermissionId)&&validateRolePermissions(role.permissions).ok&&role.permissions.some(p=>permissionDefinition(p).legacy===permission)))
  throw new ForbiddenException('Tenant role policy denies: '+permission);
}

/** Owns restrictive custom roles. User remains the only OIDC subject and
 *  existing static User.role remains an unbreakable permission ceiling.
 *  Requires trusted OIDC identity; never trusts role/tenant from HTTP body.
 */
@Injectable()
export class TenantRolePolicyService{
 constructor(private readonly db:PrismaService){}
 private transaction<T>(organizationId:string,work:(tx:Prisma.TransactionClient)=>Promise<T>):Promise<T>{
  identifier(organizationId,'organization');
  return withSerializableRetry(()=>this.db.$transaction(async tx=>{
   await tx.$queryRaw`SELECT set_config('app.marketing_tenant_id', ${organizationId}, true)`;
   return work(tx);
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable}));
 }
 private async assertAdmin(tx:Prisma.TransactionClient,actor:VerifiedIdentity){
  await this.assertFine(tx,actor,'roles:manage');
  const actual=await tx.user.findFirst({where:{id:actor.userId,organizationId:actor.organizationId,
   disabledAt:null},select:{role:true,oidcSubject:true}});
  if(!actual||!['ADMIN','SUPER_ADMIN'].includes(actual.role.toUpperCase())||
    actual.oidcSubject!==actor.subject||!hasMarketingPermission(actor,'MANAGE_TENANT'))
   throw new ForbiddenException('Active tenant administrator with matching OIDC identity required');
 }
 async list(organizationId:string,actor:VerifiedIdentity){
  if(organizationId!==actor.organizationId)throw new ForbiddenException('Cross-tenant role list denied');
  return this.transaction(organizationId,async tx=>{
   await this.assertAdmin(tx,actor);
   return tx.tenantRoleDefinition.findMany({where:{organizationId},take:100,orderBy:{createdAt:'desc'},
    select:{id:true,key:true,name:true,permissions:true,status:true,version:true,createdAt:true}});
  });
 }
 async create(actor:VerifiedIdentity,input:RoleInput){return{...await this.adminCreateRole(actor,input),restrictiveOnly:true};}
 async assign(actor:VerifiedIdentity,userIdInput:unknown,roleIdInput:unknown){
  const organizationId=identifier(actor.organizationId,'organization');
  const userId=identifier(userIdInput,'user'),roleId=identifier(roleIdInput,'role');
  if(actor.userId===userId)throw new ForbiddenException('Self-assignment is not permitted');
  return this.transaction(organizationId,async tx=>{
   await this.assertAdmin(tx,actor);
   await this.assertFine(tx,actor,'users:manage');
   const [user,role]=await Promise.all([
    tx.user.findFirst({where:{id:userId,organizationId,disabledAt:null},
     select:{id:true,role:true,tenantRoleDefinitionId:true,oidcSubject:true}}),
    tx.tenantRoleDefinition.findFirst({where:{id:roleId,organizationId,status:'ACTIVE'},
     select:{id:true,permissions:true,key:true}})
   ]);
   if(!user||!role)throw new NotFoundException('Active user or role not found in this tenant');
   if(!user.oidcSubject)throw new ForbiddenException('User must have a provisioned OIDC binding');
   if(['ADMIN','SUPER_ADMIN'].includes(user.role.toUpperCase()))
    throw new ForbiddenException('Tenant administrators require separate privileged role governance');
   const desired=Array.isArray(role.permissions)&&role.permissions.every(isPermissionId)?role.permissions:rolePermissions(role.permissions);
   const ceiling={userId,organizationId,role:user.role,email:'',subject:user.oidcSubject};
   if(desired.every(isPermissionId))this.fresh(actor,desired);
   if(desired.some(p=>!hasMarketingPermission(ceiling,isPermissionId(p)?permissionDefinition(p).legacy:p as MarketingPermission)))
    throw new ForbiddenException('Custom role exceeds provisioned built-in user authority');
   if(user.tenantRoleDefinitionId===roleId)return{userId,roleId,replay:true,sessionsRevoked:0};
   const changed=await tx.user.updateMany({where:{id:userId,organizationId,
    tenantRoleDefinitionId:user.tenantRoleDefinitionId},data:{tenantRoleDefinitionId:roleId}});
   if(changed.count!==1)throw new ConflictException('Concurrent user role reassignment');
   await this.guardLockout(tx,actor);
   const sessions=await revokeUserSessionsInTransaction(tx,organizationId,[userId]);
   await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',actorId:actor.userId,
    action:'TENANT_ROLE_ASSIGNED',objectType:'User',objectId:userId,correlationId:randomUUID(),
    before:{roleDefinitionId:user.tenantRoleDefinitionId},
    after:{roleDefinitionId:roleId,permissions:desired,sessionsRevoked:sessions.count}}});
   await this.roleChanged(tx,actor,userId,'ROLE_ASSIGNED');
   return{userId,roleId,replay:false,sessionsRevoked:sessions.count};
  });
 }
 async disable(actor:VerifiedIdentity,roleIdInput:unknown,reasonInput:unknown){
  const organizationId=identifier(actor.organizationId,'organization'),roleId=identifier(roleIdInput,'role');
  const reason=typeof reasonInput==='string'?reasonInput.trim():'';
  if(reason.length<12||reason.length>500)throw new BadRequestException('Valid 12–500 character reason required');
  return this.transaction(organizationId,async tx=>{
   await this.assertAdmin(tx,actor);
   const before=await resolveEffectivePermissions(tx,actor);
   const role=await tx.tenantRoleDefinition.findFirst({where:{id:roleId,organizationId},
    select:{id:true,status:true,version:true}});
   if(!role)throw new NotFoundException('Role not found in tenant');
   if(role.status==='DISABLED')return{roleId,disabled:true,replay:true};
   const changed=await tx.tenantRoleDefinition.updateMany({where:{id:roleId,organizationId,
    status:'ACTIVE',version:role.version},data:{status:'DISABLED',version:{increment:1}}});
   if(changed.count!==1)throw new ConflictException('Role changed concurrently');
   await this.guardLockout(tx,actor,before.permissions.includes('users:manage'));
   const assigned=await tx.user.findMany({where:{organizationId,tenantRoleDefinitionId:roleId},
    select:{id:true}});
   const userIds=assigned.map(x=>x.id);
   for(const userId of userIds)await this.roleChanged(tx,actor,userId,'ROLE_DISABLED');
   if(userIds.length)await revokeUserSessionsInTransaction(tx,organizationId,userIds);
   await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',actorId:actor.userId,
    action:'TENANT_ROLE_DISABLED',objectType:'TenantRoleDefinition',objectId:roleId,
    correlationId:randomUUID(),before:{status:'ACTIVE',version:role.version},
    after:{status:'DISABLED',version:role.version+1,reason,affectedUsers:userIds.length}}});
   return{roleId,disabled:true,replay:false,affectedUsers:userIds.length};
  });
 }
 async effective(actor:VerifiedIdentity){return this.transaction(actor.organizationId,tx=>resolveEffectivePermissions(tx,actor));}
 private async assertFine(tx:Prisma.TransactionClient,actor:VerifiedIdentity,permission:string){
  const effective=await resolveEffectivePermissions(tx,actor);
  if(effective.brandScope!=='ALL'||!effective.permissions.includes(permission))throw new ForbiddenException('Marketing permission denied: '+permission);
  return effective;
 }
 private fresh(actor:VerifiedIdentity,permissions:readonly unknown[]){assertFreshGrant(permissions,verifiedSessionCreatedAt(actor));}
 private async guardLockout(tx:Prisma.TransactionClient,actor:VerifiedIdentity,protectSelf=true){
  const users=await tx.user.findMany({where:{organizationId:actor.organizationId,disabledAt:null,oidcSubject:{not:null}},include:{tenantRole:true}});
  const candidates=users.map(u=>({id:u.id,active:true,permissions:u.brandIds===null?projectFinePermissions(u,assignedRole(u)):[]}));
  assertNoLockout(candidates);
  if(protectSelf){const self=candidates.find(u=>u.id===actor.userId);assertSelfProtection(actor.userId,actor.userId,!!self,self?.permissions??[]);}
 }
 private async roleChanged(tx:Prisma.TransactionClient,actor:VerifiedIdentity,userId:string,action:string){
  const organizationId=actor.organizationId,correlationId=randomUUID();
  await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',actorId:actor.userId,action:'SECURITY_ROLE_CHANGED',objectType:'User',objectId:userId,correlationId,after:{action}}});
  await tx.outboxEvent.create({data:{organizationId,eventId:randomUUID(),eventType:'security.role_changed',aggregateType:'User',aggregateId:userId,correlationId,payload:{userId,action}}});
 }
 private async revokeUsers(tx:Prisma.TransactionClient,organizationId:string,ids:string[]){
  if(ids.length)await revokeUserSessionsInTransaction(tx,organizationId,ids);
 }
 private async roleChoice(tx:Prisma.TransactionClient,actor:VerifiedIdentity,raw:unknown,existingRole?:string){
  const key=identifier(raw,'role key',72),template=ROLE_TEMPLATES.find(t=>t.key===key);
  if(template){this.fresh(actor,template.permissions);return{role:template.baseRole,templateKey:key,tenantRoleDefinitionId:null as string|null};}
  const custom=await tx.tenantRoleDefinition.findFirst({where:{organizationId:actor.organizationId,key,status:'ACTIVE'}});
  if(!custom||!Array.isArray(custom.permissions))throw new NotFoundException('Active role not found');
  if(custom.permissions.every(isPermissionId))this.fresh(actor,custom.permissions);
  else throw new BadRequestException('Legacy role requires conversion before new assignment');
  const permissions=custom.permissions as string[];
  const roles=existingRole?[existingRole]:['VIEWER','ANALYST','MARKETING_SPECIALIST','MARKETING_MANAGER','MARKETING_DIRECTOR','ADMIN'];
  const role=roles.find(role=>permissions.every(p=>hasMarketingPermission({...actor,role},permissionDefinition(p).legacy)));
  if(!role)throw new ForbiddenException('Custom role exceeds provisioned built-in user authority');
  return{role,templateKey:null,tenantRoleDefinitionId:custom.id};
 }
 async adminUsers(actor:VerifiedIdentity){return this.transaction(actor.organizationId,async tx=>{
  await this.assertFine(tx,actor,'users:view');
  const users=await tx.user.findMany({where:{organizationId:actor.organizationId},include:{tenantRole:true,authSessions:{orderBy:{createdAt:'desc'},take:1}},orderBy:{email:'asc'}});
  const brands=await tx.brand.findMany({where:{organizationId:actor.organizationId},select:{id:true,name:true}});
  const names=new Map(brands.map(brand=>[brand.id,brand.name]));
  const days=await invitationExpiryDaysIn(tx,actor.organizationId),now=Date.now();
  return users.map(u=>({id:u.id,email:u.email,role:u.role,roleKey:u.tenantRole?.key??u.templateKey??null,disabled:!!u.disabledAt,pending:!u.oidcSubject,lastSeen:u.authSessions[0]?.createdAt??null,brandScope:u.brandIds??'ALL',brandNames:Array.isArray(u.brandIds)?u.brandIds.flatMap(id=>typeof id==='string'&&names.has(id)?[names.get(id)!]:[]):[],
   invitedAt:u.invitedAt,invitationExpired:!u.oidcSubject&&!!u.invitedAt&&u.invitedAt.getTime()+days*86_400_000<now,orgUnitId:u.orgUnitId,managerUserId:u.managerUserId}));
 });}
 async setUserBrands(actor:VerifiedIdentity,userInput:unknown,brandIds:unknown){
  const id=identifier(userInput,'user'),organizationId=actor.organizationId;
  if(id===actor.userId)throw new ForbiddenException('You cannot change your own brand restrictions');
  if(brandIds!==null&&(!Array.isArray(brandIds)||brandIds.length===0||brandIds.length>100||
   brandIds.some(brand=>typeof brand!=='string'||!brand.length)||new Set(brandIds).size!==brandIds.length))
   throw new BadRequestException('Select one or more distinct brands, or allow all brands');
  return this.transaction(organizationId,async tx=>{
   await this.assertAdmin(tx,actor);
   await this.assertFine(tx,actor,'users:manage');
   const user=await tx.user.findFirst({where:{organizationId,id,disabledAt:null},select:{brandIds:true}});
   if(!user)throw new NotFoundException('Active user not found in this tenant');
   const brands=Array.isArray(brandIds)?brandIds.slice().sort():null;
   if(brands&&await tx.brand.count({where:{organizationId,id:{in:brands},status:'ACTIVE'}})!==brands.length)
    throw new BadRequestException('Unknown tenant brand');
   const previous=Array.isArray(user.brandIds)?user.brandIds.slice().sort():null;
   if(JSON.stringify(previous)===JSON.stringify(brands))return {id,brandScope:brands??'ALL',sessionsRevoked:0};
   await tx.user.update({where:{organizationId_id:{organizationId,id}},data:{brandIds:brands??Prisma.DbNull}});
   await this.guardLockout(tx,actor);
   const sessions=await revokeUserSessionsInTransaction(tx,organizationId,[id]);
   await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',actorId:actor.userId,action:'USER_BRAND_SCOPE_CHANGED',
    objectType:'User',objectId:id,correlationId:randomUUID(),before:{brandIds:previous},after:{brandIds:brands,sessionsRevoked:sessions.count}}});
   return {id,brandScope:brands??'ALL',sessionsRevoked:sessions.count};
  });
 }
 async inviteUser(actor:VerifiedIdentity,input:{email?:unknown;roleKey?:unknown;brandIds?:unknown}){
  const email=typeof input?.email==='string'?input.email.trim().toLowerCase():'';
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||hasUnsafeTextCharacters(email))throw new BadRequestException('Valid email required (no control or text-direction characters)');
  return this.transaction(actor.organizationId,async tx=>{
   await this.assertFine(tx,actor,'users:manage');
   const role=await this.roleChoice(tx,actor,input.roleKey);
   const brands=input.brandIds;
   if(brands!==undefined&&(!Array.isArray(brands)||!brands.length||brands.length>100||brands.some(x=>typeof x!=='string')||new Set(brands).size!==brands.length))throw new BadRequestException('Valid distinct brand IDs required');
   if(Array.isArray(brands)&&await tx.brand.count({where:{organizationId:actor.organizationId,id:{in:brands},status:'ACTIVE'}})!==brands.length)throw new BadRequestException('Unknown tenant brand');
   if(await tx.user.findFirst({where:{organizationId:actor.organizationId,email:{equals:email,mode:'insensitive'}}}))throw new ConflictException('User already exists');
   // Close-out Y2
   await assertSeatAvailableIn(tx,actor.organizationId);
   const user=await tx.user.create({data:{organizationId:actor.organizationId,email,name:email,...role,invitedAt:new Date(),...(Array.isArray(brands)?{brandIds:brands}:{})}});
   await this.roleChanged(tx,actor,user.id,'INVITED');
   return{id:user.id,email:user.email,pending:true};
  });
 }
 /**
  * E47/WF86: renew a pending invitation's validity window. Sending email to the person is deferred (no external effects);
  * the response carries the sign-in address to share, labelled as not sent.
  */
 async resendInvitation(actor:VerifiedIdentity,id:string){
  return this.transaction(actor.organizationId,async tx=>{
   await this.assertFine(tx,actor,'users:manage');
   const u=await tx.user.findFirst({where:{organizationId:actor.organizationId,id}});
   if(!u)throw new NotFoundException('User not found in tenant');
   if(u.oidcSubject||!u.invitedAt)throw new ConflictException('Only a pending invitation can be resent');
   if(u.disabledAt)throw new ConflictException('This invitation was revoked; invite the person again');
   const invitedAt=new Date();
   await tx.user.update({where:{organizationId_id:{organizationId:actor.organizationId,id}},data:{invitedAt}});
   await tx.auditEvent.create({data:{organizationId:actor.organizationId,actorType:'HUMAN',actorId:actor.userId,action:'INVITATION_RESENT',objectType:'User',objectId:id,correlationId:randomUUID(),after:{invitedAt:invitedAt.toISOString(),emailSent:false}}});
   const days=await invitationExpiryDaysIn(tx,actor.organizationId);
   return{id,email:u.email,invitedAt,expiresAt:new Date(invitedAt.getTime()+days*86_400_000),emailSent:false,externalEffectsAuthorized:false as const,
    instructions:'Ask the person to open the workspace and sign in with '+u.email+'. Email delivery is not enabled.'};
  });
 }
 /** Withdraw a pending invitation before it is accepted (frees the seat; the row stays for audit). */
 async revokeInvitation(actor:VerifiedIdentity,id:string){
  return this.transaction(actor.organizationId,async tx=>{
   await this.assertFine(tx,actor,'users:manage');
   const u=await tx.user.findFirst({where:{organizationId:actor.organizationId,id}});
   if(!u)throw new NotFoundException('User not found in tenant');
   if(u.oidcSubject||!u.invitedAt)throw new ConflictException('Only a pending invitation can be revoked; disable an active user instead');
   if(u.disabledAt)return{id,revoked:true,replay:true};
   await tx.user.update({where:{organizationId_id:{organizationId:actor.organizationId,id}},data:{disabledAt:new Date()}});
   await this.roleChanged(tx,actor,id,'INVITATION_REVOKED');
   return{id,revoked:true,replay:false};
  });
 }
 async adminAssign(actor:VerifiedIdentity,id:string,input:{roleKey?:unknown}){
  return this.transaction(actor.organizationId,async tx=>{
   await this.assertFine(tx,actor,'users:manage');
   const user=await tx.user.findFirst({where:{organizationId:actor.organizationId,id}});
   if(!user)throw new NotFoundException('User not found in tenant');
   const role=await this.roleChoice(tx,actor,input.roleKey,user.role);
   await tx.user.update({where:{organizationId_id:{organizationId:actor.organizationId,id}},data:role});
   await this.guardLockout(tx,actor);await this.revokeUsers(tx,actor.organizationId,[id]);await this.roleChanged(tx,actor,id,'ROLE_ASSIGNED');
   return{id,roleKey:input.roleKey};
  });
 }
 async adminUserStatus(actor:VerifiedIdentity,id:string,disabled:boolean){
  if(disabled&&actor.userId===id)assertSelfProtection(actor.userId,id,false,[]);
  return this.transaction(actor.organizationId,async tx=>{
   await this.assertFine(tx,actor,'users:manage');
   const u=await tx.user.findFirst({where:{organizationId:actor.organizationId,id}});if(!u)throw new NotFoundException('User not found in tenant');
   // Close-out Y2
   if(!disabled&&u.disabledAt)await assertSeatAvailableIn(tx,actor.organizationId);
   await tx.user.update({where:{organizationId_id:{organizationId:actor.organizationId,id}},data:{disabledAt:disabled?new Date():null}});
   await this.guardLockout(tx,actor);await this.revokeUsers(tx,actor.organizationId,[id]);await this.roleChanged(tx,actor,id,disabled?'DISABLED':'ENABLED');
   // Approvals waiting on this person as line manager move on instead of getting stuck.
   const reroutedApprovals=disabled?await reroutePinnedSteps(tx,actor.organizationId,id,actor.userId):0;
   // Disabling someone can leave an approval with nobody able to fill a step: flag it where an admin looks.
   const stranded=disabled?await flagStrandedApprovalsIn(tx,actor.organizationId,actor.userId,'USER_DISABLED'):[];
   return{id,disabled,reroutedApprovals,strandedApprovals:stranded.length};
  });
 }
 async adminRoles(actor:VerifiedIdentity){return this.transaction(actor.organizationId,async tx=>{
  await this.assertFine(tx,actor,'users:view');
  return{templates:ROLE_TEMPLATES,customRoles:await tx.tenantRoleDefinition.findMany({where:{organizationId:actor.organizationId},orderBy:{key:'asc'}})};
 });}
 async adminCreateRole(actor:VerifiedIdentity,input:RoleInput){
  const key=identifier(input?.key,'role key',72).toLowerCase(),name=typeof input?.name==='string'?input.name.trim():'';
  if(!/^[a-z][a-z0-9_-]{2,71}$/.test(key)||ROLE_TEMPLATES.some(t=>t.key===key)||name.length<3||name.length>120||hasUnsafeTextCharacters(name)||!Array.isArray(input.permissions))throw new BadRequestException('Valid custom role required');
  const permissions=input.permissions;this.fresh(actor,permissions);
  return this.transaction(actor.organizationId,async tx=>{
   await this.assertFine(tx,actor,'roles:manage');
   if(await tx.tenantRoleDefinition.findFirst({where:{organizationId:actor.organizationId,key}}))throw new ConflictException('Role key already exists');
   const role=await tx.tenantRoleDefinition.create({data:{organizationId:actor.organizationId,key,name,permissions,createdBy:actor.userId}});
   await tx.auditEvent.create({data:{organizationId:actor.organizationId,actorType:'HUMAN',actorId:actor.userId,action:'TENANT_ROLE_CREATED',objectType:'TenantRoleDefinition',objectId:role.id,correlationId:role.id,after:{key,permissions}}});
   return role;
  });
 }
 async adminUpdateRole(actor:VerifiedIdentity,id:string,input:{name?:unknown;permissions?:unknown;expectedVersion?:unknown}){
  const name=typeof input?.name==='string'?input.name.trim():'';
  if(name.length<3||name.length>120||hasUnsafeTextCharacters(name)||!Array.isArray(input.permissions)||typeof input.expectedVersion!=='number'||!Number.isInteger(input.expectedVersion))throw new BadRequestException('Name, permissions and expectedVersion required');
  const permissions=input.permissions,expectedVersion=input.expectedVersion;this.fresh(actor,permissions);
  return this.transaction(actor.organizationId,async tx=>{
   const before=await this.assertFine(tx,actor,'roles:manage');
   const changed=await tx.tenantRoleDefinition.updateMany({where:{organizationId:actor.organizationId,id,status:'ACTIVE',version:expectedVersion},data:{name,permissions,version:{increment:1}}});
   if(changed.count!==1)throw new ConflictException('Role not found or version changed');
   await this.guardLockout(tx,actor,before.permissions.includes('users:manage'));
   const users=await tx.user.findMany({where:{organizationId:actor.organizationId,tenantRoleDefinitionId:id},select:{id:true}});
   await this.revokeUsers(tx,actor.organizationId,users.map(u=>u.id));for(const u of users)await this.roleChanged(tx,actor,u.id,'ROLE_UPDATED');
   await tx.auditEvent.create({data:{organizationId:actor.organizationId,actorType:'HUMAN',actorId:actor.userId,action:'TENANT_ROLE_UPDATED',objectType:'TenantRoleDefinition',objectId:id,correlationId:randomUUID(),after:{name,permissions,version:expectedVersion+1}}});
   // Editing a role can take the last holder of a step's permission away from an open approval.
   await flagStrandedApprovalsIn(tx,actor.organizationId,actor.userId,'ROLE_EDIT');
   return{id,version:expectedVersion+1};
  });
 }
 async adminRules(actor:VerifiedIdentity){return this.transaction(actor.organizationId,async tx=>{
  const e=await resolveEffectivePermissions(tx,actor);if(e.brandScope!=='ALL'||!e.permissions.some(p=>p==='rules:manage'||p==='approvals:view'))throw new ForbiddenException('Approval rules permission required');
  return tx.approvalRuleDefinition.findMany({where:{organizationId:actor.organizationId},orderBy:{createdAt:'asc'}});
 });}
 async saveRule(actor:VerifiedIdentity,raw:unknown,id?:string){
  return this.transaction(actor.organizationId,async tx=>{
   await this.assertFine(tx,actor,'rules:manage');
   const current=id?await tx.approvalRuleDefinition.findFirst({where:{organizationId:actor.organizationId,id}}):null;
   if(id&&!current)throw new NotFoundException('Rule not found');
   if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException('Rule required');
   const {expectedVersion,...body}=raw as Record<string,unknown>,rule=validateApprovalRuleInput(current?.ruleId??randomUUID(),body);
   // A rule nobody can satisfy is refused here rather than discovered at approval time.
   await assertRuleSatisfiable(tx,actor.organizationId,rule);
   const data={name:rule.name,objectType:rule.objectType,enabled:rule.enabled,when:rule.when as Prisma.InputJsonValue,require:rule.require as Prisma.InputJsonValue};
   const result=current?await tx.approvalRuleDefinition.updateMany({where:{id:current.id,organizationId:actor.organizationId,version:typeof expectedVersion==='number'?expectedVersion:-1},data:{...data,version:{increment:1}}}):null;
   if(current&&result?.count!==1)throw new ConflictException('Rule version changed');
   const saved=current?await tx.approvalRuleDefinition.findUniqueOrThrow({where:{id:current.id}}):await tx.approvalRuleDefinition.create({data:{...data,organizationId:actor.organizationId,ruleId:rule.id,createdBy:actor.userId}});
   await flagStrandedApprovalsIn(tx,actor.organizationId,actor.userId,'RULE_SAVED');
   await tx.auditEvent.create({data:{organizationId:actor.organizationId,actorType:'HUMAN',actorId:actor.userId,action:current?'APPROVAL_RULE_UPDATED':'APPROVAL_RULE_CREATED',objectType:'ApprovalRuleDefinition',objectId:saved.id,correlationId:randomUUID(),after:{ruleId:saved.ruleId,version:saved.version}}});
   return saved;
  });
 }
 async assertActorPermission(actor:VerifiedIdentity,permission:MarketingPermission,operation?:"createCampaignObjective"):Promise<void>{
  if(!hasMarketingPermission(actor,permission))
   throw new ForbiddenException('Marketing permission denied: '+permission);
  await this.transaction(actor.organizationId,tx=>assertActorPermissionInTenantTransaction(tx,actor,permission,operation));
 }
}
