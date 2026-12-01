import { BadRequestException, ForbiddenException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import {effectiveSettingsInTransaction} from './settings.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {resolveEffectivePermissions} from './effective-permissions.js';
import { PrismaService,withMarketingTenant } from './prisma.service.js';
import type {Prisma} from '@prisma/client';
import { randomUUID } from 'node:crypto';

export function revokeUserSessionsInTransaction(tx:Prisma.TransactionClient,organizationId:string,userIds:string[]){
 return tx.authSession.updateMany({where:{organizationId,userId:{in:userIds},revokedAt:null},data:{revokedAt:new Date()}});
}
@Injectable()
export class AuthSessionService {
  constructor(private readonly db: PrismaService) {}
  async register(organizationId: string, userId: string, requestedExpiresAt: number, mfa?: boolean) {
    if (!Number.isSafeInteger(requestedExpiresAt) || requestedExpiresAt <= Date.now() + 10000 || requestedExpiresAt > Date.now() + 3600000) throw new BadRequestException('Invalid session expiry');
    const id = randomUUID();
    await withMarketingTenant(this.db,organizationId,async tx=>{
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "organizationId"=${organizationId} AND "id"=${userId} FOR UPDATE`;
      if(!await tx.user.findFirst({where:{organizationId,id:userId,disabledAt:null,oidcSubject:{not:null}},select:{id:true}}))throw new UnauthorizedException('User not active');
      // WF22: a company can require multi-factor sign-in; the identity provider's amr claim is the evidence.
      if((await effectiveSettingsInTransaction(tx,organizationId))['security.requireMfa']===true&&mfa!==true)
        throw new ForbiddenException('This company requires multi-factor sign-in. Sign in again using your second factor.');
      return tx.authSession.create({data:{id,organizationId,userId,expiresAt:new Date(requestedExpiresAt)}});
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
      const n=await revokeUserSessionsInTransaction(tx,identity.organizationId,[userId]);
      await tx.auditEvent.create({data:{organizationId:identity.organizationId,actorType:'HUMAN',actorId:identity.userId,action:'SESSIONS_REVOKED_BY_ADMIN',objectType:'User',objectId:userId,correlationId:randomUUID(),after:{sessions:n.count}}});
      return{userId,revokedSessions:n.count};
    });
  }
}
