import {describe,expect,it} from 'vitest';
import {currencyMinorDigits,minorToMajorString} from './currency.js';
describe('ISO 4217 minor units',()=>{
 it('uses ISO exponents, not the browser table',()=>{
  expect([currencyMinorDigits('JPY'),currencyMinorDigits('EGP'),currencyMinorDigits('KWD'),currencyMinorDigits('IQD'),currencyMinorDigits('HUF'),currencyMinorDigits('CLF')]).toEqual([0,2,3,3,2,4]);
  expect(()=>currencyMinorDigits('usd')).toThrow();
 });
 it('formats minor units exactly in major units',()=>{
  expect(minorToMajorString(12345,'KWD')).toBe('12.345');
  expect(minorToMajorString(500,'JPY')).toBe('500');
  expect(minorToMajorString(-5,'EGP')).toBe('-0.05');
  expect(minorToMajorString(10n**18n,'USD')).toBe('10000000000000000.00');
 });
});
