import {isPermissionId,validateAgentHooks} from '@medsol/contracts';

export const Z7B_AGENT_HOOKS=validateAgentHooks([
 {id:'z7b-skill-rollout',blueprintIds:['E23','WF31'],agentId:'MKT-OPS-001',brainIds:['B01'],trigger:'ON_REQUEST',
  reviewPermission:'agents:manage',mode:'ADVISORY',description:'Inspect the reviewed skill, canary evidence and audited rollback history.'},
 {id:'z7b-runtime-teaching',blueprintIds:['WF78','WF85'],agentId:'MKT-ANA-001',brainIds:['B01'],trigger:'ON_REQUEST',
  reviewPermission:'workforce:view',mode:'ADVISORY',description:'Review recorded execution scores and held-out teaching coverage.'},
 {id:'z7b-runtime-dispatch',blueprintIds:['WF27','S08'],agentId:'MKT-OPS-001',brainIds:['B01'],trigger:'ON_REQUEST',
  reviewPermission:'workforce:view',mode:'ADVISORY',description:'Inspect the canonical dispatch policy and the existing runtime ledger.'},
 {id:'z7b-signed-blueprint-kits',blueprintIds:['WF30','S10'],agentId:'MKT-OPS-001',brainIds:['B01'],trigger:'ON_REQUEST',
  reviewPermission:'workflow:view',mode:'ADVISORY',description:'Inspect exact signed workflow kit dependencies and isolated sandbox results.'},
],isPermissionId);
