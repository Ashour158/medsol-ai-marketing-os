// Blueprint: WF05/WF39/S03
import {brandWhere,requireBrand,requireCampaignBrand,type BrandScope} from './brand-access.js';
import {assertCampaignQuotaIn} from './y2-seat-entitlement.js';
import {loadPortfolio} from './campaign-portfolio.js';
import {approvalExpiryIn,lockGateRows,blockingFailures,campaignFacts,gatesFor,hasBlockingGates,NEXT_ACTION} from './campaign-phase.js';
import {X1CommercialOperations} from './x1-commercial-operations.js';
import {X2EventOperations} from './x2-event-operations.js';
import {X2FieldOperations} from './x2-field-operations.js';
import {X2EngagementOperations,X2AgreementOperations} from './x2-engagement-agreements.js';
import {EarnedMediaOperations} from './e36-earned-media.js';
import {snapshotApprovalSteps,approvalMetadataContext} from './c1-approval-steps.js';
import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import type {VerifiedIdentity} from './oidc-identity.js';
import {assertActorPermissionInTenantTransaction} from './tenant-role-policy.service.js';
import {SYNTHETIC_CAMPAIGN_PLAN,normalizeChannelPlan,channelPlanId,buildChannelPlan,readChannelPlan,validateChannelPlanApproval,CHANNEL_REHEARSAL_COMMAND,channelRehearsalCommandId,normalizeChannelRehearsal,buildChannelRehearsal} from './synthetic-campaign-channel-plan.js';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {OutboxService} from './outbox.service.js';
import {assertCampaignTransition,CAMPAIGN_TRANSITIONS} from '@medsol/domain';
import {CreateCampaignCommand,TransitionCampaignCommand} from '@medsol/contracts';
import {randomUUID} from 'node:crypto';

/** A campaign may only anchor on an ACTIVE objective; a draft or in-review one is a state conflict, not a missing record. */
export const OBJECTIVE_NOT_ACTIVE='Objective is not active yet: submit it for approval and have a second person approve it';
/** The person who created a campaign (from its audit trail): the maker whose line manager approves when an agent submits it. */
async function campaignCreator(tx:Prisma.TransactionClient,org:string,campaignId:string){
 const row=await tx.auditEvent.findFirst({where:{organizationId:org,objectType:'Campaign',objectId:campaignId,action:'CAMPAIGN_CREATED',actorType:'HUMAN'},select:{actorId:true}});
 return row?.actorId??undefined;
}
/** Pending campaign approval requests past their validity window become REJECTED by the system (audited), never approved. */
async function expireLapsedCampaignApprovals(tx:Prisma.TransactionClient,org:string,campaignId:string,correlationId:string,now=new Date()){
 const lapsed=await tx.approval.findMany({where:{organizationId:org,objectType:'Campaign',objectId:campaignId,decision:'PENDING',scopeExpiresAt:{lte:now}},select:{id:true}});
 for(const a of lapsed){
  const n=await tx.approval.updateMany({where:{id:a.id,organizationId:org,decision:'PENDING'},data:{decision:'REJECTED',decidedBy:'SYSTEM:approval-expiry',decidedAt:now}});
  if(n.count)await tx.auditEvent.create({data:{organizationId:org,actorType:'SYSTEM',actorId:'approval-expiry',action:'APPROVAL_EXPIRED',objectType:'Approval',objectId:a.id,correlationId,after:{decision:'REJECTED',reason:'approvals.expiryHours elapsed'}}});
 }
}
/** An idempotency key replays only the same kind of command; reusing it for another command is a conflict. */
export function assertReceiptCommandType(receipt:{commandType:string}|null,expected:string){
 if(receipt&&receipt.commandType!==expected)
  throw new ConflictException('This command id was already used for a different action; send a new command id');
}
@Injectable()
export class CampaignService{
 commercialOperations(){return new X1CommercialOperations(this.db);}
 eventOperations(){return new X2EventOperations(this.db);}
 fieldOperations(){return new X2FieldOperations(this.db);}
 engagementOperations(){return new X2EngagementOperations(this.db);}
 agreementOperations(){return new X2AgreementOperations(this.db);}
 earnedMediaOperations(){return new EarnedMediaOperations(this.db);}
 constructor(private readonly db:PrismaService,private readonly outbox:OutboxService){}
 async proposeChannelPlan(org:string,identity:VerifiedIdentity,campaignId:string,raw:unknown){
  if(!identity||identity.organizationId!==org||!identity.subject)throw new ForbiddenException('Verified tenant channel operator required');
  const input=normalizeChannelPlan(raw),approvalId=channelPlanId(org,input.requestKey);
  for(let attempt=0;attempt<3;attempt++)try{
   return await withMarketingTenant(this.db,org,async tx=>{
    await assertActorPermissionInTenantTransaction(tx,identity,'MANAGE_CAMPAIGN');
    const prior=await tx.approval.findFirst({where:{organizationId:org,id:approvalId}});
    if(prior){
     const s=readChannelPlan(prior);
     if(s.requestedBy!==identity.userId||s.campaignId!==campaignId||JSON.stringify(s.input)!==JSON.stringify(input))throw new ConflictException('Immutable channel plan key already used');
     return{approvalId,decision:prior.decision,...s,replayed:true};
    }
    const {scope,scopeDigest}=await buildChannelPlan(tx,org,identity.userId,campaignId,input,new Date());
    await tx.approval.create({data:{id:approvalId,organizationId:org,objectType:SYNTHETIC_CAMPAIGN_PLAN,objectId:campaignId,
     requiredAuthority:'HUMAN_MARKETING_AUTHORITY',riskLevel:'R2',requestedBy:identity.userId,scope,scopeDigest,scopeExpiresAt:new Date(input.expiresAt)}});
    await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:'SYNTHETIC_CHANNEL_PLAN_PROPOSED',
     objectType:SYNTHETIC_CAMPAIGN_PLAN,objectId:campaignId,correlationId:approvalId,after:{scopeDigest,kind:input.kind,externalEffectsAuthorized:false}}});
    return{approvalId,decision:'PENDING',...scope,replayed:false};
   },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  }catch(e){const code=(e as {code?:string})?.code;if(code==='P2034'&&attempt<2)continue;
   if(code==='P2034'||code==='P2002')throw new ConflictException('Concurrent channel plan; refresh and retry same key');throw e;}
  throw new ConflictException('Channel proposal retry limit');
 }
 async rehearseChannelPlan(org:string,identity:VerifiedIdentity,campaignId:string,approvalId:string,raw:unknown){
  if(!identity||identity.organizationId!==org||!identity.subject)throw new ForbiddenException('Verified tenant channel operator required');
  const scenario=normalizeChannelRehearsal(raw),commandId=channelRehearsalCommandId(org,approvalId);
  for(let attempt=0;attempt<3;attempt++)try{
   return await withMarketingTenant(this.db,org,async tx=>{
    await assertActorPermissionInTenantTransaction(tx,identity,'MANAGE_CAMPAIGN');
    const a=await tx.approval.findFirst({where:{organizationId:org,id:approvalId,objectType:SYNTHETIC_CAMPAIGN_PLAN,objectId:campaignId}});
    if(!a)throw new NotFoundException('Tenant channel plan not found');
    const result=buildChannelRehearsal(a,scenario);
    const prior=await tx.commandReceipt.findUnique({where:{organizationId_commandId:{organizationId:org,commandId}}});
    if(prior){
     const saved=prior.response as Record<string,unknown>|null;
     if(prior.commandType!==CHANNEL_REHEARSAL_COMMAND||saved?.fixtureReference!==result.fixtureReference||saved?.scopeDigest!==result.scopeDigest||saved?.externalEffectsAuthorized!==false)
      throw new ConflictException('One rehearsal per approved scope; changed scenario cannot be retried');
     return {...result,replayed:true,historicalOnly:true};
    }
    await validateChannelPlanApproval(tx,a,new Date());
    await tx.commandReceipt.create({data:{organizationId:org,commandId,commandType:CHANNEL_REHEARSAL_COMMAND,correlationId:approvalId,status:'COMPLETED',response:result}});
    await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:'SYNTHETIC_CHANNEL_REHEARSAL_RECORDED',
     objectType:SYNTHETIC_CAMPAIGN_PLAN,objectId:campaignId,correlationId:approvalId,after:result}});
    return{...result,replayed:false,historicalOnly:true};
   },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  }catch(e){const code=(e as {code?:string})?.code;if(code==='P2034'&&attempt<2)continue;
   if(code==='P2034'||code==='P2002')throw new ConflictException('Concurrent synthetic rehearsal; refresh same scope');throw e;}
  throw new ConflictException('Synthetic rehearsal retry limit');
 }
 async channelPlans(org:string,identity:VerifiedIdentity,campaignId:string){
  if(!identity||identity.organizationId!==org||!identity.subject)throw new ForbiddenException('Verified tenant channel reviewer required');
  return withMarketingTenant(this.db,org,async tx=>{
   await assertActorPermissionInTenantTransaction(tx,identity,'READ_AUDIT');
   if(!await tx.campaign.findFirst({where:{organizationId:org,id:campaignId},select:{id:true}}))throw new NotFoundException('Tenant campaign not found');
   const rows=await tx.approval.findMany({where:{organizationId:org,objectType:SYNTHETIC_CAMPAIGN_PLAN,objectId:campaignId},orderBy:[{createdAt:'desc'},{id:'asc'}],take:101});
   const visible=rows.slice(0,100),keys=visible.map(a=>channelRehearsalCommandId(org,a.id));
   const receipts=keys.length?await tx.commandReceipt.findMany({where:{organizationId:org,commandType:CHANNEL_REHEARSAL_COMMAND,commandId:{in:keys}}}):[];
   return{plans:visible.map(a=>{
    const receipt=receipts.find(x=>x.commandId===channelRehearsalCommandId(org,a.id)),saved=receipt?.response as Record<string,unknown>|null|undefined;
    const rehearsal=saved?buildChannelRehearsal(a,normalizeChannelRehearsal({fixtureOnly:true,scenario:saved.scenario})):null;
    if(rehearsal&&(saved?.fixtureReference!==rehearsal.fixtureReference||saved?.scopeDigest!==rehearsal.scopeDigest||saved?.externalEffectsAuthorized!==false))throw new ConflictException('Invalid historical channel rehearsal evidence');
    return{approvalId:a.id,decision:a.decision,...readChannelPlan(a),rehearsal,historicalOnly:true,expired:!!a.scopeExpiresAt&&a.scopeExpiresAt<=new Date()};
   }),windowCapped:rows.length>100,externalEffectsAuthorized:false};
  });
 }
 async create(cmd:CreateCampaignCommand,actorId?:string,scope:BrandScope='ALL'){
  const prior=await withMarketingTenant(this.db,cmd.organizationId,async tx=>{
   requireBrand(scope,cmd.brandId);
   const receipt=await tx.commandReceipt.findUnique({where:{organizationId_commandId:{organizationId:cmd.organizationId,commandId:cmd.commandId}}});
   assertReceiptCommandType(receipt,'CreateCampaign');
   if(receipt&&scope!=='ALL'){
    const response=receipt.response as {campaignId?:string}|null;
    if(!response?.campaignId)throw new NotFoundException('Campaign not found in your brands');
    await requireCampaignBrand(tx,cmd.organizationId,response.campaignId,scope);
   }
   return receipt;
  });if(prior)return prior.response;
  return this.db.$transaction(async tx=>{
   await tx.$queryRaw`SELECT set_config('app.marketing_tenant_id', ${cmd.organizationId}, true)`;
   // Objectives are company-level (not brand-owned): any active objective may anchor a campaign; the brand check below scopes the campaign.
   const objective=await tx.marketingObjective.findFirst({where:{id:cmd.objectiveId,organizationId:cmd.organizationId},select:{id:true,status:true}});
   if(!objective)throw new NotFoundException('Objective not found in tenant');
   if(objective.status!=='ACTIVE')throw new ConflictException(OBJECTIVE_NOT_ACTIVE);
   if(cmd.productId){const p=await tx.marketingProduct.findFirst({where:{id:cmd.productId,organizationId:cmd.organizationId}});if(!p)throw new NotFoundException('Product not found in tenant')}
   if(cmd.brandId){const b=await tx.brand.findFirst({where:{organizationId:cmd.organizationId,id:cmd.brandId,status:'ACTIVE'}});if(!b)throw new NotFoundException('Active campaign brand not found in tenant')}
   const dup=await tx.campaign.findUnique({where:{organizationId_code:{organizationId:cmd.organizationId,code:cmd.code}}});if(dup)throw new ConflictException('Campaign code already exists');
   await assertCampaignQuotaIn(tx,cmd.organizationId);
   const c=await tx.campaign.create({data:{organizationId:cmd.organizationId,code:cmd.code,name:cmd.name,objectiveId:cmd.objectiveId,...(cmd.brandId ? {brandId:cmd.brandId}:{}),...(cmd.productId ? {productId:cmd.productId} : {}),riskLevel:cmd.riskLevel,status:'IDEA'}});
   const response={campaignId:c.id,status:c.status,version:c.version};
   await tx.commandReceipt.create({data:{organizationId:cmd.organizationId,commandId:cmd.commandId,commandType:'CreateCampaign',correlationId:cmd.correlationId,status:'COMPLETED',response}});
   await tx.auditEvent.create({data:{organizationId:cmd.organizationId,actorType:actorId?'HUMAN':'AGENT',actorId:actorId??'MKT-OPS-001',action:'CAMPAIGN_CREATED',objectType:'Campaign',objectId:c.id,after:c as any,correlationId:cmd.correlationId,...(cmd.causationId ? {causationId:cmd.causationId} : {})}});
   await this.outbox.enqueue(tx,{organizationId:cmd.organizationId,eventId:randomUUID(),eventType:'CampaignCreated',aggregateType:'Campaign',aggregateId:c.id,payload:{campaignId:c.id,code:c.code,status:c.status},correlationId:cmd.correlationId,...(cmd.causationId ? {causationId:cmd.causationId} : {})});
   return response;
  });
 }
 async transition(cmd:TransitionCampaignCommand,actorId?:string,scope:BrandScope='ALL'){
  if(scope!=='ALL'&&cmd.workflowExecutionId)throw new ForbiddenException('Scoped campaign transitions do not accept a workflow reference');
  const prior=await withMarketingTenant(this.db,cmd.organizationId,async tx=>{
   await requireCampaignBrand(tx,cmd.organizationId,cmd.campaignId,scope);
   const receipt=await tx.commandReceipt.findUnique({where:{organizationId_commandId:{organizationId:cmd.organizationId,commandId:cmd.commandId}}});
   assertReceiptCommandType(receipt,'TransitionCampaign');
   if(receipt&&scope!=='ALL'){
    const response=receipt.response as {campaignId?:string}|null;
    if(!response?.campaignId)throw new NotFoundException('Campaign not found in your brands');
    await requireCampaignBrand(tx,cmd.organizationId,response.campaignId,scope);
   }
   return receipt;
  });if(prior)return prior.response;
  return this.db.$transaction(async tx=>{
   await tx.$queryRaw`SELECT set_config('app.marketing_tenant_id', ${cmd.organizationId}, true)`;
   const c=await tx.campaign.findFirst({where:{id:cmd.campaignId,organizationId:cmd.organizationId,...brandWhere(scope)}});if(!c)throw new NotFoundException('Campaign not found in tenant');
   if(cmd.expectedVersion!==undefined && c.version!==cmd.expectedVersion)throw new ConflictException('Campaign version is stale; refresh the authoritative campaign state before retrying');
   try{assertCampaignTransition(c.status,cmd.to)}catch(e){throw new BadRequestException((e as Error).message)}
   if(cmd.to==='APPROVAL_PENDING'){
    await expireLapsedCampaignApprovals(tx,c.organizationId,c.id,cmd.correlationId);
    const existing=await tx.approval.findFirst({where:{organizationId:c.organizationId,objectType:'Campaign',objectId:c.id,decision:'PENDING'}});
    if(!existing)await tx.approval.create({data:{organizationId:c.organizationId,objectType:'Campaign',objectId:c.id,requiredAuthority:'HUMAN_MARKETING_AUTHORITY',riskLevel:c.riskLevel,requestedBy:actorId??'MKT-OPS-001',scopeExpiresAt:await approvalExpiryIn(tx,c.organizationId),requiredSteps:await snapshotApprovalSteps(tx,c.organizationId,{objectType:'CAMPAIGN',risk:c.riskLevel,...approvalMetadataContext(c.metadata)},actorId??await campaignCreator(tx,c.organizationId,c.id)),...(cmd.workflowExecutionId ? {workflowExecutionId:cmd.workflowExecutionId} : {})}});
    else if(cmd.workflowExecutionId && !existing.workflowExecutionId)await tx.approval.update({where:{id:existing.id},data:{workflowExecutionId:cmd.workflowExecutionId}});
   }
   if(hasBlockingGates(cmd.to,c.status)||cmd.to==='APPROVAL_PENDING'){await lockGateRows(tx,cmd.organizationId,c.id,cmd.to);const failed=blockingFailures(cmd.to,await campaignFacts(tx,cmd.organizationId,c.id),c.status);
    if(failed.length)throw new BadRequestException('Before moving to '+cmd.to+': '+failed.map(x=>x.label).join('; '));}
   // Rework after a lapsed request: close it (system-recorded expiry) so the resubmission starts a fresh request.
   if(cmd.to==='PROPOSED'&&c.status==='APPROVAL_PENDING')await expireLapsedCampaignApprovals(tx,cmd.organizationId,c.id,cmd.correlationId);
   if(cmd.to==='APPROVED')throw new BadRequestException('Campaign approval must be executed through the authoritative ApprovalService with a recorded human decision');
   const changed=await tx.campaign.updateMany({where:{id:c.id,organizationId:cmd.organizationId,version:c.version,status:c.status},data:{status:cmd.to,version:{increment:1}}});
   if(changed.count!==1)throw new ConflictException('Campaign changed concurrently; reload and retry');
   const next=await tx.campaign.findUniqueOrThrow({where:{id:c.id}});
   const response={campaignId:c.id,status:next.status,version:next.version};
   await tx.commandReceipt.create({data:{organizationId:cmd.organizationId,commandId:cmd.commandId,commandType:'TransitionCampaign',correlationId:cmd.correlationId,status:'COMPLETED',response}});
   await tx.auditEvent.create({data:{organizationId:cmd.organizationId,actorType:actorId?'HUMAN':'AGENT',actorId:actorId??'MKT-OPS-001',action:'CAMPAIGN_STATUS_CHANGED',objectType:'Campaign',objectId:c.id,before:{status:c.status,version:c.version},after:{status:next.status,version:next.version},correlationId:cmd.correlationId,...(cmd.causationId ? {causationId:cmd.causationId} : {})}});
   await this.outbox.enqueue(tx,{organizationId:cmd.organizationId,eventId:randomUUID(),eventType:'CampaignStatusChanged',aggregateType:'Campaign',aggregateId:c.id,payload:{campaignId:c.id,from:c.status,to:next.status,version:next.version},correlationId:cmd.correlationId,...(cmd.causationId ? {causationId:cmd.causationId} : {}),version:next.version});
   return response;
  });
 }
 /** Where a campaign stands: the next action, and each possible move with the gates it must pass. */
 async phase(org:string,campaignId:string,scope:BrandScope='ALL'){
  if(typeof campaignId!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(campaignId))throw new BadRequestException('Invalid campaign');
  return withMarketingTenant(this.db,org,async tx=>{
   const c=await tx.campaign.findFirst({where:{id:campaignId,organizationId:org,...brandWhere(scope)},select:{id:true,status:true,version:true}});
   if(!c)throw new NotFoundException('Campaign not found in tenant');
   const facts=await campaignFacts(tx,org,c.id);
   const moves=(CAMPAIGN_TRANSITIONS[c.status]??[]).filter(to=>to!=='APPROVED').map(to=>{const gates=gatesFor(to,facts,c.status);return{to,gates,ready:gates.every(x=>x.ok||!x.blocking)};});
   return{campaignId:c.id,status:c.status,version:c.version,next:NEXT_ACTION[c.status]??null,moves,facts,externalEffectsAuthorized:false as const};
  });
 }
 /** E06/WF65: the whole board in one read (phase, budget against spend, reviewed results, lessons). */
 portfolio(org:string,scope:BrandScope='ALL'){return withMarketingTenant(this.db,org,async tx=>{
  const portfolio=await loadPortfolio(tx,org,scope);
  if(scope==='ALL')return portfolio;
  const [brandOptions,objectiveOptions]=await Promise.all([
   tx.brand.findMany({where:{organizationId:org,id:{in:scope},status:'ACTIVE'},select:{id:true,name:true},orderBy:{name:'asc'}}),
   tx.marketingObjective.findMany({where:{organizationId:org,status:'ACTIVE'},select:{id:true,name:true,status:true},orderBy:{name:'asc'},take:200}),
  ]);
  return {...portfolio,brandRestricted:true,brandOptions,objectiveOptions};
 });}
}
