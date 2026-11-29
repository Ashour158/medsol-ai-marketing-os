import type {AgentHook} from '@medsol/contracts';

export const Z6_AGENT_HOOKS:readonly AgentHook[]=[{
 id:'z6-brand-draft-policy-review',blueprintIds:['WF50'],agentId:'MKT-CONT-001',brainIds:['B02','B05'],
 trigger:'ON_REQUEST',reviewPermission:'agents:view',mode:'ADVISORY',
 description:'Explain the pinned Brand Master and approved voice on an internal draft and surface when it needs revalidation.',
}];
