import type {AgentHook} from '@medsol/contracts';

export const Z5B_AGENT_HOOKS:readonly AgentHook[]=[
 {id:'z5b-company-section-review',blueprintIds:['WF44'],agentId:'MKT-OPS-001',brainIds:['B01'],trigger:'WEEKLY',
  reviewPermission:'company:manage',mode:'ADVISORY',description:'Review stale published company sections using their latest approved changes.'},
 {id:'z5b-kit-reconciliation',blueprintIds:['WF70'],agentId:'MKT-OPS-001',brainIds:['B01'],trigger:'ON_REQUEST',
  reviewPermission:'config:view',mode:'ADVISORY',description:'Inspect versioned installed kit services and explicitly preserved tenant changes.'},
 {id:'z5b-owner-field-layouts',blueprintIds:['WF72'],agentId:'MKT-OPS-001',brainIds:['B01'],trigger:'ON_REQUEST',
  reviewPermission:'config:view',mode:'ADVISORY',description:'Describe bounded field rules and layouts for the native owner form.'},
 {id:'z5b-catalog-release',blueprintIds:['WF73'],agentId:'MKT-OPS-001',brainIds:['B01'],trigger:'ON_REQUEST',
  reviewPermission:'config:manage',mode:'ADVISORY',description:'Inspect applied canary and promotion evidence across settings and catalog owners.'},
 {id:'z5b-import-reconciliation',blueprintIds:['WF74'],agentId:'MKT-ANA-001',brainIds:['B07'],trigger:'ON_REQUEST',
  reviewPermission:'config:manage',mode:'ADVISORY',description:'Review frozen import batches and discrepancies recorded by native owners.'},
 {id:'z5b-kpi-history',blueprintIds:['WF75'],agentId:'MKT-ANA-001',brainIds:['B07'],trigger:'ON_REQUEST',
  reviewPermission:'reports:view',mode:'ADVISORY',description:'Compare authorized KPI snapshots and preserve missing observations.'},
 {id:'z5b-knowledge-library',blueprintIds:['S11'],agentId:'MKT-OPS-001',brainIds:['B08'],trigger:'ON_REQUEST',
  reviewPermission:'knowledge:view',mode:'ADVISORY',description:'Inspect approved source and teaching metadata under the current library permissions.'},
 {id:'z5b-offboarding-readiness',blueprintIds:['S12'],agentId:'MKT-OPS-001',brainIds:['B01'],trigger:'ON_REQUEST',
  reviewPermission:'settings:manage',mode:'ADVISORY',description:'Inspect internal offboarding readiness evidence without initiating deletion.'},
];
