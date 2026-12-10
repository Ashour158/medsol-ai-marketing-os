import {describe,expect,it} from 'vitest';
import {dueBriefDay,parseBriefHour} from './personal-brief-schedule.js';

describe('personal brief scheduling',()=>{
 it('distinguishes an omitted edit from disabling the schedule',()=>{
  expect(parseBriefHour(undefined)).toBeUndefined();
  expect(parseBriefHour(null)).toBeNull();
  expect(parseBriefHour(0)).toBe(0);
  expect(parseBriefHour(23)).toBe(23);
 });

 it.each([-1,24,1.5,'8',true])('rejects an invalid UTC hour %s',value=>{
  expect(()=>parseBriefHour(value)).toThrow('Daily brief hour must be an integer from 0 to 23 UTC');
 });

 it('returns the current UTC date only once the selected hour has begun',()=>{
  expect(dueBriefDay(8,new Date('2026-01-12T07:59:59Z'))).toBeNull();
  expect(dueBriefDay(8,new Date('2026-01-12T08:00:00Z'))).toBe('2026-01-12');
  expect(dueBriefDay(8,new Date('2026-01-13T00:00:00Z'))).toBeNull();
  expect(dueBriefDay(0,new Date('2026-01-13T00:00:00Z'))).toBe('2026-01-13');
  expect(dueBriefDay(null,new Date('2026-01-13T23:59:59Z'))).toBeNull();
 });
});
