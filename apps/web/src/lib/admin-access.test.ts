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
  expect(requiredApprovalSteps([{...p,id:'r'}],{objectType:'CAMPAIGN',risk:'R2',regulatedClaims:true})).toHaveLength(2);
  expect(()=>rulePayload({...blankRule,name:'Bad rule',approvals:'6'})).toThrow();
 });
});
