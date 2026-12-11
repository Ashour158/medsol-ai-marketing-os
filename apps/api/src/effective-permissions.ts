import {PERMISSION_CATALOG,ROLE_TEMPLATES,legacyRoleTemplate,isPermissionId,permissionDefinition,validateRolePermissions,type PermissionId} from '@medsol/contracts';
import {ForbiddenException} from '@nestjs/common';
import type {Prisma} from '@prisma/client';
import {hasMarketingPermission,isMarketingPermission} from './marketing-permissions.js';
import type {VerifiedIdentity} from './oidc-identity.js';

type AssignedRole={status:string;permissions:unknown;key?:string};
export function projectFinePermissions(identity:Pick<VerifiedIdentity,'role'>,assigned:AssignedRole|null):PermissionId[]{
 const fallback=legacyRoleTemplate(identity.role).permissions;
 let desired:readonly string[]=fallback;
 if(assigned!==null){
  if(assigned.status!=='ACTIVE'||!Array.isArray(assigned.permissions)||!assigned.permissions.length||new Set(assigned.permissions).size!==assigned.permissions.length)return [];
  const stored=assigned.permissions;
  desired=stored.every(isMarketingPermission)?fallback.filter(id=>stored.includes(permissionDefinition(id).legacy)):
   stored.every(isPermissionId)&&validateRolePermissions(stored).ok?stored:[];
 }
 return desired.filter(p=>hasMarketingPermission(identity as VerifiedIdentity,permissionDefinition(p).legacy)||
  identity.role.toUpperCase()==='MARKETING_SPECIALIST'&&['creative:edit','collateral:edit','media:edit'].includes(p));
}
export function assignedRole(user:{role:string;tenantRoleDefinitionId?:string|null;tenantRole?:AssignedRole|null;templateKey?:string|null}):AssignedRole|null{
 if(user.tenantRoleDefinitionId)return user.tenantRole??{status:'DISABLED',permissions:[]};
 if(user.templateKey){const t=ROLE_TEMPLATES.find(t=>t.key===user.templateKey);return t?{status:'ACTIVE',permissions:t.permissions,key:t.key}:{status:'DISABLED',permissions:[]};}
 return null;
}
const sessionTimes=new WeakMap<object,Date>();
export function markVerifiedSession(identity:VerifiedIdentity,createdAt:Date){sessionTimes.set(identity,createdAt);}
export function verifiedSessionCreatedAt(identity:VerifiedIdentity){return sessionTimes.get(identity)??null;}
export type EffectivePermissions={userId:string;organizationId:string;role:string;roleKey:string|null;permissions:PermissionId[];brandScope:'ALL'|string[]};
// Object identity is request-local, never a cross-request or tenant cache.
const resolved=new WeakMap<object,EffectivePermissions>();
export async function resolveEffectivePermissions(tx:Prisma.TransactionClient,identity:VerifiedIdentity):Promise<EffectivePermissions>{
 // Part XV (R8 load test): keep the previous projection until the new one is ready, so concurrent checks on the
 // same identity never see an empty set mid-refresh; a failed refresh still clears it (fail closed).
 let user;
 try{user=await tx.user.findFirst({where:{id:identity.userId,organizationId:identity.organizationId,disabledAt:null,oidcSubject:identity.subject},include:{tenantRole:true}});}
 catch(e){resolved.delete(identity);throw e;}
 if(!user||user.role.toUpperCase()!==identity.role.toUpperCase()){resolved.delete(identity);throw new ForbiddenException('OIDC user permissions changed or disabled');}
 const assigned=assignedRole(user);
 const permissions=process.env.MARKETING_REQUIRE_TENANT_ROLE==='true'&&!assigned&&!['ADMIN','SUPER_ADMIN'].includes(identity.role.toUpperCase())?[]:projectFinePermissions(identity,assigned);
 const result:EffectivePermissions={userId:user.id,organizationId:user.organizationId,role:user.role,roleKey:user.tenantRole?.key??user.templateKey??null,permissions,brandScope:user.brandIds===null?'ALL':Array.isArray(user.brandIds)&&user.brandIds.every(x=>typeof x==='string')?user.brandIds as string[]:[]};
 resolved.set(identity,result);
 return result;
}
/** Scope of the identity hydrated by the request guard. */
export function requestBrandScope(identity:VerifiedIdentity|undefined):EffectivePermissions['brandScope']{
 return identity?resolved.get(identity)?.brandScope??[]:'ALL';
}
/** MARKETING_REQUIRE_TENANT_ROLE, decided in one place for the projection: when the switch is on a
 * caller with no assigned tenant role is refused. No role-name carve-out: this function cannot tell a
 * real user row from a fabricated one, so a carve-out here would be a hole dressed as an exception.
 * guardLockout owns the lockout question, not this. */
export function unassignedRoleRefused(assigned:AssignedRole|null):boolean{
 return process.env.MARKETING_REQUIRE_TENANT_ROLE==='true'&&!assigned;
}
/** Synchronous compatibility for K1/K2: authenticated identities are hydrated by the guard. DB member
 * projections must include the existing role relation. The switch above is the policy and every exit
 * obeys it: nothing is projected from a bare role string. */
export function fallbackFinePermissions(identity:Pick<VerifiedIdentity,'role'>):PermissionId[]{
 const current=resolved.get(identity);if(current)return [...current.permissions];
 if('tenantRole' in identity){
  const row=identity as {role:string;tenantRole:AssignedRole|null;tenantRoleDefinitionId?:string|null;templateKey?:string|null};
  const assigned=assignedRole(row);
  if(unassignedRoleRefused(assigned))return [];
  return projectFinePermissions(row,assigned);
 }
 if('userId' in identity||'id' in identity)return [];
 const row=identity as {role:string;tenantRoleDefinitionId?:string|null;tenantRole?:AssignedRole|null;templateKey?:string|null};
 const assigned=assignedRole(row);
 if(unassignedRoleRefused(assigned))return [];
 return projectFinePermissions(row,assigned);
}
export function holdsFine(identity:Pick<VerifiedIdentity,'role'>,permission:PermissionId):boolean{return fallbackFinePermissions(identity).includes(permission);}
export {PERMISSION_CATALOG};
