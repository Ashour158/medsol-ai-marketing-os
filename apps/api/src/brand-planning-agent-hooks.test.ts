import {expect,it} from 'vitest';
import {isPermissionId,validateAgentHooks} from '@medsol/contracts';
import {Z6B_AGENT_HOOKS} from './brand-planning-agent-hooks.js';

it('validates advisory hooks for the Z6b registry entries',()=>{
 const ids=validateAgentHooks(Z6B_AGENT_HOOKS,isPermissionId).flatMap(hook=>hook.blueprintIds).sort();
 expect(ids).toEqual(['E02','E12','E43','WF12','WF23','WF25','WF48','WF55','WF56','WF60','WF61','WF65','WF67','WF81']);
});
