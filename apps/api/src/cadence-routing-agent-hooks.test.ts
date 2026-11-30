import {expect,it} from 'vitest';
import {isPermissionId,validateAgentHooks} from '@medsol/contracts';
import {Z4B_AGENT_HOOKS} from './cadence-routing-agent-hooks.js';

it('registers advisory hooks for the installed cadence and routing behavior',()=>{
 expect(()=>validateAgentHooks(Z4B_AGENT_HOOKS,isPermissionId)).not.toThrow();
 expect(Z4B_AGENT_HOOKS.flatMap(hook=>hook.blueprintIds)).toEqual(['E37','WF47','WF64','WF66','WF69']);
});
