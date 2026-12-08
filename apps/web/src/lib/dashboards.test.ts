import {describe,it,expect} from 'vitest';
import {DASHBOARD_VIEWS,approvalHealthPercent,chartRows,executiveSnapshot,phaseFunnel,reorder,scale,smoothLinePath,sortRows,utilizationBands,validLayout} from './dashboards';

describe('dashboard presentation',()=>{
 it('handles empty and nonfinite series',()=>{
  expect(scale([])).toEqual([]);
  expect(scale([0,10,20,NaN])).toEqual([0,.5,1,0]);
  expect(chartRows([{status:'A',count:3}])).toEqual([{label:'A',value:3}]);
 });
 it('reorders without mutation and sorts numeric rows',()=>{
  const a=['a','b'];
  expect(reorder(a,1,-1)).toEqual(['b','a']);
  expect(a).toEqual(['a','b']);
  expect(sortRows([{x:10},{x:2}],'x')).toEqual([{x:2},{x:10}]);
 });
 it('rejects duplicate or invented widgets',()=>{
  const w={id:'a',source:'executive',field:'runs',type:'bar',title:'Runs'};
  expect(validLayout([w],[w])).toBe(true);
  expect(validLayout([{...w,size:'wide'}],[w])).toBe(true);
  expect(validLayout([w,w],[w])).toBe(false);
  expect(validLayout([{...w,field:'secret'}],[w])).toBe(false);
 });
 it('distinguishes zero from unavailable in the executive summary',()=>{
  const widget=(value:unknown)=>({source:'fixture',value});
  expect(executiveSnapshot({
   campaigns:widget([{status:'LIVE',count:2},{status:'PLANNING',count:3}]),
   approvals:widget({pending:4,overdue:0}),notifications:widget({unread:7}),
  })).toEqual({campaigns:5,pending:4,overdue:0,incidents:null,notifications:7});
 });
 it('exposes all 8 required dashboards and computes funnel, approval health, budget bands, and smooth paths',()=>{
  expect(DASHBOARD_VIEWS.map(v=>v.id)).toEqual(['executive','campaigns','approvals','budget','workload','ai-usage','channels','custom-kpis']);
  expect(phaseFunnel([{status:'DRAFT'},{status:'IN_PRODUCTION'},{status:'APPROVAL_PENDING'},{status:'LIVE'},{status:'LEARNED'}]))
   .toEqual([{label:'Proposed',value:1},{label:'Production',value:1},{label:'In review',value:1},{label:'Live',value:1},{label:'Learned',value:1}]);
  expect(approvalHealthPercent(null,0)).toBeNull();
  expect(approvalHealthPercent(0,0)).toBe(100);
  expect(approvalHealthPercent(10,2)).toBe(80);
  expect(utilizationBands(92000,50000,100000)).toEqual({spentPct:50,committedExtraPct:42,totalPct:92,overThreshold:true});
  expect(utilizationBands(10,5,0).overThreshold).toBe(false);
  expect(smoothLinePath([])).toBe('');
  expect(smoothLinePath([[0,10],[20,30]])).toContain('C 10.0 10.0');
 });
});
