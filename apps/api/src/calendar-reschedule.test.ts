import {describe,expect,it} from 'vitest';
import {parseRescheduleTime,shiftedWindow} from './calendar-reschedule.js';
describe('Close-out round 2 E07 reschedule rules',()=>{
 it('keeps the approval window length after the new time',()=>{
  expect(shiftedWindow({scheduledAt:'2026-12-10T09:00:00.000Z',expiresAt:'2026-12-11T09:00:00.000Z'},new Date('2026-12-12T15:00:00.000Z')))
   .toEqual({scheduledAt:'2026-12-12T15:00:00.000Z',expiresAt:'2026-12-13T15:00:00.000Z'});
 });
 it('needs an exact future time on a 15-minute boundary',()=>{
  const now=new Date('2026-12-01T00:00:00.000Z');
  expect(parseRescheduleTime('2026-12-02T10:15:00.000Z',now).toISOString()).toBe('2026-12-02T10:15:00.000Z');
  expect(()=>parseRescheduleTime('2026-12-02T10:16:00.000Z',now)).toThrow('15-minute');
  expect(()=>parseRescheduleTime('2026-12-01T00:00:00.000Z',now)).toThrow('five minutes');
  expect(()=>parseRescheduleTime('tomorrow',now)).toThrow('exact UTC');
 });
});
