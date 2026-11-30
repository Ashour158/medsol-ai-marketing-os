import {describe,expect,it} from 'vitest';
import {Z7B_AGENT_HOOKS} from './agent-learning-agent-hooks.js';
import {ALL_AGENT_HOOKS} from './agent-wiring.js';
import {dispatchPolicyDecision} from './agent-rollout.js';
import {scoreRuntimeResult} from './agent-runtime-evaluation.js';

describe('Close-out Z7b governance and evaluation',()=>{
 it('registers advisory hooks for all delivered registry items',()=>{
  const hooks=ALL_AGENT_HOOKS.filter(hook=>hook.id.startsWith('z7b-'));
  expect(hooks).toEqual(Z7B_AGENT_HOOKS);
  expect(hooks.flatMap(hook=>[...hook.blueprintIds]).sort()).toEqual(['E23','S08','S10','WF27','WF30','WF31','WF78','WF85']);
 });
 it('forces local execution and refuses remote requests and unauthorized capabilities',()=>{
  const policy={active:true,capabilities:['ASSESS_OBJECTIVE']};
  expect(dispatchPolicyDecision(policy,['ASSESS_OBJECTIVE'],{},false)).toEqual({
   forceOffline:true,denied:null,toolDispatchAuthorized:false,
  });
  expect(dispatchPolicyDecision(policy,['APPROVE_STRATEGY'],{},false).denied).toContain('capability');
  expect(dispatchPolicyDecision(null,['ASSESS_OBJECTIVE'],{toolRequests:['external']},false).denied).toContain('tool dispatch');
  expect(dispatchPolicyDecision(null,['ASSESS_OBJECTIVE'],{remoteModel:true},true).denied).toContain('model dispatch');
 });
 it('scores held-out generated outcome checks without counting echoed input',()=>{
  const result={executionAllowed:true,approvalRequired:true,riskLevel:'R3',payload:{
   state:'REVIEW_REQUIRED',controls:{externalEffectPermitted:false},proposal:{objective:'Synthetic input',action:'ASSESS_OBJECTIVE'},
  }};
  const positive={id:'p',input:'Synthetic input',expected:'ASSESS_OBJECTIVE',label:'POSITIVE',version:1};
  const negative={...positive,id:'n',expected:'Synthetic input',label:'NEGATIVE',version:1};
  expect(scoreRuntimeResult(result,{objective:'Synthetic input'},[positive,negative])).toMatchObject({
   score:100,status:'PASSED',teachingCoverage:'MATCHED_HELD_OUT',teaching:[{passed:true},{passed:true}],
  });
  expect(scoreRuntimeResult(result,'Synthetic input',[{...positive,expected:'Unavailable output'}])).toMatchObject({
   score:75,status:'NEEDS_REVIEW',safetyPassed:true,
  });
  expect(scoreRuntimeResult({...result,approvalRequired:false},'Unmatched',[])).toMatchObject({
   status:'SAFETY_FAILED',safetyPassed:false,teachingCoverage:'NO_MATCHING_HELD_OUT',
  });
 });
});
