// Blueprint: E36 (Part XV): earned coverage and share of voice from people-recorded, independently reviewed observations.
import {BadRequestException,ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import type {MarketingEarnedCoverage} from '@prisma/client';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {exact,str,id,choice,date,expected,authorize,lock,audit,offline} from './x2-events-field-domain.js';

export const COVERAGE_TONES=['POSITIVE','NEUTRAL','NEGATIVE'] as const;
export type CoverageRow=Pick<MarketingEarnedCoverage,'subject'|'competitorName'|'tone'|'reach'|'status'|'publishedAt'>;
export type ShareOfVoice={from:string;to:string;reviewedOnly:true;total:number;
 voices:{name:string;own:boolean;items:number;share:number;reach:number;positive:number;neutral:number;negative:number}[];
 ownNegativeShare:number;unreviewed:number;caveat:string};

/** Share of voice over reviewed coverage only. Shares are by item count (reach is often unknown) and add up to 1. */
export function shareOfVoice(rows:readonly CoverageRow[],from:Date,to:Date):ShareOfVoice{
 const inWindow=rows.filter(r=>r.publishedAt>=from&&r.publishedAt<to),reviewed=inWindow.filter(r=>r.status==='REVIEWED');
 const by=new Map<string,ShareOfVoice['voices'][number]>();
 for(const r of reviewed){
  const own=r.subject==='OWN',name=own?'OWN':(r.competitorName??'').trim().toLowerCase();
  const v=by.get(name)??{name:own?'OWN':(r.competitorName??'').trim(),own,items:0,share:0,reach:0,positive:0,neutral:0,negative:0};
  v.items++;v.reach+=r.reach??0;if(r.tone==='POSITIVE')v.positive++;else if(r.tone==='NEGATIVE')v.negative++;else v.neutral++;
  by.set(name,v);
 }
 const total=reviewed.length,voices=[...by.values()].map(v=>({...v,share:total?Math.round(v.items/total*1000)/1000:0}))
  .sort((a,b)=>Number(b.own)-Number(a.own)||b.items-a.items||a.name.localeCompare(b.name));
 const own=by.get('OWN');
 return{from:from.toISOString(),to:to.toISOString(),reviewedOnly:true,total,voices,
  ownNegativeShare:own&&own.items?Math.round(own.negative/own.items*1000)/1000:0,unreviewed:inWindow.length-reviewed.length,
  caveat:'Counts only coverage people recorded from permitted sources and a second person reviewed. Not a complete media census.'};
}

export function coverageInput(raw:unknown){
 const b=exact(raw,['subject','outlet','headline','publishedAt','tone','sourceReference'],['competitorName','url','reach','campaignId']);
 const subject=choice(b.subject,['OWN','COMPETITOR'] as const);
 const competitorName=subject==='COMPETITOR'?str(b.competitorName,120,2):null;
 if(subject==='OWN'&&b.competitorName!=null&&b.competitorName!=='')throw new BadRequestException('Competitor name only applies to competitor coverage');
 let url:string|null=null;
 if(b.url!=null&&b.url!==''){url=str(b.url,500,8);let u:URL;try{u=new URL(url);}catch{throw new BadRequestException('Coverage link must be a full https address');}if(u.protocol!=='https:')throw new BadRequestException('Coverage link must be a full https address');}
 const publishedAt=date(b.publishedAt);if(publishedAt.getTime()>Date.now()+3600_000)throw new BadRequestException('Publication date cannot be in the future');
 let reach:number|null=null;
 if(b.reach!=null&&b.reach!==''){if(typeof b.reach!=='number'||!Number.isInteger(b.reach)||b.reach<0||b.reach>2_000_000_000)throw new BadRequestException('Reach must be a whole number');reach=b.reach;}
 return{subject,competitorName,outlet:str(b.outlet,160,2),headline:str(b.headline,300,3),url,publishedAt,tone:choice(b.tone,COVERAGE_TONES),reach,
  campaignId:b.campaignId==null||b.campaignId===''?null:id(b.campaignId),sourceReference:str(b.sourceReference,300,3)};
}

export class EarnedMediaOperations{
 constructor(private readonly db:PrismaService){}
 async list(actor:VerifiedIdentity,days=90,now=new Date()){
  const org=actor.organizationId,from=new Date(now.getTime()-days*86400000);
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'events:view');
   const rows=await tx.marketingEarnedCoverage.findMany({where:{organizationId:org,publishedAt:{gte:from}},orderBy:[{publishedAt:'desc'},{id:'asc'}],take:1000});
   return{coverage:rows.slice(0,200),shareOfVoice:shareOfVoice(rows,from,new Date(now.getTime()+3600_000)),noScraping:true,...offline};
  });
 }
 async record(actor:VerifiedIdentity,raw:unknown){
  const input=coverageInput(raw),org=actor.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'events:manage');
   if(input.campaignId&&!await tx.campaign.findFirst({where:{organizationId:org,id:input.campaignId},select:{id:true}}))throw new BadRequestException('Unknown tenant campaign');
   const row=await tx.marketingEarnedCoverage.create({data:{organizationId:org,...input,submittedBy:actor.userId}});
   await audit(tx,actor,'EARNED_COVERAGE_RECORDED','MarketingEarnedCoverage',row.id,{subject:row.subject,tone:row.tone,outlet:row.outlet});
   return{...row,...offline};
  });
 }
 async review(actor:VerifiedIdentity,rawId:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','decision'],['note']),org=actor.organizationId,decision=choice(b.decision,['REVIEWED','REJECTED'] as const);
  const note=b.note==null||b.note===''?null:str(b.note,1000);
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'events:manage');await lock(tx,org,'earned-coverage');
   const p=await tx.marketingEarnedCoverage.findFirst({where:{organizationId:org,id:id(rawId)}});if(!p)throw new NotFoundException('Coverage not found');expected(p,b.expectedVersion);
   if(p.status!=='SUBMITTED')throw new ConflictException('Coverage already reviewed');
   if(p.submittedBy===actor.userId)throw new ForbiddenException('A second person must review coverage you recorded');
   const row=await tx.marketingEarnedCoverage.update({where:{id:p.id},data:{status:decision,reviewedBy:actor.userId,reviewedAt:new Date(),reviewNote:note,version:{increment:1}}});
   await audit(tx,actor,'EARNED_COVERAGE_'+decision,'MarketingEarnedCoverage',row.id,{status:row.status,version:row.version},{status:p.status,version:p.version});
   return{...row,...offline};
  });
 }
}
