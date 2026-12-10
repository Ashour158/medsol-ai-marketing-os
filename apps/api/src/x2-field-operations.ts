import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {Prisma,type MarketingMaterialStock} from '@prisma/client';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {exact,str,id,optId,number,list,choice,date,dates,expected,authorize,currency,lock,audit,materialBalances,recallCandidates,movementKinds,json,offline} from './x2-events-field-domain.js';
// Close-out Z4b
import {captureSafetyCase} from './safety-intake-routing.js';
import {detectSafetySignals} from './k6-quality.js';
const channels=['PRINT','OOH','BROADCAST','RADIO','SPONSORSHIP','DIRECT_MAIL','IN_STORE','TRADE'] as const;
async function stock(tx:Prisma.TransactionClient,org:string,raw:unknown){const row=await tx.marketingMaterialStock.findFirst({where:{organizationId:org,id:id(raw)}});if(!row)throw new NotFoundException('Stock item not found');return row;}
const movements=(tx:Prisma.TransactionClient,org:string,stockId:string)=>tx.marketingMaterialMovement.findMany({where:{organizationId:org,stockId},orderBy:{sequence:'asc'}});
async function materialCurrent(tx:Prisma.TransactionClient,org:string,row:MarketingMaterialStock,now=new Date()){
 if(row.expiresAt<=now)return false;
 const m=await tx.regulatedMaterial.findFirst({where:{organizationId:org,id:row.regulatedMaterialId,status:'APPROVED',approvalCode:row.approvalCode,expiresAt:{gt:now}}});
 if(!m?.approvalId)return false;
 return !!await tx.approval.findFirst({where:{organizationId:org,id:m.approvalId,objectId:m.id,objectType:'Governed:RegulatedMaterial',decision:'APPROVED'}});
}
export class X2FieldOperations{
 constructor(private readonly db:PrismaService){}
 async home(actor:VerifiedIdentity){const org=actor.organizationId;return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'field:view');
  const items=await tx.marketingMaterialStock.findMany({where:{organizationId:org},take:200,orderBy:{updatedAt:'desc'}});
  const stocks=[];for(const i of items){const m=await movements(tx,org,i.id);stocks.push({...i,...materialBalances(m),distributionBlocked:i.status!=='ACTIVE'||!await materialCurrent(tx,org,i),movements:m.slice(-100)});}
  return{currency:await currency(tx,org),placements:await tx.marketingOfflinePlacement.findMany({where:{organizationId:org},take:200}),stocks,recalls:await tx.marketingMaterialRecall.findMany({where:{organizationId:org},take:500}),trade:await tx.marketingTradeActivity.findMany({where:{organizationId:org},take:200}),claims:await tx.marketingCoopClaim.findMany({where:{organizationId:org},take:200}),products:await tx.marketingProduct.findMany({where:{organizationId:org},select:{id:true,name:true},take:200}),...offline};
 });}
 async placement(actor:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['channel','market','startsAt','endsAt','costMinor','expectedVersion'],['id','planLineId']),org=actor.organizationId,interval=dates(b.startsAt,b.endsAt);
  const data={channel:choice(b.channel,channels),market:str(b.market,100),...interval,costMinor:number(b.costMinor),planLineId:optId(b.planLineId)};
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'field:manage');await lock(tx,org,'field');
   const prior=b.id?await tx.marketingOfflinePlacement.findFirst({where:{organizationId:org,id:id(b.id)}}):null;if(b.id&&!prior)throw new NotFoundException('Placement not found');
   if((prior?.version??0)!==number(b.expectedVersion))throw new ConflictException('Placement version changed');
   if(prior?.proofRef||prior?.results)throw new ConflictException('Observed placement is pinned; create an amended record');
   const c=await currency(tx,org),row=prior?await tx.marketingOfflinePlacement.update({where:{id:prior.id},data:{...data,currency:c,version:{increment:1}}}):await tx.marketingOfflinePlacement.create({data:{organizationId:org,currency:c,createdBy:actor.userId,...data}});
   await audit(tx,actor,'PLACEMENT_SAVED','MarketingOfflinePlacement',row.id,{channel:row.channel,costMinor:row.costMinor,version:row.version});return{...row,...offline};
  });
 }
 async placementEvidence(actor:VerifiedIdentity,rawId:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','proofRef','observedAt','impressions','responses','evidence']),org=actor.organizationId,observedAt=date(b.observedAt);
  if(observedAt>new Date())throw new BadRequestException('Observation cannot be in the future');
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'field:manage');await lock(tx,org,'field');
   const p=await tx.marketingOfflinePlacement.findFirst({where:{organizationId:org,id:id(rawId)}});if(!p)throw new NotFoundException('Placement not found');expected(p,b.expectedVersion);
   if(observedAt<p.startsAt)throw new BadRequestException('Observation precedes placement');
   const results={source:'manual entry',observedAt:observedAt.toISOString(),impressions:number(b.impressions),responses:number(b.responses),evidence:str(b.evidence,2000,3)};
   const row=await tx.marketingOfflinePlacement.update({where:{id:p.id},data:{proofRef:str(b.proofRef,200),results:json(results),version:{increment:1}}});
   await audit(tx,actor,'PLACEMENT_OBSERVED','MarketingOfflinePlacement',row.id,{version:row.version,source:results.source});return{...row,...offline};
  });
 }
 async createStock(actor:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['name','materialKind','approvalCode','expiresAt']),org=actor.organizationId,expiresAt=date(b.expiresAt),approvalCode=str(b.approvalCode,160);
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'field:manage');await lock(tx,org,'field');
   const m=await tx.regulatedMaterial.findFirst({where:{organizationId:org,approvalCode,status:'APPROVED',expiresAt:{gte:expiresAt}}});
   if(!m?.approvalId||expiresAt<=new Date()||!await tx.approval.findFirst({where:{organizationId:org,id:m.approvalId,objectId:m.id,objectType:'Governed:RegulatedMaterial',decision:'APPROVED'}}))throw new ConflictException('Current reviewed material approval code and valid expiry required');
   const row=await tx.marketingMaterialStock.create({data:{organizationId:org,name:str(b.name,160),materialKind:choice(b.materialKind,['PRINTED','SAMPLE'] as const),regulatedMaterialId:m.id,approvalCode,expiresAt,createdBy:actor.userId}});
   await audit(tx,actor,'STOCK_CREATED','MarketingMaterialStock',row.id,{materialId:m.id,expiresAt:expiresAt.toISOString()});return{...row,...offline};
  });
 }
 async move(actor:VerifiedIdentity,rawId:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','kind','holder','quantity','receiptRef']),org=actor.organizationId,kind=choice(b.kind,movementKinds),holder=str(b.holder,120),quantity=number(b.quantity,1),receiptRef=str(b.receiptRef,160);
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'field:manage');await lock(tx,org,'stock:'+id(rawId));const s=await stock(tx,org,rawId);expected(s,b.expectedVersion);
   if(['RECEIVED','DISTRIBUTED'].includes(kind)&&(s.status!=='ACTIVE'||!await materialCurrent(tx,org,s)))throw new ConflictException('Material expired, withdrawn or recalled: receipt/distribution blocked');
   if(await tx.marketingMaterialMovement.findFirst({where:{organizationId:org,stockId:s.id,receiptRef}}))throw new ConflictException('Receipt reference already recorded');
   const old=await movements(tx,org,s.id);if(old.length>=10000)throw new ConflictException('Stock ledger capacity exceeded');
   const projection=materialBalances([...old,{kind,holder,quantity}]);
   const move=await tx.marketingMaterialMovement.create({data:{organizationId:org,stockId:s.id,kind,holder,quantity,receiptRef,sequence:s.version+1,createdBy:actor.userId}});
   const row=await tx.marketingMaterialStock.update({where:{id:s.id},data:{version:{increment:1}}});
   await audit(tx,actor,'MATERIAL_MOVED','MarketingMaterialStock',s.id,{movementId:move.id,kind,quantity,version:row.version,warehouse:projection.warehouse});return{...row,...projection,movementId:move.id,...offline};
  });
 }
 async recall(actor:VerifiedIdentity,rawId:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','reason']),org=actor.organizationId,reason=str(b.reason,1000,3);
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'field:manage');await lock(tx,org,'stock:'+id(rawId));const s=await stock(tx,org,rawId);expected(s,b.expectedVersion);
   if(s.status==='RECALLED')throw new ConflictException('Recall already recorded');
   if(await materialCurrent(tx,org,s))throw new ConflictException('Withdraw or expire the authoritative material before recall');
   const holders=recallCandidates(await movements(tx,org,s.id));
   if(holders.length)await tx.marketingMaterialRecall.createMany({data:holders.map(h=>({organizationId:org,stockId:s.id,holder:h.holder,quantity:h.quantity,reason}))});
   const row=await tx.marketingMaterialStock.update({where:{id:s.id},data:{status:'RECALLED',version:{increment:1}}});
   await audit(tx,actor,'MATERIAL_RECALLED','MarketingMaterialStock',s.id,{reason,holderCount:holders.length,notificationType:'material.recalled'});return{...row,holders,...offline};
  });
 }
 async acknowledge(actor:VerifiedIdentity,rawId:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','evidence']),org=actor.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'field:manage');await lock(tx,org,'field');const r=await tx.marketingMaterialRecall.findFirst({where:{organizationId:org,id:id(rawId)}});if(!r)throw new NotFoundException('Recall holder record not found');expected(r,b.expectedVersion);if(r.status!=='PENDING')throw new ConflictException('Acknowledgement already recorded');
   const row=await tx.marketingMaterialRecall.update({where:{id:r.id},data:{status:'ACKNOWLEDGED',acknowledgedBy:actor.userId,acknowledgedAt:new Date(),evidence:str(b.evidence,2000,3),version:{increment:1}}});
   await audit(tx,actor,'RECALL_ACKNOWLEDGED','MarketingMaterialRecall',row.id,{stockId:r.stockId,quantity:r.quantity});return{...row,...offline};
  });
 }
 async trade(actor:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['retailer','activity','market','displayRef','photoAuditRef','outcome','observedAt']),org=actor.organizationId,observedAt=date(b.observedAt);if(observedAt>new Date())throw new BadRequestException('Observation cannot be in the future');
  const activity=str(b.activity,200),outcome=str(b.outcome,2000);
  const report=activity+'\n'+outcome,safety=detectSafetySignals(report).escalate;
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'field:manage');
   const row=await tx.marketingTradeActivity.create({data:{
    organizationId:org,retailer:str(b.retailer,160),activity:safety?'Restricted safety report':activity,
    market:str(b.market,100),displayRef:str(b.displayRef,200),photoAuditRef:str(b.photoAuditRef,200),
    outcome:safety?'Details were routed to the restricted quality queue.':outcome,observedAt,createdBy:actor.userId,
   }});
   await audit(tx,actor,'TRADE_OBSERVED','MarketingTradeActivity',row.id,{source:'manual entry',market:row.market});
   if(safety)await captureSafetyCase(tx,{organizationId:org,actorId:actor.userId,sourceRef:'field:'+row.id,text:report});
   return {...row,source:'manual entry',safetyRouted:safety,...offline};
  });
 }
}
