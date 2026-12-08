import {describe,expect,it} from 'vitest';
import {currentProfileRevision} from './business-profile.js';
describe('E01 current business-profile revision',()=>{
 const now=new Date('2026-12-08T00:00:00Z'),d=(id:string,status:string,reviewed:string|null,expires:string|null=null)=>({id,status,reviewedAt:reviewed?new Date(reviewed):null,expiresAt:expires?new Date(expires):null});
 it('picks the most recently reviewed live revision',()=>{
  expect(currentProfileRevision([d('a','REVIEWED','2026-11-01'),d('b','REVIEWED','2026-12-01'),d('c','QUARANTINED',null)],now)).toBe('b');
 });
 it('ignores expired, unreviewed and revoked revisions',()=>{
  expect(currentProfileRevision([d('a','REVIEWED','2026-11-01'),d('b','REVIEWED','2026-12-01','2026-12-02'),d('c','REVOKED','2026-12-05')],now)).toBe('a');
  expect(currentProfileRevision([d('c','QUARANTINED',null)],now)).toBeNull();
 });
});
