import {describe,it,expect} from 'vitest';
import {PERMISSION_CATALOG,requiredApprovalSteps} from '@medsol/contracts';
import {permissionGroups,invitePayload,rolePayload,rulePayload,blankRule} from './admin-access';
describe('C1 admin form builders',()=>{
 it('groups canonical permissions exactly once',()=>{expect(permissionGroups().flatMap(([,p])=>p.map(x=>x.id)).sort()).toEqual(PERMISSION_CATALOG.map(x=>x.id).sort());});
 it('normalizes invites and rejects duplicate brands',()=>{
  expect(invitePayload(' Admin@Example.org ','viewer','b1, b2')).toEqual({email:'admin@example.org',roleKey:'viewer',brandIds:['b1','b2']});
  expect(()=>invitePayload('x@example.org','viewer','b1,b1')).toThrow();
 });
 it('uses catalog dependencies and validates rule counts',()=>{
  expect(()=>rolePayload('reviewer','Reviewer',['campaign:approve'])).toThrow();
  expect(rolePayload('reviewer','Reviewer',['campaign:view','campaign:approve']).permissions).toHaveLength(2);
  const p=rulePayload({...blankRule,name:'Claim gate',claims:'true',approvals:'2'});
  // Three: the two the rule asks for, and the platform floor, which is emitted as a step of its own
  // so a rule cannot be configured below the platform minimum.
  const steps=requiredApprovalSteps([{...p,id:'r'}],{objectType:'CAMPAIGN',risk:'R2',regulatedClaims:true});
  expect(steps).toHaveLength(3);
  expect(steps.filter(s=>s.ruleId==='platform-floor')).toHaveLength(1);
  expect(()=>rulePayload({...blankRule,name:'Bad rule',approvals:'6'})).toThrow();
  expect(rulePayload({...blankRule,name:'Manager first'}).require).toEqual({permission:'campaign:approve',approvals:1});
  expect(rulePayload({...blankRule,name:'Director second',level:'2',approver:'LINE_MANAGER'}).require).toMatchObject({level:2,approver:'LINE_MANAGER'});
  expect(()=>rulePayload({...blankRule,name:'Bad level',level:'7'})).toThrow(/level/);
  expect(rulePayload({...blankRule,name:'Big budget',budget:'500000'},'EGP').when).toMatchObject({budgetAboveMinor:500000,budgetCurrency:'EGP'});
 });
});
