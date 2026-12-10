import {describe,it,expect} from 'vitest';
import {isPermissionId,validateAgentHooks} from '@medsol/contracts';
import {X1_AGENT_HOOKS} from './work-planning-agent-hooks.js';
import {assertDependencies,assertTransition,budgetMath,capacity,kpiStatus,correctiveProposal,proposeWeeklyPlan,taskDeadline,taskSla,parsePolicy,purchaseNext,readiness,hash,type TaskInput} from './x1-work-planning-domain.js';
describe('X1 deterministic work and commercial rules',()=>{
 it('rejects missing or cyclic dependencies and invalid task transitions',()=>{
  const graph=new Map([['a',['b']],['b',[]]]);
  expect(()=>assertDependencies('c',['a'],graph)).not.toThrow();
  expect(()=>assertDependencies('b',['a'],graph)).toThrow('cycle');
  expect(()=>assertDependencies('c',['missing'],graph)).toThrow('Unknown');
  expect(()=>assertTransition('TODO','DONE','shortcut')).toThrow();
  expect(()=>assertTransition('IN_PROGRESS','BLOCKED','')).toThrow();
 });
 it('uses WF69 business calendar and detects historical breach',()=>{
  const policy=parsePolicy({id:'business',version:1,mode:'BUSINESS',targetMinutes:120,warningMinutes:30,calendar:{id:'calendar',version:1,timeZone:'UTC',windows:[{weekday:1,startMinute:540,endMinute:1020},{weekday:2,startMinute:540,endMinute:1020}],holidays:[]},pauseReasons:[]});
  const deadline=taskDeadline(policy,new Date('2026-11-23T16:00:00.000Z'));
  expect(deadline).toEqual({dueAt:'2026-11-24T10:00:00.000Z',warningAt:'2026-11-24T09:30:00.000Z'});
  const input={...deadline,policy} as TaskInput;
  expect(taskSla(input,'TODO',null,new Date('2026-11-24T09:45:00.000Z'))).toBe('WARNING');
  expect(taskSla(input,'DONE',new Date('2026-11-24T10:01:00.000Z'),new Date())).toBe('BREACHED');
  expect(capacity(2500,2400)).toMatchObject({overAllocated:true});
 });
 it('does not double-count actuals inside commitments and preserves unknown KPI actuals',()=>{
  expect(budgetMath(10000,6000,4000)).toEqual({plannedMinor:10000,committedMinor:6000,actualMinor:4000,outstandingMinor:2000,forecastMinor:6000,varianceMinor:4000,availableMinor:4000});
  expect(budgetMath(100,90,110).varianceMinor).toBe(-10);
  expect(kpiStatus('INCREASE',100,null)).toBe('NO_DATA');expect(correctiveProposal('Leads','INCREASE',100,80)).not.toBeNull();
  expect(kpiStatus('DECREASE',20,25)).toBe('OFF_TRACK');expect(correctiveProposal('Cost','DECREASE',20,10)).toBeNull();
  expect(()=>purchaseNext('REQUESTED','INVOICED')).toThrow();
  expect(readiness([])).toBe(false);
 });
 it('orders overdue work ahead of other proposals, and exact evidence survives JSONB reordering',()=>{
  const tasks=[{id:'a',title:'Normal',status:'TODO',priority:'NORMAL',dueAt:'2026-11-28',sla:'RUNNING'},{id:'b',title:'Late',status:'IN_PROGRESS',priority:'HIGH',dueAt:'2026-11-23',sla:'BREACHED'}];
  expect(proposeWeeklyPlan({tasks,kpis:[{id:'c',name:'KPI',state:'OFF_TRACK'}]}).proposals.map(x=>x.id)).toEqual(['b','c','a']);
  expect(hash({b:1,a:[{d:2,c:3}]})).toBe(hash({a:[{c:3,d:2}],b:1}));
 });
 it('validates each advisory hook and covers every X1 registry ID',()=>{
  expect(validateAgentHooks(X1_AGENT_HOOKS,isPermissionId)).toHaveLength(6);
  const ids=new Set(X1_AGENT_HOOKS.flatMap(h=>h.blueprintIds));for(const id of ['E37','E38','WF42','WF51','WF55','WF56','WF65'])expect(ids.has(id)).toBe(true);
 });
});
