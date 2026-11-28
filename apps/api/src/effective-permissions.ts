import {PERMISSION_CATALOG,legacyRoleTemplate,isPermissionId,permissionDefinition,validateRolePermissions,type PermissionId} from '@medsol/contracts';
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
 return desired.filter(p=>hasMarketingPermission(identity as VerifiedIdentity,permissionDefinition(p).legacy));
}
export type EffectivePermissions={userId:string;organizationId:string;role:string;roleKey:string|null;permissions:PermissionId[];brandScope:'ALL'|string[]};
// Object identity is request-local, never a cross-request or tenant cache.
const resolved=new WeakMap<object,EffectivePermissions>();
export async function resolveEffectivePermissions(tx:Prisma.TransactionClient,identity:VerifiedIdentity):Promise<EffectivePermissions>{
 const user=await tx.user.findFirst({where:{id:identity.userId,organizationId:identity.organizationId,disabledAt:null,oidcSubject:identity.subject},include:{tenantRole:true}});
 if(!user||user.role.toUpperCase()!==identity.role.toUpperCase())throw new ForbiddenException('OIDC user permissions changed or disabled');
 const assigned=user.tenantRoleDefinitionId?(user.tenantRole??{status:'DISABLED',permissions:[]}):null;
 const permissions=projectFinePermissions(identity,assigned);
 const result:EffectivePermissions={userId:user.id,organizationId:user.organizationId,role:user.role,roleKey:user.tenantRole?.key??null,permissions,brandScope:'ALL'};
 resolved.set(identity,result);
 return result;
}
/** Synchronous compatibility for K1/K2: authenticated identities are hydrated
 * by the guard. DB member projections must include the existing role relation.
 * Bare role-only values are supported for legacy template previews/tests only. */
export function fallbackFinePermissions(identity:Pick<VerifiedIdentity,'role'>):PermissionId[]{
 const current=resolved.get(identity);if(current)return [...current.permissions];
 if('tenantRole' in identity){
  const row=identity as {role:string;tenantRole:AssignedRole|null;tenantRoleDefinitionId?:string|null};
  return projectFinePermissions(row,row.tenantRole??(row.tenantRoleDefinitionId?{status:'DISABLED',permissions:[]}:null));
 }
 if('userId' in identity||'id' in identity)return [];
 return projectFinePermissions(identity,null);
}
export function holdsFine(identity:Pick<VerifiedIdentity,'role'>,permission:PermissionId):boolean{return fallbackFinePermissions(identity).includes(permission);}
export {PERMISSION_CATALOG};
