import {describe,expect,it} from 'vitest';
import {memberState,riskyChanges,roleChoices,ruleChains,ruleSentence,SECURITY_EXPLANATIONS} from './admin-journeys';
const tr=(s:string)=>s;
describe('admin journeys',()=>{
 it('lists named roles with descriptions and skips disabled custom roles',()=>{
  const c=roleChoices([{id:'1',key:'x-role',name:'X',permissions:['a'],status:'ACTIVE',version:1},{id:'2',key:'y',name:'Y',permissions:[],status:'DISABLED',version:1}]);
  expect(c.every(r=>r.description.length>0)).toBe(true);expect(c.some(r=>r.key==='x-role')).toBe(true);expect(c.some(r=>r.key==='y')).toBe(false);
 });
 it('gives invitation status and next action',()=>{
  expect(memberState({disabled:false,pending:true,invitationExpired:true})).toMatchObject({label:'Invitation expired',tone:'warn'});
  expect(memberState({disabled:false,pending:true}).next).toMatch(/first sign-in/);
  expect(memberState({disabled:false,pending:false}).label).toBe('Active');
  expect(memberState({disabled:true,pending:true}).label).toBe('Invitation withdrawn');
 });
 it('writes a readable rule sentence',()=>{
  const s=ruleSentence({name:'Big',objectType:'CAMPAIGN',enabled:true,when:{budgetAboveMinor:1000000,budgetCurrency:'SAR'},require:{permission:'campaign:approve',approvals:2,roleKeys:['marketing-director']}},{tr,currency:'SAR',roleName:k=>k==='marketing-director'?'Marketing director':k});
  expect(s).toMatch(/^Campaigns over .*10,000.* need 2 approvals: Marketing director\.$/);
  const m=ruleSentence({name:'M',objectType:'BUDGET',enabled:true,when:{},require:{permission:'campaign:approve',approvals:1,approver:'LINE_MANAGER',level:2}},{tr,currency:'SAR'});
  expect(m).toBe("Budgets need 1 approval: the requester's line manager (step 2).");
 });
 it('chains step-ordered rules for the same object into one sentence',()=>{
  const when={budgetAboveMinor:1000000,budgetCurrency:'SAR'};
  const rules=[{name:'B',objectType:'CAMPAIGN' as const,enabled:true,when,require:{permission:'campaign:approve',approvals:1,approver:'LINE_MANAGER' as const,level:2}},
   {name:'A',objectType:'CAMPAIGN' as const,enabled:true,when,require:{permission:'campaign:approve',approvals:1,roleKeys:['marketing-director'],level:1}},
   {name:'C',objectType:'BUDGET' as const,enabled:true,when:{},require:{permission:'campaign:approve',approvals:2,roleKeys:['finance']}},
   {name:'Off',objectType:'BUDGET' as const,enabled:false,when:{},require:{permission:'campaign:approve',approvals:1}}];
  const c=ruleChains(rules,{tr,currency:'SAR',roleName:k=>k==='marketing-director'?'Marketing director':k==='finance'?'Finance lead':k});
  expect(c).toHaveLength(2);
  expect(c[0]!.sentence).toMatch(/^Campaigns over .*10,000.* need approval from a Marketing director, then the line manager\.$/);
  expect(c[0]!.rules.map(r=>r.name)).toEqual(['A','B']);
  expect(c[1]!.sentence).toBe('Budgets need approval from 2 approvers (Finance lead).');
 });
 it('explains security settings and flags weakening changes',()=>{
  expect(Object.keys(SECURITY_EXPLANATIONS)).toHaveLength(3);
  const sec=(k:string)=>k.startsWith('features.')?'Safety':'Security';
  expect(riskyChanges({'security.requireMfa':true,'security.stepUpMinutes':30},{'security.requireMfa':false,'security.stepUpMinutes':10},sec)).toEqual(['security.requireMfa']);
  expect(riskyChanges({},{'features.killSwitchExternalEffects':false},sec)).toEqual(['features.killSwitchExternalEffects']);
 });
});
