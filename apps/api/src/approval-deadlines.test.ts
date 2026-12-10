import {describe,expect,it} from 'vitest';
import {approvalDeadlineHours,approvalDeadlineStage} from './approval-deadlines.js';
const h=(n:number)=>new Date(Date.UTC(2026,11,7)+n*3_600_000),start=h(0);
describe('WF69 approval deadlines',()=>{
 it('uses defaults of 24 h reminder and 72 h escalation',()=>{
  expect(approvalDeadlineStage(start,h(23),{})).toBe('NONE');
  expect(approvalDeadlineStage(start,h(24),{})).toBe('REMIND');
  expect(approvalDeadlineStage(start,h(72),{})).toBe('ESCALATE');
 });
 it('honours settings, rejects invalid values and keeps escalation after the reminder',()=>{
  expect(approvalDeadlineHours({'approvals.reminderHours':4,'approvals.escalationHours':8})).toEqual({reminder:4,escalation:8});
  expect(approvalDeadlineHours({'approvals.reminderHours':0,'approvals.escalationHours':'x'})).toEqual({reminder:24,escalation:72});
  expect(approvalDeadlineHours({'approvals.reminderHours':48,'approvals.escalationHours':12})).toEqual({reminder:48,escalation:49});
 });
});
