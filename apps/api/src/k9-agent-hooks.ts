import type {AgentHook} from '@medsol/contracts';

/**
 * Close-out K9 hooks. Declarative and advisory: each is backed by a pure function in
 * workflow-studio-compiler.ts (compileStudioDraft, teamHandoverIssues, supervisionTransition)
 * and never creates agents, releases workflows or acts on runs by itself.
 */
export const K9_AGENT_HOOKS:readonly AgentHook[]=[
 {id:'k9-compile-explainer',blueprintIds:['WF29','WF30','WF80'],agentId:'MKT-OPS-001',brainIds:['B04'],trigger:'ON_REQUEST',reviewPermission:'workflow:view',
  description:'Explains each failed compile stage of a studio draft in plain language and proposes the smallest fix; the human edits and recompiles.',mode:'ADVISORY'},
 {id:'k9-team-composition',blueprintIds:['WF28'],agentId:'MKT-CMO-001',brainIds:['B01','B04'],trigger:'ON_REQUEST',reviewPermission:'workflow:view',
  description:'Suggests which canonical agents, in which order and with which typed handovers, fit a stated purpose; the human saves and compiles the team.',mode:'ADVISORY'},
 {id:'k9-stalled-run-watch',blueprintIds:['WF83'],agentId:'MKT-OPS-001',brainIds:['B07'],trigger:'DAILY',reviewPermission:'workflow:manage',
  description:'Lists offline workflow runs that are paused, blocked or waiting for approval for more than a day and proposes resume, guidance or termination for a supervisor.',
  mode:'ADVISORY'},
];
