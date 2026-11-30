/** Close-out K9: pure helpers for Workflow Studio (S09), Blueprint Studio (S10) and agent teams (WF28). */
export type StudioNode={id:string;type:string;agentId?:string;maxSeconds?:number;
 /** Close-out Z2 runtime parameters. */
 command?:"CREATE_TASK"|"NOTIFY_REQUESTER";engineId?:string;title?:string;items?:string[];delayMinutes?:number;maxIterations?:number;
 /** Close-out round 2 (E24): the step an "on failure" or "undo" node guards. */
 target?:string};
export type StudioGraph={id:string;version:number;nodes:StudioNode[];edges:{from:string;to:string}[]};
export type StepSetting={label:string;slaHours?:number|null;acceptance:string[]};
export type StageReport={stage:string;status:"PASS"|"WARN"|"FAIL"|"SKIPPED";issues:{code:string;nodeId?:string;detail:string}[]};
export type CompileReport={ok:boolean;stages:StageReport[];executableProfile:"OFFLINE_DAG"|"DESIGN_ONLY"|"INVALID";digest:string|null;signaturePayload:string|null;
 manifest:unknown;estimate:{steps:number;agentTasks:number;humanReviews:number;maxAgentSeconds:number;modelCalls:0};releaseSteps:string[]};
export type Layout=Record<string,{x:number;y:number}>;
export type Draft={id:string;kind:"WORKFLOW"|"TEAM";blueprintId:string;definitionVersion:number;title:string;description:string;graph:StudioGraph|Record<string,never>;
 /** Close-out round 2 (S09): saved canvas positions (presentation only). */
 layout?:Layout|null;
 stepSettings:Record<string,StepSetting>;team:{purpose:string;members:TeamMember[]}|null;compileReport:CompileReport|null;compiledDigest:string|null;status:string;
 version:number;updatedAt:string};
export type TeamMember={agentId:string;roleLabel:string;expectedVersion?:number;input:string;output:string};

/** Node types the offline executable profile accepts (the authoring lint knows more; those compile as design-only). */
export const NODE_TYPES=[["TRIGGER","Start"],["AGENT_TASK","Agent task"],["HUMAN_TASK","Human task"],["APPROVAL","Approval"],["PARALLEL","Split (parallel)"],
 ["JOIN","Join"],["END","End"],
 // Close-out Z2: internal runtime nodes
 ["SCHEDULE","Wait"],["DOMAIN_COMMAND","Internal action"],["LOOP_BOUNDED","Repeat for a list"],
 // Close-out round 2 (E24): attached recovery nodes (not connected; they name the step they guard)
 ["ERROR_HANDLER","On failure"],["COMPENSATE","Undo if the run fails"]] as const;
export const ATTACHED_TYPES=new Set(["ERROR_HANDLER","COMPENSATE"]);
/** Steps a recovery node may guard: on-failure guards actions, lists and reviews; undo guards actions and lists. */
export function recoveryTargets(g:Pick<StudioGraph,"nodes">,type:string){
 const allowed=type==="ERROR_HANDLER"?["DOMAIN_COMMAND","LOOP_BOUNDED","APPROVAL","HUMAN_TASK"]:type==="COMPENSATE"?["DOMAIN_COMMAND","LOOP_BOUNDED"]:[];
 return g.nodes.filter(n=>allowed.includes(n.type)).map(n=>n.id);
}
export const STAGE_LABELS:Record<string,string>={PARSE:"Read the design",TYPE_CHECK:"Check step types and contracts",DOMAIN_OWNER_CHECK:"Check owners and agents",
 POLICY_STATIC_CHECK:"Check policy (no external effects, human review)",GRAPH_CHECK:"Check the flow",COST_ESTIMATE:"Estimate effort and cost",SIMULATE:"Simulate",
 PACKAGE:"Package for signing"};
export const STATUS_LABELS:Record<StageReport["status"],string>={PASS:"Passed",WARN:"Passed with warnings",FAIL:"Failed",SKIPPED:"Not run"};
export function nodeTypeLabel(t:string){return NODE_TYPES.find(n=>n[0]===t)?.[1]??t.toLowerCase().replace(/_/g," ");}
export function profileLabel(p:CompileReport["executableProfile"]){
 return p==="OFFLINE_DAG"?"Ready to sign: runs on the bounded offline runtime after independent approval"
  :p==="DESIGN_ONLY"?"Design only: valid, but outside what the offline runtime can execute":"Not valid yet";
}

/** A linear starter: start → one step per entry → end; every agent step is followed by an approval. */
export function linearGraph(id:string,version:number,steps:readonly {type:"AGENT_TASK"|"HUMAN_TASK"|"APPROVAL";agentId?:string}[]):StudioGraph{
 const nodes:StudioNode[]=[{id:"start",type:"TRIGGER"}];
 steps.forEach((s,i)=>nodes.push({id:"step-"+String(i+1).padStart(2,"0"),type:s.type,...(s.agentId?{agentId:s.agentId}:{})}));
 nodes.push({id:"end",type:"END"});
 return{id,version,nodes,edges:nodes.slice(1).map((n,i)=>({from:nodes[i]!.id,to:n.id}))};
}
/** Edges as editable text, one "from -> to" per line. */
export function edgesToText(edges:readonly {from:string;to:string}[]){return edges.map(e=>e.from+" -> "+e.to).join("\n");}
export function parseEdgesText(text:string):{edges:{from:string;to:string}[];errors:string[]}{
 const edges:{from:string;to:string}[]=[],errors:string[]=[];
 text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean).forEach((line,i)=>{
  const m=/^([A-Za-z0-9_-]{1,80})\s*->\s*([A-Za-z0-9_-]{1,80})$/.exec(line);
  if(m)edges.push({from:m[1]!,to:m[2]!});else errors.push("Line "+(i+1)+': use "from -> to"');
 });
 return{edges,errors};
}

/** Blueprint Studio: structural difference between two graph versions. */
export function diffGraphs(a:StudioGraph,b:StudioGraph){
 const an=new Map(a.nodes.map(n=>[n.id,n])),bn=new Map(b.nodes.map(n=>[n.id,n]));
 const key=(e:{from:string;to:string})=>e.from+" -> "+e.to;
 const ae=new Set(a.edges.map(key)),be=new Set(b.edges.map(key));
 const same=(x:StudioNode,y:StudioNode)=>x.type===y.type&&(x.agentId??"")===(y.agentId??"")&&(x.maxSeconds??null)===(y.maxSeconds??null);
 return{
  addedNodes:[...bn.keys()].filter(k=>!an.has(k)).sort(),
  removedNodes:[...an.keys()].filter(k=>!bn.has(k)).sort(),
  changedNodes:[...an.keys()].filter(k=>bn.has(k)&&!same(an.get(k)!,bn.get(k)!)).sort(),
  addedEdges:[...be].filter(e=>!ae.has(e)).sort(),
  removedEdges:[...ae].filter(e=>!be.has(e)).sort(),
 };
}
export function diffIsEmpty(d:ReturnType<typeof diffGraphs>){return Object.values(d).every(v=>v.length===0);}

export const PACKAGE_FORMAT="medsol.blueprint-package/v1";
/** Exported package: the canonical graph and step contracts. The digest is informational; import always recompiles. */
export function exportPackage(d:Pick<Draft,"kind"|"blueprintId"|"definitionVersion"|"title"|"description"|"graph"|"stepSettings"|"team"|"compiledDigest">){
 return JSON.stringify({format:PACKAGE_FORMAT,kind:d.kind,blueprintId:d.blueprintId,definitionVersion:d.definitionVersion,title:d.title,description:d.description,
  graph:d.kind==="WORKFLOW"?d.graph:undefined,team:d.kind==="TEAM"?d.team:undefined,stepSettings:d.stepSettings,compiledDigest:d.compiledDigest},null,2);
}
export function parsePackage(text:string):{ok:true;value:{kind:"WORKFLOW"|"TEAM";blueprintId:string;definitionVersion:number;title:string;description:string;
 graph?:StudioGraph;team?:{purpose:string;members:TeamMember[]};stepSettings:Record<string,StepSetting>}}|{ok:false;error:string}{
 let v:unknown;
 try{v=JSON.parse(text);}catch{return{ok:false,error:"Not valid JSON"};}
 if(!v||typeof v!=="object"||Array.isArray(v))return{ok:false,error:"Package must be a JSON object"};
 const p=v as Record<string,unknown>;
 if(p.format!==PACKAGE_FORMAT)return{ok:false,error:"Unsupported package format; expected "+PACKAGE_FORMAT};
 if(p.kind!=="WORKFLOW"&&p.kind!=="TEAM")return{ok:false,error:"kind must be WORKFLOW or TEAM"};
 if(typeof p.blueprintId!=="string"||!Number.isInteger(p.definitionVersion)||typeof p.title!=="string")return{ok:false,error:"blueprintId, definitionVersion and title are required"};
 if(p.kind==="WORKFLOW"&&(!p.graph||typeof p.graph!=="object"))return{ok:false,error:"A workflow package needs its graph"};
 if(p.kind==="TEAM"&&(!p.team||typeof p.team!=="object"))return{ok:false,error:"A team package needs its members"};
 return{ok:true,value:{kind:p.kind,blueprintId:p.blueprintId,definitionVersion:p.definitionVersion as number,title:p.title,
  description:typeof p.description==="string"?p.description:"",...(p.kind==="WORKFLOW"?{graph:p.graph as StudioGraph}:{team:p.team as {purpose:string;members:TeamMember[]}}),
  stepSettings:(p.stepSettings&&typeof p.stepSettings==="object"?p.stepSettings:{}) as Record<string,StepSetting>}};
}

/** Typed handover check shown while editing a team (the server repeats it). */
export function handoverProblems(members:readonly TeamMember[]){
 const out:string[]=[];
 for(let i=1;i<members.length;i++)if(members[i-1]!.output!==members[i]!.input)
  out.push(members[i-1]!.roleLabel+" hands on "+members[i-1]!.output+" but "+members[i]!.roleLabel+" expects "+members[i]!.input);
 return out;
}

export type RunView={id:string;status:string;currentStep:string;version:number;blueprintId:string|null;paused:boolean;pausedFrom:string|null;
 steps:Record<string,number>;supervision:{action:string;reason:string;actorId:string;fromStatus:string;toStatus:string;at:string}[]};
/** Which supervision controls make sense for a run (the server enforces the same rules). */
export function allowedControls(r:Pick<RunView,"status"|"paused">){
 if(r.status==="COMPLETED"||r.status==="CANCELLED")return[] as const;
 if(r.paused)return["RESUME","TERMINATE","GUIDANCE"] as const;
 if(r.status==="BLOCKED")return["GUIDANCE"] as const;
 return["PAUSE","TERMINATE","GUIDANCE"] as const;
}
export function runStatusLabel(r:Pick<RunView,"status"|"paused"|"pausedFrom">){
 if(r.paused)return"Paused by a supervisor (was "+(r.pausedFrom??"running").toLowerCase().replace(/_/g," ")+")";
 return({RUNNING:"Running",WAITING_APPROVAL:"Waiting for approval",COMPLETED:"Completed",FAILED:"Failed",BLOCKED:"Blocked (release or ledger)",CANCELLED:"Terminated"} as Record<string,string>)[r.status]??r.status;
}

/* Close-out Z2 (S09): visual canvas helpers. Pure: layout, connect and remove operate on the same graph JSON. */
export const COMMAND_OWNERS={CREATE_TASK:"E37",NOTIFY_REQUESTER:"E24"} as const;
export const COMMAND_LABELS={CREATE_TASK:"Create a task for me",NOTIFY_REQUESTER:"Send me a notice"} as const;
/** Sensible defaults when a node becomes one of the runtime types. */
export function withTypeDefaults(n:StudioNode,type:string):StudioNode{
 const base:StudioNode={id:n.id,type,...(type==="AGENT_TASK"&&n.agentId?{agentId:n.agentId}:{})};
 if(type==="SCHEDULE")return{...base,delayMinutes:n.delayMinutes??60};
 if(type==="DOMAIN_COMMAND")return{...base,command:n.command??"CREATE_TASK",engineId:COMMAND_OWNERS[n.command??"CREATE_TASK"],title:n.title??"Follow up"};
 if(type==="LOOP_BOUNDED")return{...base,command:n.command??"CREATE_TASK",maxIterations:n.maxIterations??3,items:n.items??["First item"]};
 if(type==="ERROR_HANDLER")return{...base,command:n.command??"NOTIFY_REQUESTER",engineId:COMMAND_OWNERS[n.command??"NOTIFY_REQUESTER"],title:n.title??"A workflow step failed",target:n.target??""};
 if(type==="COMPENSATE")return{...base,title:n.title??"Run did not finish",target:n.target??""};
 return base;
}
/** True if adding from->to would create a cycle (the runtime only runs acyclic graphs). */
export function wouldCycle(edges:readonly {from:string;to:string}[],from:string,to:string){
 const next=new Map<string,string[]>();for(const e of edges)next.set(e.from,[...(next.get(e.from)??[]),e.to]);
 const seen=new Set<string>(),stack=[to];
 while(stack.length){const c=stack.pop()!;if(c===from)return true;if(seen.has(c))continue;seen.add(c);stack.push(...(next.get(c)??[]));}
 return false;
}
export function connect(g:StudioGraph,from:string,to:string):{graph:StudioGraph;error:string|null}{
 const type=(id:string)=>g.nodes.find(n=>n.id===id)?.type;
 if(from===to)return{graph:g,error:"A step cannot lead to itself"};
 if(!type(from)||!type(to))return{graph:g,error:"Unknown step"};
 if(type(to)==="TRIGGER")return{graph:g,error:"Nothing can lead into the start"};
 if(type(from)==="END")return{graph:g,error:"The end cannot lead anywhere"};
 if(ATTACHED_TYPES.has(type(from)!)||ATTACHED_TYPES.has(type(to)!))return{graph:g,error:"On-failure and undo steps are attached to a step, not connected"};
 if(g.edges.some(e=>e.from===from&&e.to===to))return{graph:g,error:"Already connected"};
 if(wouldCycle(g.edges,from,to))return{graph:g,error:"That would create a loop; use “Repeat for a list” instead"};
 return{graph:{...g,edges:[...g.edges,{from,to}]},error:null};
}
export const disconnect=(g:StudioGraph,from:string,to:string):StudioGraph=>({...g,edges:g.edges.filter(e=>!(e.from===from&&e.to===to))});
export const removeNode=(g:StudioGraph,id:string):StudioGraph=>({...g,nodes:g.nodes.filter(n=>n.id!==id),edges:g.edges.filter(e=>e.from!==id&&e.to!==id)});
/** Layered layout: column = longest path from a root, row = order within the column. */
export function layoutGraph(g:Pick<StudioGraph,"nodes"|"edges">,box={w:150,h:54,gapX:60,gapY:28}){
 const level=new Map<string,number>(g.nodes.map(n=>[n.id,0]));
 for(let pass=0;pass<g.nodes.length;pass++){let changed=false;
  for(const e of g.edges){const l=(level.get(e.from)??0)+1;if(level.has(e.to)&&l>(level.get(e.to)??0)&&l<=g.nodes.length){level.set(e.to,l);changed=true;}}
  if(!changed)break;}
 const rows=new Map<number,number>(),pos:Record<string,{x:number;y:number}>={};
 for(const n of g.nodes){const c=level.get(n.id)??0,r=rows.get(c)??0;rows.set(c,r+1);pos[n.id]={x:20+c*(box.w+box.gapX),y:20+r*(box.h+box.gapY)};}
 const cols=Math.max(1,...[...level.values()].map(v=>v+1)),maxRows=Math.max(1,...rows.values());
 return{pos,width:40+cols*(box.w+box.gapX),height:40+maxRows*(box.h+box.gapY),box};
}

/* Close-out round 2 (S09): drag-to-position. Saved positions override the automatic layout; the graph itself never changes. */
export const GRID=10,LAYOUT_MAX=5000;
const snap=(v:number)=>Math.min(LAYOUT_MAX,Math.max(0,Math.round(v/GRID)*GRID));
/** Final positions: saved ones where present, automatic ones for the rest; plus the canvas size that fits them all. */
export function positionsFor(g:Pick<StudioGraph,"nodes"|"edges">,saved:Layout|null|undefined){
 const auto=layoutGraph(g),pos:Layout={};
 for(const n of g.nodes)pos[n.id]=saved?.[n.id]??auto.pos[n.id]!;
 const xs=Object.values(pos).map(p=>p.x),ys=Object.values(pos).map(p=>p.y);
 return{pos,box:auto.box,width:Math.max(auto.width,(xs.length?Math.max(...xs):0)+auto.box.w+40),height:Math.max(auto.height,(ys.length?Math.max(...ys):0)+auto.box.h+40)};
}
/** Move one step (snapped to the grid, kept on the canvas). */
export function moveNode(layout:Layout|null|undefined,id:string,x:number,y:number):Layout{return{...(layout??{}),[id]:{x:snap(x),y:snap(y)}};}
/** Drop positions of steps that no longer exist (sent with the draft). */
export function pruneLayout(layout:Layout|null|undefined,g:Pick<StudioGraph,"nodes">):Layout|null{
 if(!layout)return null;const ids=new Set(g.nodes.map(n=>n.id));
 const kept=Object.fromEntries(Object.entries(layout).filter(([k])=>ids.has(k)));return Object.keys(kept).length?kept:null;
}
