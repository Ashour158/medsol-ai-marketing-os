import {BadRequestException,ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import {Prisma,type MarketingEvent,type MarketingEventVendor} from '@prisma/client';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {exact,str,id,optId,number,bool,list,choice,date,dates,timeZone,expected,authorize,currency,lock,audit,eventTypes,eventChecklist,runOfShow,eventTransition,vendorCriteria,vendorScore,leadEligible,eventRoi,fixtureEmail,digest,json,offline,submitReview,decideReview,type Criteria} from './x2-events-field-domain.js';
async function event(tx:Prisma.TransactionClient,org:string,raw:unknown){const r=await tx.marketingEvent.findFirst({where:{organizationId:org,id:id(raw)}});if(!r)throw new NotFoundException('Event not found');return r;}
async function vendor(tx:Prisma.TransactionClient,org:string,raw:unknown){const r=await tx.marketingEventVendor.findFirst({where:{organizationId:org,id:id(raw)}});if(!r)throw new NotFoundException('Vendor not found');return r;}
const vendorDigest=(v:MarketingEventVendor)=>digest([v.id,v.version,v.eventId,v.category,v.supplier,v.quoteMinor,v.criteria,v.selectionReason]);
type Checklist={key:string;label:string;dueAt:string;done:boolean;owner:string|null};
type Schedule={label:string;at:string};
type Goals={leads:number;meetings:number;attendance:number;pipelineMinor:number};
type Budget={name:string;plannedMinor:number;planLineId:string|null};
type Outcome={actualCostMinor:number;leads:number;meetings:number;pipelineMinor:number;attendance:number;evidence:string;completedAt:string};
export class X2EventOperations{
 constructor(private readonly db:PrismaService){}
 async home(actor:VerifiedIdentity){const org=actor.organizationId;return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'events:view');
  const events=await tx.marketingEvent.findMany({where:{organizationId:org},take:200,orderBy:{startsAt:'desc'}});
  const eventIds=events.map(e=>e.id),vendors=await tx.marketingEventVendor.findMany({where:{organizationId:org,eventId:{in:eventIds}},take:1000});
  const registrations=await tx.marketingEventRegistration.findMany({where:{organizationId:org,eventId:{in:eventIds}},take:5000,select:{id:true,eventId:true,status:true,consent:true,version:true,name:true,company:true}});
  return{currency:await currency(tx,org),events:events.map(e=>{const o=e.outcome as unknown as Outcome|null;const rs=registrations.filter(r=>r.eventId===e.id);return{...e,registered:rs.filter(r=>r.status==='REGISTERED').length,waitlisted:rs.filter(r=>r.status==='WAITLISTED').length,checkedIn:rs.filter(r=>r.status==='CHECKED_IN').length,consentedLeadCount:rs.filter(r=>leadEligible(r.consent,r.status)).length,roi:o?eventRoi(o.actualCostMinor,o.leads,o.meetings,o.pipelineMinor,new Date(o.completedAt)):null};}),
   vendors:vendors.map(v=>({...v,score:vendorScore(v.criteria as unknown as Criteria)})),registrations,creators:await tx.marketingCreatorAgreement.findMany({where:{organizationId:org},take:200}),communications:await tx.marketingInternalCommunication.findMany({where:{organizationId:org},take:200}),users:await tx.user.findMany({where:{organizationId:org,disabledAt:null},select:{id:true,name:true},take:200}),simulatedRegistration:true,...offline};
 });}
 async save(actor:VerifiedIdentity,raw:unknown){
  return withMarketingTenant(this.db,actor.organizationId,tx=>saveEventIn(tx,actor,raw));
 }
 async schedule(actor:VerifiedIdentity,rawId:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','checklist','runOfShow']),org=actor.organizationId;
  const checklist=list(b.checklist,x=>{const z=exact(x,['key','label','dueAt','done','owner']);return{key:id(z.key),label:str(z.label,200),dueAt:date(z.dueAt).toISOString(),done:bool(z.done),owner:optId(z.owner)};},50,1);
  if(new Set(checklist.map(c=>c.key)).size!==checklist.length)throw new BadRequestException('Duplicate checklist key');
  const show=list(b.runOfShow,x=>{const z=exact(x,['label','at']);return{label:str(z.label,200),at:date(z.at).toISOString()};},60,1);
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'events:manage');await lock(tx,org,'events');const e=await event(tx,org,rawId);expected(e,b.expectedVersion);if(!['IDEA','PLANNED','CONFIRMED'].includes(e.status))throw new ConflictException('Schedule locked');
   for(const i of checklist)if(i.owner&&!await tx.user.findFirst({where:{organizationId:org,id:i.owner,disabledAt:null}}))throw new BadRequestException('Checklist owner must be active tenant member');
   if(show.some((i,j)=>Date.parse(i.at)<e.startsAt.getTime()||Date.parse(i.at)>e.endsAt.getTime()||j>0&&i.at<show[j-1]!.at))throw new BadRequestException('Run of show must be ordered within event dates');
   const row=await tx.marketingEvent.update({where:{id:e.id},data:{checklist:json(checklist),runOfShow:json(show),version:{increment:1}}});
   await audit(tx,actor,'EVENT_SCHEDULE_SAVED','MarketingEvent',row.id,{version:row.version,checklistCount:checklist.length});return{...row,...offline};
  });
 }
 async transition(actor:VerifiedIdentity,rawId:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','to','reason']),to=choice(b.to,['PLANNED','CONFIRMED','LIVE','COMPLETED','REVIEWED','CANCELLED'] as const),reason=str(b.reason,2000,0),org=actor.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'events:manage');await lock(tx,org,'events');const e=await event(tx,org,rawId);expected(e,b.expectedVersion);eventTransition(e.status,to);
   if(to==='CONFIRMED'&&await tx.marketingEventVendor.findFirst({where:{organizationId:org,eventId:e.id,status:'IN_REVIEW'}}))throw new ConflictException('Vendor commitment awaiting review');
   if(to==='LIVE'&&(new Date()<e.startsAt||new Date()>e.endsAt||(e.checklist as unknown as Checklist[]).some(c=>!c.done)))throw new ConflictException('Live event requires current time window and completed readiness checklist');
   if(to==='REVIEWED'&&!e.outcome)throw new ConflictException('Manual outcomes required before review');
   if(to==='CANCELLED'&&reason.length<3)throw new BadRequestException('Cancellation reason required');
   const row=await tx.marketingEvent.update({where:{id:e.id},data:{status:to,version:{increment:1}}});
   await audit(tx,actor,'EVENT_TRANSITION','MarketingEvent',row.id,{status:to,reason},{status:e.status,version:e.version});return{...row,...offline};
  });
 }
 async addVendor(actor:VerifiedIdentity,rawId:unknown,raw:unknown){
  const b=exact(raw,['category','supplier','quoteMinor','criteria']),org=actor.organizationId,criteria=vendorCriteria(b.criteria);
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'events:manage');await lock(tx,org,'events');const e=await event(tx,org,rawId);if(!['IDEA','PLANNED'].includes(e.status))throw new ConflictException('Event is not accepting vendor proposals');
   const row=await tx.marketingEventVendor.create({data:{organizationId:org,eventId:e.id,category:str(b.category,80),supplier:str(b.supplier,160),quoteMinor:number(b.quoteMinor,1),criteria:json(criteria),createdBy:actor.userId}});
   await audit(tx,actor,'VENDOR_ADDED','MarketingEventVendor',row.id,{eventId:e.id,quoteMinor:row.quoteMinor,score:vendorScore(criteria)});return{...row,score:vendorScore(criteria),...offline};
  });
 }
 async vendorReview(actor:VerifiedIdentity,rawId:unknown,raw:unknown,decide=false){
  const b=exact(raw,decide?['expectedVersion','decision','rationale']:['expectedVersion','reason']),org=actor.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'events:manage');await lock(tx,org,'events');const v=await vendor(tx,org,rawId);expected(v,b.expectedVersion);const e=await event(tx,org,v.eventId);
   if(!['IDEA','PLANNED'].includes(e.status))throw new ConflictException('Event commitment scope is frozen');
   if(decide){if(v.status!=='IN_REVIEW'||v.createdBy===actor.userId)throw new ForbiddenException('Independent vendor reviewer required');
    if(b.decision==='APPROVED'){
     const prior=await tx.marketingEventVendor.findMany({where:{organizationId:org,eventId:e.id,status:'APPROVED'}});
     if(prior.some(p=>p.category===v.category))throw new ConflictException('Category already has an approved vendor');
     const total=(e.budget as unknown as Budget[]).reduce((s,p)=>s+p.plannedMinor,0);
     if(prior.reduce((s,p)=>s+p.quoteMinor,0)+v.quoteMinor>total)throw new ConflictException('Vendor commitment exceeds event allocation');
    }
    const a=await decideReview(tx,actor,'MarketingEventVendor',v,vendorDigest(v),b);
    const row=await tx.marketingEventVendor.update({where:{id:v.id},data:{status:a.decision==='APPROVED'?'APPROVED':'REJECTED',version:{increment:1}}});await audit(tx,actor,'VENDOR_DECIDED','MarketingEventVendor',row.id,{status:row.status,approvalId:a.id});return{...row,...offline};
   }
   if(v.status!=='CANDIDATE'||v.createdBy!==actor.userId)throw new ConflictException('Vendor creator selects candidate');const selectionReason=str(b.reason,1000,3);
   const a=await submitReview(tx,actor,'MarketingEventVendor',v,vendorDigest({...v,version:v.version+1,selectionReason}),'EVENT_COMMITMENT_REVIEW');
   const row=await tx.marketingEventVendor.update({where:{id:v.id},data:{selectionReason,status:'IN_REVIEW',approvalId:a.id,version:{increment:1}}});await audit(tx,actor,'VENDOR_SELECTED','MarketingEventVendor',row.id,{approvalId:a.id});return{...row,...offline};
  });
 }
 async register(actor:VerifiedIdentity,rawId:unknown,raw:unknown){
  const b=exact(raw,['name','email','company','consent','simulated']),org=actor.organizationId,email=fixtureEmail(b.email),consent=bool(b.consent);if(b.simulated!==true)throw new BadRequestException('Simulated capture only');
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'events:manage');await lock(tx,org,'events');const e=await event(tx,org,rawId);if(!['PLANNED','CONFIRMED','LIVE'].includes(e.status))throw new ConflictException('Event is not accepting registrations');
   if(await tx.marketingEventRegistration.findFirst({where:{organizationId:org,eventId:e.id,email}}))throw new ConflictException('Registration already exists');
   const count=await tx.marketingEventRegistration.count({where:{organizationId:org,eventId:e.id,status:{in:['REGISTERED','CHECKED_IN']}}}),status=count<e.capacity?'REGISTERED':'WAITLISTED';
   const row=await tx.marketingEventRegistration.create({data:{organizationId:org,eventId:e.id,name:str(b.name,160),email,company:str(b.company,160),consent,consentAt:consent?new Date():null,status,createdBy:actor.userId}});
   await audit(tx,actor,'REGISTRATION_RECORDED','MarketingEventRegistration',row.id,{eventId:e.id,status,consent,simulated:true});return{id:row.id,status,version:row.version,consent,simulated:true,leadEligible:false,...offline};
  });
 }
 async registrationAction(actor:VerifiedIdentity,rawId:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','action']),action=choice(b.action,['CHECK_IN','CANCEL','PROMOTE','REVOKE_CONSENT'] as const),org=actor.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'events:manage');await lock(tx,org,'events');const r=await tx.marketingEventRegistration.findFirst({where:{organizationId:org,id:id(rawId)}});if(!r)throw new NotFoundException('Registration not found');expected(r,b.expectedVersion);const e=await event(tx,org,r.eventId);
   let data:Prisma.MarketingEventRegistrationUpdateInput={version:{increment:1}};
   if(action==='REVOKE_CONSENT')data={...data,consent:false,consentAt:null};
   else if(action==='CHECK_IN'){if(e.status!=='LIVE'||r.status!=='REGISTERED')throw new ConflictException('Live event and registered attendee required');data={...data,status:'CHECKED_IN',checkedInAt:new Date()};}
   else if(action==='CANCEL'){if(!['REGISTERED','WAITLISTED'].includes(r.status))throw new ConflictException('Cannot cancel this registration');data={...data,status:'CANCELLED'};}
   else{if(r.status!=='WAITLISTED'||!['PLANNED','CONFIRMED','LIVE'].includes(e.status))throw new ConflictException('Waitlisted registration required');
    const n=await tx.marketingEventRegistration.count({where:{organizationId:org,eventId:e.id,status:{in:['REGISTERED','CHECKED_IN']}}});if(n>=e.capacity)throw new ConflictException('No event capacity');data={...data,status:'REGISTERED'};}
   const row=await tx.marketingEventRegistration.update({where:{id:r.id},data});
   await audit(tx,actor,'REGISTRATION_CHANGED','MarketingEventRegistration',row.id,{status:row.status,consent:row.consent,action,simulated:true});return{id:row.id,status:row.status,version:row.version,consent:row.consent,leadEligible:leadEligible(row.consent,row.status),simulated:true,...offline};
  });
 }
 async outcomes(actor:VerifiedIdentity,rawId:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','actualCostMinor','leads','meetings','pipelineMinor','attendance','evidence']),org=actor.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'events:manage');await lock(tx,org,'events');const e=await event(tx,org,rawId);expected(e,b.expectedVersion);if(e.status!=='COMPLETED')throw new ConflictException('Completed event required');
   const eligible=await tx.marketingEventRegistration.count({where:{organizationId:org,eventId:e.id,status:'CHECKED_IN',consent:true}}),leads=number(b.leads);
   if(leads>eligible)throw new ConflictException('Lead outcome exceeds consented checked-in fixtures');
   const attendance=number(b.attendance),checkins=await tx.marketingEventRegistration.count({where:{organizationId:org,eventId:e.id,status:'CHECKED_IN'}});
   if(attendance>checkins)throw new ConflictException('Attendance exceeds recorded check-ins');
   const o:Outcome={actualCostMinor:number(b.actualCostMinor),leads,meetings:number(b.meetings),pipelineMinor:number(b.pipelineMinor),attendance,evidence:str(b.evidence,2000,3),completedAt:new Date().toISOString()};
   const row=await tx.marketingEvent.update({where:{id:e.id},data:{outcome:json(o),version:{increment:1}}});await audit(tx,actor,'EVENT_OUTCOME_RECORDED','MarketingEvent',row.id,{source:'manual entry',leads,attendance,actualCostMinor:o.actualCostMinor});
   return{...row,roi:eventRoi(o.actualCostMinor,leads,o.meetings,o.pipelineMinor,new Date(o.completedAt)),...offline};
  });
 }
}

// Close-out Y2: existing event owner accepts atomic import rows.
export async function saveEventIn(tx:Prisma.TransactionClient,actor:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['title','eventType','purpose','audience','venue','virtual','startsAt','endsAt','timeZone','capacity','goals','budget','expectedVersion'],['id']),org=actor.organizationId;
  const interval=dates(b.startsAt,b.endsAt),eventType=choice(b.eventType,eventTypes),virtual=bool(b.virtual),g=exact(b.goals,['leads','meetings','attendance','pipelineMinor']);
  const goals:Goals={leads:number(g.leads),meetings:number(g.meetings),attendance:number(g.attendance),pipelineMinor:number(g.pipelineMinor)};
  const budget=list(b.budget,x=>{const z=exact(x,['name','plannedMinor'],['planLineId']);return{name:str(z.name,120),plannedMinor:number(z.plannedMinor,0),planLineId:optId(z.planLineId)};},30);
  const data={title:str(b.title,160),eventType,purpose:str(b.purpose,2000),audience:str(b.audience,160),venue:str(b.venue,200),virtual,...interval,timeZone:timeZone(b.timeZone),capacity:number(b.capacity,1,10000),goals:json(goals),budget:json(budget)};
  {await authorize(tx,actor,'events:manage');await lock(tx,org,'events');
   const prior=b.id?await event(tx,org,b.id):null;if((prior?.version??0)!==number(b.expectedVersion))throw new ConflictException('Event version changed');
   if(prior&&!['IDEA','PLANNED'].includes(prior.status))throw new ConflictException('Confirmed event is immutable');
   if(prior&&await tx.marketingEventVendor.findFirst({where:{organizationId:org,eventId:prior.id,status:{in:['IN_REVIEW','APPROVED']}}}))throw new ConflictException('Event vendor commitment pins current event; review amendment separately');
   const c=await currency(tx,org),checklist=eventChecklist(eventType,interval.startsAt),show=runOfShow(interval.startsAt,interval.endsAt);
   const row=prior?await tx.marketingEvent.update({where:{id:prior.id},data:{...data,currency:c,checklist:json(checklist),runOfShow:json(show),version:{increment:1}}}):await tx.marketingEvent.create({data:{organizationId:org,createdBy:actor.userId,currency:c,checklist:json(checklist),runOfShow:json(show),...data}});
   await audit(tx,actor,'EVENT_SAVED','MarketingEvent',row.id,{title:row.title,version:row.version,status:row.status});return{...row,...offline};
  }
}
