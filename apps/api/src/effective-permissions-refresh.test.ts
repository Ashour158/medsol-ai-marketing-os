import {describe,expect,it} from 'vitest';
import {fallbackFinePermissions,resolveEffectivePermissions} from './effective-permissions.js';
/** Part XV (R8): a permission refresh never empties the set mid-flight, and a failed refresh fails closed. */
describe('effective permission refresh',()=>{
 const identity={organizationId:'o',userId:'u',email:'a@example.invalid',role:'CMO',subject:'s'};
 const row={id:'u',organizationId:'o',role:'CMO',brandIds:null,tenantRole:null,tenantRoleDefinitionId:null,templateKey:null};
 it('keeps the previous permissions while a refresh is in flight',async()=>{
  await resolveEffectivePermissions({user:{findFirst:async()=>row}} as never,identity);
  const before=fallbackFinePermissions(identity);expect(before).toContain('creative:view');
  let release!:()=>void;const gate=new Promise<void>(r=>{release=r;});
  const refresh=resolveEffectivePermissions({user:{findFirst:async()=>{await gate;return row;}}} as never,identity);
  expect(fallbackFinePermissions(identity)).toEqual(before);
  release();await refresh;
  expect(fallbackFinePermissions(identity)).toEqual(before);
 });
 it('clears permissions when the refresh finds the user changed, disabled or the read fails',async()=>{
  await resolveEffectivePermissions({user:{findFirst:async()=>row}} as never,identity);
  await expect(resolveEffectivePermissions({user:{findFirst:async()=>null}} as never,identity)).rejects.toThrow(/changed or disabled/);
  expect(fallbackFinePermissions(identity)).toEqual([]);
  await resolveEffectivePermissions({user:{findFirst:async()=>row}} as never,identity);
  await expect(resolveEffectivePermissions({user:{findFirst:async()=>{throw new Error('db down');}}} as never,identity)).rejects.toThrow('db down');
  expect(fallbackFinePermissions(identity)).toEqual([]);
 });
});
