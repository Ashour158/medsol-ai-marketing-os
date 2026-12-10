import type {AgentHook} from '@medsol/contracts';

export const Z4B_AGENT_HOOKS:readonly AgentHook[]=[
 {
  id:'z4b-work-week-rollover',blueprintIds:['E37'],agentId:'MKT-OPS-001',brainIds:['B04'],
  trigger:'WEEKLY',reviewPermission:'tasks:view',mode:'ADVISORY',
  description:'Show open tasks retained in the new planning week with the original SLA deadline.',
 },
 {
  id:'z4b-expedited-trend-review',blueprintIds:['WF47'],agentId:'MKT-CONT-001',brainIds:['B03','B05'],
  trigger:'ON_REQUEST',reviewPermission:'creative:approve',mode:'ADVISORY',
  description:'Show the assigned independent creative reviewer the current trend draft and review deadline.',
 },
 {
  id:'z4b-specialist-safety-routing',blueprintIds:['WF64'],agentId:'MKT-OPS-001',brainIds:['B04'],
  trigger:'DAILY',reviewPermission:'quality:manage',mode:'ADVISORY',
  description:'Surface the restricted safety queue and overdue acknowledgments for eligible specialists.',
 },
 {
  id:'z4b-daily-metric-reconciliation',blueprintIds:['WF66'],agentId:'MKT-ANA-001',brainIds:['B04'],
  trigger:'DAILY',reviewPermission:'quality:manage',mode:'ADVISORY',
  description:'Surface recorded daily comparisons and missing or discrepant reviewed metrics.',
 },
 {
  id:'z4b-market-sla-escalation',blueprintIds:['WF69'],agentId:'MKT-OPS-001',brainIds:['B04'],
  trigger:'DAILY',reviewPermission:'notifications:view',mode:'ADVISORY',
  description:'Point the responsible queues to breached SLA deadlines and the pinned support calendar.',
 },
];
