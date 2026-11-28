import {describe,it,expect} from 'vitest';
import {gapInventoryCsv,gapCounts,gapClosureStatus,type GapInventory} from './blueprint-gap-register';
const fixture=():GapInventory=>({
 version:'2.5',targetStateOnly:true,counts:{engines:46,workflows:92},
 engines:Array.from({length:46},(_,i)=>({id:'E'+String(i+1).padStart(2,'0'),
  name:i===0?'=HYPERLINK("https://bad.invalid")':'Engine '+i,owner:'Canonical',
  release:'R2',state:'PARTIAL',blocker:'Requires independent acceptance'})),
 workflows:Array.from({length:92},(_,i)=>({id:'WF'+String(i+1).padStart(2,'0'),
  name:'Workflow '+i,owner:'Canonical',release:'R3',state:'NOT_IMPLEMENTED',
  blocker:'No verified E2E'}))
});
describe('T8B blueprint gap export',()=>{
 it('retains exactly 46+92 target capabilities and does not claim certification',()=>{
  const csv=gapInventoryCsv(fixture());
  expect(csv.split('\r\n').filter(Boolean)).toHaveLength(140);
  expect(csv).toContain('NOT_CERTIFIED');
  expect(csv).toContain('TARGET_REGISTER_NOT_RUNTIME_PROOF');
  expect(csv).toContain("'=HYPERLINK");
  expect(gapCounts(fixture()).byState.PARTIAL).toBe(46);
  expect(gapCounts(fixture()).byState.NOT_IMPLEMENTED).toBe(92);
 });
 it('never closes a tranche from target labels alone',()=>{
  const input=fixture();
  const pending=gapClosureStatus(input);
  expect(pending).toMatchObject({registryGate:'REGISTRY_GAPS_REMAIN',closed:false,productionCertified:false,independentAcceptanceRequired:true});
  expect(pending.unresolvedEngines).toHaveLength(46);
  expect(pending.unresolvedWorkflows).toHaveLength(92);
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
