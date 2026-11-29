import {describe,expect,it} from 'vitest';
import {isSerializationFailure,withSerializableRetry} from './prisma.service.js';
describe('withSerializableRetry (C4 finding 1)',()=>{
 it('retries only serialization failures and deadlocks, up to the attempt limit',async()=>{
  let n=0;
  await expect(withSerializableRetry(async()=>{if(++n<2)throw Object.assign(new Error('x'),{code:'P2034'});return 'ok';},3,1)).resolves.toBe('ok');
  expect(n).toBe(2);
  n=0;
  await expect(withSerializableRetry(async()=>{n++;throw Object.assign(new Error('Transaction failed due to a write conflict or a deadlock'),{code:'P2034'});},3,1)).rejects.toThrow('write conflict');
  expect(n).toBe(3);
  n=0;
  await expect(withSerializableRetry(async()=>{n++;throw new Error('Marketing permission denied: x');},3,1)).rejects.toThrow('permission');
  expect(n).toBe(1);
  expect(isSerializationFailure({code:'P2010',meta:{code:'40001'}})).toBe(true);
  expect(isSerializationFailure({code:'P2010',meta:{code:'40P01'}})).toBe(true);
  expect(isSerializationFailure({code:'P2002'})).toBe(false);
  expect(isSerializationFailure(null)).toBe(false);
 });
 it('retries up to six attempts by default before giving up',async()=>{
  let n=0;
  await expect(withSerializableRetry(async()=>{if(++n<6)throw Object.assign(new Error('x'),{code:'P2034'});return 'ok';},undefined,1)).resolves.toBe('ok');
  expect(n).toBe(6);
  n=0;
  await expect(withSerializableRetry(async()=>{n++;throw Object.assign(new Error('x'),{code:'P2034'});},undefined,1)).rejects.toThrow('x');
  expect(n).toBe(6);
 });
});
