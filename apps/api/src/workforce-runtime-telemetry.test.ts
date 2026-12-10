import {expect,it} from 'vitest';
import {isPermissionId,validateAgentHooks} from '@medsol/contracts';
import {telemetryWindow,workforceTelemetry} from './workforce-runtime-telemetry.js';
import {Z7_AGENT_HOOKS} from './workforce-runtime-agent-hooks.js';

const agents=[{id:'AGENT-TEST',name:'Test agent'}];
const runs=[
 {agentId:'AGENT-TEST',status:'COMPLETED',_count:{_all:4}},
 {agentId:'AGENT-TEST',status:'FAILED',_count:{_all:1}},
 {agentId:'AGENT-TEST',status:'HELD',_count:{_all:2}},
];

it('validates the report window and refuses additional query fields',()=>{
 const now=new Date('2026-10-31T00:00:00.000Z');
 expect(telemetryWindow({days:'7'},now).from.toISOString()).toBe('2026-10-24T00:00:00.000Z');
 expect(telemetryWindow({},now).days).toBe(30);
 expect(()=>telemetryWindow({days:'8'},now)).toThrow('7, 30, or 90');
 expect(()=>telemetryWindow({organizationId:'other'},now)).toThrow('Unexpected telemetry query field');
});

it('keeps received execution counts and ledger evidence separate',()=>{
 const costs=[
  {agentId:'AGENT-TEST',billingStatus:'ESTIMATED',_count:{_all:1},_sum:{actualMicros:0n,verifiedBilledMicros:null}},
  {agentId:'AGENT-TEST',billingStatus:'VERIFIED',_count:{_all:2},_sum:{actualMicros:300n,verifiedBilledMicros:275n}},
 ];
 expect(workforceTelemetry(agents,runs,costs)).toEqual([{
  agentId:'AGENT-TEST',name:'Test agent',recorded:7,completed:4,failed:1,blocked:0,running:0,other:2,
  cost:{settledRequests:3,estimatedMicros:'300',verifiedMicros:'275'},
 }]);
 expect(workforceTelemetry(agents,runs,null)[0]?.cost).toBeNull();
 expect(workforceTelemetry(agents,runs,[])[0]?.cost).toEqual({settledRequests:0,estimatedMicros:null,verifiedMicros:null});
 expect(workforceTelemetry(agents,[],[])).toEqual([]);
 expect(()=>validateAgentHooks(Z7_AGENT_HOOKS,isPermissionId)).not.toThrow();
});
