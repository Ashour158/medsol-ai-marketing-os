import {describe,it,expect} from 'vitest';
import {parseWorkControl,validateNewWorkControl,startWindowState,assertWorkLedger,projectWorkControl} from './wf54-work-control.js';
import type {PlannedDagStep} from './r3g-offline-dag.js';
const now=new Date('2026-11-29T08:00:00.000Z'),later=new Date('2026-11-29T09:00:00.000Z'),expires=new Date('2026-11-29T10:00:00.000Z');
const plan:PlannedDagStep[]=[
 {id:'start',type:'TRIGGER',agentId:null,predecessors:[],successors:['agent'],order:0},
 {id:'agent',type:'AGENT_TASK',agentId:'MKT-SCI-001',predecessors:['start'],successors:['review'],order:1},
 {id:'review',type:'APPROVAL',agentId:null,predecessors:['agent'],successors:['end'],order:2},
 {id:'end',type:'END',agentId:null,predecessors:['review'],successors:[],order:3}
];
const control=()=>parseWorkControl({schema:'medsol.wf54-work-control.v1',startWindow:{notBefore:later.toISOString(),expiresAt:expires.toISOString()},deadlines:[{stepKey:'review',dueMinutes:60},{stepKey:'agent',dueMinutes:30}]});
const rows=()=>plan.map(p=>({stepKey:p.id,status:'PENDING',input:{type:p.type,agentId:p.agentId,order:p.order,predecessorKeys:p.predecessors,externalEffectsAuthorized:false},completedAt:null as Date|null}));
describe('WF54 signed operational task and trigger controls',()=>{
 it('normalizes exact replay content and bounds the start window',()=>{
  const c=control()!;
  expect(c.deadlines.map(d=>d.stepKey)).toEqual(['agent','review']);
  expect(parseWorkControl(JSON.parse(JSON.stringify(c)))).toEqual(c);
  expect(()=>validateNewWorkControl(c,plan,now)).not.toThrow();
  expect(startWindowState(c,false,now)).toBe('NOT_DUE');
  expect(startWindowState(c,false,later)).toBe('READY');
  expect(startWindowState(c,false,expires)).toBe('EXPIRED');
  expect(startWindowState(c,true,expires)).toBe('RELEASED');
  expect(()=>validateNewWorkControl(c,plan,expires)).toThrow('expired');
 });
 it('rejects unbounded, malformed or unknown configuration, and control-node deadline targets',()=>{
  const c=control()!;
  expect(()=>parseWorkControl({...c,authority:'ADMIN'})).toThrow();
  expect(()=>parseWorkControl({...c,startWindow:{notBefore:later.toISOString(),expiresAt:later.toISOString()}})).toThrow();
  expect(()=>parseWorkControl({...c,startWindow:{notBefore:'2026-02-30T09:00:00.000Z',expiresAt:expires.toISOString()}})).toThrow();
  expect(()=>parseWorkControl({...c,deadlines:[{stepKey:'agent',dueMinutes:0}]})).toThrow();
  expect(()=>parseWorkControl({...c,deadlines:[...c.deadlines,c.deadlines[0]]})).toThrow();
  expect(()=>validateNewWorkControl({...c,deadlines:[{stepKey:'start',dueMinutes:1}]},plan,now)).toThrow('exact signed graph');
 });
 it('rejects altered graph wiring, identities, duplicates, and premature downstream advancement',()=>{
  const r=rows();expect(assertWorkLedger(plan,r).size).toBe(4);
  expect(()=>assertWorkLedger(plan,[...r.slice(0,3),r[0]!])).toThrow();
  r[1]!.input.predecessorKeys=[];expect(()=>assertWorkLedger(plan,r)).toThrow('metadata');
  const r2=rows();r2[1]!.status='RUNNING';expect(()=>assertWorkLedger(plan,r2)).toThrow('prerequisites');
  const r3=rows();r3[0]!.status='COMPLETED';expect(()=>assertWorkLedger(plan,r3)).toThrow('completion instant');
  const r4=rows();r4[1]!.input.agentId='MKT-STR-001';expect(()=>assertWorkLedger(plan,r4)).toThrow('metadata');
 });
 it('projects actual trigger-based targets and historical late completion',()=>{
  const r=rows(),c=control()!;
  expect(projectWorkControl(c,plan,r,now)).toMatchObject({scheduleState:'NOT_DUE',triggeredAt:null,recurrenceAuthorized:false});
  r[0]!.status='COMPLETED';r[0]!.completedAt=later;
  const v=projectWorkControl(c,plan,r,later);
  expect(v.tasks[0]).toMatchObject({stepKey:'agent',ready:true,dueAt:'2026-11-29T09:30:00.000Z'});
  expect(v.tasks[1]).toMatchObject({stepKey:'review',ready:false});
  r[1]!.status='COMPLETED';r[1]!.completedAt=new Date('2026-11-29T09:45:00.000Z');
  const v2=projectWorkControl(c,plan,r,expires);
  expect(v2.tasks[0]).toMatchObject({timing:'LATE',ready:false});
  expect(v2.tasks[1]).toMatchObject({timing:'WITHIN_TARGET',ready:true});
 });
});
