import {BadRequestException,ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import type {MarketingObjective,Prisma} from '@prisma/client';
import {audit,authorize,exact,identifier,lock,str,user} from './x1-work-planning-domain.js';
import {createGovernedApproval,decideGovernedApproval} from './approval.service.js';
import {budgetBreakdown,resultsBreakdown,resultsFor} from './campaign-portfolio.js';
import {knowledgeSourceDigest} from './knowledge-retrieval.js';
import type {VerifiedIdentity} from './oidc-identity.js';

export function quarterBounds(period:unknown){
 if(typeof period!=='string'||!/^\d{4}-Q[1-4]$/.test(period)||Number(period.slice(0,4))<2020||Number(period.slice(0,4))>2100)throw new BadRequestException('A quarter such as 2027-Q1 is required');
 const year=Number(period.slice(0,4)),quarter=Number(period.at(-1));
 const start=new Date(Date.UTC(year,(quarter-1)*3,1)),end=new Date(Date.UTC(year,quarter*3,1));
 return {period,year,quarter,start,end,next:`${end.getUTCFullYear()}-Q${end.getUTCMonth()/3+1}`};
}
const selection={id:true,name:true,description:true,ownerUserId:true,target:true,status:true,period:true,createdBy:true,approvalId:true} as const;
const digest=(objective:MarketingObjective)=>knowledgeSourceDigest(JSON.stringify([objective.id,objective.period,objective.name,objective.description,objective.ownerUserId,objective.target]));
const offline={externalEffectsAuthorized:false as const};

export async function quarterlyView(tx:Prisma.TransactionClient,actor:VerifiedIdentity,raw:unknown){
 await authorize(tx,actor,'budget:view');
 const {period,year,quarter,start,end}=quarterBounds(raw),organizationId=actor.organizationId;
 const [objectives,users]=await Promise.all([
  tx.marketingObjective.findMany({where:{organizationId,period},select:selection,orderBy:[{name:'asc'},{id:'asc'}]}),
  tx.user.findMany({where:{organizationId,disabledAt:null},select:{id:true,name:true},orderBy:{name:'asc'},take:500}),
 ]);
 const ids=objectives.map(o=>o.id);
 const campaigns=await tx.campaign.findMany({where:{organizationId,objectiveId:{in:ids}},select:{id:true,objectiveId:true}});
 const campaignToObjective=new Map(campaigns.map(c=>[c.id,c.objectiveId]));
 const campaignIds=campaigns.map(c=>c.id);
 const [lines,measurements]=await Promise.all([
  tx.marketingPlanLine.findMany({where:{organizationId,year,quarter,OR:[{objectiveId:{in:ids}},{campaignId:{in:campaignIds}}]},orderBy:{id:'asc'}}),
  tx.marketingMetricObservation.groupBy({by:['campaignId','metricKey','currency'],where:{organizationId,campaignId:{in:campaignIds},status:'REVIEWED',
   observedAt:{gte:start,lt:end},metricKey:{in:['leads','spend_micros','reported_revenue_micros']}},_sum:{value:true}}),
 ]);
 const approved=lines.filter(l=>l.status==='APPROVED');
 const groups=await tx.marketingPurchase.groupBy({by:['planLineId'],where:{organizationId,planLineId:{in:approved.map(l=>l.id)},status:{notIn:['DRAFT','CANCELLED','REJECTED']}},_sum:{committedMinor:true,actualMinor:true}});
 const purchases=groups.map(g=>({planLineId:g.planLineId,committedMinor:g._sum.committedMinor??0,actualMinor:g._sum.actualMinor??0}));
 const metrics=measurements.map(m=>({campaignId:m.campaignId,metricKey:m.metricKey,currency:m.currency,value:m._sum.value??0n}));
 return {period,users,objectives:objectives.map(o=>{
  const own=lines.filter(l=>(l.campaignId?campaignToObjective.get(l.campaignId):l.objectiveId)===o.id);
  const reviewed=metrics.filter(m=>campaignToObjective.get(m.campaignId)===o.id);
  return {...o,lines:own.map(l=>({...l,committedMinor:purchases.find(p=>p.planLineId===l.id)?.committedMinor??0,actualMinor:purchases.find(p=>p.planLineId===l.id)?.actualMinor??0})),
   budget:budgetBreakdown(own.filter(l=>l.status==='APPROVED'),purchases),results:resultsBreakdown(reviewed),leads:resultsFor(reviewed).leads};
 }),...offline};
}

export async function reviewQuarterObjective(tx:Prisma.TransactionClient,actor:VerifiedIdentity,id:string,raw:unknown){
 const b=exact(raw,['action'],['rationale','name','description','ownerUserId','target']);
 const action=str(b.action,20);
 if(!['UPDATE','SUBMIT','APPROVED','REJECTED','COMPLETE'].includes(action))throw new BadRequestException('Invalid objective action');
 const decide=action==='APPROVED'||action==='REJECTED',organizationId=actor.organizationId;
 await authorize(tx,actor,decide?'campaign:approve':'campaign:edit');
 await lock(tx,organizationId,'planning');
 const row=await tx.marketingObjective.findFirst({where:{organizationId,id,period:{not:null}}});
 if(!row)throw new NotFoundException('Quarterly objective not found');
 if(action==='UPDATE'){
  if(row.createdBy!==actor.userId)throw new ForbiddenException('Objective creator required');
  if(row.status!=='DRAFT')throw new ConflictException('Only a draft objective can be edited');
  const next={name:str(b.name,160,3),description:str(b.description,4000,1),ownerUserId:identifier(b.ownerUserId),target:str(b.target,400,1)};
  await user(tx,organizationId,next.ownerUserId);
  await audit(tx,actor,'QUARTER_OBJECTIVE_EDITED','MarketingObjective',id,next);
  return tx.marketingObjective.update({where:{id},data:next});
 }
 if(action==='COMPLETE'){
  if(row.ownerUserId!==actor.userId&&row.createdBy!==actor.userId)throw new ForbiddenException('Objective owner required');
  if(row.status!=='ACTIVE')throw new ConflictException('Only an active objective can be completed');
  const reason=str(b.rationale,2000,3);
  await audit(tx,actor,'QUARTER_OBJECTIVE_COMPLETED','MarketingObjective',id,{reason});
  return tx.marketingObjective.update({where:{id},data:{status:'COMPLETED'}});
 }
 if(action==='SUBMIT'){
  if(row.createdBy!==actor.userId)throw new ForbiddenException('Objective creator required');
  if(row.status!=='DRAFT'||!row.ownerUserId||!row.target)throw new ConflictException('A draft with an owner and target is required');
  await user(tx,organizationId,row.ownerUserId);
  const approval=await createGovernedApproval(tx,{organizationId,objectType:'QuarterObjective',objectId:id,scopeDigest:digest(row),requestedBy:actor.userId,
   requiredAuthority:'HUMAN_MARKETING_AUTHORITY',riskLevel:'R1',scope:{period:row.period}});
  await audit(tx,actor,'QUARTER_OBJECTIVE_SUBMITTED','MarketingObjective',id,{approvalId:approval.id});
  return tx.marketingObjective.update({where:{id},data:{status:'IN_REVIEW',approvalId:approval.id}});
 }
 if(row.status!=='IN_REVIEW'||!row.approvalId)throw new ConflictException('Objective is not in review');
 const approval=await decideGovernedApproval(tx,{organizationId,objectType:'QuarterObjective',objectId:id,approvalId:row.approvalId,
  scopeDigest:digest(row),deciderUserId:actor.userId,decision:action as 'APPROVED'|'REJECTED',rationale:str(b.rationale,2000,3)});
 const status=approval.decision==='APPROVED'?'ACTIVE':'DRAFT';
 await audit(tx,actor,'QUARTER_OBJECTIVE_DECIDED','MarketingObjective',id,{status,approvalId:approval.id});
 return tx.marketingObjective.update({where:{id},data:{status}});
}

export async function nextQuarterDraft(tx:Prisma.TransactionClient,actor:VerifiedIdentity,raw:unknown){
 const b=exact(raw,['period']);
 const {period,next,year,quarter}=quarterBounds(b.period),to=quarterBounds(next),organizationId=actor.organizationId;
 await authorize(tx,actor,'campaign:edit');
 await authorize(tx,actor,'budget:manage');
 await lock(tx,organizationId,'planning');
 const sources=await tx.marketingObjective.findMany({where:{organizationId,period,status:'ACTIVE'},orderBy:{id:'asc'}});
 const campaigns=await tx.campaign.findMany({where:{organizationId,objectiveId:{in:sources.map(o=>o.id)}},select:{id:true,objectiveId:true}});
 const lines=await tx.marketingPlanLine.findMany({where:{organizationId,year,quarter,status:'APPROVED',OR:[
  {objectiveId:{in:sources.map(o=>o.id)}},{campaignId:{in:campaigns.map(c=>c.id)}}]},orderBy:{id:'asc'}});
 const sourceByCampaign=new Map(campaigns.map(c=>[c.id,c.objectiveId]));
 let objectivesCreated=0,linesCreated=0;
 for(const src of sources){
  let draft=await tx.marketingObjective.findFirst({where:{organizationId,period:next,rolledFromObjectiveId:src.id}});
  if(!draft){
   const owner=src.ownerUserId&&await tx.user.findFirst({where:{organizationId,id:src.ownerUserId,disabledAt:null},select:{id:true}});
   draft=await tx.marketingObjective.create({data:{organizationId,period:next,name:src.name,description:src.description,ownerUserId:owner?owner.id:actor.userId,
    target:src.target,createdBy:actor.userId,status:'DRAFT',rolledFromObjectiveId:src.id}});
   await audit(tx,actor,'QUARTER_OBJECTIVE_CARRIED','MarketingObjective',draft.id,{from:src.id,period:next});objectivesCreated++;
  }
  for(const l of lines.filter(line=>(line.campaignId?sourceByCampaign.get(line.campaignId):line.objectiveId)===src.id)){
   const result=await tx.marketingPlanLine.createMany({data:{organizationId,year:to.year,quarter:to.quarter,objectiveId:draft.id,
    rolledFromPlanLineId:l.id,brandId:l.brandId,productId:l.productId,program:l.program,tactic:l.tactic,market:l.market,channel:l.channel,
    currency:l.currency,plannedMinor:l.plannedMinor,createdBy:actor.userId,status:'DRAFT'},skipDuplicates:true});
   linesCreated+=result.count;
  }
 }
 if(objectivesCreated||linesCreated)await audit(tx,actor,'QUARTER_ROLLOVER_DRAFTED','MarketingObjective',next,{from:period,objectivesCreated,linesCreated});
 return {period:next,objectivesCreated,linesCreated,...offline};
}
