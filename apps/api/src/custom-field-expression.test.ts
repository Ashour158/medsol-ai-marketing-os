import {describe,expect,it} from 'vitest';
import {isPermissionId,validateAgentHooks} from '@medsol/contracts';
import {matchesFieldExpression,parseFieldExpression} from './custom-field-expression.js';
import {Z5_AGENT_HOOKS} from './field-expression-agent-hooks.js';

const compare={op:'gte',left:{field:'score'},right:{literal:5}};

describe('bounded custom field expressions',()=>{
 it('evaluates typed comparisons and nested boolean rules',()=>{
  const expression=parseFieldExpression({op:'and',args:[
   compare,{op:'not',arg:{op:'eq',left:{field:'state'},right:{literal:'closed'}}},
  ]},new Set(['score','state']));
  expect(matchesFieldExpression(expression,{score:5,state:'open'})).toBe(true);
  expect(matchesFieldExpression(expression,{score:5,state:'closed'})).toBe(false);
  expect(matchesFieldExpression(expression,{score:'5',state:'open'})).toBe(false);
  expect(matchesFieldExpression(expression,{state:'open'})).toBe(false);
 });
 it('rejects unknown references and unexpected properties',()=>{
  expect(()=>parseFieldExpression(compare,new Set(['different']))).toThrow('Unknown custom field');
  expect(()=>parseFieldExpression({...compare,script:'anything'})).toThrow('Invalid expression keys');
 });
 it('bounds both nesting and fan-out',()=>{
  let nested:unknown=compare;
  for(let index=0;index<10;index++)nested={op:'not',arg:nested};
  expect(()=>parseFieldExpression(nested)).toThrow('size or depth');
  const many=Array.from({length:8},()=>({op:'or',args:Array.from({length:8},()=>compare)}));
  expect(()=>parseFieldExpression({op:'and',args:many})).toThrow('size or depth');
 });
 it('registers the matching advisory hook',()=>{
  expect(()=>validateAgentHooks(Z5_AGENT_HOOKS,isPermissionId)).not.toThrow();
  expect(Z5_AGENT_HOOKS.flatMap(hook=>hook.blueprintIds)).toEqual(['WF72','WF44']);
 });
});
