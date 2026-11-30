import {ConflictException} from '@nestjs/common';
import type {Prisma} from '@prisma/client';
// Close-out Y2: one tenant-scoped seat admission gate shared by entitlement and IAM owners.
export async function lockSeats(tx:Prisma.TransactionClient,organizationId:string){
 await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'y2-seats:'+organizationId}))::text`;
}
export async function assertSeatAvailableIn(tx:Prisma.TransactionClient,organizationId:string){
 await lockSeats(tx,organizationId);
 const entitlement=await tx.tenantEntitlement.findUnique({where:{organizationId}});
 if(!entitlement)return;
 const occupied=await tx.user.count({where:{organizationId,disabledAt:null}});
 if(occupied>=entitlement.seatLimit)throw new ConflictException('Tenant seat limit reached');
}

export async function assertCampaignQuotaIn(tx:Prisma.TransactionClient,organizationId:string){
 await lockSeats(tx,organizationId);
 const entitlement=await tx.tenantEntitlement.findUnique({where:{organizationId},select:{campaignLimit:true}});
 if(entitlement?.campaignLimit==null)return;
 const occupied=await tx.campaign.count({where:{organizationId,status:{not:'ARCHIVED'}}});
 if(occupied>=entitlement.campaignLimit)throw new ConflictException('Tenant active campaign limit reached');
}
