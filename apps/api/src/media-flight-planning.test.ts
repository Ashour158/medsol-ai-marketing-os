import {describe,expect,it} from 'vitest';
import {mediaBreakdown,validateMediaFlights} from './media-flight-planning.js';

const plan={id:'search',name:'Search',channel:'SEARCH',startDate:'2025-01-01',endDate:'2025-01-10',
 budgetMinor:10000,kpi:{name:'Qualified leads',unit:'leads',target:20}};
const placement={label:'Search result',budgetMinor:6000,kpiTarget:10,simulatedCostMinor:4500,simulatedKpi:5};
const flight={label:'First flight',startDate:plan.startDate,endDate:plan.endDate,budgetMinor:8000,placements:[placement]};
describe('R3g planned media pacing',()=>{
 it('validates both budget limits and real calendar dates',()=>{
  expect(validateMediaFlights([flight],plan)).toEqual([flight]);
  expect(()=>validateMediaFlights([{...flight,budgetMinor:5000}],plan)).toThrow('Placements exceed');
  expect(()=>validateMediaFlights([{...flight,budgetMinor:11000}],plan)).toThrow('Flights exceed');
  expect(()=>validateMediaFlights([{...flight,startDate:'2025-02-30'}],plan)).toThrow('Invalid flight calendar date');
 });
 it('compares dated planned cost with simulation and keeps KPI denominators scoped',()=>{
  const result=mediaBreakdown([{...plan,mediaFlights:[flight]}],new Date('2025-01-05T12:00:00Z'));
  expect(result).toMatchObject({externalEffectsAuthorized:false,simulated:true,plans:[{
   expectedToDateMinor:5000,unassignedMinor:2000,simulatedCostMinor:4500,plannedCostPerKpiMinor:500,simulatedCostPerKpiMinor:900,
   flights:[{expectedToDateMinor:4000,pacingVarianceMinor:500,placements:[{
    expectedToDateMinor:3000,pacingVarianceMinor:1500,plannedCostPerKpiMinor:600,simulatedCostPerKpiMinor:900,
   }]}],
  }]});
 });
 it('keeps missing cost distinct from explicitly simulated zero',()=>{
  const run=(simulatedCostMinor:number|null)=>mediaBreakdown([{...plan,mediaFlights:[{...flight,placements:[{...placement,simulatedCostMinor}]}]}],new Date('2025-01-05T12:00:00Z')).plans[0];
  expect(run(null)).toMatchObject({simulatedCostMinor:null,pacingVarianceMinor:null,flights:[{placements:[{pacingVarianceMinor:null}]}]});
  expect(run(0)).toMatchObject({simulatedCostMinor:0,pacingVarianceMinor:-5000});
 });
 it('keeps older plans readable and reports absent results separately from zero',()=>{
  expect(mediaBreakdown([plan],new Date('2024-12-30T12:00:00Z')).plans[0]).toMatchObject({
   expectedToDateMinor:0,simulatedCostPerKpiMinor:null,pacingVarianceMinor:null,flights:[],
  });
 });
 it('counts an empty flight as 0 modelled instead of nulling the whole tactic',()=>{
  const empty={label:'Reserve',startDate:plan.startDate,endDate:plan.endDate,budgetMinor:1000,placements:[]};
  const r=mediaBreakdown([{...plan,mediaFlights:[flight,empty]}],new Date('2025-01-05T12:00:00Z')).plans[0]!;
  expect(r.flights[1]!.simulatedCostMinor).toBe(0);
  expect(r.simulatedCostMinor).toBe(4500);
  expect(r.pacingVarianceMinor).not.toBeNull();
  expect(mediaBreakdown([{...plan,mediaFlights:[]}]).plans[0]!.simulatedCostMinor).toBeNull();
 });
});
