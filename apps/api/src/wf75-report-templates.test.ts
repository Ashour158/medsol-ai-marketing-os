// Blueprint: WF75 (Part XV C9c report templates)
import {describe,expect,it} from 'vitest';
import {applyTemplate,templateInput,templateTransition,unknownColumns} from './wf75-report-templates.js';
import type {ReportResult} from './report-catalog.js';

const report:ReportResult={reportId:'approvals-sla',title:'Approvals and decision times',organizationId:'o',generatedAt:'x',from:'2026-12-01',to:'2026-12-07',
 columns:[{key:'objectType',label:'Object'},{key:'decision',label:'Decision'},{key:'hours',label:'Hours to decision'}],
 rows:[{objectType:'Campaign',decision:'APPROVED',hours:2}],summary:{requested:1},simulated:false,notes:[],truncated:false,mutatesState:false};
describe('WF75 report templates',()=>{
 it('validates input against the catalog',()=>{
  expect(templateInput({name:'Decisions',sourceReportId:'approvals-sla',columns:['hours','decision']})).toEqual({name:'Decisions',sourceReportId:'approvals-sla',columns:['hours','decision'],kpiIds:[]});
  expect(()=>templateInput({name:'Decisions',sourceReportId:'nope',columns:['a']})).toThrow(/Unknown report/);
  expect(()=>templateInput({name:'Decisions',sourceReportId:'approvals-sla',columns:['a','a']})).toThrow(/duplicates/);
  expect(()=>templateInput({name:'Decisions',sourceReportId:'approvals-sla',columns:[]})).toThrow(/1-30/);
  expect(()=>templateInput({name:'Decisions',sourceReportId:'approvals-sla',columns:['a'],extra:1})).toThrow();
  expect(unknownColumns(['hours','nope'],report.columns)).toEqual(['nope']);
 });
 it('needs a second person to approve',()=>{
  expect(templateTransition({status:'DRAFT',submittedBy:null},'SUBMIT','u1')).toBe('IN_REVIEW');
  expect(()=>templateTransition({status:'IN_REVIEW',submittedBy:'u1'},'APPROVE','u1')).toThrow(/second person/);
  expect(templateTransition({status:'IN_REVIEW',submittedBy:'u1'},'APPROVE','u2')).toBe('APPROVED');
  expect(templateTransition({status:'IN_REVIEW',submittedBy:'u1'},'REJECT','u2')).toBe('DRAFT');
  expect(()=>templateTransition({status:'DRAFT',submittedBy:null},'APPROVE','u2')).toThrow(/in review/);
  expect(()=>templateTransition({status:'RETIRED',submittedBy:null},'RETIRE','u2')).toThrow(/retired/);
 });
 it('keeps chosen columns in order, shows no data honestly and hides KPIs the viewer cannot see',()=>{
  const r=applyTemplate(report,{id:'t1',name:'Decisions',columns:['hours','objectType','gone']},[
   {kpiId:'k1',name:'Lead cost',value:null,status:'NO_DATA',allowed:true},{kpiId:'k2',name:'Spend',value:5,status:'ON_TRACK',allowed:false}]);
  expect(r.columns.map(c=>c.key)).toEqual(['hours','objectType']);
  expect(r.rows).toEqual([{hours:2,objectType:'Campaign'}]);
  expect(r.summary).toEqual({requested:1,'KPI: Lead cost':'No data'});
  expect(r.notes.join(' ')).toMatch(/no longer provides: gone.*1 KPI/);
  expect(r).toMatchObject({templateId:'t1',mutatesState:false});
 });
});
