import {describe,it,expect,vi} from 'vitest';
import type {Prisma} from '@prisma/client';
import {LOCKOUT_GUARD_PERMISSIONS,requiredApprovalSteps,type ApprovalStep} from '@medsol/contracts';
import {resolveEffectivePermissions,projectFinePermissions,fallbackFinePermissions,holdsFine} from './effective-permissions.js';
import {assertNoLockout,assertSelfProtection,assertFreshGrant,requiresStepUp} from './c1-access-guards.js';
import {countApprovalVote} from './c1-approval-steps.js';
import {validateApprovalRuleInput} from './c1-rule-validation.js';
const actor=(role:string)=>({userId:'test-user',organizationId:'tenant-a',email:'test@example.invalid',role,subject:'verified-subject'});
const active=(permissions:string[])=>({status:'ACTIVE',permissions});
describe('C1 effective permissions',()=>{
 it('projects templates, legacy and fine role arrays with the original ceiling',()=>{
  expect(projectFinePermissions(actor('MARKETING_MANAGER'),null)).toContain('campaign:view');
  // R6b: managers plan and run campaigns and events (as their template says) but never approve.
  expect(projectFinePermissions(actor('MARKETING_MANAGER'),null)).toEqual(expect.arrayContaining(['campaign:edit','events:manage']));
  expect(projectFinePermissions(actor('MARKETING_MANAGER'),null)).not.toContain('campaign:approve');
  expect(projectFinePermissions(actor('MARKETING_SPECIALIST'),null)).not.toContain('campaign:edit');
  expect(projectFinePermissions(actor('ADMIN'),active(['users:view','users:manage']))).toEqual(['users:view','users:manage']);
  expect(projectFinePermissions(actor('VIEWER'),active(['users:view','users:manage']))).toEqual([]);
  expect(projectFinePermissions(actor('ADMIN'),active(['READ_PORTFOLIO']))).toContain('campaign:view');
  expect(projectFinePermissions(actor('ADMIN'),active(['READ_PORTFOLIO','users:view']))).toEqual([]);
  expect(projectFinePermissions(actor('ADMIN'),{status:'DISABLED',permissions:['users:view']})).toEqual([]);
 });
 it('hydrates the exact request identity, not other objects or stale sessions',async()=>{
  const identity=actor('ADMIN'),findFirst=vi.fn().mockResolvedValue({id:identity.userId,organizationId:identity.organizationId,role:'ADMIN',brandIds:null,templateKey:null,tenantRoleDefinitionId:'r',tenantRole:{key:'restricted',...active(['users:view'])}});
  const tx={user:{findFirst}} as unknown as Prisma.TransactionClient;
  expect(holdsFine(identity,'users:view')).toBe(false);
  expect(await resolveEffectivePermissions(tx,identity)).toMatchObject({roleKey:'restricted',permissions:['users:view'],brandScope:'ALL'});
  expect(findFirst).toHaveBeenCalledWith(expect.objectContaining({where:{id:identity.userId,organizationId:identity.organizationId,disabledAt:null,oidcSubject:identity.subject}}));
  expect(fallbackFinePermissions(identity)).toEqual(['users:view']);expect(holdsFine(identity,'roles:manage')).toBe(false);
  expect(fallbackFinePermissions({...identity})).toEqual([]);
  findFirst.mockResolvedValue(null);await expect(resolveEffectivePermissions(tx,identity)).rejects.toThrow('disabled');
 });
});
describe('C1 safety guards',()=>{
 it('requires a single active owner of all guard permissions; prevents self-lockout',()=>{
  expect(()=>assertNoLockout([{active:true,permissions:LOCKOUT_GUARD_PERMISSIONS}])).not.toThrow();
  expect(()=>assertNoLockout([{active:false,permissions:LOCKOUT_GUARD_PERMISSIONS}])).toThrow();
  expect(()=>assertNoLockout(LOCKOUT_GUARD_PERMISSIONS.map(p=>({active:true,permissions:[p]})))).toThrow();
  expect(()=>assertSelfProtection('a','a',false,LOCKOUT_GUARD_PERMISSIONS)).toThrow();
  expect(()=>assertSelfProtection('a','a',true,['users:view'])).toThrow();
  expect(()=>assertSelfProtection('a','b',false,[])).not.toThrow();
 });
 it('requires exact 15 minute reauth boundary for risky grants',()=>{
  const now=new Date('2026-11-28T00:00:00Z'),risky=['users:view','users:manage'];
  expect(()=>assertFreshGrant(risky,new Date(now.getTime()-899999),now)).not.toThrow();
  expect(()=>assertFreshGrant(risky,new Date(now.getTime()-900000),now)).toThrow('Re-authentication required');
  expect(()=>assertFreshGrant(risky,null,now)).toThrow('Re-authentication required');
  expect(()=>assertFreshGrant(risky,new Date(now.getTime()+1),now)).toThrow();
  expect(()=>assertFreshGrant(['campaign:view'],null,now)).not.toThrow();
 });
 it('WF22 step-up excludes a user\'s own settings but still gates organization/brand ones and delegations',()=>{
  const route='/marketing/admin/settings/update';
  expect(requiresStepUp('POST','/marketing/me/email-access',null,{})).toBe(true);
  expect(requiresStepUp('POST',route,undefined,{scope:'USER',ref:'u1',patch:{},expectedVersion:0})).toBe(false);
  expect(requiresStepUp('POST',route,undefined,{scope:'ORGANIZATION',ref:'',patch:{},expectedVersion:0})).toBe(true);
  expect(requiresStepUp('POST',route,undefined,{scope:'BRAND',ref:'b1',patch:{},expectedVersion:0})).toBe(true);
  expect(requiresStepUp('POST',route,undefined,undefined)).toBe(true);
  expect(requiresStepUp('GET',route,undefined,{scope:'ORGANIZATION'})).toBe(false);
  expect(requiresStepUp('POST','/marketing/approvals/delegations',undefined,{})).toBe(true);
  expect(requiresStepUp('POST','/marketing/admin/users/u1/role','MANAGE_TENANT',{})).toBe(true);
  expect(requiresStepUp('POST','/marketing/campaigns','campaign:edit',{})).toBe(false);
 });
});
describe('C1 rule and approval evidence',()=>{
 const rule={name:'Regulated campaign',objectType:'CAMPAIGN',enabled:true,when:{minRisk:'R2',regulatedClaims:true},require:{permission:'campaign:approve',approvals:2}};
 it('validates exact rules and preserves claims floor',()=>{
  const parsed=validateApprovalRuleInput('rule-1',rule);
  expect(requiredApprovalSteps([parsed],{objectType:'CAMPAIGN',risk:'R2',regulatedClaims:true})).toMatchObject([{ruleId:'rule-1',approvals:2},{ruleId:'platform-floor'},{ruleId:'platform-claims-floor',permission:'claims:review'}]);
  for(const raw of [{...rule,organizationId:'foreign'},{...rule,objectType:'unknown'},{...rule,enabled:'true'},{...rule,when:{minRisk:'R5'}},{...rule,when:{budgetAboveMinor:-1}},{...rule,when:{countries:['Egypt']}},{...rule,require:{permission:'unknown',approvals:1}},{...rule,require:{permission:'campaign:approve',approvals:0}},{...rule,require:{permission:'campaign:approve',approvals:6}}])expect(()=>validateApprovalRuleInput('r',raw)).toThrow();
 });
 it('counts distinct independent humans only with correct role and permission',()=>{
  const steps:ApprovalStep[]=[{ruleId:'campaign',name:'Campaign',permission:'campaign:approve',approvals:2,roleKeys:[]},{ruleId:'claims',name:'Claims',permission:'claims:review',approvals:1,roleKeys:['claims-reviewer']}];
  const reviewer=(id:string,permissions:string[],roleKey:string|null=null)=>({id,permissions,roleKey});
  const first=countApprovalVote(steps,[],'maker',reviewer('a',['campaign:approve']));expect(first.complete).toBe(false);
  expect(()=>countApprovalVote(steps,first.votes,'maker',reviewer('a',['campaign:approve']))).toThrow('already approved');
  expect(()=>countApprovalVote(steps,first.votes,'maker',reviewer('maker',['campaign:approve']))).toThrow('Independent');
  expect(()=>countApprovalVote(steps,first.votes,'maker',reviewer('b',['claims:review'],'wrong-role'))).toThrow();
  const second=countApprovalVote(steps,first.votes,'maker',reviewer('b',['campaign:approve']));expect(second.complete).toBe(false);
  expect(countApprovalVote(steps,second.votes,'maker',reviewer('c',['claims:review'],'claims-reviewer')).complete).toBe(true);
 });
});
