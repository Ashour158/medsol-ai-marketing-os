import {describe,expect,it} from 'vitest';
import {ACCEPTANCE_RECORDS,EXTERNAL_DECISION_STATES,goNoGo,isIndependent,LAUNCH_DECISIONS,PILOT_CRITICAL,verifiedByRecord,type AcceptanceRecord} from './acceptance-records.js';
import {EXTERNAL_DECISIONS} from './closeout-remaining.js';
import {TARGET_ENGINES,TARGET_WORKFLOWS,TARGET_STUDIOS} from './blueprint-v2.js';
const rec=(o:Partial<AcceptanceRecord>):AcceptanceRecord=>({id:'WF86',verdict:'PASS',reviewer:'Mona Hassan',reviewerRole:'Marketing operations lead',date:'2026-12-10',environment:'staging',evidence:['K5 onboarding journey run 123'],...o});
describe('R4e independent acceptance',()=>{
 it('only an independent human PASS with evidence verifies an item; the latest record wins',()=>{
  expect(verifiedByRecord('WF86',[rec({})])).toBe(true);
  expect(verifiedByRecord('WF86',[rec({reviewer:'Claude'})])).toBe(false);
  expect(verifiedByRecord('WF86',[rec({reviewer:'codex agent'})])).toBe(false);
  expect(verifiedByRecord('WF86',[rec({evidence:[]})])).toBe(false);
  expect(verifiedByRecord('WF86',[rec({}),rec({verdict:'FAIL',date:'2026-12-11'})])).toBe(false);
  expect(isIndependent(rec({reviewer:'  '}))).toBe(false);
 });
 it('keeps the registry and the signed records in agreement',()=>{
  for(const i of [...TARGET_ENGINES,...TARGET_WORKFLOWS,...TARGET_STUDIOS] as readonly {id:string;state:string}[])
   expect(i.state==='VERIFIED_IMPLEMENTED',i.id).toBe(verifiedByRecord(i.id));
  for(const r of ACCEPTANCE_RECORDS)expect(isIndependent(r),r.id+' reviewer must not be a builder').toBe(true);
 });
 it('reports the launch as not ready until the pilot path is verified and owner decisions are recorded',()=>{
  const now=goNoGo();
  expect(now.ready).toBe(false);
  expect(now.checks.find(c=>c.id==='pilot-critical-verified')!.detail).toContain(PILOT_CRITICAL[0]);
  const allVerified=PILOT_CRITICAL.map(id=>rec({id}));
  // Records without matching registry state are flagged too: the registry must be updated with the record.
  expect(goNoGo(allVerified,[]).checks.find(c=>c.id==='registry-matches-records')!.ok).toBe(false);
 });
 it('records the owner deferral of every external decision, with what stays limited, with Part XII approved',()=>{
  expect(Object.keys(EXTERNAL_DECISION_STATES).sort()).toEqual(Object.keys(EXTERNAL_DECISIONS).sort());
  expect(Object.values(EXTERNAL_DECISION_STATES).every(d=>d.state==='DEFERRED')).toBe(true);
  expect(LAUNCH_DECISIONS.filter(d=>d.state==='PENDING')).toEqual([]);
  expect(LAUNCH_DECISIONS.find(d=>d.id==='PART_XII')).toMatchObject({state:'DECIDED'});
  expect(LAUNCH_DECISIONS.filter(d=>d.state==='DEFERRED').every(d=>(d.note?.length??0)>40)).toBe(true);
 });
});
