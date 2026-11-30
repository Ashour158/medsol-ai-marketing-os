import {describe,expect,it} from 'vitest';
import {blockingFailures,gatesFor,hasBlockingGates,NEXT_ACTION,type CampaignFacts} from './campaign-phase.js';
import {CAMPAIGN_TRANSITIONS} from '@medsol/domain';
const empty:CampaignFacts={strategyApproved:false,planLines:0,kpiTargets:0,copyVariants:0,publications:0,reviewedResults:0,closeoutAccepted:false};
describe('campaign phase gates',()=>{
 it('blocks production without budget and KPIs, and lets it through once both exist',()=>{
  expect(blockingFailures('IN_PRODUCTION',empty).map(g=>g.id)).toEqual(['budget','kpis']);
  expect(blockingFailures('IN_PRODUCTION',{...empty,planLines:1,kpiTargets:2})).toEqual([]);
 });
 it('requires copy, a schedule, reviewed results and an accepted close-out at each later phase',()=>{
  expect(blockingFailures('REVIEW',empty)[0]!.tab).toBe('content');
  expect(blockingFailures('LIVE',empty)[0]!.tab).toBe('calendar');
  expect(blockingFailures('ANALYZED',empty)[0]!.tab).toBe('performance');
  expect(blockingFailures('LEARNED',{...empty,closeoutAccepted:true})).toEqual([]);
 });
 it('shows the strategy gate for approval without blocking automated proposals',()=>{
  expect(gatesFor('APPROVAL_PENDING',empty)).toEqual([expect.objectContaining({id:'strategy',ok:false,blocking:false})]);
  expect(blockingFailures('APPROVAL_PENDING',empty)).toEqual([]);
  expect(hasBlockingGates('APPROVAL_PENDING')).toBe(false);
  // Tenants that turn on approvals.requireApprovedStrategy block the move instead.
  expect(blockingFailures('APPROVAL_PENDING',{...empty,strategyRequired:true}).map(g=>g.id)).toEqual(['strategy']);
  expect(blockingFailures('APPROVAL_PENDING',{...empty,strategyRequired:true,strategyApproved:true})).toEqual([]);
 });
 it('names a next action for every lifecycle status and only gates statuses it flags',()=>{
  for(const s of Object.keys(CAMPAIGN_TRANSITIONS)){expect(NEXT_ACTION[s]).toBeDefined();
   expect(hasBlockingGates(s)).toBe(gatesFor(s,empty).some(g=>g.blocking));}
 });
});
