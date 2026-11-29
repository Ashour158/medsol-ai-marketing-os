import type {AgentHook} from '@medsol/contracts';

/** Build-24 K7: wiring for the v2.5 tranches merged on 29 Nov (WF54, WF69, WF80, WF84). Advisory only. */
export const V25_AGENT_HOOKS:readonly AgentHook[]=[
 {id:'v25-work-start-window-watch',blueprintIds:['WF54','E37'],agentId:'MKT-OPS-001',brainIds:['B01'],trigger:'DAILY',reviewPermission:'workflow:view',
  description:'Lists held or due workflow starts, pinned deadlines and blocked dependencies for the operations owner.',mode:'ADVISORY'},
 {id:'v25-assigned-review-reminder',blueprintIds:['WF54','E25'],agentId:'MKT-OPS-001',brainIds:['B01','B08'],trigger:'EVENT',eventType:'HUMAN_TASK_ASSIGNED',reviewPermission:'approvals:view',
  description:'Reminds the named independent reviewer of an assigned human gate and what changed since assignment.',mode:'ADVISORY'},
 {id:'v25-recurring-series-review',blueprintIds:['WF54'],agentId:'MKT-OPS-001',brainIds:['B04'],trigger:'WEEKLY',reviewPermission:'workflow:view',
  description:'Summarizes finite recurring runs, cancellations and occurrences waiting for review.',mode:'ADVISORY'},
 {id:'v25-sla-breach-forecast',blueprintIds:['WF69','E37'],agentId:'MKT-OPS-001',brainIds:['B01','B07'],trigger:'DAILY',reviewPermission:'tasks:view',
  description:'Forecasts business-hours SLA warnings and breaches so owners can act before they happen.',mode:'ADVISORY'},
 {id:'v25-output-acceptance-check',blueprintIds:['WF80','E13'],agentId:'MKT-OPS-001',brainIds:['B08'],trigger:'EVENT',eventType:'DAG_OUTPUT_COMPLETED',reviewPermission:'approvals:view',
  description:'Explains which exact output a reviewer is accepting and flags any change since review was requested.',mode:'ADVISORY'},
 {id:'v25-knowledge-conflict-triage',blueprintIds:['WF84','E05'],agentId:'MKT-SCI-001',brainIds:['B08','B09'],trigger:'EVENT',eventType:'KNOWLEDGE_CONFLICT_HELD',reviewPermission:'knowledge:manage',
  description:'Shows both conflicting sources side by side and asks a knowledge owner to resolve the hold.',mode:'ADVISORY'},
];
