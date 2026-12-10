import {expect,it} from 'vitest';
import {parseConversionRows} from './plan-exchange-rate';

it('sends exact currency rows without caller-supplied rates',()=>{
 expect(parseConversionRows('[{"currency":"USD","minor":100}]')).toEqual([{currency:'USD',minor:100}]);
 expect(()=>parseConversionRows('[{"currency":"USD","minor":100,"rate":2}]')).toThrow('Each amount');
 expect(()=>parseConversionRows('[{"currency":"USD","minor":1.5}]')).toThrow('whole number');
});
