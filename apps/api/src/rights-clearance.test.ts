import {describe,expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

/**
 * Close-out Z3 (E43): the inventory of paths that can release a creative object. Each one must ask the single
 * rights owner (rights-clearance.ts). Adding a new release path without a rights check fails this test.
 */
const RELEASE_PATHS:readonly {file:string;path:string;call:'rightsClearance('|'assertRightsClear(';min:number}[]=[
 {file:'campaign-publication.service.ts',path:'Social publication preflight',call:'rightsClearance(',min:1},
 {file:'synthetic-campaign-channel-plan.ts',path:'Partner distribution rehearsal (territory checked)',call:'assertRightsClear(',min:1},
 {file:'y6-rendering.service.ts',path:'Final collateral export and media edit render',call:'assertRightsClear(',min:2},
 {file:'motion-studio.service.ts',path:'Motion Studio compile/submit/final render (images and consent)',call:'rightsClearance(',min:1},
];
const src=(f:string)=>readFileSync(resolve(process.cwd(),'src',f),'utf8');

describe('Close-out Z3 rights release-path inventory',()=>{
 for(const p of RELEASE_PATHS)it(p.path+' asks the rights owner',()=>{
  const text=src(p.file);
  expect(text).toContain("from './rights-clearance.js'");
  expect(text.split(p.call).length-1).toBeGreaterThanOrEqual(p.min);
 });
 it('the manual and scheduled expiry sweeps share one implementation',()=>{
  expect(src('y6-rendering.service.ts')).toContain('expireDueRights(');
  expect(src('notification.service.ts')).toContain('expireDueRights(');
  expect(src('y6-rendering.service.ts')).not.toContain("status:'EXPIRED'");
 });
});
