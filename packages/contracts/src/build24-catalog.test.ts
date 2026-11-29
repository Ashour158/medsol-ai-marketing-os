import {describe,expect,it} from 'vitest';
import {PERMISSION_CATALOG,ROLE_TEMPLATES,validateRolePermissions,isPermissionId} from './access-catalog.js';
import {WORKSPACE_TABS,validateTabLayout,defaultTabLayout} from './workspace-tabs.js';

const NEW_TABS=['support','company','goals','events','field','engagements','brand','collateral','media','ugc','compliance',
 'ads','web','leads','trends','workforce','configuration','quality',
 'localization','templates', // + Close-out K8 tabs for Y1
 'blueprints', // + Close-out K9
 'motion']; // + Close-out M1
describe('Build-24 shared catalog (blueprint v2.3–v2.5 modules)',()=>{
 it('registers every new workspace tab once, with a catalog permission',()=>{
  const ids=WORKSPACE_TABS.map(t=>t.id);
  expect(new Set(ids).size).toBe(ids.length);
  for(const id of NEW_TABS){
   const tab=WORKSPACE_TABS.find(t=>t.id===id);
   expect(tab,id).toBeDefined();
   expect(isPermissionId(tab!.requiredPermission)).toBe(true);
   expect(tab!.locked).toBeUndefined();
  }
  expect(validateTabLayout(defaultTabLayout()).ok).toBe(true);
 });
 it('keeps every role template valid and leaves configuration, support triage and company setup to admins',()=>{
  for(const t of ROLE_TEMPLATES)expect(validateRolePermissions(t.permissions),t.key).toMatchObject({ok:true});
  for(const p of ['config:manage','support:manage','company:manage','compliance:manage'])
   expect(PERMISSION_CATALOG.find(x=>x.id===p)!.reauthToGrant).toBe(true);
  const nonAdmin=ROLE_TEMPLATES.filter(t=>t.key!=='org-admin');
  for(const t of nonAdmin)for(const p of ['config:manage','support:manage','company:manage'])expect(t.permissions,t.key).not.toContain(p);
  expect(ROLE_TEMPLATES.find(t=>t.key==='viewer')!.permissions.every(p=>p.endsWith(':view'))).toBe(true);
 });
 it('never maps a new module permission to a coarse permission broader than its risk',()=>{
  for(const p of PERMISSION_CATALOG.filter(x=>x.id.endsWith(':view')))
   expect(['READ_PORTFOLIO','READ_APPROVALS','READ_AUDIT','READ_TENANCY']).toContain(p.legacy);
 });
});
import {validateAgentHooks,type AgentHook} from './agent-hooks.js';
describe('Build-24 agent hook contract',()=>{
 const ok:AgentHook={id:'x1-weekly-plan-proposal',blueprintIds:['E38','WF42'],agentId:'MKT-OPS-001',brainIds:['B01','B04'],
  trigger:'WEEKLY',reviewPermission:'budget:view',description:'Proposes next week’s plan from open tasks and budget.',mode:'ADVISORY'};
 it('accepts a valid advisory hook and rejects unsafe or unregistered ones',()=>{
  expect(validateAgentHooks([ok],isPermissionId)).toHaveLength(1);
  for(const bad of [{...ok,agentId:'MKT-NEW-001'},{...ok,blueprintIds:['WF99']},{...ok,mode:'AUTONOMOUS'},{...ok,trigger:'EVENT'},
   {...ok,reviewPermission:'nope:view'},{...ok,brainIds:['B11']}] as unknown as AgentHook[])
   expect(()=>validateAgentHooks([bad],isPermissionId)).toThrow('Invalid agent hooks');
  expect(()=>validateAgentHooks([ok,ok],isPermissionId)).toThrow('duplicate');
 });
});
describe('approvals:decide (generic assigned/governed reviewer capability)',()=>{
 it('exists, is HIGH risk on DECIDE_APPROVAL, and is held by directors, claims reviewers and admins only',()=>{
  expect(PERMISSION_CATALOG.find(p=>p.id==='approvals:decide')).toMatchObject({legacy:'DECIDE_APPROVAL',risk:'HIGH',reauthToGrant:true});
  const holders=ROLE_TEMPLATES.filter(t=>t.permissions.includes('approvals:decide')).map(t=>t.key).sort();
  expect(holders).toEqual(['claims-reviewer','marketing-director','org-admin']);
 });
});

