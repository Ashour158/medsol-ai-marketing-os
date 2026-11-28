import {describe,expect,it} from 'vitest';
import {addSlaTime,countSlaTime,projectSla,validateSlaPolicy,slaEventCandidates,communityElapsedPolicy,type SlaPolicy,type SlaEvent} from './wf69-sla-clock.js';
const ts=(s:string)=>Date.parse(s);
const hours=(n:number)=>n*3600000;
const event=(type:SlaEvent['type'],at:number,reason='reviewed',id=type):SlaEvent=>({id,at,type,actorId:'operator',reviewRef:'review-1',reason});
const business:SlaPolicy={id:'service',version:2,mode:'BUSINESS',targetMinutes:240,warningMinutes:60,pauseReasons:['WAITING_REQUESTER'],
 calendar:{id:'cairo',version:3,timeZone:'Africa/Cairo',holidays:['2026-11-30'],
 windows:[0,1,2,3,4].flatMap(weekday=>[{weekday,startMinute:540,endMinute:720},{weekday,startMinute:780,endMinute:1020}])}};
const elapsed:SlaPolicy={...communityElapsedPolicy('HIGH'),warningMinutes:60,pauseReasons:['WAITING_REQUESTER']};
describe('WF69 deterministic SLA calculation',()=>{
 it('skips weekend, approved holiday and lunch in Cairo and pins versions',()=>{
  const start=ts('2026-11-26T13:00:00Z'),due=ts('2026-11-29T09:00:00Z');
  expect(addSlaTime(business,start,hours(4))).toBe(due);
  expect(countSlaTime(business,start,due)).toBe(hours(4));
  const onHoliday=ts('2026-11-30T08:00:00Z');
  expect(addSlaTime(business,onHoliday,hours(4))).toBe(ts('2026-12-01T12:00:00Z')); // 9-12, 13-14 local
  const view=projectSla(business,start,[],start);
  expect(view).toMatchObject({state:'RUNNING',policyVersion:2,calendarVersion:3,originalDueAt:due,dueAt:due});
 });
 it('counts exact partial minutes and does not round elapsed safety deadlines',()=>{
  const start=ts('2026-11-29T07:00:30.123Z');
  expect(addSlaTime(business,start,60000)).toBe(start+60000);
  expect(countSlaTime(business,start,start+12345)).toBe(12345);
  expect(addSlaTime(communityElapsedPolicy('URGENT'),start,hours(1))).toBe(start+hours(1));
 });
 it('handles skipped and repeated DST hours as real elapsed working instants',()=>{
  const dst:SlaPolicy={...business,calendar:{id:'dst',version:1,timeZone:'America/New_York',holidays:[],windows:[{weekday:0,startMinute:60,endMinute:240}]}};
  expect(countSlaTime(dst,ts('2026-03-08T05:00:00Z'),ts('2026-03-08T09:00:00Z'))).toBe(hours(2));
  expect(countSlaTime(dst,ts('2026-11-01T04:00:00Z'),ts('2026-11-01T10:00:00Z'))).toBe(hours(4));
 });
 it('pauses and resumes without resetting history or original target',()=>{
  const start=ts('2026-11-29T07:00:00Z');
  const p=event('PAUSE',start+hours(2),'WAITING_REQUESTER');
  const r=event('RESUME',start+hours(5));
  const paused=projectSla(elapsed,start,[p],start+hours(4));
  expect(paused).toMatchObject({state:'PAUSED',elapsedMs:hours(2),pausedMs:hours(2),dueAt:null,originalDueAt:start+hours(4)});
  const resumed=projectSla(elapsed,start,[p,r],start+hours(6));
  expect(resumed).toMatchObject({state:'WARNING',dueAt:start+hours(7),elapsedMs:hours(3),pausedMs:hours(3),originalDueAt:start+hours(4)});
  const breach=projectSla(elapsed,start,[p,r],start+hours(8));
  expect(breach).toMatchObject({state:'BREACHED',breachedAt:start+hours(7),dueAt:start+hours(7)});
  expect(slaEventCandidates('case-1',breach)).toEqual(slaEventCandidates('case-1',projectSla(elapsed,start,[p,r],start+hours(9))));
  expect(slaEventCandidates('case-1',resumed)[0]?.type).toBe('SLA_WARNING');
 });
 it('retains breach after late satisfaction; freezes time on terminal event',()=>{
  const start=ts('2026-11-29T07:00:00Z');
  const view=projectSla(elapsed,start,[event('SATISFY',start+hours(5))],start+hours(8));
  expect(view).toMatchObject({state:'SATISFIED',breachedAt:start+hours(4),elapsedMs:hours(5),terminalAt:start+hours(5)});
  expect(slaEventCandidates('case-1',view)[0]?.type).toBe('SLA_BREACHED');
 });
 it('rejects unsafe policies, event ordering, duplicate IDs, unreviewed pauses and after-breach pauses',()=>{
  const start=ts('2026-11-29T07:00:00Z');
  expect(()=>validateSlaPolicy({...elapsed,warningMinutes:240})).toThrow();
  expect(()=>validateSlaPolicy({...business,calendar:{...business.calendar!,timeZone:'Fake/Zone'}})).toThrow();
  expect(()=>validateSlaPolicy({...business,calendar:{...business.calendar!,holidays:['2026-02-30']}})).toThrow();
  expect(()=>validateSlaPolicy({...business,calendar:{...business.calendar!,windows:[{weekday:0,startMinute:540,endMinute:720},{weekday:0,startMinute:600,endMinute:800}]}})).toThrow();
  expect(()=>projectSla(elapsed,start,[event('PAUSE',start+hours(1),'UNAPPROVED')],start+hours(2))).toThrow();
  expect(()=>projectSla(elapsed,start,[event('PAUSE',start+hours(4),'WAITING_REQUESTER')],start+hours(4))).toThrow();
  expect(()=>projectSla(elapsed,start,[event('RESUME',start+1)],start+2)).toThrow();
  expect(()=>projectSla(elapsed,start,[event('CANCEL',start+1),event('SATISFY',start+2)],start+3)).toThrow();
  expect(()=>projectSla(elapsed,start,[event('PAUSE',start+1,'WAITING_REQUESTER'),event('PAUSE',start+2,'WAITING_REQUESTER')],start+3)).toThrow();
  expect(()=>projectSla(elapsed,start,[],start-1)).toThrow();
  expect(()=>communityElapsedPolicy('UNKNOWN')).toThrow();
 });
});
