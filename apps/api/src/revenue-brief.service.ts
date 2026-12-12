// Blueprint: E21/WF95
import type {PrismaClient} from '@prisma/client';
import {withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {authorize} from './x1-work-planning-domain.js';
import {effectiveSettingsInTransaction} from './settings.service.js';
import {attributionLabel,attributionRule,buildRevenueRows,creditText,type AttributionSetting,isSimulatedSource,type NextSpendSuggestionSource,type RevenueRow,type SpendFigure} from './revenue-brief.js';

/** v2.7 Part XIII WF95 revenue section of the WF42 daily brief. Read-only, no model call, no writes. */
const DAY=86400000;
export interface RevenueBrief{date:string;windowDays:number;attribution:AttributionSetting&{label:string;setIn:string};rows:RevenueRow[];bookedCalls:{tracked:false;note:string};customers:{source:string};
 spendSource:string;nextSpend:{available:boolean;note:string};aiGenerated:false;authorizesActions:false;externalEffectsAuthorized:false}
export class RevenueBriefOperations{
 constructor(private readonly db:PrismaClient,private readonly suggestions?:NextSpendSuggestionSource){}
 async brief(a:VerifiedIdentity,query?:Record<string,unknown>,now=new Date()):Promise<RevenueBrief>{
  const raw=Number(query?.days??30),windowDays=Number.isInteger(raw)&&raw>=1&&raw<=90?raw:30;
  const org=a.organizationId,since=new Date(now.getTime()-windowDays*DAY);
  const data=await withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'analytics:view');
   const attribution=attributionRule(await effectiveSettingsInTransaction(tx,org));
   const links=await tx.marketingTrackingLink.findMany({where:{organizationId:org},take:2000,select:{id:true,campaignId:true,channel:true,publicationId:true,adRef:true,variant:true}});
   const visitRows=await tx.marketingTrackingLinkVisitDay.groupBy({by:['linkId'],where:{organizationId:org,day:{gte:since.toISOString().slice(0,10)}},_sum:{visits:true}});
   const captures=await tx.marketingLeadCapture.findMany({where:{organizationId:org,createdAt:{gte:since}},select:{linkId:true,leadRecordId:true,origin:true,createdAt:true}});
   const stages=await tx.marketingLeadRecord.findMany({where:{organizationId:org,id:{in:[...new Set(captures.map(c=>c.leadRecordId))]}},select:{id:true,stage:true}});
   const campaignIds=[...new Set(links.map(l=>l.campaignId))];
   const obs=await tx.marketingMetricObservation.findMany({where:{organizationId:org,campaignId:{in:campaignIds},metricKey:'spend_micros',observedAt:{gte:since},status:{in:['REVIEWED','QUARANTINED']},currency:{not:null}},
    select:{campaignId:true,currency:true,value:true,status:true,sourceSystem:true}});
   return {attribution,links,visits:new Map(visitRows.map(v=>[v.linkId,v._sum.visits??0])),captures:captures.map(c=>({linkId:c.linkId,leadRecordId:c.leadRecordId,origin:c.origin,at:c.createdAt.toISOString()})),stages:new Map(stages.map(s=>[s.id,s.stage])),
    spend:obs.map((o):SpendFigure=>({campaignId:o.campaignId,currency:o.currency!,micros:o.value,reviewed:o.status==='REVIEWED',simulated:isSimulatedSource(o.sourceSystem)}))};
  });
  const pre=buildRevenueRows(data);
  const suggestions=this.suggestions?await this.suggestions.suggest(org,pre.map(r=>r.key)):undefined;
  const rows=suggestions?buildRevenueRows({...data,suggestions}):pre;
  return {date:now.toISOString().slice(0,10),windowDays,rows,attribution:{...data.attribution,label:attributionLabel(data.attribution),setIn:'Settings → Growth'},
   bookedCalls:{tracked:false,note:'No booking status exists yet; "opportunities" counts leads that reached the OPPORTUNITY or WON stage.'},
   customers:{source:'Leads marked WON in the lead pipeline (no CRM deal sync configured).'},
   spendSource:'Campaign spend_micros observations: REVIEWED figures drive cost per lead; unreviewed (QUARANTINED) figures are shown and labelled; currencies are never converted or summed.',
   nextSpend:{available:!!this.suggestions,note:this.suggestions?'Suggestions from owner-approved budget rules (WF92).':'No budget rule source connected (WF92); no next-spend suggestion.'},
   aiGenerated:false,authorizesActions:false,externalEffectsAuthorized:false};
 }
}
/** Adapter for the WF42 daily brief: one "Revenue" section (lead adds it in DailyBriefService when analytics:view). */
export function revenueBriefSection(b:RevenueBrief){
 const camp=b.rows.filter(r=>r.level==='CAMPAIGN');
 return {id:'revenue',title:'Revenue',count:camp.length,items:camp.slice(0,6).map(r=>({label:'Campaign '+r.campaignId,
  detail:(b.attribution?'('+attributionLabel(b.attribution)+') ':'')+r.visits+' visits · '+r.leads+' leads · '+r.qualified+' qualified · '+r.customers+' customers'
   +(r.creditAllocation?' · credit allocation '+creditText(r.creditAllocation.leadsMicroCredits)+' leads, '+r.creditAllocation.model+', '+r.creditAllocation.windowDays+'-day window':'')
   +(r.labels.length?' · '+r.labels.join(', ').toLowerCase().replace(/_/g,' '):''),
  link:'/app/growth',severity:'INFO' as const}))};
}
