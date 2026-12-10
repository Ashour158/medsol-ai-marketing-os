import {describe,expect,it} from 'vitest';
import {formatInZone,zonedLocalToUtc} from './x2-events-field';
describe('R6b event times use the event zone, not the browser zone',()=>{
 it('converts Cairo, New York and London wall-clock times to the right instants, across daylight saving',()=>{
  expect(zonedLocalToUtc('2026-12-10T10:00','Africa/Cairo')).toBe('2026-12-10T08:00:00.000Z');
  expect(zonedLocalToUtc('2026-07-10T10:00','America/New_York')).toBe('2026-07-10T14:00:00.000Z');
  expect(zonedLocalToUtc('2026-12-10T10:00','America/New_York')).toBe('2026-12-10T15:00:00.000Z');
  expect(zonedLocalToUtc('2026-03-29T12:00','Europe/London')).toBe('2026-03-29T11:00:00.000Z');
  expect(()=>zonedLocalToUtc('2026-12-10T10:00','Mars/Base')).toThrow();
  expect(()=>zonedLocalToUtc('tomorrow','Africa/Cairo')).toThrow();
 });
 it('shows the stored instant in the event zone',()=>{
  expect(formatInZone('2026-12-10T08:00:00.000Z','Africa/Cairo','en-GB')).toContain('10:00');
 });
});
