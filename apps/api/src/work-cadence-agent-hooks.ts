import type {AgentHook} from '@medsol/contracts';

export const Z4_AGENT_HOOKS:readonly AgentHook[]=[
 {
  id:'z4-recurring-work-cadence',blueprintIds:['E37'],agentId:'MKT-OPS-001',brainIds:['B01','B04'],
  trigger:'DAILY',reviewPermission:'tasks:view',mode:'ADVISORY',
  description:'Use occurrence receipts to explain due recurring work and the task deadlines created by the existing cadence worker.',
 },
 {
  id:'z4-support-clock-cadence',blueprintIds:['WF69','WF76'],agentId:'MKT-OPS-001',brainIds:['B04'],
  trigger:'DAILY',reviewPermission:'support:view',mode:'ADVISORY',
  description:'Flag an active support deadline for the existing operating brief and suppress notification while the SLA is paused.',
 },
];
