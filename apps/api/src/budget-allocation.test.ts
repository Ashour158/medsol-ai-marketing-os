import {describe,expect,it} from 'vitest';
import {ALLOCATION_METHOD,CHANNEL_PRIOR,OBJECTIVE_FAMILIES,allocateBudget,objectiveFamily} from './budget-allocation.js';
import {STRATEGY_CHANNELS} from './campaign-strategy.js';

const sum=(xs:{amountMinor:number}[])=>xs.reduce((t,x)=>t+x.amountMinor,0);

describe('Part XVII XVII.3 budget allocation (PRIOR_WEIGHTED_V1)',()=>{
 it('allocates a three-channel budget by prior weight and sums exactly to the total',()=>{
  const a=allocateBudget({totalMinor:1_000_000,currency:'EGP',channels:['SOCIAL','SEARCH','EMAIL'],objective:'Grow awareness of the clinic'});
  expect(a.unplannable).toBe(false);
  expect(a.method).toBe(ALLOCATION_METHOD);
  expect(a.allocations.map(x=>x.channel)).toEqual(['SOCIAL','SEARCH','EMAIL']);
  expect(sum(a.allocations)).toBe(1_000_000);
  // 26 / 18 / 14 of 58: social takes the largest share, email the smallest of the three.
  expect(a.allocations[0]!.amountMinor).toBeGreaterThan(a.allocations[1]!.amountMinor);
  expect(a.allocations[1]!.amountMinor).toBeGreaterThan(a.allocations[2]!.amountMinor);
  expect(a.allocations.map(x=>x.sharePct).reduce((t,x)=>t+x,0)).toBeCloseTo(100,0);
 });

 it('honours a per-channel minimum and maximum and reports a channel it cannot satisfy',()=>{
  const a=allocateBudget({totalMinor:1_000_000,currency:'EGP',channels:['SOCIAL','EMAIL','WEB'],objective:'Generate qualified leads',
   constraints:[{channel:'SOCIAL',maxMinor:100_000},{channel:'EMAIL',minMinor:400_000}]});
  expect(a.unplannable).toBe(false);
  expect(sum(a.allocations)).toBe(1_000_000);
  expect(a.allocations.find(x=>x.channel==='SOCIAL')!.amountMinor).toBeLessThanOrEqual(100_000);
  expect(a.allocations.find(x=>x.channel==='EMAIL')!.amountMinor).toBeGreaterThanOrEqual(400_000);
  const impossible=allocateBudget({totalMinor:1_000_000,currency:'EGP',channels:['SOCIAL','EMAIL'],objective:'Generate qualified leads',
   constraints:[{channel:'SOCIAL',minMinor:600_000},{channel:'EMAIL',minMinor:600_000}]});
  expect(impossible.unplannable).toBe(true);
  expect(impossible.allocations).toEqual([]);
  expect(impossible.reason).toMatch(/SOCIAL/);
  expect(impossible.reason).toMatch(/EMAIL/);
 });

 it('breaks remainder ties by the order the channels were given, so the same input always splits the same way',()=>{
  const first=allocateBudget({totalMinor:101,currency:'EGP',channels:['PR','FIELD'],objective:'Grow awareness'});
  const second=allocateBudget({totalMinor:101,currency:'EGP',channels:['FIELD','PR'],objective:'Grow awareness'});
  expect(sum(first.allocations)).toBe(101);
  expect(sum(second.allocations)).toBe(101);
  expect(first.allocations[0]!.channel).toBe('PR');
  expect(first.allocations[0]!.amountMinor).toBe(51);
  expect(second.allocations[0]!.amountMinor).toBe(51);
  expect(allocateBudget({totalMinor:101,currency:'EGP',channels:['PR','FIELD'],objective:'Grow awareness'})).toEqual(first);
 });

 it('never returns a zero KPI target for a measurable objective',()=>{
  const a=allocateBudget({totalMinor:100,currency:'EGP',channels:['SOCIAL','EMAIL','WEB','SEARCH'],objective:'Book more consultations'});
  expect(a.unplannable).toBe(false);
  expect(a.allocations).toHaveLength(4);
  for(const line of a.allocations)expect(line.kpi.target).toBeGreaterThanOrEqual(1);
  expect(a.allocations.every(x=>x.kpi.unit==='leads')).toBe(true);
  expect(a.allocations.every(x=>x.kpi.name==='Qualified leads')).toBe(true);
 });

 it('refuses an objective with no measurable outcome as unplannable and names the reason',()=>{
  const a=allocateBudget({totalMinor:500_000,currency:'EGP',channels:['SOCIAL'],objective:'Improve internal team morale'});
  expect(a.unplannable).toBe(true);
  expect(a.allocations).toEqual([]);
  expect(a.reason).toMatch(/no measurable outcome/);
  expect(objectiveFamily('Improve internal team morale')).toBeNull();
  expect(allocateBudget({totalMinor:0,currency:'EGP',channels:['SOCIAL'],objective:'Grow awareness'}).unplannable).toBe(true);
  expect(allocateBudget({totalMinor:1000,currency:'EGP',channels:[],objective:'Grow awareness'}).unplannable).toBe(true);
 });

 it('records the method, the assumption behind every line, and what would change the split',()=>{
  const a=allocateBudget({totalMinor:2_000_000,currency:'EGP',channels:['SOCIAL','SEARCH','PR'],objective:'Grow awareness'});
  expect(a.method).toBe('PRIOR_WEIGHTED_V1');
  expect(a.confidence).toBe('MEDIUM');
  expect(a.assumptions.length).toBeGreaterThanOrEqual(3);
  expect(a.assumptions.join(' ')).toMatch(/planning default to confirm/);
  for(const line of a.allocations){
   expect(line.basis.method).toBe(ALLOCATION_METHOD);
   expect(line.basis.assumption.length).toBeGreaterThan(20);
  }
  expect(a.sensitivity.length).toBeGreaterThanOrEqual(2);
  expect(a.sensitivity[0]!.effect).toMatch(/moves/);
  expect(a.sensitivity[0]!.effect).toMatch(/EGP/);
 });

 it('produces the same allocation with MARKETING_MODEL_PROVIDER unset, disabled or simulation',()=>{
  const input={totalMinor:750_000,currency:'EGP',channels:['SOCIAL','VIDEO'],objective:'Grow awareness'} as const;
  const before=process.env.MARKETING_MODEL_PROVIDER;
  try{
   delete process.env.MARKETING_MODEL_PROVIDER;
   const unset=allocateBudget({...input});
   process.env.MARKETING_MODEL_PROVIDER='disabled';
   const disabled=allocateBudget({...input});
   process.env.MARKETING_MODEL_PROVIDER='simulation';
   const simulation=allocateBudget({...input});
   expect(disabled).toEqual(unset);
   expect(simulation).toEqual(unset);
  }finally{
   if(before===undefined)delete process.env.MARKETING_MODEL_PROVIDER;else process.env.MARKETING_MODEL_PROVIDER=before;
  }
 });

 it('covers every strategy channel with a prior and every objective family with a KPI',()=>{
  for(const channel of STRATEGY_CHANNELS){
   expect(CHANNEL_PRIOR[channel]).toBeTruthy();
   expect(CHANNEL_PRIOR[channel]!.costPerUnitMinor).toBeGreaterThan(0);
  }
  expect(Object.values(CHANNEL_PRIOR).reduce((t,p)=>t+p.weight,0)).toBe(100);
  expect(OBJECTIVE_FAMILIES.map(f=>f.id)).toEqual(['AWARENESS','CONSIDERATION','CONVERSION','RETENTION']);
  const all=allocateBudget({totalMinor:1_000_000,currency:'EGP',channels:STRATEGY_CHANNELS,objective:'Grow awareness'});
  expect(all.allocations.map(x=>x.channel)).toEqual([...STRATEGY_CHANNELS]);
  expect(sum(all.allocations)).toBe(1_000_000);
 });
});
