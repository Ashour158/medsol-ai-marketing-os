import {describe,expect,it} from 'vitest';
import {parseLayout,proposeTeamFromConversation} from './workflow-studio-compiler.js';
describe('Close-out round 2 S09 layout and WF28 chat-to-team rules',()=>{
 it('validates positions and drops unknown steps',()=>{
  expect(parseLayout(undefined,['a'])).toBeNull();
  expect(parseLayout({a:{x:10,y:20},gone:{x:1,y:1}},['a'])).toEqual({a:{x:10,y:20}});
  expect(()=>parseLayout({a:{x:-1,y:0}},['a'])).toThrow('between 0 and 5000');
  expect(()=>parseLayout({a:{x:1.5,y:0}},['a'])).toThrow('whole-number');
  expect(()=>parseLayout({a:{x:1,y:0,z:1}},['a'])).toThrow();
  expect(()=>parseLayout([],['a'])).toThrow('object');
 });
 it('proposes a chained team from a conversation, starting with its own agent',()=>{
  const t=proposeTeamFromConversation('MKT-STR-001','Q1 plan',['ask MKT-CONT-001 then MKT-BRAND-001','MKT-CONT-001 again']);
  expect(t.members.map(m=>m.agentId)).toEqual(['MKT-STR-001','MKT-CONT-001','MKT-BRAND-001']);
  expect(t.members[0]!.input).toBe('ConversationBrief.v1');
  expect(t.members[1]!.input).toBe(t.members[0]!.output);
  expect(t.members[2]!.input).toBe(t.members[1]!.output);
  expect(()=>proposeTeamFromConversation('UNKNOWN','x',[])).toThrow('no canonical agent');
 });
});
