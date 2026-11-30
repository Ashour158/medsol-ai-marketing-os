import {BadRequestException,ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import {Prisma,type CampaignSettlementEvidence,type MarketingPurchase,type PurchaseOrderAmendment} from '@prisma/client';
import type {VerifiedIdentity} from './oidc-identity.js';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {createGovernedApproval,decideGovernedApproval} from './approval.service.js';
import {assertVersion,audit,authorize,choice,date,exact,hash,identifier,integer,lock,offline,str} from './x1-work-planning-domain.js';
import {reconcilePurchase} from './y3-work-finance-domain.js';

const serial={isolationLevel:Prisma.TransactionIsolationLevel.Serializable};
const stillCommitted=['APPROVED','PO_RECORDED','DELIVERED','INVOICED'];
const amendmentScope=(row:PurchaseOrderAmendment)=>hash([
 row.id,row.version,row.purchaseId,row.purchaseVersion,row.planVersion,row.beforeRef,row.afterRef,row.beforeMinor,row.afterMinor,row.reason,
]);
const settlementScope=(row:CampaignSettlementEvidence)=>hash([
 row.id,row.version,row.closeoutId,row.closeoutVersion,row.purchaseId,row.purchaseVersion,row.amountMinor,
 row.currency,row.reference,row.recordedOn.toISOString(),row.paymentEvidence,
]);

async function purchaseIn(tx:Prisma.TransactionClient,org:string,rawId:unknown){
 const row=await tx.marketingPurchase.findFirst({where:{organizationId:org,id:identifier(rawId)}});
 if(!row)throw new NotFoundException('Tenant purchase not found');
 return row;
}
async function orderBasis(tx:Prisma.TransactionClient,organizationId:string,purchase:MarketingPurchase,amount:number,reference:string){
 if(!['PO_RECORDED','DELIVERED','INVOICED'].includes(purchase.status)||!purchase.poRef)
  throw new ConflictException('A recorded order is required');
 if(!await tx.approval.findFirst({where:{organizationId,id:purchase.approvalId??'',decision:'APPROVED',objectId:purchase.id}}))
  throw new ConflictException('Original purchase approval is required');
 const plan=await tx.marketingPlanLine.findFirst({where:{organizationId,id:purchase.planLineId,status:'APPROVED'}});
 if(!plan)throw new ConflictException('Approved allocation required');
 const consumed=await tx.marketingPurchase.aggregate({
  where:{organizationId,planLineId:plan.id,id:{not:purchase.id},status:{in:stillCommitted}},
  _sum:{committedMinor:true,actualMinor:true},
 });
 if(amount+Math.max(consumed._sum.committedMinor??0,consumed._sum.actualMinor??0)>plan.plannedMinor)
  throw new ConflictException('Amended commitment exceeds the approved allocation');
 if(amount<purchase.actualMinor||purchase.deliveryEvidence&&amount!==purchase.committedMinor)
  throw new ConflictException('Amendment would change an amount pinned by recorded delivery or invoice evidence');
 if(await tx.marketingPurchase.findFirst({where:{organizationId,id:{not:purchase.id},poRef:reference}}))
  throw new ConflictException('PO reference already recorded');
 const entries=await tx.purchaseReconciliationEntry.findMany({
  where:{organizationId,purchaseId:purchase.id},take:501,select:{kind:true,amountMinor:true},
 });
 if(entries.length>500)throw new ConflictException('Purchase reconciliation exceeds the supported ledger size');
 const reconciliation=entries.length?reconcilePurchase(amount,entries):null;
 return {plan,reconciliation};
}

async function settlementBasis(tx:Prisma.TransactionClient,org:string,closeoutId:string,purchaseId:string,amountMinor:number,skip?:string){
 const closeout=await tx.marketingCampaignCloseout.findFirst({where:{organizationId:org,id:closeoutId}});
 if(!closeout)throw new NotFoundException('Tenant campaign closeout not found');
 if(closeout.status!=='REVIEW_ACCEPTED')throw new ConflictException('An independently accepted campaign closeout is required');
 const purchase=await purchaseIn(tx,org,purchaseId);
 const plan=await tx.marketingPlanLine.findFirst({where:{
  organizationId:org,id:purchase.planLineId,campaignId:closeout.campaignId,status:'APPROVED',
 }});
 if(!plan||purchase.status!=='INVOICED'||purchase.actualMinor<=0)
  throw new ConflictException('A matched invoice on this campaign allocation is required');
 const recorded=await tx.campaignSettlementEvidence.aggregate({
  where:{organizationId:org,purchaseId,status:'APPROVED',...(skip?{id:{not:skip}}:{})},_sum:{amountMinor:true},
 });
 if((recorded._sum.amountMinor??0)+amountMinor>purchase.actualMinor)
  throw new ConflictException('Settlement evidence exceeds the recorded net invoice');
 return {closeout,purchase,plan};
}

export class FinanceEvidenceOperations{
 constructor(private readonly db:PrismaService){}

 async purchaseAmendments(actor:VerifiedIdentity,rawId:unknown,query:unknown){
  exact(query,[]);
  const org=actor.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,actor,'budget:view');
   const purchase=await purchaseIn(tx,org,rawId);
   const amendments=await tx.purchaseOrderAmendment.findMany({
    where:{organizationId:org,purchaseId:purchase.id},orderBy:{createdAt:'desc'},take:100,
   });
   return {purchaseVersion:purchase.version,amendments,...offline};
  });
 }

 async purchaseAmendment(actor:VerifiedIdentity,rawId:unknown,raw:unknown){
  const input=exact(raw,['expectedVersion','action'],['reference','amountMinor','reason','amendmentId','decision']);
  const action=choice(input.action,['PROPOSE','DECIDE'] as const),org=actor.organizationId;
  const proposal=action==='PROPOSE'?exact(raw,['action','expectedVersion','reference','amountMinor','reason']):null;
  const decision=action==='DECIDE'?exact(raw,['action','expectedVersion','amendmentId','decision','reason']):null;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,actor,'budget:manage');
   await lock(tx,org,'planning');
   const purchase=await purchaseIn(tx,org,rawId);
   if(proposal){
    assertVersion(purchase,proposal.expectedVersion);
    const amount=integer(proposal.amountMinor,1),reference=str(proposal.reference,160);
    if(amount===purchase.committedMinor&&reference===purchase.poRef)throw new BadRequestException('An order amendment must change the order');
    const {plan}=await orderBasis(tx,org,purchase,amount,reference);
    if(await tx.purchaseOrderAmendment.findFirst({where:{organizationId:org,purchaseId:purchase.id,status:'IN_REVIEW'}}))
     throw new ConflictException('An order amendment is already awaiting review');
    const row=await tx.purchaseOrderAmendment.create({data:{
     organizationId:org,purchaseId:purchase.id,purchaseVersion:purchase.version,planVersion:plan.version,
     beforeRef:purchase.poRef!,afterRef:reference,beforeMinor:purchase.committedMinor,afterMinor:amount,
     reason:str(proposal.reason,1600,3),createdBy:actor.userId,
    }});
    const approval=await createGovernedApproval(tx,{
     organizationId:org,objectType:'PurchaseOrderAmendment',objectId:row.id,scopeDigest:amendmentScope(row),
     requestedBy:actor.userId,requiredAuthority:'FINANCE_REVIEW',riskLevel:'R2',
     scope:{version:row.version,purchaseId:purchase.id,purchaseVersion:purchase.version,planVersion:plan.version},
    });
    const saved=await tx.purchaseOrderAmendment.update({where:{id:row.id},data:{approvalId:approval.id}});
    await audit(tx,actor,'PO_AMENDMENT_PROPOSED','PurchaseOrderAmendment',row.id,{purchaseId:purchase.id,approvalId:approval.id});
    return {...saved,...offline};
   }

   await authorize(tx,actor,'approvals:decide');
   const row=await tx.purchaseOrderAmendment.findFirst({where:{
    organizationId:org,purchaseId:purchase.id,id:identifier(decision?.amendmentId),
   }});
   if(!row)throw new NotFoundException('Purchase order amendment not found');
   assertVersion(row,decision?.expectedVersion);
   if(row.status!=='IN_REVIEW'||!row.approvalId)throw new ConflictException('Pending amendment required');
   const outcome=choice(decision?.decision,['APPROVED','REJECTED'] as const);
   if(outcome==='APPROVED'){
    if(purchase.version!==row.purchaseVersion||purchase.poRef!==row.beforeRef||purchase.committedMinor!==row.beforeMinor)
     throw new ConflictException('Purchase changed after amendment proposal');
    const {plan,reconciliation}=await orderBasis(tx,org,purchase,row.afterMinor,row.afterRef);
    if(plan.version!==row.planVersion)throw new ConflictException('Allocation changed after amendment proposal');
    if(actor.userId===purchase.requestedBy)throw new ForbiddenException('Independent purchase order reviewer required');
    const status=reconciliation?(reconciliation.matched?'INVOICED':
     reconciliation.deliveredMinor===row.afterMinor?'DELIVERED':'PO_RECORDED'):purchase.status;
    await tx.marketingPurchase.update({where:{id:purchase.id},data:{
     poRef:row.afterRef,committedMinor:row.afterMinor,status,version:{increment:1},
    }});
    await audit(tx,actor,'PO_AMENDED','MarketingPurchase',purchase.id,{
     reference:row.afterRef,amountMinor:row.afterMinor,amendmentId:row.id,
    },{reference:row.beforeRef,amountMinor:row.beforeMinor});
   }
   await decideGovernedApproval(tx,{
    organizationId:org,objectType:'PurchaseOrderAmendment',objectId:row.id,approvalId:row.approvalId,
    scopeDigest:amendmentScope(row),deciderUserId:actor.userId,decision:outcome,rationale:str(decision?.reason,1600,3),
   });
   const saved=await tx.purchaseOrderAmendment.update({where:{id:row.id},data:{status:outcome,version:{increment:1}}});
   await audit(tx,actor,'PO_AMENDMENT_DECIDED','PurchaseOrderAmendment',row.id,{status:outcome,purchaseId:purchase.id});
   return {...saved,...offline};
  },serial);
 }

 async settlementEvidence(actor:VerifiedIdentity,rawId:unknown,raw:unknown){
  const request=exact(raw,['action','expectedVersion'],['purchaseId','amountMinor','reference','recordedOn','evidence','evidenceId','decision','reason']);
  const action=choice(request.action,['PROPOSE','DECIDE'] as const),org=actor.organizationId,closeoutId=identifier(rawId);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,actor,'budget:manage');
   await lock(tx,org,'planning');
   if(action==='PROPOSE'){
    const input=exact(raw,['action','expectedVersion','purchaseId','amountMinor','reference','recordedOn','evidence']);
    const amountMinor=integer(input.amountMinor,1),reference=str(input.reference,160),recordedOn=date(input.recordedOn);
    if(recordedOn>new Date())throw new BadRequestException('Settlement evidence date cannot be in the future');
    const {closeout,purchase,plan}=await settlementBasis(tx,org,closeoutId,identifier(input.purchaseId),amountMinor);
    assertVersion(closeout,input.expectedVersion);
    if(await tx.campaignSettlementEvidence.findFirst({where:{organizationId:org,reference}}))
     throw new ConflictException('Settlement evidence reference already recorded');
    const row=await tx.campaignSettlementEvidence.create({data:{
     organizationId:org,closeoutId,closeoutVersion:closeout.version,purchaseId:purchase.id,purchaseVersion:purchase.version,
     amountMinor,reference,recordedOn,currency:plan.currency,paymentEvidence:str(input.evidence,1600,3),createdBy:actor.userId,
    }});
    const approval=await createGovernedApproval(tx,{
     organizationId:org,objectType:'CampaignSettlementEvidence',objectId:row.id,scopeDigest:settlementScope(row),
     requestedBy:actor.userId,requiredAuthority:'FINANCE_REVIEW',riskLevel:'R2',scope:{closeoutId,version:row.version},
    });
    const saved=await tx.campaignSettlementEvidence.update({where:{id:row.id},data:{approvalId:approval.id}});
    await audit(tx,actor,'SETTLEMENT_EVIDENCE_PROPOSED','CampaignSettlementEvidence',row.id,{closeoutId,reference});
    return {...saved,manualEvidence:true,...offline};
   }
   await authorize(tx,actor,'approvals:decide');
   const input=exact(raw,['action','expectedVersion','evidenceId','decision','reason']);
   const row=await tx.campaignSettlementEvidence.findFirst({where:{organizationId:org,closeoutId,id:identifier(input.evidenceId)}});
   if(!row)throw new NotFoundException('Tenant settlement evidence not found');
   assertVersion(row,input.expectedVersion);
   if(row.status!=='IN_REVIEW'||!row.approvalId)throw new ConflictException('Pending settlement evidence required');
   const outcome=choice(input.decision,['APPROVED','REJECTED'] as const);
   if(outcome==='APPROVED'){
    const {closeout,purchase,plan}=await settlementBasis(tx,org,closeoutId,row.purchaseId,row.amountMinor,row.id);
    if(closeout.version!==row.closeoutVersion||purchase.version!==row.purchaseVersion||plan.currency!==row.currency)
     throw new ConflictException('Closeout, purchase or currency changed after submission');
   }
   await decideGovernedApproval(tx,{
    organizationId:org,objectType:'CampaignSettlementEvidence',objectId:row.id,approvalId:row.approvalId,
    scopeDigest:settlementScope(row),deciderUserId:actor.userId,decision:outcome,rationale:str(input.reason,1600,3),
   });
   const saved=await tx.campaignSettlementEvidence.update({where:{id:row.id},data:{status:outcome,version:{increment:1}}});
   await audit(tx,actor,'SETTLEMENT_EVIDENCE_DECIDED','CampaignSettlementEvidence',row.id,{status:outcome,closeoutId});
   return {...saved,manualEvidence:true,...offline};
  },serial);
 }

 async settlements(actor:VerifiedIdentity,rawId:unknown,query:unknown){
  exact(query,[]);
  const org=actor.organizationId,id=identifier(rawId);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,actor,'budget:view');
   const closeout=await tx.marketingCampaignCloseout.findFirst({where:{organizationId:org,id}});
   if(!closeout)throw new NotFoundException('Tenant campaign closeout not found');
   const lines=await tx.marketingPlanLine.findMany({
    where:{organizationId:org,campaignId:closeout.campaignId,status:'APPROVED'},select:{id:true,currency:true},take:201,
   });
   if(lines.length>200)throw new ConflictException('Closeout allocation count exceeds display limit');
   const purchases=await tx.marketingPurchase.findMany({
    where:{organizationId:org,planLineId:{in:lines.map(line=>line.id)},status:'INVOICED',actualMinor:{gt:0}},
    select:{id:true,title:true,poRef:true,actualMinor:true,planLineId:true},orderBy:{title:'asc'},take:201,
   });
   const evidence=await tx.campaignSettlementEvidence.findMany({
    where:{organizationId:org,closeoutId:id},orderBy:{createdAt:'desc'},take:201,
   });
   if(purchases.length>200||evidence.length>200)throw new ConflictException('Closeout evidence count exceeds display limit');
   return {closeoutVersion:closeout.version,closeoutStatus:closeout.status,
    purchases:purchases.map(p=>({...p,currency:lines.find(line=>line.id===p.planLineId)!.currency})),evidence,manualEvidence:true,...offline};
  });
 }
}
