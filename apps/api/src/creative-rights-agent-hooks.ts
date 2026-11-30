import type {AgentHook} from '@medsol/contracts';
export const X3_AGENT_HOOKS:readonly AgentHook[]=[
 {id:'x3-collateral-draft-fill',blueprintIds:['E41','WF46'],agentId:'MKT-CREATIVE-001',brainIds:['B05'],trigger:'ON_REQUEST',reviewPermission:'collateral:view',description:'Prepares a structured brand-pinned internal collateral preview for human review.',mode:'ADVISORY'},
 {id:'x3-placement-variants',blueprintIds:['E42'],agentId:'MKT-CREATIVE-001',brainIds:['B05'],trigger:'ON_REQUEST',reviewPermission:'creative:view',description:'Validates placement, crop and trim recipes without a claim of rendered media.',mode:'ADVISORY'},
 {id:'x3-rights-expiry-watch',blueprintIds:['E43','WF48','WF81'],agentId:'MKT-BRAND-001',brainIds:['B02'],trigger:'DAILY',reviewPermission:'ugc:view',description:'Checks licensed resource expiry, permitted scope and reviewed rights evidence.',mode:'ADVISORY'}
];
