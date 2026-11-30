import {isPermissionId,validateAgentHooks} from '@medsol/contracts';

export const R3F_AGENT_HOOKS=validateAgentHooks([
 {id:'r3f-tenant-workspace',blueprintIds:['E47','WF86','WF87'],agentId:'MKT-OPS-001',brainIds:['B04'],trigger:'ON_REQUEST',
  reviewPermission:'settings:view',mode:'ADVISORY',description:'Locate tenant setup, operator preferences and workspace help.'},
 {id:'r3f-workspace-usage',blueprintIds:['E48','WF88'],agentId:'MKT-ANA-001',brainIds:['B01'],trigger:'ON_REQUEST',
  reviewPermission:'reports:view',mode:'ADVISORY',description:'Inspect permissioned internal workspace usage totals.'},
],isPermissionId);
