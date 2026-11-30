import type {AgentHook} from '@medsol/contracts';

/** Build-24 K6 hooks. Declarative; K7 wires them into the brain plan and cadence. Every output is advisory. */
export const K6_AGENT_HOOKS:readonly AgentHook[]=[
 {id:'k6-context-gap-review',blueprintIds:['WF44','E01'],agentId:'MKT-STR-001',brainIds:['B02','B04'],trigger:'WEEKLY',reviewPermission:'company:view',
  description:'Lists unknown or stale sections of the marketing context and asks the owner to complete them.',mode:'ADVISORY'},
 {id:'k6-context-brief-for-agents',blueprintIds:['WF44','E01','E05'],agentId:'MKT-CMO-001',brainIds:['B01'],trigger:'ON_REQUEST',reviewPermission:'company:view',
  description:'Gives every plan the approved marketing context as data, citing its version, and marks unknowns.',mode:'ADVISORY'},
 {id:'k6-brand-foundation-proposal',blueprintIds:['WF50','E02'],agentId:'MKT-BRAND-001',brainIds:['B02'],trigger:'ON_REQUEST',reviewPermission:'brand:manage',
  description:'Proposes positioning, personality, palette, typography and a logo brief from the approved context.',mode:'ADVISORY'},
 {id:'k6-voice-score-drafts',blueprintIds:['WF50','E13'],agentId:'MKT-BRAND-001',brainIds:['B02','B05'],trigger:'EVENT',eventType:'CONTENT_DRAFT_GENERATED',reviewPermission:'brand:view',
  description:'Scores each new draft against the approved brand voice and explains what to change.',mode:'ADVISORY'},
 {id:'k6-regulated-precheck',blueprintIds:['E40','WF45'],agentId:'MKT-SCI-001',brainIds:['B08'],trigger:'ON_REQUEST',reviewPermission:'compliance:view',
  description:'Runs the approved rulebook checks on a material and lists failed and human-only checks.',mode:'ADVISORY'},
 {id:'k6-material-expiry-watch',blueprintIds:['WF45','E40'],agentId:'MKT-SCI-001',brainIds:['B08'],trigger:'DAILY',reviewPermission:'compliance:view',
  description:'Flags regulated materials due for re-review or past expiry, and references about to expire.',mode:'ADVISORY'},
 {id:'k6-trend-radar',blueprintIds:['E44','WF47'],agentId:'MKT-STR-001',brainIds:['B03','B04'],trigger:'DAILY',reviewPermission:'trends:view',
  description:'Ranks rising topics by relevance and safety and proposes which ones are worth a timely post.',mode:'ADVISORY'},
 {id:'k6-competitor-response',blueprintIds:['E44','WF77'],agentId:'MKT-STR-001',brainIds:['B03','B10'],trigger:'WEEKLY',reviewPermission:'trends:view',
  description:'Compares competitor activity with ours and proposes response ideas for human decision.',mode:'ADVISORY'},
 {id:'k6-safety-signal-routing',blueprintIds:['WF64'],agentId:'MKT-SCI-001',brainIds:['B08','B06'],trigger:'EVENT',eventType:'SAFETY_SIGNAL_DETECTED',reviewPermission:'quality:view',
  description:'Routes text with possible safety signals to the quality owner without assessing it.',mode:'ADVISORY'},
 {id:'k6-capa-follow-up',blueprintIds:['WF63'],agentId:'MKT-OPS-001',brainIds:['B01','B09'],trigger:'DAILY',reviewPermission:'quality:view',
  description:'Lists overdue corrective actions and suggests the next step for each owner.',mode:'ADVISORY'},
 {id:'k6-data-quality-check',blueprintIds:['WF66','E20'],agentId:'MKT-ANA-001',brainIds:['B07'],trigger:'DAILY',reviewPermission:'quality:view',
  description:'Runs measurement data-quality rules and opens a case for each new finding.',mode:'ADVISORY'},
];
