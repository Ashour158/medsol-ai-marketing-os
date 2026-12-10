import type {AgentHook} from '@medsol/contracts';
export const Y2_AGENT_HOOKS:readonly AgentHook[]=[
 {id:'y2-kit-drift',blueprintIds:['WF70'],agentId:'MKT-OPS-001',brainIds:['B01'],trigger:'WEEKLY',
  reviewPermission:'config:view',description:'Review installed manifest drift and preserved configuration.',mode:'ADVISORY'},
 {id:'y2-import-quality',blueprintIds:['WF74'],agentId:'MKT-ANA-001',brainIds:['B07'],trigger:'ON_REQUEST',
  reviewPermission:'config:manage',description:'Review staged errors, consent and reconciled batch outcomes.',mode:'ADVISORY'},
 {id:'y2-seat-warning',blueprintIds:['WF12'],agentId:'MKT-OPS-001',brainIds:['B01'],trigger:'DAILY',
  reviewPermission:'settings:view',description:'Compare occupied seats with internal entitlement.',mode:'ADVISORY'},
 {id:'y2-sla-forecast',blueprintIds:['WF69'],agentId:'MKT-OPS-001',brainIds:['B01'],trigger:'DAILY',
  reviewPermission:'support:view',description:'Inspect pinned business deadlines and exceptions.',mode:'ADVISORY'},
 {id:'y2-vault-review',blueprintIds:['WF71'],agentId:'MKT-OPS-001',brainIds:['B08'],trigger:'ON_REQUEST',
  reviewPermission:'knowledge:view',description:'Inspect quarantined document metadata and review linkage.',mode:'ADVISORY'},
 {id:'y2-support-diagnostics',blueprintIds:['WF76'],agentId:'MKT-OPS-001',brainIds:['B01'],trigger:'ON_REQUEST',
  reviewPermission:'support:manage',description:'Review privacy-safe support evidence and worker health.',mode:'ADVISORY'},
];
