import {describe,it,expect} from 'vitest';
import {y3Label,utcValue,moneyLabel,scenarioRows} from './y3-depth';
describe('Y3 operator input',()=>{
 it('shows human labels and explicit minor currency units',()=>{
  expect(y3Label('DELIVERY_ACCEPTED')).toBe('delivery accepted');
  expect(moneyLabel(10,'EGP')).toBe('10 EGP minor units');
 });
 it('converts dates and parses proposed allocation rows',()=>{
  expect(utcValue('2026-01-01T00:00:00Z')).toBe('2026-01-01T00:00:00.000Z');
  expect(scenarioRows('[{"planLineId":"a","expectedVersion":1,"amountMinor":10}]')).toHaveLength(1);
 });
});
