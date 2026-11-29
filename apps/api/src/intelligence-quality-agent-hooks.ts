import type {AgentHook} from '@medsol/contracts';
export const Y5_AGENT_HOOKS:readonly AgentHook[]=[
 {id:'y5-context-import-review',blueprintIds:['WF44','E01'],agentId:'MKT-STR-001',brainIds:['B01'],
  trigger:'ON_REQUEST',reviewPermission:'company:view',description:'Reviews proposed fields and stale approved company context.',mode:'ADVISORY'},
 {id:'y5-voice-learning-digest',blueprintIds:['WF50'],agentId:'MKT-BRAND-001',brainIds:['B02'],
  trigger:'WEEKLY',reviewPermission:'brand:view',description:'Reviews approved brand voice guidelines and independently reviewed examples.',mode:'ADVISORY'},
 {id:'y5-trend-baseline',blueprintIds:['E44'],agentId:'MKT-ANA-001',brainIds:['B07'],
  trigger:'DAILY',reviewPermission:'trends:view',description:'Estimates rolling baseline and prior-year comparison from recorded observations.',mode:'ADVISORY'},
 {id:'y5-metric-reconciliation',blueprintIds:['WF66'],agentId:'MKT-ANA-001',brainIds:['B07'],
  trigger:'DAILY',reviewPermission:'quality:manage',description:'Compares reviewed metric sources while distinguishing missing and zero.',mode:'ADVISORY'},
 {id:'y5-knowledge-conflict',blueprintIds:['WF84'],agentId:'MKT-SCI-001',brainIds:['B08'],
  trigger:'WEEKLY',reviewPermission:'knowledge:manage',description:'Identifies conflicting key-value evidence for independent human review.',mode:'ADVISORY'},
 {id:'y5-capa-effectiveness',blueprintIds:['WF63','WF64'],agentId:'MKT-OPS-001',brainIds:['B01'],
  trigger:'DAILY',reviewPermission:'quality:manage',description:'Reviews corrective action evidence and internal safety procedure readiness.',mode:'ADVISORY'},
 {id:'y5-loyalty-journal',blueprintIds:['WF26'],agentId:'MKT-CRM-001',brainIds:['B07'],
  trigger:'WEEKLY',reviewPermission:'email:manage',description:'Projects balanced fictional points from independently approved ledger entries.',mode:'ADVISORY'}
];
