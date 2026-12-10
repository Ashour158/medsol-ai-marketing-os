import {isPermissionId,validateAgentHooks} from '@medsol/contracts';

export const R3F_AGENT_HOOKS=validateAgentHooks([
 {id:'r3f-tenant-workspace',blueprintIds:['E47','WF86','WF87'],agentId:'MKT-OPS-001',brainIds:['B04'],trigger:'ON_REQUEST',
  reviewPermission:'settings:view',mode:'ADVISORY',description:'Locate tenant setup, operator preferences and workspace help.'},
 {id:'r3f-guided-workspace',blueprintIds:['E49','WF89'],agentId:'MKT-OPS-001',brainIds:['B04'],trigger:'ON_REQUEST',
  reviewPermission:'dashboard:view',mode:'ADVISORY',description:'Find the native campaign, approvals, strategy and planning tabs.'},
 {id:'r4d-pilot-plan',blueprintIds:['WF91'],agentId:'MKT-OPS-001',brainIds:['B04'],trigger:'ON_REQUEST',
  reviewPermission:'settings:manage',mode:'ADVISORY',description:'Locate the pilot plan, quota and manual invoice records.'},
 {id:'r3f-workspace-usage',blueprintIds:['E48','WF88'],agentId:'MKT-ANA-001',brainIds:['B01'],trigger:'ON_REQUEST',
  reviewPermission:'reports:view',mode:'ADVISORY',description:'Inspect permissioned internal workspace usage totals.'},
],isPermissionId);
