import type {Prisma} from '@prisma/client';

/** Revokes the users' sessions. With signOutEverywhere it also records a watermark so a still-valid identity-provider
 * token issued before now cannot open a new session (see register). A role change only revokes (the next sign-in or
 * token may open a session with the new role, which is read from the database on every request). */
export async function revokeUserSessionsInTransaction(tx:Prisma.TransactionClient,organizationId:string,userIds:string[],opts:{signOutEverywhere?:boolean}={}){
 const now=new Date();
 if(opts.signOutEverywhere)await tx.user.updateMany({where:{organizationId,id:{in:userIds}},data:{sessionsRevokedAt:now}});
 return tx.authSession.updateMany({where:{organizationId,userId:{in:userIds},revokedAt:null},data:{revokedAt:now}});
}
