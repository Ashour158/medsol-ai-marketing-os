import {describe,expect,it} from 'vitest';
import {marketWatchRows} from './wf21-market-watch-report.js';
import {REPORT_CATALOG} from './report-catalog.js';
describe('Part XV WF21 market-watch report',()=>{
 it('shapes evaluations and keeps missing data null, never zero',()=>{
  const at=new Date('2026-12-01T00:00:00Z');
  expect(marketWatchRows([{topic:'GLP-1',sector:'pharma',status:'ACTIVE',lastEvaluatedAt:at,lastEvaluation:{status:'EVIDENCE_CHANGED',evidenceCount:4,addedCount:1,removedCount:0,distinctSourceHosts:2,freshness:'FRESH'}},
   {topic:'x',sector:'y',status:'PAUSED',lastEvaluatedAt:null,lastEvaluation:null}])).toEqual([
   {topic:'GLP-1',sector:'pharma',watch:'ACTIVE',result:'EVIDENCE_CHANGED',evidence:4,added:1,removed:0,sources:2,freshness:'FRESH',evaluatedAt:at.toISOString()},
   {topic:'x',sector:'y',watch:'PAUSED',result:'NOT_EVALUATED',evidence:null,added:null,removed:null,sources:null,freshness:null,evaluatedAt:null}]);
 });
 it('is catalogued as a real internal report behind audit:view',()=>{
  const d=REPORT_CATALOG.find(r=>r.id==='market-watches')!;
  expect(d).toMatchObject({permission:'audit:view',simulated:false});expect(d.description).toMatch(/Not independently verified/);
 });
});
