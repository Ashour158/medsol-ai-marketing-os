import {BadRequestException,Injectable} from '@nestjs/common';
import {searchObservances} from '@medsol/contracts';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {fallbackFinePermissions} from './effective-permissions.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {CADENCE_SECTIONS,approverPermission,cadenceSignals} from './agent-cadence.js';
// Close-out Z4b
import {assignedTrendReviewer,TREND_APPROVAL_TYPE} from './trend-review.js';

/**
 * K3 / WF42 daily operating brief. Computed from canonical owners at request
 * time; no model call, no cost, no writes. Each section is permission-gated.
 */
const DAY=86400000;
export interface BriefItem{label:string;detail:string;link:string|null;severity:'INFO'|'ACTION'|'WARNING'|'CRITICAL'}
export interface BriefSection{id:string;title:string;count:number;items:BriefItem[]}
export function briefHeadline(sections:readonly BriefSection[]):string{
 const n=(id:string)=>sections.find(s=>s.id===id)?.count??0;
 const parts=[n('approvals-for-you')?n('approvals-for-you')+' approval'+(n('approvals-for-you')===1?'':'s')+' waiting for you':'',
  n('attention')?n('attention')+(n('attention')===1?' item needs':' items need')+' attention':'',
  n('prep-opening')?n('prep-opening')+' marketing moment'+(n('prep-opening')===1?'':'s')+' to start preparing':'',
  n('moments-this-week')?n('moments-this-week')+' moment'+(n('moments-this-week')===1?'':'s')+' this week':'',
  n('safety-quality')?n('safety-quality')+' safety or quality item'+(n('safety-quality')===1?'':'s'):'',
  n('compliance')?n('compliance')+' regulated material'+(n('compliance')===1?'':'s')+' to review':''].filter(Boolean);
 return parts.length?parts.join(' · ')+'.':'All clear: nothing needs your attention right now.';
}
@Injectable()
export class DailyBriefService{
 constructor(private readonly db:PrismaService){}
 async daily(identity:VerifiedIdentity,query:Record<string,unknown>|undefined,now=new Date()){
  const raw=typeof query?.countries==='string'?query.countries:process.env.MARKETING_MOMENT_COUNTRIES??'';
  const countries=raw.split(',').map(c=>c.trim().toUpperCase()).filter(Boolean);
  if(countries.length>60||countries.some(c=>!/^[A-Z]{2}$/.test(c)))throw new BadRequestException('countries must be ISO codes');
  const fine=fallbackFinePermissions(identity);
  const today=now.toISOString().slice(0,10),week=new Date(now.getTime()+7*DAY).toISOString().slice(0,10);
  const sections:BriefSection[]=[];
  await withMarketingTenant(this.db,identity.organizationId,async tx=>{
   const org=identity.organizationId;
   if(['campaign:approve','creative:approve','claims:review','company:manage','brand:manage'].some(p=>fine.includes(p))){
    const pending=await tx.approval.findMany({where:{organizationId:org,decision:'PENDING',NOT:{requestedBy:identity.userId}},orderBy:{createdAt:'asc'},take:50,
     select:{id:true,objectType:true,riskLevel:true,createdAt:true,scopeExpiresAt:true,scope:true}});
    const mine=pending.filter(a=>a.objectType===TREND_APPROVAL_TYPE
     ?assignedTrendReviewer(a.scope)===identity.userId&&fine.includes('creative:approve')&&fine.includes('approvals:decide')
     :fine.includes(approverPermission(a.objectType)));
    sections.push({id:'approvals-for-you',title:'Approvals waiting for you',count:mine.length,items:mine.slice(0,5).map(a=>{
     const ageH=Math.round((now.getTime()-a.createdAt.getTime())/3600000);
     const expiring=a.scopeExpiresAt&&a.scopeExpiresAt.getTime()-now.getTime()<DAY;
     if(a.objectType===TREND_APPROVAL_TYPE)return {
      label:'Expedited trend review',detail:'Due '+a.scopeExpiresAt?.toISOString(),link:'/app/trends',
      severity:expiring?'WARNING':'ACTION',
     };
     return{label:a.objectType+' · '+a.riskLevel,detail:'Waiting '+(ageH<48?ageH+' h':Math.round(ageH/24)+' days')+(expiring?' · expires within 24 h':''),link:'/app/approvals',severity:expiring||ageH>72?'WARNING':'ACTION'};})});
   }
   const submitted=await tx.approval.count({where:{organizationId:org,decision:'PENDING',requestedBy:identity.userId}});
   if(submitted)sections.push({id:'your-submissions',title:'Your submissions awaiting decision',count:submitted,items:[{label:submitted+' pending',detail:'An independent reviewer must decide.',link:'/app/approvals',severity:'INFO'}]});
   const attention:BriefItem[]=[];
   if(fine.includes('agents:view'))for(const r of await tx.brainRun.findMany({where:{organizationId:org,status:{in:['FAILED','QUARANTINED','NEEDS_INTERVENTION']},updatedAt:{gte:new Date(now.getTime()-3*DAY)}},take:5,select:{id:true,status:true,currentAgentId:true}}))
    attention.push({label:'AI run '+r.status.toLowerCase().replace(/_/g,' '),detail:'Agent '+(r.currentAgentId??'run')+' needs review.',link:'/app/agents',severity:'WARNING'});
   if(fine.includes('operations:view'))for(const i of await tx.incidentResponse.findMany({where:{organizationId:org,acknowledgedAt:null},take:5,select:{kind:true}}))
    attention.push({label:'Incident: '+i.kind,detail:'Unacknowledged.',link:'/app/operations',severity:'CRITICAL'});
   if(attention.length)sections.push({id:'attention',title:'Needs attention',count:attention.length,items:attention});
   // Build-24 K7: the new engines' cadence (company setup, regulated materials, trends, safety/quality), permission-gated.
   const signals=(await cadenceSignals(tx,org,now)).filter(x=>
    fine.includes(x.permission)&&(!x.userIds||x.userIds.includes(identity.userId))&&!x.excludeUserIds?.includes(identity.userId));
   for(const [id,title] of Object.entries(CADENCE_SECTIONS)){
    const items=signals.filter(x=>x.section===id);
    if(items.length)sections.push({id,title,count:items.length,items:items.slice(0,6).map(x=>({label:x.title,detail:x.detail,link:x.link,severity:x.severity}))});
   }
   if(fine.includes('campaign:view')){
    const byStatus=await tx.campaign.groupBy({by:['status'],where:{organizationId:org},_count:{_all:true}});
    const active=byStatus.filter(s=>!['IDEA','CLOSED','CANCELLED','ARCHIVED'].includes(s.status));
    if(active.length)sections.push({id:'campaigns',title:'Campaigns in flight',count:active.reduce((n,s)=>n+s._count._all,0),
     items:active.map(s=>({label:s.status.toLowerCase().replace(/_/g,' '),detail:s._count._all+' campaign'+(s._count._all===1?'':'s'),link:'/app/campaigns',severity:'INFO' as const}))});
   }
  });
  if(fine.includes('calendar:view')){
   const r=searchObservances({from:today,to:new Date(now.getTime()+180*DAY).toISOString().slice(0,10),countries,limit:1000});
   const thisWeek=r.occurrences.filter(o=>o.startDate>=today&&o.startDate<=week);
   const opening=r.occurrences.filter(o=>o.prepStartDate>=today&&o.prepStartDate<=week&&o.startDate>week&&o.sensitivity!=='SOMBER');
   sections.push({id:'moments-this-week',title:'Marketing moments this week',count:thisWeek.length,items:thisWeek.slice(0,6).map(o=>({label:o.name,
    detail:o.startDate+(o.dateCertainty==='ESTIMATED'?' (estimated)':'')+' · '+(o.countries==='GLOBAL'?'Global':o.countries.slice(0,4).join(', ')),link:'/app/calendar',severity:o.sensitivity==='SOMBER'?'WARNING':'INFO'}))});
   sections.push({id:'prep-opening',title:'Start preparing this week',count:opening.length,items:opening.slice(0,6).map(o=>({label:o.name,
    detail:'On '+o.startDate+' · prep from '+o.prepStartDate,link:'/app/content?plan='+encodeURIComponent(o.observanceId)+'&date='+o.startDate,severity:'ACTION'}))});
  }
  return{organizationId:identity.organizationId,userId:identity.userId,date:today,countries,headline:briefHeadline(sections),sections,
   generatedAt:now.toISOString(),aiGenerated:false as const,authorizesActions:false as const};
 }
}
