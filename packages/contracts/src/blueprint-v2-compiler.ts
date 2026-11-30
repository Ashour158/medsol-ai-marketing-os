import {TARGET_ENGINES,TARGET_WORKFLOWS} from './blueprint-v2.js';

/**
 * Security-first AUTHORING validator for future Blueprint Studio.
 * This is not the executable workflow compiler. It has no database,
 * connector, model, tenant identity, or side-effect authority.
 */
export const BLUEPRINT_NODE_TYPES=[
 'TRIGGER','CONDITION','TRANSFORM','AGENT_TASK','DOMAIN_COMMAND','MCP_TOOL',
 'A2A_TASK','EVENT_WAIT','HUMAN_TASK','APPROVAL','SCHEDULE','PARALLEL',
 'JOIN','LOOP_BOUNDED','COMPENSATE','ERROR_HANDLER','END'
] as const;
export type BlueprintNodeType=typeof BLUEPRINT_NODE_TYPES[number];
/**
 * Close-out Z2: internal domain commands a released workflow may run. Each is owned by one engine and
 * writes only inside the tenant (no external effect). Anything else stays design-only.
 */
export const INTERNAL_DOMAIN_COMMANDS={CREATE_TASK:'E37',NOTIFY_REQUESTER:'E24'} as const;
export type InternalDomainCommand=keyof typeof INTERNAL_DOMAIN_COMMANDS;
export const isInternalDomainCommand=(c:unknown):c is InternalDomainCommand=>typeof c==='string'&&Object.hasOwn(INTERNAL_DOMAIN_COMMANDS,c);
/**
 * Close-out round 2 (E24): attached recovery nodes. They sit outside the main flow (no edges) and name the step they
 * guard with `target`. ERROR_HANDLER runs one internal command when its target fails or its review gate is rejected;
 * COMPENSATE undoes its target's internal command (cancel created tasks, send a correction notice) when the run fails,
 * is rejected or is terminated. Both run inside the tenant only.
 */
export const ATTACHED_NODE_TYPES=['COMPENSATE','ERROR_HANDLER'] as const;
export const ERROR_HANDLER_TARGETS=['DOMAIN_COMMAND','LOOP_BOUNDED','APPROVAL','HUMAN_TASK'] as const;
export const COMPENSATE_TARGETS=['DOMAIN_COMMAND','LOOP_BOUNDED'] as const;
export const isAttachedNodeType=(t:unknown)=>t==='COMPENSATE'||t==='ERROR_HANDLER';
export type BlueprintNode={id:string;type:BlueprintNodeType;engineId?:string;
 agentId?:string;workflowId?:string;sideEffect?:'NONE'|'REVERSIBLE_EXTERNAL'|'IRREVERSIBLE_EXTERNAL';
 maxIterations?:number;maxSeconds?:number;
 /** Close-out Z2 runtime parameters (validated below). */
 command?:InternalDomainCommand;title?:string;items?:string[];delayMinutes?:number;
 /** Close-out round 2 (E24): the guarded step of an attached recovery node. */
 target?:string};
export type BlueprintDraft={id:string;version:number;nodes:BlueprintNode[];
 edges:{from:string;to:string}[]};
export type BlueprintIssue={code:string;nodeId?:string;detail:string};
export type BlueprintLintResult={validDraft:boolean;deployAuthorized:false;
 executable:false;issues:BlueprintIssue[];nodeCount:number;edgeCount:number};
const knownEngines:ReadonlySet<string>=new Set<string>(TARGET_ENGINES.map(x=>x.id));
const knownWorkflows:ReadonlySet<string>=new Set<string>(TARGET_WORKFLOWS.map(x=>x.id));
const knownAgents=new Set(['MKT-CMO-001','MKT-OPS-001','MKT-STR-001',
 'MKT-ANA-001','MKT-PM-001','MKT-GROWTH-001','MKT-CRM-001','MKT-CONT-001',
 'MKT-SOC-001','MKT-CREATIVE-001','MKT-BRAND-001','MKT-EVENT-001','MKT-SCI-001']);
const types=new Set<string>(BLUEPRINT_NODE_TYPES);
/**
 * Validate shape, ownership references, bounded work and acyclic wiring.
 * Unsafe nodes are explicitly unsupported until the canonical WorkflowExecution
 * runtime can enforce approvals, idempotency, compensation and effects.
 */
export function lintBlueprintDraft(raw:unknown):BlueprintLintResult{
 const issues:BlueprintIssue[]=[];
 const fail=(code:string,detail:string,nodeId?:string)=>issues.push({
  code,detail,...(nodeId?{nodeId}:{})
 });
 if(!raw||typeof raw!=='object'||Array.isArray(raw)){
  fail('INVALID_DRAFT','Structured blueprint document is required');
  return{validDraft:false,deployAuthorized:false,executable:false,issues,nodeCount:0,edgeCount:0};
 }
 const v=raw as Record<string,unknown>;
 if(typeof v.id!=='string'||!/^[a-z0-9][a-z0-9-_]{2,79}$/i.test(v.id))
  fail('INVALID_ID','Stable blueprint identifier required');
 if(!Number.isSafeInteger(v.version)||(v.version as number)<1)
  fail('INVALID_VERSION','Positive integer definition version required');
 const ns=Array.isArray(v.nodes)?v.nodes:[];
 const es=Array.isArray(v.edges)?v.edges:[];
 if(ns.length<2||ns.length>100)fail('NODE_LIMIT','Blueprint needs 2-100 bounded nodes');
 if(es.length>200)fail('EDGE_LIMIT','Too many edges');
 if(!Array.isArray(v.nodes)||!Array.isArray(v.edges))fail('INVALID_GRAPH','Nodes and edges must be arrays');
 const ids=new Set<string>();
 const typed=new Map<string,string>();
 for(const untrusted of ns.slice(0,101)){
  if(!untrusted||typeof untrusted!=='object'||Array.isArray(untrusted)){
   fail('INVALID_NODE','Each node must be an object');continue;
  }
  const n=untrusted as Record<string,unknown>;
  const id=typeof n.id==='string'?n.id:'';
  if(!/^[a-zA-Z0-9_-]{1,80}$/.test(id)||ids.has(id)){
   fail('INVALID_OR_DUPLICATE_NODE_ID','Node ID missing or duplicated',id);continue;
  }
  ids.add(id);
  if(typeof n.type!=='string'||!types.has(n.type)){
   fail('UNKNOWN_NODE_TYPE','Unknown blueprint node type',id);continue;
  }
  typed.set(id,n.type);
  if(typeof n.engineId==='string'&&!knownEngines.has(n.engineId))
   fail('UNKNOWN_ENGINE','Engine reference not in canonical blueprint registry',id);
  if(typeof n.workflowId==='string'&&!knownWorkflows.has(n.workflowId))
   fail('UNKNOWN_WORKFLOW','Workflow reference not in canonical registry',id);
  if(typeof n.agentId==='string'&&!knownAgents.has(n.agentId))
   fail('UNKNOWN_AGENT','Only canonical agent IDs are permitted',id);
  if(n.type==='AGENT_TASK'&&!n.agentId)
   fail('MISSING_AGENT','Agent node requires a canonical agent ID',id);
  if(n.type==='DOMAIN_COMMAND'&&!n.engineId)
   fail('MISSING_DOMAIN_OWNER','Domain command requires its engine owner',id);
  if(n.type==='MCP_TOOL'||n.type==='A2A_TASK')
   fail('CONNECTOR_NOT_AVAILABLE','MCP/A2A execution is not configured',id);
  const plain=(t:unknown)=>typeof t==='string'&&t.trim().length>=3&&t.length<=160&&!/[\u0000-\u001f]/.test(t);
  if(n.type==='ERROR_HANDLER'){
   const ok=isInternalDomainCommand(n.command)&&n.engineId===INTERNAL_DOMAIN_COMMANDS[n.command]&&plain(n.title)&&n.items===undefined;
   if(!ok)fail('INVALID_ERROR_HANDLER','An error handler runs one allowlisted internal command (CREATE_TASK by E37, NOTIFY_REQUESTER by E24) with a 3-160 character title',id);
  }
  if(n.type==='COMPENSATE'&&(!plain(n.title)||n.command!==undefined||n.items!==undefined||n.engineId!==undefined))
   fail('INVALID_COMPENSATION','A compensation node needs only its target and a 3-160 character reason (title)',id);
  if(n.target!==undefined&&!isAttachedNodeType(n.type))
   fail('TARGET_OWNER_MISMATCH','Only error-handler and compensation nodes name a target',id);
  if(n.type==='DOMAIN_COMMAND'){
   // Close-out Z2: only allowlisted internal commands, run by their owning engine, with bounded text.
   const ok=isInternalDomainCommand(n.command)&&n.engineId===INTERNAL_DOMAIN_COMMANDS[n.command]&&plain(n.title)&&
    (n.sideEffect===undefined||n.sideEffect==='NONE')&&n.items===undefined;
   if(!ok)fail('DOMAIN_EXECUTION_NOT_AVAILABLE','Domain commands run only as an allowlisted internal command (CREATE_TASK by E37, NOTIFY_REQUESTER by E24) with a 3-160 character title',id);
  }
  if(n.type==='LOOP_BOUNDED'&&(!Number.isInteger(n.maxIterations)||
    (n.maxIterations as number)<1||(n.maxIterations as number)>20))
   fail('UNBOUNDED_ITERATION','Loop must have a maximum iteration count of 1-20',id);
  if(n.type==='LOOP_BOUNDED'&&n.command!==undefined&&(!isInternalDomainCommand(n.command)||!Array.isArray(n.items)||n.items.length<1||
    n.items.length>((n.maxIterations as number)||0)||!n.items.every(plain)))
   fail('INVALID_LOOP','A bounded loop runs one internal command over 1..maxIterations items of 3-160 characters',id);
  if(n.type==='SCHEDULE'&&n.delayMinutes!==undefined&&(!Number.isInteger(n.delayMinutes)||(n.delayMinutes as number)<1||(n.delayMinutes as number)>43200))
   fail('INVALID_SCHEDULE','A schedule waits 1-43200 whole minutes',id);
  if(n.sideEffect&&n.sideEffect!=='NONE')
   fail('EXTERNAL_EFFECT_BLOCKED','No external effects can execute from a design draft',id);
  if(n.type==='AGENT_TASK'&&n.maxSeconds!==undefined&&
    (!Number.isInteger(n.maxSeconds)||(n.maxSeconds as number)<1||(n.maxSeconds as number)>900))
   fail('INVALID_DEADLINE','Agent task deadline must be 1-900 seconds',id);
 }
 // Close-out round 2 (E24): attached nodes guard an existing step of an allowed type; at most one of each kind per step.
 const attached=new Set<string>();
 const byId=new Map<string,Record<string,unknown>>();
 for(const u of ns.slice(0,101))if(u&&typeof u==='object'&&!Array.isArray(u)&&typeof (u as {id?:unknown}).id==='string')byId.set((u as {id:string}).id,u as Record<string,unknown>);
 const guarded=new Set<string>();
 for(const [id,type] of typed){
  if(!isAttachedNodeType(type))continue;
  attached.add(id);
  const n=byId.get(id)!,target=typeof n.target==='string'?n.target:'';
  const tt=typed.get(target);
  const allowed:readonly string[]=type==='ERROR_HANDLER'?ERROR_HANDLER_TARGETS:COMPENSATE_TARGETS;
  if(!tt||!allowed.includes(tt))fail('INVALID_TARGET',(type==='ERROR_HANDLER'?'An error handler guards a command, loop, human task or approval':'A compensation undoes a command or loop')+' in this blueprint',id);
  if(guarded.has(type+':'+target))fail('DUPLICATE_RECOVERY','Only one '+(type==='ERROR_HANDLER'?'error handler':'compensation')+' per step',id);
  guarded.add(type+':'+target);
  if(es.some(e=>e&&typeof e==='object'&&((e as {from?:unknown}).from===id||(e as {to?:unknown}).to===id)))
   fail('ATTACHED_NODE_WIRED','Error-handler and compensation nodes are attached by target, not wired with edges',id);
 }
 if(![...typed.values()].includes('TRIGGER'))fail('NO_TRIGGER','Start trigger required');
 if(![...typed.values()].includes('END'))fail('NO_END','Terminal node required');
 const graph=new Map([...ids].map(id=>[id,[] as string[]]));
 const dedupe=new Set<string>();
 for(const rawEdge of es.slice(0,201)){
  if(!rawEdge||typeof rawEdge!=='object'||Array.isArray(rawEdge)){
   fail('INVALID_EDGE','Edge requires from and to node IDs');continue;
  }
  const e=rawEdge as Record<string,unknown>;
  if(typeof e.from!=='string'||typeof e.to!=='string'||!ids.has(e.from)||!ids.has(e.to)){
   fail('UNKNOWN_ENDPOINT','Edge references unknown node');continue;
  }
  if(e.from===e.to){fail('SELF_CYCLE','Self-loop prohibited in draft',e.from);continue;}
  const key=e.from+':'+e.to;
  if(dedupe.has(key)){fail('DUPLICATE_EDGE','Duplicate edge',e.from);continue;}
  dedupe.add(key);graph.get(e.from)!.push(e.to);
 }
 // Graphs are acyclic until the durable canonical workflow engine implements
 // explicit bounded-loop execution; LOOP_BOUNDED metadata alone is not enough.
 const colors=new Map<string,number>();
 const visit=(id:string):boolean=>{
  if(colors.get(id)===1)return true;
  if(colors.get(id)===2)return false;
  colors.set(id,1);
  for(const dest of graph.get(id)??[])if(visit(dest))return true;
  colors.set(id,2);return false;
 };
 for(const id of ids){if(visit(id)){fail('CYCLIC_GRAPH','Cyclic workflow requires durable loop runtime');break;}}
 for(const [id,type] of typed){
  if(type==='TRIGGER'&&es.some(e=>e?.to===id))fail('TRIGGER_HAS_INPUT','Start trigger cannot have incoming edges',id);
  if(type==='END'&&es.some(e=>e?.from===id))fail('END_HAS_OUTPUT','Terminal node cannot have outgoing edges',id);
 }
 // A single root, total reachability and guaranteed eventual END are
 // mandatory even for draft-only simulation. Otherwise unreachable human
 // approval and dangling branches could be hidden in an apparently valid DAG.
 const triggers=[...typed].filter(([,type])=>type==='TRIGGER').map(([id])=>id);
 if(triggers.length!==1)
  fail('SINGLE_TRIGGER_REQUIRED','Exactly one canonical trigger is required');
 const endings=[...typed].filter(([,type])=>type==='END').map(([id])=>id);
 if(triggers.length===1){
  const seen=new Set<string>();
  const queue=[triggers[0]!];
  while(queue.length){
   const next=queue.shift()!;
   if(seen.has(next))continue;
   seen.add(next);
   for(const child of graph.get(next)??[])if(!seen.has(child))queue.push(child);
  }
  for(const nodeId of ids)if(!seen.has(nodeId)&&!attached.has(nodeId))
   fail('UNREACHABLE_NODE','Node is not reachable from the only trigger',nodeId);
 }
 const reverse=new Map([...ids].map(nodeId=>[nodeId,[] as string[]]));
 for(const [parent,children] of graph)
  for(const child of children)reverse.get(child)?.push(parent);
 const reachesEnd=new Set<string>();
 const backward=[...endings];
 while(backward.length){
  const nodeId=backward.shift()!;
  if(reachesEnd.has(nodeId))continue;
  reachesEnd.add(nodeId);
  for(const parent of reverse.get(nodeId)??[])
   if(!reachesEnd.has(parent))backward.push(parent);
 }
 for(const nodeId of ids)if(!reachesEnd.has(nodeId)&&!attached.has(nodeId))
  fail('NO_TERMINAL_PATH','Every branch must eventually reach an END node',nodeId);
 // Node configuration must not smuggle effectful commands into a simulated
 // task. Runtime authorization will be a separate signed deployment contract.
 for(const untrusted of ns.slice(0,101)){
  if(!untrusted||typeof untrusted!=='object'||Array.isArray(untrusted))continue;
  const node=untrusted as Record<string,unknown>;
  const nodeId=typeof node.id==='string'?node.id:undefined;
  for(const key of Object.keys(node)){
   if(!['id','type','engineId','agentId','workflowId','sideEffect',
     'maxIterations','maxSeconds','command','title','items','delayMinutes','target'].includes(key))
    fail('UNRECOGNIZED_NODE_FIELD','Unknown node configuration is not permitted',nodeId);
  }
  if(node.sideEffect!==undefined&&node.sideEffect!=='NONE')
   fail('EFFECT_POLICY_DENIED','Drafts must explicitly have no side effects',nodeId);
  if(node.type!=='AGENT_TASK'&&node.agentId!==undefined)
   fail('AGENT_OWNER_MISMATCH','Only agent tasks may reference an agent',nodeId);
  if(node.type!=='LOOP_BOUNDED'&&node.maxIterations!==undefined)
   fail('LOOP_BOUND_MISMATCH','Iteration bound belongs only to loop design nodes',nodeId);
  if(node.type!=='AGENT_TASK'&&node.maxSeconds!==undefined)
   fail('DEADLINE_OWNER_MISMATCH','Agent deadline belongs only to agent tasks',nodeId);
 }
 return{validDraft:issues.length===0,deployAuthorized:false,executable:false,
  issues,nodeCount:ns.length,edgeCount:es.length};
}
