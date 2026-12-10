// Blueprint: WF94
import {BadRequestException} from '@nestjs/common';
import {createHash} from 'node:crypto';
import {TokenBuckets} from '@medsol/contracts';

/** v2.7 Part XIII WF94: pure rules for the hosted lead page (no I/O). */
export const LEAD_CONSENT_PURPOSE='MARKETING_FOLLOW_UP';
export const LEAD_FIELDS=['name','phone','email','consent','website','consentDigest'] as const;
export interface LeadSubmission{name:string;phone:string;email:string|null;consentDigest:string}
export const sha256=(v:string)=>'sha256:'+createHash('sha256').update(v).digest('hex');
export function normalizePhone(raw:unknown){
 if(typeof raw!=='string')throw new BadRequestException('Phone number is required');
 const trimmed=raw.trim(),digits=trimmed.replace(/[\s().-]/g,'');
 if(!/^\+?[0-9]{7,15}$/.test(digits))throw new BadRequestException('Enter a valid phone number (7-15 digits, optional +)');
 return digits.startsWith('+')?digits:'+'+digits.replace(/^00/,'');
}
export function normalizeRealEmail(raw:unknown){
 if(raw===undefined||raw===null||raw==='')return null;
 if(typeof raw!=='string'||raw.length>254)throw new BadRequestException('Enter a valid email address');
 const email=raw.trim().toLowerCase();
 if(!/^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(email))throw new BadRequestException('Enter a valid email address');
 return email;
}
/** Result of the honeypot: a filled hidden field is a bot; the caller answers "accepted" without storing anything. */
export type ParsedLead={kind:'BOT'}|{kind:'LEAD';lead:LeadSubmission};
export function parseLeadSubmission(raw:unknown):ParsedLead{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException('Form body required');
 const b=raw as Record<string,unknown>;
 const extra=Object.keys(b).filter(k=>!(LEAD_FIELDS as readonly string[]).includes(k));
 if(extra.length)throw new BadRequestException('Unexpected form fields');
 if(typeof b.website==='string'&&b.website.trim()!=='')return {kind:'BOT'};
 if(b.consent!==true)throw new BadRequestException('Consent is required to submit this form');
 if(typeof b.consentDigest!=='string'||!/^sha256:[a-f0-9]{64}$/.test(b.consentDigest))throw new BadRequestException('Consent text reference required');
 if(typeof b.name!=='string'||b.name.trim().length<2||b.name.trim().length>120)throw new BadRequestException('Name must be 2-120 characters');
 return {kind:'LEAD',lead:{name:b.name.trim().replace(/\s+/g,' '),phone:normalizePhone(b.phone),email:normalizeRealEmail(b.email),consentDigest:b.consentDigest}};
}
/** Deduplicate per tenant on phone (primary) — the same person submitting twice becomes one lead. */
export function leadDedupeKey(organizationId:string,phone:string){return sha256('lead:'+organizationId+':'+phone);}
/** MarketingLeadRecord requires a unique email; phone-only real leads get a non-routable placeholder (never contacted). */
export function leadRecordEmail(email:string|null,dedupeKey:string){return email??'phone-'+dedupeKey.slice(7,31)+'@no-email.invalid';}
export const consentDigest=(text:string)=>sha256('consent:'+text);
/** Per-process limiter: per client (hashed, never stored) and per link. A DB window check backs it across processes. */
export class LeadRateLimiter{
 private readonly buckets:TokenBuckets;
 constructor(private readonly perClientPerMinute=3,private readonly perLinkPerMinute=30,now?:()=>number){this.buckets=new TokenBuckets(20_000,now);}
 take(code:string,clientKey:string){
  return this.buckets.take([['link:'+code,{capacity:this.perLinkPerMinute,perMinute:this.perLinkPerMinute}],
   ['client:'+sha256(clientKey).slice(7,39),{capacity:this.perClientPerMinute,perMinute:this.perClientPerMinute}]]);
 }
}
/** Cross-process cap: at most this many captures per link in any rolling 10 minutes. */
export const LINK_CAPTURES_PER_10_MIN=60;
