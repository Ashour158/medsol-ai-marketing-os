import {describe,it,expect} from 'vitest';
import {assignmentPin,matchesAssignment} from './wf54-assignment.js';
import {parseWorkControl,validateNewWorkControl} from './wf54-work-control.js';
import type {PlannedDagStep} from './r3g-offline-dag.js';
const gate={organizationId:'tenant-a',workflowExecutionId:'run-a',gateStepId:'step-a',stepKey:'review',releaseDigest:'sha256:'+'a'.repeat(64),requestedBy:'maker-a'};
const raw={schema:'medsol.wf54-work-control.v1',startWindow:null,deadlines:[],assignments:[{stepKey:'review',reviewerUserId:'reviewer-a'}]};
describe('WF54 durable independent reviewer assignment',()=>{
 it('pins all gate identity fields and preserves historical unassigned semantics',()=>{
  const pin=assignmentPin(gate,parseWorkControl(raw))!;
  expect(pin).toMatchObject({schema:'medsol.wf54-assignment.v1',reviewerUserId:'reviewer-a'});
  expect(matchesAssignment(gate,raw,{assignmentPin:pin},{assignmentPin:pin},'reviewer-a')).toBe(true);
  expect(matchesAssignment(gate,undefined,{}, {},'reviewer-a')).toBe(true);
  for(const field of ['organizationId','workflowExecutionId','gateStepId','stepKey','releaseDigest','requestedBy'] as const)
   expect(matchesAssignment({...gate,[field]:'changed'},raw,{assignmentPin:pin},{assignmentPin:pin},'reviewer-a')).toBe(false);
 });
 it('rejects mismatch, omitted or extra evidence and invalid reviewer',()=>{
  const pin=assignmentPin(gate,parseWorkControl(raw))!;
  expect(matchesAssignment(gate,raw,{assignmentPin:pin},{assignmentPin:pin},'reviewer-b')).toBe(false);
  expect(matchesAssignment(gate,raw,{assignmentPin:pin},{},'reviewer-a')).toBe(false);
  expect(matchesAssignment(gate,raw,{}, {},'reviewer-a')).toBe(false);
  expect(matchesAssignment(gate,undefined,{assignmentPin:pin},{assignmentPin:pin},'reviewer-a')).toBe(false);
  expect(matchesAssignment(gate,raw,{assignmentPin:{...pin,extra:true}},{assignmentPin:pin},'reviewer-a')).toBe(false);
  expect(matchesAssignment({...gate,requestedBy:'reviewer-a'},raw,{assignmentPin:pin},{assignmentPin:pin},'reviewer-a')).toBe(false);
 });
 it('bounds assignment inventory and limits it to exact human node identities',()=>{
  const plan:PlannedDagStep[]=[{id:'review',type:'APPROVAL',agentId:null,predecessors:[],successors:[],order:0}];
  expect(()=>validateNewWorkControl(parseWorkControl(raw),plan,new Date())).not.toThrow();
  expect(()=>validateNewWorkControl(parseWorkControl(raw),[{...plan[0]!,type:'AGENT_TASK'}],new Date())).toThrow('human task');
  expect(()=>parseWorkControl({...raw,assignments:null})).toThrow();
  expect(()=>parseWorkControl({...raw,assignments:[...raw.assignments,...raw.assignments]})).toThrow('Duplicate');
  expect(()=>parseWorkControl({...raw,assignments:[{stepKey:'review',reviewerUserId:'../bad'}]})).toThrow();
 });
});
