import {describe,expect,it} from 'vitest';
import {TARGET_COUNTS,getBlueprintV2Inventory,type BlueprintInventory} from './blueprint-v2.js';
import {STRUCTURE_LAYERS,WORKBENCH_SURFACES,assertStructureMapComplete,buildStructureMap,surfaceForRegistryId} from './structure-map.js';

const fake=(over:Partial<Record<'engines'|'workflows'|'studios'|'brains'|'personas',unknown[]>>):BlueprintInventory=>{
 const base=getBlueprintV2Inventory();
 return{...base,...over} as unknown as BlueprintInventory;
};

describe('Part XVII XVII.1 structure map',()=>{
 it('places every registry ID exactly once, sized from the registry rather than a repeated count',()=>{
  const r=buildStructureMap();
  expect(r.unplaced).toEqual([]);
  expect(r.duplicated).toEqual([]);
  expect(r.placements).toHaveLength(TARGET_COUNTS.engines+TARGET_COUNTS.workflows+TARGET_COUNTS.studios+TARGET_COUNTS.brains+TARGET_COUNTS.personas);
  const count=(f:string)=>r.placements.filter(p=>p.family===f).length;
  expect({engines:count('ENGINE'),workflows:count('WORKFLOW'),studios:count('STUDIO'),brains:count('BRAIN'),personas:count('PERSONA')})
   .toEqual({engines:TARGET_COUNTS.engines,workflows:TARGET_COUNTS.workflows,studios:TARGET_COUNTS.studios,brains:TARGET_COUNTS.brains,personas:TARGET_COUNTS.personas});
  expect(()=>assertStructureMapComplete()).not.toThrow();
 });

 it('reports an unplaced ID when an owner has no band, instead of guessing',()=>{
  const inventory=fake({engines:[{id:'E99',name:'Unknown',owner:'Mystery Owner',release:'R1',state:'PARTIAL'}]});
  const r=buildStructureMap(inventory);
  expect(r.unplaced).toEqual(['E99']);
  expect(r.placements.some(p=>p.id==='E99')).toBe(false);
  expect(()=>assertStructureMapComplete(inventory)).toThrow(/unplaced: E99/);
 });

 it('reports a duplicated ID instead of silently keeping the last placement',()=>{
  const studio={id:'S01',name:'Executive Command Center',owner:'MarketingCommandCenterService',release:'R1',state:'PARTIAL'};
  const inventory=fake({studios:[studio,{...studio,name:'A second S01'}]});
  const r=buildStructureMap(inventory);
  expect(r.duplicated).toEqual(['S01']);
  expect(r.placements.filter(p=>p.id==='S01')).toHaveLength(1);
  expect(()=>assertStructureMapComplete(inventory)).toThrow(/duplicated: S01/);
 });

 it('keeps every layer declared and every data-only layer empty',()=>{
  const r=buildStructureMap();
  expect(STRUCTURE_LAYERS.map(l=>l.id)).toEqual(['CONTROL_PLANE','EXPERIENCE','WORKFORCE','ENGINES','RULE_PACKS','APPROVAL_SPINE','DATA_PLANE','EDGE']);
  expect(STRUCTURE_LAYERS.map(l=>l.order)).toEqual([1,2,3,4,5,6,7,8]);
  for(const layer of STRUCTURE_LAYERS.filter(l=>!l.carriesRegistryIds))expect(r.byLayer[layer.id]).toEqual([]);
  for(const layer of STRUCTURE_LAYERS.filter(l=>l.carriesRegistryIds))expect(r.byLayer[layer.id].length).toBeGreaterThan(0);
 });

 it('puts every ApprovalService item, E29 and E40 on the approval spine',()=>{
  const inventory=getBlueprintV2Inventory(),r=buildStructureMap();
  const owned=[...inventory.engines,...inventory.workflows].filter(x=>x.owner==='ApprovalService').map(x=>x.id);
  expect(owned.length).toBeGreaterThan(0);
  for(const id of [...owned,'E29','E40'])expect(r.placements.find(p=>p.id===id)?.spine).toBe(true);
  expect(r.placements.find(p=>p.id==='E01')?.spine).toBe(false);
 });

 it('gives every placement exactly one surface and uses CORE only for platform machinery',()=>{
  const r=buildStructureMap();
  for(const p of r.placements)expect(WORKBENCH_SURFACES).toContain(p.surface);
  expect(r.bySurface.PLAN.length+r.bySurface.PRODUCE.length+r.bySurface.APPROVE.length+r.bySurface.SHIP.length+r.bySurface.PROVE.length+r.bySurface.CORE.length)
   .toBe(r.placements.length);
  expect(r.placements.find(p=>p.id==='S01')).toMatchObject({family:'STUDIO',layer:'EXPERIENCE',surface:'CORE'});
  expect(surfaceForRegistryId('E06')).toBe('PLAN');
  expect(surfaceForRegistryId('NOPE')).toBeNull();
 });

 it('names no surface that is not one of the six',()=>{
  const r=buildStructureMap();
  expect(Object.keys(r.bySurface).sort()).toEqual([...WORKBENCH_SURFACES].sort());
  expect([...new Set(r.placements.map(p=>p.surface))].every(s=>WORKBENCH_SURFACES.includes(s))).toBe(true);
  for(const p of r.placements.filter(x=>x.family==='ENGINE'||x.family==='WORKFLOW'))expect(['DECIDE','MAKE','REVIEW','RUN']).toContain(p.layer==='ENGINES'?p.band:'RUN');
 });
});
