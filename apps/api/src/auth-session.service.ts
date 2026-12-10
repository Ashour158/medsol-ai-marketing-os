import { BadRequestException, ForbiddenException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import {effectiveSettingsInTransaction} from './settings.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {resolveEffectivePermissions} from './effective-permissions.js';
import { PrismaService,withMarketingTenant } from './prisma.service.js';
import type {Prisma} from '@prisma/client';
import { randomUUID } from 'node:crypto';

/** Revokes the users' sessions. With signOutEverywhere it also records a watermark so a still-valid identity-provider
 * token issued before now cannot open a new session (see register). A role change only revokes (the next sign-in or
 * token may open a session with the new role, which is read from the database on every request). */
export async function revokeUserSessionsInTransaction(tx:Prisma.TransactionClient,organizationId:string,userIds:string[],opts:{signOutEverywhere?:boolean}={}){
 const now=new Date();
 if(opts.signOutEverywhere)await tx.user.updateMany({where:{organizationId,id:{in:userIds}},data:{sessionsRevokedAt:now}});
 return tx.authSession.updateMany({where:{organizationId,userId:{in:userIds},revokedAt:null},data:{revokedAt:now}});
}
/** A token minted this recently at registration came from the sign-in that is creating the session. */
export const FRESH_TOKEN_SIGN_IN_MS=5*60_000;
export function sessionSignInEvidence(t:{authTime?:Date|undefined;issuedAt?:Date|undefined},now=Date.now()):Date|null{
 if(t.authTime)return t.authTime;
 if(t.issuedAt&&t.issuedAt.getTime()<=now+60_000&&now-t.issuedAt.getTime()<=FRESH_TOKEN_SIGN_IN_MS)return t.issuedAt;
 return null;
}
@Injectable()
export class AuthSessionService {
  constructor(private readonly db: PrismaService) {}
  async register(organizationId: string, userId: string, requestedExpiresAt: number, mfa?: boolean, times:{authTime?:Date|undefined;issuedAt?:Date|undefined}={}) {
    if (!Number.isSafeInteger(requestedExpiresAt) || requestedExpiresAt <= Date.now() + 10000 || requestedExpiresAt > Date.now() + 3600000) throw new BadRequestException('Invalid session expiry');
    const id = randomUUID();
    await withMarketingTenant(this.db,organizationId,async tx=>{
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "organizationId"=${organizationId} AND "id"=${userId} FOR UPDATE`;
      const user=await tx.user.findFirst({where:{organizationId,id:userId,disabledAt:null,oidcSubject:{not:null}},select:{id:true,sessionsRevokedAt:true}});
      if(!user)throw new UnauthorizedException('User not active');
      // After "sign out everywhere" only a sign-in (auth_time, else token issue time) strictly after it may open a session.
      const tokenTime=times.authTime??times.issuedAt;
      if(user.sessionsRevokedAt&&(!tokenTime||tokenTime.getTime()<=user.sessionsRevokedAt.getTime()))
        throw new UnauthorizedException('You were signed out everywhere. Sign in again.');
      // WF22: a company can require multi-factor sign-in; the identity provider's amr claim is the evidence.
      if((await effectiveSettingsInTransaction(tx,organizationId))['security.requireMfa']===true&&mfa!==true)
        throw new ForbiddenException('This company requires multi-factor sign-in. Sign in again using your second factor.');
      return tx.authSession.create({data:{id,organizationId,userId,expiresAt:new Date(requestedExpiresAt),signInAt:sessionSignInEvidence(times)}});
    });
    return { sessionId: id, expiresAt: requestedExpiresAt };
  }
  async revoke(organizationId: string, userId: string, sessionId: string) {
    const result = await withMarketingTenant(this.db,organizationId,tx=>tx.authSession.updateMany({
      where:{id:sessionId,organizationId,userId,revokedAt:null},
      data:{revokedAt:new Date()}
    }));
    if (result.count !== 1) throw new UnauthorizedException('Session not active');
    return { revoked: true };
  }
  /** Your active sessions, newest first; the current one is marked. */
  mine(identity:VerifiedIdentity,currentSessionId:string|undefined){
    return withMarketingTenant(this.db,identity.organizationId,async tx=>{
      const rows=await tx.authSession.findMany({where:{organizationId:identity.organizationId,userId:identity.userId,revokedAt:null,expiresAt:{gt:new Date()}},orderBy:{createdAt:'desc'},take:50});
      return rows.map(r=>({id:r.id,createdAt:r.createdAt,expiresAt:r.expiresAt,current:r.id===currentSessionId}));
    });
  }
  /** Sign out one of your sessions (for example a device you no longer use). */
  async revokeMine(identity:VerifiedIdentity,sessionId:string){
    if(!/^[0-9a-f-]{36}$/i.test(sessionId))throw new BadRequestException('Valid session required');
    return withMarketingTenant(this.db,identity.organizationId,async tx=>{
      const n=await tx.authSession.updateMany({where:{id:sessionId,organizationId:identity.organizationId,userId:identity.userId,revokedAt:null},data:{revokedAt:new Date()}});
      if(n.count!==1)throw new NotFoundException('Session not active');
      await tx.auditEvent.create({data:{organizationId:identity.organizationId,actorType:'HUMAN',actorId:identity.userId,action:'SESSION_REVOKED',objectType:'AuthSession',objectId:sessionId,correlationId:randomUUID(),after:{by:'self'}}});
      return{revoked:true};
    });
  }
  /** Administrator: sign a person out everywhere (lost device, suspected compromise). */
  async adminRevokeAll(identity:VerifiedIdentity,userId:string){
    if(!/^[A-Za-z0-9_-]{1,128}$/.test(userId))throw new BadRequestException('Valid user required');
    return withMarketingTenant(this.db,identity.organizationId,async tx=>{
      const e=await resolveEffectivePermissions(tx,identity);
      if(e.brandScope!=='ALL'||!e.permissions.includes('users:manage'))throw new ForbiddenException('Marketing permission denied: users:manage');
      if(!await tx.user.findFirst({where:{organizationId:identity.organizationId,id:userId},select:{id:true}}))throw new NotFoundException('User not found in this company');
      const n=await revokeUserSessionsInTransaction(tx,identity.organizationId,[userId],{signOutEverywhere:true});
      await tx.auditEvent.create({data:{organizationId:identity.organizationId,actorType:'HUMAN',actorId:identity.userId,action:'SESSIONS_REVOKED_BY_ADMIN',objectType:'User',objectId:userId,correlationId:randomUUID(),after:{sessions:n.count}}});
      return{userId,revokedSessions:n.count};
    });
  }
}
