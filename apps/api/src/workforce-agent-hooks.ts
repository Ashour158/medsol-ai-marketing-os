import type {AgentHook} from '@medsol/contracts';
export const X5_AGENT_HOOKS:readonly AgentHook[]=[
 {id:'x5-profile-qualification',blueprintIds:['WF27','WF78','S08'],agentId:'MKT-OPS-001',brainIds:['B01'],trigger:'ON_REQUEST',reviewPermission:'agents:manage',description:'Reviews held-out simulation evidence for canonical agent profiles.',mode:'ADVISORY'},
 {id:'x5-chat-task-preview',blueprintIds:['WF79'],agentId:'MKT-OPS-001',brainIds:['B01'],trigger:'ON_REQUEST',reviewPermission:'workforce:view',description:'Prepares human-confirmed canonical work requests from simulated conversations.',mode:'ADVISORY'},
 {id:'x5-document-review',blueprintIds:['WF71'],agentId:'MKT-SCI-001',brainIds:['B08'],trigger:'ON_REQUEST',reviewPermission:'knowledge:manage',description:'Routes authorized text into existing quarantined knowledge intake.',mode:'ADVISORY'},
 {id:'x5-supervision-review',blueprintIds:['WF83'],agentId:'MKT-OPS-001',brainIds:['B01'],trigger:'ON_REQUEST',reviewPermission:'workforce:manage',description:'Reviews pending runs and simulation profile pause controls.',mode:'ADVISORY'},
 {id:'x5-workforce-summary',blueprintIds:['WF85'],agentId:'MKT-ANA-001',brainIds:['B07'],trigger:'ON_REQUEST',reviewPermission:'workforce:view',description:'Summarizes recorded simulation preview and acceptance counts.',mode:'ADVISORY'}
];
