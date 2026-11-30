import type {AgentHook} from '@medsol/contracts';
// Close-out Y1
export const Y1_AGENT_HOOKS:readonly AgentHook[]=[
 {id:'y1-evergreen-review',blueprintIds:['WF60'],agentId:'MKT-CONT-001',brainIds:['B05'],
  trigger:'WEEKLY',reviewPermission:'creative:view',description:'Proposes keep, refresh or retirement from exact source and rights evidence.',mode:'ADVISORY'},
 {id:'y1-localization-readiness',blueprintIds:['WF67','E12','E13'],agentId:'MKT-CONT-001',brainIds:['B05'],
  trigger:'ON_REQUEST',reviewPermission:'creative:view',description:'Reports directional, glossary, factual and rights review gaps.',mode:'ADVISORY'},
 {id:'y1-template-fit',blueprintIds:['WF82'],agentId:'MKT-CREATIVE-001',brainIds:['B05'],
  trigger:'ON_REQUEST',reviewPermission:'creative:view',description:'Qualifies only actual structured renderer layers and fixture layouts.',mode:'ADVISORY'},
 {id:'y1-copy-variant',blueprintIds:['E10'],agentId:'MKT-CONT-001',brainIds:['B05'],
  trigger:'ON_REQUEST',reviewPermission:'creative:view',description:'Prepares bounded campaign copy for separate independent review.',mode:'ADVISORY'}
];
