import {type AgentHook} from '@medsol/contracts';
/** Advisory hooks for the existing K7 registry; no new executing agents or workflow authority. */
export const X1_AGENT_HOOKS:readonly AgentHook[]=[
 {id:'x1-weekly-plan-proposal',blueprintIds:['E37','WF42'],agentId:'MKT-OPS-001',brainIds:['B01','B04'],trigger:'WEEKLY',reviewPermission:'tasks:view',description:'Prioritizes overdue and upcoming work and highlights current calendar and authorized budget/KPI signals.',mode:'ADVISORY'},
 {id:'x1-budget-variance-watch',blueprintIds:['E38','WF56'],agentId:'MKT-ANA-001',brainIds:['B07','B10'],trigger:'DAILY',reviewPermission:'budget:view',description:'Projects approved allocations, commitments and recorded invoices without mixing AI model costs.',mode:'ADVISORY'},
 {id:'x1-kpi-off-track',blueprintIds:['WF51'],agentId:'MKT-ANA-001',brainIds:['B07','B10'],trigger:'EVENT',eventType:'KPI_OFF_TRACK',reviewPermission:'budget:view',description:'Proposes a corrective work item for a measured off-track KPI, subject to human acceptance.',mode:'ADVISORY'},
 {id:'x1-launch-readiness-check',blueprintIds:['WF55'],agentId:'MKT-PM-001',brainIds:['B04','B10'],trigger:'ON_REQUEST',reviewPermission:'budget:view',description:'Highlights missing readiness evidence and current independent material review requirements.',mode:'ADVISORY'},
 {id:'x1-closeout-lessons',blueprintIds:['WF65'],agentId:'MKT-CMO-001',brainIds:['B09'],trigger:'EVENT',eventType:'CAMPAIGN_CLOSED',reviewPermission:'budget:view',description:'Reads accepted closeout evidence and lessons for human-reviewed planning proposals.',mode:'ADVISORY'},
 {id:'x1-request-triage-suggestion',blueprintIds:['E37'],agentId:'MKT-OPS-001',brainIds:['B04'],trigger:'ON_REQUEST',reviewPermission:'tasks:manage',description:'Highlights outstanding service requests and available work capacity for a manager to triage.',mode:'ADVISORY'}
];

// Close-out Y3: advisory only; native owners calculate and approve all results.
export const Y3_AGENT_HOOKS:readonly AgentHook[]=[
 {"id":"y3-recurring-work","blueprintIds":["E37","WF54"],"agentId":"MKT-OPS-001","brainIds":["B01","B04"],"trigger":"DAILY","reviewPermission":"tasks:view","description":"Review due recurring work and request delivery lineage.","mode":"ADVISORY"},
 {"id":"y3-procurement-variance","blueprintIds":["E38","WF56"],"agentId":"MKT-ANA-001","brainIds":["B07","B10"],"trigger":"DAILY","reviewPermission":"budget:view","description":"Review approved allocation changes and receipt variances.","mode":"ADVISORY"},
 {"id":"y3-kpi-review","blueprintIds":["WF51"],"agentId":"MKT-ANA-001","brainIds":["B07","B10"],"trigger":"WEEKLY","reviewPermission":"budget:view","description":"Review KPI history and monthly rollups.","mode":"ADVISORY"},
 {"id":"y3-launch-refresh","blueprintIds":["WF55"],"agentId":"MKT-PM-001","brainIds":["B04","B10"],"trigger":"DAILY","reviewPermission":"budget:view","description":"Flag missing or aging territorial launch evidence.","mode":"ADVISORY"},
 {"id":"y3-closeout-review","blueprintIds":["WF65"],"agentId":"MKT-CMO-001","brainIds":["B09"],"trigger":"ON_REQUEST","reviewPermission":"budget:view","description":"Review open obligations and accepted closeout lessons.","mode":"ADVISORY"},
];
