import {describe,it,expect} from 'vitest';
import {gapInventoryCsv,gapCounts,gapClosureStatus,type GapInventory} from './blueprint-gap-register';
const fixture=():GapInventory=>({
 version:'2.8',targetStateOnly:true,counts:{engines:50,workflows:97},
 engines:Array.from({length:50},(_,i)=>({id:'E'+String(i+1).padStart(2,'0'),
  name:i===0?'=HYPERLINK("https://bad.invalid")':'Engine '+i,owner:'Canonical',
  release:'R2',state:'PARTIAL',blocker:'Requires independent acceptance'})),
 workflows:Array.from({length:97},(_,i)=>({id:'WF'+String(i+1).padStart(2,'0'),
  name:'Workflow '+i,owner:'Canonical',release:'R3',state:'NOT_IMPLEMENTED',
  blocker:'No verified E2E'}))
});
describe('T8B blueprint gap export',()=>{
 it('retains exactly 50+97 target capabilities and does not claim certification',()=>{
  const csv=gapInventoryCsv(fixture());
  expect(csv.split('\r\n').filter(Boolean)).toHaveLength(149);
  expect(csv).toContain('NOT_CERTIFIED');
  expect(csv).toContain('TARGET_REGISTER_NOT_RUNTIME_PROOF');
  expect(csv).toContain("'=HYPERLINK");
  expect(gapCounts(fixture()).byState.PARTIAL).toBe(50);
  expect(gapCounts(fixture()).byState.NOT_IMPLEMENTED).toBe(97);
 });
 it('never closes a tranche from target labels alone',()=>{
  const input=fixture();
  const pending=gapClosureStatus(input);
  expect(pending).toMatchObject({registryGate:'REGISTRY_GAPS_REMAIN',closed:false,productionCertified:false,independentAcceptanceRequired:true});
  expect(pending.unresolvedEngines).toHaveLength(50);
  expect(pending.unresolvedWorkflows).toHaveLength(97);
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
