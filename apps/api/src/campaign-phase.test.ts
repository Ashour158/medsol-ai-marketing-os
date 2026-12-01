import {describe,expect,it} from 'vitest';
import {approvalReturned,blockingFailures,gatesFor,hasBlockingGates,NEXT_ACTION,type CampaignFacts} from './campaign-phase.js';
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
 it('names a next action for every lifecycle status and checks every move that has a blocking gate',()=>{
  for(const [from,tos] of Object.entries(CAMPAIGN_TRANSITIONS)){expect(NEXT_ACTION[from]).toBeDefined();
   for(const to of tos)if(gatesFor(to,empty,from).some(g=>g.blocking))expect(hasBlockingGates(to,from)).toBe(true);}
 });
 it('sends a rejected campaign back for rework, but never past a pending decision',()=>{
  expect(CAMPAIGN_TRANSITIONS.APPROVAL_PENDING).toContain('PROPOSED');
  expect(blockingFailures('PROPOSED',empty,'APPROVAL_PENDING').map(g=>g.id)).toEqual(['rejected']);
  expect(blockingFailures('PROPOSED',{...empty,approvalRejected:true},'APPROVAL_PENDING')).toEqual([]);
  // The ordinary assessment → proposal move has no gate.
  expect(blockingFailures('PROPOSED',empty,'ASSESSMENT')).toEqual([]);
  expect([hasBlockingGates('PROPOSED','ASSESSMENT'),hasBlockingGates('PROPOSED','APPROVAL_PENDING'),hasBlockingGates('IN_PRODUCTION','REVIEW')]).toEqual([false,true,false]);
 });
 it('treats a rejection or a lapsed request (approvals.expiryHours) as returned, never a live pending one',()=>{
  const now=new Date('2026-12-01T12:00:00Z'),past=new Date('2026-12-01T11:00:00Z'),future=new Date('2026-12-01T13:00:00Z');
  expect(approvalReturned({decision:'REJECTED',scopeExpiresAt:null},now)).toBe(true);
  expect(approvalReturned({decision:'PENDING',scopeExpiresAt:past},now)).toBe(true);
  expect(approvalReturned({decision:'PENDING',scopeExpiresAt:future},now)).toBe(false);
  expect(approvalReturned({decision:'PENDING',scopeExpiresAt:null},now)).toBe(false);
  expect(approvalReturned({decision:'APPROVED',scopeExpiresAt:past},now)).toBe(false);
  expect(approvalReturned(null,now)).toBe(false);
 });
 it('requires reviewer-approved copy before READY, and lets reviewers send content back',()=>{
  expect(blockingFailures('READY',{...empty,copyVariants:3},'REVIEW').map(g=>g.id)).toEqual(['approved-copy']);
  expect(blockingFailures('READY',{...empty,copyVariants:3,approvedCopy:1},'REVIEW')).toEqual([]);
  expect(blockingFailures('IN_PRODUCTION',empty,'REVIEW')).toEqual([]);
 });
 it('lets an idea or proposal be dropped (archived) without gates, but not a running campaign',()=>{
  for(const from of ['IDEA','ASSESSMENT','PROPOSED']){expect(CAMPAIGN_TRANSITIONS[from]).toContain('ARCHIVED');expect(gatesFor('ARCHIVED',empty,from)).toEqual([]);}
  for(const from of ['APPROVED','PLANNING','IN_PRODUCTION','REVIEW','READY','LIVE'])expect(CAMPAIGN_TRANSITIONS[from]).not.toContain('ARCHIVED');
 });
});
