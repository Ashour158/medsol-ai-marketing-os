import type {AgentHook} from '@medsol/contracts';

export const Z7_AGENT_HOOKS:readonly AgentHook[]=[{
 id:'z7-recorded-workforce-runtime',blueprintIds:['WF85'],agentId:'MKT-ANA-001',brainIds:['B07','B10'],
 trigger:'ON_REQUEST',reviewPermission:'workforce:view',mode:'ADVISORY',
 description:'Read recorded runtime outcomes. Explain estimated model usage separately from verified billing when authorized.',
}];
