// Blueprint: WF32
import {BadRequestException,ConflictException} from '@nestjs/common';
import {consentDigest,normalizePhone,normalizeRealEmail} from './lead-capture.js';

/** WF32 public hosted intake.
 *
 * The approved conversion form is the immutable internal revision; this is the external
 * half of it. A submission is refused unless the visitor asserts consent, references the
 * exact consent text the page published and references the exact form revision it rendered.
 * Consent is only *asserted* here: nothing in this system verifies a real opt-in against an
 * external consent record, and every answer says so.
 */
export const HOSTED_INTAKE_FIELDS=['name','phone','email','consent','consentDigest','formDigest','website'] as const;
export const HOSTED_INTAKE_ACTOR='public-hosted-form-intake';
export const HOSTED_INTAKE_ACCEPTED={accepted:true as const,message:'Thank you. We have your details and will be in touch.'};
const SHA256=/^sha256:[a-f0-9]{64}$/;

export interface HostedIntake{name:string;phone:string;email:string|null;consentDigest:string;formDigest:string}
export type ParsedHostedIntake={kind:'BOT'}|{kind:'INTAKE';intake:HostedIntake};

/** Parses a public submission. Consent is required before any other field is looked at. */
export function parseHostedIntake(raw:unknown):ParsedHostedIntake{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException('Form body required');
 const body=raw as Record<string,unknown>;
 if(Object.keys(body).some(k=>!(HOSTED_INTAKE_FIELDS as readonly string[]).includes(k)))
  throw new BadRequestException('Unexpected form fields');
 // Honeypot: a filled hidden field is a bot; the caller answers "accepted" and stores nothing.
 if(typeof body.website==='string'&&body.website.trim()!=='')return{kind:'BOT'};
 if(body.consent!==true)throw new BadRequestException('Consent is required to submit this form');
 if(typeof body.consentDigest!=='string'||!SHA256.test(body.consentDigest))
  throw new BadRequestException('Consent text reference required');
 if(typeof body.formDigest!=='string'||!SHA256.test(body.formDigest))
  throw new BadRequestException('Form revision reference required');
 if(typeof body.name!=='string'||body.name.trim().length<2||body.name.trim().length>120)
  throw new BadRequestException('Name must be 2-120 characters');
 return{kind:'INTAKE',intake:{name:body.name.trim().replace(/\s+/g,' '),phone:normalizePhone(body.phone),
  email:normalizeRealEmail(body.email),consentDigest:body.consentDigest,formDigest:body.formDigest}};
}

export type LeadEntryPoint='PUBLIC_INTAKE'|'PUBLIC_LINK'|'EVENT'|'INTERNAL';
/** Where a lead record entered the system, derived from data already stored on it, so a stranger's
 * form fill is distinguishable from a colleague's entry everywhere a human reads the lead. */
export function leadEntryPoint(source:unknown,createdBy:unknown):LeadEntryPoint{
 if(createdBy===HOSTED_INTAKE_ACTOR||(typeof source==='string'&&source.startsWith('FORM:')))return'PUBLIC_INTAKE';
 if(typeof source==='string'&&source.startsWith('LINK:'))return'PUBLIC_LINK';
 if(typeof source==='string'&&source.startsWith('EVENT:'))return'EVENT';
 return'INTERNAL';
}
/** Human-readable label for the entry point, so a public intake is never read as an internal entry. */
export const LEAD_ENTRY_LABEL:Readonly<Record<LeadEntryPoint,string>>={
 PUBLIC_INTAKE:'Public hosted form',PUBLIC_LINK:'Public tracking link',EVENT:'Event registration',INTERNAL:'Internal entry'};

/** The consent text the page showed has to be the text the tenant publishes now. */
export function requireExactConsentText(intake:HostedIntake,publishedConsentText:unknown):{text:string;digest:string}{
 const text=typeof publishedConsentText==='string'?publishedConsentText.trim():'';
 if(!text)throw new ConflictException('This form is not accepting submissions yet');
 const digest=consentDigest(text);
 if(digest!==intake.consentDigest)
  throw new ConflictException('The consent text has changed. Reload the page and review it again.');
 return{text,digest};
}

/** The form revision the page rendered has to be the revision that is still approved. */
export function requireExactFormRevision(intake:HostedIntake,publishedContentDigest:string):void{
 if(publishedContentDigest!==intake.formDigest)
  throw new ConflictException('This form has changed. Reload the page and review it again.');
}
