import {describe,expect,it} from 'vitest';
import {ROLE_TEMPLATES,validateRolePermissions} from './access-catalog.js';
describe('specialist role templates (Part XVIII.7)',()=>{
 const keys=['media-buyer','social-manager','community-manager','event-planner'];
 it('exist and validate',()=>{
  for(const k of keys){const t=ROLE_TEMPLATES.find(r=>r.key===k);expect(t,k).toBeTruthy();expect(validateRolePermissions(t!.permissions).errors,k).toEqual([]);}
 });
 it('are makers only: no approval, release or launch power',()=>{
  const banned=['approvals:decide','campaign:approve','creative:approve','claims:review','email:release','ads:launch','budget:manage','users:manage','settings:manage'];
  for(const k of keys){const t=ROLE_TEMPLATES.find(r=>r.key===k)!;for(const b of banned)expect(t.permissions,k+' '+b).not.toContain(b);}
 });
 it('keep earlier template positions stable',()=>{
  expect(ROLE_TEMPLATES[2]!.key).toBe('marketing-manager');
  expect(ROLE_TEMPLATES.slice(-4).map(t=>t.key)).toEqual(keys);
 });
});
