import {BadRequestException,ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import type {MarketingEducationJourney} from '@prisma/client';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {assertVersion,audit,authorize,choice,exact,identifier,json,lock,offline,str} from './x1-work-planning-domain.js';
import {educationPreview} from './x6-channel-operations.js';

/** Part XV WF68: persisted education journeys with maker/checker activation. Delivery is simulated: nothing is sent. */
const DAY=86400000;
export const JOURNEY_ACTIONS=['SUBMIT','APPROVE','REJECT','PAUSE','RETIRE'] as const;
type Action=typeof JOURNEY_ACTIONS[number];
type Step={contentRef:string;delayDays:number};
export function startsOn(v:unknown){
 const s=str(v,10);if(!/^\d{4}-\d{2}-\d{2}$/.test(s))throw new BadRequestException('startsOn: YYYY-MM-DD');
 const d=new Date(s+'T00:00:00Z');if(d.toISOString().slice(0,10)!==s)throw new BadRequestException('startsOn: a real date');return d;
}
export function journeyInput(raw:unknown){
 const b=exact(raw,['name','segment','startsOn','steps']);
 const name=str(b.name,120).trim();if(name.length<3)throw new BadRequestException('name: 3-120 characters');
 const p=educationPreview({segment:b.segment,consent:true,steps:b.steps});
 return{name,segment:p.segment,startsOn:startsOn(b.startsOn),steps:p.steps.map(s=>({contentRef:s.contentRef,delayDays:s.delayDays}))};
}
/** Calendar dates of each step; `due` marks steps whose date has arrived. */
export function journeySchedule(start:Date,steps:readonly Step[],now:Date){
 let day=0;const today=Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate());
 return steps.map((s,i)=>{day+=s.delayDays;const at=start.getTime()+day*DAY;return{step:i+1,contentRef:s.contentRef,date:new Date(at).toISOString().slice(0,10),due:at<=today};});
}
export function journeyTransition(j:Pick<MarketingEducationJourney,'status'|'createdBy'|'submittedBy'>,action:Action,actor:string){
 const need=(ok:boolean,msg:string)=>{if(!ok)throw new ConflictException(msg);};
 switch(action){
  case 'SUBMIT':need(j.status==='DRAFT','Only a draft can be submitted');return 'IN_REVIEW';
  case 'APPROVE':case 'REJECT':
   need(j.status==='IN_REVIEW','Only a journey in review can be decided');
   if(j.submittedBy===actor)throw new ForbiddenException('A second person must review a journey you submitted');
   return action==='APPROVE'?'ACTIVE':'DRAFT';
  case 'PAUSE':need(j.status==='ACTIVE','Only an active journey can be paused');return 'PAUSED';
  case 'RETIRE':need(j.status!=='RETIRED','Journey already retired');return 'RETIRED';
 }
}
export class EducationJourneyOperations{
 constructor(private readonly db:PrismaService){}
 async list(a:VerifiedIdentity,now=new Date()){
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'email:view');
   const rows=await tx.marketingEducationJourney.findMany({where:{organizationId:org},orderBy:{updatedAt:'desc'},take:100});
   const consented=await tx.marketingLeadRecord.count({where:{organizationId:org,consentEvidence:{not:null},stage:{notIn:['LOST']}}});
   return{journeys:rows.map(j=>{const schedule=journeySchedule(j.startsOn,j.steps as Step[],now);
    return{...j,schedule,simulatedDelivery:j.status==='ACTIVE'?{dueSteps:schedule.filter(s=>s.due).length,consentedSyntheticRecipients:consented,wouldSend:false,sendAuthorized:false}:null};}),
    simulated:true,sendAuthorized:false,...offline};
  });
 }
 async create(a:VerifiedIdentity,raw:unknown){
  const d=journeyInput(raw),org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'email:manage');
   const row=await tx.marketingEducationJourney.create({data:{organizationId:org,...d,steps:json(d.steps),createdBy:a.userId}});
   await audit(tx,a,'EDUCATION_JOURNEY_CREATED','MarketingEducationJourney',row.id,{name:d.name,steps:d.steps.length,simulated:true});
   return{...row,simulated:true,...offline};
  });
 }
 async act(a:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','action'],['note']),action=choice(b.action,JOURNEY_ACTIONS),org=a.organizationId;
  const note=b.note===undefined?null:str(b.note,500);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'email:manage');
   if(action==='APPROVE')await authorize(tx,a,'email:release');
   await lock(tx,org,'education-journey');
   const j=await tx.marketingEducationJourney.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!j)throw new NotFoundException('Journey not found');
   assertVersion(j,b.expectedVersion);
   const status=journeyTransition(j,action,a.userId);
   const decided=action==='APPROVE'||action==='REJECT';
   const row=await tx.marketingEducationJourney.update({where:{id:j.id},data:{status,version:{increment:1},
    ...(action==='SUBMIT'?{submittedBy:a.userId,reviewedBy:null,reviewedAt:null,reviewNote:null}:{}),
    ...(action==='APPROVE'?{reviewedBy:a.userId,reviewedAt:new Date(),reviewNote:note}:{}),
    ...(action==='REJECT'?{submittedBy:null,reviewNote:note}:{})}});
   await audit(tx,a,'EDUCATION_JOURNEY_'+action,'MarketingEducationJourney',j.id,{status,note:decided?note:undefined,simulated:true},{status:j.status});
   return{...row,simulated:true,...offline};
  });
 }
}
