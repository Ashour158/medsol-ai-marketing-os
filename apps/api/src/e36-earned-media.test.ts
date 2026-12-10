// Blueprint: E36 (Part XV earned media)
import {describe,expect,it} from 'vitest';
import {coverageInput,shareOfVoice,type CoverageRow} from './e36-earned-media.js';

const at=(d:string)=>new Date(d+'T10:00:00.000Z');
const row=(o:Partial<CoverageRow>):CoverageRow=>({subject:'OWN',competitorName:null,tone:'NEUTRAL',reach:null,status:'REVIEWED',publishedAt:at('2026-12-01'),...o});
const base={subject:'OWN',outlet:'Daily News',headline:'Clinic opens new wing',publishedAt:'2026-12-01T09:00:00.000Z',tone:'POSITIVE',sourceReference:'Press clipping export, 1 Dec'};

describe('E36 share of voice',()=>{
 it('counts reviewed coverage only, per voice, with shares adding up to 1',()=>{
  const s=shareOfVoice([
   row({tone:'POSITIVE',reach:1000}),row({tone:'NEGATIVE'}),
   row({subject:'COMPETITOR',competitorName:'Rival Co',reach:500}),row({subject:'COMPETITOR',competitorName:'rival co '}),
   row({subject:'COMPETITOR',competitorName:'Other'}),
   row({status:'SUBMITTED'}),row({status:'REJECTED'}),row({publishedAt:at('2026-10-01')}),
  ],at('2026-11-01'),at('2026-12-31'));
  expect(s.total).toBe(5);expect(s.unreviewed).toBe(2);
  expect(s.voices.map(v=>[v.name,v.items,v.share])).toEqual([['OWN',2,0.4],['Rival Co',2,0.4],['Other',1,0.2]]);
  expect(s.voices[0]).toMatchObject({own:true,reach:1000,positive:1,negative:1});
  expect(s.ownNegativeShare).toBe(0.5);expect(s.reviewedOnly).toBe(true);expect(s.caveat).toMatch(/Not a complete media census/);
 });
 it('is empty, not divided by zero, without reviewed coverage',()=>{
  expect(shareOfVoice([row({status:'SUBMITTED'})],at('2026-11-01'),at('2026-12-31'))).toMatchObject({total:0,voices:[],ownNegativeShare:0,unreviewed:1});
 });
});

describe('E36 coverage input',()=>{
 it('accepts own and competitor coverage with optional fields',()=>{
  expect(coverageInput(base)).toMatchObject({subject:'OWN',competitorName:null,url:null,reach:null,campaignId:null});
  expect(coverageInput({...base,subject:'COMPETITOR',competitorName:'Rival Co',url:'https://news.example/a',reach:1200})).toMatchObject({competitorName:'Rival Co',url:'https://news.example/a',reach:1200});
 });
 it('refuses unclear, unsafe or future records',()=>{
  expect(()=>coverageInput({...base,subject:'COMPETITOR'})).toThrow();
  expect(()=>coverageInput({...base,competitorName:'Rival'})).toThrow(/only applies/);
  expect(()=>coverageInput({...base,url:'http://news.example/a'})).toThrow(/https/);
  expect(()=>coverageInput({...base,url:'javascript:alert(1)'})).toThrow(/https/);
  expect(()=>coverageInput({...base,reach:-1})).toThrow(/whole number/);
  expect(()=>coverageInput({...base,tone:'ANGRY'})).toThrow();
  expect(()=>coverageInput({...base,publishedAt:new Date(Date.now()+86400000*3).toISOString()})).toThrow(/future/);
  expect(()=>coverageInput({...base,scrapedFrom:'x'})).toThrow();
 });
});
