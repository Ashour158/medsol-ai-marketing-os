import {describe,it,expect,vi} from 'vitest';
import {DashboardService,dashboardFilters,approvalAge,modelRunsSimulated} from './dashboard.service.js';
import {parseLayout,validateWidgets} from './dashboard-widgets.js';
import {modelUsageEstimateMicros} from './reporting.service.js';
import {resolveEffectivePermissions} from './effective-permissions.js';
const widget={id:'w',source:'executive',field:'runs',type:'bar',title:'Runs'};
describe('C2 dashboard boundary',()=>{
 it('validates filters, periods and age boundaries',()=>{expect(dashboardFilters({from:'2026-01-01',to:'2026-01-30',countries:'EG',industries:'LIFE_SCIENCES'}).countries).toEqual(['EG']);for(const q of [{from:'2026-02-30'},{brandId:'../a'},{countries:'Egypt'},{industries:'UNKNOWN'},{from:'2020-01-01',to:'2026-01-01'}])expect(()=>dashboardFilters(q)).toThrow();expect([23,24,72,73].map(approvalAge)).toEqual(['Under 24h','1–3 days','1–3 days','Over 3 days']);});
 it('rejects arbitrary widgets and validates expected version',()=>{expect(validateWidgets([widget])).toEqual([widget]);expect(()=>validateWidgets([widget,widget])).toThrow();expect(()=>validateWidgets([{...widget,field:'credentials'}])).toThrow();expect(()=>parseLayout({dashboardId:'executive',expectedVersion:-1,widgets:[]})).toThrow();});
 it('preserves estimate and released capacity semantics',()=>{expect(modelUsageEstimateMicros({status:'RELEASED',actualMicros:null,reservedMicros:1000n})).toBe(0);expect(modelUsageEstimateMicros({status:'SETTLED',actualMicros:2500n,reservedMicros:5000n})).toBe(2500);});
 it('empty tenant executive labels simulated publications and denies viewer cost',async()=>{
 const actor={organizationId:'t',userId:'u',email:'u@example.invalid',subject:'s',role:'VIEWER'};
 const tx:any={$queryRaw:vi.fn(),user:{findFirst:vi.fn().mockResolvedValue({id:'u',organizationId:'t',role:'VIEWER',brandIds:null,tenantRoleDefinitionId:null,templateKey:null,tenantRole:null})},approval:{count:vi.fn().mockResolvedValue(0)},campaignPublication:{groupBy:vi.fn().mockResolvedValue([])},brainRun:{groupBy:vi.fn().mockResolvedValue([])},notification:{count:vi.fn().mockResolvedValue(0)}};
 await resolveEffectivePermissions(tx,actor);
 const svc=new DashboardService({$transaction:async(fn:any)=>fn(tx)} as any,{build:vi.fn().mockResolvedValue({summary:{campaigns:0},truncated:false})} as any,{snapshot:vi.fn().mockResolvedValue({incidentCoverage:{total:0}})} as any);
 const r=await svc.read(actor,'executive');expect(r.widgets.publications).toMatchObject({simulated:true,value:[]});expect(r.widgets.approvals?.value).toEqual({pending:0,overdue:0});expect(r.widgets.cost).toBeUndefined();await expect(svc.read(actor,'ai-usage')).rejects.toThrow('budget:view');await expect(svc.save(actor,{dashboardId:'executive',expectedVersion:0,widgets:[widget]},true)).rejects.toThrow('dashboard:manage');
 });
 it('labels brain-run and agent-run widgets simulated unless a real model provider is enabled',async()=>{
  expect(modelRunsSimulated({})).toBe(true);
  expect(modelRunsSimulated({MARKETING_AI_REASONING_ENABLED:'true',MARKETING_MODEL_PROVIDER:'simulation'})).toBe(true);
  expect(modelRunsSimulated({MARKETING_AI_REASONING_ENABLED:'false',MARKETING_MODEL_PROVIDER:'openai'})).toBe(true);
  expect(modelRunsSimulated({MARKETING_AI_REASONING_ENABLED:'true',MARKETING_MODEL_PROVIDER:'openai'})).toBe(false);
  const actor={organizationId:'t',userId:'u',email:'u@example.invalid',subject:'s',role:'ADMIN'};
  const tx:any={$queryRaw:vi.fn(),user:{findFirst:vi.fn().mockResolvedValue({id:'u',organizationId:'t',role:'ADMIN',brandIds:null,tenantRoleDefinitionId:null,templateKey:null,tenantRole:null})},
   approval:{count:vi.fn().mockResolvedValue(0)},campaignPublication:{groupBy:vi.fn().mockResolvedValue([])},brainRun:{groupBy:vi.fn().mockResolvedValue([{status:'COMPLETED',_count:{_all:2}}])},
   notification:{count:vi.fn().mockResolvedValue(0)},modelUsage:{findMany:vi.fn().mockResolvedValue([])},agentExecution:{groupBy:vi.fn().mockResolvedValue([{agentId:'a',status:'COMPLETED',_count:{_all:1}}])}};
  await resolveEffectivePermissions(tx,actor);
  const svc=new DashboardService({$transaction:async(fn:any)=>fn(tx)} as any,{build:vi.fn().mockResolvedValue({summary:{estimatedUsd:0,verifiedBilledUsd:0},rows:[],truncated:false})} as any,{snapshot:vi.fn().mockResolvedValue({incidentCoverage:{total:0}})} as any);
  svc.env={};
  expect((await svc.read(actor,'executive')).widgets.runs).toMatchObject({simulated:true});
  expect((await svc.read(actor,'ai-usage')).widgets.runs).toMatchObject({simulated:true});
  svc.env={MARKETING_AI_REASONING_ENABLED:'true',MARKETING_MODEL_PROVIDER:'openai'};
  expect((await svc.read(actor,'executive')).widgets.runs?.simulated).toBeUndefined();
 });
});
