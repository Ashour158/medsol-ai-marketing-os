import {describe,expect,it} from 'vitest';
import type {ApprovalStep} from '@medsol/contracts';
import {approvalVoteEligibility,countApprovalVote} from './c1-approval-steps.js';
import {parseApprovalInboxQuery} from './approval-inbox.js';

const reviewer={id:'cover',permissions:['campaign:approve'],roleKey:'marketing-director',actsFor:['manager']};
const steps:ApprovalStep[]=[
 {ruleId:'line',name:'Line manager',permission:'campaign:approve',approvals:1,roleKeys:[],level:1,approver:'LINE_MANAGER',managerUserId:'manager'},
 {ruleId:'director',name:'Director',permission:'campaign:approve',approvals:1,roleKeys:['marketing-director'],level:2},
];
describe('R5d approval eligibility',()=>{
 it('opens only the current level and returns the exact delegation used for the vote',()=>{
  expect(approvalVoteEligibility(steps,[],'maker',reviewer)).toMatchObject({ok:true,stepId:'line',level:1,onBehalfOf:'manager'});
  expect(()=>countApprovalVote(steps,[],'maker',{...reviewer,actsFor:[]})).toThrow('An earlier approval level');
  const partial=countApprovalVote(steps,[],'maker',reviewer);
  expect(approvalVoteEligibility(steps,partial.votes,'maker',{...reviewer,id:'manager'})).toMatchObject({ok:false});
  expect(approvalVoteEligibility(steps,partial.votes,'maker',{...reviewer,id:'director'})).toMatchObject({ok:true,level:2,complete:true});
 });
 it('keeps a single manager step and other delegates subject to independence',()=>{
  expect(approvalVoteEligibility(steps.slice(0,1),[],'cover',reviewer)).toMatchObject({ok:false});
  expect(approvalVoteEligibility(steps.slice(0,1),[],'maker',{...reviewer,actsFor:[]})).toMatchObject({ok:false});
  const twice=[{...steps[0]!,approvals:2}];
  const first=countApprovalVote(twice,[],'maker',reviewer);
  expect(approvalVoteEligibility(twice,first.votes,'maker',{...reviewer,id:'another-cover'})).toMatchObject({ok:false});
 });
 it('rejects malformed cursor and ambiguous filters',()=>{
  expect(parseApprovalInboxQuery({view:'all',objectType:'Campaign',brandId:'brand-a',risk:'R2',age:'7'})).toMatchObject({view:'all',ageDays:7});
  expect(()=>parseApprovalInboxQuery({cursor:'invalid-but-url-safe'})).toThrow('Invalid approval cursor');
  expect(()=>parseApprovalInboxQuery({tenant:'unexpected'})).toThrow('Invalid approval filters');
 });
});
