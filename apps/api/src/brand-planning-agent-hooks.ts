import type {AgentHook} from '@medsol/contracts';

export const Z6B_AGENT_HOOKS:readonly AgentHook[]=[
 {id:'z6b-branded-claim-lineage',blueprintIds:['E02','WF23'],agentId:'MKT-OPS-001',brainIds:['B01'],trigger:'ON_REQUEST',
  reviewPermission:'brand:view',mode:'ADVISORY',description:'Inspect versioned brand policies and reviewed claim source lineage.'},
 {id:'z6b-portable-tenant-archive',blueprintIds:['WF12'],agentId:'MKT-OPS-001',brainIds:['B01'],trigger:'ON_REQUEST',
  reviewPermission:'settings:manage',mode:'ADVISORY',description:'Inspect portable archive metadata and scope before tenant offboarding.'},
 {id:'z6b-portfolio-launch-evidence',blueprintIds:['WF25','WF55','WF67'],agentId:'MKT-PM-001',brainIds:['B01'],trigger:'ON_REQUEST',
  reviewPermission:'budget:view',mode:'ADVISORY',description:'Inspect portfolio stages, approved market entitlements and launch source drift.'},
 {id:'z6b-procurement-evidence',blueprintIds:['WF56','WF61','WF65'],agentId:'MKT-OPS-001',brainIds:['B01'],trigger:'ON_REQUEST',
  reviewPermission:'budget:view',mode:'ADVISORY',description:'Compare purchase revisions, matched invoice links and internal settlement evidence.'},
 {id:'z6b-content-series-and-memory',blueprintIds:['E12','WF60'],agentId:'MKT-OPS-001',brainIds:['B08'],trigger:'ON_REQUEST',
  reviewPermission:'creative:view',mode:'ADVISORY',description:'Reuse reviewed translation phrases and inspect internal content series.'},
 {id:'z6b-rights-and-advocacy',blueprintIds:['E43','WF48','WF81'],agentId:'MKT-OPS-001',brainIds:['B08'],trigger:'ON_REQUEST',
  reviewPermission:'ugc:view',mode:'ADVISORY',description:'Inspect manual advocacy records and independently reviewed resource evidence.'},
];
