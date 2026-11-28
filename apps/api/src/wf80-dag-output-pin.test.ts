import {describe,it,expect} from 'vitest';
import {createDagOutputPin,dagOutputPinMatches} from './wf80-dag-output-pin.js';
const gate={organizationId:'org-a',workflowExecutionId:'run-a',gateStepId:'review',releaseDigest:'release-a'};
const steps=[
 {id:'trigger',stepKey:'trigger',status:'COMPLETED',input:{type:'TRIGGER'},output:{offlineOnly:true}},
 {id:'agent',stepKey:'agent',status:'COMPLETED',input:{type:'AGENT_TASK'},output:{draft:{b:2,a:1}}},
 {id:'review',stepKey:'review',status:'WAITING_APPROVAL',input:{type:'APPROVAL'},output:null}
];
const pin=createDagOutputPin(gate,steps), evidence={outputPin:pin};
describe('WF80 exact offline DAG output gate',()=>{
 it('pins the canonical completed input and output, independent of database and JSON key order',()=>{
  const reordered=[...steps].reverse().map(s=>s.id==='agent'?{...s,output:{draft:{a:1,b:2}}}:s);
  expect(createDagOutputPin(gate,reordered)).toEqual(pin);
  expect(dagOutputPinMatches(gate,reordered,evidence,evidence)).toBe(true);
  expect(pin.completedCount).toBe(2);
 });
 it('blocks changed outputs, inputs, removed or newly completed evidence',()=>{
  for(const rows of [
   steps.map(s=>s.id==='agent'?{...s,output:{draft:{b:3,a:1}}}:s),
   steps.map(s=>s.id==='agent'?{...s,input:{type:'AGENT_TASK',changed:true}}:s),
   steps.filter(s=>s.id!=='agent'),
   [...steps,{id:'extra',stepKey:'extra',status:'COMPLETED',input:{x:1},output:{y:1}}]
  ])expect(dagOutputPinMatches(gate,rows,evidence,evidence)).toBe(false);
 });
 it('binds tenant, workflow, step and release',()=>{
  for(const change of [{organizationId:'org-b'},{workflowExecutionId:'run-b'},{gateStepId:'another'},{releaseDigest:'release-b'}])
   expect(dagOutputPinMatches({...gate,...change},steps,evidence,evidence)).toBe(false);
 });
 it('rejects missing, malformed, and asymmetric pins; recognizes legacy rows',()=>{
  expect(dagOutputPinMatches(gate,steps,evidence,{})).toBe(false);
  expect(dagOutputPinMatches(gate,steps,{},evidence)).toBe(false);
  expect(dagOutputPinMatches(gate,steps,{outputPin:null},{outputPin:null})).toBe(false);
  expect(dagOutputPinMatches(gate,steps,{},{})).toBe(true);
  expect(dagOutputPinMatches(gate,steps,{},{},true)).toBe(false);
 });
 it('rejects duplicate, missing, non-JSON and over-limit evidence',()=>{
  expect(()=>createDagOutputPin(gate,[...steps,steps[0]!])).toThrow();
  expect(()=>createDagOutputPin(gate,steps.map(s=>s.id==='agent'?{...s,output:null}:s))).toThrow();
  expect(()=>createDagOutputPin(gate,steps.map(s=>s.id==='agent'?{...s,output:{bad:undefined}}:s))).toThrow();
  expect(()=>createDagOutputPin(gate,Array.from({length:33},(_,i)=>({id:String(i),stepKey:String(i),status:'PENDING',input:null,output:null})))).toThrow();
 });
});
