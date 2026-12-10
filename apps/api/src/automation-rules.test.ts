import {describe,expect,it} from 'vitest';
import {AUTOMATION_FIRED,firingKey,matches,ruleInput,ruleTransition,type RuleEvent} from './automation-rules.js';

const base={name:'Escalate overdue approvals',when:'approval.overdue',then:{kind:'NOTIFY',permission:'operations:view'}};
const ev=(o:Partial<RuleEvent>={}):RuleEvent=>({type:'approval.overdue',title:'Still waiting: Campaign approval',body:'This HIGH Campaign has waited.',
 link:'/app/approvals',sourceType:'Approval',sourceId:'a1',dedupeKey:'approval.overdue:a1',...o});

describe('WF99 automation rules',()=>{
 it('accepts a valid rule with defaults',()=>{
  const r=ruleInput({...base,conditions:[{field:'text',op:'contains',value:'campaign'}]});
  expect(r).toMatchObject({when:'approval.overdue',hourlyCap:20,then:{kind:'NOTIFY',userIds:[],permission:'operations:view',message:null}});
 });
 it('refuses external actions, unknown triggers, its own event and empty audiences',()=>{
  expect(()=>ruleInput({...base,then:{kind:'POST_SOCIAL'}})).toThrow(/only NOTIFY/);
  expect(()=>ruleInput({...base,when:'made.up'})).toThrow(/when/);
  expect(()=>ruleInput({...base,when:AUTOMATION_FIRED})).toThrow(/when/);
  expect(()=>ruleInput({...base,then:{kind:'NOTIFY'}})).toThrow(/name people or a permission/);
  expect(()=>ruleInput({...base,then:{kind:'NOTIFY',permission:'not:real'}})).toThrow(/unknown permission/);
  expect(()=>ruleInput({...base,hourlyCap:0})).toThrow(/hourlyCap/);
  expect(()=>ruleInput({...base,extra:1})).toThrow();
 });
 it('matches the trigger and every condition, case-insensitively',()=>{
  const d=ruleInput({...base,conditions:[{field:'sourceType',op:'equals',value:'approval'},{field:'severity',op:'equals',value:'warning'},{field:'text',op:'contains',value:'CAMPAIGN'}]});
  expect(matches(d,ev())).toBe(true);
  expect(matches(d,ev({title:'Still waiting: Asset approval',body:'x'}))).toBe(false);
  expect(matches(d,ev({type:'approval.requested'}))).toBe(false);
 });
 it('never fires on its own output',()=>{
  const d=ruleInput(base);
  expect(matches({...d,when:AUTOMATION_FIRED},ev({type:AUTOMATION_FIRED}))).toBe(false);
 });
 it('keeps maker and checker apart and follows the lifecycle',()=>{
  expect(ruleTransition({status:'DRAFT',submittedBy:null},'SUBMIT','u1')).toBe('IN_REVIEW');
  expect(()=>ruleTransition({status:'IN_REVIEW',submittedBy:'u1'},'APPROVE','u1')).toThrow(/second person/);
  expect(ruleTransition({status:'IN_REVIEW',submittedBy:'u1'},'APPROVE','u2')).toBe('ACTIVE');
  expect(ruleTransition({status:'IN_REVIEW',submittedBy:'u1'},'REJECT','u2')).toBe('DRAFT');
  expect(ruleTransition({status:'ACTIVE',submittedBy:'u1'},'PAUSE','u1')).toBe('PAUSED');
  expect(ruleTransition({status:'PAUSED',submittedBy:'u1'},'RESUME','u1')).toBe('ACTIVE');
  expect(()=>ruleTransition({status:'DRAFT',submittedBy:null},'PAUSE','u1')).toThrow();
  expect(()=>ruleTransition({status:'RETIRED',submittedBy:null},'RETIRE','u1')).toThrow();
 });
 it('derives one firing key per rule and event',()=>{
  expect(firingKey('r1',ev())).toBe('r1:approval.overdue:a1');
  expect(firingKey('r1',ev())).not.toBe(firingKey('r2',ev()));
 });
});
