import {describe,expect,it} from 'vitest';
import {draftAnnualPlanTargets,parsePlanInput,parsePlanTargets,summarizePlan,targetsPerYear} from './annual-plan.js';
const base={year:2027,budgetMinor:1_000_001,currency:'EGP',goals:[{text:'Grow leads',metric:'leads',target:'+30%'}],strategies:[{title:'Local first',detail:'Win nearby'}],channels:['FACEBOOK','LINKEDIN','PAID_ADS'] as const};
describe('E54 annual plan contract',()=>{
 it('drafts one target per chosen channel and spends the whole budget',()=>{
  const t=draftAnnualPlanTargets({budgetMinor:base.budgetMinor,channels:[...base.channels]});
  expect(t.map(x=>x.channel)).toEqual(['FACEBOOK','LINKEDIN','PAID_ADS']);
  expect(t.reduce((s,x)=>s+x.budgetMinor,0)).toBe(1_000_001);
  expect(t.find(x=>x.channel==='PAID_ADS')?.roleKey).toBe('media-buyer');
 });
 it('is deterministic and empty without channels',()=>{
  const a=draftAnnualPlanTargets({budgetMinor:900,channels:['EMAIL','BLOG']});expect(draftAnnualPlanTargets({budgetMinor:900,channels:['BLOG','EMAIL']})).toEqual(a);
  expect(draftAnnualPlanTargets({budgetMinor:900,channels:[]})).toEqual([]);
 });
 it('counts deliverables per year',()=>{expect(targetsPerYear({count:10,cadence:'DAY'})).toBe(3650);expect(targetsPerYear({count:50,cadence:'MONTH'})).toBe(600);expect(targetsPerYear({count:2,cadence:'MONTH'})).toBe(24);});
 it('validates input',()=>{
  expect(parsePlanInput(base).ok).toBe(true);
  for(const bad of [{...base,year:1999},{...base,currency:'egp'},{...base,goals:[]},{...base,channels:['FACEBOOK','FACEBOOK']},{...base,channels:['MYSPACE']},{...base,budgetMinor:-1},null])expect(parsePlanInput(bad).ok).toBe(false);
 });
 it('validates targets and refuses duplicates and unknown roles',()=>{
  const t={roleKey:'social-manager',channel:'FACEBOOK',deliverable:'POST',cadence:'DAY',count:10,budgetMinor:5};
  expect(parsePlanTargets([t]).ok).toBe(true);
  for(const bad of [[],[t,t],[{...t,roleKey:'ceo'}],[{...t,count:0}],[{...t,deliverable:'post'}],[{...t,extra:1}],'x'])expect(parsePlanTargets(bad).ok).toBe(false);
 });
 it('summarises where the money goes and flags over-budget',()=>{
  const t=draftAnnualPlanTargets({budgetMinor:1000,channels:['FACEBOOK','PAID_ADS']});
  const s=summarizePlan(1000,t);expect(s.allocatedMinor).toBe(1000);expect(s.overBudget).toBe(false);expect(s.byRole.map(r=>r.roleKey)).toEqual(['media-buyer','social-manager']);
  expect(summarizePlan(500,t).overBudget).toBe(true);
 });
});
