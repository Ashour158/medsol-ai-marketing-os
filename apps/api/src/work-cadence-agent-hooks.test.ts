import {expect,it} from 'vitest';
import {isPermissionId,validateAgentHooks} from '@medsol/contracts';
import {Z4_AGENT_HOOKS} from './work-cadence-agent-hooks.js';

it('registers advisory hooks for the recurring work and pause-aware support cadence',()=>{
 expect(()=>validateAgentHooks(Z4_AGENT_HOOKS,isPermissionId)).not.toThrow();
 expect(Z4_AGENT_HOOKS.flatMap(hook=>hook.blueprintIds)).toEqual(['E37','WF69','WF76']);
});
