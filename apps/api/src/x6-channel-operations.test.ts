import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {normalizeEmail,leadTransition,websiteUrl,websiteFindings,adsFixture,educationPreview} from './x6-channel-operations.js';
import {adapter,SIMULATION_CATALOG} from './x6-simulation-adapter.js';
describe('X6 offline channel operations',()=>{
 it('requires synthetic identity and consent before qualification',()=>{
 expect(normalizeEmail('A@Example.test')).toBe('a@example.test');
 expect(()=>normalizeEmail('a@example.com')).toThrow();
 expect(()=>leadTransition('INQUIRY','MQL',false)).toThrow();
 expect(()=>leadTransition('INQUIRY','WON',true)).toThrow();
 expect(()=>leadTransition('INQUIRY','MQL',true)).not.toThrow();
 });
 it('checks stored HTML without retrieval',()=>{
 expect(()=>websiteUrl('http://example.test')).toThrow();
 expect(()=>websiteUrl('https://example.test/?token=abc')).toThrow();
 const f=websiteFindings('<img src="x"><form></form><p>guaranteed cure</p>');
 expect(f.findings).toEqual(expect.arrayContaining(['MISSING_TITLE','MISSING_IMAGE_ALT','FORM_PRESENT_REVIEW_CONSENT','CLAIMS_REVIEW_REQUIRED']));
 expect(f).toMatchObject({crawled:false,linkAvailabilityVerified:false,externalEffectsAuthorized:false});
 });
 it('keeps paid metrics and education simulated',()=>{
 expect(adsFixture(7,100)).toMatchObject({simulated:true,overBudget:true,externalEffectsAuthorized:false});
 const p=educationPreview({segment:'Fixture',consent:false,steps:[{contentRef:'one',delayDays:2},{contentRef:'two',delayDays:3}]});
 expect(p.steps.map(s=>[s.scheduledDay,s.eligible])).toEqual([[2,false],[5,false]]);
 expect(p.sendAuthorized).toBe(false);
 });
 it('has a distinct fixture catalog and no transport calls',()=>{
 expect(new Set(SIMULATION_CATALOG.map(x=>x[0])).size).toBe(SIMULATION_CATALOG.length);
 expect(adapter.benchmark('SIMULATION','fixture')).toMatchObject({realCalls:0,fallbackUsed:false,externalEffectsAuthorized:false});
 const source=readFileSync(resolve(process.cwd(),'src/x6-simulation-adapter.ts'),'utf8');
 expect(source).not.toMatch(/\bfetch\s*\(|from\s+['"](?:node:)?(?:http|https|net|tls)/);
 });
});
