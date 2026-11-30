import {describe,expect,it} from 'vitest';
import {brainControlAllowed,previousExecuted} from './wf83-brain-controls.js';
describe('Close-out round 2 WF83 brain-run control rules',()=>{
 it('allows each control only in a safe state',()=>{
  const step={ordinal:1,last:false};
  expect(brainControlAllowed('PENDING','PAUSE',step)).toEqual({ok:true});
  expect(brainControlAllowed('RUNNING','PAUSE',step).ok).toBe(false);
  expect(brainControlAllowed('PAUSED','RESUME',step)).toEqual({ok:true});
  expect(brainControlAllowed('RUNNING','TERMINATE',step)).toEqual({ok:true});
  expect(brainControlAllowed('REVIEW_REQUIRED','TERMINATE',step).ok).toBe(false);
  expect(brainControlAllowed('PENDING','RETRY_STEP',step).ok).toBe(false);
  expect(brainControlAllowed('NEEDS_INTERVENTION','RECONCILE',step)).toEqual({ok:true});
  expect(brainControlAllowed('RUNNING','SKIP_REQUEST',step).ok).toBe(false);
  expect(brainControlAllowed('PENDING','SKIP_REQUEST',{ordinal:12,last:true})).toEqual({ok:false,reason:expect.stringContaining('final step')});
 });
 it('finds the last executed step across skipped ones',()=>{
  const steps=[{ordinal:0,status:'COMPLETED'},{ordinal:1,status:'SKIPPED'},{ordinal:2,status:'PENDING'}];
  expect(previousExecuted(steps,2)).toEqual({ordinal:0,status:'COMPLETED'});
  expect(previousExecuted(steps,0)).toBeNull();
  expect(previousExecuted([{ordinal:0,status:'SKIPPED'},{ordinal:1,status:'PENDING'}],1)).toBeNull();
 });
});
