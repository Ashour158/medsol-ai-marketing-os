import {ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import type {MarketingCoopClaim,Prisma} from '@prisma/client';
import type {VerifiedIdentity} from './oidc-identity.js';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {assertVersion,audit,authorize,exact,identifier,integer,lock,offline} from './x1-work-planning-domain.js';
import {lock as fieldLock} from './x2-events-field-domain.js';

function eligibleInvoiceWhere(claim:MarketingCoopClaim):Prisma.PurchaseReconciliationEntryWhereInput{
 return {
  organizationId:claim.organizationId,kind:'INVOICE',
  supplierInvoiceLinks:{none:{}},
 };
}

async function invoiceSources(tx:Prisma.TransactionClient,claim:MarketingCoopClaim){
 const org=claim.organizationId;
 const plans=await tx.marketingPlanLine.findMany({
  where:{organizationId:org,productId:claim.productId,currency:claim.currency,status:'APPROVED'},select:{id:true},take:501,
 });
 if(plans.length>500)throw new ConflictException('Too many allocation sources to reconcile');
 const purchases=await tx.marketingPurchase.findMany({
  where:{organizationId:org,planLineId:{in:plans.map(line=>line.id)},status:'INVOICED',actualMinor:{gt:0}},
  select:{id:true,actualMinor:true,poRef:true},take:501,
 });
 if(purchases.length>500)throw new ConflictException('Too many purchase sources to reconcile');
 return purchases;
}

async function claimIn(tx:Prisma.TransactionClient,org:string,rawId:unknown){
 const claim=await tx.marketingCoopClaim.findFirst({where:{organizationId:org,id:identifier(rawId)}});
 if(!claim)throw new NotFoundException('Tenant supplier claim not found');
 return claim;
}

export async function pinnedSupplierInvoiceLinks(tx:Prisma.TransactionClient,claim:MarketingCoopClaim){
 const rows=await tx.supplierInvoiceLink.findMany({
  where:{organizationId:claim.organizationId,claimId:claim.id},orderBy:{id:'asc'},take:101,include:{invoice:true},
 });
 if(rows.length>100)throw new ConflictException('Supplier invoice link count exceeds limit');
 if(!rows.length)return [];
 const purchaseCaps=new Map((await invoiceSources(tx,claim)).map(purchase=>[purchase.id,purchase.actualMinor]));
 const totals=new Map<string,number>();
 for(const row of rows){
  const invoice=row.invoice;
  if(invoice.kind!=='INVOICE'||invoice.version!==row.invoiceVersion||row.allocatedMinor>invoice.amountMinor)
   throw new ConflictException('Supplier invoice no longer matches the linked evidence');
  totals.set(invoice.purchaseId,(totals.get(invoice.purchaseId)??0)+row.allocatedMinor);
  if(totals.get(invoice.purchaseId)!>(purchaseCaps.get(invoice.purchaseId)??0))
   throw new ConflictException('Linked allocation exceeds the same-product matched purchase');
 }
 const allocatedMinor=rows.reduce((sum,row)=>sum+row.allocatedMinor,0);
 if(allocatedMinor>claim.claimMinor)throw new ConflictException('Linked amounts exceed the supplier claim');
 return rows.map(row=>({
  id:row.id,invoiceId:row.invoiceId,invoiceVersion:row.invoiceVersion,allocationMinor:row.allocatedMinor,
  reference:row.invoice.reference,purchaseId:row.invoice.purchaseId,invoiceMinor:row.invoice.amountMinor,
 }));
}

export class SupplierInvoiceLinkage{
 constructor(private readonly db:PrismaService){}

 async list(actor:VerifiedIdentity,rawId:unknown,query:unknown){
  exact(query,[]);
  const org=actor.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,actor,'field:view');
   await authorize(tx,actor,'budget:view');
   const claim=await claimIn(tx,org,rawId);
   const links=await pinnedSupplierInvoiceLinks(tx,claim);
   const purchases=await invoiceSources(tx,claim);
   const candidates=claim.status==='DRAFT'?await tx.purchaseReconciliationEntry.findMany({
    where:{...eligibleInvoiceWhere(claim),purchaseId:{in:purchases.map(purchase=>purchase.id)}},
    orderBy:{createdAt:'desc'},take:100,select:{id:true,reference:true,purchaseId:true,version:true,amountMinor:true},
   }):[];
   return {
    claimId:claim.id,claimVersion:claim.version,status:claim.status,createdBy:claim.createdBy,claimMinor:claim.claimMinor,currency:claim.currency,
    allocations:links,candidates,manualEvidence:true,...offline,
   };
  });
 }

 async link(actor:VerifiedIdentity,rawId:unknown,raw:unknown){
  const input=exact(raw,['expectedVersion','invoiceId','invoiceVersion','allocationMinor']);
  const org=actor.organizationId,invoiceId=identifier(input.invoiceId),amount=integer(input.allocationMinor,1);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,actor,'field:manage');
   await authorize(tx,actor,'budget:manage');
   await fieldLock(tx,org,'cofund');
   await lock(tx,org,'planning');
   const claim=await claimIn(tx,org,rawId);
   assertVersion(claim,input.expectedVersion);
   if(claim.status!=='DRAFT')throw new ConflictException('Only a draft supplier claim can link invoices');
   if(claim.createdBy!==actor.userId)throw new ForbiddenException('Only the claim author can link invoice evidence');
   const purchaseIds=(await invoiceSources(tx,claim)).map(purchase=>purchase.id);
   const invoice=await tx.purchaseReconciliationEntry.findFirst({
    where:{...eligibleInvoiceWhere(claim),id:invoiceId,purchaseId:{in:purchaseIds}},
   });
   if(!invoice)throw new NotFoundException('Eligible tenant invoice is missing or already allocated');
   assertVersion(invoice,input.invoiceVersion);
   if(amount>invoice.amountMinor)throw new ConflictException('Allocation exceeds invoice amount');
   const row=await tx.supplierInvoiceLink.create({data:{
    organizationId:org,claimId:claim.id,invoiceId:invoice.id,invoiceVersion:invoice.version,allocatedMinor:amount,createdBy:actor.userId,
   }});
   await pinnedSupplierInvoiceLinks(tx,claim);
   const saved=await tx.marketingCoopClaim.update({where:{id:claim.id},data:{version:{increment:1}}});
   await audit(tx,actor,'SUPPLIER_INVOICE_LINKED','MarketingCoopClaim',claim.id,{
    linkId:row.id,invoiceId,invoiceVersion:invoice.version,allocationMinor:amount,claimVersion:saved.version,
   });
   return {link:row,claimVersion:saved.version,manualEvidence:true,...offline};
  });
 }
}
