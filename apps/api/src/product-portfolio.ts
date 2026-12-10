import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {Prisma,type LaunchTerritoryEvidence,type MarketProductEntitlement,type ProductPortfolioRevision} from '@prisma/client';
import type {VerifiedIdentity} from './oidc-identity.js';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {GOVERNED_PREFIX,createGovernedApproval,decideGovernedApproval} from './approval.service.js';
import {assertVersion,audit,authorize,choice,date,exact,hash,identifier,integer,json,list,lock,offline,str} from './x1-work-planning-domain.js';

const serial={isolationLevel:Prisma.TransactionIsolationLevel.Serializable};
export const portfolioStages=['PIPELINE','LAUNCH','GROWTH','MATURE','DECLINE','RETIRED'] as const;
const transitions:Record<string,readonly string[]>={
 PIPELINE:['LAUNCH','RETIRED'],LAUNCH:['GROWTH','DECLINE','RETIRED'],GROWTH:['MATURE','DECLINE','RETIRED'],
 MATURE:['GROWTH','DECLINE','RETIRED'],DECLINE:['GROWTH','RETIRED'],RETIRED:['PIPELINE'],
};
export function marketIso(raw:unknown){
 const value=str(raw,2).toUpperCase();
 if(!/^[A-Z]{2}$/.test(value))throw new BadRequestException('Use an ISO market code');
 return value;
}
function localeOf(raw:unknown){
 const value=str(raw,12);
 try{return Intl.getCanonicalLocales(value)[0]!;}
 catch{throw new BadRequestException('Use a valid language or locale code');}
}
const statusChoice=(v:unknown)=>choice(v,['APPROVED','REJECTED'] as const);
const profileDigest=(r:ProductPortfolioRevision)=>hash([
 r.id,r.version,r.productId,r.stage,r.investmentTier,r.markets,r.rationale,
]);
const marketDigest=(r:MarketProductEntitlement)=>hash([
 r.id,r.version,r.productId,r.market,r.availability,r.currency,r.stockUnits,r.priceMinor,r.stockSource,r.priceSource,
 r.commercialEvidence,r.observedAt.toISOString(),r.validUntil.toISOString(),r.locale,
]);
async function productIn(tx:Prisma.TransactionClient,organizationId:string,rawId:unknown){
 const product=await tx.marketingProduct.findFirst({where:{organizationId,id:identifier(rawId)}});
 if(!product)throw new NotFoundException('Tenant product not found');
 return product;
}
function entitlementCurrent(row:MarketProductEntitlement,now:Date){
 return row.status==='APPROVED'&&row.validUntil>now&&row.availability==='ENABLED';
}
async function approvedEntitlement(tx:Prisma.TransactionClient,org:string,row:MarketProductEntitlement){
 return tx.approval.findFirst({where:{
  organizationId:org,id:row.approvalId??'',objectType:GOVERNED_PREFIX+'MarketProductEntitlement',objectId:row.id,
  decision:'APPROVED',scopeDigest:marketDigest({...row,version:row.version-1}),
 }});
}

export async function assertRegionalEntitlement(
 tx:Prisma.TransactionClient,org:string,productId:string,market:string,locale:string,now=new Date(),
){
 const managed=await tx.marketProductEntitlement.findFirst({where:{organizationId:org,productId}});
 if(!managed)return null;
 const row=await tx.marketProductEntitlement.findFirst({
  where:{organizationId:org,productId,market:market.toUpperCase(),status:'APPROVED'},
 });
 if(!row||!entitlementCurrent(row,now)||row.locale!==localeOf(locale)||!await approvedEntitlement(tx,org,row))
  throw new ConflictException('Current approved product entitlement for this market and locale is required');
 return {id:row.id,version:row.version,digest:marketDigest(row)};
}

export async function assertLaunchSourcePins(
 tx:Prisma.TransactionClient,org:string,productId:string,rows:readonly LaunchTerritoryEvidence[],now:Date,
){
 for(const entry of rows){
  if(!entry.sourcePin)continue;
  const pin=entry.sourcePin as {entitlementId:string;entitlementVersion:number;digest:string};
  const row=await tx.marketProductEntitlement.findFirst({where:{
   organizationId:org,id:pin.entitlementId,productId,market:entry.market.toUpperCase(),version:pin.entitlementVersion,
  }});
  if(!row||!entitlementCurrent(row,now)||row.stockUnits<1||marketDigest(row)!==pin.digest||!await approvedEntitlement(tx,org,row))
   throw new ConflictException('Authoritative launch source changed; synchronize again');
 }
}

export class ProductPortfolioOperations{
 constructor(private readonly db:PrismaService){}

 async list(actor:VerifiedIdentity,query:unknown){
  exact(query,[]);
  const org=actor.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,actor,'budget:view');
   const [products,portfolio,entitlements]=await Promise.all([
    tx.marketingProduct.findMany({where:{organizationId:org},select:{id:true,code:true,name:true,lifecycle:true},take:501,orderBy:{code:'asc'}}),
    tx.productPortfolioRevision.findMany({where:{organizationId:org},orderBy:{createdAt:'desc'},take:501}),
    tx.marketProductEntitlement.findMany({where:{organizationId:org},orderBy:{createdAt:'desc'},take:501}),
   ]);
   if([products,portfolio,entitlements].some(rows=>rows.length>500))
    throw new ConflictException('Portfolio workspace exceeds the current display limit');
   return {products,portfolio,entitlements,...offline};
  });
 }

 async propose(actor:VerifiedIdentity,productInput:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','stage','investmentTier','markets','rationale']),org=actor.organizationId;
  const stage=choice(b.stage,portfolioStages);
  const markets=list(b.markets,input=>{
   const m=exact(input,['market','priority']);
   return {market:marketIso(m.market),priority:choice(m.priority,['PRIMARY','SECONDARY','MONITOR'] as const)};
  },20);
  if(new Set(markets.map(m=>m.market)).size!==markets.length)throw new BadRequestException('Markets must be unique');
  if(stage==='LAUNCH'&&!markets.some(m=>m.priority==='PRIMARY'))throw new BadRequestException('A launch needs a primary market');
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,actor,'budget:manage');
   await lock(tx,org,'planning');
   const product=await productIn(tx,org,productInput);
   const current=await tx.productPortfolioRevision.findFirst({where:{organizationId:org,productId:product.id,status:'APPROVED'}});
   if((current?.version??0)!==integer(b.expectedVersion))throw new ConflictException('Portfolio revision changed');
   if(current&&current.stage!==stage&&!transitions[current.stage]?.includes(stage))
    throw new ConflictException('Portfolio stage transition is unavailable');
   if(await tx.productPortfolioRevision.findFirst({where:{organizationId:org,productId:product.id,status:'IN_REVIEW'}}))
    throw new ConflictException('A portfolio review is already pending');
   const row=await tx.productPortfolioRevision.create({data:{
    organizationId:org,productId:product.id,stage,markets:json(markets),rationale:str(b.rationale,1600,3),
    investmentTier:choice(b.investmentTier,['INVEST','MAINTAIN','REDUCE','NONE'] as const),createdBy:actor.userId,
    version:(current?.version??0)+1,
   }});
   const approval=await createGovernedApproval(tx,{
    organizationId:org,objectType:'ProductPortfolioRevision',objectId:row.id,scopeDigest:profileDigest(row),
    requestedBy:actor.userId,requiredAuthority:'PORTFOLIO_REVIEW',riskLevel:'R1',
    scope:{version:row.version,priorRevisionId:current?.id??null,priorVersion:current?.version??0},
   });
   const saved=await tx.productPortfolioRevision.update({where:{id:row.id},data:{approvalId:approval.id}});
   await audit(tx,actor,'PORTFOLIO_PROPOSED','ProductPortfolioRevision',row.id,{productId:product.id,stage,approvalId:approval.id});
   return {...saved,...offline};
  },serial);
 }

 async decide(actor:VerifiedIdentity,idInput:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','decision','rationale']),org=actor.organizationId,id=identifier(idInput);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,actor,'budget:manage');
   await authorize(tx,actor,'approvals:decide');
   await lock(tx,org,'planning');
   const row=await tx.productPortfolioRevision.findFirst({where:{organizationId:org,id}});
   if(!row)throw new NotFoundException('Tenant portfolio review not found');
   assertVersion(row,b.expectedVersion);
   if(row.status!=='IN_REVIEW'||!row.approvalId)throw new ConflictException('Pending portfolio review required');
   const decision=statusChoice(b.decision);
   const approval=await decideGovernedApproval(tx,{
    organizationId:org,objectType:'ProductPortfolioRevision',objectId:id,approvalId:row.approvalId,scopeDigest:profileDigest(row),
    deciderUserId:actor.userId,decision,rationale:str(b.rationale,1600,3),
   });
   if(decision==='APPROVED'){
    const prior=await tx.productPortfolioRevision.findFirst({where:{organizationId:org,productId:row.productId,status:'APPROVED'}});
    const pin=approval.scope as {priorRevisionId?:string|null;priorVersion?:number};
    if((prior?.id??null)!==pin.priorRevisionId||(prior?.version??0)!==pin.priorVersion)
     throw new ConflictException('Active portfolio revision changed');
    if(row.stage==='RETIRED'&&await tx.marketingLaunchReadiness.findFirst({
     where:{organizationId:org,productId:row.productId,status:{in:['IN_REVIEW','GO_APPROVED']}},
    }))throw new ConflictException('Hold or withdraw active launch approvals before retiring the product');
    if(prior)await tx.productPortfolioRevision.update({where:{id:prior.id},data:{status:'SUPERSEDED',version:{increment:1}}});
    if(row.stage==='RETIRED'||prior?.stage==='RETIRED')await tx.marketingProduct.update({
     where:{organizationId_id:{organizationId:org,id:row.productId}},data:{lifecycle:row.stage==='RETIRED'?'RETIRED':'ACTIVE'},
    });
   }
   const saved=await tx.productPortfolioRevision.update({where:{id},data:{status:decision,version:{increment:1}}});
   await audit(tx,actor,'PORTFOLIO_DECIDED','ProductPortfolioRevision',id,{productId:row.productId,stage:row.stage,decision});
   return {...saved,...offline};
  },serial);
 }

 async proposeMarket(actor:VerifiedIdentity,productInput:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','market','availability','currency','stockUnits','priceMinor','stockSource','priceSource',
   'commercialEvidence','observedAt','validUntil','locale']);
  const org=actor.organizationId,market=marketIso(b.market),observedAt=date(b.observedAt),validUntil=date(b.validUntil);
  if(observedAt>new Date()||validUntil<=new Date()||validUntil.getTime()-observedAt.getTime()>365*86400000)
   throw new BadRequestException('Current source observation and an expiry within one year are required');
  const currency=str(b.currency,3).toUpperCase();
  if(!/^[A-Z]{3}$/.test(currency))throw new BadRequestException('Use an ISO currency code');
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,actor,'budget:manage');
   await lock(tx,org,'planning');
   const product=await productIn(tx,org,productInput);
   const where={organizationId:org,productId:product.id,market};
   const current=await tx.marketProductEntitlement.findFirst({where:{...where,status:'APPROVED'}});
   if((current?.version??0)!==integer(b.expectedVersion))throw new ConflictException('Market entitlement version changed');
   if(await tx.marketProductEntitlement.findFirst({where:{...where,status:'IN_REVIEW'}}))
    throw new ConflictException('A market review is already pending');
   const row=await tx.marketProductEntitlement.create({data:{
    ...where,observedAt,validUntil,currency,locale:localeOf(b.locale),stockUnits:integer(b.stockUnits,0),priceMinor:integer(b.priceMinor,0),
    availability:choice(b.availability,['ENABLED','BLOCKED'] as const),stockSource:str(b.stockSource,300),priceSource:str(b.priceSource,300),
    commercialEvidence:str(b.commercialEvidence,400),createdBy:actor.userId,version:(current?.version??0)+1,
   }});
   const approval=await createGovernedApproval(tx,{
    organizationId:org,objectType:'MarketProductEntitlement',objectId:row.id,scopeDigest:marketDigest(row),
    requestedBy:actor.userId,requiredAuthority:'MARKET_ENTITLEMENT_REVIEW',riskLevel:'R2',
    scope:{version:row.version,priorId:current?.id??null},
   });
   const saved=await tx.marketProductEntitlement.update({where:{id:row.id},data:{approvalId:approval.id}});
   await audit(tx,actor,'ENTITLEMENT_PROPOSED','MarketProductEntitlement',row.id,{productId:product.id,market,approvalId:approval.id});
   return {...saved,internalSource:true,...offline};
  },serial);
 }

 async decideMarket(actor:VerifiedIdentity,idInput:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','decision','rationale']),org=actor.organizationId,id=identifier(idInput);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,actor,'budget:manage');
   await authorize(tx,actor,'approvals:decide');
   await lock(tx,org,'planning');
   const row=await tx.marketProductEntitlement.findFirst({where:{organizationId:org,id}});
   if(!row)throw new NotFoundException('Tenant market entitlement not found');
   assertVersion(row,b.expectedVersion);
   if(row.status!=='IN_REVIEW'||!row.approvalId)throw new ConflictException('Pending entitlement required');
   const decision=statusChoice(b.decision);
   const approval=await decideGovernedApproval(tx,{
    organizationId:org,objectType:'MarketProductEntitlement',objectId:id,approvalId:row.approvalId,scopeDigest:marketDigest(row),
    deciderUserId:actor.userId,decision,rationale:str(b.rationale,1600,3),
   });
   if(decision==='APPROVED'){
    if(row.validUntil<=new Date())throw new ConflictException('Market entitlement expired while awaiting review');
    const prior=await tx.marketProductEntitlement.findFirst({where:{
     organizationId:org,productId:row.productId,market:row.market,status:'APPROVED',
    }});
    if((prior?.id??null)!==(approval.scope as {priorId?:string|null}).priorId)
     throw new ConflictException('Active entitlement changed');
    if(prior)await tx.marketProductEntitlement.update({where:{id:prior.id},data:{status:'SUPERSEDED',version:{increment:1}}});
   }
   const saved=await tx.marketProductEntitlement.update({where:{id},data:{status:decision,version:{increment:1}}});
   await audit(tx,actor,'ENTITLEMENT_DECIDED','MarketProductEntitlement',id,{market:row.market,productId:row.productId,decision});
   return {...saved,internalSource:true,...offline};
  },serial);
 }
}

export async function synchronizeLaunchEvidence(
 tx:Prisma.TransactionClient,actor:VerifiedIdentity,idInput:unknown,raw:unknown,now=new Date(),
){
 const b=exact(raw,['expectedVersion','reason']),organizationId=actor.organizationId,id=identifier(idInput);
 const reason=str(b.reason,1600,3);
 const launch=await tx.marketingLaunchReadiness.findFirst({where:{organizationId,id}});
 if(!launch)throw new NotFoundException('Tenant launch not found');
 assertVersion(launch,b.expectedVersion);
 if(!['DRAFT','HOLD'].includes(launch.status))throw new ConflictException('Draft or held launch required');
 const product=await productIn(tx,organizationId,launch.productId);
 if(product.lifecycle!=='ACTIVE')throw new ConflictException('Active product required');
 const markets=list(launch.markets,item=>({label:str(item,100),code:marketIso(item)}),20,1);
 const sources=[];
 for(const market of markets){
  const row=await tx.marketProductEntitlement.findFirst({
   where:{organizationId,productId:product.id,market:market.code,status:'APPROVED'},
  });
  if(!row||!entitlementCurrent(row,now)||row.stockUnits<1||row.observedAt.getTime()<now.getTime()-30*86400000||
   !await approvedEntitlement(tx,organizationId,row))
   throw new ConflictException('Current approved stock and price source required for '+market.label);
  sources.push({market,row});
 }
 const launchVersion=launch.version+1;
 const synced=[];
 for(const {market,row} of sources){
  const sourcePin={entitlementId:row.id,entitlementVersion:row.version,digest:marketDigest(row)};
  const data={
   launchVersion,stockEvidence:row.stockUnits+' units · '+row.stockSource,
   priceEvidence:row.priceMinor+' '+row.currency+' minor units · '+row.priceSource,
   verifiedAt:row.observedAt,createdBy:actor.userId,sourcePin:json(sourcePin),
  };
  synced.push(await tx.launchTerritoryEvidence.upsert({
   where:{organizationId_launchId_market:{organizationId,launchId:id,market:market.label}},
   create:{organizationId,launchId:id,market:market.label,...data},update:{...data,version:{increment:1}},
  }));
 }
 const saved=await tx.marketingLaunchReadiness.update({where:{id},data:{
  status:'DRAFT',approvalId:null,territoryEvidenceDigest:null,version:{increment:1},
 }});
 await audit(tx,actor,'LAUNCH_SOURCES_SYNCHRONIZED','MarketingLaunchReadiness',id,{
  reason,launchVersion,evidence:synced.map(row=>({id:row.id,market:row.market,sourcePin:row.sourcePin})),
 });
 return {launchId:id,launchVersion:saved.version,evidence:synced,internalSource:true,...offline};
}
