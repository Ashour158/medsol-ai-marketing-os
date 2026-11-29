import type {AgentHook} from '@medsol/contracts';

export const Z5_AGENT_HOOKS:readonly AgentHook[]=[{
 id:'z5-form-rule-review',blueprintIds:['WF72'],agentId:'MKT-OPS-001',brainIds:['B04'],
 trigger:'ON_REQUEST',reviewPermission:'config:view',mode:'ADVISORY',
 description:'Explain the existing form preview result and identify custom fields required by the tenant rule.',
},{
 id:'z5-company-section-review',blueprintIds:['WF44'],agentId:'MKT-STR-001',brainIds:['B02','B04'],
 trigger:'ON_REQUEST',reviewPermission:'company:view',mode:'ADVISORY',
 description:'Identify stale company context sections using the last approved revision that changed each section.',
}];
