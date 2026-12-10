import {describe,it,expect} from 'vitest';
import {attributionLabel,attributionRule,buildRevenueRows,costPerLead,spendLines,sourceKey} from './revenue-brief.js';
import {revenueBriefSection} from './revenue-brief.service.js';
const links=[{id:'L1',campaignId:'C1',channel:'instagram',publicationId:'P1',adRef:null,variant:null},
 {id:'L2',campaignId:'C1',channel:'facebook',publicationId:null,adRef:'AD1',variant:'A'},
 {id:'L3',campaignId:'C1',channel:'facebook',publicationId:null,adRef:'AD1',variant:'B'}];
describe('WF95 revenue brief',()=>{
 it('attributes visits, leads, qualified, opportunities and customers per campaign and source',()=>{
  const rows=buildRevenueRows({links,visits:new Map([['L1',100],['L2',40],['L3',10]]),
   captures:[{linkId:'L1',leadRecordId:'R1',origin:'REAL'},{linkId:'L2',leadRecordId:'R2',origin:'REAL'},{linkId:'L3',leadRecordId:'R2',origin:'REAL'},
    {linkId:'L3',leadRecordId:'R3',origin:'REAL'},{linkId:'L1',leadRecordId:'S1',origin:'SIMULATED'}],
   stages:new Map([['R1','WON'],['R2','SQL'],['R3','INQUIRY']]),
   spend:[{campaignId:'C1',currency:'USD',micros:300_000_000n,reviewed:true,simulated:false},{campaignId:'C1',currency:'EGP',micros:1_500_000_000n,reviewed:true,simulated:false},
    {campaignId:'C1',currency:'USD',micros:50_000_000n,reviewed:false,simulated:false},{campaignId:'C1',adRef:'AD1',currency:'USD',micros:100_000_000n,reviewed:true,simulated:true}],
   suggestions:new Map([[sourceKey(links[1]!),'Shift up to 10% toward this ad (rule R1)']])});
  const camp=rows.find(r=>r.level==='CAMPAIGN')!;
  expect(camp).toMatchObject({visits:150,leads:3,simulatedLeads:1,qualified:2,opportunities:1,customers:1});
  expect(camp.spend).toEqual([{currency:'EGP',micros:'1500000000',reviewed:true,simulated:false},{currency:'USD',micros:'300000000',reviewed:true,simulated:false},{currency:'USD',micros:'50000000',reviewed:false,simulated:false}]);
  expect(camp.costPerLead).toEqual([{currency:'EGP',micros:'500000000'},{currency:'USD',micros:'100000000'}]);
  expect(camp.labels).toEqual(expect.arrayContaining(['UNREVIEWED_SPEND','SIMULATED_LEADS','MULTI_CURRENCY_NOT_CONVERTED']));
  const ad=rows.find(r=>r.adRef==='AD1')!;
  expect(ad).toMatchObject({visits:50,leads:2,qualified:1,nextSpendSuggestion:'Shift up to 10% toward this ad (rule R1)'});
  expect(ad.costPerLead).toEqual([]); // simulated spend never drives cost per lead
  expect(ad.labels).toContain('SIMULATED_SPEND');
  expect(revenueBriefSection({rows} as never).items[0]!.detail).toContain('3 leads');
 });
 it('never converts or sums currencies',()=>{
  const lines=spendLines([{campaignId:'C',currency:'USD',micros:1n,reviewed:true,simulated:false},{campaignId:'C',currency:'EUR',micros:2n,reviewed:true,simulated:false},{campaignId:'C',currency:'USD',micros:3n,reviewed:true,simulated:false}]);
  expect(lines.map(l=>[l.currency,l.micros])).toEqual([['EUR','2'],['USD','4']]);
  expect(costPerLead(lines,0)).toEqual([]);
 });
});
describe('E21 attribution rules',()=>{
 const caps=[{linkId:'L1',leadRecordId:'R1',origin:'REAL',at:'2026-11-01T00:00:00Z'},{linkId:'L2',leadRecordId:'R1',origin:'REAL',at:'2026-11-20T00:00:00Z'},
  {linkId:'L3',leadRecordId:'R1',origin:'REAL',at:'2026-11-25T00:00:00Z'}];
 const base={links,visits:new Map<string,number>(),captures:caps,stages:new Map([['R1','WON']]),spend:[]};
 const src=(rows:ReturnType<typeof buildRevenueRows>,id:string)=>rows.find(r=>r.key===sourceKey(links.find(l=>l.id===id)!))?.leads??0;
 it('credits the whole lead to one link for first and last touch, and never double counts the campaign',()=>{
  const last=buildRevenueRows({...base,attribution:{model:'LAST_TOUCH',windowDays:30}});
  expect(last.find(r=>r.level==='CAMPAIGN')!).toMatchObject({leads:1,customers:1});
  expect(src(last,'L1')).toBe(0);expect(last.find(r=>r.key===sourceKey(links[1]!))!.leads).toBe(1);
  const first=buildRevenueRows({...base,attribution:{model:'FIRST_TOUCH',windowDays:30}});
  expect(src(first,'L1')).toBe(1);
  expect(first.every(r=>r.labels.includes('ATTRIBUTION_FIRST_TOUCH'))).toBe(true);
 });
 it('drops touches outside the window and splits linear credit equally',()=>{
  const lin=buildRevenueRows({...base,attribution:{model:'LINEAR',windowDays:10}});
  expect(src(lin,'L1')).toBe(0);expect(lin.find(r=>r.level==='CAMPAIGN')!.leads).toBe(1);
  expect(lin.find(r=>r.level==='SOURCE'&&r.adRef==='AD1')!.leads).toBe(1);
  const first=buildRevenueRows({...base,attribution:{model:'FIRST_TOUCH',windowDays:10}});
  expect(src(first,'L1')).toBe(0);
 });
 it('reads the rule from settings with safe defaults',()=>{
  expect(attributionRule({})).toEqual({model:'LAST_TOUCH',windowDays:30});
  expect(attributionRule({'growth.attributionModel':'LINEAR','growth.attributionWindowDays':90})).toEqual({model:'LINEAR',windowDays:90});
  expect(attributionRule({'growth.attributionModel':'MAGIC','growth.attributionWindowDays':0})).toEqual({model:'LAST_TOUCH',windowDays:30});
  expect(attributionLabel({model:'LINEAR',windowDays:7})).toBe('Linear (equal split), 7-day window');
  expect(costPerLead([{currency:'USD',micros:'100',reviewed:true,simulated:false}],0.5)).toEqual([{currency:'USD',micros:'200'}]);
 });
});
