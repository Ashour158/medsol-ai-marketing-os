import {describe,expect,it} from 'vitest';
import {requestWindow} from './wf54-work-control.js';

describe('WF54 requested dates',()=>{
 it('accepts open boundaries and equal dates',()=>{
  expect(requestWindow(undefined,null)).toEqual({notBefore:null,dueBy:null});
  expect(requestWindow('2028-02-29','2028-02-29')).toEqual({
   notBefore:new Date('2028-02-29'),dueBy:new Date('2028-02-29'),
  });
 });
 it('rejects impossible and inverted ranges',()=>{
  expect(()=>requestWindow('2026-02-29',null)).toThrow('valid calendar date');
  expect(()=>requestWindow(null,'2026-12-08T22:00:00Z')).toThrow('YYYY-MM-DD');
  expect(()=>requestWindow('2026-12-09','2026-12-08')).toThrow('on or before');
 });
});
