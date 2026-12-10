import {describe,expect,it} from 'vitest';
import {batchCount,importPreviewPath,offboardingLabel,parseObject} from './y2-admin';
describe('Y2 administration helpers',()=>{
 it('counts 100-row batches without dropping the last row',()=>expect(batchCount(101)).toBe(2));
 it('rejects non-object mappings',()=>expect(()=>parseObject('[]')).toThrow('object'));
});

it('gives handoff and cancellation records clear labels',()=>{
 expect(offboardingLabel('READY_FOR_HANDOFF')).toBe('Ready for internal handoff');
 expect(offboardingLabel('CANCELLED')).toBe('Cancelled');
});

it('addresses the last batch of a 10,000-row import',()=>{
 expect(batchCount(10000)).toBe(100);
 expect(importPreviewPath('import-id',99)).toBe('admin/imports/import-id/preview?batch=99');
});
