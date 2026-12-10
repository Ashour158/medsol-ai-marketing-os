import {describe,it,expect} from 'vitest';
import {metricValue,sampleValue,selectedLines,splitLines} from './y5-intelligence';
describe('Y5 display logic',()=>{
 it('does not turn missing evidence into zero',()=>{
  expect(metricValue(null)).toBe('Missing data');
  expect(metricValue('0')).toBe('0');
  expect(sampleValue(null)).toBe('Insufficient history');
 });
 it('submits only selected source lines',()=>{
  expect(selectedLines([{line:1,field:'name',value:'a',source:'a'}],[1,9])).toEqual([1]);
  expect(splitLines('one\n\n two')).toEqual(['one','two']);
 });
});
