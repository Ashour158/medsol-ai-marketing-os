import {describe,expect,it} from 'vitest';
import {nextSetupStep,setupProgress,setupSteps} from './setup-checklist';
const empty={company:{approved:null,working:null},brand:{approved:null,working:null},users:[{}],rules:[],objectives:[],campaigns:[],brands:[]};
describe('WF98 setup checklist',()=>{
 it('starts with the company profile for a new tenant',()=>{
  const s=setupSteps(empty);
  expect(s.map(x=>x.status)).toEqual(['TODO','TODO','TODO','TODO','TODO','TODO','TODO']);
  expect(nextSetupStep(s)?.id).toBe('company');
 });
 it('marks a submitted profile in review, and needs a second person',()=>{
  const s=setupSteps({...empty,company:{approved:null,working:{status:'IN_REVIEW'}},users:[{}]});
  expect(s[0]!.status).toBe('IN_REVIEW');
  expect(s[3]!.status).toBe('TODO');
  expect(nextSetupStep(s)?.id).toBe('company');
 });
 it('never claims a step the viewer cannot read',()=>{
  const s=setupSteps({...empty,users:null,rules:null});
  expect(s[3]!.status).toBe('UNKNOWN');expect(s[4]!.status).toBe('UNKNOWN');
 });
 it('is complete when every owner has a record',()=>{
  const s=setupSteps({company:{approved:{},working:null},brand:{approved:{},working:null},users:[{},{}],rules:[{}],objectives:[{status:'ACTIVE'}],campaigns:[{}],brands:[{}]});
  expect(setupProgress(s)).toEqual({done:7,total:7});
  expect(nextSetupStep(s)).toBeNull();
 });
});
