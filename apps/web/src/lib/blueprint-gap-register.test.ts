import {describe,it,expect} from 'vitest';
import {TARGET_COUNTS} from '@medsol/contracts';
import {gapInventoryCsv,gapCounts,gapClosureStatus,type GapInventory} from './blueprint-gap-register';
// The fixture is sized from the registry, not from a hardcoded count, so a later tranche that registers a capability
// moves this fixture with it instead of breaking the test.
const ENGINES=TARGET_COUNTS.engines,WORKFLOWS=TARGET_COUNTS.workflows;
const workflowIds=()=>[...Array.from({length:99},(_,i)=>'WF'+String(i+1).padStart(2,'0')),
 ...Array.from({length:Math.max(0,WORKFLOWS-99)},(_,i)=>'WF'+String(100+i))];
const fixture=():GapInventory=>({
 version:'3.0',targetStateOnly:true,counts:{engines:ENGINES,workflows:WORKFLOWS},
 engines:Array.from({length:ENGINES},(_,i)=>({id:'E'+String(i+1).padStart(2,'0'),
  name:i===0?'=HYPERLINK("https://bad.invalid")':'Engine '+i,owner:'Canonical',
  release:'R2',state:'PARTIAL',blocker:'Requires independent acceptance'})),
 workflows:workflowIds().map((id,i)=>({id,
  name:'Workflow '+i,owner:'Canonical',release:'R3',state:'NOT_IMPLEMENTED',
  blocker:'No verified E2E'}))
});
describe('T8B blueprint gap export',()=>{
 it('retains every target capability and does not claim certification',()=>{
  const csv=gapInventoryCsv(fixture());
  expect(csv.split('\r\n').filter(Boolean)).toHaveLength(ENGINES+WORKFLOWS+2);
  expect(csv).toContain('NOT_CERTIFIED');
  expect(csv).toContain('TARGET_REGISTER_NOT_RUNTIME_PROOF');
  expect(csv).toContain("'=HYPERLINK");
  expect(gapCounts(fixture()).byState.PARTIAL).toBe(ENGINES);
  expect(gapCounts(fixture()).byState.NOT_IMPLEMENTED).toBe(WORKFLOWS);
 });
 it('never closes a tranche from target labels alone',()=>{
  const input=fixture();
  const pending=gapClosureStatus(input);
  expect(pending).toMatchObject({registryGate:'REGISTRY_GAPS_REMAIN',closed:false,productionCertified:false,independentAcceptanceRequired:true});
  expect(pending.unresolvedEngines).toHaveLength(ENGINES);
  expect(pending.unresolvedWorkflows).toHaveLength(WORKFLOWS);
  for(const row of [...input.engines,...input.workflows])row.state='VERIFIED_IMPLEMENTED';
  expect(gapClosureStatus(input)).toEqual({registryGate:'INDEPENDENT_ACCEPTANCE_REQUIRED',
   unresolvedEngines:[],unresolvedWorkflows:[],closed:false,productionCertified:false,independentAcceptanceRequired:true});
 });
 it('rejects forged counts, reordered/duplicate IDs and fake runtime statuses',()=>{
  const f=fixture();f.counts.engines=35;
  expect(()=>gapInventoryCsv(f)).toThrow();
  const g=fixture();g.workflows[0]!.id='WF02';
  expect(()=>gapInventoryCsv(g)).toThrow();
  const h=fixture();h.engines[0]!.state='PRODUCTION_CERTIFIED';
  expect(()=>gapInventoryCsv(h)).toThrow();
  const old=fixture();old.version='2.4';expect(()=>gapInventoryCsv(old)).toThrow();
  const z=fixture();z.targetStateOnly=false;
  expect(()=>gapInventoryCsv(z)).toThrow();
 });
});

describe('Part XVII XVII.12 DEFERRED in the gap register',()=>{
 it('counts a deferred item as unresolved, never as verified',()=>{
  const input=fixture();
  input.engines[0]={...input.engines[0]!,state:'DEFERRED',blocker:'Deferred: a second product with its own buyers'};
  const counts=gapCounts(input);
  expect(counts.byState.DEFERRED).toBe(1);
  expect(counts.byState.VERIFIED_IMPLEMENTED).toBe(0);
  const status=gapClosureStatus(input);
  expect(status.closed).toBe(false);
  expect(status.unresolvedEngines).toContain('E01');
  expect(status.registryGate).toBe('REGISTRY_GAPS_REMAIN');
 });
 it('accepts the DEFERRED state in a canonical inventory',()=>{
  const input=fixture();
  input.workflows[0]={...input.workflows[0]!,state:'DEFERRED'};
  expect(()=>gapCounts(input)).not.toThrow();
  expect(gapCounts(input).byState.DEFERRED).toBe(1);
 });
});
