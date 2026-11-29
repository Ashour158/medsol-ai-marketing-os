import type {AgentHook} from '@medsol/contracts';

/**
 * Close-out K10 hooks. Advisory only, backed by pure functions in custom-kpi.ts
 * (kpiStatus, evaluateKpi) and config-reporting.service.ts verification; they never apply
 * configuration, approve KPIs or change values themselves.
 */
export const K10_AGENT_HOOKS:readonly AgentHook[]=[
 {id:'k10-kpi-off-track-explainer',blueprintIds:['WF75','WF51'],agentId:'MKT-ANA-001',brainIds:['B07'],trigger:'WEEKLY',reviewPermission:'reports:view',
  description:'Lists approved custom KPIs that are off track or have no data, cites their source lineage, and proposes a review task; it never edits the KPI.',mode:'ADVISORY'},
 {id:'k10-kpi-definition-helper',blueprintIds:['WF75'],agentId:'MKT-ANA-001',brainIds:['B07','B09'],trigger:'ON_REQUEST',reviewPermission:'reports:manage',
  description:'Suggests a catalogued metric, window, target and warning level for a stated goal; a human saves it and a second person approves it.',mode:'ADVISORY'},
 {id:'k10-config-release-check',blueprintIds:['WF73','WF72'],agentId:'MKT-OPS-001',brainIds:['B04'],trigger:'ON_REQUEST',reviewPermission:'config:view',
  description:'Summarises what an approved configuration package will change and whether rollback is still possible; applying stays with an administrator.',mode:'ADVISORY'},
];
