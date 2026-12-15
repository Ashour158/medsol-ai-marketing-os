// Blueprint: WF24/AG-PRICE
import {annualPlanMyTargets,annualPlanView,productionRequestForTarget,recordTargetProduction,reviewAnnualPlan,saveAnnualPlanDraft} from './annual-planning.js';
import {nextQuarterDraft,quarterBounds,quarterlyView,reviewQuarterObjective} from './quarterly-planning.js';
import {comparableBudget} from './configured-approval-gates.js';
import {snapshotApprovalSteps} from './c1-approval-steps.js';
import {X2CoopOperations} from './x2-engagement-agreements.js';
import { Injectable, BadRequestException, ForbiddenException, ConflictException, NotFoundException } from '@nestjs/common';
import {Prisma} from '@prisma/client';
import type {VerifiedIdentity} from './oidc-identity.js';
import {assertActorPermissionInTenantTransaction} from './tenant-role-policy.service.js';
import {SYNTHETIC_PRICING,normalizePriceProposal,priceProposalId,readPriceProposal,buildPriceProposal} from './synthetic-price-proposal.js';
import { PrismaService,withMarketingTenant } from './prisma.service.js';
// Close-out Z5b
import {authorize,identifier,str,user} from './x1-work-planning-domain.js';
import {legacyRoleTemplate} from '@medsol/contracts';

const OBJECTIVE_TEMPLATES=new Set(['org-admin','marketing-director','marketing-manager']);
@Injectable()
export class MarketingCatalogService {
  coopOperations(){return new X2CoopOperations(this.db);}
  constructor(private readonly db: PrismaService) {}
  async proposeSyntheticPrice(org:string,identity:VerifiedIdentity,raw:unknown){
    if(!identity||identity.organizationId!==org||!identity.subject)throw new ForbiddenException('Verified tenant pricing operator required');
    const input=normalizePriceProposal(raw),approvalId=priceProposalId(org,input.proposalKey);
    for(let attempt=0;attempt<3;attempt++)try{
     return await withMarketingTenant(this.db,org,async tx=>{
      await assertActorPermissionInTenantTransaction(tx,identity,'MANAGE_CAMPAIGN');
      const prior=await tx.approval.findFirst({where:{organizationId:org,id:approvalId}});
      if(prior){
       const scope=readPriceProposal(prior);
       if(scope.requestedBy!==identity.userId||JSON.stringify(scope.input)!==JSON.stringify(input))
        throw new ConflictException('Immutable synthetic price proposal key already used');
       return {approvalId,decision:prior.decision,...scope,replayed:true};
      }
      const now=new Date(),{scope,scopeDigest}=await buildPriceProposal(tx,org,identity.userId,input,now);
      const prices=await tx.marketProductEntitlement.findMany({where:{organizationId:org,productId:input.productId,status:'APPROVED',
       observedAt:{lte:now},validUntil:{gt:now}},select:{priceMinor:true,currency:true}});
      const authoritative=prices.length&&prices.every(p=>p.currency===prices[0]!.currency)?
       comparableBudget([{currency:prices[0]!.currency,plannedMinor:Math.max(...prices.map(p=>p.priceMinor))}]):{};
      const steps=await snapshotApprovalSteps(tx,org,{objectType:'PRICE_OFFER',risk:'R2',...authoritative},identity.userId,true);
      await tx.approval.create({data:{id:approvalId,organizationId:org,objectType:SYNTHETIC_PRICING,objectId:input.productId,
       requiredAuthority:'HUMAN_MARKETING_AUTHORITY',riskLevel:'R2',requestedBy:identity.userId,scope,scopeDigest,scopeExpiresAt:new Date(input.expiresAt),...(Array.isArray(steps)&&steps.length?{requiredSteps:steps}:{})}});
      await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:'SYNTHETIC_PRICING_PROPOSED',
       objectType:SYNTHETIC_PRICING,objectId:input.productId,correlationId:approvalId,after:{scopeDigest,scenarioOnly:true,catalogMutationAuthorized:false,externalEffectsAuthorized:false}}});
      return {approvalId,decision:'PENDING',...scope,replayed:false};
     },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
    }catch(e){const code=(e as {code?:string})?.code;if(code==='P2034'&&attempt<2)continue;
     if(code==='P2034'||code==='P2002')throw new ConflictException('Concurrent synthetic price proposal; refresh and retry same key');throw e;}
    throw new ConflictException('Synthetic price proposal retry limit');
  }
  async syntheticPriceProposals(org:string,identity:VerifiedIdentity){
    if(!identity||identity.organizationId!==org||!identity.subject)throw new ForbiddenException('Verified tenant pricing reviewer required');
    return withMarketingTenant(this.db,org,async tx=>{
     await assertActorPermissionInTenantTransaction(tx,identity,'READ_AUDIT');
     const rows=await tx.approval.findMany({where:{organizationId:org,objectType:SYNTHETIC_PRICING},take:101,orderBy:[{createdAt:'desc'},{id:'asc'}]});
     return {windowCapped:rows.length>100,proposals:rows.slice(0,100).map(row=>({approvalId:row.id,decision:row.decision,
      ...readPriceProposal(row),expired:!!row.scopeExpiresAt&&row.scopeExpiresAt<=new Date(),historicalOnly:true})),externalEffectsAuthorized:false};
    });
  }
  annualPlan(actor:VerifiedIdentity,year:unknown){return withMarketingTenant(this.db,actor.organizationId,tx=>annualPlanView(tx,actor,year));}
  annualPlanMyTargets(actor:VerifiedIdentity,year:unknown){return withMarketingTenant(this.db,actor.organizationId,tx=>annualPlanMyTargets(tx,actor,year));}
  saveAnnualPlan(actor:VerifiedIdentity,body:unknown){return withMarketingTenant(this.db,actor.organizationId,tx=>saveAnnualPlanDraft(tx,actor,body));}
  reviewAnnualPlan(actor:VerifiedIdentity,id:string,body:unknown){return withMarketingTenant(this.db,actor.organizationId,tx=>reviewAnnualPlan(tx,actor,id,body));}
  productionRequest(actor:VerifiedIdentity,targetId:string){return withMarketingTenant(this.db,actor.organizationId,tx=>productionRequestForTarget(tx,actor,targetId));}
  recordProduction(actor:VerifiedIdentity,planId:string,targetId:string,draftId:string){return withMarketingTenant(this.db,actor.organizationId,tx=>recordTargetProduction(tx,actor,planId,targetId,draftId));}
  quarter(actor:VerifiedIdentity,period:unknown){return withMarketingTenant(this.db,actor.organizationId,tx=>quarterlyView(tx,actor,period));}
  rollQuarter(actor:VerifiedIdentity,body:unknown){return withMarketingTenant(this.db,actor.organizationId,tx=>nextQuarterDraft(tx,actor,body));}
  reviewQuarter(actor:VerifiedIdentity,id:string,body:unknown){return withMarketingTenant(this.db,actor.organizationId,tx=>reviewQuarterObjective(tx,actor,id,body));}
  async createObjective(organizationId: string, actor: { userId: string; role: string } | undefined, input: { name: string; description: string; period?:unknown;ownerUserId?:unknown;target?:unknown }) {
    // Review R12 (marketing F3): the role list that lived here refused marketing managers, whose template plans campaigns
    // and objectives (a specialist drafts content and does not set strategy). The templates are the one owner of that.
    if (!actor || !OBJECTIVE_TEMPLATES.has(legacyRoleTemplate(actor.role).key))
      throw new ForbiddenException('Verified marketing manager role required to create objectives: ask a marketing manager, director or administrator');
    const name = input.name?.trim(), description = input.description?.trim();
    if (!name || name.length < 3 || name.length > 160 || !description || description.length > 4000)
      throw new BadRequestException('Objective name (3–160) and description (1–4000) required');
    return withMarketingTenant(this.db,organizationId,async tx => {
      const quarterly=input.period!==undefined||input.ownerUserId!==undefined||input.target!==undefined;
      const assignment=quarterly?{period:quarterBounds(input.period).period,ownerUserId:identifier(input.ownerUserId),target:str(input.target,400,1),status:'DRAFT',createdBy:actor.userId}:{};
      if(assignment.ownerUserId)await user(tx,organizationId,assignment.ownerUserId);
      const objective = await tx.marketingObjective.create({ data: { organizationId, name, description,...assignment } });
      await tx.auditEvent.create({ data: { organizationId, actorType: 'HUMAN', actorId: actor.userId, action: 'MARKETING_OBJECTIVE_CREATED', objectType: 'MarketingObjective', objectId: objective.id, after: { name, description,...assignment }, correlationId: objective.id } });
      return { id: objective.id, name: objective.name, status: objective.status };
    });
  }
}

// Close-out Y2: canonical product catalog write for approved master-data import.
export async function createImportedProductIn(tx:Prisma.TransactionClient,actor:VerifiedIdentity,input:Record<string,string>){
 await authorize(tx,actor,'config:manage');
 const organizationId=actor.organizationId;
 const row=await tx.marketingProduct.create({data:{organizationId,code:identifier(input.code),name:str(input.name,160),
  vendor:str(input.vendor,160,0)||null}});
 await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',actorId:actor.userId,action:'Y2_PRODUCT_IMPORTED',
  objectType:'MarketingProduct',objectId:row.id,correlationId:row.id,after:{code:row.code,externalEffectsAuthorized:false}}});
 return row;
}

// Close-out Z5b: approve only the native catalog fields supported by the import mapping.
export async function updateImportedProductIn(
 tx:Prisma.TransactionClient,actor:VerifiedIdentity,id:string,expectedVersion:number,input:Record<string,string>,
){
 await authorize(tx,actor,'config:manage');
 const organizationId=actor.organizationId;
 const prior=await tx.marketingProduct.findFirst({where:{organizationId,id}});
 if(!prior)throw new NotFoundException('Tenant product not found');
 if(prior.code.toLowerCase()!==identifier(input.code).toLowerCase())
  throw new ConflictException('Product code does not match the mapped update target');
 if(prior.version!==expectedVersion)throw new ConflictException('Product version changed');
 const row=await tx.marketingProduct.update({
  where:{organizationId_id:{organizationId,id},version:expectedVersion},
  data:{name:str(input.name,160),vendor:str(input.vendor,160,0)||null,version:{increment:1}},
 });
 await tx.auditEvent.create({data:{
  organizationId,actorType:'HUMAN',actorId:actor.userId,action:'Y2_PRODUCT_IMPORT_UPDATED',
  objectType:'MarketingProduct',objectId:id,correlationId:id,
  before:{version:prior.version,name:prior.name,vendor:prior.vendor},
  after:{version:row.version,name:row.name,vendor:row.vendor,externalEffectsAuthorized:false},
 }});
 return row;
}
