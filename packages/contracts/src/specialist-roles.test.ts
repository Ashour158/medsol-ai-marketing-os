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

import {ROLE_DEFAULT_PINS,WORKSPACE_TABS,visibleTabs} from './workspace-tabs.js';
describe('role default pins (Part XVIII.4)',()=>{
 const ids=new Set(WORKSPACE_TABS.map(t=>t.id));
 it('only pin real tabs, at most 8 per role, and every role key is a real template',()=>{
  for(const [k,pins] of Object.entries(ROLE_DEFAULT_PINS)){
   expect(ROLE_TEMPLATES.some(r=>r.key===k),k).toBe(true);
   expect(pins.length).toBeLessThanOrEqual(8);
   for(const p of pins)expect(ids.has(p),k+' '+p).toBe(true);
  }
 });
 it('pins reach the role holder first, never beyond their permissions, and the org layout wins',()=>{
  const t=ROLE_TEMPLATES.find(r=>r.key==='media-buyer')!;
  const tabs=visibleTabs(t.permissions,undefined,'media-buyer');
  expect(tabs.filter(x=>x.pinned).map(x=>x.id).every(id=>ROLE_DEFAULT_PINS['media-buyer']!.includes(id))).toBe(true);
  expect(tabs.some(x=>x.pinned)).toBe(true);
  expect(tabs.find(x=>x.id==='ads')?.pinned).toBe(true);
  const org=visibleTabs(t.permissions,{version:1,entries:[],rolePins:{'media-buyer':['reports']}},'media-buyer').filter(x=>x.pinned).map(x=>x.id);
  expect(org).toEqual(['reports']);
 });
});
