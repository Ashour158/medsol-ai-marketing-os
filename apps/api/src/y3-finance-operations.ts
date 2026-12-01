import {comparableBudget} from './configured-approval-gates.js';
import {BadRequestException,ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import {Prisma,type PlanAmendment,type PlanExchangeRate,type PlanScenario} from '@prisma/client';
// Close-out Z6b
import {assertLaunchSourcePins,synchronizeLaunchEvidence} from './product-portfolio.js';
import {FinanceEvidenceOperations} from './finance-evidence.js';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {audit,authorize,lock,exact,str,choice,identifier,integer,assertVersion,json,hash,offline,
 list,record,date,finite,WORK_TYPE} from './x1-work-planning-domain.js';
import {createGovernedApproval,decideGovernedApproval} from './approval.service.js';
import {MarketingLearningService} from './marketing-learning.service.js';
import {createStandaloneTask} from './x1-work-operations.js';
import {conversionTotal,reconcilePurchase,rollup,readinessAge} from './y3-work-finance-domain.js';
// Close-out Z6
import {approvedConversion,approvedCurrencyRows,exchangeDate,exchangeNumerator,exchangeRateText,
 type ApprovedExchangeRate} from './plan-exchange-rate.js';
const serial={isolationLevel:Prisma.TransactionIsolationLevel.Serializable};
const currency=(value:unknown)=>{
 const code=str(value,3);
 if(!/^[A-Z]{3}$/.test(code))throw new BadRequestException('Currency code required');
 return code;
};
const period=(value:unknown)=>{
 const p=str(value,7);
 if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(p)||p>new Date().toISOString().slice(0,7))
  throw new BadRequestException('Current or historical month required');
 return p;
};
async function nativeLine(tx:Prisma.TransactionClient,org:string,id:unknown){
 const row=await tx.marketingPlanLine.findFirst({where:{organizationId:org,id:identifier(id)}});
 if(!row)throw new NotFoundException('Plan line not found');
 return row;
}
async function floorForLine(tx:Prisma.TransactionClient,org:string,id:string){
 const sums=await tx.marketingPurchase.aggregate({where:{organizationId:org,planLineId:id,
  status:{in:['APPROVED','PO_RECORDED','DELIVERED','INVOICED']}},_sum:{committedMinor:true,actualMinor:true}});
 return Math.max(sums._sum.committedMinor??0,sums._sum.actualMinor??0);
}
const amendmentDigest=(a:PlanAmendment)=>hash([a.id,a.version,a.planLineId,a.planVersion,a.beforeMinor,a.afterMinor,a.reason]);
const scenarioDigest=(s:PlanScenario)=>hash([s.id,s.version,s.title,s.allocations]);
type Allocation={id:string;version:number;currency:string;beforeMinor:number;afterMinor:number};
const rateDigest=(row:PlanExchangeRate)=>hash([
 row.id,row.version,row.fromCurrency,row.toCurrency,row.effectiveOn.toISOString(),row.rateNumerator.toString(),row.sourceReference,
]);
function rateView({rateNumerator,effectiveOn,createdAt,...row}:PlanExchangeRate){
 return {...row,createdAt:createdAt.toISOString(),effectiveOn:effectiveOn.toISOString().slice(0,10),rate:exchangeRateText(rateNumerator)};
}
export class Y3FinanceOperations{
 constructor(private readonly db:PrismaService){}
 // Close-out Z6b
 financeEvidence(){return new FinanceEvidenceOperations(this.db);}
 async plans(a:VerifiedIdentity){
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'budget:view');
   const [lines,amendments,scenarios,purchases,entries]=await Promise.all([
    tx.marketingPlanLine.findMany({where:{organizationId:org,status:'APPROVED'},take:500}),
    tx.planAmendment.findMany({where:{organizationId:org},take:200,orderBy:{createdAt:'desc'}}),
    tx.planScenario.findMany({where:{organizationId:org},take:100,orderBy:{createdAt:'desc'}}),
    tx.marketingPurchase.findMany({where:{organizationId:org},take:500}),
    tx.purchaseReconciliationEntry.findMany({where:{organizationId:org},take:2001})
   ]);
   if(entries.length>2000)throw new ConflictException('Procurement history exceeds bounded projection');
   const linkedPlanIds=[...new Set([...amendments,...purchases].map(row=>row.planLineId))];
   const linkedPlans=await tx.marketingPlanLine.findMany({
    where:{organizationId:org,id:{in:linkedPlanIds}},select:{id:true,currency:true},
   });
   const currencies=new Map(linkedPlans.map(plan=>[plan.id,plan.currency]));
   return {lines,scenarios,amendments:amendments.map(a=>({...a,currency:currencies.get(a.planLineId)??null})),purchases:purchases.map(p=>{
    const items=entries.filter(e=>e.purchaseId===p.id);
    return {...p,currency:currencies.get(p.planLineId)??null,entries:items,reconciliation:items.length?reconcilePurchase(p.committedMinor,items):null};
   }),...offline};
  });
 }
 async amendment(a:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['planLineId','expectedVersion','amountMinor','reason']),org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'budget:manage');
   await lock(tx,org,'planning');
   const line=await nativeLine(tx,org,b.planLineId);
   assertVersion(line,b.expectedVersion);
   if(line.status!=='APPROVED')throw new ConflictException('Approved allocation required');
   const afterMinor=integer(b.amountMinor,1);
   if(afterMinor===line.plannedMinor||afterMinor<await floorForLine(tx,org,line.id))
    throw new ConflictException('Amendment must change allocation and cover recorded commitments');
   const row=await tx.planAmendment.create({data:{organizationId:org,planLineId:line.id,planVersion:line.version,
    beforeMinor:line.plannedMinor,afterMinor,reason:str(b.reason,2000,3),status:'IN_REVIEW',createdBy:a.userId}});
   const approval=await createGovernedApproval(tx,{organizationId:org,objectType:'PlanAmendment',objectId:row.id,
    scopeDigest:amendmentDigest(row),requestedBy:a.userId,requiredAuthority:'FINANCE_REVIEW',riskLevel:'R2',
    scope:{version:row.version,planLineId:line.id,planVersion:line.version},approvalContext:{objectType:'BUDGET',risk:'R2',budgetMinor:row.afterMinor,budgetCurrency:line.currency,channel:line.channel}});
   const result=await tx.planAmendment.update({where:{id:row.id},data:{approvalId:approval.id}});
   await audit(tx,a,'Y3_PLAN_AMENDMENT_SUBMITTED','PlanAmendment',row.id,{beforeMinor:row.beforeMinor,afterMinor,approvalId:approval.id});
   return {...result,...offline};
  },serial);
 }
 async amendmentDecision(a:VerifiedIdentity,id:string,raw:unknown){
  const b=exact(raw,['expectedVersion','decision','rationale']),org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'budget:manage');
   await authorize(tx,a,'approvals:decide');
   await lock(tx,org,'planning');
   const row=await tx.planAmendment.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!row)throw new NotFoundException('Allocation amendment not found');
   assertVersion(row,b.expectedVersion);
   if(row.status!=='IN_REVIEW'||!row.approvalId)throw new ConflictException('Pending amendment required');
   const line=await nativeLine(tx,org,row.planLineId);
   if(line.version!==row.planVersion||line.plannedMinor!==row.beforeMinor||line.status!=='APPROVED')
    throw new ConflictException('Allocation changed; resubmit amendment');
   const decision=choice(b.decision,['APPROVED','REJECTED'] as const);
   if(decision==='APPROVED'&&row.afterMinor<await floorForLine(tx,org,line.id))
    throw new ConflictException('Commitment exceeds proposed allocation');
   const approval=await decideGovernedApproval(tx,{organizationId:org,objectType:'PlanAmendment',objectId:id,
    approvalId:row.approvalId,scopeDigest:amendmentDigest(row),deciderUserId:a.userId,
    decision,rationale:str(b.rationale,2000,3)});
   if(approval.decision==='PENDING')return {...row,...offline};
   if(decision==='APPROVED'){
    await tx.marketingPlanLine.update({where:{id:line.id},data:{plannedMinor:row.afterMinor,version:{increment:1}}});
    await audit(tx,a,'Y3_ALLOCATION_AMENDED','MarketingPlanLine',line.id,{amount:row.afterMinor,amendmentId:id},{amount:row.beforeMinor});
   }
   const updated=await tx.planAmendment.update({where:{id},data:{status:decision,version:{increment:1}}});
   await audit(tx,a,'Y3_AMENDMENT_DECIDED','PlanAmendment',id,{decision});
   return {...updated,...offline};
  },serial);
 }
 async scenario(a:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['title','allocations'],['copyId']),org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'budget:manage');
   await lock(tx,org,'planning');
   const proposed=list(b.allocations,x=>{
    const v=exact(x,['planLineId','expectedVersion','amountMinor']);
    return {id:identifier(v.planLineId),version:integer(v.expectedVersion,1),amount:integer(v.amountMinor,1)};
   },50,1);
   if(new Set(proposed.map(p=>p.id)).size!==proposed.length)throw new BadRequestException('Duplicate scenario allocation');
   if(b.copyId!==undefined&&!await tx.planScenario.findFirst({where:{organizationId:org,id:identifier(b.copyId)}}))
    throw new NotFoundException('Scenario source not found');
   const allocations:Allocation[]=[];
   for(const p of proposed){
    const line=await nativeLine(tx,org,p.id);
    assertVersion(line,p.version);
    if(line.status!=='APPROVED'||p.amount<await floorForLine(tx,org,line.id))
     throw new ConflictException('Scenario must cover approved commitments');
    allocations.push({id:line.id,version:line.version,currency:line.currency,beforeMinor:line.plannedMinor,afterMinor:p.amount});
   }
   const row=await tx.planScenario.create({data:{organizationId:org,title:str(b.title,160),
    allocations:json(allocations),status:'IN_REVIEW',createdBy:a.userId}});
   const approval=await createGovernedApproval(tx,{organizationId:org,objectType:'PlanScenario',objectId:row.id,
    scopeDigest:scenarioDigest(row),requestedBy:a.userId,requiredAuthority:'FINANCE_REVIEW',riskLevel:'R2',scope:{version:row.version},
    approvalContext:{objectType:'BUDGET',risk:'R2',...comparableBudget(allocations.map(line=>({currency:line.currency,plannedMinor:line.afterMinor})))}});
   const result=await tx.planScenario.update({where:{id:row.id},data:{approvalId:approval.id}});
   await audit(tx,a,'Y3_SCENARIO_SUBMITTED','PlanScenario',row.id,{approvalId:approval.id,copyId:b.copyId??null});
   return {...result,...offline};
  },serial);
 }
 async scenarioDecision(a:VerifiedIdentity,id:string,raw:unknown){
  const b=exact(raw,['expectedVersion','decision','rationale']),org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'budget:manage');
   await authorize(tx,a,'approvals:decide');
   await lock(tx,org,'planning');
   const row=await tx.planScenario.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!row)throw new NotFoundException('Scenario not found');
   assertVersion(row,b.expectedVersion);
   if(row.status!=='IN_REVIEW'||!row.approvalId)throw new ConflictException('Pending scenario required');
   const allocations=row.allocations as unknown as Allocation[];
   const decision=choice(b.decision,['APPROVED','REJECTED'] as const);
   if(decision==='APPROVED')for(const p of allocations){
    const line=await nativeLine(tx,org,p.id);
    if(line.version!==p.version||line.currency!==p.currency||line.plannedMinor!==p.beforeMinor||line.status!=='APPROVED'||
       p.afterMinor<await floorForLine(tx,org,p.id))throw new ConflictException('Scenario baseline changed; prepare fresh scenario');
   }
   const approval=await decideGovernedApproval(tx,{organizationId:org,objectType:'PlanScenario',objectId:id,approvalId:row.approvalId,
    scopeDigest:scenarioDigest(row),deciderUserId:a.userId,decision,rationale:str(b.rationale,2000,3)});
   if(approval.decision==='PENDING')return {...row,...offline};
   if(decision==='APPROVED')for(const p of allocations){
    await tx.marketingPlanLine.update({where:{id:p.id},data:{plannedMinor:p.afterMinor,version:{increment:1}}});
    await audit(tx,a,'Y3_SCENARIO_ALLOCATION','MarketingPlanLine',p.id,{scenarioId:id,amount:p.afterMinor},{amount:p.beforeMinor});
   }
   const updated=await tx.planScenario.update({where:{id},data:{status:decision==='APPROVED'?'PROMOTED':'REJECTED',version:{increment:1}}});
   await audit(tx,a,'Y3_SCENARIO_DECIDED','PlanScenario',id,{decision});
   return {...updated,...offline};
  },serial);
 }
 async fx(a:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['target','rows'],['asOf']);
  const target=currency(b.target);
  return withMarketingTenant(this.db,a.organizationId,async tx=>{
   await authorize(tx,a,'budget:view');
   if(b.asOf===undefined)return {...conversionTotal(b.rows,target),authority:'UNAPPROVED_ESTIMATE' as const};
   const asOf=exchangeDate(b.asOf);
   const rows=approvedCurrencyRows(b.rows);
   const currencies=[...new Set(rows.map(row=>row.currency).filter(code=>code!==target))];
   const rates=currencies.length?await tx.$queryRaw<ApprovedExchangeRate[]>`
    SELECT DISTINCT ON ("fromCurrency") "id","fromCurrency","effectiveOn","rateNumerator","sourceReference"
    FROM "PlanExchangeRate"
    WHERE "organizationId"=${a.organizationId} AND "toCurrency"=${target} AND "status"='APPROVED'
      AND "effectiveOn"<=${asOf} AND "fromCurrency" IN (${Prisma.join(currencies)})
    ORDER BY "fromCurrency","effectiveOn" DESC
   `:[];
   return {...approvedConversion(rows,target,rates),asOf:asOf.toISOString().slice(0,10)};
  });
 }
 // Close-out Z6: the existing finance owner manages manual rate proposals and approval evidence.
 async exchangeRates(a:VerifiedIdentity){
  return withMarketingTenant(this.db,a.organizationId,async tx=>{
   await authorize(tx,a,'budget:view');
   const rows=await tx.planExchangeRate.findMany({where:{organizationId:a.organizationId},orderBy:{createdAt:'desc'},take:200});
   return {rates:rows.map(rateView),...offline};
  });
 }
 async proposeExchangeRate(a:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['fromCurrency','toCurrency','effectiveOn','rate','sourceReference']);
  const fromCurrency=currency(b.fromCurrency),toCurrency=currency(b.toCurrency);
  if(fromCurrency===toCurrency)throw new BadRequestException('Choose two distinct currencies');
  const org=a.organizationId,effectiveOn=exchangeDate(b.effectiveOn),rateNumerator=exchangeNumerator(b.rate);
  const sourceReference=str(b.sourceReference,300,3);
  const key={organizationId:org,fromCurrency,toCurrency,effectiveOn};
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'budget:manage');
   await lock(tx,org,'planning-fx');
   if(await tx.planExchangeRate.findFirst({where:{...key,status:'IN_REVIEW'}}))
    throw new ConflictException('A rate for this pair and date is already in review');
   const row=await tx.planExchangeRate.create({data:{...key,rateNumerator,sourceReference,status:'IN_REVIEW',createdBy:a.userId}});
   const approval=await createGovernedApproval(tx,{
    organizationId:org,objectType:'PlanExchangeRate',objectId:row.id,scopeDigest:rateDigest(row),requestedBy:a.userId,
    requiredAuthority:'FINANCE_REVIEW',riskLevel:'R2',
    scope:{fromCurrency,toCurrency,effectiveOn:String(b.effectiveOn),rate:exchangeRateText(rateNumerator)},
   });
   const saved=await tx.planExchangeRate.update({where:{id:row.id},data:{approvalId:approval.id}});
   await audit(tx,a,'Z6_FX_RATE_SUBMITTED','PlanExchangeRate',row.id,rateView(saved));
   return {...rateView(saved),...offline};
  });
 }
 async decideExchangeRate(a:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','decision','rationale']);
  const rowId=identifier(id),org=a.organizationId,decision=choice(b.decision,['APPROVED','REJECTED'] as const);
  const rationale=str(b.rationale,2000,3);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'budget:manage');
   await authorize(tx,a,'approvals:decide');
   await lock(tx,org,'planning-fx');
   const row=await tx.planExchangeRate.findFirst({where:{id:rowId,organizationId:org}});
   if(!row)throw new NotFoundException('Exchange rate not found');
   assertVersion(row,b.expectedVersion);
   if(row.status!=='IN_REVIEW'||!row.approvalId)throw new ConflictException('A pending rate is required');
   await decideGovernedApproval(tx,{
    organizationId:org,objectType:'PlanExchangeRate',objectId:row.id,approvalId:row.approvalId,scopeDigest:rateDigest(row),
    deciderUserId:a.userId,decision,rationale,
   });
   if(decision==='APPROVED'){
    const prior=await tx.planExchangeRate.findFirst({where:{organizationId:org,fromCurrency:row.fromCurrency,
     toCurrency:row.toCurrency,effectiveOn:row.effectiveOn,status:'APPROVED'}});
    if(prior){
     await tx.planExchangeRate.update({where:{id:prior.id},data:{status:'SUPERSEDED',version:{increment:1}}});
     await audit(tx,a,'Z6_FX_RATE_SUPERSEDED','PlanExchangeRate',prior.id,{replacementId:row.id});
    }
   }
   const saved=await tx.planExchangeRate.update({where:{id:row.id},data:{status:decision,version:{increment:1}}});
   await audit(tx,a,'Z6_FX_RATE_DECIDED','PlanExchangeRate',row.id,{decision,approvalId:row.approvalId,version:saved.version});
   return {...rateView(saved),...offline};
  });
 }
 async purchaseEntry(a:VerifiedIdentity,id:string,raw:unknown){
  const b=exact(raw,['expectedVersion','kind','reference','amountMinor','evidence']),org=a.organizationId;
  const kind=choice(b.kind,['DELIVERY','INVOICE','CREDIT'] as const);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'budget:manage');
   await lock(tx,org,'planning');
   const purchase=await tx.marketingPurchase.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!purchase)throw new NotFoundException('Purchase not found');
   assertVersion(purchase,b.expectedVersion);
   const plan=await nativeLine(tx,org,purchase.planLineId);
   if(plan.status!=='APPROVED'||!['PO_RECORDED','DELIVERED','INVOICED'].includes(purchase.status)||!purchase.poRef)
    throw new ConflictException('Approved allocation and recorded order required');
   const approval=await tx.approval.findFirst({where:{organizationId:org,id:purchase.approvalId??'',decision:'APPROVED'}});
   if(!approval)throw new ConflictException('Approved purchase required');
   if(a.userId===purchase.requestedBy)throw new ForbiddenException('Independent receipt or finance recorder required');
   if(kind==='DELIVERY'&&a.userId===approval.decidedBy)throw new ForbiddenException('Delivery must differ from finance approver');
   if(kind!=='DELIVERY')await authorize(tx,a,'approvals:decide');
   const entries=await tx.purchaseReconciliationEntry.findMany({where:{organizationId:org,purchaseId:id},take:501});
   if(entries.length>=500)throw new ConflictException('Purchase entry limit reached');
   if(entries.some(e=>e.createdBy===a.userId&&(e.kind==='DELIVERY')!==(kind==='DELIVERY')))
    throw new ForbiddenException('Finance recording and receipt acceptance must be separated');
   if(!entries.length&&(purchase.deliveryEvidence||purchase.invoiceRef))
    throw new ConflictException('Legacy full-delivery record cannot be mixed with partial reconciliation');
   const reference=str(b.reference,160),amountMinor=integer(b.amountMinor,1),evidence=str(b.evidence,2000,3);
   if(await tx.purchaseReconciliationEntry.findFirst({where:{organizationId:org,kind,reference}}))
    throw new ConflictException('Receipt reference already recorded');
   const reconciliation=reconcilePurchase(purchase.committedMinor,[...entries,{kind,amountMinor}]);
   // Close-out Z6b: credits cannot move the net invoice below independently recorded settlements.
   if(kind==='CREDIT'){
    const settlements=await tx.campaignSettlementEvidence.aggregate({
     where:{organizationId:org,purchaseId:id,status:'APPROVED'},_sum:{amountMinor:true},
    });
    if((settlements._sum.amountMinor??0)>reconciliation.netInvoiceMinor)
     throw new ConflictException('Credit would reduce the net invoice below recorded settlement evidence');
   }
   const entry=await tx.purchaseReconciliationEntry.create({data:{organizationId:org,purchaseId:id,kind,
    reference,amountMinor,evidence,createdBy:a.userId}});
   const status=reconciliation.matched?'INVOICED':reconciliation.deliveredMinor===purchase.committedMinor?'DELIVERED':'PO_RECORDED';
   const updated=await tx.marketingPurchase.update({where:{id},data:{actualMinor:reconciliation.netInvoiceMinor,status,version:{increment:1}}});
   await audit(tx,a,'Y3_PURCHASE_ENTRY','MarketingPurchase',id,{entryId:entry.id,kind,reference,reconciliation,
    source:'manual ERP reference, unverified'});
   return {purchase:updated,entry,reconciliation,...offline};
  },serial);
 }
 async kpis(a:VerifiedIdentity){
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'budget:view');
   const targets=await tx.marketingKpiTarget.findMany({where:{organizationId:org},take:500});
   const history=await tx.kpiObservationHistory.findMany({where:{organizationId:org},take:1000,orderBy:{createdAt:'desc'}});
   const reviews=await tx.kpiMonthlyReview.findMany({where:{organizationId:org},take:100,orderBy:{createdAt:'desc'}});
   return {targets,history,reviews,...offline};
  });
 }
 async kpiRollup(a:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['period','unit','name','aggregation','level']),org=a.organizationId;
  const p=period(b.period),unit=str(b.unit,30),name=str(b.name,120);
  const aggregation=choice(b.aggregation,['SUM','MEAN'] as const),level=choice(b.level,['CAMPAIGN','PLAN','GOAL'] as const);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'budget:view');
   const rows=await tx.marketingKpiTarget.findMany({where:{organizationId:org,period:p,unit,name},take:501});
   if(rows.length>500)throw new ConflictException('KPI rollup exceeds capacity');
   const groups=new Map<string,(number|null)[]>();
   for(const row of rows){
    const id=level==='CAMPAIGN'?row.campaignId:level==='PLAN'?row.planLineId:row.objectiveId;
    if(!id)continue;
    const values=groups.get(id)??[];
    values.push(row.actual);
    groups.set(id,values);
   }
   return {period:p,unit,name,aggregation,level,groups:[...groups].map(([id,values])=>({id,...rollup(values,aggregation)})),...offline};
  });
 }
 async monthlyReview(a:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['objectiveId','period','notes','actions']),org=a.organizationId;
  const objectiveId=identifier(b.objectiveId),p=period(b.period);
  const actions=list(b.actions,x=>exact(x,['title','description','assignee','estimateMinutes']),20);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'budget:manage');
   await authorize(tx,a,'tasks:manage');
   await lock(tx,org,'planning');
   if(!await tx.marketingObjective.findFirst({where:{organizationId:org,id:objectiveId}}))
    throw new NotFoundException('Objective not found');
   const targets=await tx.marketingKpiTarget.findMany({where:{organizationId:org,objectiveId,period:p},take:501});
   if(targets.length>500||!targets.length)throw new ConflictException('Bounded period KPI evidence required');
   const snapshot=targets.map(k=>({id:k.id,version:k.version,name:k.name,unit:k.unit,target:k.target,actual:k.actual}));
   const taskIds:string[]=[];
   for(const action of actions){
    const task=await createStandaloneTask(tx,a,{...action,type:'STANDARD',priority:'NORMAL'});
    taskIds.push(task.id);
   }
   const row=await tx.kpiMonthlyReview.create({data:{organizationId:org,objectiveId,period:p,snapshot:json(snapshot),
    notes:str(b.notes,4000,3),taskIds:json(taskIds),createdBy:a.userId}});
   await audit(tx,a,'Y3_MONTHLY_REVIEW','KpiMonthlyReview',row.id,{objectiveId,period:p,taskIds});
   return {...row,...offline};
  },serial);
 }
 async launches(a:VerifiedIdentity){
  return withMarketingTenant(this.db,a.organizationId,async tx=>{
   await authorize(tx,a,'budget:view');
   const org=a.organizationId;
   const launches=await tx.marketingLaunchReadiness.findMany({where:{organizationId:org},take:200});
   const evidence=await tx.launchTerritoryEvidence.findMany({where:{organizationId:org},take:1000});
   // Close-out Z6b
   const now=new Date();
   const views=[];
   for(const launch of launches){
    const entries=[];
    for(const item of evidence.filter(row=>row.launchId===launch.id)){
     const currentVersion=launch.status==='IN_REVIEW'?launch.version-1:launch.status==='GO_APPROVED'?launch.version-2:launch.version;
     let stale=readinessAge(item.verifiedAt,now,30)||item.launchVersion!==currentVersion;
     if(!stale&&item.sourcePin){
      try{await assertLaunchSourcePins(tx,org,launch.productId,[item],now);}
      catch(error){if(!(error instanceof ConflictException))throw error;stale=true;}
     }
     entries.push({...item,stale,manualUnverified:!item.sourcePin});
    }
    views.push({...launch,evidence:entries});
   }
   return {launches:views,...offline};
  });
 }
 // Close-out Z6b
 async synchronizeLaunch(a:VerifiedIdentity,id:string,raw:unknown){
  const organizationId=a.organizationId;
  return withMarketingTenant(this.db,organizationId,async tx=>{
   await authorize(tx,a,'budget:manage');
   await lock(tx,organizationId,'planning');
   return synchronizeLaunchEvidence(tx,a,id,raw);
  },serial);
 }
 async launchAction(a:VerifiedIdentity,id:string,raw:unknown){
  const b=exact(raw,['expectedVersion','action','reason'],['market','stockEvidence','priceEvidence']),org=a.organizationId;
  const action=choice(b.action,['EVIDENCE','WITHDRAW'] as const);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'budget:manage');
   await lock(tx,org,'planning');
   const launch=await tx.marketingLaunchReadiness.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!launch)throw new NotFoundException('Launch not found');
   assertVersion(launch,b.expectedVersion);
   const reason=str(b.reason,2000,3);
   if(action==='EVIDENCE'){
    if(!['DRAFT','HOLD'].includes(launch.status))throw new ConflictException('Draft or held launch required');
    const market=str(b.market,100);
    if(!Array.isArray(launch.markets)||!launch.markets.includes(market))throw new BadRequestException('Launch market required');
    const nextVersion=launch.version+1;
    await tx.launchTerritoryEvidence.updateMany({where:{organizationId:org,launchId:id,launchVersion:launch.version},
     data:{launchVersion:nextVersion}});
    const data={launchVersion:nextVersion,stockEvidence:str(b.stockEvidence,2000,3),
     priceEvidence:str(b.priceEvidence,2000,3),verifiedAt:new Date(),createdBy:a.userId,sourcePin:Prisma.DbNull};
    const row=await tx.launchTerritoryEvidence.upsert({where:{organizationId_launchId_market:{organizationId:org,launchId:id,market}},
     create:{organizationId:org,launchId:id,market,...data},update:{...data,version:{increment:1}}});
    await audit(tx,a,'Y3_TERRITORY_EVIDENCE','MarketingLaunchReadiness',id,{market,evidenceId:row.id,reason,manualUnverified:true});
    const updated=await tx.marketingLaunchReadiness.update({where:{id},data:{status:'DRAFT',approvalId:null,
     territoryEvidenceDigest:null,version:{increment:1}}});
    return {...row,launchVersion:updated.version,manualUnverified:true,...offline};
   }
   await authorize(tx,a,'tasks:manage');
   if(launch.status==='WITHDRAWN')throw new ConflictException('Launch already withdrawn');
   const lines=await tx.marketingPlanLine.findMany({where:{organizationId:org,productId:launch.productId,
    status:'APPROVED'},select:{id:true,campaignId:true},take:501});
   if(lines.length>500)throw new ConflictException('Dependent plan inventory too large');
   const campaigns=[...new Set(lines.flatMap(l=>l.campaignId?[l.campaignId]:[]))];
   const affected=[];
   for(const campaignId of campaigns){
    const task=await createStandaloneTask(tx,a,{title:'Review withdrawn launch dependencies',description:reason,
     type:'STANDARD',priority:'HIGH',assignee:a.userId,estimateMinutes:60,campaignId});
    affected.push(task.id);
   }
   const updated=await tx.marketingLaunchReadiness.update({where:{id},data:{status:'WITHDRAWN',decisionReason:reason,version:{increment:1}}});
   await audit(tx,a,'Y3_LAUNCH_WITHDRAWN','MarketingLaunchReadiness',id,{reason,affectedPlanIds:lines.map(l=>l.id),taskIds:affected});
   return {...updated,affectedPlanIds:lines.map(l=>l.id),taskIds:affected,...offline};
  },serial);
 }
 async archive(a:VerifiedIdentity,id:string){
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'budget:manage');
   await lock(tx,org,'planning');
   const closeout=await tx.marketingCampaignCloseout.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!closeout)throw new NotFoundException('Closeout not found');
   const campaignId=closeout.campaignId;
   const lines=await tx.marketingPlanLine.findMany({where:{organizationId:org,campaignId},take:501});
   if(lines.length>500)throw new ConflictException('Closeout exceeds capacity');
   const purchases=await tx.marketingPurchase.findMany({where:{organizationId:org,planLineId:{in:lines.map(l=>l.id)}},take:501});
   const tasks=await tx.workflowExecution.findMany({where:{organizationId:org,workflowType:WORK_TYPE,
    input:{path:['campaignId'],equals:campaignId}},select:{id:true,currentStep:true,version:true},take:501});
   if(purchases.length>500||tasks.length>500)throw new ConflictException('Closeout exceeds capacity');
   const assets=await tx.creativeAsset.findMany({where:{organizationId:org,revisions:{some:{publications:{some:{organizationId:org,campaignId}}}}},
    select:{id:true,status:true,version:true},take:500});
   const openPurchases=purchases.filter(p=>!['INVOICED','REJECTED'].includes(p.status)).map(p=>({id:p.id,status:p.status}));
   const openTasks=tasks.filter(t=>!['DONE','CANCELLED'].includes(t.currentStep));
   // Close-out Z6b
   const settlementEvidence=await tx.campaignSettlementEvidence.findMany({
    where:{organizationId:org,closeoutId:id,status:'APPROVED'},orderBy:{createdAt:'asc'},take:501,
   });
   if(settlementEvidence.length>500)throw new ConflictException('Settlement evidence exceeds archive capacity');
   const bundle={closeout,openPurchases,openTasks,settlementEvidence,activeAssets:assets.filter(x=>x.status==='ACTIVE'),
    paymentStatus:'UNKNOWN_NOT_ACCOUNTING_AUTHORITY',complete:false,...offline};
   await audit(tx,a,'Y3_CLOSEOUT_ARCHIVED','MarketingCampaignCloseout',id,{digest:hash(bundle)});
   return bundle;
  },serial);
 }
 async lessons(a:VerifiedIdentity,id:string,raw:unknown){
  const b=exact(raw,['expectedVersion']),org=a.organizationId;
  const closeout=await withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'budget:manage');
   await authorize(tx,a,'knowledge:manage');
   const row=await tx.marketingCampaignCloseout.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!row)throw new NotFoundException('Closeout not found');
   assertVersion(row,b.expectedVersion);
   if(row.status!=='REVIEW_ACCEPTED')throw new ConflictException('Accepted closeout required');
   return row;
  });
  const sourceKey='y3-closeout-'+closeout.id+'-'+closeout.version;
  const existing=await withMarketingTenant(this.db,org,tx=>tx.knowledgeDocument.findFirst({
   where:{organizationId:org,sourceKey},select:{id:true,status:true}}));
  if(existing)return {document:existing,replayed:true,...offline};
  const text=list(closeout.lessons,x=>{
   const lesson=record(x);
   return str(lesson.text,2000);
  },20,1).join('\n').slice(0,24000);
  const document=await new MarketingLearningService(this.db).ingestKnowledge(org,a,{sourceKey,
   title:'Reviewed campaign closeout lessons',text,accessMode:'REVIEWERS_ONLY',agentScope:[]});
  return {document,replayed:false,...offline};
 }
}
