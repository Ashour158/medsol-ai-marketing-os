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

/** Security fix (WF22): the sign-in time step-up may rely on. A real auth_time is used (capped by the session's creation,
 * so a new session from an old sign-in is not fresh). Without auth_time only the session's recorded sign-in evidence counts
 * (set at registration from a token minted by that login); otherwise there is no evidence and re-authentication is required. */
export function stepUpSignInTime(identity:{authTime?:Date|undefined},session:{createdAt:Date;signInAt?:Date|null}):Date{
 const t=identity.authTime?(identity.authTime<session.createdAt?identity.authTime:session.createdAt):session.signInAt??null;
 if(!t)throw new ForbiddenException('Re-authentication required: sign in again to confirm this administrative change. Reason: this session has no recorded sign-in time.');
 return t;
}
/** R5c (WF22) step-up: administrative changes need a sign-in within the company's window (security.stepUpMinutes, 5–60, default 30). */
export function assertRecentSignIn(createdAt:Date,minutes:unknown,now=new Date()){
 const m=Number(minutes??30),window=(Number.isInteger(m)&&m>=5&&m<=60?m:30)*60_000;
 if(now.getTime()-createdAt.getTime()>window)throw new ForbiddenException('Re-authentication required: sign in again to confirm this administrative change. Reason: last sign-in was '+Math.max(0,Math.round((now.getTime()-createdAt.getTime())/60000))+' minutes ago (limit '+window/60000+').');
}
/** WF22 step-up applies to organization/brand administrative changes, never to a user's own USER-scope settings
 * (language, timezone, email digest): those are a personal preference, not an administrative change, even though
 * they share the settings/update route. */
export function requiresStepUp(method:string,route:string,permission:string|null|undefined,body:unknown):boolean{
 if(method!=='POST')return false;
 const isSettingsUpdate=route==='/marketing/admin/settings/update';
 if(isSettingsUpdate&&(body as {scope?:unknown}|null)?.scope==='USER')return false;
 return permission==='MANAGE_TENANT'||route==='/marketing/me/email-access'||isSettingsUpdate||route.startsWith('/marketing/approvals/delegations');
}
