import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService,withMarketingTenant } from './prisma.service.js';
import type {Prisma} from '@prisma/client';
import { randomUUID } from 'node:crypto';

export function revokeUserSessionsInTransaction(tx:Prisma.TransactionClient,organizationId:string,userIds:string[]){
 return tx.authSession.updateMany({where:{organizationId,userId:{in:userIds},revokedAt:null},data:{revokedAt:new Date()}});
}
@Injectable()
export class AuthSessionService {
  constructor(private readonly db: PrismaService) {}
  async register(organizationId: string, userId: string, requestedExpiresAt: number) {
    if (!Number.isSafeInteger(requestedExpiresAt) || requestedExpiresAt <= Date.now() + 10000 || requestedExpiresAt > Date.now() + 3600000) throw new BadRequestException('Invalid session expiry');
    const id = randomUUID();
    await withMarketingTenant(this.db,organizationId,async tx=>{
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "organizationId"=${organizationId} AND "id"=${userId} FOR UPDATE`;
      if(!await tx.user.findFirst({where:{organizationId,id:userId,disabledAt:null,oidcSubject:{not:null}},select:{id:true}}))throw new UnauthorizedException('User not active');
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
}
