import {describe,expect,it} from 'vitest';
import {approvedConversion,approvedCurrencyRows,exchangeDate,exchangeNumerator,exchangeRateText} from './plan-exchange-rate.js';

describe('manual planning exchange-rate evidence',()=>{
 it('parses exact rates and rounds half a minor unit up',()=>{
  const rateNumerator=exchangeNumerator('1.005');
  expect(exchangeRateText(rateNumerator)).toBe('1.005');
  const rates=[{id:'approved-rate',fromCurrency:'USD',effectiveOn:new Date('2026-01-01'),sourceReference:'Internal treasury sheet',rateNumerator}];
  const rows=approvedCurrencyRows([{currency:'USD',minor:100},{currency:'EUR',minor:20}]);
  expect(approvedConversion(rows,'EUR',rates)).toMatchObject({complete:true,totalMinor:121,rows:[
   {currency:'USD',convertedMinor:101,rateId:'approved-rate',rateDate:'2026-01-01'},
   {currency:'EUR',convertedMinor:20},
  ]});
 });

 it('rejects caller rate overrides and leaves an unsupported pair missing',()=>{
  expect(()=>approvedCurrencyRows([{currency:'USD',minor:100,rate:'2'}])).toThrow('unexpected fields');
  expect(approvedConversion(approvedCurrencyRows([{currency:'USD',minor:100}]),'EUR',[]))
   .toMatchObject({complete:false,totalMinor:null,rows:[{convertedMinor:null}]});
 });

 it('rejects out-of-bounds ratios and invalid or future dates',()=>{
  for(const rate of ['0','1000000.00000001','0.000000001','1e3'])expect(()=>exchangeNumerator(rate)).toThrow();
  const now=new Date('2026-07-01T00:00:00Z');
  expect(()=>exchangeDate('2026-07-02',now)).toThrow('current or past');
  expect(()=>exchangeDate('2026-02-30',now)).toThrow('current or past');
 });
});
