import type {AgentHook} from '@medsol/contracts';
export const X4_AGENT_HOOKS:readonly AgentHook[]=[
 {id:'x4-kit-recommendation',blueprintIds:['WF70','S12'],agentId:'MKT-OPS-001',brainIds:['B01'],trigger:'ON_REQUEST',reviewPermission:'config:view',description:'Suggests functional and industry starter kits and their settings dry-run.',mode:'ADVISORY'},
 {id:'x4-config-impact-summary',blueprintIds:['WF72','WF73'],agentId:'MKT-OPS-001',brainIds:['B08'],trigger:'EVENT',eventType:'CONFIG_RELEASE_PROPOSED',reviewPermission:'config:view',description:'Shows exact version-bound organization settings proposals and custom field validation.',mode:'ADVISORY'},
 {id:'x4-import-quality-review',blueprintIds:['WF74'],agentId:'MKT-ANA-001',brainIds:['B07'],trigger:'ON_REQUEST',reviewPermission:'config:manage',description:'Checks normalized staged-row keys, duplicate errors and explicit consent evidence.',mode:'ADVISORY'},
 {id:'x4-support-triage-suggestion',blueprintIds:['WF76'],agentId:'MKT-OPS-001',brainIds:['B01'],trigger:'DAILY',reviewPermission:'support:view',description:'Highlights support tickets whose WF69 deadlines are at risk or overdue.',mode:'ADVISORY'},
 {id:'x4-subscription-usage',blueprintIds:['WF12'],agentId:'MKT-OPS-001',brainIds:['B01'],trigger:'ON_REQUEST',reviewPermission:'config:view',description:'Projects seat usage and the existing model budget without granting entitlements.',mode:'ADVISORY'}
];
