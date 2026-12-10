import {R3F_AGENT_HOOKS} from './saas-foundations-agent-hooks.js';
import {AGENT_ROSTER} from '@medsol/agent-runtime';
import {TARGET_BRAINS,TARGET_ENGINES,TARGET_WORKFLOWS,isPermissionId,validateAgentHooks,type AgentHook} from '@medsol/contracts';
import {X3_AGENT_HOOKS} from './creative-rights-agent-hooks.js';
// Close-out Y2
import {Y2_AGENT_HOOKS} from './admin-data-agent-hooks.js';
// Close-out Z5
import {Z5_AGENT_HOOKS} from './field-expression-agent-hooks.js';
// Close-out Z5b
import {Z5B_AGENT_HOOKS} from './configuration-data-agent-hooks.js';
import {X4_AGENT_HOOKS} from './admin-config-agent-hooks.js';
// Close-out Z7
import {Z7_AGENT_HOOKS} from './workforce-runtime-agent-hooks.js';
// Close-out Z7b
import {Z7B_AGENT_HOOKS} from './agent-learning-agent-hooks.js';
import {X5_AGENT_HOOKS} from './workforce-agent-hooks.js';
// Close-out Y1
import {Y1_AGENT_HOOKS} from './content-lifecycle-agent-hooks.js';
import {X6_AGENT_HOOKS} from './channel-agent-hooks.js';
import {X2_AGENT_HOOKS,Y4_AGENT_HOOKS} from './events-field-agent-hooks.js';
import {K6_AGENT_HOOKS} from './k6-agent-hooks.js';
// Close-out Y5
// Close-out Z6
import {Z6_AGENT_HOOKS} from './brand-draft-agent-hooks.js';
// Close-out Z6b
import {Z6B_AGENT_HOOKS} from './brand-planning-agent-hooks.js';
import {Y5_AGENT_HOOKS} from './intelligence-quality-agent-hooks.js';
import {K9_AGENT_HOOKS} from './k9-agent-hooks.js';
import {K10_AGENT_HOOKS} from './k10-agent-hooks.js';
import {V25_AGENT_HOOKS} from './v25-agent-hooks.js';
// Close-out Z4
import {Z4_AGENT_HOOKS} from './work-cadence-agent-hooks.js';
// Close-out Z4b
import {Z4B_AGENT_HOOKS} from './cadence-routing-agent-hooks.js';
import {X1_AGENT_HOOKS,Y3_AGENT_HOOKS} from './work-planning-agent-hooks.js';

/**
 * Build-24 K7: the single registry of advisory agent hooks from every tranche.
 * Each tranche exports `<TRANCHE>_AGENT_HOOKS`; Claude appends one import + spread here
 * when merging it. Validation runs at module load, so a bad or duplicate hook fails startup
 * and tests instead of silently misrouting work. Hooks never create agents or authority.
 */
export const ALL_AGENT_HOOKS:readonly AgentHook[]=validateAgentHooks([
 ...V25_AGENT_HOOKS,
 ...K6_AGENT_HOOKS,
 ...X1_AGENT_HOOKS,
 ...Y3_AGENT_HOOKS,
 ...Z4_AGENT_HOOKS,
 // Close-out Z4b
 ...Z4B_AGENT_HOOKS,
 ...X2_AGENT_HOOKS,
 ...Y4_AGENT_HOOKS,
 ...X3_AGENT_HOOKS,
 ...X4_AGENT_HOOKS,
 ...Z5_AGENT_HOOKS,
 // Close-out Z5b
 ...Z5B_AGENT_HOOKS,
 // Close-out Y2
 ...Y2_AGENT_HOOKS,
 ...X5_AGENT_HOOKS,
 ...Z7_AGENT_HOOKS,
 // Close-out Z7b
 ...Z7B_AGENT_HOOKS,
 ...R3F_AGENT_HOOKS,
 ...X6_AGENT_HOOKS,
 ...K9_AGENT_HOOKS,
 ...K10_AGENT_HOOKS,
 // Close-out Y1
 ...Y1_AGENT_HOOKS,
 // Close-out Y5
 ...Y5_AGENT_HOOKS,
 ...Z6_AGENT_HOOKS,
 // Close-out Z6b
 ...Z6B_AGENT_HOOKS,
],isPermissionId);

/** IDs Build-24 must wire: every engine/workflow added since v2.2 (E37+ and WF42+). */
const BUILD24_SCOPE=/^(E(3[7-9]|4\d)|WF(4[2-9]|[5-8]\d))$/;

export function brainWiring(){
 const agentName=new Map(AGENT_ROSTER.map(a=>[a.id,a.name]));
 const brains=TARGET_BRAINS.map(b=>{
  const hooks=ALL_AGENT_HOOKS.filter(h=>h.brainIds.includes(b.id as never));
  return{id:b.id,name:b.name,canonicalAgentId:b.canonicalAgentId,canonicalAgentName:agentName.get(b.canonicalAgentId)??b.canonicalAgentId,
   hooks:hooks.map(h=>({id:h.id,agentId:h.agentId,trigger:h.trigger,blueprintIds:h.blueprintIds,description:h.description}))};
 });
 const agents=AGENT_ROSTER.map(a=>({id:a.id,name:a.name,hooks:ALL_AGENT_HOOKS.filter(h=>h.agentId===a.id).map(h=>h.id)}));
 const targets=[...TARGET_ENGINES,...TARGET_WORKFLOWS].filter(t=>BUILD24_SCOPE.test(t.id));
 const covered=new Set(ALL_AGENT_HOOKS.flatMap(h=>h.blueprintIds));
 const coverage=targets.map(t=>({id:t.id,name:t.name,state:t.state,wired:covered.has(t.id),
  hooks:ALL_AGENT_HOOKS.filter(h=>h.blueprintIds.includes(t.id)).map(h=>h.id)}));
 return{brains,agents,coverage,summary:{hooks:ALL_AGENT_HOOKS.length,targets:coverage.length,wired:coverage.filter(c=>c.wired).length,
  partial:coverage.filter(c=>c.state==='PARTIAL').length},mode:'ADVISORY' as const,createsAgents:false as const,externalEffectsAuthorized:false as const};
}
