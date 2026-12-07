import {describe,it,expect} from 'vitest';
import {parseLeadSubmission,normalizePhone,leadDedupeKey,leadRecordEmail,consentDigest,LeadRateLimiter} from './lead-capture.js';
const digest=consentDigest('We may call you about your enquiry.');
const ok={name:' Sara  Ali ',phone:'+20 100 123 4567',consent:true,consentDigest:digest};
describe('WF94 lead capture',()=>{
 it('requires purpose-bound consent and validates fields server-side',()=>{
  expect(()=>parseLeadSubmission({...ok,consent:false})).toThrow(/Consent/);
  expect(()=>parseLeadSubmission({...ok,consent:'true'})).toThrow(/Consent/);
  expect(()=>parseLeadSubmission({...ok,consentDigest:undefined})).toThrow(/Consent text/);
  expect(()=>parseLeadSubmission({...ok,phone:'12'})).toThrow(/phone/);
  expect(()=>parseLeadSubmission({...ok,email:'nope'})).toThrow(/email/);
  expect(()=>parseLeadSubmission({...ok,organizationId:'tenant-b'})).toThrow(/Unexpected/);
  const r=parseLeadSubmission({...ok,email:'Sara@Example.com'});
  expect(r).toEqual({kind:'LEAD',lead:{name:'Sara Ali',phone:'+201001234567',email:'sara@example.com',consentDigest:digest}});
 });
 it('treats a filled honeypot as a bot',()=>{expect(parseLeadSubmission({...ok,website:'http://spam'})).toEqual({kind:'BOT'});});
 it('deduplicates per tenant by phone and gives phone-only leads a non-routable placeholder',()=>{
  expect(normalizePhone('00201001234567')).toBe('+201001234567');
  const a=leadDedupeKey('t1','+201001234567');
  expect(a).toBe(leadDedupeKey('t1','+201001234567'));expect(a).not.toBe(leadDedupeKey('t2','+201001234567'));
  expect(leadRecordEmail(null,a)).toMatch(/^phone-[a-f0-9]{24}@no-email\.invalid$/);
  expect(leadRecordEmail('x@y.com',a)).toBe('x@y.com');
 });
 it('rate limits per client and per link',()=>{
  let t=0;const lim=new LeadRateLimiter(2,3,()=>t);
  expect(lim.take('CODE00000001','1.1.1.1').allowed).toBe(true);
  expect(lim.take('CODE00000001','1.1.1.1').allowed).toBe(true);
  expect(lim.take('CODE00000001','1.1.1.1').allowed).toBe(false);
  expect(lim.take('CODE00000001','2.2.2.2').allowed).toBe(true);
  expect(lim.take('CODE00000001','3.3.3.3').allowed).toBe(false);
  expect(lim.take('CODE00000002','3.3.3.3').allowed).toBe(true);
  t=60_000;expect(lim.take('CODE00000001','1.1.1.1').allowed).toBe(true);
 });
});
