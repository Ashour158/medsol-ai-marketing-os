import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService,withMarketingTenant } from './prisma.service.js';
import type { EventTransport, PublishedEvent } from './outbox-publisher.service.js';
import { PIPELINE_SERVICE_ID,PRODUCTION_STAGE_APPROVED,STAGE_OWNERS,handoffEventId,nextStage,parseStageApprovedPayload } from './production-pipeline.js';
import { loadStageFacts } from './production-pipeline.service.js';

export const BRAIN_INTERNAL_EVENTS = ['BRAIN_AGENT_STEP_COMPLETED','BRAIN_RUN_REVIEW_REQUIRED',PRODUCTION_STAGE_APPROVED] as const;
const BRAIN_RUN_EVENTS=new Set<string>(['BRAIN_AGENT_STEP_COMPLETED','BRAIN_RUN_REVIEW_REQUIRED']);
const CONSUMER='brain-handoff-audit-v1';
const PIPELINE_CONSUMER='production-pipeline-handoff-v1';
type Tx=Prisma.TransactionClient;

/**
 * Exactly-once domain audit effect atop at-least-once outbox delivery.
 * Inbox idempotency and audit creation share a transaction.
 * Part XIV brain pipeline: an approved stage output (PRODUCTION_STAGE_APPROVED) is recorded as a handoff and becomes the
 * declared input of a NEW draft work item for the next stage in the tasks & requests owner; its owner is notified by outbox.
 * No network transport, channel publication, approval decision or AI model call is performed here.
 */
@Injectable()
export class BrainHandoffConsumer implements EventTransport {
 constructor(private readonly db:PrismaService){}
 private async claim(tx:Tx,event:PublishedEvent,consumer:string):Promise<boolean>{
  const prior=await tx.inboxEvent.findUnique({where:{
   organizationId_consumerName_eventId:{organizationId:event.organizationId,consumerName:consumer,eventId:event.eventId}
  }});
  if(prior?.status==='PROCESSED')return false;
  if(prior)throw new Error('Ambiguous inbox state requires operator investigation');
  await tx.inboxEvent.create({data:{
   organizationId:event.organizationId,eventId:event.eventId,consumerName:consumer,
   status:'PROCESSED',processedAt:new Date(),attempts:1
  }});
  return true;
 }
 async publish(event:PublishedEvent):Promise<void> {
  if(!event.organizationId||!event.eventId||!event.aggregateId||!event.correlationId||event.version!==1)throw new Error('Invalid brain handoff event');
  if(event.eventType===PRODUCTION_STAGE_APPROVED&&event.aggregateType==='Campaign')return this.productionHandoff(event);
  if(!BRAIN_RUN_EVENTS.has(event.eventType)||event.aggregateType!=='BrainRun')throw new Error('Invalid brain handoff event');
  await withMarketingTenant(this.db,event.organizationId,async tx=>{
    const run=await tx.brainRun.findFirst({where:{id:event.aggregateId,organizationId:event.organizationId},select:{id:true}});
    if(!run)throw new Error('Handoff owner not found in tenant');
    if(!await this.claim(tx,event,CONSUMER))return;
    await tx.auditEvent.create({data:{
      organizationId:event.organizationId,actorType:'SYSTEM',actorId:CONSUMER,
      action:event.eventType,objectType:'BrainRun',objectId:event.aggregateId,
      correlationId:event.correlationId,
      ...(event.causationId?{causationId:event.causationId}:{}),
      after:{eventId:event.eventId,eventType:event.eventType,version:event.version,
       externalEffectsAuthorized:false}
    }});
  });
 }
 /** Records the handoff and opens the next stage's draft work item with the approved output attached. Never approves. */
 private async productionHandoff(event:PublishedEvent):Promise<void>{
  const p=parseStageApprovedPayload(event.payload);
  if(p.campaignId!==event.aggregateId||event.eventId!==handoffEventId(p.campaignId,p.stage,p.approvedRef))throw new Error('Invalid brain handoff event');
  const org=event.organizationId,next=nextStage(p.stage);
  if(!next)throw new Error('Invalid brain handoff event');
  await withMarketingTenant(this.db,org,async tx=>{
   const {campaign,facts}=await loadStageFacts(tx,org,p.campaignId);
   if(!await this.claim(tx,event,PIPELINE_CONSUMER))return;
   const base={organizationId:org,actorType:'SYSTEM' as const,actorId:PIPELINE_CONSUMER,objectType:'Campaign',objectId:campaign.id,
    correlationId:event.correlationId,causationId:event.eventId};
   // The output must still be the approved one; a revoked or superseded approval is not handed on.
   if(facts[p.stage].approvedRef!==p.approvedRef){
    await tx.auditEvent.create({data:{...base,action:'PRODUCTION_HANDOFF_STALE',after:{stage:p.stage,approvedRef:p.approvedRef,
     currentApprovedRef:facts[p.stage].approvedRef,externalEffectsAuthorized:false}}});
    return;
   }
   const request=await tx.marketingWorkRequest.create({data:{organizationId:org,serviceId:PIPELINE_SERVICE_ID,requestedBy:p.requestedBy,
    title:(campaign.name.slice(0,80)+': '+STAGE_OWNERS[next].label+' from approved '+STAGE_OWNERS[p.stage].label).slice(0,160),
    details:{pipeline:true,campaignId:campaign.id,stage:next,fromStage:p.stage,
     declaredInput:{stage:p.stage,approvedRef:p.approvedRef,status:'APPROVED',output:p.approvedOutput},
     humanApprovalRequired:true,externalEffectsAuthorized:false} as Prisma.InputJsonValue}});
   await tx.auditEvent.create({data:{...base,action:'PRODUCTION_HANDOFF_RECORDED',after:{stage:p.stage,nextStage:next,approvedRef:p.approvedRef,
    workRequestId:request.id,externalEffectsAuthorized:false}}});
   await tx.outboxEvent.create({data:{organizationId:org,eventId:randomUUID(),eventType:'production.handoff.ready',aggregateType:'MarketingWorkRequest',
    aggregateId:request.id,correlationId:event.correlationId,causationId:event.eventId,
    payload:{campaignId:campaign.id,stage:next,fromStage:p.stage,requestId:request.id,ownerId:p.requestedBy,externalEffectsAuthorized:false}}});
  });
 }
}
