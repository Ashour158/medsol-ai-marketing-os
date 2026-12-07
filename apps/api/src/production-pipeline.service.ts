// Blueprint: E24/WF96/WF97
import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException} from '@nestjs/common';
import type {Prisma} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {holdsFine} from './effective-permissions.js';
import {loadApprovedCampaignContext} from './campaign-context.js';
import {PIPELINE_SERVICE_ID,PIPELINE_STAGES,PRODUCTION_STAGE_APPROVED,STAGE_OWNERS,deriveStages,handoffEventId,modelMode,nextStage,
 pipelineStage,type PipelineStage,type StageApprovedPayload,type StageFacts} from './production-pipeline.js';

type Tx=Prisma.TransactionClient;
const ID=/^[A-Za-z0-9_-]{1,128}$/;
const none=():StageFacts=>({approvedRef:null,approvedOutput:null,inReview:false,draft:false,rejected:false});
const obj=(x:unknown)=>(x&&typeof x==='object'&&!Array.isArray(x)?x:{}) as Record<string,unknown>;

/** Reads each stage's state from its existing owner, inside the caller's tenant transaction. Read-only. */
export async function loadStageFacts(tx:Tx,org:string,campaignId:string){
 const c=await tx.campaign.findFirst({where:{organizationId:org,id:campaignId},select:{id:true,name:true,brandId:true}});
 if(!c)throw new NotFoundException('Campaign not found');
 const f=Object.fromEntries(PIPELINE_STAGES.map(s=>[s,none()])) as Record<PipelineStage,StageFacts>;
 // strategy: the governed CAMPAIGN_STRATEGY profile (E06 / K6 owner)
 const profiles=await tx.governedProfile.findMany({where:{organizationId:org,kind:'CAMPAIGN_STRATEGY',scopeKey:c.id},orderBy:{version:'desc'},take:20});
 const sp=profiles.find(p=>p.status==='APPROVED');
 f.strategy={approvedRef:sp?.id??null,approvedOutput:sp?{profileId:sp.id,version:sp.version,digest:sp.digest,content:sp.content}:null,
  inReview:profiles.some(p=>p.status==='IN_REVIEW'),draft:profiles.some(p=>p.status==='DRAFT'),rejected:profiles[0]?.status==='REJECTED'};
 // brief and later work items: pipeline requests in the tasks & requests owner (accepted delivery = approved brief)
 const briefs=await tx.marketingWorkRequest.findMany({where:{organizationId:org,serviceId:PIPELINE_SERVICE_ID,
  AND:[{details:{path:['campaignId'],equals:c.id}},{details:{path:['stage'],equals:'brief'}}]},orderBy:{updatedAt:'desc'},take:20});
 const ab=briefs.find(b=>b.status==='DELIVERY_ACCEPTED');
 f.brief={approvedRef:ab?.id??null,approvedOutput:ab?{requestId:ab.id,title:ab.title,details:ab.details,version:ab.version}:null,
  inReview:briefs.some(b=>b.status==='TRIAGED'),draft:briefs.some(b=>b.status==='NEW'),rejected:briefs[0]?.status==='DELIVERY_REJECTED'};
 // copy: copy variants of this campaign (content lifecycle owner)
 const copies=await tx.copyVariant.findMany({where:{organizationId:org,campaignId:c.id},orderBy:{updatedAt:'desc'},take:50});
 const ac=copies.find(x=>x.status==='APPROVED');
 f.copy={approvedRef:ac?.id??null,approvedOutput:ac?{copyVariantId:ac.id,version:ac.version,channel:ac.channel,content:ac.content}:null,
  inReview:copies.some(x=>x.status==='IN_REVIEW'),draft:copies.some(x=>x.status==='DRAFT'),rejected:copies[0]?.status==='REJECTED'};
 if(c.brandId){
  // creative / storyboard: motion storyboards and creative revision approvals of the campaign's brand
  const motions=await tx.motionProject.findMany({where:{organizationId:org,brandId:c.brandId},orderBy:{updatedAt:'desc'},take:50});
  const revApprovals=await tx.approval.findMany({where:{organizationId:org,objectType:'CreativeAssetRevision',creativeAssetRevision:{asset:{brandId:c.brandId}}},
   orderBy:{createdAt:'desc'},take:50,select:{id:true,decision:true,scopeExpiresAt:true,creativeAssetRevisionId:true,decidedAt:true}});
  const am=motions.find(m=>m.status==='APPROVED'),ar=revApprovals.find(a=>a.decision==='APPROVED');
  const assets=await tx.creativeAsset.count({where:{organizationId:org,brandId:c.brandId}});
  f.creative={approvedRef:am?.id??ar?.creativeAssetRevisionId??null,
   approvedOutput:am?{motionProjectId:am.id,storyboardDigest:am.storyboardDigest,title:am.title}:ar?{creativeAssetRevisionId:ar.creativeAssetRevisionId,approvalId:ar.id}:null,
   inReview:motions.some(m=>m.status==='IN_REVIEW')||revApprovals.some(a=>a.decision==='PENDING'),draft:motions.some(m=>m.status==='DRAFT')||assets>0,
   rejected:revApprovals[0]?.decision==='REJECTED'};
  // approval: the unexpired creative revision approval that publication preparation requires, together with approved copy
  const now=new Date(),live=revApprovals.find(a=>a.decision==='APPROVED'&&(!a.scopeExpiresAt||a.scopeExpiresAt>now));
  f.approval={approvedRef:live&&ac?live.id:null,approvedOutput:live&&ac?{approvalId:live.id,creativeAssetRevisionId:live.creativeAssetRevisionId,copyVariantId:ac.id}:null,
   inReview:revApprovals.some(a=>a.decision==='PENDING'),draft:false,rejected:false};
 }
 // publication preparation: prepared campaign publications (dispatch is a separate governed step)
 const pubs=await tx.campaignPublication.findMany({where:{organizationId:org,campaignId:c.id},orderBy:{createdAt:'desc'},take:20,select:{id:true,status:true,approvalId:true}});
 f.publication={approvedRef:pubs[0]?.id??null,approvedOutput:pubs[0]?{publicationId:pubs[0].id,status:pubs[0].status}:null,inReview:false,draft:false,rejected:false};
 return{campaign:c,facts:f};
}

/** Blueprint v2.8 Part XIV brain pipeline: per-campaign production pipeline view and human-triggered handoffs. */
@Injectable()
export class ProductionPipelineService{
 constructor(private readonly db:PrismaService){}
 private id(x:unknown){if(typeof x!=='string'||!ID.test(x))throw new BadRequestException('Invalid campaign id');return x;}
 async view(identity:VerifiedIdentity,campaignId:unknown){
  if(!holdsFine(identity,'campaign:view'))throw new ForbiddenException('campaign:view required');
  const id=this.id(campaignId),org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   const {campaign,facts}=await loadStageFacts(tx,org,id);
   const ctx=await loadApprovedCampaignContext(tx,identity,id);
   const ids=PIPELINE_STAGES.flatMap(s=>facts[s].approvedRef?[handoffEventId(id,s,facts[s].approvedRef)]:[]);
   const queued=ids.length?await tx.outboxEvent.findMany({where:{organizationId:org,eventId:{in:ids}},select:{eventId:true}}):[];
   const done=new Set(queued.map(q=>q.eventId.split(':').slice(2).join(':')));
   const stages=deriveStages(facts,done);
   const requests=await tx.marketingWorkRequest.findMany({where:{organizationId:org,serviceId:PIPELINE_SERVICE_ID,details:{path:['campaignId'],equals:id}},
    orderBy:{createdAt:'desc'},take:50,select:{id:true,title:true,status:true,details:true,createdAt:true}});
   return{campaign:{id:campaign.id,name:campaign.name},stages,missingApprovals:ctx.missing,strategyApproved:ctx.strategyApproved,
    workItems:requests.map(r=>({id:r.id,title:r.title,status:r.status,stage:obj(r.details).stage??null,fromStage:obj(r.details).fromStage??null,createdAt:r.createdAt})),
    canHandoff:holdsFine(identity,'campaign:edit'),modelMode:modelMode(),autoApproval:false as const,externalEffectsAuthorized:false as const};
  });
 }
 /** A person hands an approved stage output to the next stage. Queues one outbox event per approved output (idempotent). */
 async handoff(identity:VerifiedIdentity,campaignId:unknown,body:unknown){
  if(!holdsFine(identity,'campaign:edit'))throw new ForbiddenException('campaign:edit required');
  const b=obj(body);
  if(Object.hasOwn(b,'organizationId'))throw new BadRequestException('organizationId comes from your sign-in, not the request');
  const id=this.id(campaignId),org=identity.organizationId,stage=pipelineStage(b.stage);
  if(!nextStage(stage))throw new BadRequestException('Publication preparation is the last stage; dispatch stays a separate governed step');
  return withMarketingTenant(this.db,org,async tx=>{
   const {facts}=await loadStageFacts(tx,org,id);
   const f=facts[stage];
   if(!f.approvedRef||!f.approvedOutput)throw new ConflictException('The '+STAGE_OWNERS[stage].label+' is not approved yet; only approved output can be handed off');
   const eventId=handoffEventId(id,stage,f.approvedRef);
   const prior=await tx.outboxEvent.findUnique({where:{organizationId_eventId:{organizationId:org,eventId}},select:{id:true}});
   if(prior)return{queued:false,alreadyHandedOff:true,eventId,externalEffectsAuthorized:false as const};
   const payload:StageApprovedPayload={campaignId:id,stage,approvedRef:f.approvedRef,approvedOutput:f.approvedOutput,requestedBy:identity.userId};
   const correlationId=randomUUID();
   await tx.outboxEvent.create({data:{organizationId:org,eventId,eventType:PRODUCTION_STAGE_APPROVED,aggregateType:'Campaign',aggregateId:id,
    payload:payload as unknown as Prisma.InputJsonValue,correlationId}});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:'PRODUCTION_HANDOFF_REQUESTED',objectType:'Campaign',
    objectId:id,correlationId,after:{stage,approvedRef:f.approvedRef,eventId,externalEffectsAuthorized:false}}});
   return{queued:true,alreadyHandedOff:false,eventId,externalEffectsAuthorized:false as const};
  });
 }
}
