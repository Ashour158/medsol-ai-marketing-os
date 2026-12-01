import {BadRequestException,ForbiddenException} from '@nestjs/common';
import {LOCKOUT_GUARD_PERMISSIONS,validateRolePermissions} from '@medsol/contracts';
export function assertNoLockout(users:readonly {active:boolean;permissions:readonly string[]}[]){
 if(!users.some(u=>u.active&&LOCKOUT_GUARD_PERMISSIONS.every(p=>u.permissions.includes(p))))throw new ForbiddenException('At least one active administrator must retain all lockout guard permissions');
}
export function assertSelfProtection(actor:string,target:string,active:boolean,permissions:readonly string[]){
 if(actor===target&&(!active||!permissions.includes('users:manage')))throw new ForbiddenException('Cannot disable yourself or remove your own users:manage permission');
}
export function assertFreshGrant(permissions:readonly unknown[],createdAt:Date|null,now=new Date()){
 const validation=validateRolePermissions(permissions);
 if(!validation.ok)throw new BadRequestException(validation.errors.join('; '));
 if(validation.requiresReauth&&(!createdAt||!Number.isFinite(createdAt.getTime())||createdAt>now||now.getTime()-createdAt.getTime()>=900000))throw new ForbiddenException('Re-authentication required');
}

/** R5c (WF22) step-up: administrative changes need a sign-in within the company's window (security.stepUpMinutes, 5–60, default 30). */
export function assertRecentSignIn(createdAt:Date,minutes:unknown,now=new Date()){
 const m=Number(minutes??30),window=(Number.isInteger(m)&&m>=5&&m<=60?m:30)*60_000;
 if(now.getTime()-createdAt.getTime()>window)throw new ForbiddenException('Re-authentication required: sign in again to confirm this administrative change.');
}
