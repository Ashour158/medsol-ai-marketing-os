import {describe,expect,it} from 'vitest';
import {ACCEPTANCE_RECORDS,EXTERNAL_DECISION_STATES,doneRuleViolations,goNoGo,hasCustomerAction,isIndependent,LAUNCH_DECISIONS,PILOT_CRITICAL,verifiedByRecord,
 type AcceptanceRecord,type CustomerAction} from './acceptance-records.js';
import {EXTERNAL_DECISIONS} from './closeout-remaining.js';
import {getBlueprintV2Inventory,TARGET_ENGINES,TARGET_WORKFLOWS,TARGET_STUDIOS,type BlueprintInventory} from './blueprint-v2.js';
const customer:CustomerAction={kind:'REAL_APPROVAL',reference:'Pilot approval request APR-1042, approved in the app by the clinic operations lead',
 occurredOn:'2026-12-09',customer:'Nour El-Sayed, clinic group operations lead'};
const rec=(o:Partial<AcceptanceRecord>):AcceptanceRecord=>({id:'WF86',verdict:'PASS',reviewer:'Mona Hassan',reviewerRole:'Marketing operations lead',date:'2026-12-10',
 environment:'pilot',evidence:['K5 onboarding journey run 123'],customerAction:customer,...o});
describe('R4e independent acceptance',()=>{
 it('only an independent human PASS with evidence verifies an item; the latest record wins',()=>{
  expect(verifiedByRecord('WF86',[rec({})])).toBe(true);
  expect(verifiedByRecord('WF86',[rec({reviewer:'Claude'})])).toBe(false);
  expect(verifiedByRecord('WF86',[rec({reviewer:'codex agent'})])).toBe(false);
  expect(verifiedByRecord('WF86',[rec({evidence:[]})])).toBe(false);
  expect(verifiedByRecord('WF86',[rec({}),rec({verdict:'FAIL',date:'2026-12-11'})])).toBe(false);
  expect(isIndependent(rec({reviewer:'  '}))).toBe(false);
 });
 it('keeps the registry and the signed records in agreement, now with customer evidence',()=>{
  for(const i of [...TARGET_ENGINES,...TARGET_WORKFLOWS,...TARGET_STUDIOS] as readonly {id:string;state:string}[])
   expect(i.state==='VERIFIED_IMPLEMENTED',i.id).toBe(verifiedByRecord(i.id));
  for(const r of ACCEPTANCE_RECORDS)expect(isIndependent(r),r.id+' reviewer must not be a builder').toBe(true);
  expect(doneRuleViolations()).toEqual([]);
 });

 it('refuses a PASS with no customer action',()=>{
  expect(hasCustomerAction(rec({}))).toBe(true);
  expect(hasCustomerAction(rec({customerAction:{} as CustomerAction}))).toBe(false);
  expect(hasCustomerAction(rec({customerAction:{...customer,reference:'  '}}))).toBe(false);
  expect(verifiedByRecord('WF86',[rec({customerAction:{} as CustomerAction})])).toBe(false);
 });

 it('refuses a reference that points at our own commit or CI run',()=>{
  for(const reference of ['https://github.com/Ashour158/medsol-ai-marketing-os/commit/aa45073','CI run actions/runs/12345','vitest run in apps/api','http://localhost:3000/approvals'])
   expect(hasCustomerAction(rec({customerAction:{...customer,reference}}))).toBe(false);
  expect(hasCustomerAction(rec({customerAction:{...customer,reference:'Signed approval APR-1042 in the pilot workspace'}}))).toBe(true);
 });

 it('refuses a customer action dated after the record',()=>{
  expect(hasCustomerAction(rec({customerAction:{...customer,occurredOn:'2026-12-11'}}))).toBe(false);
  expect(hasCustomerAction(rec({customerAction:{...customer,occurredOn:'2026-12-10'}}))).toBe(true);
  expect(hasCustomerAction(rec({customerAction:{...customer,occurredOn:'9 December 2026'}}))).toBe(false);
 });

 it('refuses the reviewer as the customer',()=>{
  expect(hasCustomerAction(rec({customerAction:{...customer,customer:'Mona Hassan'}}))).toBe(false);
  expect(hasCustomerAction(rec({customerAction:{...customer,customer:'codex'}}))).toBe(false);
  expect(hasCustomerAction(rec({customerAction:{...customer,customer:'Medsol platform'}}))).toBe(false);
  expect(hasCustomerAction(rec({customerAction:{...customer,customer:'AH'}}))).toBe(false);
 });

 it('names every item that claims VERIFIED without customer evidence',()=>{
  const inventory={...getBlueprintV2Inventory(),
   engines:[{id:'E01',name:'Example',owner:'Canonical',release:'R2',state:'VERIFIED_IMPLEMENTED'}]} as unknown as BlueprintInventory;
  expect(doneRuleViolations([],inventory)).toEqual(['E01']);
  expect(doneRuleViolations([rec({id:'WF86',customerAction:{} as CustomerAction})],inventory)).toEqual(['E01','WF86']);
  expect(goNoGo().checks.find(c=>c.id==='customer-action-evidence')).toMatchObject({ok:true});
  expect(goNoGo().checks).toHaveLength(5);
  expect(goNoGo().ready).toBe(false);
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

describe('customer action reference matching (review fix)',()=>{
 const base:any={id:'x',verdict:'PASS',reviewer:'Dr Rania',date:'2026-12-10',evidence:['e'],environment:'pilot'};
 const t=(reference:string,customer:string)=>hasCustomerAction({...base,customerAction:{kind:'REAL_SEND',reference,customer,occurredOn:'2026-12-09'}});
 it('refuses a pull request or commit reference as customer evidence',()=>{
  for(const r of ['PR 262 merged','pr #262','merged pull request','commit abc123','https://github.com/x/y','CI run 99','localhost:3000'])expect(t(r,'Acme Clinic')).toBe(false);
 });
 it('does not refuse a real reference or customer only because a word contains a banned fragment',()=>{
  expect(t('committee-minutes-7','Acme Clinic')).toBe(true);
  expect(t('INV-2026-114','Agentis Health')).toBe(true);
  expect(t('INV-2026-114','Pullman Hospital')).toBe(true);
  expect(t('INV-2026-114','the agent')).toBe(false);
 });
});
