import {describe,expect,it,vi} from 'vitest';
import type {Prisma} from '@prisma/client';
import {openApprovalSteps,requiredApprovalSteps,type ApprovalRule,type ApprovalStep} from '@medsol/contracts';
import {approvalVoteEligibility,assertRuleSatisfiable,countApprovalVote,floorPermissionOf,soleFloorHolderIn,type ApprovalReviewer} from './c1-approval-steps.js';

const reviewer=(id:string,permissions:string[],roleKey:string|null=null):ApprovalReviewer=>({id,permissions,roleKey});

/** A rule that matches GENERATION at R2, so the snapshot is the rule step plus the floor requirement. */
const generationRule:ApprovalRule={id:'r1',name:'Generation review',objectType:'GENERATION',enabled:true,when:{},
 require:{permission:'creative:approve',approvals:1}};

const stepsFor=(rule:ApprovalRule)=>requiredApprovalSteps([rule],{objectType:'GENERATION',risk:'R2'});

describe('the platform floor is a requirement on the voter, not a step',()=>{
 it('is never offered as a step to vote on',()=>{
  const steps=stepsFor(generationRule);
  expect(steps.map(s=>s.ruleId)).toEqual(['r1','platform-floor']);
  expect(steps.find(s=>s.ruleId==='platform-floor')!.requirement).toBe('PERMISSION');
  expect(openApprovalSteps(steps,()=>0).map(s=>s.ruleId)).toEqual(['r1']);
  expect(floorPermissionOf(steps)).toBe('creative:approve');
 });

 it('lets one approver who holds the floor permission settle the rule in a single vote',()=>{
  const steps=stepsFor(generationRule);
  const vote=countApprovalVote(steps,[],'maker',reviewer('boss',['creative:approve']));
  expect(vote.stepIds).toEqual(['r1']);
  expect(vote.complete).toBe(true);
  // The floor is satisfied by that vote, not by a vote of its own.
  expect(vote.votes).toEqual([{approverId:'boss',ruleId:'r1'}]);
 });

 it('refuses a voter who does not hold the floor permission, however well they match the rule',()=>{
  const steps=stepsFor({...generationRule,require:{permission:'creative:view',approvals:1}});
  const verdict=approvalVoteEligibility(steps,[],'maker',reviewer('editor',['creative:view']));
  expect(verdict.ok).toBe(false);
  expect(verdict.ok===false&&verdict.reason).toBe('Approving this needs the creative:approve permission');
 });

 it('still lets a floor holder take a weaker rule step',()=>{
  const steps=stepsFor({...generationRule,require:{permission:'creative:view',approvals:1}});
  const vote=countApprovalVote(steps,[],'maker',reviewer('boss',['creative:view','creative:approve']));
  expect(vote.stepIds).toEqual(['r1']);
  expect(vote.complete).toBe(true);
 });

 it('keeps level ordering: a level-2 voter cannot vote while level 1 is open',()=>{
  const rule:ApprovalRule={id:'director',name:'Director',objectType:'GENERATION',enabled:true,when:{},
   require:{permission:'creative:approve',approvals:1,level:2}};
  const manager:ApprovalRule={id:'manager',name:'Line manager',objectType:'GENERATION',enabled:true,when:{},
   require:{permission:'creative:approve',approvals:1,level:1,approver:'LINE_MANAGER'}};
  const steps=requiredApprovalSteps([manager,rule],{objectType:'GENERATION',risk:'R2'})
   .map(s=>s.ruleId==='manager'?{...s,managerUserId:'line-manager-1'}:s);
  // The director holds the permission the level-1 step names, but the step is pinned to a line manager.
  expect(()=>countApprovalVote(steps,[],'maker',reviewer('director',['creative:approve']))).toThrow('An earlier approval level');
  const first=countApprovalVote(steps,[],'maker',reviewer('line-manager-1',['creative:approve']));
  expect(first.complete).toBe(false);
  const second=countApprovalVote(steps,first.votes,'maker',reviewer('director',['creative:approve']));
  expect(second.complete).toBe(true);
 });

 it('records a self-approved vote in a solo tenant and names the requester as the approver',()=>{
  const steps=stepsFor(generationRule);
  const vote=countApprovalVote(steps,[],'owner',reviewer('owner',['creative:approve']),{},{selfApproval:true});
  expect(vote.complete).toBe(true);
  expect(vote.selfApproved).toBe(true);
  expect(vote.votes).toEqual([{approverId:'owner',ruleId:'r1',selfApproved:true}]);
 });

 it('switches the self-approval exception off as soon as a second floor holder exists',async()=>{
  const steps=stepsFor(generationRule);
  expect(await soleFloorHolderIn(mockTx(['owner']),'org',floorPermissionOf(steps),'owner')).toEqual({sole:true,holders:1});
  const shared=await soleFloorHolderIn(mockTx(['owner','colleague']),'org',floorPermissionOf(steps),'owner');
  expect(shared).toEqual({sole:false,holders:2});
  const verdict=approvalVoteEligibility(steps,[],'owner',reviewer('owner',['creative:approve']),{},{selfApproval:shared.sole});
  expect(verdict.ok).toBe(false);
  expect(verdict.ok===false&&verdict.reason).toBe('Independent approval reviewer required');
 });

 it('keeps one vote per person per approval, self-approval included',()=>{
  const steps=stepsFor(generationRule);
  const first=countApprovalVote(steps,[],'maker',reviewer('boss',['creative:approve']));
  expect(()=>countApprovalVote(steps,first.votes,'maker',reviewer('boss',['creative:approve']))).toThrow('already approved');
  const selfFirst=countApprovalVote(steps,[],'owner',reviewer('owner',['creative:approve']),{},{selfApproval:true});
  expect(()=>countApprovalVote(steps,selfFirst.votes,'owner',reviewer('owner',['creative:approve']),{},{selfApproval:true})).toThrow('already approved');
 });

 it('refuses a self-approved vote that was not authorised as one',()=>{
  const steps=stepsFor(generationRule);
  const forged=[{approverId:'owner',ruleId:'r1'}] as never;
  expect(()=>countApprovalVote(steps,forged,'owner',reviewer('colleague',['creative:approve']))).toThrow('Invalid approval step evidence');
 });

 it('leaves a request below R2 alone: no floor requirement, nothing to satisfy',()=>{
  const steps:ApprovalStep[]=requiredApprovalSteps([{...generationRule,when:{minRisk:'R0'}}],{objectType:'GENERATION',risk:'R1'});
  expect(steps.map(s=>s.ruleId)).toEqual(['r1']);
  expect(floorPermissionOf(steps)).toBeNull();
  const vote=countApprovalVote(steps,[],'maker',reviewer('boss',['creative:approve']));
  expect(vote.complete).toBe(true);
 });
});

describe('a rule that nobody can satisfy is refused at save',()=>{
 const rule={require:{permission:'creative:approve' as const,approvals:2}};
 it('refuses a two-approver rule when one person holds the permission, then accepts it once a second holder exists',async()=>{
  await expect(assertRuleSatisfiable(mockTx(['admin-1']),'org',rule))
   .rejects.toThrow('This rule needs 2 approvers and 1 person holds creative:approve');
  await expect(assertRuleSatisfiable(mockTx(['admin-1','admin-2']),'org',rule)).resolves.toBeUndefined();
 });

 it('does not count a brand-scoped holder as cover for a company-wide rule',async()=>{
  await expect(assertRuleSatisfiable(mockTx(['admin-1'],['admin-2']),'org',rule))
   .rejects.toThrow('1 person holds creative:approve');
 });

 it('says so in numbers when nobody holds the permission at all',async()=>{
  await expect(assertRuleSatisfiable(mockTx([]),'org',rule)).rejects.toThrow('needs 2 approvers and nobody holds creative:approve');
 });
});

/** A tenant where the listed user ids are the active company-wide users. */
function mockTx(ids:string[],brandScoped:string[]=[]){
 const users=[...ids.map(id=>({id,role:'ADMIN',templateKey:null,tenantRoleDefinitionId:null,tenantRole:null,brandIds:null as string[]|null,oidcSubject:'sub-'+id,disabledAt:null})),
  ...brandScoped.map(id=>({id,role:'ADMIN',templateKey:null,tenantRoleDefinitionId:null,tenantRole:null,brandIds:['brand-1'] as string[]|null,oidcSubject:'sub-'+id,disabledAt:null}))];
 const tx={user:{findMany:vi.fn().mockResolvedValue(users)}} as unknown as Prisma.TransactionClient;
 return tx;
}
