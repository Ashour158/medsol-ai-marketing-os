import {describe,it,expect,vi} from 'vitest';
import {ConflictException} from '@nestjs/common';
import {isSerializationConflict,withSerializableRetry,withMarketingTenant} from './prisma.service.js';
import {Prisma} from '@prisma/client';

describe('C4 whole-transaction serialization retry',()=>{
 it('retries P2034 and SQLSTATE 40001 only, returning the successful result',async()=>{
  for(const failure of [{code:'P2034'},{code:'40001'},{code:'P2010',meta:{code:'40001'}}]){
   const run=vi.fn().mockRejectedValueOnce(failure).mockResolvedValueOnce('committed');
   expect(await withSerializableRetry(run)).toBe('committed');
   expect(run).toHaveBeenCalledTimes(2);
  }
 });
 it('does not retry unique conflicts, unrelated SQL errors or ambiguous failures',async()=>{
  for(const failure of [{code:'P2002'},{code:'P2010',meta:{code:'23505'}},{code:'P2028'},new Error('ambiguous write outcome'),new ConflictException('version changed')]){
   expect(isSerializationConflict(failure)).toBe(false);
   const run=vi.fn().mockRejectedValue(failure);
   await expect(withSerializableRetry(run)).rejects.toBe(failure);
   expect(run).toHaveBeenCalledTimes(1);
  }
 });
 it('returns a clean 409 after three retries, with no unbounded loop',async()=>{
  const run=vi.fn().mockRejectedValue({code:'P2034'});
  await expect(withSerializableRetry(run)).rejects.toMatchObject({status:409});
  expect(run).toHaveBeenCalledTimes(4);
 });
 it('starts a fresh transaction and reinstalls the tenant scope on retry',async()=>{
  const scopes=[vi.fn(),vi.fn()],work=vi.fn().mockRejectedValueOnce({code:'P2034'}).mockResolvedValueOnce('saved');
  let n=0;
  const $transaction=vi.fn(async(fn:(tx:unknown)=>Promise<unknown>)=>fn({$queryRaw:scopes[n++]!}));
  const result=await withMarketingTenant({$transaction} as any,'tenant-a',work,{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
  expect(result).toBe('saved');expect($transaction).toHaveBeenCalledTimes(2);
  for(const q of scopes)expect(q).toHaveBeenCalledWith(expect.anything(),'tenant-a');
 });
});
