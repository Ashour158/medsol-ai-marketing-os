import {describe,expect,it} from 'vitest';
import {lintBlueprintDraft} from './blueprint-v2-compiler.js';
import {simulateBlueprintDraft} from './blueprint-v2-simulator.js';

const base=(extra:Record<string,unknown>[]=[],edges:{from:string;to:string}[]=[])=>({id:'recovery-flow',version:1,nodes:[
 {id:'start',type:'TRIGGER'},{id:'cmd',type:'DOMAIN_COMMAND',command:'CREATE_TASK',engineId:'E37',title:'Prepare kit'},
 {id:'review',type:'APPROVAL'},{id:'end',type:'END'},...extra],
 edges:[{from:'start',to:'cmd'},{from:'cmd',to:'review'},{from:'review',to:'end'},...edges]});
const codes=(d:unknown)=>lintBlueprintDraft(d).issues.map(i=>i.code);

describe('Close-out round 2 E24: attached error-handler and compensation nodes',()=>{
 it('accepts attached nodes outside the flow and keeps them out of the step plan',()=>{
  const d=base([{id:'on-fail',type:'ERROR_HANDLER',target:'review',command:'NOTIFY_REQUESTER',engineId:'E24',title:'Review rejected'},
   {id:'undo',type:'COMPENSATE',target:'cmd',title:'Kit not needed'}]);
  expect(lintBlueprintDraft(d).validDraft).toBe(true);
  const sim=simulateBlueprintDraft(d);
  expect(sim.status).toBe('SIMULATED');
  expect(sim.steps.map(s=>s.nodeId)).toEqual(['start','cmd','review','end']);
  expect(sim.attached).toEqual([{nodeId:'on-fail',nodeType:'ERROR_HANDLER',target:'review'},{nodeId:'undo',nodeType:'COMPENSATE',target:'cmd'}]);
 });
 it('refuses wiring, wrong targets, duplicates and incomplete parameters',()=>{
  expect(codes(base([{id:'undo',type:'COMPENSATE',target:'cmd',title:'Kit not needed'}],[{from:'review',to:'undo'}]))).toContain('ATTACHED_NODE_WIRED');
  expect(codes(base([{id:'undo',type:'COMPENSATE',target:'review',title:'Kit not needed'}]))).toContain('INVALID_TARGET');
  expect(codes(base([{id:'undo',type:'COMPENSATE',target:'missing',title:'Kit not needed'}]))).toContain('INVALID_TARGET');
  expect(codes(base([{id:'u1',type:'COMPENSATE',target:'cmd',title:'Kit not needed'},{id:'u2',type:'COMPENSATE',target:'cmd',title:'Kit not needed'}]))).toContain('DUPLICATE_RECOVERY');
  expect(codes(base([{id:'h',type:'ERROR_HANDLER',target:'cmd',command:'NOTIFY_REQUESTER',engineId:'E37',title:'Wrong owner'}]))).toContain('INVALID_ERROR_HANDLER');
  expect(codes(base([{id:'h',type:'ERROR_HANDLER',target:'cmd',title:'No command'}]))).toContain('INVALID_ERROR_HANDLER');
  expect(codes(base([{id:'u',type:'COMPENSATE',target:'cmd',title:'x'}]))).toContain('INVALID_COMPENSATION');
  expect(codes(base([{id:'u',type:'COMPENSATE',target:'cmd',title:'Undo it',command:'CREATE_TASK'}]))).toContain('INVALID_COMPENSATION');
 });
 it('only recovery nodes may name a target',()=>{
  const d=base();d.nodes[2]={...d.nodes[2]!,target:'cmd'} as never;
  expect(codes(d)).toContain('TARGET_OWNER_MISMATCH');
 });
});
