import {BadRequestException,ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import {Prisma,type ProfessionalEngagement,type MarketingCreatorAgreement,type MarketingCoopClaim,type MarketingInternalCommunication} from '@prisma/client';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {exact,str,id,number,list,choice,date,dates,expected,authorize,regulated,currency,lock,audit,digest,json,offline,submitReview,decideReview,disclosureCsv,cofundEligible} from './x2-events-field-domain.js';
// Close-out Z6b
import {pinnedSupplierInvoiceLinks,SupplierInvoiceLinkage} from './supplier-invoice-linkage.js';
import {lock as financeLock} from './x1-work-planning-domain.js';
type Professional={name:string;specialty:string;institution:string;country:string};
const profDigest=(p:ProfessionalEngagement)=>digest([p.id,p.version,p.engagementType,p.professional,p.purpose,p.deliverables,p.fmvRef,p.compensationMinor,p.currency,p.plannedDate.toISOString()]);
const creatorDigest=(p:MarketingCreatorAgreement)=>digest([p.id,p.version,p.handle,p.platform,p.audience,p.safetyNotes,p.deliverables,p.disclosure,p.rights,p.expiresAt.toISOString()]);
const coopDigest=(p:MarketingCoopClaim,links:unknown[]=[])=>digest([
 p.id,p.version,p.productId,p.partner,p.jointPlan,p.eligibilityRef,p.fundMinor,p.claimMinor,p.currency,p.deliveryEvidence,p.expenseRef,
 ...(links.length?[links]:[]),
]);
const commDigest=(p:MarketingInternalCommunication)=>digest([p.id,p.version,p.title,p.brief,p.audienceClass,p.draftRef]);
export class X2EngagementOperations{
 constructor(private readonly db:PrismaService){}
 async list(actor:VerifiedIdentity){const org=actor.organizationId;return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'engagements:view');await regulated(tx,org);return{currency:await currency(tx,org),engagements:await tx.professionalEngagement.findMany({where:{organizationId:org},take:200,orderBy:{plannedDate:'desc'}}),draftForComplianceReview:true,...offline};});}
 async create(actor:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['engagementType','professional','purpose','deliverables','fmvRef','compensationMinor','plannedDate']),org=actor.organizationId,p=exact(b.professional,['name','specialty','institution','country']),country=str(p.country,2).toUpperCase();
  if(!/^[A-Z]{2}$/.test(country))throw new BadRequestException('Country must be ISO alpha-2');
  const professional:Professional={name:str(p.name,160),specialty:str(p.specialty,120),institution:str(p.institution,160),country};
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'engagements:manage');await regulated(tx,org);
   const row=await tx.professionalEngagement.create({data:{organizationId:org,engagementType:choice(b.engagementType,['ADVISORY_BOARD','SPEAKER_PROGRAMME','CONGRESS_SPONSORSHIP','CONSULTANCY'] as const),professional:json(professional),purpose:str(b.purpose,2000),deliverables:str(b.deliverables,2000),fmvRef:str(b.fmvRef,200),compensationMinor:number(b.compensationMinor),currency:await currency(tx,org),plannedDate:date(b.plannedDate),createdBy:actor.userId}});
   await audit(tx,actor,'ENGAGEMENT_DRAFTED','ProfessionalEngagement',row.id,{type:row.engagementType,compensationMinor:row.compensationMinor});return{...row,...offline};
  });
 }
 async action(actor:VerifiedIdentity,rawId:unknown,rawAction:unknown,raw:unknown){
  const action=choice(rawAction,['submit','decide','contract','delivery'] as const),b=exact(raw,action==='decide'?['expectedVersion','decision','rationale']:action==='contract'||action==='delivery'?['expectedVersion','evidence']:['expectedVersion']),org=actor.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'engagements:manage');await regulated(tx,org);await lock(tx,org,'engagements');
   const p=await tx.professionalEngagement.findFirst({where:{organizationId:org,id:id(rawId)}});if(!p)throw new NotFoundException('Engagement not found');expected(p,b.expectedVersion);
   let data:Prisma.ProfessionalEngagementUpdateInput={version:{increment:1}};
   if(action==='submit'){if(p.status!=='DRAFT'||p.createdBy!==actor.userId)throw new ConflictException('Creator must submit draft engagement');const a=await submitReview(tx,actor,'ProfessionalEngagement',p,profDigest({...p,version:p.version+1}),'PROFESSIONAL_ENGAGEMENT_REVIEW');data={...data,status:'IN_REVIEW',approvalId:a.id};}
   else if(action==='decide'){if(p.status!=='IN_REVIEW'||p.createdBy===actor.userId)throw new ForbiddenException('Independent professional engagement reviewer required');const a=await decideReview(tx,actor,'ProfessionalEngagement',p,profDigest(p),b);data={...data,status:a.decision==='APPROVED'?'APPROVED':'REJECTED'};}
   else if(action==='contract'){if(p.status!=='APPROVED')throw new ConflictException('Approved engagement required before recording external contract');const evidence=str(b.evidence,2000,3);data={...data,status:'CONTRACT_RECORDED',deliveryEvidence:'External contract reference: '+evidence};}
   else {if(p.status!=='CONTRACT_RECORDED'||actor.userId===p.createdBy)throw new ConflictException('Independent delivery evidence required after external contract');data={...data,status:'DELIVERED',deliveryEvidence:(p.deliveryEvidence??'')+'\nDelivery: '+str(b.evidence,2000,3),deliveredAt:new Date()};}
   const row=await tx.professionalEngagement.update({where:{id:p.id},data});await audit(tx,actor,'ENGAGEMENT_'+action.toUpperCase(),'ProfessionalEngagement',row.id,{status:row.status,version:row.version},{status:p.status,version:p.version});return{...row,...offline};
  });
 }
 async disclosure(actor:VerifiedIdentity,raw:unknown){const b=exact(raw,['from','to']),org=actor.organizationId,{startsAt,endsAt}=dates(b.from,b.to);
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'engagements:manage');await regulated(tx,org);
   const rows=await tx.professionalEngagement.findMany({where:{organizationId:org,plannedDate:{gte:startsAt,lt:endsAt},status:{in:['CONTRACT_RECORDED','DELIVERED']}},take:10001,orderBy:{plannedDate:'asc'}});
   if(rows.length>10000)throw new ConflictException('Disclosure period exceeds export capacity');
   const csv=disclosureCsv(rows.map(r=>({...r.professional as unknown as Professional,type:r.engagementType,date:r.plannedDate.toISOString().slice(0,10),currency:r.currency,compensationMinor:r.compensationMinor,status:r.status})));
   await audit(tx,actor,'DISCLOSURE_EXPORTED','ProfessionalEngagement',org,{count:rows.length,from:startsAt.toISOString(),to:endsAt.toISOString(),draft:true});
   return{filename:'transfer-of-value-DRAFT.csv',csv,count:rows.length,draftForComplianceReview:true,paymentVerified:false,...offline};
  });
 }
}
export class X2AgreementOperations{
 constructor(private readonly db:PrismaService){}
 async creator(actor:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['handle','platform','audience','safetyNotes','deliverables','disclosure','rights','expiresAt']),org=actor.organizationId,r=exact(b.rights,['channels','territories','evidence']),rights={channels:list(r.channels,x=>str(x,50),20,1),territories:list(r.territories,x=>str(x,100),20,1),evidence:str(r.evidence,2000,3)},expiresAt=date(b.expiresAt);
  if(b.disclosure!=='#ad'||expiresAt<=new Date())throw new BadRequestException('Explicit #ad and future rights expiry required');
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'events:manage');
   const row=await tx.marketingCreatorAgreement.create({data:{organizationId:org,handle:str(b.handle,160),platform:str(b.platform,80),audience:str(b.audience,200),safetyNotes:str(b.safetyNotes,2000),deliverables:str(b.deliverables,2000),disclosure:'#ad',rights:json(rights),expiresAt,createdBy:actor.userId}});
   await audit(tx,actor,'CREATOR_DRAFTED','MarketingCreatorAgreement',row.id,{platform:row.platform,expiresAt:expiresAt.toISOString()});return{...row,...offline};
  });
 }
 async creatorAction(actor:VerifiedIdentity,rawId:unknown,rawAction:unknown,raw:unknown){
  const action=choice(rawAction,['submit','decide','content'] as const),b=exact(raw,action==='decide'?['expectedVersion','decision','rationale']:action==='content'?['expectedVersion','contentRef']:['expectedVersion']),org=actor.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'events:manage');await lock(tx,org,'creators');
   const p=await tx.marketingCreatorAgreement.findFirst({where:{organizationId:org,id:id(rawId)}});if(!p)throw new NotFoundException('Creator agreement not found');expected(p,b.expectedVersion);
   if(p.expiresAt<=new Date())throw new ConflictException('Creator rights expired');
   let data:Prisma.MarketingCreatorAgreementUpdateInput={version:{increment:1}};
   if(action==='submit'){if(p.status!=='DRAFT'||p.createdBy!==actor.userId)throw new ConflictException('Creator agreement maker must submit draft');const a=await submitReview(tx,actor,'MarketingCreatorAgreement',p,creatorDigest({...p,version:p.version+1}),'CREATOR_RIGHTS_REVIEW');data={...data,status:'IN_REVIEW',approvalId:a.id};}
   else if(action==='decide'){if(p.status!=='IN_REVIEW'||p.createdBy===actor.userId)throw new ForbiddenException('Independent creator reviewer required');const a=await decideReview(tx,actor,'MarketingCreatorAgreement',p,creatorDigest(p),b);data={...data,status:a.decision==='APPROVED'?'APPROVED':'REJECTED'};}
   else {if(p.status!=='APPROVED')throw new ConflictException('Approved agreement required');data={...data,status:'CONTENT_RECORDED',contentRef:str(b.contentRef,200)};}
   const row=await tx.marketingCreatorAgreement.update({where:{id:p.id},data});await audit(tx,actor,'CREATOR_'+action.toUpperCase(),'MarketingCreatorAgreement',row.id,{status:row.status,version:row.version});return{...row,...offline};
  });
 }
 async communication(actor:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['title','brief','audienceClass','draftRef']),org=actor.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'events:manage');
   const row=await tx.marketingInternalCommunication.create({data:{organizationId:org,title:str(b.title,160),brief:str(b.brief,2000),audienceClass:choice(b.audienceClass,['ALL_STAFF','TEAM','MANAGERS','EXTERNAL_CANDIDATES'] as const),draftRef:str(b.draftRef,200),createdBy:actor.userId}});
   await audit(tx,actor,'INTERNAL_COMMS_DRAFTED','MarketingInternalCommunication',row.id,{audienceClass:row.audienceClass});return{...row,...offline};
  });
 }
 async communicationAction(actor:VerifiedIdentity,rawId:unknown,rawAction:unknown,raw:unknown){
  const action=choice(rawAction,['submit','decide','feedback'] as const),b=exact(raw,action==='decide'?['expectedVersion','decision','rationale']:action==='feedback'?['expectedVersion','feedback']:['expectedVersion']),org=actor.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'events:manage');await lock(tx,org,'internal-comms');
   const p=await tx.marketingInternalCommunication.findFirst({where:{organizationId:org,id:id(rawId)}});if(!p)throw new NotFoundException('Communication not found');expected(p,b.expectedVersion);
   let data:Prisma.MarketingInternalCommunicationUpdateInput={version:{increment:1}};
   if(action==='submit'){if(p.status!=='DRAFT'||p.createdBy!==actor.userId)throw new ConflictException('Communication maker must submit draft');const a=await submitReview(tx,actor,'MarketingInternalCommunication',p,commDigest({...p,version:p.version+1}),'INTERNAL_COMMUNICATION_REVIEW');data={...data,status:'IN_REVIEW',approvalId:a.id};}
   else if(action==='decide'){if(p.status!=='IN_REVIEW'||p.createdBy===actor.userId)throw new ForbiddenException('Independent communication reviewer required');const a=await decideReview(tx,actor,'MarketingInternalCommunication',p,commDigest(p),b);data={...data,status:a.decision==='APPROVED'?'READY_FOR_OWNER':'REJECTED'};}
   else {if(p.status!=='READY_FOR_OWNER')throw new ConflictException('Approved draft reference required');data={...data,status:'FEEDBACK_RECORDED',feedback:str(b.feedback,2000,3)};}
   const row=await tx.marketingInternalCommunication.update({where:{id:p.id},data});await audit(tx,actor,'INTERNAL_COMMS_'+action.toUpperCase(),'MarketingInternalCommunication',row.id,{status:row.status,version:row.version});return{...row,...offline};
  });
 }
}
export class X2CoopOperations{
 constructor(private readonly db:PrismaService){}
 // Close-out Z6b
 invoices(){return new SupplierInvoiceLinkage(this.db);}
 async create(actor:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['productId','partner','jointPlan','eligibilityRef','fundMinor','claimMinor','deliveryEvidence','expenseRef']),org=actor.organizationId,productId=id(b.productId),fundMinor=number(b.fundMinor,1),claimMinor=number(b.claimMinor,1),deliveryEvidence=str(b.deliveryEvidence,2000,3),eligibilityRef=str(b.eligibilityRef,200),expenseRef=str(b.expenseRef,200);
  if(!cofundEligible(fundMinor,claimMinor,deliveryEvidence,eligibilityRef))throw new BadRequestException('Claim exceeds eligible fund or evidence is missing');
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'field:manage');await lock(tx,org,'cofund');
   if(!await tx.marketingProduct.findFirst({where:{organizationId:org,id:productId}}))throw new BadRequestException('Unknown tenant product');
   if(await tx.marketingCoopClaim.findFirst({where:{organizationId:org,expenseRef}}))throw new ConflictException('Expense already claimed');
   const row=await tx.marketingCoopClaim.create({data:{organizationId:org,productId,partner:str(b.partner,160),jointPlan:str(b.jointPlan,2000),eligibilityRef,fundMinor,claimMinor,currency:await currency(tx,org),deliveryEvidence,expenseRef,createdBy:actor.userId}});
   await audit(tx,actor,'COFUND_DRAFTED','MarketingCoopClaim',row.id,{claimMinor,currency:row.currency});return{...row,...offline};
  });
 }
 async action(actor:VerifiedIdentity,rawId:unknown,rawAction:unknown,raw:unknown){
  const action=choice(rawAction,['submit','decide','settlement','dispute'] as const),b=exact(raw,action==='decide'?['expectedVersion','decision','rationale']:action==='settlement'?['expectedVersion','settlementRef']:action==='dispute'?['expectedVersion','reason']:['expectedVersion']),org=actor.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'field:manage');await lock(tx,org,'cofund');
   const p=await tx.marketingCoopClaim.findFirst({where:{organizationId:org,id:id(rawId)}});if(!p)throw new NotFoundException('Claim not found');expected(p,b.expectedVersion);
   // Close-out Z6b: review pins detailed invoice links and cannot outlive source eligibility.
   const hasLinks=await tx.supplierInvoiceLink.count({where:{organizationId:org,claimId:p.id}});
   if(hasLinks)await financeLock(tx,org,'planning');
   const linked=hasLinks?await pinnedSupplierInvoiceLinks(tx,p):[];
   if(action==='submit'&&linked.length&&linked.reduce((sum,row)=>sum+row.allocationMinor,0)!==p.claimMinor)
    throw new ConflictException('Linked invoices must cover the exact supplier claim before review');
   let data:Prisma.MarketingCoopClaimUpdateInput={version:{increment:1}};
   if(action==='submit'){if(p.status!=='DRAFT'||p.createdBy!==actor.userId)throw new ConflictException('Claim maker must submit draft');const a=await submitReview(tx,actor,'MarketingCoopClaim',p,coopDigest({...p,version:p.version+1},linked),'SUPPLIER_CLAIM_REVIEW');data={...data,status:'IN_REVIEW',approvalId:a.id};}
   else if(action==='decide'){if(p.status!=='IN_REVIEW'||p.createdBy===actor.userId)throw new ForbiddenException('Independent funding reviewer required');const a=await decideReview(tx,actor,'MarketingCoopClaim',p,coopDigest(p,linked),b);data={...data,status:a.decision==='APPROVED'?'APPROVED':'REJECTED'};}
   else if(action==='settlement'){if(!['APPROVED','DISPUTED'].includes(p.status)||actor.userId===p.createdBy)throw new ConflictException('Independent approved claim settlement required');const ref=str(b.settlementRef,200);if(await tx.marketingCoopClaim.findFirst({where:{organizationId:org,settlementRef:ref,id:{not:p.id}}}))throw new ConflictException('Settlement reference already recorded');data={...data,status:'SETTLEMENT_RECORDED',settlementRef:ref};}
   else {if(p.status!=='APPROVED')throw new ConflictException('Approved claim required');data={...data,status:'DISPUTED',disputeReason:str(b.reason,2000,3)};}
   const row=await tx.marketingCoopClaim.update({where:{id:p.id},data});await audit(tx,actor,'COFUND_'+action.toUpperCase(),'MarketingCoopClaim',row.id,{status:row.status,version:row.version});return{...row,...offline};
  });
 }
}
