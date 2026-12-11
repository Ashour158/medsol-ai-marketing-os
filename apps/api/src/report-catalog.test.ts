import {describe,expect,it} from 'vitest';
import {BadRequestException} from '@nestjs/common';
import {REPORT_CATALOG,parseReportParams,reportCsv,reportDefinition,nextRunAt,scheduledPeriod,type ReportResult} from './report-catalog.js';
import {fallbackFinePermissions,resolveEffectivePermissions} from './effective-permissions.js';

describe('K2 report catalog',()=>{
 it('validates periods and filters per report',()=>{
  const now=new Date('2026-11-28T10:00:00Z');
  expect(parseReportParams(reportDefinition('approvals-sla'),{},now)).toEqual({from:'2026-10-30',to:'2026-11-28'});
  expect(()=>parseReportParams(reportDefinition('audit-activity'),{from:'2026-01-01',to:'2026-11-28'})).toThrow(BadRequestException);
  expect(()=>parseReportParams(reportDefinition('approvals-sla'),{from:'2026-02-30',to:'2026-03-01'})).toThrow('YYYY-MM-DD');
  expect(()=>parseReportParams(reportDefinition('approvals-sla'),{from:'2026-03-02',to:'2026-03-01'})).toThrow('period');
  expect(parseReportParams(reportDefinition('marketing-moments'),{from:'2026-01-01',to:'2026-03-01',countries:'EG,SA',industries:'HEALTHCARE'}).countries).toEqual(['EG','SA']);
  expect(()=>parseReportParams(reportDefinition('marketing-moments'),{countries:'EGY'})).toThrow('filter');
  expect(()=>reportDefinition('nope')).toThrow('Unknown report');
 });
 it('exports injection-safe CSV',()=>{
  const r:ReportResult={reportId:'x',title:'x',organizationId:'o',generatedAt:'',from:'',to:'',columns:[{key:'a',label:'A'}],
   rows:[{a:'=cmd()'},{a:'say "hi"'},{a:null}],summary:{},simulated:false,notes:[],truncated:false,mutatesState:false};
  expect(reportCsv(r)).toBe('"A"\r\n"\'=cmd()"\r\n"say ""hi"""\r\n""\r\n');
  expect(reportCsv({...r,simulated:true}).split('\r\n')[1]).toContain('SIMULATED');
 });
 it('schedules at 07:00 UTC and reports on the previous period',()=>{
  expect(nextRunAt('DAILY',new Date('2026-11-28T06:00:00Z')).toISOString()).toBe('2026-11-28T07:00:00.000Z');
  expect(nextRunAt('DAILY',new Date('2026-11-28T08:00:00Z')).toISOString()).toBe('2026-11-29T07:00:00.000Z');
  expect(nextRunAt('WEEKLY',new Date('2026-11-28T08:00:00Z')).toISOString()).toBe('2026-11-30T07:00:00.000Z');
  expect(nextRunAt('MONTHLY',new Date('2026-11-28T08:00:00Z')).toISOString()).toBe('2026-12-01T07:00:00.000Z');
  expect(scheduledPeriod('DAILY',new Date('2026-12-01T07:00:00Z'))).toEqual({from:'2026-11-30',to:'2026-11-30'});
  expect(scheduledPeriod('WEEKLY',new Date('2026-11-30T07:00:00Z'))).toEqual({from:'2026-11-23',to:'2026-11-29'});
  expect(scheduledPeriod('MONTHLY',new Date('2026-12-01T07:00:00Z'))).toEqual({from:'2026-11-01',to:'2026-11-30'});
 });
 it('fine permissions never exceed legacy permissions',async()=>{
  // Driven through the real resolver with a real user row: the projection refuses a bare role now,
  // so the legacy ceiling has to be reached the way production reaches it.
  const project=async(role:string)=>{
   const identity={organizationId:'o',userId:'u-'+role,email:'a@example.invalid',role,subject:'s-'+role};
   const row={id:identity.userId,organizationId:'o',role,brandIds:null,tenantRole:null,tenantRoleDefinitionId:null,templateKey:null};
   await resolveEffectivePermissions({user:{findFirst:async()=>row}} as never,identity);
   return fallbackFinePermissions(identity);
  };
  expect(await project('VIEWER')).not.toContain('audit:view');
  expect(await project('ADMIN')).toContain('audit:view');
  expect(await project('MARKETING_SPECIALIST')).not.toContain('reports:manage');
  expect(await project('ANALYST')).not.toContain('budget:view'); // ANALYST lacks legacy READ_AUDIT
  expect(REPORT_CATALOG.every(r=>/^[a-z0-9-]{3,64}$/.test(r.id))).toBe(true);
 });
});
