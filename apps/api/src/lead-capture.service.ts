// Blueprint: WF94
import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import type {PrismaClient} from '@prisma/client';
import {randomBytes,randomUUID} from 'node:crypto';
import {withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {authorize} from './x1-work-planning-domain.js';
import {effectiveSettingsInTransaction} from './settings.service.js';
import {LEAD_CONSENT_TEXT_SETTING} from './tracking-links.js';
import {type GrowthSettingsReader,GrowthRateLimited,PUBLIC_ACTOR,growthAudit,withLinkTenant} from './tracking-links.service.js';
import {LEAD_CONSENT_PURPOSE,LINK_CAPTURES_PER_10_MIN,LeadRateLimiter,consentDigest,leadDedupeKey,leadRecordEmail,parseLeadSubmission} from './lead-capture.js';
import {LEAD_ENTRY_LABEL,leadEntryPoint} from './hosted-intake.js';

/** v2.7 Part XIII WF94 real lead capture. Extends the existing lead owner (MarketingLeadRecord) with a REAL
 * source path ("LINK:<linkId>"); synthetic leads (WF57/X6) stay separate and labelled. */
const offline={externalEffectsAuthorized:false as const};
const ACCEPTED={accepted:true as const,message:'Thank you. We will contact you about your request.'};
export class LeadCaptureOperations{
 constructor(private readonly db:PrismaClient,private readonly limiter=new LeadRateLimiter(),private readonly settingsOf:GrowthSettingsReader=effectiveSettingsInTransaction){}
 /** Public, session-less. Tenant, campaign and source come only from the link code. */
 async submit(code:unknown,raw:unknown,clientKey:string,now=new Date()){
  const rate=this.limiter.take(String(code),clientKey||'unknown');
  if(!rate.allowed)throw new GrowthRateLimited(rate.retryAfter);
  const parsed=parseLeadSubmission(raw);
  return withLinkTenant(this.db,code,async(tx,link)=>{
   if(parsed.kind==='BOT')return ACCEPTED; // honeypot: same answer, nothing stored
   const org=link.organizationId,lead=parsed.lead;
   const settings=await this.settingsOf(tx,org);
   const text=typeof settings[LEAD_CONSENT_TEXT_SETTING]==='string'?(settings[LEAD_CONSENT_TEXT_SETTING] as string).trim():'';
   if(!text)throw new ConflictException('This form is not accepting submissions yet');
   if(consentDigest(text)!==lead.consentDigest)throw new ConflictException('The consent text has changed. Reload the page and review it again.');
   const recent=await tx.marketingLeadCapture.count({where:{organizationId:org,linkId:link.id,createdAt:{gte:new Date(now.getTime()-600_000)}}});
   if(recent>=LINK_CAPTURES_PER_10_MIN)throw new GrowthRateLimited(60);
   await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'wf94:'+org}))::text`;
   const dedupeKey=leadDedupeKey(org,lead.phone);
   if(await tx.marketingLeadCapture.findFirst({where:{organizationId:org,dedupeKey},select:{id:true}}))return ACCEPTED; // deduplicated
   const email=leadRecordEmail(lead.email,dedupeKey);
   const consentEvidence='Lead page consent ('+LEAD_CONSENT_PURPOSE+') '+consentDigest(text)+' at '+now.toISOString();
   const existing=await tx.marketingLeadRecord.findFirst({where:{organizationId:org,email},select:{id:true}});
   const record=existing??await tx.marketingLeadRecord.create({data:{organizationId:org,name:lead.name,email,company:'',source:'LINK:'+link.id,
    consentEvidence,ownerId:link.createdBy,dueAt:new Date(now.getTime()+86400000),createdBy:PUBLIC_ACTOR}});
   const capture=await tx.marketingLeadCapture.create({data:{organizationId:org,linkId:link.id,leadRecordId:record.id,dedupeKey,name:lead.name,phone:lead.phone,email:lead.email,
    consentPurpose:LEAD_CONSENT_PURPOSE,consentText:text,consentTextDigest:consentDigest(text),consentAt:now,campaignId:link.campaignId,channel:link.channel,
    publicationId:link.publicationId,adRef:link.adRef,variant:link.variant,origin:'REAL'}});
   await growthAudit(tx,org,{type:'SYSTEM',id:PUBLIC_ACTOR},'LEAD_CAPTURED','MarketingLeadCapture',capture.id,{linkId:link.id,leadRecordId:record.id,campaignId:link.campaignId,channel:link.channel,newLead:!existing});
   await tx.outboxEvent.create({data:{organizationId:org,eventId:randomUUID(),eventType:'growth.lead.captured',aggregateType:'MarketingLeadCapture',aggregateId:capture.id,
    payload:{captureId:capture.id,leadRecordId:record.id,linkId:link.id,campaignId:link.campaignId,channel:link.channel,ownerId:link.createdBy},correlationId:randomUUID()}});
   return ACCEPTED;
  });
 }
 async list(a:VerifiedIdentity){
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'leads:view');
   const rows=await tx.marketingLeadCapture.findMany({where:{organizationId:org},orderBy:{createdAt:'desc'},take:200});
   const records=await tx.marketingLeadRecord.findMany({where:{organizationId:org,id:{in:rows.map(r=>r.leadRecordId)}},
    select:{id:true,stage:true,source:true,createdBy:true}});
   const stages=new Map(records.map(r=>[r.id,r.stage])),entries=new Map(records.map(r=>[r.id,leadEntryPoint(r.source,r.createdBy)]));
   return {leads:rows.map(r=>({id:r.id,leadRecordId:r.leadRecordId,name:r.name,phone:r.phone,email:r.email,stage:stages.get(r.leadRecordId)??null,
    source:{linkId:r.linkId,campaignId:r.campaignId,channel:r.channel,publicationId:r.publicationId,adRef:r.adRef,variant:r.variant},
    consent:{purpose:r.consentPurpose,digest:r.consentTextDigest,at:r.consentAt.toISOString()},origin:r.origin,simulated:r.origin!=='REAL',
    entry:entries.get(r.leadRecordId)??'INTERNAL',entryLabel:LEAD_ENTRY_LABEL[entries.get(r.leadRecordId)??'INTERNAL'],
    publicIntake:entries.get(r.leadRecordId)==='PUBLIC_INTAKE',
    erased:!!r.erasedAt,createdAt:r.createdAt.toISOString()})),...offline};
  });
 }
 /** Erasure: removes personal data from the capture and the linked lead record; counts and attribution remain. */
 async erase(a:VerifiedIdentity,captureId:unknown){
  if(typeof captureId!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(captureId))throw new BadRequestException('id is invalid');
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'leads:manage');
   const c=await tx.marketingLeadCapture.findFirst({where:{organizationId:org,id:captureId}});if(!c)throw new NotFoundException('Lead not found');
   if(c.erasedAt)return {id:c.id,erased:true,...offline};
   await tx.marketingLeadCapture.update({where:{id:c.id},data:{name:null,phone:null,email:null,consentText:null,erasedAt:new Date(),dedupeKey:'sha256:'+randomBytes(32).toString('hex')}});
   const rec=await tx.marketingLeadRecord.findFirst({where:{organizationId:org,id:c.leadRecordId}});
   if(rec&&rec.source.startsWith('LINK:'))await tx.marketingLeadRecord.update({where:{id:rec.id},data:{name:'[erased]',email:'erased-'+rec.id.toLowerCase().replace(/[^a-z0-9]/g,'')+'@erased.invalid',consentEvidence:null,version:{increment:1}}});
   await growthAudit(tx,org,{type:'HUMAN',id:a.userId},'LEAD_ERASED','MarketingLeadCapture',c.id,{leadRecordId:c.leadRecordId});
   return {id:c.id,erased:true,...offline};
  });
 }
}
