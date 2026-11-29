import {describe,it,expect} from 'vitest';
import {validateAgentHooks,isPermissionId} from '@medsol/contracts';
import {X2_AGENT_HOOKS} from './events-field-agent-hooks.js';
import {eventChecklist,runOfShow,eventTransition,vendorScore,vendorCriteria,leadEligible,eventRoi,materialBalances,recallCandidates,fixtureEmail,disclosureCsv,cofundEligible} from './x2-events-field-domain.js';
describe('X2 event and field operating rules',()=>{
 it('generates ordered checklists, bounded schedule and valid state transitions',()=>{
  const start=new Date('2026-11-29T10:00:00Z'),end=new Date('2026-11-29T12:00:00Z');
  expect(eventChecklist('WEBINAR',start)[0]).toMatchObject({label:'Confirm webinar platform',dueAt:'2026-08-31T10:00:00.000Z',done:false});
  expect(runOfShow(start,end).map(x=>x.at)).toEqual(['2026-11-29T10:00:00.000Z','2026-11-29T10:30:00.000Z','2026-11-29T11:30:00.000Z','2026-11-29T12:00:00.000Z']);
  expect(()=>eventTransition('IDEA','LIVE')).toThrow();expect(()=>eventTransition('CONFIRMED','LIVE')).not.toThrow();
 });
 it('uses weighted vendor criteria and explicit consent; no fake results',()=>{
  expect(vendorScore(vendorCriteria({price:100,quality:80,experience:60,compliance:100,availability:50}))).toBe(84);
  expect(()=>vendorCriteria({price:101,quality:0,experience:0,compliance:0,availability:0})).toThrow();
  expect(leadEligible(false,'CHECKED_IN')).toBe(false);expect(leadEligible(true,'REGISTERED')).toBe(false);expect(leadEligible(true,'CHECKED_IN')).toBe(true);
  expect(()=>fixtureEmail('name@example.com')).toThrow();expect(fixtureEmail('Demo@example.test')).toBe('demo@example.test');
  expect(eventRoi(1000,0,2,0,new Date('2026-11-29T00:00:00Z'))).toMatchObject({costPerLeadMinor:null,costPerMeetingMinor:500,externalEffectsAuthorized:false});
 });
 it('prevents negative stock and retains holder recall evidence',()=>{
  const rows=[{kind:'RECEIVED',holder:'WAREHOUSE',quantity:10},{kind:'DISTRIBUTED',holder:'Rep',quantity:4},{kind:'RETURNED',holder:'Rep',quantity:1}];
  expect(materialBalances(rows)).toEqual({warehouse:7,holders:[{holder:'Rep',quantity:3}],total:10});
  expect(recallCandidates(rows)).toEqual([{holder:'Rep',quantity:3}]);
  expect(()=>materialBalances([...rows,{kind:'DISTRIBUTED',holder:'Rep',quantity:8}])).toThrow();
  expect(()=>materialBalances([...rows,{kind:'RETURNED',holder:'Rep',quantity:4}])).toThrow();
 });
 it('escapes spreadsheet formulas and checks funding eligibility',()=>{
  const csv=disclosureCsv([{name:'=1+1',specialty:'Research',institution:'Lab',country:'EG',type:'CONSULTANCY',date:'2026-11-29',currency:'EGP',compensationMinor:100,status:'DELIVERED'}]);
  expect(csv).toContain("'=1+1");expect(csv).toContain('not evidence of payment');
  expect(cofundEligible(100,101,'Delivered','Eligible')).toBe(false);expect(cofundEligible(100,100,'Delivered','Eligible')).toBe(true);
 });
 it('validates advisory hooks and exact registry coverage',()=>{
  expect(validateAgentHooks(X2_AGENT_HOOKS,isPermissionId)).toHaveLength(8);
  expect([...new Set(X2_AGENT_HOOKS.flatMap(x=>x.blueprintIds))].sort()).toEqual(['E39','E45','E46','WF43','WF49','WF52','WF53','WF61','WF62']);
 });
});
