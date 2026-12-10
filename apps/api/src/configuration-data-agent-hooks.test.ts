import {expect,it} from 'vitest';
import {isPermissionId,validateAgentHooks} from '@medsol/contracts';
import {Z5B_AGENT_HOOKS} from './configuration-data-agent-hooks.js';

it('validates advisory hooks for each Z5b registry item',()=>{
 const hooks=validateAgentHooks(Z5B_AGENT_HOOKS,isPermissionId);
 expect(hooks.flatMap(hook=>hook.blueprintIds).sort()).toEqual(['S11','S12','WF44','WF70','WF72','WF73','WF74','WF75']);
});
