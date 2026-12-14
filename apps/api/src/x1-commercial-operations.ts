import type {ApprovalContext} from '@medsol/contracts';
import {BadRequestException,ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import {Prisma,type MarketingPlanLine,type MarketingPurchase,type MarketingKpiTarget,type MarketingLaunchReadiness,type MarketingCampaignCloseout} from '@prisma/client';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {effectiveSettingsWithCompanyCurrency} from './settings.service.js';
// Close-out Z6b
import {assertLaunchSourcePins} from './product-portfolio.js';
import {createStandaloneTask} from './x1-work-operations.js';
import {audit,authorize,lock,exact,str,identifier,optionalId,integer,ids,list,choice,assertVersion,json,hash,user,links,budgetMath,kpiStatus,correctiveProposal,readiness,readyKeys,purchaseNext,date,finite,taskInput,WORK_TYPE,offline} from './x1-work-planning-domain.js';
const channels=['social','search','email','events','print','OOH','broadcast','sponsorship','trade','field','PR','website','other'] as const;
const decision=(b:Record<string,unknown>)=>choice(b.decision,['APPROVED','REJECTED'] as const);
const period=(v:unknown)=>{const s=str(v,7);if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(s))throw new BadRequestException('Period must be YYYY-MM');return s;};
const planDigest=(p:MarketingPlanLine)=>hash([p.id,p.version,p.year,p.quarter,p.program,p.tactic,p.campaignId,p.brandId,p.productId,p.market,p.channel,p.currency,p.plannedMinor,...(p.objectiveId?[p.objectiveId]:[])]);
const purchaseDigest=(p:MarketingPurchase)=>hash([p.id,p.version,p.planLineId,p.title,p.quotes,p.selectedQuote,p.selectionReason]);
const launchDigest=(p:MarketingLaunchReadiness)=>hash([p.id,p.version,p.productId,p.markets,p.launchDate.toISOString(),
 p.checklist,p.decisionReason,...(p.territoryEvidenceDigest?[p.territoryEvidenceDigest]:[])]);
// Close-out Y3: every GO proposal pins exact manual territory evidence.
async function territoryPin(tx:Prisma.TransactionClient,org:string,l:MarketingLaunchReadiness,version:number){
 const markets=l.markets as string[];
 const rows=await tx.launchTerritoryEvidence.findMany({where:{organizationId:org,launchId:l.id,launchVersion:version},
  orderBy:{market:'asc'}});
 if(!markets.length||rows.length!==markets.length||markets.some(m=>!rows.some(r=>r.market===m))||
    rows.some(r=>r.verifiedAt.getTime()<Date.now()-30*86400000||r.verifiedAt>new Date()))
  throw new ConflictException('Current manually recorded stock and price evidence required for every territory');
 // Close-out Z6b
 await assertLaunchSourcePins(tx,org,l.productId,rows,new Date());
 return hash(rows.map(r=>[
  r.id,r.version,r.market,r.stockEvidence,r.priceEvidence,r.createdBy,r.verifiedAt.toISOString(),...(r.sourcePin?[r.sourcePin]:[]),
 ]));
}
const closeoutDigest=(p:MarketingCampaignCloseout)=>hash([p.id,p.version,p.campaignId,p.snapshot,p.lessons,p.obligations]);
const reserved=['APPROVED','PO_RECORDED','DELIVERED','INVOICED'];
const sum=(rows:readonly MarketingPurchase[])=>({committed:rows.filter(r=>reserved.includes(r.status)).reduce((s,r)=>s+r.committedMinor,0),actual:rows.filter(r=>reserved.includes(r.status)).reduce((s,r)=>s+r.actualMinor,0)});
type Quote={supplier:string;minor:number;scope:string;attachments:string[]};
type LaunchItem={key:string;owner:string;evidence:string;approvalId:string|null};
async function getPlan(tx:Prisma.TransactionClient,org:string,id:unknown){const r=await tx.marketingPlanLine.findFirst({where:{organizationId:org,id:identifier(id)}});if(!r)throw new NotFoundException('Plan line not found');return r;}
async function getPurchase(tx:Prisma.TransactionClient,org:string,id:unknown){const r=await tx.marketingPurchase.findFirst({where:{organizationId:org,id:identifier(id)}});if(!r)throw new NotFoundException('Purchase not found');return r;}
async function getKpi(tx:Prisma.TransactionClient,org:string,id:unknown){const r=await tx.marketingKpiTarget.findFirst({where:{organizationId:org,id:identifier(id)}});if(!r)throw new NotFoundException('KPI not found');return r;}
async function getLaunch(tx:Prisma.TransactionClient,org:string,id:unknown){const r=await tx.marketingLaunchReadiness.findFirst({where:{organizationId:org,id:identifier(id)}});if(!r)throw new NotFoundException('Launch not found');return r;}
async function getCloseout(tx:Prisma.TransactionClient,org:string,id:unknown){const r=await tx.marketingCampaignCloseout.findFirst({where:{organizationId:org,id:identifier(id)}});if(!r)throw new NotFoundException('Closeout not found');return r;}
async function requestReview(tx:Prisma.TransactionClient,actor:VerifiedIdentity,type:string,id:string,digest:string,version:number,approvalContext?:ApprovalContext){
 return (await import('./approval.service.js')).createGovernedApproval(tx,{organizationId:actor.organizationId,objectType:type,objectId:id,scopeDigest:digest,requestedBy:actor.userId,requiredAuthority:'FINANCE_OR_COMMERCIAL_REVIEW',riskLevel:'R2',scope:{version},...(approvalContext?{approvalContext}:{})});
}
async function decideReview(tx:Prisma.TransactionClient,actor:VerifiedIdentity,type:string,id:string,approvalId:string|null,digest:string,b:Record<string,unknown>){
 if(!approvalId)throw new ConflictException('No pending review');
 return (await import('./approval.service.js')).decideGovernedApproval(tx,{organizationId:actor.organizationId,objectType:type,objectId:id,approvalId,scopeDigest:digest,deciderUserId:actor.userId,decision:decision(b),rationale:str(b.rationale,2000,0)});
}
export function kpiView(r:MarketingKpiTarget){return{...r,state:kpiStatus(r.direction,r.target,r.actual),source:r.actual===null?null:'manual entry',corrective:correctiveProposal(r.name,r.direction,r.target,r.actual),...offline};}
export async function planProjection(tx:Prisma.TransactionClient,org:string){
 const plans=await tx.marketingPlanLine.findMany({where:{organizationId:org},take:500,orderBy:[{year:'desc'},{quarter:'asc'},{id:'asc'}]});
 const purchases=await tx.marketingPurchase.findMany({where:{organizationId:org,planLineId:{in:plans.map(p=>p.id)}}});
 const lines=plans.map(p=>{const totals=sum(purchases.filter(r=>r.planLineId===p.id));return{...p,...budgetMath(p.plannedMinor,totals.committed,totals.actual)};});
 return{lines,purchases};
}
async function launchChecks(tx:Prisma.TransactionClient,org:string,items:LaunchItem[],productId:string,launchDate:Date){
 if(!readiness(items))throw new ConflictException('Every readiness item requires owner and evidence, claims/materials need approval');
 for(const i of items){
  await user(tx,org,i.owner);
  if(i.key==='claims'||i.key==='materials'){
   const a=await tx.approval.findFirst({where:{organizationId:org,id:i.approvalId!,decision:'APPROVED',objectType:'Governed:RegulatedMaterial'}});
   const m=a&&await tx.regulatedMaterial.findFirst({where:{organizationId:org,id:a.objectId,approvalId:a.id,status:'APPROVED',expiresAt:{gt:launchDate}}});
   if(!m||m.objectRef!==productId)throw new ConflictException('Current approved material linked to this product required');
  }
 }
}
async function closeoutSnapshot(tx:Prisma.TransactionClient,org:string,campaignId:string){
 const campaign=await tx.campaign.findFirst({where:{organizationId:org,id:campaignId}});if(!campaign)throw new NotFoundException('Campaign not found');
 const work=(await tx.workflowExecution.findMany({where:{organizationId:org,workflowType:WORK_TYPE,input:{path:['campaignId'],equals:campaignId}},select:{id:true,currentStep:true,version:true}})).sort((a,b)=>a.id.localeCompare(b.id));
 const lines=await tx.marketingPlanLine.findMany({where:{organizationId:org,campaignId},orderBy:{id:'asc'}});
 const purchases=await tx.marketingPurchase.findMany({where:{organizationId:org,planLineId:{in:lines.map(l=>l.id)}},orderBy:{id:'asc'}});
 const kpis=await tx.marketingKpiTarget.findMany({where:{organizationId:org,campaignId},orderBy:{id:'asc'}});
 const assets=await tx.creativeAsset.findMany({where:{organizationId:org,revisions:{some:{publications:{some:{organizationId:org,campaignId}}}}},select:{id:true,status:true,version:true},orderBy:{id:'asc'}});
 const publications=await tx.campaignPublication.findMany({where:{organizationId:org,campaignId},select:{id:true,status:true},orderBy:{id:'asc'}});
 const results=await tx.marketingMetricObservation.findMany({where:{organizationId:org,campaignId,status:'REVIEWED'},
  select:{id:true,metricKey:true,currency:true,value:true,reviewedAt:true},orderBy:{id:'asc'}});
 return{work,reviewedResults:results.map(row=>({...row,value:row.value.toString(),reviewedAt:row.reviewedAt?.toISOString()??null})),allocations:lines.map(l=>{const p=sum(purchases.filter(r=>r.planLineId===l.id));return{id:l.id,version:l.version,currency:l.currency,...budgetMath(l.plannedMinor,p.committed,p.actual)};}),purchases:purchases.map(p=>({id:p.id,status:p.status,version:p.version})),outcomes:kpis.map(k=>({id:k.id,version:k.version,name:k.name,target:k.target,actual:k.actual,state:kpiStatus(k.direction,k.target,k.actual),source:k.actual===null?'unknown':'manual entry'})),assets,publications};
}
export class X1CommercialOperations{
 constructor(private readonly db:PrismaService){}
 async plans(actor:VerifiedIdentity){return withMarketingTenant(this.db,actor.organizationId,async tx=>{await authorize(tx,actor,'budget:view');const org=actor.organizationId;
  const p=await planProjection(tx,org),settings=await effectiveSettingsWithCompanyCurrency(tx,org);
  const refs=await Promise.all([tx.campaign.findMany({where:{organizationId:org},select:{id:true,name:true},take:200}),tx.brand.findMany({where:{organizationId:org,status:'ACTIVE'},select:{id:true,name:true},take:200}),tx.marketingProduct.findMany({where:{organizationId:org},select:{id:true,name:true},take:200}),tx.user.findMany({where:{organizationId:org,disabledAt:null},select:{id:true,name:true},take:200})]);
  const allocations=new Map<string,{currency:string;quarter:number;channel:string;productId:string|null;plannedMinor:number;committedMinor:number;actualMinor:number}>();
  for(const l of p.lines.filter(l=>l.status==='APPROVED')){const key=JSON.stringify([l.currency,l.quarter,l.channel,l.productId]);const a=allocations.get(key)??{currency:l.currency,quarter:l.quarter,channel:l.channel,productId:l.productId,plannedMinor:0,committedMinor:0,actualMinor:0};a.plannedMinor+=l.plannedMinor;a.committedMinor+=l.committedMinor;a.actualMinor+=l.actualMinor;allocations.set(key,a);}
  return{...p,currency:settings['org.currency'],allocations:[...allocations.values()],campaigns:refs[0],brands:refs[1],products:refs[2],users:refs[3],launches:await tx.marketingLaunchReadiness.findMany({where:{organizationId:org},take:200}),closeouts:await tx.marketingCampaignCloseout.findMany({where:{organizationId:org},take:200}),...offline};
 });}
 async savePlan(actor:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['year','quarter','program','tactic','market','channel','plannedMinor','expectedVersion'],['id','campaignId','brandId','productId','objectiveId']),org=actor.organizationId;
  const data={year:integer(b.year,2020,2100),quarter:integer(b.quarter,1,4),program:str(b.program,120),tactic:str(b.tactic,160),market:str(b.market,100),channel:choice(b.channel,channels),plannedMinor:integer(b.plannedMinor,1),campaignId:optionalId(b.campaignId),brandId:optionalId(b.brandId),productId:optionalId(b.productId),objectiveId:optionalId(b.objectiveId)};
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'budget:manage');await lock(tx,org,'planning');
   await links(tx,org,data.campaignId,data.brandId,data.productId);const id=optionalId(b.id),prior=id?await getPlan(tx,org,id):null;
   if(b.objectiveId===undefined&&prior)data.objectiveId=prior.objectiveId;
   if(data.objectiveId){
    const target=await tx.marketingObjective.findFirst({where:{organizationId:org,id:data.objectiveId,period:`${data.year}-Q${data.quarter}`},select:{id:true}});
    const campaign=data.campaignId?await tx.campaign.findFirst({where:{organizationId:org,id:data.campaignId},select:{objectiveId:true}}):null;
    if(!target||(campaign&&campaign.objectiveId!==target.id))throw new BadRequestException('Objective must match the campaign and planning quarter');
   }
   if((prior?.version??0)!==integer(b.expectedVersion,0))throw new ConflictException('Plan version changed');
   if(prior&&prior.status!=='DRAFT')throw new ConflictException('Only draft allocations can be edited; approved amendments need a new plan line');
   const settings=await effectiveSettingsWithCompanyCurrency(tx,org),currency=str(settings['org.currency'],3);
   if(!/^[A-Z]{3}$/.test(currency))throw new BadRequestException('Organization currency required');
   const row=prior?await tx.marketingPlanLine.update({where:{id:prior.id},data:{...data,currency,version:{increment:1}}}):await tx.marketingPlanLine.create({data:{organizationId:org,createdBy:actor.userId,currency,...data}});
   await audit(tx,actor,'PLAN_SAVED','MarketingPlanLine',row.id,{version:row.version,plannedMinor:row.plannedMinor,currency});return{...row,...offline};
  });
 }
 async planReview(actor:VerifiedIdentity,id:unknown,raw:unknown,decide=false){
  const b=exact(raw,decide?['expectedVersion','decision','rationale']:['expectedVersion']),org=actor.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'budget:manage');await lock(tx,org,'planning');const p=await getPlan(tx,org,id);assertVersion(p,b.expectedVersion);
   if(decide){if(p.status!=='IN_REVIEW'||p.createdBy===actor.userId)throw new ForbiddenException('Independent allocation reviewer required');
    const a=await decideReview(tx,actor,'MarketingPlanLine',p.id,p.approvalId,planDigest(p),b);
    if(a.decision==='PENDING')return {...p,...offline};
    const row=await tx.marketingPlanLine.update({where:{id:p.id},data:{status:a.decision==='APPROVED'?'APPROVED':'DRAFT',version:{increment:1},approvalId:a.id}});
    await audit(tx,actor,'PLAN_DECIDED','MarketingPlanLine',row.id,{status:row.status,approvalId:a.id});return{...row,...offline};
   }
   if(p.status!=='DRAFT'||p.createdBy!==actor.userId)throw new ConflictException('Plan creator must submit a draft');
   const a=await requestReview(tx,actor,'MarketingPlanLine',p.id,planDigest({...p,version:p.version+1}),p.version+1,{objectType:'BUDGET',risk:'R2',budgetMinor:p.plannedMinor,budgetCurrency:p.currency,channel:p.channel});
   const row=await tx.marketingPlanLine.update({where:{id:p.id},data:{status:'IN_REVIEW',approvalId:a.id,version:{increment:1}}});
   await audit(tx,actor,'PLAN_SUBMITTED','MarketingPlanLine',row.id,{approvalId:a.id});return{...row,...offline};
  });
 }
 async requestPurchase(actor:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['planLineId','title']),org=actor.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'budget:manage');const plan=await getPlan(tx,org,b.planLineId);if(plan.status!=='APPROVED')throw new ConflictException('Approved allocation required');
   const p=await tx.marketingPurchase.create({data:{organizationId:org,planLineId:plan.id,title:str(b.title,160),quotes:json([]),requestedBy:actor.userId}});
   await audit(tx,actor,'PURCHASE_REQUESTED','MarketingPurchase',p.id,{planLineId:plan.id,title:p.title});return{...p,...offline};
  });
 }
 async purchaseAction(actor:VerifiedIdentity,id:unknown,action:unknown,raw:unknown){
  const kind=choice(action,['quotes','submit','decide','po','delivery','invoice'] as const),required={quotes:['expectedVersion','quotes','selectedQuote','selectionReason'],submit:['expectedVersion'],decide:['expectedVersion','decision','rationale'],po:['expectedVersion','poRef'],delivery:['expectedVersion','evidence'],invoice:['expectedVersion','invoiceRef','actualMinor']}[kind],b=exact(raw,required),org=actor.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'budget:manage');await lock(tx,org,'planning');
   const p=await getPurchase(tx,org,id);assertVersion(p,b.expectedVersion);const plan=await getPlan(tx,org,p.planLineId);
   if(plan.status!=='APPROVED')throw new ConflictException('Approved allocation required');
   // Close-out Y3: a purchase uses either the legacy receipt path or the partial-receipt ledger.
   if((kind==='delivery'||kind==='invoice')&&await tx.purchaseReconciliationEntry.findFirst({
    where:{organizationId:org,purchaseId:p.id}}))throw new ConflictException('Use the partial receipt reconciliation workspace');
   let data:Prisma.MarketingPurchaseUpdateInput={version:{increment:1}};
   if(kind==='quotes'){
    purchaseNext(p.status,'QUOTED');if(p.requestedBy!==actor.userId)throw new ForbiddenException('Requester records quotes');
    const quotes=list(b.quotes,q=>{const v=exact(q,['supplier','minor','scope','attachments']);return{supplier:str(v.supplier,160),minor:integer(v.minor,1),scope:str(v.scope,2000),attachments:list(v.attachments,x=>str(x,200),10)};},3,1);
    const selectedQuote=integer(b.selectedQuote,0,quotes.length-1);
    data={...data,status:'QUOTED',quotes:json(quotes),selectedQuote,selectionReason:str(b.selectionReason,1000,3)};
   }else if(kind==='submit'){
    purchaseNext(p.status,'IN_REVIEW');if(p.requestedBy!==actor.userId)throw new ForbiddenException('Requester submits purchase');
    const q=(p.quotes as unknown as Quote[])[p.selectedQuote??-1];if(!q)throw new ConflictException('Selected quote missing');
    const a=await requestReview(tx,actor,'MarketingPurchase',p.id,purchaseDigest({...p,version:p.version+1}),p.version+1,{objectType:'BUDGET',risk:'R2',budgetMinor:q.minor,budgetCurrency:plan.currency,channel:plan.channel});data={...data,status:'IN_REVIEW',approvalId:a.id};
   }else if(kind==='decide'){
    if(p.status!=='IN_REVIEW'||p.requestedBy===actor.userId)throw new ForbiddenException('Independent purchase reviewer required');
    const q=(p.quotes as unknown as Quote[])[p.selectedQuote??-1];if(!q)throw new ConflictException('Selected quote missing');
    const totals=sum(await tx.marketingPurchase.findMany({where:{organizationId:org,planLineId:p.planLineId,id:{not:p.id}}}));
    if(decision(b)==='APPROVED'&&Math.max(totals.committed,totals.actual)+q.minor>plan.plannedMinor)throw new ConflictException('Commitment exceeds approved allocation');
    const a=await decideReview(tx,actor,'MarketingPurchase',p.id,p.approvalId,purchaseDigest(p),b);if(a.decision==='PENDING')return {...p,...offline};data={...data,status:a.decision==='APPROVED'?'APPROVED':'REJECTED',committedMinor:a.decision==='APPROVED'?q.minor:0};
   }else if(kind==='po'){
    purchaseNext(p.status,'PO_RECORDED');const poRef=str(b.poRef,160);
    if(await tx.marketingPurchase.findFirst({where:{organizationId:org,poRef,id:{not:p.id}}}))throw new ConflictException('PO reference already recorded');
    data={...data,status:'PO_RECORDED',poRef};
   }else if(kind==='delivery'){
    purchaseNext(p.status,'DELIVERED');const approval=await tx.approval.findFirst({where:{organizationId:org,id:p.approvalId??'',decision:'APPROVED'}});
    if(!approval||actor.userId===p.requestedBy||actor.userId===approval.decidedBy)throw new ForbiddenException('Independent delivery acceptor required');
    data={...data,status:'DELIVERED',deliveryEvidence:str(b.evidence,2000,3)};
   }else{
    purchaseNext(p.status,'INVOICED');const invoiceRef=str(b.invoiceRef,160),actualMinor=integer(b.actualMinor,0);
    if(actualMinor>p.committedMinor)throw new ConflictException('Invoice above commitment requires independently reviewed amendment');
    if(await tx.marketingPurchase.findFirst({where:{organizationId:org,invoiceRef,id:{not:p.id}}}))throw new ConflictException('Invoice reference already recorded');
    data={...data,status:'INVOICED',invoiceRef,actualMinor};
   }
   const row=await tx.marketingPurchase.update({where:{id:p.id},data});await audit(tx,actor,'PURCHASE_'+kind.toUpperCase(),'MarketingPurchase',row.id,{status:row.status,version:row.version,committedMinor:row.committedMinor,actualMinor:row.actualMinor},{status:p.status,version:p.version});return{...row,...offline};
  });
 }
 async goals(actor:VerifiedIdentity){return withMarketingTenant(this.db,actor.organizationId,async tx=>{await authorize(tx,actor,'budget:view');const org=actor.organizationId;return{goals:await tx.marketingObjective.findMany({where:{organizationId:org},take:200,select:{id:true,name:true,status:true}}),kpis:(await tx.marketingKpiTarget.findMany({where:{organizationId:org},take:500,orderBy:{period:'desc'}})).map(kpiView),...offline};});}
 async saveKpi(actor:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['objectiveId','name','unit','direction','baseline','target','period','expectedVersion'],['id','planLineId','campaignId']),org=actor.organizationId;
  const data={objectiveId:identifier(b.objectiveId),name:str(b.name,120),unit:str(b.unit,30),direction:choice(b.direction,['INCREASE','DECREASE'] as const),baseline:finite(b.baseline),target:finite(b.target),period:period(b.period),planLineId:optionalId(b.planLineId),campaignId:optionalId(b.campaignId)};
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'budget:manage');await lock(tx,org,'planning');
   if(!await tx.marketingObjective.findFirst({where:{organizationId:org,id:data.objectiveId}}))throw new BadRequestException('Unknown tenant goal');if(data.planLineId)await getPlan(tx,org,data.planLineId);await links(tx,org,data.campaignId,null,null);
   const id=optionalId(b.id),prior=id?await getKpi(tx,org,id):null;if((prior?.version??0)!==integer(b.expectedVersion,0))throw new ConflictException('KPI version changed');
   if(prior?.actual!=null)throw new ConflictException('Recorded observations pin this target; create a new period');
   const row=prior?await tx.marketingKpiTarget.update({where:{id:prior.id},data:{...data,version:{increment:1}}}):await tx.marketingKpiTarget.create({data:{organizationId:org,...data}});
   await audit(tx,actor,'KPI_SAVED','MarketingKpiTarget',row.id,{name:row.name,target:row.target,period:row.period,version:row.version});return kpiView(row);
  });
 }
 async observeKpi(actor:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','actual','evidence']),org=actor.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'budget:manage');await lock(tx,org,'planning');const k=await getKpi(tx,org,id);assertVersion(k,b.expectedVersion);
   if(k.period>new Date().toISOString().slice(0,7))throw new BadRequestException('Cannot observe future period');
   if(k.correctiveTaskId)throw new ConflictException('Accepted corrective action pins this observation; use a new KPI period');
   // Close-out Y3: append evidence before projecting the latest native KPI value.
   const actual=finite(b.actual),evidence=str(b.evidence,2000,3);
   if(k.actual!==null&&k.evidence&&!await tx.kpiObservationHistory.findFirst({
    where:{organizationId:org,kpiId:k.id,targetVersion:k.version}})){
    await tx.kpiObservationHistory.create({data:{organizationId:org,kpiId:k.id,targetVersion:k.version,
     value:k.actual,period:k.period,evidence:k.evidence,createdBy:actor.userId}});
   }
   const row=await tx.marketingKpiTarget.update({where:{id:k.id},
    data:{actual,evidence,observedAt:new Date(),version:{increment:1}}});
   await tx.kpiObservationHistory.create({data:{organizationId:org,kpiId:k.id,targetVersion:row.version,
    value:actual,period:k.period,evidence,createdBy:actor.userId}});
   await audit(tx,actor,'KPI_OBSERVED','MarketingKpiTarget',row.id,{actual:row.actual,source:'manual entry',evidence:row.evidence,version:row.version},{actual:k.actual,evidence:k.evidence});return kpiView(row);
  });
 }
 async acceptCorrective(actor:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','assignee','estimateMinutes']),org=actor.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'budget:manage');await authorize(tx,actor,'tasks:manage');await lock(tx,org,'planning');const k=await getKpi(tx,org,id);assertVersion(k,b.expectedVersion);if(k.correctiveTaskId)throw new ConflictException('Corrective task already accepted');
   const p=correctiveProposal(k.name,k.direction,k.target,k.actual);if(!p)throw new ConflictException('No off-track KPI proposal');
   const task=await createStandaloneTask(tx,actor,{...p,type:'STANDARD',priority:'HIGH',assignee:b.assignee,estimateMinutes:b.estimateMinutes,campaignId:k.campaignId});
   await tx.marketingKpiTarget.update({where:{id:k.id},data:{correctiveTaskId:task.id,version:{increment:1}}});
   await audit(tx,actor,'KPI_CORRECTIVE_ACCEPTED','MarketingKpiTarget',k.id,{taskId:task.id});return{task,...offline};
  });
 }
 async saveLaunch(actor:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['productId','markets','launchDate','checklist','expectedVersion'],['id']),org=actor.organizationId,productId=identifier(b.productId),markets=list(b.markets,x=>str(x,100),20,1),launchDate=date(b.launchDate);
  const checklist=list(b.checklist,x=>{const i=exact(x,['key','owner','evidence'],['approvalId']);return{key:choice(i.key,readyKeys),owner:identifier(i.owner),evidence:str(i.evidence,2000,0),approvalId:optionalId(i.approvalId)};},6);
  if(new Set(checklist.map(i=>i.key)).size!==checklist.length)throw new BadRequestException('Duplicate checklist key');
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'budget:manage');await lock(tx,org,'planning');await links(tx,org,null,null,productId);for(const i of checklist)await user(tx,org,i.owner);
   const id=optionalId(b.id),prior=id?await getLaunch(tx,org,id):null;if((prior?.version??0)!==integer(b.expectedVersion,0))throw new ConflictException('Launch version changed');
   if(prior&&prior.status!=='DRAFT'&&prior.status!=='HOLD')throw new ConflictException('Launch under review or decided');
   const data={productId,markets:json(markets),launchDate,checklist:json(checklist),status:'DRAFT',approvalId:null,decisionReason:null,territoryEvidenceDigest:null};
   const row=prior?await tx.marketingLaunchReadiness.update({where:{id:prior.id},data:{...data,version:{increment:1}}}):await tx.marketingLaunchReadiness.create({data:{organizationId:org,createdBy:actor.userId,...data}});
   await audit(tx,actor,'LAUNCH_SAVED','MarketingLaunchReadiness',row.id,{version:row.version,productId,markets});return{...row,...offline};
  });
 }
 async launchReview(actor:VerifiedIdentity,id:unknown,raw:unknown,decide=false){
  const b=exact(raw,decide?['expectedVersion','decision','rationale']:['expectedVersion','outcome','reason']),org=actor.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'budget:manage');await lock(tx,org,'planning');const l=await getLaunch(tx,org,id);assertVersion(l,b.expectedVersion);
   if(decide){if(l.status!=='IN_REVIEW'||l.createdBy===actor.userId)throw new ForbiddenException('Independent launch reviewer required');
    const go=l.decisionReason?.startsWith('GO:')===true;
    if(go&&decision(b)==='APPROVED'){
     if(l.launchDate<=new Date())throw new ConflictException('Launch date passed; resubmit');
     await launchChecks(tx,org,l.checklist as unknown as LaunchItem[],l.productId,l.launchDate);
     if(!l.territoryEvidenceDigest||l.territoryEvidenceDigest!==await territoryPin(tx,org,l,l.version-1))
      throw new ConflictException('Territory evidence changed; resubmit launch');
    }
    const a=await decideReview(tx,actor,'MarketingLaunchReadiness',l.id,l.approvalId,launchDigest(l),b),status=a.decision==='APPROVED'?(go?'GO_APPROVED':'HOLD'):'DRAFT';
    const row=await tx.marketingLaunchReadiness.update({where:{id:l.id},data:{status,version:{increment:1}}});await audit(tx,actor,'LAUNCH_DECIDED','MarketingLaunchReadiness',row.id,{status,approvalId:a.id});return{...row,...offline};
   }
   if(l.status!=='DRAFT'||l.createdBy!==actor.userId)throw new ConflictException('Creator must submit draft launch');const outcome=choice(b.outcome,['GO','HOLD'] as const),decisionReason=outcome+':'+str(b.reason,1000,3);
   let territoryEvidenceDigest:string|null=null;
   if(outcome==='GO'){
    if(l.launchDate<=new Date())throw new ConflictException('Future launch date required');
    await launchChecks(tx,org,l.checklist as unknown as LaunchItem[],l.productId,l.launchDate);
    territoryEvidenceDigest=await territoryPin(tx,org,l,l.version);
   }
   const a=await requestReview(tx,actor,'MarketingLaunchReadiness',l.id,
    launchDigest({...l,version:l.version+1,decisionReason,territoryEvidenceDigest}),l.version+1);
   const row=await tx.marketingLaunchReadiness.update({where:{id:l.id},data:{status:'IN_REVIEW',decisionReason,territoryEvidenceDigest,approvalId:a.id,version:{increment:1}}});await audit(tx,actor,'LAUNCH_SUBMITTED','MarketingLaunchReadiness',row.id,{outcome,approvalId:a.id});return{...row,...offline};
  });
 }
 async saveCloseout(actor:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['campaignId','lessons','obligations','expectedVersion']),org=actor.organizationId,campaignId=identifier(b.campaignId),lessons=list(b.lessons,x=>{const l=exact(x,['text','tags']);return{text:str(l.text,2000),tags:list(l.tags,t=>str(t,40),10)};},20),obligations=str(b.obligations,3000,0);
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'budget:manage');await lock(tx,org,'planning');const snapshot=await closeoutSnapshot(tx,org,campaignId);
   // G1-008: lessons describe what happened, so the campaign must have run.
   const ran=await tx.campaign.findFirst({where:{organizationId:org,id:campaignId,status:{in:['LIVE','OPTIMIZING','COMPLETED','ANALYZED','LEARNED','ARCHIVED']}},select:{id:true}});
   if(!ran)throw new ConflictException('Closeout lessons can be captured only for a campaign that has gone live or completed');
   const prior=await tx.marketingCampaignCloseout.findUnique({where:{organizationId_campaignId:{organizationId:org,campaignId}}});
   if((prior?.version??0)!==integer(b.expectedVersion,0))throw new ConflictException('Closeout version changed');if(prior&&prior.status!=='DRAFT')throw new ConflictException('Closeout already submitted');
   const data={snapshot:json(snapshot),lessons:json(lessons),obligations};const row=prior?await tx.marketingCampaignCloseout.update({where:{id:prior.id},data:{...data,version:{increment:1}}}):await tx.marketingCampaignCloseout.create({data:{organizationId:org,campaignId,createdBy:actor.userId,...data}});
   await audit(tx,actor,'CLOSEOUT_SAVED','MarketingCampaignCloseout',row.id,{campaignId,version:row.version});return{...row,...offline};
  });
 }
 async closeoutReview(actor:VerifiedIdentity,id:unknown,raw:unknown,decide=false){
  const b=exact(raw,decide?['expectedVersion','decision','rationale']:['expectedVersion']),org=actor.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'budget:manage');await lock(tx,org,'planning');const c=await getCloseout(tx,org,id);assertVersion(c,b.expectedVersion);
   const snapshot=await closeoutSnapshot(tx,org,c.campaignId);
   const saved=c.snapshot as Record<string,unknown>;
   const pinnedEvidence=Object.fromEntries(Object.entries(saved).filter(([key])=>key!=='campaignStatus'&&key!=='campaignVersion'));
   const {reviewedResults,...legacyEvidence}=snapshot;
   const comparable=Object.hasOwn(saved,'reviewedResults')?{...legacyEvidence,reviewedResults}:legacyEvidence;
   if(hash(comparable)!==hash(pinnedEvidence))throw new ConflictException('Campaign evidence changed; refresh closeout');
   if(decide){if(c.status!=='IN_REVIEW'||c.createdBy===actor.userId)throw new ForbiddenException('Independent closeout reviewer required');
    const a=await decideReview(tx,actor,'MarketingCampaignCloseout',c.id,c.approvalId,closeoutDigest(c),b),status=a.decision==='APPROVED'?'REVIEW_ACCEPTED':'DRAFT';
    const row=await tx.marketingCampaignCloseout.update({where:{id:c.id},data:{status,version:{increment:1}}});await audit(tx,actor,'CLOSEOUT_DECIDED','MarketingCampaignCloseout',row.id,{status,approvalId:a.id});return{...row,...offline};
   }
   if(c.status!=='DRAFT'||c.createdBy!==actor.userId)throw new ConflictException('Creator must submit draft closeout');
   if(snapshot.work.some(w=>!['DONE','CANCELLED'].includes(w.currentStep))||snapshot.purchases.some(p=>!['INVOICED','REJECTED'].includes(p.status))||snapshot.assets.some(a=>a.status==='ACTIVE')||snapshot.publications.some(p=>!['RECONCILED','CANCELLED','BLOCKED'].includes(p.status)))throw new ConflictException('Outstanding tasks, commitments, assets or publications require reconciliation');
   const a=await requestReview(tx,actor,'MarketingCampaignCloseout',c.id,closeoutDigest({...c,version:c.version+1}),c.version+1);
   const row=await tx.marketingCampaignCloseout.update({where:{id:c.id},data:{status:'IN_REVIEW',approvalId:a.id,version:{increment:1}}});await audit(tx,actor,'CLOSEOUT_SUBMITTED','MarketingCampaignCloseout',row.id,{approvalId:a.id});return{...row,...offline};
  });
 }
}
