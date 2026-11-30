import {describe,expect,it} from 'vitest';
import {OVERALL,assertUncertaintyResolved,parseUncertainty,uncertaintiesOf} from './wf80-uncertainty.js';

describe('Close-out round 2 WF80 evaluator uncertainty',()=>{
 it('only accepts the step\'s own criteria (or the overall outcome) and a real note',()=>{
  expect(parseUncertainty({unsure:['Tasks are created','Tasks are created'],note:'Cannot see the task list'},['Tasks are created'])).toEqual({unsure:['Tasks are created'],note:'Cannot see the task list'});
  expect(parseUncertainty({unsure:[OVERALL],note:'Need the brand owner view'},[])).toMatchObject({unsure:[OVERALL]});
  expect(()=>parseUncertainty({unsure:['Something else'],note:'Need more information'},['Tasks are created'])).toThrow('acceptance criteria');
  expect(()=>parseUncertainty({unsure:['Tasks are created'],note:'short'},['Tasks are created'])).toThrow('note required');
  expect(()=>parseUncertainty({unsure:['Tasks are created'],note:'Need more information',decision:'APPROVED'},['Tasks are created'])).toThrow('Only unsure');
 });
 it('requires a different reviewer and a resolution to approve; rejection is always possible',()=>{
  const scope={uncertainty:[{reviewerId:'r1',unsure:['A criterion'],note:'Not sure yet',at:'2026-12-01T00:00:00.000Z'}]};
  expect(uncertaintiesOf(scope)).toHaveLength(1);expect(uncertaintiesOf(null)).toEqual([]);
  expect(()=>assertUncertaintyResolved(scope,'r1','APPROVED','Checked it again')).toThrow('different reviewer');
  expect(()=>assertUncertaintyResolved(scope,'r2','APPROVED','')).toThrow('uncertaintyResolution');
  expect(assertUncertaintyResolved(scope,'r2','APPROVED','Checked with the brand owner')).toEqual({resolvedUncertainty:['A criterion'],uncertaintyResolution:'Checked with the brand owner'});
  expect(assertUncertaintyResolved(scope,'r1','REJECTED',undefined)).toBeNull();
  expect(assertUncertaintyResolved({},'r1','APPROVED',undefined)).toBeNull();
 });
});
