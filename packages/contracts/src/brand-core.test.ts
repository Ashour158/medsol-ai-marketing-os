import {describe,expect,it} from 'vitest';
import {brandCoreComplete,brandCorePromptLines,brandCoreReadiness,contrastRatio,type BrandCoreSources} from './brand-core.js';
const full:BrandCoreSources={
 company:{industries:['DENTAL_CARE'],products:[{name:'Implants'}],audiences:[{name:'Parents'}]},
 voice:{personality:'warm',preferredWords:[],bannedWords:['cheap'],foundation:{positioning:'Trusted care',values:['care'],
  palette:[{name:'Teal',hex:'#0E7490',use:'Primary'},{name:'Paper',hex:'#FFFFFF',use:'Background'},{name:'Ink',hex:'#111111',use:'Text'}],
  typography:{heading:'Inter',body:'Inter',arabic:'Noto Naskh Arabic'},logoBrief:'A calm mark'}},
 master:{prohibitedClaims:['cure'],requiredDisclaimers:[]}};
describe('E55 brand core read model',()=>{
 it('computes WCAG contrast',()=>{expect(contrastRatio('#000000','#FFFFFF')).toBeCloseTo(21,0);expect(contrastRatio('#777777','#888888')).toBeLessThan(2);});
 it('reports everything missing from empty sources',()=>{
  const r=brandCoreReadiness({company:null,voice:null,master:null});
  expect(r.every(i=>i.state==='MISSING')).toBe(true);expect(brandCoreComplete({company:null,voice:null,master:null})).toBe(false);
 });
 it('reports a complete brand core',()=>{
  expect(brandCoreReadiness(full).filter(i=>i.state!=='DONE')).toEqual([]);expect(brandCoreComplete(full)).toBe(true);
 });
 it('warns on low contrast but does not block',()=>{
  const low={...full,voice:{...full.voice!,foundation:{...full.voice!.foundation!,palette:[{name:'a',hex:'#0E7490',use:'Primary'},{name:'b',hex:'#888888',use:'Background'},{name:'c',hex:'#777777',use:'Text'}]}}};
  const c=brandCoreReadiness(low).find(i=>i.key==='contrast');expect(c?.state).toBe('WARN');expect(brandCoreComplete(low)).toBe(true);
 });
 it('treats logo and claims as optional for completeness',()=>{
  expect(brandCoreComplete({...full,master:null,voice:{...full.voice!,foundation:{...full.voice!.foundation!,logoBrief:''}}})).toBe(true);
 });
 it('ignores malformed colours instead of throwing',()=>{
  const bad={...full,voice:{...full.voice!,foundation:{...full.voice!.foundation!,palette:[{name:'x',hex:'red',use:'Primary'}]}}};
  expect(brandCoreReadiness(bad).find(i=>i.key==='palette')?.state).toBe('MISSING');
 });
 it('emits prompt lines as data and nothing for empty sources',()=>{
  const l=brandCorePromptLines(full);
  expect(l).toEqual(expect.arrayContaining(['Industry: DENTAL CARE','Offerings: Implants','Brand colours: Primary Teal #0E7490; Background Paper #FFFFFF; Text Ink #111111','Fonts: heading Inter, body Inter, Arabic Noto Naskh Arabic']));
  expect(brandCorePromptLines({company:null,voice:null,master:null})).toEqual([]);
 });
});
