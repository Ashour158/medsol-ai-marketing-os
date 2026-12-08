import {describe,expect,it} from 'vitest';
import {COMPILE_STAGES,compileStudioDraft,parseStepSettings,parseTeam,supervisionTransition,teamAssemblyPayload,teamHandoverIssues} from './workflow-studio-compiler.js';

const reviewed={id:'launch-review',version:1,nodes:[
 {id:'start',type:'TRIGGER'},{id:'research',type:'AGENT_TASK',agentId:'MKT-STR-001',maxSeconds:30},
 {id:'approve',type:'APPROVAL'},{id:'end',type:'END'}],
 edges:[{from:'start',to:'research'},{from:'research',to:'approve'},{from:'approve',to:'end'}]};
const stage=(r:ReturnType<typeof compileStudioDraft>,s:string)=>r.stages.find(x=>x.stage===s)!;

describe('Close-out K9 studio compile pipeline',()=>{
 it('runs every blueprint stage and packages an unsigned manifest digest for offline signing',()=>{
  const r=compileStudioDraft(reviewed,{approve:{label:'Director sign-off',slaHours:24,acceptance:['Findings cite sources']}});
  expect(r.stages.map(s=>s.stage)).toEqual([...COMPILE_STAGES]);
  expect(r.stages.every(s=>s.status==='PASS')).toBe(true);
  expect(r).toMatchObject({ok:true,executableProfile:'OFFLINE_DAG',signed:false,executionAuthorized:false,externalEffectsAuthorized:false});
  expect(r.digest).toMatch(/^sha256:[0-9a-f]{64}$/);
  expect(r.signaturePayload).toBe('medsol-r3g-dag-signature-v1\n'+r.digest);
  expect(r.estimate).toMatchObject({agentTasks:1,humanReviews:1,maxAgentSeconds:30,modelCalls:0});
  // Deterministic: the same design always compiles to the same digest.
  expect(compileStudioDraft(reviewed,{approve:{label:'Director sign-off',acceptance:['Findings cite sources']}}).digest).toBe(r.digest);
 });
 it('warns, but does not fail, when a review step has no acceptance criteria',()=>{
  const r=compileStudioDraft(reviewed);
  expect(stage(r,'TYPE_CHECK')).toMatchObject({status:'WARN',issues:[expect.objectContaining({code:'MISSING_ACCEPTANCE',nodeId:'approve'})]});
  expect(r.ok).toBe(true);
 });
 it('fails policy for external effects and keeps design-only graphs out of the executable profile',()=>{
  const effect={...reviewed,nodes:reviewed.nodes.map(n=>n.id==='research'?{...n,sideEffect:'IRREVERSIBLE_EXTERNAL' as const}:n)};
  const r=compileStudioDraft(effect);
  expect(stage(r,'POLICY_STATIC_CHECK').status).toBe('FAIL');
  expect(r).toMatchObject({ok:false,digest:null,manifest:null});
  // An agent outcome that reaches END without human review is designable but not executable.
  const unreviewed={id:'no-review',version:1,nodes:[{id:'start',type:'TRIGGER'},{id:'research',type:'AGENT_TASK',agentId:'MKT-STR-001'},{id:'end',type:'END'}],
   edges:[{from:'start',to:'research'},{from:'research',to:'end'}]};
  const u=compileStudioDraft(unreviewed);
  expect(u.executableProfile).toBe('DESIGN_ONLY');
  expect(stage(u,'POLICY_STATIC_CHECK').issues[0]).toMatchObject({code:'OUTSIDE_OFFLINE_PROFILE'});
  expect(stage(u,'PACKAGE').status).toBe('SKIPPED');
 });
 it('reports graph faults and skips later stages on a non-object',()=>{
  const cyclic={...reviewed,edges:[...reviewed.edges,{from:'approve',to:'research'}]};
  expect(stage(compileStudioDraft(cyclic),'GRAPH_CHECK').status).toBe('FAIL');
  const bad=compileStudioDraft('not a graph');
  expect(stage(bad,'PARSE').status).toBe('FAIL');
  expect(stage(bad,'GRAPH_CHECK').status).toBe('SKIPPED');
  expect(bad.executableProfile).toBe('INVALID');
 });
 it('validates typed step contracts strictly',()=>{
  const nodes=reviewed.nodes;
  expect(parseStepSettings({approve:{label:'Sign-off',slaHours:8,acceptance:['Brand terms used']}},nodes)).toEqual({approve:{label:'Sign-off',slaHours:8,acceptance:['Brand terms used']}});
  expect(()=>parseStepSettings({ghost:{label:'x y'}},nodes)).toThrow('unknown step');
  expect(()=>parseStepSettings({start:{label:'Start'}},nodes)).toThrow('only agent, human and approval');
  expect(()=>parseStepSettings({approve:{label:'Sign-off',slaHours:0}},nodes)).toThrow('slaHours');
  expect(()=>parseStepSettings({approve:{label:'Sign-off',owner:'me'}},nodes)).toThrow('unknown field');
 });
});

describe('Close-out K9 agent teams (WF28)',()=>{
 const team={purpose:'Research a launch and turn it into a brief',members:[
  {agentId:'MKT-STR-001',roleLabel:'Market analyst',input:'LaunchBrief.v1',output:'MarketResearchPack.v1'},
  {agentId:'MKT-CONT-001',roleLabel:'Content lead',input:'MarketResearchPack.v1',output:'ContentBrief.v1'}]};
 it('accepts canonical agents with typed handovers and builds the exact assembly payload',()=>{
  const t=parseTeam(team);
  expect(teamHandoverIssues(t.members)).toEqual([]);
  expect(teamAssemblyPayload('launch-research',2,t.members)).toEqual({blueprintId:'team-launch-research',version:2,fixtureOnly:true,
   members:[{agentId:'MKT-STR-001',expectedVersion:1,roleLabel:'Market analyst'},{agentId:'MKT-CONT-001',expectedVersion:1,roleLabel:'Content lead'}]});
 });
 it('flags a handover type mismatch and refuses unknown or repeated agents',()=>{
  const t=parseTeam({...team,members:[team.members[0],{...team.members[1],input:'CompetitorPack.v1'}]});
  expect(teamHandoverIssues(t.members)).toEqual([expect.objectContaining({code:'HANDOVER_TYPE_MISMATCH',nodeId:'member-02'})]);
  expect(()=>parseTeam({...team,members:[{...team.members[0],agentId:'MKT-ROGUE-999'}]})).toThrow('canonical agent');
  expect(()=>parseTeam({...team,members:[team.members[0],team.members[0]]})).toThrow('at most once');
  expect(()=>parseTeam({...team,organizationId:'x'})).toThrow('unknown field');
 });
});

describe('Close-out K9 run supervision (WF83)',()=>{
 const paused={supervisionPaused:true,pausedFrom:'WAITING_APPROVAL',pausedBy:'u',pausedAt:'2026-11-29T00:00:00Z',reason:'check'};
 it('pauses running work, resumes it to where it was, and terminates finally',()=>{
  expect(supervisionTransition('RUNNING',null,'PAUSE')).toEqual({toStatus:'BLOCKED',paused:true});
  expect(supervisionTransition('BLOCKED',paused,'RESUME')).toEqual({toStatus:'WAITING_APPROVAL',paused:false});
  expect(supervisionTransition('BLOCKED',paused,'TERMINATE')).toEqual({toStatus:'CANCELLED',paused:false});
  expect(supervisionTransition('RUNNING',null,'GUIDANCE')).toEqual({toStatus:'RUNNING',paused:false});
 });
 it('never resumes a run blocked by its release or ledger, and never touches finished runs',()=>{
  expect(()=>supervisionTransition('BLOCKED',{releaseRevokedOrUntrusted:true},'RESUME')).toThrow('paused by a supervisor');
  expect(()=>supervisionTransition('BLOCKED',null,'TERMINATE')).toThrow('revoke or recover');
  expect(()=>supervisionTransition('COMPLETED',null,'PAUSE')).toThrow();
  expect(()=>supervisionTransition('CANCELLED',null,'GUIDANCE')).toThrow('finished');
 });
});

describe('Part XV WF28 parallel handovers',()=>{
 const r=(stepKey:string,type:string|null)=>({stepKey,type,digest:type?'sha256:x':null});
 it('accepts up to four distinct joined input types only',async()=>{
  const {handoverInputValid}=await import('./workflow-studio-compiler.js');
  expect(handoverInputValid('MarketResearchPack.v1')).toBe(true);
  expect(handoverInputValid('MarketResearchPack.v1+CreativeConcept.v1')).toBe(true);
  expect(handoverInputValid('A1a.v1+A1a.v1')).toBe(false);
  expect(handoverInputValid('Aaa+Bbb+Ccc+Ddd+Eee')).toBe(false);
  expect(handoverInputValid('lower.v1+Bbb')).toBe(false);
 });
 it('needs exactly one handover of each joined type, and keeps the single-type rule',async()=>{
  const {handoverInputSatisfied}=await import('./workflow-studio-compiler.js');
  const join='MarketResearchPack.v1+CreativeConcept.v1';
  expect(handoverInputSatisfied(join,[r('a','CreativeConcept.v1'),r('b','MarketResearchPack.v1')])).toEqual({ok:true});
  expect(handoverInputSatisfied(join,[r('a','MarketResearchPack.v1')])).toMatchObject({ok:false,reason:expect.stringContaining('one type per branch')});
  expect(handoverInputSatisfied(join,[r('a','MarketResearchPack.v1'),r('b','MarketResearchPack.v1')])).toMatchObject({ok:false});
  expect(handoverInputSatisfied(join,[r('a','MarketResearchPack.v1'),r('b','Other.v1')])).toMatchObject({ok:false,stepKey:'b'});
  expect(handoverInputSatisfied(join,[r('a','MarketResearchPack.v1'),r('b',null)])).toMatchObject({ok:false,stepKey:'b',reason:expect.stringContaining('missing')});
  expect(handoverInputSatisfied('MarketResearchPack.v1',[])).toEqual({ok:true});
  expect(handoverInputSatisfied('MarketResearchPack.v1',[r('a','Other.v1')])).toMatchObject({ok:false,stepKey:'a'});
 });
});
