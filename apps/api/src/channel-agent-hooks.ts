import type {AgentHook} from '@medsol/contracts';
export const X6_AGENT_HOOKS:readonly AgentHook[]=[
 {id:'x6-connection-health',blueprintIds:['WF03','WF15'],agentId:'MKT-OPS-001',brainIds:['B01'],trigger:'ON_REQUEST',reviewPermission:'integrations:view',description:'Projects reviewed simulation connection health and verified status separately.',mode:'ADVISORY'},
 {id:'x6-ai-benchmark',blueprintIds:['WF13'],agentId:'MKT-OPS-001',brainIds:['B01'],trigger:'ON_REQUEST',reviewPermission:'integrations:view',description:'Shows fixture benchmark and canonical model budget without external calls.',mode:'ADVISORY'},
 {id:'x6-lead-review',blueprintIds:['WF57'],agentId:'MKT-CRM-001',brainIds:['B07'],trigger:'ON_REQUEST',reviewPermission:'leads:view',description:'Reviews synthetic lead progression, consent and handoff acknowledgment.',mode:'ADVISORY'},
 {id:'x6-website-findings',blueprintIds:['WF58'],agentId:'MKT-CONT-001',brainIds:['B08'],trigger:'ON_REQUEST',reviewPermission:'web:view',description:'Summarizes static checks on authorized stored HTML snapshots.',mode:'ADVISORY'},
 {id:'x6-advisory-ads',blueprintIds:['WF59'],agentId:'MKT-ANA-001',brainIds:['B07'],trigger:'ON_REQUEST',reviewPermission:'ads:view',description:'Reviews fixture pacing, fatigue and advisory recommendations without spend.',mode:'ADVISORY'},
 {id:'x6-education-preview',blueprintIds:['WF68'],agentId:'MKT-CRM-001',brainIds:['B07'],trigger:'ON_REQUEST',reviewPermission:'email:manage',description:'Previews consent-gated education sequence timing without delivery.',mode:'ADVISORY'}
];
