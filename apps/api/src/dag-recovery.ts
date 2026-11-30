import {ForbiddenException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import type {OfflineDagManifest} from './r3g-offline-dag.js';
import {createStandaloneTask,cancelTaskForCompensation} from './x1-work-operations.js';
import {assertActorPermissionInTenantTransaction} from './tenant-role-policy.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';

/**
 * Close-out round 2 (E24): error handling and compensation for signed offline DAG runs.
 * Runs inside the caller's tenant transaction, once per run (the result is pinned on the run's output),
 * and never has an external effect. Order: the failed step's ERROR_HANDLER first, then COMPENSATE nodes
 * in reverse completion order of the steps they undo (saga order).
 */
export type RecoveryCause='STEP_FAILED'|'GATE_REJECTED'|'TERMINATED';
export type RecoveryReport={cause:RecoveryCause;failedStepKey:string|null;
 handler:{nodeId:string;command:string;outcome:string;result?:string}|null;
 compensations:{nodeId:string;target:string;command:string;outcomes:string[]}[];
 at:string;externalEffectsAuthorized:false};
const json=(v:unknown)=>v as Prisma.InputJsonValue;

async function requesterActor(tx:Prisma.TransactionClient,org:string,userId:string):Promise<VerifiedIdentity|null>{
 const u=await tx.user.findFirst({where:{organizationId:org,id:userId,disabledAt:null},select:{id:true,role:true,email:true,oidcSubject:true}});
 if(!u?.oidcSubject)return null;
 const actor={organizationId:org,userId:u.id,role:u.role,email:u.email,subject:u.oidcSubject};
 try{await assertActorPermissionInTenantTransaction(tx,actor,'EXECUTE_WORKFLOW');return actor;}catch(e){if(e instanceof ForbiddenException)return null;throw e;}
}
async function notify(tx:Prisma.TransactionClient,org:string,userId:string,runId:string,key:string,title:string,body:string){
 const exists=await tx.user.findFirst({where:{organizationId:org,id:userId,disabledAt:null},select:{id:true}});
 if(!exists)return 'requester-unavailable';
 const n=await tx.notification.createMany({data:[{organizationId:org,userId,type:'workflow.notice',severity:'WARNING',title:title.slice(0,160),body,link:'/app/studio',
  sourceType:'WorkflowExecution',sourceId:runId,dedupeKey:('workflow.recovery:'+runId+':'+key).slice(0,300)}],skipDuplicates:true});
 return n.count?'notified':'already-notified';
}

export async function runDagRecovery(tx:Prisma.TransactionClient,p:{organizationId:string;runId:string;correlationId:string;manifest:OfflineDagManifest;
 requestedBy:string;blueprintId:string;failedStepKey:string|null;cause:RecoveryCause;reason:string}):Promise<RecoveryReport|null>{
 const {organizationId:org,runId,manifest}=p;
 // Serialize recovery per run so concurrent failure paths cannot both run the handler (exactly once).
 await tx.$queryRaw`SELECT "id" FROM "WorkflowExecution" WHERE "organizationId"=${org} AND "id"=${runId} FOR UPDATE`;
 const run=await tx.workflowExecution.findFirst({where:{organizationId:org,id:runId},select:{output:true}});
 const prior=(run?.output as {recovery?:RecoveryReport}|null)?.recovery;
 if(prior)return prior; // exactly once per run
 const nodes=manifest.draft.nodes;
 const handlerNode=p.failedStepKey?nodes.find(n=>n.type==='ERROR_HANDLER'&&n.target===p.failedStepKey):undefined;
 const compensators=nodes.filter(n=>n.type==='COMPENSATE');
 if(!handlerNode&&!compensators.length)return null;
 const steps=await tx.workflowStepExecution.findMany({where:{organizationId:org,workflowExecutionId:runId}});
 let handler:RecoveryReport['handler']=null;
 if(handlerNode){
  const title=handlerNode.title??'Workflow step needs attention';
  if(handlerNode.command==='CREATE_TASK'){
   const actor=await requesterActor(tx,org,p.requestedBy);
   if(!actor)handler={nodeId:handlerNode.id,command:'CREATE_TASK',outcome:'SKIPPED_REQUESTER_UNAVAILABLE'};
   else{
    const task=await createStandaloneTask(tx,actor,{title,description:'Error handler for workflow '+p.blueprintId+' step '+p.failedStepKey+': '+p.reason.slice(0,300),
     type:'STANDARD',priority:'HIGH',assignee:actor.userId,estimateMinutes:30});
    handler={nodeId:handlerNode.id,command:'CREATE_TASK',outcome:'TASK_CREATED',result:task.id};
   }
  }else handler={nodeId:handlerNode.id,command:'NOTIFY_REQUESTER',outcome:await notify(tx,org,p.requestedBy,runId,'handler:'+handlerNode.id,title,
   'Workflow '+p.blueprintId+', step '+p.failedStepKey+': '+p.reason.slice(0,300))};
  await tx.auditEvent.create({data:{organizationId:org,actorType:'SYSTEM',actorId:'e24-dag-error-handler',action:'DAG_ERROR_HANDLED',objectType:'WorkflowExecution',objectId:runId,
   correlationId:p.correlationId,after:json({cause:p.cause,failedStepKey:p.failedStepKey,handler,externalEffectsAuthorized:false})}});
 }
 const done=compensators.map(c=>({c,step:steps.find(s=>s.stepKey===c.target&&s.status==='COMPLETED')}))
  .filter((x):x is {c:typeof x.c;step:NonNullable<typeof x.step>}=>!!x.step)
  .sort((a,b)=>(b.step.completedAt?.getTime()??0)-(a.step.completedAt?.getTime()??0));
 const compensations:RecoveryReport['compensations']=[];
 for(const {c,step} of done){
  const out=step.output as {command?:string;results?:string[]}|null;
  const target=nodes.find(n=>n.id===c.target),reason=(c.title??'Compensated')+' ('+p.cause.toLowerCase().replace('_',' ')+')';
  const outcomes:string[]=[];
  if(out?.command==='CREATE_TASK'){
   for(const taskId of out.results??[])outcomes.push((await cancelTaskForCompensation(tx,org,taskId,reason,p.correlationId)).outcome+':'+taskId);
  }else if(out?.command==='NOTIFY_REQUESTER'){
   outcomes.push(await notify(tx,org,p.requestedBy,runId,'compensate:'+c.id,'Withdrawn: '+(target?.title??target?.items?.[0]??c.target),
    'An earlier notice from workflow '+p.blueprintId+' no longer applies. '+reason));
  }else outcomes.push('NOTHING_TO_UNDO');
  await tx.workflowStepExecution.updateMany({where:{id:step.id,organizationId:org,status:'COMPLETED'},
   data:{output:json({...(out??{}),compensated:{by:c.id,outcomes,at:new Date().toISOString()},externalEffectsAuthorized:false})}});
  compensations.push({nodeId:c.id,target:c.target!,command:out?.command??'NONE',outcomes});
  await tx.auditEvent.create({data:{organizationId:org,actorType:'SYSTEM',actorId:'e24-dag-compensation',action:'DAG_STEP_COMPENSATED',objectType:'WorkflowExecution',objectId:runId,
   correlationId:p.correlationId,after:json({compensationNode:c.id,target:c.target,outcomes,cause:p.cause,externalEffectsAuthorized:false})}});
 }
 const report:RecoveryReport={cause:p.cause,failedStepKey:p.failedStepKey,handler,compensations,at:new Date().toISOString(),externalEffectsAuthorized:false};
 await tx.workflowExecution.updateMany({where:{organizationId:org,id:runId},data:{output:json({...((run?.output as object|null)??{}),recovery:report})}});
 return report;
}
