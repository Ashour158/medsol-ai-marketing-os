import {BadRequestException} from '@nestjs/common';
import type {Prisma} from '@prisma/client';
import type {PermissionId} from '@medsol/contracts';
import {WORK_TYPE} from './x1-work-planning-domain.js';

/**
 * Close-out K10 / WF75: custom KPIs over a governed metric catalog. A KPI can only pick a
 * catalogued metric (no arbitrary queries, no second analytics store) with bounded filters,
 * a target and a direction. Every value carries its source lineage, and "no records in the
 * source yet" (NO_DATA) is never reported as zero.
 */
export type MetricFilters={brandId?:string;campaignId?:string;currency?:string};
type Range={gte:Date;lt:Date};
export interface MetricDefinition{
 id:string;label:string;unit:'count'|'minor_currency'|'hours';source:string;permission:PermissionId;
 filters:readonly ('brandId'|'campaignId'|'currency')[];simulated:boolean;description:string;
 /** null = the source has no records at all for this tenant (missing), otherwise the measured value. */
 measure:(tx:Prisma.TransactionClient,org:string,f:MetricFilters,r:Range)=>Promise<number|null>;
}
const anyRows=async(n:Promise<number>)=>(await n)>0;

export const METRIC_CATALOG:readonly MetricDefinition[]=[
 {id:'tasks.completed',label:'Tasks completed',unit:'count',source:'WorkflowExecution (marketing work tasks)',permission:'tasks:view',filters:['campaignId','brandId'],simulated:false,
  description:'Standalone marketing tasks marked done in the period.',
  measure:async(tx,org,f,r)=>{
   const base={organizationId:org,workflowType:WORK_TYPE};
   if(!await anyRows(tx.workflowExecution.count({where:base})))return null;
   const rows=await tx.workflowExecution.findMany({where:{...base,currentStep:'DONE',completedAt:r},select:{input:true},take:10000});
   return rows.filter(x=>{const i=(x.input??{}) as {campaignId?:string|null;brandId?:string|null};
    return(!f.campaignId||i.campaignId===f.campaignId)&&(!f.brandId||i.brandId===f.brandId);}).length;
  }},
 {id:'approvals.decided',label:'Approvals decided',unit:'count',source:'Approval',permission:'approvals:view',filters:[],simulated:false,
  description:'Independent approval decisions recorded in the period.',
  measure:async(tx,org,_f,r)=>{
   if(!await anyRows(tx.approval.count({where:{organizationId:org}})))return null;
   return tx.approval.count({where:{organizationId:org,decision:{not:'PENDING'},decidedAt:r}});
  }},
 {id:'approvals.median_decision_hours',label:'Median approval decision time',unit:'hours',source:'Approval',permission:'approvals:view',filters:[],simulated:false,
  description:'Median hours from request to decision for approvals decided in the period.',
  measure:async(tx,org,_f,r)=>{
   const rows=await tx.approval.findMany({where:{organizationId:org,decision:{not:'PENDING'},decidedAt:r},select:{createdAt:true,decidedAt:true},take:10000});
   if(!rows.length)return null;
   const h=rows.map(x=>(x.decidedAt!.getTime()-x.createdAt.getTime())/3600000).sort((a,b)=>a-b);
   const mid=Math.floor(h.length/2);
   return Math.round((h.length%2?h[mid]!:(h[mid-1]!+h[mid]!)/2)*10)/10;
  }},
 {id:'budget.actual_spend',label:'Actual marketing spend',unit:'minor_currency',source:'MarketingPurchase',permission:'budget:view',filters:['currency'],simulated:false,
  description:'Actual spend recorded on purchases updated in the period, in one currency.',
  measure:async(tx,org,f,r)=>{
   if(!f.currency)throw new BadRequestException('budget.actual_spend needs a currency filter; totals across currencies are never added');
   const lines=await tx.marketingPlanLine.findMany({where:{organizationId:org,currency:f.currency},select:{id:true},take:5000});
   if(!lines.length)return null;
   const s=await tx.marketingPurchase.aggregate({where:{organizationId:org,planLineId:{in:lines.map(l=>l.id)},updatedAt:r},_sum:{actualMinor:true}});
   return s._sum.actualMinor??0;
  }},
 {id:'events.completed',label:'Events completed with outcome',unit:'count',source:'MarketingEvent',permission:'events:view',filters:[],simulated:false,
  description:'Events that ended in the period and have a recorded outcome.',
  measure:async(tx,org,_f,r)=>{
   if(!await anyRows(tx.marketingEvent.count({where:{organizationId:org}})))return null;
   const rows=await tx.marketingEvent.findMany({where:{organizationId:org,endsAt:r},select:{outcome:true},take:5000});
   return rows.filter(e=>e.outcome!==null).length;
  }},
 {id:'events.registrations',label:'Event registrations',unit:'count',source:'MarketingEventRegistration',permission:'events:view',filters:[],simulated:true,
  description:'Registrations recorded in the period (synthetic registrations are labelled).',
  measure:async(tx,org,_f,r)=>{
   if(!await anyRows(tx.marketingEventRegistration.count({where:{organizationId:org}})))return null;
   return tx.marketingEventRegistration.count({where:{organizationId:org,createdAt:r}});
  }},
 {id:'leads.created',label:'Leads created',unit:'count',source:'MarketingLeadRecord (synthetic)',permission:'leads:view',filters:[],simulated:true,
  description:'Lead records created in the period. Lead records are synthetic until a real CRM is connected.',
  measure:async(tx,org,_f,r)=>{
   if(!await anyRows(tx.marketingLeadRecord.count({where:{organizationId:org}})))return null;
   return tx.marketingLeadRecord.count({where:{organizationId:org,createdAt:r}});
  }},
 {id:'leads.won',label:'Leads won',unit:'count',source:'MarketingLeadRecord (synthetic)',permission:'leads:view',filters:[],simulated:true,
  description:'Lead records moved to won in the period (synthetic).',
  measure:async(tx,org,_f,r)=>{
   if(!await anyRows(tx.marketingLeadRecord.count({where:{organizationId:org}})))return null;
   return tx.marketingLeadRecord.count({where:{organizationId:org,stage:'WON',updatedAt:r}});
  }},
 {id:'quality.cases_opened',label:'Quality and safety cases opened',unit:'count',source:'QualityCase',permission:'quality:view',filters:[],simulated:false,
  description:'Quality, safety and data-quality cases opened in the period.',
  measure:async(tx,org,_f,r)=>{
   if(!await anyRows(tx.qualityCase.count({where:{organizationId:org}})))return null;
   return tx.qualityCase.count({where:{organizationId:org,createdAt:r}});
  }},
];
export const metricById=(id:string)=>METRIC_CATALOG.find(m=>m.id===id);

/** Part XV WF75: optional user-authored ratio — the KPI value is metric ÷ per.metric, both from the governed catalog. */
export type KpiRatio={metricId:string;filters:MetricFilters};
export type KpiDefinitionInput={name:string;description:string;metricId:string;filters:MetricFilters;windowDays:number;direction:'INCREASE'|'DECREASE';
 target:number;warnAt:number|null;per?:KpiRatio};
/** Every catalog permission a KPI reads; viewers and authors need all of them. Empty when a metric left the catalog. */
export function kpiPermissions(d:Pick<KpiDefinitionInput,'metricId'|'per'>):PermissionId[]|null{
 const ms=[metricById(d.metricId),...(d.per?[metricById(d.per.metricId)]:[])];
 if(ms.some(m=>!m))return null;
 return [...new Set(ms.map(m=>m!.permission))];
}
function parseFilters(metric:MetricDefinition,raw:unknown,at:string):MetricFilters{
 const f=(raw??{}) as Record<string,unknown>;
 if(typeof f!=='object'||Array.isArray(f))throw new BadRequestException(at+' must be an object');
 const filters:MetricFilters={};
 for(const [k,val] of Object.entries(f)){
  if(!(metric.filters as readonly string[]).includes(k))throw new BadRequestException(at+'.'+k+' is not available for '+metric.id);
  if(k==='currency'){if(typeof val!=='string'||!/^[A-Z]{3}$/.test(val))throw new BadRequestException(at+'.currency: ISO code such as USD');filters.currency=val;}
  else{if(typeof val!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(val))throw new BadRequestException(at+'.'+k+': id');(filters as Record<string,string>)[k]=val;}
 }
 if(metric.filters.includes('currency')&&!filters.currency)throw new BadRequestException(metric.id+' needs '+at+'.currency');
 return filters;
}
export function parseKpiDefinition(raw:unknown):KpiDefinitionInput{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException('definition must be an object');
 const v=raw as Record<string,unknown>;
 const allowed=['name','description','metricId','filters','windowDays','direction','target','warnAt','per'];
 const bad=Object.keys(v).filter(k=>!allowed.includes(k));
 if(bad.length)throw new BadRequestException('definition: unknown field(s) '+bad.join(', '));
 const name=typeof v.name==='string'?v.name.trim():'';
 if(name.length<3||name.length>120)throw new BadRequestException('name: 3-120 characters');
 const description=typeof v.description==='string'?v.description.trim():'';
 if(description.length>1000)throw new BadRequestException('description: at most 1000 characters');
 const metric=typeof v.metricId==='string'?metricById(v.metricId):undefined;
 if(!metric)throw new BadRequestException('metricId must be one of '+METRIC_CATALOG.map(m=>m.id).join(', '));
 const filters=parseFilters(metric,v.filters,'filters');
 let per:KpiRatio|undefined;
 if(v.per!==undefined&&v.per!==null){
  const r=v.per as Record<string,unknown>;
  if(typeof r!=='object'||Array.isArray(r)||Object.keys(r).some(k=>k!=='metricId'&&k!=='filters'))throw new BadRequestException('per: {metricId, filters}');
  const pm=typeof r.metricId==='string'?metricById(r.metricId):undefined;
  if(!pm)throw new BadRequestException('per.metricId must be one of '+METRIC_CATALOG.map(m=>m.id).join(', '));
  const pf=parseFilters(pm,r.filters,'per.filters');
  if(pm.id===metric.id&&JSON.stringify(pf)===JSON.stringify(filters))throw new BadRequestException('per: a metric divided by itself is always 1');
  if(metric.unit==='minor_currency'&&pm.unit==='minor_currency'&&pf.currency!==filters.currency)throw new BadRequestException('per: currencies must match; amounts are never converted');
  per={metricId:pm.id,filters:pf};
 }
 const windowDays=v.windowDays;
 if(!Number.isInteger(windowDays)||(windowDays as number)<1||(windowDays as number)>366)throw new BadRequestException('windowDays: 1-366');
 if(v.direction!=='INCREASE'&&v.direction!=='DECREASE')throw new BadRequestException('direction: INCREASE or DECREASE');
 const num=(x:unknown,at:string)=>{if(typeof x!=='number'||!Number.isFinite(x)||Math.abs(x)>1e12)throw new BadRequestException(at+': a finite number');return x;};
 const target=num(v.target,'target');
 const warnAt=v.warnAt===undefined||v.warnAt===null?null:num(v.warnAt,'warnAt');
 if(warnAt!==null&&(v.direction==='INCREASE'?warnAt>target:warnAt<target))throw new BadRequestException('warnAt must sit before the target in the KPI direction');
 return{name,description,metricId:metric.id,filters,windowDays:windowDays as number,direction:v.direction,target,warnAt,...(per?{per}:{})};
}

export type KpiStatus='ON_TRACK'|'AT_RISK'|'OFF_TRACK'|'NO_DATA';
export function kpiStatus(d:Pick<KpiDefinitionInput,'direction'|'target'|'warnAt'>,value:number|null):KpiStatus{
 if(value===null)return 'NO_DATA';
 const meets=d.direction==='INCREASE'?value>=d.target:value<=d.target;
 if(meets)return 'ON_TRACK';
 if(d.warnAt!==null&&(d.direction==='INCREASE'?value>=d.warnAt:value<=d.warnAt))return 'AT_RISK';
 return 'OFF_TRACK';
}
export function kpiWindow(windowDays:number,now:Date):Range&{from:string;to:string}{
 const lt=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()+1));
 const gte=new Date(lt.getTime()-windowDays*86400000);
 return{gte,lt,from:gte.toISOString().slice(0,10),to:new Date(lt.getTime()-1).toISOString().slice(0,10)};
}

/** Evaluates one approved KPI in the caller's tenant transaction. */
export async function evaluateKpi(tx:Prisma.TransactionClient,org:string,d:KpiDefinitionInput,now=new Date()){
 const metric=metricById(d.metricId)!;
 const w=kpiWindow(d.windowDays,now);
 const r={gte:w.gte,lt:w.lt};
 const top=await metric.measure(tx,org,d.filters,r);
 const pm=d.per?metricById(d.per.metricId)!:null;
 const bottom=pm?await pm.measure(tx,org,d.per!.filters,r):null;
 // A zero or missing denominator is NO_DATA, never zero or infinity.
 // Money ÷ count stays money (minor units per item); every other ratio is unitless.
 const money=!!pm&&metric.unit==='minor_currency'&&pm.unit!=='minor_currency';
 const raw=pm?ratioValue(top,bottom):top;
 const value=money&&raw!==null?Math.round(raw):raw;
 return{value,status:kpiStatus(d,value),unit:pm?(money?'minor_currency' as const:'ratio' as const):metric.unit,period:{from:w.from,to:w.to},
  lineage:{metricId:metric.id,source:metric.source,filters:d.filters,computedAt:now.toISOString(),simulatedSource:metric.simulated||!!pm?.simulated,
   ...(pm?{per:{metricId:pm.id,source:pm.source,filters:d.per!.filters,numerator:top,denominator:bottom}}:{})},
  missingIsNotZero:true as const};
}
export function ratioValue(top:number|null,bottom:number|null){
 return top===null||bottom===null||bottom===0?null:Math.round(top/bottom*10000)/10000;
}
