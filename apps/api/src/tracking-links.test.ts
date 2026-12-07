import {describe,it,expect} from 'vitest';
import {generateTrackingCode,isTrackingCode,validateDestination,utmFor,destinationWithUtm,isBotUserAgent,allowedDomainsFrom,TRACKING_CODE_LENGTH} from './tracking-links.js';
import {GROWTH_PUBLIC_ROUTE_PATTERN} from './controllers/growth-leads.controller.js';
describe('WF94 tracking links',()=>{
 it('generates unguessable base62 codes of at least 12 chars, unique across many draws',()=>{
  const codes=new Set(Array.from({length:5000},()=>generateTrackingCode()));
  expect(codes.size).toBe(5000);
  for(const c of [...codes].slice(0,50)){expect(c).toMatch(/^[A-Za-z0-9]{12}$/);expect(isTrackingCode(c)).toBe(true);}
  expect(TRACKING_CODE_LENGTH).toBeGreaterThanOrEqual(10);
  expect(()=>generateTrackingCode(undefined,8)).toThrow();
  expect(isTrackingCode('short')).toBe(false);expect(isTrackingCode('abc/../defghijk')).toBe(false);
 });
 it('accepts only https destinations on owner-approved domains',()=>{
  const ok=['example.com'];
  expect(validateDestination('https://www.example.com/p?x=1#frag',ok).toString()).toBe('https://www.example.com/p?x=1');
  expect(()=>validateDestination('http://example.com',ok)).toThrow(/HTTPS/);
  expect(()=>validateDestination('https://user:pw@example.com',ok)).toThrow();
  expect(()=>validateDestination('https://example.com.evil.io',ok)).toThrow(/approved/);
  expect(()=>validateDestination('https://notexample.com',ok)).toThrow(/approved/);
  expect(()=>validateDestination('https://example.com',[])).toThrow(/growth.allowedLinkDomains/);
  expect(allowedDomainsFrom({'growth.allowedLinkDomains':[' Example.com ','x',3]})).toEqual(['example.com']);
 });
 it('appends UTM parameters for post or ad attribution',()=>{
  const utm=utmFor({campaignId:'c1',channel:'instagram',publicationId:null,adRef:'ad9',variant:'B'});
  expect(utm).toEqual({utm_source:'instagram',utm_medium:'paid',utm_campaign:'c1',utm_content:'ad-ad9.B'});
  expect(destinationWithUtm('https://example.com/a?utm_source=old&k=v',utm)).toBe('https://example.com/a?utm_source=instagram&k=v&utm_medium=paid&utm_campaign=c1&utm_content=ad-ad9.B');
  expect(utmFor({campaignId:'c1',channel:'facebook',publicationId:'p1',adRef:null,variant:null}).utm_medium).toBe('organic');
 });
 it('filters basic bots by user agent',()=>{
  expect(isBotUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari')).toBe(false);
  for(const ua of [undefined,'','Googlebot/2.1','facebookexternalhit/1.1','curl/8.0','WhatsApp/2.23'])expect(isBotUserAgent(ua)).toBe(true);
 });
 it('public route pattern admits only code-shaped paths',()=>{
  expect(GROWTH_PUBLIC_ROUTE_PATTERN.test('/public/links/AbCdEf123456/lead')).toBe(true);
  expect(GROWTH_PUBLIC_ROUTE_PATTERN.test('/public/links/short/lead')).toBe(false);
  expect(GROWTH_PUBLIC_ROUTE_PATTERN.test('/public/links/AbCdEf123456/admin')).toBe(false);
 });
});
