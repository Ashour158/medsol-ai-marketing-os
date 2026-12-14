import {describe,it,expect} from 'vitest';
import {label,split,dayStart,money,toMinor} from './x2-events-field';
describe('X2 workspace formatting',()=>{
 it('keeps consent and manual status labels explicit',()=>{expect(label('READY_FOR_OWNER')).toContain('not sent');expect(label('CHECKED_IN')).toBe('Checked in');expect(split('a, b\nc')).toEqual(['a','b','c']);expect(dayStart('2026-11-29')).toBe('2026-11-29T00:00:00.000Z');expect(money(100,'USD')).toBe('USD 1.00');});
});
describe('G1-026 major units to minor units',()=>{
 it('converts what a person types using the currency decimals',()=>{
  expect(toMinor(100,'EGP')).toBe(10000);
  expect(toMinor(12.34,'USD')).toBe(1234);
  expect(toMinor(1500,'JPY')).toBe(1500);
  expect(toMinor(1,'KWD')).toBe(1000);
 });
});
