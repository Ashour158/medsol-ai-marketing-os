import {TARGET_ENGINES,TARGET_WORKFLOWS,TARGET_STUDIOS} from './blueprint-v2.js';
/**
 * Build-24 shared contract: how a tranche declares that the canonical agents and
 * brains use its engine. Declarations are pure data. Claude's K7 tranche wires them
 * into the brain plan, the daily/weekly cadence and notifications. A hook never
 * creates a new executing agent, never grants authority and never causes an external
 * effect: every hook is ADVISORY and its output goes to human review.
 */
export const CANONICAL_AGENT_IDS=['MKT-CMO-001','MKT-OPS-001','MKT-STR-001','MKT-ANA-001','MKT-PM-001','MKT-GROWTH-001',
 'MKT-CRM-001','MKT-CONT-001','MKT-SOC-001','MKT-CREATIVE-001','MKT-BRAND-001','MKT-EVENT-001','MKT-SCI-001'] as const;
export type CanonicalAgentId=typeof CANONICAL_AGENT_IDS[number];
export const BRAIN_IDS=['B01','B02','B03','B04','B05','B06','B07','B08','B09','B10'] as const;
export type BrainId=typeof BRAIN_IDS[number];
export type HookTrigger='ON_REQUEST'|'DAILY'|'WEEKLY'|'EVENT';
export interface AgentHook{
 /** Unique, kebab-case, prefixed by tranche: e.g. 'x1-weekly-plan-proposal'. */
 id:string;
 /** Registry IDs this hook serves (engines E.., workflows WF..). At least one. */
 blueprintIds:readonly string[];
 /** Canonical agent that produces the advisory output. */
 agentId:CanonicalAgentId;
 /** Brains (cognitive aliases) that reason over it. */
 brainIds:readonly BrainId[];
 trigger:HookTrigger;
 /** Required when trigger is EVENT: an OutboxEvent/notification event type. */
 eventType?:string;
 /** Fine permission a human needs to see or act on the output. */
 reviewPermission:string;
 /** One sentence, plain language, shown in the AI workforce screen. */
 description:string;
 mode:'ADVISORY';
}
const BLUEPRINT_IDS:ReadonlySet<string>=new Set([...TARGET_ENGINES,...TARGET_WORKFLOWS,...TARGET_STUDIOS].map(row=>row.id));
/** Validates a tranche's hook list; throws with every problem listed. */
export function validateAgentHooks(hooks:readonly AgentHook[],isPermission:(p:string)=>boolean):readonly AgentHook[]{
 const errors:string[]=[];const seen=new Set<string>();
 for(const h of hooks){
  const at='hook '+String(h?.id);
  if(typeof h?.id!=='string'||!/^[a-z0-9]+(-[a-z0-9]+)+$/.test(h.id))errors.push(at+': id must be kebab-case with a tranche prefix');
  else if(seen.has(h.id))errors.push(at+': duplicate id');else seen.add(h.id);
  if(!Array.isArray(h.blueprintIds)||!h.blueprintIds.length||!h.blueprintIds.every(x=>BLUEPRINT_IDS.has(x)))errors.push(at+': blueprintIds must be registry IDs');
  if(!(CANONICAL_AGENT_IDS as readonly string[]).includes(h.agentId))errors.push(at+': agentId must be one of the 13 canonical agents');
  if(!Array.isArray(h.brainIds)||!h.brainIds.length||!h.brainIds.every(b=>(BRAIN_IDS as readonly string[]).includes(b)))errors.push(at+': brainIds must be B01–B10');
  if(!['ON_REQUEST','DAILY','WEEKLY','EVENT'].includes(h.trigger))errors.push(at+': invalid trigger');
  if(h.trigger==='EVENT'&&!(typeof h.eventType==='string'&&/^[A-Z][A-Z0-9_]{2,63}$/.test(h.eventType)))errors.push(at+': EVENT trigger needs an UPPER_SNAKE eventType');
  if(!isPermission(h.reviewPermission))errors.push(at+': reviewPermission must be a catalog permission');
  if(typeof h.description!=='string'||h.description.length<15||h.description.length>200)errors.push(at+': description 15–200 chars');
  if(h.mode!=='ADVISORY')errors.push(at+': mode must be ADVISORY');
 }
 if(errors.length)throw Error('Invalid agent hooks:\n- '+errors.join('\n- '));
 return hooks;
}
