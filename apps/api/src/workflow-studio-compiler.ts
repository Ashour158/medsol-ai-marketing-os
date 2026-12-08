import {BadRequestException,ConflictException} from '@nestjs/common';
import {lintBlueprintDraft,simulateBlueprintDraft,type BlueprintIssue} from '@medsol/contracts';
import {AGENT_ROSTER} from '@medsol/agent-runtime';
import {offlineDagDigest,parseOfflineDagManifest,handoverInputValid,type OfflineDagManifest} from './r3g-offline-dag.js';
export {handoverInputValid};

/**
 * Close-out K9: the Workflow/Blueprint Studio compile pipeline (blueprint Part II §13.3).
 * Pure and deterministic. It reuses the canonical authoring lint, the simulator and the
 * offline executable profile; it never signs, stages, promotes or runs anything. The output
 * manifest digest is what a separately trusted key holder signs offline before the existing
 * governed release path (propose → independent approve → activate) can accept it.
 */
export const COMPILE_STAGES=['PARSE','TYPE_CHECK','DOMAIN_OWNER_CHECK','POLICY_STATIC_CHECK','GRAPH_CHECK','COST_ESTIMATE','SIMULATE','PACKAGE'] as const;
export type CompileStage=typeof COMPILE_STAGES[number];
export type StageStatus='PASS'|'WARN'|'FAIL'|'SKIPPED';
export type StageReport={stage:CompileStage;status:StageStatus;issues:BlueprintIssue[]};
/** What happens after a successful compile, outside the studio. */
export const RELEASE_STEPS=[
 'SIGN: a separately trusted key holder signs the manifest digest offline',
 'STAGE: an administrator proposes the signed release',
 'PROMOTE: a different administrator approves, then activates it',
 'RUN / OBSERVE: runs are pinned to the release digest and can be paused, resumed or terminated',
 'ROLLBACK / RETIRE: revoke the release; in-flight runs block on their next step',
] as const;

const STAGE_OF:Record<string,CompileStage>={
 INVALID_DRAFT:'PARSE',INVALID_GRAPH:'PARSE',
 INVALID_ID:'TYPE_CHECK',INVALID_VERSION:'TYPE_CHECK',NODE_LIMIT:'TYPE_CHECK',EDGE_LIMIT:'TYPE_CHECK',INVALID_NODE:'TYPE_CHECK',
 INVALID_OR_DUPLICATE_NODE_ID:'TYPE_CHECK',UNKNOWN_NODE_TYPE:'TYPE_CHECK',MISSING_AGENT:'TYPE_CHECK',INVALID_DEADLINE:'TYPE_CHECK',
 UNBOUNDED_ITERATION:'TYPE_CHECK',INVALID_STEP_SETTINGS:'TYPE_CHECK',MISSING_ACCEPTANCE:'TYPE_CHECK',
 UNKNOWN_ENGINE:'DOMAIN_OWNER_CHECK',UNKNOWN_WORKFLOW:'DOMAIN_OWNER_CHECK',UNKNOWN_AGENT:'DOMAIN_OWNER_CHECK',MISSING_DOMAIN_OWNER:'DOMAIN_OWNER_CHECK',
 EXTERNAL_EFFECT_BLOCKED:'POLICY_STATIC_CHECK',CONNECTOR_NOT_AVAILABLE:'POLICY_STATIC_CHECK',DOMAIN_EXECUTION_NOT_AVAILABLE:'POLICY_STATIC_CHECK',
 OUTSIDE_OFFLINE_PROFILE:'POLICY_STATIC_CHECK',
};
/** Advisory codes: reported, but they do not fail the compile. */
const WARNING_CODES=new Set(['MISSING_ACCEPTANCE']);

export type StepSetting={label:string;slaHours:number|null;acceptance:string[];handover?:{input:string;output:string}};
const SETTING_NODE_TYPES=new Set(['AGENT_TASK','HUMAN_TASK','APPROVAL']);

/** Typed step contract (label, SLA, acceptance criteria) for agent, human and approval steps. */
const TYPE_NAME=/^[A-Z][A-Za-z0-9]{2,40}(\.v[0-9]{1,3})?$/;
/** Part XV (WF28): checks the handovers of the nearest upstream agents against the expected input.
 * One type: every upstream agent hands on that type. Several types (a join): the parallel branches together hand on
 * exactly that set, one type each, so no branch is missing, duplicated or of an unexpected type. */
export function handoverInputSatisfied(expected:string,received:readonly {stepKey:string;type:string|null;digest:string|null}[]):{ok:true}|{ok:false;stepKey:string|null;reason:string}{
 const missing=received.find(r=>!r.type||!r.digest);
 if(missing)return{ok:false,stepKey:missing.stepKey,reason:'Handover from '+missing.stepKey+' is missing'};
 const types=expected.split('+');
 if(types.length===1){
  const wrong=received.find(r=>r.type!==expected);
  // The first member receives the run's own brief (no upstream agent), as before.
  return wrong?{ok:false,stepKey:wrong.stepKey,reason:'Handover from '+wrong.stepKey+' is '+wrong.type+' but '+expected+' is expected'}:{ok:true};
 }
 const want=[...types].sort(),got=received.map(r=>r.type!).sort();
 if(want.length===got.length&&want.every((t,i)=>t===got[i]))return{ok:true};
 const extra=received.find(r=>!types.includes(r.type!));
 return{ok:false,stepKey:extra?.stepKey??null,reason:'Parallel handovers '+(got.join('+')||'none')+' do not match the expected '+want.join('+')+' (one type per branch)'};
}
export function parseStepSettings(raw:unknown,nodes:readonly {id:string;type:string}[]):Record<string,StepSetting>{
 if(raw===undefined||raw===null)return{};
 if(typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException('stepSettings must be an object keyed by node id');
 const byId=new Map(nodes.map(n=>[n.id,n.type]));
 const out:Record<string,StepSetting>={};
 const entries=Object.entries(raw as Record<string,unknown>);
 if(entries.length>100)throw new BadRequestException('stepSettings: at most 100 steps');
 for(const [id,value] of entries){
  const type=byId.get(id);
  if(!type)throw new BadRequestException('stepSettings: unknown step '+id);
  if(!SETTING_NODE_TYPES.has(type))throw new BadRequestException('stepSettings: '+id+' is a '+type+'; only agent, human and approval steps take settings');
  if(!value||typeof value!=='object'||Array.isArray(value))throw new BadRequestException('stepSettings.'+id+' must be an object');
  const v=value as Record<string,unknown>;
  const bad=Object.keys(v).filter(k=>!['label','slaHours','acceptance',...(type==='AGENT_TASK'?['handover']:[])].includes(k));
  if(bad.length)throw new BadRequestException('stepSettings.'+id+': unknown field(s) '+bad.join(', '));
  const label=typeof v.label==='string'?v.label.trim():'';
  if(label.length<2||label.length>80)throw new BadRequestException('stepSettings.'+id+'.label: 2-80 characters');
  const sla=v.slaHours===undefined||v.slaHours===null?null:v.slaHours;
  if(sla!==null&&(!Number.isInteger(sla)||(sla as number)<1||(sla as number)>720))
   throw new BadRequestException('stepSettings.'+id+'.slaHours: whole hours 1-720');
  const acc=v.acceptance===undefined?[]:v.acceptance;
  if(!Array.isArray(acc)||acc.length>10||acc.some(a=>typeof a!=='string'||a.trim().length<3||a.length>200))
   throw new BadRequestException('stepSettings.'+id+'.acceptance: up to 10 criteria of 3-200 characters');
  const h=v.handover as {input?:unknown;output?:unknown}|undefined;
  if(h!==undefined&&(!h||typeof h.input!=='string'||typeof h.output!=='string'||!handoverInputValid(h.input)||!TYPE_NAME.test(h.output)))
   throw new BadRequestException('stepSettings.'+id+'.handover: input and output type names such as MarketResearchPack.v1 (after a join, the input may list one type per branch joined with +, e.g. MarketResearchPack.v1+CreativeConcept.v1)');
  out[id]={label,slaHours:sla as number|null,acceptance:(acc as string[]).map(a=>a.trim()),...(h?{handover:{input:h.input as string,output:h.output as string}}:{})};
 }
 return out;
}

export type CompileReport={
 ok:boolean;stages:StageReport[];executableProfile:'OFFLINE_DAG'|'DESIGN_ONLY'|'INVALID';
 manifest:OfflineDagManifest|null;digest:string|null;signaturePayload:string|null;
 estimate:{steps:number;agentTasks:number;humanReviews:number;maxAgentSeconds:number;modelCalls:0;estimatedModelCost:'NONE_DETERMINISTIC_PROFILE'};
 steps:{nodeId:string;type:string;order:number;agentId:string|null;predecessors:string[]}[];
 releaseSteps:readonly string[];signed:false;executionAuthorized:false;externalEffectsAuthorized:false;
};

const messageOf=(e:unknown)=>e instanceof Error?e.message:String(e);

export function compileStudioDraft(graph:unknown,stepSettingsRaw?:unknown,canaryPercent=100):CompileReport{
 const issues:BlueprintIssue[]=[];
 const lint=lintBlueprintDraft(graph);
 issues.push(...lint.issues);
 const nodes=lint.validDraft?(graph as {nodes:{id:string;type:string;agentId?:string;maxSeconds?:number}[]}).nodes:[];
 let settings:Record<string,StepSetting>={};
 if(lint.validDraft){
  try{settings=parseStepSettings(stepSettingsRaw,nodes);}
  catch(e){issues.push({code:'INVALID_STEP_SETTINGS',detail:messageOf(e)});}
  for(const n of nodes)if((n.type==='HUMAN_TASK'||n.type==='APPROVAL')&&!(settings[n.id]?.acceptance.length))
   issues.push({code:'MISSING_ACCEPTANCE',nodeId:n.id,detail:'Add acceptance criteria so the reviewer knows what to check'});
 }
 const sim=lint.validDraft?simulateBlueprintDraft(graph):null;
 if(sim&&sim.status!=='SIMULATED')for(const i of sim.issues)if(!issues.some(x=>x.code===i.code))issues.push(i);
 let manifest:OfflineDagManifest|null=null;
 if(sim?.status==='SIMULATED'){
  try{
   // Close-out Z2: step settings become signed step contracts (deadline + acceptance enforced at run time).
   manifest=parseOfflineDagManifest({draft:graph,canaryPercent,maxSteps:Math.min(32,Math.max(2,nodes.length)),executionMode:'DETERMINISTIC_NO_MODEL',
    ...(Object.keys(settings).length?{stepContracts:settings}:{})});
  }catch(e){issues.push({code:'OUTSIDE_OFFLINE_PROFILE',detail:'Outside the executable offline profile: '+messageOf(e)});}
 }
 const stageIssues=(stage:CompileStage)=>issues.filter(i=>(STAGE_OF[i.code]??'GRAPH_CHECK')===stage);
 const status=(list:BlueprintIssue[]):StageStatus=>list.some(i=>!WARNING_CODES.has(i.code))?'FAIL':list.length?'WARN':'PASS';
 const parseFailed=!graph||typeof graph!=='object'||Array.isArray(graph);
 const stages:StageReport[]=[];
 for(const stage of ['PARSE','TYPE_CHECK','DOMAIN_OWNER_CHECK','POLICY_STATIC_CHECK','GRAPH_CHECK'] as const){
  const list=stageIssues(stage);
  stages.push({stage,status:parseFailed&&stage!=='PARSE'?'SKIPPED':status(list),issues:list});
 }
 const designOk=stages.every(s=>s.status==='PASS'||s.status==='WARN');
 const agentNodes=nodes.filter(n=>n.type==='AGENT_TASK');
 const estimate={steps:sim?.stepCount??0,agentTasks:agentNodes.length,humanReviews:nodes.filter(n=>n.type==='HUMAN_TASK'||n.type==='APPROVAL').length,
  maxAgentSeconds:agentNodes.reduce((t,n)=>t+(n.maxSeconds??45),0),modelCalls:0 as const,estimatedModelCost:'NONE_DETERMINISTIC_PROFILE' as const};
 stages.push({stage:'COST_ESTIMATE',status:lint.validDraft?'PASS':'SKIPPED',issues:[]});
 stages.push({stage:'SIMULATE',status:sim?.status==='SIMULATED'?'PASS':lint.validDraft?'FAIL':'SKIPPED',issues:[]});
 stages.push({stage:'PACKAGE',status:manifest&&designOk?'PASS':'SKIPPED',issues:[]});
 const digest=manifest&&designOk?offlineDagDigest(manifest):null;
 return{
  ok:designOk&&!!manifest,stages,
  executableProfile:manifest&&designOk?'OFFLINE_DAG':lint.validDraft?'DESIGN_ONLY':'INVALID',
  manifest:digest?manifest:null,digest,signaturePayload:digest?'medsol-r3g-dag-signature-v1\n'+digest:null,
  estimate,steps:(sim?.steps??[]).map(s=>({nodeId:s.nodeId,type:s.nodeType,order:s.order,agentId:s.agentId,predecessors:s.predecessors})),
  releaseSteps:RELEASE_STEPS,signed:false,executionAuthorized:false,externalEffectsAuthorized:false,
 };
}

/**
 * Close-out round 2 (S09): saved canvas positions, keyed by node id. Presentation only: the layout is never part of the
 * graph, the compile report or the signed manifest. Positions for nodes no longer in the graph are dropped.
 */
export const LAYOUT_MAX=5000;
export function parseLayout(raw:unknown,nodeIds:readonly string[]):Record<string,{x:number;y:number}>|null{
 if(raw===undefined||raw===null)return null;
 if(typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException('layout must be an object keyed by step id');
 const entries=Object.entries(raw as Record<string,unknown>);
 if(entries.length>100)throw new BadRequestException('layout: at most 100 steps');
 const out:Record<string,{x:number;y:number}>={};
 for(const [id,p] of entries){
  const v=p as {x?:unknown;y?:unknown}|null;
  if(!v||typeof v!=='object'||Object.keys(v).some(k=>k!=='x'&&k!=='y')||!Number.isInteger(v.x)||!Number.isInteger(v.y)||
   (v.x as number)<0||(v.y as number)<0||(v.x as number)>LAYOUT_MAX||(v.y as number)>LAYOUT_MAX)
   throw new BadRequestException('layout.'+id+': whole-number x and y between 0 and '+LAYOUT_MAX);
  if(nodeIds.includes(id))out[id]={x:v.x as number,y:v.y as number};
 }
 return Object.keys(out).length?out:null;
}
/** WF28: one team member with a typed handover (what it receives and what it hands on). */
export type TeamMember={agentId:string;roleLabel:string;expectedVersion:number;input:string;output:string};
export function parseTeam(raw:unknown):{purpose:string;members:TeamMember[]}{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException('team must be an object');
 const v=raw as Record<string,unknown>;
 const bad=Object.keys(v).filter(k=>!['purpose','members'].includes(k));
 if(bad.length)throw new BadRequestException('team: unknown field(s) '+bad.join(', '));
 const purpose=typeof v.purpose==='string'?v.purpose.trim():'';
 if(purpose.length<5||purpose.length>500)throw new BadRequestException('team.purpose: 5-500 characters');
 if(!Array.isArray(v.members)||v.members.length<1||v.members.length>8)throw new BadRequestException('team.members: one to eight canonical agents');
 const members=v.members.map((m,i)=>{
  if(!m||typeof m!=='object'||Array.isArray(m))throw new BadRequestException('team.members['+i+'] must be an object');
  const x=m as Record<string,unknown>;
  const extra=Object.keys(x).filter(k=>!['agentId','roleLabel','expectedVersion','input','output'].includes(k));
  if(extra.length)throw new BadRequestException('team.members['+i+']: unknown field(s) '+extra.join(', '));
  if(typeof x.agentId!=='string'||!AGENT_ROSTER.some(a=>a.id===x.agentId))throw new BadRequestException('team.members['+i+'].agentId: canonical agent required');
  if(typeof x.roleLabel!=='string'||!/^[A-Za-z0-9][A-Za-z0-9 _-]{2,79}$/.test(x.roleLabel))throw new BadRequestException('team.members['+i+'].roleLabel: 3-80 letters, digits, spaces');
  const ev=x.expectedVersion===undefined?1:x.expectedVersion;
  if(!Number.isSafeInteger(ev)||(ev as number)<1)throw new BadRequestException('team.members['+i+'].expectedVersion: positive integer');
  for(const k of ['input','output'] as const)
   if(typeof x[k]!=='string'||!TYPE_NAME.test(x[k] as string))throw new BadRequestException('team.members['+i+'].'+k+': a type name such as MarketResearchPack.v1');
  return{agentId:x.agentId,roleLabel:x.roleLabel,expectedVersion:ev as number,input:x.input as string,output:x.output as string};
 });
 if(new Set(members.map(m=>m.agentId)).size!==members.length)throw new BadRequestException('team.members: each canonical agent at most once');
 return{purpose,members};
}
/**
 * Close-out round 2 (WF28): chat-to-team assembly. Proposes a team from a WF79 conversation: the conversation's own agent
 * first, then canonical agents named in the conversation (by id or name) in order of first mention; at most eight. Each
 * member hands on a typed result the next member receives. Deterministic: no model reads the conversation.
 */
export function proposeTeamFromConversation(profileAgentId:string,title:string,messages:readonly string[]):{purpose:string;members:TeamMember[]}{
 const text=messages.join('\n').toLowerCase();
 const mentioned=AGENT_ROSTER.map(a=>{const at=[a.id.toLowerCase(),a.name.toLowerCase()].map(k=>text.indexOf(k)).filter(i=>i>=0);return{id:a.id,first:at.length?Math.min(...at):-1};})
  .filter(x=>x.first>=0).sort((a,b)=>a.first-b.first).map(x=>x.id);
 const ids=[...new Set([profileAgentId,...mentioned])].filter(id=>AGENT_ROSTER.some(a=>a.id===id)).slice(0,8);
 if(!ids.length)throw new BadRequestException('The conversation has no canonical agent to start a team from');
 const typeOf=(id:string)=>{const core=id.replace(/^MKT-/,'').replace(/-\d+$/,'').toLowerCase();return core.charAt(0).toUpperCase()+core.slice(1).replace(/[^A-Za-z0-9]/g,'')+'Result.v1';};
 const members=ids.map((agentId,i)=>{
  const name=AGENT_ROSTER.find(a=>a.id===agentId)!.name.replace(/[^A-Za-z0-9 _-]/g,' ').replace(/\s+/g,' ').trim().slice(0,80);
  return{agentId,roleLabel:name.length>=3?name:agentId,expectedVersion:1,input:i===0?'ConversationBrief.v1':typeOf(ids[i-1]!),output:typeOf(agentId)};
 });
 const purpose=('Team assembled from the conversation "'+title.trim()+'"').slice(0,500);
 return{purpose:purpose.length>=5?purpose:'Team from a conversation',members};
}
/** Typed handover check: each member must receive exactly what the previous member hands on. */
export function teamHandoverIssues(members:readonly TeamMember[]):BlueprintIssue[]{
 const issues:BlueprintIssue[]=[];
 for(let i=1;i<members.length;i++){
  const prev=members[i-1]!,cur=members[i]!;
  if(prev.output!==cur.input)issues.push({code:'HANDOVER_TYPE_MISMATCH',nodeId:'member-'+String(i+1).padStart(2,'0'),
   detail:prev.roleLabel+' hands on '+prev.output+' but '+cur.roleLabel+' expects '+cur.input});
 }
 return issues;
}
/** The exact offline team assembly payload the existing agent-release owner validates. */
export function teamAssemblyPayload(blueprintId:string,version:number,members:readonly TeamMember[]){
 const id=blueprintId.startsWith('team-')?blueprintId:'team-'+blueprintId;
 if(!/^team-[a-z0-9][a-z0-9_-]{2,65}$/.test(id))throw new BadRequestException('Team id: lowercase letters, digits, - and _');
 return{blueprintId:id,version,fixtureOnly:true as const,members:members.map(m=>({agentId:m.agentId,expectedVersion:m.expectedVersion,roleLabel:m.roleLabel}))};
}

/** WF83: supervision state machine for offline DAG runs. Pause/resume are reversible; terminate is final. */
export const SUPERVISION_ACTIONS=['PAUSE','RESUME','TERMINATE','GUIDANCE'] as const;
export type SupervisionAction=typeof SUPERVISION_ACTIONS[number];
export type SupervisionMarker={supervisionPaused:true;pausedFrom:'RUNNING'|'WAITING_APPROVAL';pausedBy:string;pausedAt:string;reason:string};
export function supervisionTransition(status:string,error:unknown,action:SupervisionAction):{toStatus:string;paused:boolean}{
 const marker=error&&typeof error==='object'&&(error as {supervisionPaused?:unknown}).supervisionPaused===true?error as SupervisionMarker:null;
 if(action==='GUIDANCE'){
  if(['COMPLETED','CANCELLED'].includes(status))throw new ConflictException('Run already finished; guidance cannot change it');
  return{toStatus:status,paused:!!marker};
 }
 if(action==='PAUSE'){
  if(status!=='RUNNING'&&status!=='WAITING_APPROVAL')throw new ConflictException('Only a running or approval-waiting run can be paused');
  return{toStatus:'BLOCKED',paused:true};
 }
 if(action==='RESUME'){
  if(status!=='BLOCKED'||!marker)throw new ConflictException('Only a run paused by a supervisor can be resumed');
  return{toStatus:marker.pausedFrom,paused:false};
 }
 if(['COMPLETED','CANCELLED'].includes(status))throw new ConflictException('Run already finished');
 if(status==='BLOCKED'&&!marker)throw new ConflictException('Run is blocked by its release or ledger; revoke or recover it instead');
 return{toStatus:'CANCELLED',paused:false};
}
