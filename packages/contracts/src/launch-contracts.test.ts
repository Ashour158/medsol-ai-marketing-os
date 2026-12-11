import {describe,expect,it} from 'vitest';
import {PERMISSION_CATALOG,ROLE_TEMPLATES,LOCKOUT_GUARD_PERMISSIONS,validateRolePermissions,allows,isPermissionId} from './access-catalog.js';
import {WORKSPACE_TABS,defaultTabLayout,validateTabLayout,visibleTabs} from './workspace-tabs.js';
import {SETTINGS_SCHEMA,validateSetting,defaultSettings,NOTIFICATION_EVENT_TYPES,effectiveChannels,requiredApprovalSteps,openApprovalSteps,type ApprovalRule} from './launch-settings.js';

describe('L1 access catalog',()=>{
 it('has unique module:action permissions and valid role templates',()=>{
  const ids=PERMISSION_CATALOG.map(p=>p.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids.every(id=>/^[a-z-]+:[a-z]+$/.test(id))).toBe(true);
  for(const r of ROLE_TEMPLATES)expect(validateRolePermissions(r.permissions).errors,r.key).toEqual([]);
  expect(LOCKOUT_GUARD_PERMISSIONS.every(isPermissionId)).toBe(true);
 });
 it('only the admin template can manage users, roles and settings; creators cannot approve',()=>{
  const holders=(p:string)=>ROLE_TEMPLATES.filter(r=>r.permissions.includes(p)).map(r=>r.key);
  expect(holders('users:manage')).toEqual(['org-admin']);
  expect(holders('roles:manage')).toEqual(['org-admin']);
  const creator=ROLE_TEMPLATES.find(r=>r.key==='content-creator')!;
  expect(creator.permissions.some(p=>/:(approve|release|review)$/.test(p))).toBe(false);
 });
 it('rejects unknown, duplicate and view-less permissions and flags re-auth',()=>{
  expect(validateRolePermissions(['campaign:fly']).ok).toBe(false);
  expect(validateRolePermissions(['campaign:view','campaign:view']).ok).toBe(false);
  expect(validateRolePermissions(['campaign:approve']).errors).toContain('campaign:approve requires campaign:view');
  expect(validateRolePermissions(['users:view','users:manage']).requiresReauth).toBe(true);
  expect(validateRolePermissions([]).ok).toBe(false);
  expect(allows(['campaign:view'],'campaign:edit')).toBe(false);
 });
});

describe('L2 managed tabs',()=>{
 it('registry is unique and references catalog permissions',()=>{
  const ids=WORKSPACE_TABS.map(t=>t.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(WORKSPACE_TABS.every(t=>isPermissionId(t.requiredPermission))).toBe(true);
 });
 it('shows only permitted, enabled tabs with role pins first',()=>{
  const viewer=ROLE_TEMPLATES.find(r=>r.key==='viewer')!.permissions;
  const tabs=visibleTabs(viewer).map(t=>t.id);
  expect(tabs).toContain('calendar');
  expect(tabs).not.toContain('settings');
  expect(tabs).not.toContain('users');
  const layout={...defaultTabLayout(),entries:defaultTabLayout().entries.map(e=>e.tabId==='calendar'?{...e,enabled:false}:e),rolePins:{viewer:['reports']}};
  const v=visibleTabs(viewer,layout,'viewer');
  expect(v.map(t=>t.id)).not.toContain('calendar');
  expect(v[0]!.id).toBe('reports');
 });
 it('never lets an admin disable locked tabs or reference unknown tabs',()=>{
  const bad={version:1,entries:[{tabId:'settings',enabled:false,order:1}]};
  expect(validateTabLayout(bad).ok).toBe(false);
  expect(validateTabLayout({version:1,entries:[{tabId:'nope',enabled:true,order:1}]}).ok).toBe(false);
  expect(validateTabLayout(defaultTabLayout()).ok).toBe(true);
  const admin=ROLE_TEMPLATES.find(r=>r.key==='org-admin')!.permissions;
  expect(visibleTabs(admin,{version:2,entries:[]}).map(t=>t.id)).toContain('settings');
 });
});

describe('L3 settings, notifications and approval rules',()=>{
 it('validates typed settings and never stores secrets',()=>{
  expect(SETTINGS_SCHEMA.some(s=>/key|token|secret|password/i.test(s.key))).toBe(false);
  expect(validateSetting('org.timezone','Africa/Cairo').ok).toBe(true);
  expect(validateSetting('org.timezone','Mars/Base').ok).toBe(false);
  expect(validateSetting('org.industryPacks',['HEALTHCARE','RETAIL_ECOMMERCE']).ok).toBe(true);
  expect(validateSetting('org.industryPacks',['CRYPTO']).ok).toBe(false);
  expect(validateSetting('ai.monthlyBudgetUsd',-1).ok).toBe(false);
  expect(validateSetting('nope',1).ok).toBe(false);
  expect(defaultSettings('ORGANIZATION')['features.killSwitchExternalEffects']).toBe(true);
 });
 it('cannot mute critical notifications and respects org email switch',()=>{
  expect(new Set(NOTIFICATION_EVENT_TYPES.map(e=>e.type)).size).toBe(NOTIFICATION_EVENT_TYPES.length);
  expect(effectiveChannels('incident.opened',{'incident.opened':[]},true)).toContain('IN_APP');
  expect(effectiveChannels('approval.requested',{},false)).toEqual(['IN_APP']);
  expect(effectiveChannels('approval.requested',{},true)).toEqual(['IN_APP','EMAIL']);
  expect(effectiveChannels('mention',{mention:[]},true)).toEqual([]);
 });
 it('derives approval steps from rules and keeps platform floors',()=>{
  const rules:ApprovalRule[]=[
   {id:'big-budget',name:'Director for budgets over 10k',objectType:'CAMPAIGN',enabled:true,when:{budgetAboveMinor:1_000_000},require:{permission:'campaign:approve',approvals:2,roleKeys:['marketing-director']}},
   {id:'off',name:'disabled',objectType:'CAMPAIGN',enabled:false,when:{},require:{permission:'campaign:approve',approvals:1}}];
  expect(requiredApprovalSteps(rules,{objectType:'CAMPAIGN',risk:'R2',budgetMinor:2_000_000}).map(s=>[s.ruleId,s.approvals])).toEqual([['big-budget',2],['platform-floor',1]]);
  expect(requiredApprovalSteps(rules,{objectType:'CAMPAIGN',risk:'R2',budgetMinor:10}).map(s=>s.ruleId)).toEqual(['platform-floor']);
  expect(requiredApprovalSteps([],{objectType:'CREATIVE',risk:'R1',regulatedClaims:true}).map(s=>s.permission)).toEqual(['claims:review']);
  expect(requiredApprovalSteps([],{objectType:'CREATIVE',risk:'R1'})).toEqual([]);
 });
 it('compares budget thresholds only in the same currency, and applies the rule when currencies differ or are unknown',()=>{
  const rules:ApprovalRule[]=[{id:'big-usd',name:'Large USD budget',objectType:'CAMPAIGN',enabled:true,when:{budgetAboveMinor:1_000_000,budgetCurrency:'USD'},require:{permission:'campaign:approve',approvals:2}}];
  const ids=(ctx:object)=>requiredApprovalSteps(rules,{objectType:'CAMPAIGN',risk:'R2',...ctx}).map(s=>s.ruleId);
  expect(ids({budgetMinor:500_000,budgetCurrency:'USD'})).toEqual(['platform-floor']);
  expect(ids({budgetMinor:2_000_000,budgetCurrency:'USD'})).toEqual(['big-usd','platform-floor']);
  expect(ids({budgetMinor:500_000,budgetCurrency:'EGP'})).toEqual(['big-usd','platform-floor']);
  expect(ids({budgetMinor:500_000})).toEqual(['big-usd','platform-floor']);
 });
 it('orders approval levels: level 2 opens only after every level-1 step has its approvals',()=>{
  const rules:ApprovalRule[]=[
   {id:'manager',name:'Line manager',objectType:'CAMPAIGN',enabled:true,when:{},require:{permission:'campaign:approve',approvals:1,level:1,approver:'LINE_MANAGER'}},
   {id:'director',name:'Director',objectType:'CAMPAIGN',enabled:true,when:{budgetAboveMinor:100},require:{permission:'campaign:approve',approvals:1,level:2}}];
  const steps=requiredApprovalSteps(rules,{objectType:'CAMPAIGN',risk:'R2',budgetMinor:500});
  expect(steps.map(s=>[s.ruleId,s.level,s.approver])).toEqual([['manager',1,'LINE_MANAGER'],['director',2,'PERMISSION'],['platform-floor',undefined,undefined]]);
 expect(openApprovalSteps(steps,()=>0).map(s=>s.ruleId)).toEqual(['manager']);
  expect(openApprovalSteps(steps,id=>id==='manager'?1:0).map(s=>s.ruleId)).toEqual(['director']);
  expect(openApprovalSteps(steps,()=>1)).toEqual([]);
  // Steps without a level (older snapshots, platform floors) are level 1.
  expect(openApprovalSteps([{ruleId:'legacy',name:'x',permission:'campaign:approve',approvals:1,roleKeys:[]}],()=>0).map(s=>s.ruleId)).toEqual(['legacy']);
 });
});

import {legacyRoleTemplate} from './access-catalog.js';
describe('L1 legacy role fallback',()=>{
 it('maps verified legacy roles to least-privilege templates',()=>{
  expect(legacyRoleTemplate('super_admin').key).toBe('org-admin');
  expect(legacyRoleTemplate('CMO').key).toBe('marketing-director');
  expect(legacyRoleTemplate('MARKETING_SPECIALIST').key).toBe('content-creator');
  expect(legacyRoleTemplate('USER').key).toBe('viewer');
  expect(legacyRoleTemplate('unknown').permissions.some(p=>p.endsWith(':manage'))).toBe(false);
 });
});

describe('ads:launch (Part XV, WF92)',()=>{
 it('is a separate HIGH permission held only by administrators and marketing directors',()=>{
  expect(PERMISSION_CATALOG.find(p=>p.id==='ads:launch')).toMatchObject({risk:'HIGH'});
  expect(ROLE_TEMPLATES.filter(t=>t.permissions.includes('ads:launch')).map(t=>t.key).sort()).toEqual(['marketing-director','org-admin']);
  expect(ROLE_TEMPLATES.find(t=>t.key==='marketing-manager')!.permissions).toContain('ads:manage');
 });
});
