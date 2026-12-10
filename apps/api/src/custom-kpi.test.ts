import {describe,expect,it} from 'vitest';
import {METRIC_CATALOG,kpiStatus,kpiWindow,parseKpiDefinition} from './custom-kpi.js';
import {isPermissionId} from '@medsol/contracts';

const base={name:'Approvals decided',metricId:'approvals.decided',filters:{},windowDays:30,direction:'INCREASE',target:20};
describe('Close-out K10 custom KPIs (WF75)',()=>{
 it('only offers catalogued metrics with real permissions and labels synthetic sources',()=>{
  expect(new Set(METRIC_CATALOG.map(m=>m.id)).size).toBe(METRIC_CATALOG.length);
  for(const m of METRIC_CATALOG)expect(isPermissionId(m.permission),m.id).toBe(true);
  expect(METRIC_CATALOG.filter(m=>m.source.includes('synthetic')).every(m=>m.simulated)).toBe(true);
 });
 it('validates a definition strictly',()=>{
  expect(parseKpiDefinition(base)).toMatchObject({metricId:'approvals.decided',warnAt:null,description:''});
  expect(()=>parseKpiDefinition({...base,metricId:'sql:select 1'})).toThrow('metricId must be one of');
  expect(()=>parseKpiDefinition({...base,query:'x'})).toThrow('unknown field');
  expect(()=>parseKpiDefinition({...base,filters:{brandId:'b1'}})).toThrow('not available for approvals.decided');
  expect(()=>parseKpiDefinition({...base,metricId:'budget.actual_spend'})).toThrow('needs filters.currency');
  expect(parseKpiDefinition({...base,metricId:'budget.actual_spend',filters:{currency:'EGP'},direction:'DECREASE'}).filters).toEqual({currency:'EGP'});
  expect(()=>parseKpiDefinition({...base,windowDays:400})).toThrow('windowDays');
  expect(()=>parseKpiDefinition({...base,warnAt:25})).toThrow('warnAt must sit before the target');
 });
 it('never turns missing data into zero and grades against the direction',()=>{
  const inc={direction:'INCREASE' as const,target:20,warnAt:15};
  expect(kpiStatus(inc,null)).toBe('NO_DATA');
  expect(kpiStatus(inc,0)).toBe('OFF_TRACK');
  expect(kpiStatus(inc,16)).toBe('AT_RISK');
  expect(kpiStatus(inc,20)).toBe('ON_TRACK');
  const dec={direction:'DECREASE' as const,target:24,warnAt:36};
  expect(kpiStatus(dec,12)).toBe('ON_TRACK');
  expect(kpiStatus(dec,30)).toBe('AT_RISK');
  expect(kpiStatus(dec,40)).toBe('OFF_TRACK');
 });
 it('uses a whole-day rolling window that includes today',()=>{
  const w=kpiWindow(7,new Date('2026-11-29T15:00:00Z'));
  expect(w).toMatchObject({from:'2026-11-23',to:'2026-11-29'});
  expect(w.lt.toISOString()).toBe('2026-11-30T00:00:00.000Z');
 });
});

import {kpiPermissions as wf75Perms,parseKpiDefinition as wf75Parse,ratioValue as wf75Ratio} from './custom-kpi.js';
describe('Part XV WF75 user-authored ratio metrics',()=>{
 const base={name:'Win rate',description:'',metricId:'leads.won',filters:{},windowDays:30,direction:'INCREASE',target:0.2,warnAt:null};
 it('parses a ratio of two catalog metrics and needs both permissions',()=>{
  const d=wf75Parse({...base,per:{metricId:'leads.created',filters:{}}});
  expect(d.per).toEqual({metricId:'leads.created',filters:{}});
  expect(wf75Perms({metricId:'tasks.completed',per:{metricId:'approvals.decided',filters:{}}})).toEqual(['tasks:view','approvals:view']);
  expect(wf75Parse(base)).not.toHaveProperty('per');
 });
 it('refuses unknown, self and cross-currency ratios',()=>{
  expect(()=>wf75Parse({...base,per:{metricId:'nope'}})).toThrow(/per.metricId/);
  expect(()=>wf75Parse({...base,per:{metricId:'leads.won'}})).toThrow(/itself/);
  expect(()=>wf75Parse({...base,metricId:'budget.actual_spend',filters:{currency:'USD'},per:{metricId:'budget.actual_spend',filters:{currency:'EUR'}}})).toThrow(/currencies/);
  expect(()=>wf75Parse({...base,per:{metricId:'leads.created',sql:'x'}})).toThrow(/per:/);
 });
 it('never turns a zero or missing denominator into a number',()=>{
  expect(wf75Ratio(3,0)).toBeNull();expect(wf75Ratio(null,4)).toBeNull();expect(wf75Ratio(1,3)).toBe(0.3333);expect(wf75Ratio(0,5)).toBe(0);
 });
});
