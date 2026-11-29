import {expect,it} from 'vitest';
import {isPermissionId,validateAgentHooks} from '@medsol/contracts';
import {Z4_AGENT_HOOKS} from './work-cadence-agent-hooks.js';

it('registers advisory hooks for briefs, work schedules, support and reassigned review',()=>{
 expect(()=>validateAgentHooks(Z4_AGENT_HOOKS,isPermissionId)).not.toThrow();
 expect(Z4_AGENT_HOOKS.flatMap(hook=>hook.blueprintIds)).toEqual(['WF42','E37','WF69','WF76','WF54','WF63']);
});
