// Blueprint: E24/WF96/WF97
import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException} from '@nestjs/common';
import type {Prisma} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {holdsFine,resolveEffectivePermissions} from './effective-permissions.js';
import {loadApprovedCampaignContext} from './campaign-context.js';
import {effectiveSettingsInTransaction} from './settings.service.js';
import {campaignMemory,coordinate,stuckHours,type HandoffState,type StageCoordination} from './campaign-coordination.js';
import {PIPELINE_SERVICE_ID,PIPELINE_STAGES,PRODUCTION_STAGE_APPROVED,STAGE_OWNERS,deriveStages,handoffEventId,modelMode,nextStage,
 pipelineStage,type PipelineStage,type StageApprovedPayload,type StageFacts} from './production-pipeline.js';

type Tx=Prisma.TransactionClient;
const ID=/^[A-Za-z0-9_-]{1,128}$/;
const none=():StageFacts=>({approvedRef:null,approvedOutput:null,inReview:false,draft:false,rejected:false,since:null});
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
  inReview:profiles.some(p=>p.status==='IN_REVIEW'),draft:profiles.some(p=>p.status==='DRAFT'),rejected:profiles[0]?.status==='REJECTED',
  since:sp?(sp.decidedAt??sp.createdAt):(profiles[0]?.createdAt??null)};
 // brief and later work items: pipeline requests in the tasks & requests owner (accepted delivery = approved brief)
 const briefs=await tx.marketingWorkRequest.findMany({where:{organizationId:org,serviceId:PIPELINE_SERVICE_ID,
  AND:[{details:{path:['campaignId'],equals:c.id}},{details:{path:['stage'],equals:'brief'}}]},orderBy:{updatedAt:'desc'},take:20});
 const ab=briefs.find(b=>b.status==='DELIVERY_ACCEPTED');
 f.brief={approvedRef:ab?.id??null,approvedOutput:ab?{requestId:ab.id,title:ab.title,details:ab.details,version:ab.version}:null,
  inReview:briefs.some(b=>b.status==='TRIAGED'),draft:briefs.some(b=>b.status==='NEW'),rejected:briefs[0]?.status==='DELIVERY_REJECTED',
  since:(ab??briefs[0])?.updatedAt??null};
 // copy: copy variants of this campaign (content lifecycle owner)
 const copies=await tx.copyVariant.findMany({where:{organizationId:org,campaignId:c.id},orderBy:{updatedAt:'desc'},take:50});
 const ac=copies.find(x=>x.status==='APPROVED');
 f.copy={approvedRef:ac?.id??null,approvedOutput:ac?{copyVariantId:ac.id,version:ac.version,channel:ac.channel,content:ac.content}:null,
  inReview:copies.some(x=>x.status==='IN_REVIEW'),draft:copies.some(x=>x.status==='DRAFT'),rejected:copies[0]?.status==='REJECTED',
  since:(ac??copies[0])?.updatedAt??null};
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
   rejected:revApprovals[0]?.decision==='REJECTED',since:am?am.updatedAt:ar?(ar.decidedAt??null):(motions[0]?.updatedAt??null)};
  // approval: the unexpired creative revision approval that publication preparation requires, together with approved copy
  const now=new Date(),live=revApprovals.find(a=>a.decision==='APPROVED'&&(!a.scopeExpiresAt||a.scopeExpiresAt>now));
  f.approval={approvedRef:live&&ac?live.id:null,approvedOutput:live&&ac?{approvalId:live.id,creativeAssetRevisionId:live.creativeAssetRevisionId,copyVariantId:ac.id}:null,
   inReview:revApprovals.some(a=>a.decision==='PENDING'),draft:false,rejected:false,since:live?.decidedAt??null};
 }
 // publication preparation: prepared campaign publications (dispatch is a separate governed step)
 const pubs=await tx.campaignPublication.findMany({where:{organizationId:org,campaignId:c.id},orderBy:{createdAt:'desc'},take:20,select:{id:true,status:true,approvalId:true,createdAt:true}});
 f.publication={approvedRef:pubs[0]?.id??null,approvedOutput:pubs[0]?{publicationId:pubs[0].id,status:pubs[0].status}:null,inReview:false,draft:false,rejected:false,since:pubs[0]?.createdAt??null};
 return{campaign:c,facts:f};
}

/** Part XV (E24): stage views plus one coordination finding per stage, from the hand-off outbox rows. Read-only. */
export async function coordinateIn(tx:Tx,org:string,campaignId:string,facts:Record<PipelineStage,StageFacts>,ids:readonly string[],now:Date){
 const rows=ids.length?await tx.outboxEvent.findMany({where:{organizationId:org,eventId:{in:[...ids]}},
  select:{eventId:true,occurredAt:true,publishedAt:true,deadLetteredAt:true}}):[];
 const done=new Set(rows.map(q=>q.eventId.split(':').slice(2).join(':')));
 const handoffs=new Map<PipelineStage,HandoffState>(rows.map(r=>[r.eventId.split(':')[2] as PipelineStage,{queuedAt:r.occurredAt,publishedAt:r.publishedAt,deadLetteredAt:r.deadLetteredAt}]));
 const stages=deriveStages(facts,done);
 const settings=await effectiveSettingsInTransaction(tx,org) as Readonly<Record<string,unknown>>;
 return{stages,coordination:coordinate(stages,facts,handoffs,now,stuckHours(settings))};
}
export const handoffIds=(campaignId:string,facts:Record<PipelineStage,StageFacts>)=>
 PIPELINE_STAGES.flatMap(s=>facts[s].approvedRef?[handoffEventId(campaignId,s,facts[s].approvedRef)]:[]);
export const ACTIVE_CAMPAIGN_STATUSES=['APPROVED','PLANNING','IN_PRODUCTION','REVIEW','READY','LIVE','OPTIMIZING'] as const;
/** Coordination findings for the tenant's active campaigns (most recently updated first, bounded). */
export async function portfolioCoordination(tx:Tx,org:string,now:Date,limit=25,brandIds:readonly string[]|null=null){
 const campaigns=await tx.campaign.findMany({where:{organizationId:org,status:{in:[...ACTIVE_CAMPAIGN_STATUSES]},...(brandIds?{brandId:{in:[...brandIds]}}:{})},
  orderBy:{updatedAt:'desc'},take:limit,select:{id:true,name:true,status:true,brandId:true}});
 const out:{campaignId:string;name:string;status:string;brandId:string|null;issues:StageCoordination[]}[]=[];
 for(const c of campaigns){
  const {facts}=await loadStageFacts(tx,org,c.id);
  const {coordination}=await coordinateIn(tx,org,c.id,facts,handoffIds(c.id,facts),now);
  out.push({campaignId:c.id,name:c.name,status:c.status,brandId:c.brandId,issues:coordination.filter(x=>x.health!=='OK')});
 }
 return out;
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
   const ids=handoffIds(id,facts);
   const {stages,coordination}=await coordinateIn(tx,org,id,facts,ids,new Date());
   const requests=await tx.marketingWorkRequest.findMany({where:{organizationId:org,serviceId:PIPELINE_SERVICE_ID,details:{path:['campaignId'],equals:id}},
    orderBy:{createdAt:'desc'},take:50,select:{id:true,title:true,status:true,details:true,createdAt:true}});
   const permissions=(await resolveEffectivePermissions(tx,identity)).permissions;
   const report=permissions.includes('reports:view')
    ?await tx.marketingCampaignCloseout.findUnique({where:{organizationId_campaignId:{organizationId:org,campaignId:id}},select:{status:true,approvalId:true}})
    :undefined;
   const reportDecision=report?.status==='DRAFT'&&report.approvalId
    ?await tx.approval.findUnique({where:{organizationId_id:{organizationId:org,id:report.approvalId}},select:{decision:true}})
    :null;
   const reportStatus=reportDecision?.decision==='REJECTED'?'CHANGES_REQUESTED':report?.status??null;
   const schedule=facts.publication.approvedOutput?.status;
   return{campaign:{id:campaign.id,name:campaign.name},stages,coordination,memory:campaignMemory(facts),missingApprovals:ctx.missing,strategyApproved:ctx.strategyApproved,
    journey:{scheduleStatus:typeof schedule==='string'?schedule:null,...(report===undefined?{}:{reportStatus})},
    workItems:requests.map(r=>({id:r.id,title:r.title,status:r.status,stage:obj(r.details).stage??null,fromStage:obj(r.details).fromStage??null,createdAt:r.createdAt})),
    canHandoff:holdsFine(identity,'campaign:edit'),modelMode:modelMode(),autoApproval:false as const,externalEffectsAuthorized:false as const};
  });
 }
 /** Part XV (E24): campaigns needing attention, with the next action for each stuck or failed stage. */
 async coordination(identity:VerifiedIdentity){
  if(!holdsFine(identity,'campaign:view'))throw new ForbiddenException('campaign:view required');
  const org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   const scope=(await resolveEffectivePermissions(tx,identity)).brandScope,brands=scope==='ALL'?null:scope;
   const rows=await portfolioCoordination(tx,org,new Date(),25,brands);
   return{campaigns:rows.filter(r=>r.issues.length),checked:rows.length,autoAction:false as const,externalEffectsAuthorized:false as const};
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
