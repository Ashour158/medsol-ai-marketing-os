import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import {isExactCreativeScope} from './exact-creative-scope.js';
import {submitCreativeApprovalIn} from './creative-asset.service.js';

/**
 * Close-out round 2 (E07/E08): coordinated changes to the approved editorial calendar.
 * The scheduled time is part of an exact creative approval, so a slot is never edited in place: moving it requests a new
 * exact approval for the same content, channel, destination and audience at the new time. When an independent reviewer
 * approves it, the old slot is superseded and a prepared (not yet dispatched) publication for it is cancelled.
 * Nothing is posted or sent from this system.
 */
type Tx=Prisma.TransactionClient;
export const RESCHEDULE_SOURCES=['MANUAL','CONFLICT_SUGGESTION'] as const;
export type RescheduleSource=typeof RESCHEDULE_SOURCES[number];

/** The new approval window keeps the old window's length after the new scheduled time. */
export function shiftedWindow(scope:{scheduledAt:string;expiresAt:string},to:Date){
 const length=Date.parse(scope.expiresAt)-Date.parse(scope.scheduledAt);
 return{scheduledAt:to.toISOString(),expiresAt:new Date(to.getTime()+length).toISOString()};
}
export function parseRescheduleTime(raw:unknown,now:Date){
 if(typeof raw!=='string'||!Number.isFinite(Date.parse(raw))||new Date(raw).toISOString()!==raw)throw new BadRequestException('scheduledAt must be an exact UTC ISO time');
 const t=new Date(raw);
 if(t.getTime()<=now.getTime()+5*60_000)throw new BadRequestException('The new time must be at least five minutes ahead');
 if(t.getTime()%(15*60_000)!==0)throw new BadRequestException('Use a 15-minute boundary for the new time');
 return t;
}

export async function supersededApprovalIds(tx:Tx,org:string,approvalIds:readonly string[]){
 if(!approvalIds.length)return new Set<string>();
 const rows=await tx.calendarReschedule.findMany({where:{organizationId:org,fromApprovalId:{in:[...approvalIds]},status:'APPLIED'},select:{fromApprovalId:true}});
 return new Set(rows.map(r=>r.fromApprovalId));
}

export async function requestRescheduleIn(tx:Tx,org:string,actorId:string,p:{approvalId:string;scheduledAt:Date;reason:string;source:RescheduleSource}){
 await tx.$queryRaw`SELECT "id" FROM "Approval" WHERE "organizationId"=${org} AND "id"=${p.approvalId} FOR UPDATE`;
 const from=await tx.approval.findFirst({where:{organizationId:org,id:p.approvalId,objectType:'CreativeAssetRevision'},include:{publications:{select:{id:true,status:true}}}});
 if(!from)throw new NotFoundException('Approved calendar slot not found');
 if(from.decision!=='APPROVED'&&from.decision!=='APPROVED_WITH_CONDITIONS')throw new ConflictException('Only an approved slot can be moved; change a pending request instead');
 const scope=from.scope;
 if(!isExactCreativeScope(scope))throw new ConflictException('The slot has no exact approval scope');
 if(Date.parse(scope.scheduledAt)<=Date.now())throw new ConflictException('The slot time has already passed');
 if(scope.scheduledAt===p.scheduledAt.toISOString())throw new BadRequestException('The new time is the same as the current one');
 if((await supersededApprovalIds(tx,org,[from.id])).size)throw new ConflictException('This slot was already moved');
 if(await tx.calendarReschedule.findFirst({where:{organizationId:org,fromApprovalId:from.id,status:'PENDING'},select:{id:true}}))
  throw new ConflictException('A move of this slot is already waiting for approval');
 const busy=from.publications.find(x=>!['PREPARED','CANCELLED'].includes(x.status));
 if(busy)throw new ConflictException('The slot\'s publication is already '+busy.status.toLowerCase().replace(/_/g,' ')+'; it cannot be moved');
 const window=shiftedWindow(scope,p.scheduledAt);
 const requested=await submitCreativeApprovalIn(tx,org,actorId,scope.revisionId,{channel:scope.channel,destinationRef:scope.destinationRef,
  audienceRef:scope.audienceRef,policyVersion:scope.policyVersion,...window});
 if(requested.replay)throw new ConflictException('An identical approval request already exists for this content');
 const row=await tx.calendarReschedule.create({data:{organizationId:org,fromApprovalId:from.id,toApprovalId:requested.approvalId,
  fromScheduledAt:new Date(scope.scheduledAt),toScheduledAt:p.scheduledAt,source:p.source,reason:p.reason,requestedBy:actorId}});
 await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId,action:'CALENDAR_RESCHEDULE_REQUESTED',objectType:'CalendarReschedule',objectId:row.id,
  correlationId:from.id,after:{fromApprovalId:from.id,toApprovalId:requested.approvalId,from:scope.scheduledAt,to:window.scheduledAt,source:p.source,reason:p.reason,
   externalEffectsAuthorized:false}}});
 return{rescheduleId:row.id,fromApprovalId:from.id,toApprovalId:requested.approvalId,from:scope.scheduledAt,to:window.scheduledAt,status:'PENDING' as const,
  requiresIndependentApproval:true as const,externalEffectsAuthorized:false as const};
}

/** Called by the approval owner, in its decision transaction, after a creative approval is decided. */
export async function settleRescheduleIn(tx:Tx,org:string,approvalId:string,decision:string,actorId:string,correlationId:string){
 const r=await tx.calendarReschedule.findFirst({where:{organizationId:org,toApprovalId:approvalId,status:'PENDING'}});
 if(!r)return null;
 const now=new Date();
 if(decision!=='APPROVED'&&decision!=='APPROVED_WITH_CONDITIONS'){
  await tx.calendarReschedule.update({where:{id:r.id},data:{status:'REJECTED',decidedAt:now}});
  await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId,action:'CALENDAR_RESCHEDULE_REJECTED',objectType:'CalendarReschedule',objectId:r.id,correlationId,
   after:{fromApprovalId:r.fromApprovalId,toApprovalId:approvalId,externalEffectsAuthorized:false}}});
  return{status:'REJECTED' as const};
 }
 // A move cannot be applied once the old slot's publication went past "prepared": approving it would strand that
 // publication. Refusing here rolls back the approval decision, so the reviewer sees why and rejects the move instead.
 const advanced=await tx.campaignPublication.findFirst({where:{organizationId:org,approvalId:r.fromApprovalId,status:{notIn:['PREPARED','CANCELLED']}},select:{status:true}});
 if(advanced)throw new ConflictException('The original slot is already '+advanced.status.toLowerCase().replace(/_/g,' ')+'; reject this move instead of approving it');
 const prepared=await tx.campaignPublication.findFirst({where:{organizationId:org,approvalId:r.fromApprovalId,status:'PREPARED'}});
 if(prepared){
  const c=await tx.campaignPublication.updateMany({where:{organizationId:org,id:prepared.id,status:'PREPARED',version:prepared.version},data:{status:'CANCELLED',version:{increment:1}}});
  if(c.count!==1)throw new ConflictException('The old slot\'s publication changed concurrently');
  await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId,action:'CAMPAIGN_PUBLICATION_CANCELLED',objectType:'CampaignPublication',objectId:prepared.id,correlationId,
   before:{status:'PREPARED'},after:{status:'CANCELLED',reason:'Slot moved (reschedule '+r.id+')',externalEffectsAuthorized:false}}});
 }
 await tx.calendarReschedule.update({where:{id:r.id},data:{status:'APPLIED',decidedAt:now,cancelledPublicationId:prepared?.id??null}});
 await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId,action:'CALENDAR_RESCHEDULE_APPLIED',objectType:'CalendarReschedule',objectId:r.id,correlationId,
  after:{fromApprovalId:r.fromApprovalId,toApprovalId:approvalId,to:r.toScheduledAt.toISOString(),cancelledPublicationId:prepared?.id??null,externalEffectsAuthorized:false}}});
 return{status:'APPLIED' as const,cancelledPublicationId:prepared?.id??null};
}
