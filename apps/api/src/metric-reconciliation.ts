import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import type {VerifiedIdentity} from './oidc-identity.js';
import {type PrismaService,withMarketingTenant} from './prisma.service.js';
import {audit,authorize,exact,hash,identifier,integer,json,lock,offline,str} from './x1-work-planning-domain.js';
import {reconcileMetric} from './y5-intelligence-domain.js';

const day=86_400_000;
export const reconciliationFields=['campaignId','metric','currency','leftSource','rightSource','tolerance'] as const;

export function reconciliationCriteria(input:Record<string,unknown>){
 const criteria={
  campaignId:identifier(input.campaignId),metric:str(input.metric,80),
  currency:input.currency===null?null:str(input.currency,3,3),
  leftSource:str(input.leftSource,80),rightSource:str(input.rightSource,80),tolerance:integer(input.tolerance),
 };
 if(criteria.leftSource===criteria.rightSource)throw new BadRequestException('Choose distinct sources');
 return criteria;
}

type Criteria=ReturnType<typeof reconciliationCriteria>;

export async function reconcileStoredMetrics(tx:Prisma.TransactionClient,a:VerifiedIdentity,criteria:Criteria,from:Date,to:Date,now:Date){
 const organizationId=a.organizationId;
 const {campaignId,metric,currency,leftSource,rightSource,tolerance}=criteria;
 if(!await tx.campaign.findFirst({where:{organizationId,id:campaignId},select:{id:true}}))
  throw new NotFoundException('Campaign not found');
 async function total(sourceSystem:string){
  const result=await tx.marketingMetricObservation.aggregate({where:{
   organizationId,campaignId,metricKey:metric,currency,sourceSystem,status:'REVIEWED',observedAt:{gte:from,lt:to},
  },_sum:{value:true}});
  return result._sum.value;
 }
 const result=reconcileMetric(await total(leftSource),await total(rightSource),BigInt(tolerance));
 const sourceRef='reconcile:'+hash([campaignId,metric,currency,leftSource,rightSource,from.toISOString(),to.toISOString()]);
 let qualityCaseId:string|null=null;
 if(result.status!=='MATCH'){
  const prior=await tx.qualityCase.findFirst({where:{organizationId,kind:'DATA_QUALITY',sourceRef,status:{in:['OPEN','FIXING']}}});
  if(prior)qualityCaseId=prior.id;
  else{
   const row=await tx.qualityCase.create({data:{
    organizationId,kind:'DATA_QUALITY',sourceRef,status:'OPEN',title:'Metric reconciliation: '+metric,description:JSON.stringify(result),
    severity:'MEDIUM',actions:[],dueAt:new Date(now.getTime()+7*day),createdBy:a.userId,
   }});
   qualityCaseId=row.id;
   await audit(tx,a,'Y5_RECONCILIATION_CASE','QualityCase',row.id,{sourceRef,result});
  }
 }
 return {...result,qualityCaseId,sourceRef,evidenceLabel:'Reviewed stored observations only',...offline};
}

function nextUtcMidnight(now:Date){
 return new Date(Math.floor(now.getTime()/day)*day+day);
}

export class ReconciliationSchedules{
 constructor(private readonly db:PrismaService){}

 async list(a:VerifiedIdentity){
  const organizationId=a.organizationId;
  return withMarketingTenant(this.db,organizationId,async tx=>{
   await authorize(tx,a,'quality:manage');
   const [schedules,campaigns]=await Promise.all([
    tx.metricReconciliationSchedule.findMany({where:{organizationId},orderBy:{createdAt:'desc'},take:100}),
    tx.campaign.findMany({where:{organizationId},select:{id:true,name:true},orderBy:{name:'asc'},take:200}),
   ]);
   return {schedules,campaigns,...offline};
  });
 }

 async save(a:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['title','criteria','enabled','expectedVersion'],['id']);
  const criteria=reconciliationCriteria(exact(b.criteria,reconciliationFields));
  const title=str(b.title,160);
  const expectedVersion=integer(b.expectedVersion);
  const enabled=b.enabled;
  if(typeof enabled!=='boolean')throw new BadRequestException('Choose whether this schedule is enabled');
  const organizationId=a.organizationId;
  const id=b.id===undefined?null:identifier(b.id);
  return withMarketingTenant(this.db,organizationId,async tx=>{
   await authorize(tx,a,'quality:manage');
   await lock(tx,organizationId,'y5-reconcile');
   const prior=id?await tx.metricReconciliationSchedule.findFirst({where:{organizationId,id}}):null;
   if(id&&!prior)throw new NotFoundException('Reconciliation schedule not found');
   if((prior?.version??0)!==expectedVersion)throw new ConflictException('Schedule version changed; reload before retrying');
   if(!await tx.campaign.findFirst({where:{organizationId,id:criteria.campaignId},select:{id:true}}))
    throw new NotFoundException('Campaign not found');
   const changedCriteria=prior&&hash(prior.criteria)!==hash(criteria);
   const nextRunAt=prior?.enabled&&enabled&&!changedCriteria?prior.nextRunAt:nextUtcMidnight(new Date());
   const data={title,criteria:json(criteria),enabled,nextRunAt,createdBy:a.userId};
   const row=prior?await tx.metricReconciliationSchedule.update({
    where:{organizationId_id:{organizationId,id:prior.id}},
    data:{...data,version:{increment:1},...(changedCriteria?{lastResult:Prisma.DbNull}:{})},
   }):await tx.metricReconciliationSchedule.create({data:{...data,organizationId}});
   await audit(tx,a,'Z4B_RECONCILIATION_SCHEDULE_SAVED','MetricReconciliationSchedule',row.id,{title,criteria,enabled,version:row.version});
   return {...row,...offline};
  });
 }
}

export async function sweepMetricReconciliations(db:PrismaService,organizationId:string,now:Date,onError:(id:string)=>void){
 const due=await withMarketingTenant(db,organizationId,tx=>tx.metricReconciliationSchedule.findMany({
  where:{organizationId,enabled:true,nextRunAt:{lte:now}},orderBy:[{nextRunAt:'asc'},{id:'asc'}],select:{id:true},take:30,
 }));
 for(const {id} of due){
  try{
   await withMarketingTenant(db,organizationId,async tx=>{
    await lock(tx,organizationId,'y5-reconcile');
    const row=await tx.metricReconciliationSchedule.findFirst({where:{organizationId,id,enabled:true,nextRunAt:{lte:now}}});
    if(!row)return;
    const user=await tx.user.findFirst({where:{organizationId,id:row.createdBy,disabledAt:null}});
    if(!user?.oidcSubject)throw new ConflictException('The schedule needs an active quality manager');
    const actor={organizationId,userId:user.id,subject:user.oidcSubject,email:user.email,role:user.role};
    await authorize(tx,actor,'quality:manage');
    const criteria=reconciliationCriteria(exact(row.criteria,reconciliationFields));
    const to=row.nextRunAt;
    const from=new Date(to.getTime()-day);
    const result=await reconcileStoredMetrics(tx,actor,criteria,from,to,now);
    const lastResult={...result,from:from.toISOString(),to:to.toISOString()};
    await tx.metricReconciliationSchedule.update({
     where:{organizationId_id:{organizationId,id}},data:{nextRunAt:new Date(to.getTime()+day),lastResult:json(lastResult)},
    });
    await tx.auditEvent.create({data:{
     organizationId,actorType:'SYSTEM',actorId:'metric-reconciliation-cadence',action:'Z4B_RECONCILIATION_RAN',
     objectType:'MetricReconciliationSchedule',objectId:id,correlationId:id+':'+to.toISOString(),after:json(lastResult),
    }});
   });
  }catch{onError(id);}
 }
}
