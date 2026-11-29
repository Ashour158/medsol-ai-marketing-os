import type {AgentHook} from '@medsol/contracts';

export const Z4_AGENT_HOOKS:readonly AgentHook[]=[
 {
  id:'z4-personal-brief-schedule',blueprintIds:['WF42'],agentId:'MKT-OPS-001',brainIds:['B01','B04'],
  trigger:'DAILY',reviewPermission:'dashboard:view',mode:'ADVISORY',
  description:'Direct subscribed operators to their role-scoped daily operating brief through the existing personal notification queue.',
 },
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
 {
  id:'z4-recurring-work-review',blueprintIds:['WF54'],agentId:'MKT-OPS-001',brainIds:['B04'],
  trigger:'ON_REQUEST',reviewPermission:'tasks:view',mode:'ADVISORY',
  description:'Use signed recurring workflow and reassignment receipts to explain the active independent reviewer on a pending gate.',
 },
 {
  id:'z4-corrective-follow-up',blueprintIds:['WF63'],agentId:'MKT-OPS-001',brainIds:['B04'],
  trigger:'DAILY',reviewPermission:'quality:manage',mode:'ADVISORY',
  description:'Surface due independent effectiveness reviews and help operators trace reopened corrective actions.',
 },
];
