import {describe,expect,it} from 'vitest';
import {journeyInput,journeySchedule,journeyTransition} from './wf68-education-journeys.js';
describe('Part XV WF68 education journeys',()=>{
 it('validates input and computes a calendar schedule',()=>{
  const d=journeyInput({name:'Onboarding',segment:'new-clinics',startsOn:'2026-12-01',steps:[{contentRef:'a',delayDays:0},{contentRef:'b',delayDays:7}]});
  expect(journeySchedule(d.startsOn,d.steps,new Date('2026-12-05T10:00:00Z'))).toEqual([
   {step:1,contentRef:'a',date:'2026-12-01',due:true},{step:2,contentRef:'b',date:'2026-12-08',due:false}]);
  expect(()=>journeyInput({name:'x',segment:'s',startsOn:'2026-12-01',steps:[{contentRef:'a',delayDays:0}]})).toThrow(/name/);
  expect(()=>journeyInput({name:'abc',segment:'s',startsOn:'2026-02-30',steps:[{contentRef:'a',delayDays:0}]})).toThrow(/real date/);
 });
 it('enforces maker and checker and the state order',()=>{
  const j={status:'IN_REVIEW',createdBy:'u1',submittedBy:'u1'};
  expect(()=>journeyTransition(j,'APPROVE','u1')).toThrow(/second person/);
  expect(journeyTransition(j,'APPROVE','u2')).toBe('ACTIVE');
  expect(journeyTransition(j,'REJECT','u2')).toBe('DRAFT');
  expect(()=>journeyTransition({...j,status:'DRAFT'},'PAUSE','u2')).toThrow(/active/);
  expect(journeyTransition({...j,status:'ACTIVE'},'PAUSE','u2')).toBe('PAUSED');
 });
});
