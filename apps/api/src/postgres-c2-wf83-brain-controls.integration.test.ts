import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {BrainRunLedgerService} from './brain-run-ledger.service.js';
import {withMarketingTenant} from './prisma.service.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';

/** Close-out round 2 (WF83): brain runs get the same audited, fenced supervision as workflow runs. */
describe.skipIf(!enabled)('Close-out round 2 WF83 PostgreSQL: brain-run supervision parity',()=>{
 it('pauses, terminates with fencing, retries only without execution, reconciles one completed execution and skips with a second supervisor',async()=>{
  const db=new PrismaClient();
  const org='wf83-'+randomUUID(),correlationId='wf83-corr-'+randomUUID();
  const a={organizationId:org,userId:'wf83-a-'+randomUUID()},b={organizationId:org,userId:'wf83-b-'+randomUUID()};
  const tx=(fn:(t:any)=>Promise<any>):Promise<any>=>withMarketingTenant(db,org,fn);
  const ledger=new BrainRunLedgerService(integrationRuntime);
  const at=async(id:string)=>(await ledger.get(org,id)).updatedAt.toISOString();
  const ctl=async(who:typeof a,id:string,action:string,extra:Record<string,unknown>={})=>ledger.control(who,id,{action,reason:'Supervisor action for '+action,expectedUpdatedAt:await at(id),...extra});
  const exec=(runId:string,agentId:string,causationId:string|null)=>tx(t=>t.agentExecution.create({data:{id:'wf83-x-'+randomUUID(),organizationId:org,agentId,correlationId,
   causationId,input:{brainRunId:runId},status:'COMPLETED',completedAt:new Date()}}));
  const setStatus=(id:string,status:string)=>tx(t=>t.brainRun.updateMany({where:{organizationId:org,id},data:{status}}));
  try{
   await db.organization.create({data:{id:org,name:'WF83'}});
   await db.user.createMany({data:[a,b].map(u=>({id:u.userId,organizationId:org,email:u.userId+'@example.invalid',name:u.userId,role:'ADMIN',oidcSubject:'sub-'+u.userId}))});
   const input={organizationId:org,correlationId,requestedOutcome:'Internal governed draft'};
   const r1=await ledger.create(org,input,'wf83-1-'+randomUUID());
   await tx(t=>t.agent.createMany({data:[...new Set(r1.steps.map(x=>x.agentId))].map(id=>({id,organizationId:org,name:id,capabilities:[]}))}));

   // Pause and resume a run that has not started; stale screens and wrong states are refused.
   await expect(ledger.control(a,r1.id,{action:'PAUSE',reason:'Hold for the brief',expectedUpdatedAt:new Date(0).toISOString()})).rejects.toThrow('changed since');
   expect(await ctl(a,r1.id,'PAUSE')).toMatchObject({status:'PAUSED',automaticReplayAllowed:false});
   await expect(ctl(a,r1.id,'RETRY_STEP')).rejects.toThrow('needs intervention');
   expect(await ctl(a,r1.id,'RESUME')).toMatchObject({status:'PENDING'});
   await expect(ledger.control({organizationId:'other-'+randomUUID(),userId:a.userId},r1.id,{action:'PAUSE',reason:'Cross tenant',expectedUpdatedAt:await at(r1.id)})).rejects.toThrow('not found');

   // Terminate a running run: the worker's later checkpoint loses its fence.
   const first=r1.steps[0]!;
   await setStatus(r1.id,'RUNNING');
   const e1=await exec(r1.id,first.agentId,null);
   expect(await ctl(a,r1.id,'TERMINATE')).toMatchObject({status:'CANCELLED'});
   await expect(ledger.checkpoint(org,r1.id,first.agentId,e1.id)).rejects.toThrow('not eligible');
   await expect(ctl(a,r1.id,'RESUME')).rejects.toThrow('finished');

   // Retry: only when no execution completed or is running for the waiting step.
   const r2=await ledger.create(org,input,'wf83-2-'+randomUUID());
   await setStatus(r2.id,'NEEDS_INTERVENTION');
   expect(await ctl(a,r2.id,'RETRY_STEP')).toMatchObject({status:'PENDING',stepOrdinal:0});
   await setStatus(r2.id,'NEEDS_INTERVENTION');
   const done0=await exec(r2.id,r2.steps[0]!.agentId,null);
   await expect(ctl(a,r2.id,'RETRY_STEP')).rejects.toThrow('reconcile it');
   // Reconcile adopts the one completed, un-checkpointed execution.
   expect(await ctl(a,r2.id,'RECONCILE')).toMatchObject({status:'RUNNING',executionId:done0.id});
   expect((await ledger.get(org,r2.id)).steps[0]).toMatchObject({status:'COMPLETED',executionId:done0.id});

   // Skip the next step: requested by one supervisor, decided by another; the chain continues from the last executed step.
   await setStatus(r2.id,'NEEDS_INTERVENTION');
   const req=await ctl(a,r2.id,'SKIP_REQUEST');
   expect(req).toMatchObject({stepOrdinal:1,approvalId:expect.any(String)});
   await expect(ctl(a,r2.id,'SKIP_DECIDE',{decision:'APPROVED'})).rejects.toThrow('Independent reviewer');
   expect(await ctl(b,r2.id,'SKIP_DECIDE',{decision:'APPROVED'})).toMatchObject({decision:'APPROVED',status:'PENDING',stepOrdinal:1});
   const run=await ledger.get(org,r2.id);
   expect(run.steps[1]!.status).toBe('SKIPPED');
   const third=run.steps[2]!;
   expect(run.currentAgentId).toBe(third.agentId);
   const e3=await exec(r2.id,third.agentId,done0.id);
   await setStatus(r2.id,'RUNNING');
   expect(await ledger.checkpoint(org,r2.id,third.agentId,e3.id)).toMatchObject({completed:false});
   expect((await ledger.recoveryEvidence(org,r2.id)).nextStep).toMatchObject({ordinal:3});

   const actions=await tx(t=>t.auditEvent.findMany({where:{organizationId:org,objectType:'BrainRun'},select:{action:true}}));
   expect(actions.map((x:{action:string})=>x.action)).toEqual(expect.arrayContaining(['BRAIN_RUN_PAUSED','BRAIN_RUN_RESUMED','BRAIN_RUN_TERMINATED','BRAIN_RUN_STEP_RETRIED',
    'BRAIN_RUN_STEP_RECONCILED','BRAIN_RUN_STEP_SKIP_REQUESTED','BRAIN_RUN_STEP_SKIPPED']));
  }finally{await db.$disconnect();}
 },60_000);
});
