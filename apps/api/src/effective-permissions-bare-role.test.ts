import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {afterEach,describe,expect,it} from 'vitest';
import {fallbackFinePermissions,holdsFine} from './effective-permissions.js';

/** R5c/E35: the projection obeys MARKETING_REQUIRE_TENANT_ROLE at every exit. A caller that cannot
 * name a tenant role is refused when the switch is on, and nothing is projected from a bare role. */
const on=()=>{process.env.MARKETING_REQUIRE_TENANT_ROLE='true';};
const off=()=>{delete process.env.MARKETING_REQUIRE_TENANT_ROLE;};
const legacy=(id:string,role:string)=>({id,organizationId:'o',role,brandIds:null,
 tenantRole:null,tenantRoleDefinitionId:null,templateKey:null});
afterEach(off);

/** The body of one exported function, so a source assertion can be scoped to it. */
function bodyOf(name:string){
 // This package compiles to CommonJS, where import.meta does not exist, so the source is located from
 // the package root vitest runs in rather than from this module's own URL. The assertions are unchanged.
 const source=readFileSync(resolve(process.cwd(),'src/effective-permissions.ts'),'utf8');
 const start=source.indexOf('export function '+name);
 expect(start).toBeGreaterThan(-1);
 const open=source.indexOf('{',source.indexOf(')',start));
 let depth=0;
 for(let i=open;i<source.length;i++){
  if(source[i]==='{')depth++;
  else if(source[i]==='}'&&--depth===0)return source.slice(open,i+1);
 }
 throw new Error('unterminated '+name);
}

describe('unassigned tenant role under MARKETING_REQUIRE_TENANT_ROLE',()=>{
 it('refuses every shape that cannot name a tenant role',()=>{
  on();
  expect(holdsFine({role:'ADMIN'},'approvals:decide')).toBe(false);
  expect(holdsFine({role:'ADMIN'},'email:release')).toBe(false);
  expect(fallbackFinePermissions({role:'VIEWER'})).toEqual([]);
  expect(holdsFine(legacy('u-admin','ADMIN'),'approvals:decide')).toBe(false);
  expect(holdsFine(legacy('u-cmo','CMO'),'approvals:decide')).toBe(false);
 });
 it('keeps an assigned tenant role and a template assignment',()=>{
  on();
  const assigned={id:'u-role',role:'CMO',tenantRoleDefinitionId:'r1',templateKey:null,
   tenantRole:{status:'ACTIVE',permissions:['campaign:view','approvals:decide']}};
  expect(fallbackFinePermissions(assigned)).toEqual(['campaign:view','approvals:decide']);
  expect(holdsFine(assigned,'approvals:decide')).toBe(true);
  const template={id:'u-tpl',role:'CMO',tenantRole:null,tenantRoleDefinitionId:null,
   templateKey:'marketing-manager'};
  expect(holdsFine(template,'campaign:edit')).toBe(true);
 });
 it('is inert while the switch is off',()=>{
  off();
  expect(holdsFine({role:'ADMIN'},'approvals:decide')).toBe(true);
  expect(holdsFine(legacy('u-cmo','CMO'),'approvals:decide')).toBe(true);
 });
 it('keeps every role name and role comparison out of the switch predicate',()=>{
  // Scoped to the predicate's own body, not the file: effective-permissions.ts legitimately names
  // ADMIN and SUPER_ADMIN at line 39 and a role inside projectFinePermissions. A carve-out added
  // back to the predicate has to delete this assertion, which is the point of it.
  const body=bodyOf('unassignedRoleRefused');
  expect(body).not.toMatch(/SUPER_ADMIN|ADMIN|CMO|MARKETING_DIRECTOR|MARKETING_MANAGER|MARKETING_SPECIALIST|VIEWER|ANALYST/);
  expect(body).not.toMatch(/\.role|toUpperCase/);
  expect(body).toContain("process.env.MARKETING_REQUIRE_TENANT_ROLE==='true'");
 });
});
