import {describe,expect,it} from 'vitest';
import {batchCount,parseObject} from './y2-admin';
describe('Y2 administration helpers',()=>{
 it('counts 100-row batches without dropping the last row',()=>expect(batchCount(101)).toBe(2));
 it('rejects non-object mappings',()=>expect(()=>parseObject('[]')).toThrow('object'));
});
