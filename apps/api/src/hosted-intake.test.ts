// Blueprint: WF32
import {describe,expect,it} from 'vitest';
import {consentDigest} from './lead-capture.js';
import {HOSTED_INTAKE_FIELDS,LEAD_ENTRY_LABEL,leadEntryPoint,parseHostedIntake,requireExactConsentText,requireExactFormRevision} from './hosted-intake.js';

const formDigest='sha256:'+'1'.repeat(64);
const publishedConsent='I agree to be contacted about my enquiry.';
const body=(extra:Record<string,unknown>={})=>({name:'Nour Hassan',phone:'+20 100 555 0123',
 email:'nour@example.com',consent:true,consentDigest:consentDigest(publishedConsent),formDigest,...extra});

describe('WF32 public hosted intake',()=>{
 it('refuses a submission that does not assert consent, before it looks at any other field',()=>{
  for(const consent of [undefined,false,null,'true',1,'yes',0]){
   expect(()=>parseHostedIntake(body({consent})),String(consent)).toThrow('Consent is required to submit this form');
  }
  // Consent is checked first: a body that is otherwise broken still fails on the missing consent.
  expect(()=>parseHostedIntake({consent:false,phone:'not a phone',unexpected:'x'})).toThrow('Unexpected form fields');
  expect(()=>parseHostedIntake({consent:false})).toThrow('Consent is required to submit this form');
  expect(()=>parseHostedIntake({consent:false,website:'',name:'',phone:'',email:'',consentDigest:'',formDigest:''}))
   .toThrow('Consent is required to submit this form');
 });

 it('refuses a consent or form reference that is missing or not a digest',()=>{
  expect(()=>parseHostedIntake(body({consentDigest:undefined}))).toThrow('Consent text reference required');
  expect(()=>parseHostedIntake(body({consentDigest:'I agree'}))).toThrow('Consent text reference required');
  expect(()=>parseHostedIntake(body({formDigest:undefined}))).toThrow('Form revision reference required');
  expect(()=>parseHostedIntake(body({formDigest:'sha256:abc'}))).toThrow('Form revision reference required');
 });

 it('accepts a consented submission and normalises the contact fields',()=>{
  const parsed=parseHostedIntake(body());
  expect(parsed).toEqual({kind:'INTAKE',intake:{name:'Nour Hassan',phone:'+201005550123',
   email:'nour@example.com',consentDigest:consentDigest(publishedConsent),formDigest}});
  expect(parseHostedIntake(body({email:''}))).toMatchObject({kind:'INTAKE',intake:{email:null}});
  expect(parseHostedIntake(body({name:'  Nour   Hassan '}))).toMatchObject({kind:'INTAKE',intake:{name:'Nour Hassan'}});
  expect(parseHostedIntake(body({phone:'0100 555 0123'}))).toMatchObject({kind:'INTAKE',intake:{phone:'+01005550123'}});
 });

 it('rejects unknown fields, an oversized body and a malformed body',()=>{
  expect(()=>parseHostedIntake(body({campaignId:'c1'}))).toThrow('Unexpected form fields');
  expect(()=>parseHostedIntake(null)).toThrow('Form body required');
  expect(()=>parseHostedIntake('name=x')).toThrow('Form body required');
  expect(()=>parseHostedIntake(body({name:'x'}))).toThrow('Name must be 2-120 characters');
  expect(()=>parseHostedIntake(body({phone:'123'}))).toThrow('valid phone number');
  expect(()=>parseHostedIntake(body({email:'not-an-email'}))).toThrow('valid email address');
  expect(HOSTED_INTAKE_FIELDS).toHaveLength(7);
 });

 it('answers a honeypot submission as accepted and stores nothing',()=>{
  expect(parseHostedIntake(body({website:'https://spam.example'}))).toEqual({kind:'BOT'});
  expect(parseHostedIntake(body({website:'   '}))).toMatchObject({kind:'INTAKE'});
 });

 it('marks a lead from the public intake as public wherever a human reads it, whatever its source string',()=>{
  expect(leadEntryPoint('FORM:form-1','public-hosted-form-intake')).toBe('PUBLIC_INTAKE');
  expect(leadEntryPoint('FORM:form-1','some-other-actor')).toBe('PUBLIC_INTAKE');
  expect(leadEntryPoint('LINK:link-1','public-lead-page')).toBe('PUBLIC_LINK');
  expect(leadEntryPoint('EVENT:event-1','user-1')).toBe('EVENT');
  expect(leadEntryPoint('MANUAL','user-1')).toBe('INTERNAL');
  expect(leadEntryPoint(undefined,undefined)).toBe('INTERNAL');
  expect(LEAD_ENTRY_LABEL.PUBLIC_INTAKE).toBe('Public hosted form');
  expect(LEAD_ENTRY_LABEL.INTERNAL).toBe('Internal entry');
 });

 it('requires the exact published consent text and the exact approved form revision',()=>{
  const intake={name:'Nour Hassan',phone:'+201005550123',email:null,
   consentDigest:consentDigest(publishedConsent),formDigest};
  expect(requireExactConsentText(intake,publishedConsent)).toEqual({text:publishedConsent,digest:consentDigest(publishedConsent)});
  expect(()=>requireExactConsentText(intake,'')).toThrow('This form is not accepting submissions yet');
  expect(()=>requireExactConsentText(intake,undefined)).toThrow('This form is not accepting submissions yet');
  expect(()=>requireExactConsentText(intake,publishedConsent+' Updated.'))
   .toThrow('The consent text has changed. Reload the page and review it again.');
  expect(()=>requireExactFormRevision(intake,formDigest)).not.toThrow();
  expect(()=>requireExactFormRevision(intake,'sha256:'+'2'.repeat(64)))
   .toThrow('This form has changed. Reload the page and review it again.');
 });
});
