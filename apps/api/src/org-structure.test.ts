import {describe,expect,it} from 'vitest';
import {actingFor,lineManagerOf,wouldCreateReportingCycle,wouldCreateUnitCycle,type OrgPerson,type OrgUnitNode} from './org-structure.js';
import {countApprovalVote} from './c1-approval-steps.js';
import {agentSla} from './agent-sla.js';
import type {ApprovalStep} from '@medsol/contracts';

const person=(id:string,o:Partial<OrgPerson>={}):OrgPerson=>({id,managerUserId:null,orgUnitId:null,disabledAt:null,...o});
const people=(...xs:OrgPerson[])=>new Map(xs.map(p=>[p.id,p]));
const units=(...xs:OrgUnitNode[])=>new Map(xs.map(u=>[u.id,u]));
describe('R5b organization structure',()=>{
 it('finds the direct manager, else the nearest active unit head above the person, never the person',()=>{
  const u=units({id:'mkt',parentId:null,managerUserId:'cmo',status:'ACTIVE'},{id:'social',parentId:'mkt',managerUserId:'lead',status:'ACTIVE'});
  const p=people(person('cmo',{orgUnitId:'mkt'}),person('lead',{orgUnitId:'social'}),person('writer',{orgUnitId:'social'}),person('boss'),person('direct',{managerUserId:'boss',orgUnitId:'social'}));
  expect(lineManagerOf('writer',p,u)).toBe('lead');
  expect(lineManagerOf('lead',p,u)).toBe('cmo');      // a unit head reports to the head above
  expect(lineManagerOf('direct',p,u)).toBe('boss');   // a direct manager wins
  expect(lineManagerOf('cmo',p,u)).toBeNull();
  // A disabled manager is skipped; an archived unit's head is skipped.
  const gone=people(person('lead',{orgUnitId:'social',disabledAt:new Date()}),person('writer',{orgUnitId:'social'}),person('cmo'));
  expect(lineManagerOf('writer',gone,u)).toBe('cmo');
  expect(lineManagerOf('writer',p,units({id:'social',parentId:null,managerUserId:'lead',status:'ARCHIVED'}))).toBeNull();
 });
 it('refuses unit and reporting cycles',()=>{
  const u=units({id:'a',parentId:null,managerUserId:null,status:'ACTIVE'},{id:'b',parentId:'a',managerUserId:null,status:'ACTIVE'},{id:'c',parentId:'b',managerUserId:null,status:'ACTIVE'});
  expect(wouldCreateUnitCycle(u,'a','c')).toBe(true);
  expect(wouldCreateUnitCycle(u,'a','a')).toBe(true);
  expect(wouldCreateUnitCycle(u,'c','a')).toBe(false);
  const p=people(person('x',{managerUserId:'y'}),person('y',{managerUserId:'z'}),person('z'));
  expect(wouldCreateReportingCycle(p,'z','x')).toBe(true);
  expect(wouldCreateReportingCycle(p,'x','z')).toBe(false);
 });
 it('lists who a delegate covers right now, inside the window only',()=>{
  const now=new Date('2026-12-10T10:00:00Z'),d=(o:object)=>({delegatorUserId:'mgr',delegateUserId:'deputy',startsAt:new Date('2026-12-09'),endsAt:new Date('2026-12-12'),status:'ACTIVE',...o});
  expect(actingFor([d({})],'deputy',now)).toEqual(['mgr']);
  expect(actingFor([d({status:'REVOKED'})],'deputy',now)).toEqual([]);
  expect(actingFor([d({endsAt:new Date('2026-12-10T09:00:00Z')})],'deputy',now)).toEqual([]);
  expect(actingFor([d({})],'someone-else',now)).toEqual([]);
 });
});
describe('R5b approval levels and line-manager routing (E25)',()=>{
 const steps:ApprovalStep[]=[
  {ruleId:'manager',name:'Line manager',permission:'campaign:approve',approvals:1,roleKeys:[],level:1,approver:'LINE_MANAGER',managerUserId:'mgr'},
  {ruleId:'director',name:'Director',permission:'campaign:approve',approvals:1,roleKeys:[],level:2,approver:'PERMISSION'}];
 const reviewer=(id:string,actsFor:string[]=[])=>({id,permissions:['campaign:approve'],roleKey:null,actsFor});
 it('opens level 2 only after level 1, and routes level 1 to the requester\'s manager',()=>{
  expect(()=>countApprovalVote(steps,[],'maker',reviewer('director-1'))).toThrow(/earlier approval level/);
  const first=countApprovalVote(steps,[],'maker',reviewer('mgr'));
  expect(first).toMatchObject({stepId:'manager',complete:false});
  expect(countApprovalVote(steps,first.votes,'maker',reviewer('director-1'))).toMatchObject({stepId:'director',complete:true});
 });
 it('lets an active delegate fill the manager step on their behalf, once, and never adds permissions',()=>{
  const viaDeputy=countApprovalVote(steps,[],'maker',reviewer('deputy',['mgr']));
  expect(viaDeputy.votes).toEqual([{approverId:'deputy',ruleId:'manager',onBehalfOf:'mgr'}]);
  expect(()=>countApprovalVote(steps,viaDeputy.votes,'maker',reviewer('mgr'))).toThrow(/delegate already approved/);
  expect(()=>countApprovalVote(steps,[],'maker',{...reviewer('deputy',['mgr']),permissions:[]})).toThrow(/No outstanding approval step/);
  // Someone else with the permission must wait for level 1; they cannot take the manager's slot.
  expect(()=>countApprovalVote(steps,[],'maker',reviewer('stranger'))).toThrow(/earlier approval level/);
 });
 it('keeps maker ≠ checker: the requester cannot approve even as a delegate',()=>{
  expect(()=>countApprovalVote(steps,[],'mgr',reviewer('mgr'))).toThrow(/Independent approval reviewer/);
 });
 it('falls back to permission-only when the requester has no manager',()=>{
  const open:ApprovalStep[]=[{...steps[0]!,managerUserId:null}];
  expect(countApprovalVote(open,[],'maker',reviewer('anyone'))).toMatchObject({stepId:'manager',complete:true});
 });
});
describe('R5b agent turnaround (WF85)',()=>{
 it('reports on-time rate, percentiles, failures and stuck runs per agent',()=>{
  const t=(m:number)=>new Date(Date.UTC(2026,11,1,10,m));
  const rows=agentSla([
   {agentId:'A',status:'COMPLETED',startedAt:t(0),completedAt:t(5)},
   {agentId:'A',status:'COMPLETED',startedAt:t(0),completedAt:t(20)},
   {agentId:'A',status:'FAILED',startedAt:t(0),completedAt:t(1)},
   {agentId:'A',status:'RUNNING',startedAt:t(0),completedAt:null},
   {agentId:'B',status:'RUNNING',startedAt:t(55),completedAt:null}],15,t(60));
  expect(rows[0]).toMatchObject({agentId:'A',runs:4,completed:2,failed:1,open:1,stuck:1,withinTarget:2,missedTarget:2,onTimeRate:0.5,p50Ms:300_000,p95Ms:1_200_000});
  expect(rows[1]).toMatchObject({agentId:'B',stuck:0,onTimeRate:null,p50Ms:null});
 });
});
import {assertRecentSignIn} from './c1-access-guards.js';
describe('R5c step-up re-authentication (WF22)',()=>{
 it('allows administrative changes only within the window, defaulting to 30 minutes',()=>{
  const now=new Date('2026-12-01T12:00:00Z'),ago=(m:number)=>new Date(now.getTime()-m*60_000);
  expect(()=>assertRecentSignIn(ago(29),undefined,now)).not.toThrow();
  expect(()=>assertRecentSignIn(ago(31),undefined,now)).toThrow(/Re-authentication required/);
  expect(()=>assertRecentSignIn(ago(9),10,now)).not.toThrow();
  expect(()=>assertRecentSignIn(ago(11),10,now)).toThrow();
  expect(()=>assertRecentSignIn(ago(31),999,now)).toThrow();   // out-of-range settings fall back to 30
 });
});
import {approvingManagerOf} from './org-structure.js';
describe('R6a line-manager steps go to someone who can approve',()=>{
 it('skips managers without approval authority up the chain, and returns null when nobody can',()=>{
  const p=new Map([['writer',{id:'writer',managerUserId:'lead',orgUnitId:null,disabledAt:null}],['lead',{id:'lead',managerUserId:'director',orgUnitId:null,disabledAt:null}],
   ['director',{id:'director',managerUserId:null,orgUnitId:null,disabledAt:null}]]);
  const u=new Map();
  expect(approvingManagerOf('writer',p,u,id=>id==='lead'||id==='director')).toBe('lead');
  expect(approvingManagerOf('writer',p,u,id=>id==='director')).toBe('director');
  expect(approvingManagerOf('writer',p,u,()=>false)).toBeNull();
  // A reporting loop never spins.
  const loop=new Map([['a',{id:'a',managerUserId:'b',orgUnitId:null,disabledAt:null}],['b',{id:'b',managerUserId:'a',orgUnitId:null,disabledAt:null}]]);
  expect(approvingManagerOf('a',loop,u,()=>false)).toBeNull();
 });
});
