import {beforeAll,describe,expect,it,vi} from 'vitest';
import {PIPELINE_STAGES,deriveStages,declaredInputStage,handoffEventId,nextStage,parseStageApprovedPayload,pipelineStage,type PipelineStage,type StageFacts} from './production-pipeline.js';
import {BrainHandoffConsumer,BRAIN_INTERNAL_EVENTS} from './brain-handoff-consumer.service.js';
import {BrainRunExecutorService} from './brain-run-executor.service.js';
import {ProductionPipelineService} from './production-pipeline.service.js';
import {resolveEffectivePermissions} from './effective-permissions.js';

const none=():StageFacts=>({approvedRef:null,approvedOutput:null,inReview:false,draft:false,rejected:false});
const facts=(over:Partial<Record<PipelineStage,Partial<StageFacts>>>)=>Object.fromEntries(PIPELINE_STAGES.map(s=>[s,{...none(),...over[s]}])) as Record<PipelineStage,StageFacts>;

describe('production pipeline rules (Part XIV brain pipeline)',()=>{
 it('orders the six stages and declares the upstream stage as input',()=>{
  expect(PIPELINE_STAGES).toEqual(['strategy','brief','copy','creative','approval','publication']);
  expect(nextStage('copy')).toBe('creative');expect(nextStage('publication')).toBeNull();
  expect(declaredInputStage('strategy')).toBeNull();expect(declaredInputStage('copy')).toBe('brief');
  expect(()=>pipelineStage('launch')).toThrow('stage must be one of');
 });
 it('derives states, blockers and next actions from owner facts',()=>{
  const v=deriveStages(facts({strategy:{approvedRef:'p1',approvedOutput:{}},brief:{inReview:true}}));
  expect(v.map(s=>s.state)).toEqual(['APPROVED','IN_REVIEW','BLOCKED','BLOCKED','BLOCKED','BLOCKED']);
  expect(v[0]!.nextAction).toContain('Hand off the approved strategy');
  expect(v[1]!.blocker).toContain('independent reviewer');
  expect(v[2]!.blocker).toBe('Waiting for an approved brief');
  const done=deriveStages(facts({strategy:{approvedRef:'p1'}}),new Set(['strategy:p1']));
  expect(done[0]!.handoffRecorded).toBe(true);expect(done[1]!.state).toBe('NOT_STARTED');
  expect(deriveStages(facts({approval:{approvedRef:'a'},publication:{approvedRef:'x'}}))[5]!.state).toBe('PREPARED');
 });
 it('validates handoff payloads strictly',()=>{
  expect(()=>parseStageApprovedPayload({campaignId:'c',stage:'nope',approvedRef:'r',approvedOutput:{},requestedBy:'u'})).toThrow();
  expect(parseStageApprovedPayload({campaignId:'c',stage:'copy',approvedRef:'r',approvedOutput:{a:1},requestedBy:'u'}).stage).toBe('copy');
  expect(handoffEventId('c','copy','r')).toBe('pipeline:c:copy:r');
  expect(BRAIN_INTERNAL_EVENTS).toContain('PRODUCTION_STAGE_APPROVED');
 });
});

function fakeDb(over:Record<string,unknown>={}){
 const tx:any={$queryRaw:vi.fn().mockResolvedValue([]),
  campaign:{findFirst:vi.fn().mockResolvedValue({id:'c1',name:'Launch',brandId:null,objective:null})},
  governedProfile:{findMany:vi.fn().mockResolvedValue([]),findFirst:vi.fn().mockResolvedValue(null)},
  marketingWorkRequest:{findMany:vi.fn().mockResolvedValue([]),create:vi.fn().mockResolvedValue({id:'wr1'})},
  copyVariant:{findMany:vi.fn().mockResolvedValue([])},campaignPublication:{findMany:vi.fn().mockResolvedValue([])},
  brandMasterRevision:{findFirst:vi.fn().mockResolvedValue(null)},claimReference:{findMany:vi.fn().mockResolvedValue([])},
  outboxEvent:{findUnique:vi.fn().mockResolvedValue(null),findMany:vi.fn().mockResolvedValue([]),create:vi.fn()},
  auditEvent:{create:vi.fn()},inboxEvent:{findUnique:vi.fn().mockResolvedValue(null),create:vi.fn()},
  brainRun:{updateMany:vi.fn().mockResolvedValue({count:1})},...over};
 tx.$transaction=vi.fn(async(cb:any)=>cb(tx));
 return tx;
}
const admin={userId:'u1',organizationId:'org',email:'a@x',role:'ADMIN',subject:'s'};
beforeAll(async()=>{await resolveEffectivePermissions({user:{findFirst:async()=>({id:'u1',organizationId:'org',role:'ADMIN',brandIds:null,tenantRole:null})}} as any,admin);});

describe('production pipeline service and handoff consumer',()=>{
 it('refuses a handoff of an unapproved stage and never touches the outbox',async()=>{
  const db=fakeDb();
  await expect(new ProductionPipelineService(db).handoff(admin,'c1',{stage:'strategy'})).rejects.toThrow('not approved yet');
  expect(db.outboxEvent.create).not.toHaveBeenCalled();
  await expect(new ProductionPipelineService(db).handoff(admin,'c1',{stage:'publication'})).rejects.toThrow('last stage');
  await expect(new ProductionPipelineService(db).handoff(admin,'c1',{stage:'strategy',organizationId:'x'})).rejects.toThrow('sign-in');
 });
 it('queues one audited outbox event for an approved strategy',async()=>{
  const db=fakeDb();
  db.governedProfile.findMany.mockResolvedValue([{id:'p1',status:'APPROVED',version:2,digest:'d',content:{x:1}}]);
  const r=await new ProductionPipelineService(db).handoff(admin,'c1',{stage:'strategy'});
  expect(r).toMatchObject({queued:true,eventId:'pipeline:c1:strategy:p1',externalEffectsAuthorized:false});
  expect(db.outboxEvent.create).toHaveBeenCalledWith({data:expect.objectContaining({eventType:'PRODUCTION_STAGE_APPROVED',aggregateType:'Campaign',organizationId:'org'})});
  expect(db.auditEvent.create).toHaveBeenCalledWith({data:expect.objectContaining({action:'PRODUCTION_HANDOFF_REQUESTED'})});
 });
 it('consumer creates the next stage draft request with the approved output and notifies via outbox',async()=>{
  const db=fakeDb();
  db.governedProfile.findMany.mockResolvedValue([{id:'p1',status:'APPROVED',version:2,digest:'d',content:{x:1}}]);
  await new BrainHandoffConsumer(db).publish({eventId:'pipeline:c1:strategy:p1',organizationId:'org',eventType:'PRODUCTION_STAGE_APPROVED',aggregateType:'Campaign',
   aggregateId:'c1',version:1,correlationId:'k',payload:{campaignId:'c1',stage:'strategy',approvedRef:'p1',approvedOutput:{profileId:'p1'},requestedBy:'u1'}});
  expect(db.marketingWorkRequest.create).toHaveBeenCalledWith({data:expect.objectContaining({serviceId:'PRODUCTION_PIPELINE',
   details:expect.objectContaining({stage:'brief',declaredInput:expect.objectContaining({status:'APPROVED',approvedRef:'p1'})})})});
  expect(db.outboxEvent.create).toHaveBeenCalledWith({data:expect.objectContaining({eventType:'production.handoff.ready'})});
  expect(db.auditEvent.create).toHaveBeenCalledWith({data:expect.objectContaining({action:'PRODUCTION_HANDOFF_RECORDED'})});
 });
 it('consumer records a stale handoff without creating work when approval changed',async()=>{
  const db=fakeDb();
  await new BrainHandoffConsumer(db).publish({eventId:'pipeline:c1:strategy:p1',organizationId:'org',eventType:'PRODUCTION_STAGE_APPROVED',aggregateType:'Campaign',
   aggregateId:'c1',version:1,correlationId:'k',payload:{campaignId:'c1',stage:'strategy',approvedRef:'p1',approvedOutput:{},requestedBy:'u1'}});
  expect(db.marketingWorkRequest.create).not.toHaveBeenCalled();
  expect(db.auditEvent.create).toHaveBeenCalledWith({data:expect.objectContaining({action:'PRODUCTION_HANDOFF_STALE'})});
 });
});

describe('brain run executor pipeline input',()=>{
 const ledger=(input:Record<string,unknown>)=>({get:vi.fn().mockResolvedValue({status:'PENDING',correlationId:'corr',input,steps:[]}),checkpoint:vi.fn()});
 it('refuses to start when the strategy is not approved, leaves the run PENDING and audits',async()=>{
  const db=fakeDb();
  await expect(new BrainRunExecutorService(db,{} as any,ledger({campaignId:'c1',pipelineStage:'copy'}) as any).execute('org','run')).rejects.toThrow('blocked until');
  expect(db.brainRun.updateMany).not.toHaveBeenCalled();
  expect(db.auditEvent.create).toHaveBeenCalledWith({data:expect.objectContaining({action:'BRAIN_RUN_PIPELINE_REFUSED',objectId:'run'})});
 });
 it('refuses when the upstream output is not approved, and declares the approved one when it is',async()=>{
  const db=fakeDb();
  db.governedProfile.findFirst.mockResolvedValue({id:'p1',kind:'CAMPAIGN_STRATEGY',scopeKey:'c1',version:1,status:'APPROVED',digest:'d',submittedBy:'u',approvalId:null,decidedBy:null,decidedAt:null,createdAt:new Date(),content:{tactics:[],audiences:[],keyMessages:[],currency:'USD'}});
  await expect(new BrainRunExecutorService(db,{} as any,ledger({campaignId:'c1',pipelineStage:'copy'}) as any).execute('org','run')).rejects.toThrow('brief output is not approved');
  db.marketingWorkRequest.findMany.mockResolvedValue([{id:'b1',status:'DELIVERY_ACCEPTED',title:'Brief',details:{campaignId:'c1',stage:'brief'},version:1}]);
  const l=ledger({campaignId:'c1',pipelineStage:'copy'});
  await new BrainRunExecutorService(db,{} as any,l as any).execute('org','run');
  expect(db.brainRun.updateMany).toHaveBeenCalledWith(expect.objectContaining({data:{status:'RUNNING'}}));
 });
});
