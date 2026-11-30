import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import type {PermissionId} from '@medsol/contracts';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {holdsFine} from './effective-permissions.js';
import {AgentManifestReleaseService} from './agent-manifest-release.service.js';
import {MarketingWorkflowService} from './marketing-workflow.service.js';
import {offlineDagDigest,offlineDagTrust,parseOfflineDagManifest,planOfflineDag,verifyOfflineDagSignature} from './r3g-offline-dag.js';
import {createGovernedApproval,decideGovernedApproval} from './approval.service.js';
import {runDagRecovery} from './dag-recovery.js';
import {createHash,randomUUID} from 'node:crypto';
import {parseLayout,proposeTeamFromConversation} from './workflow-studio-compiler.js';
import {SUPERVISION_ACTIONS,compileStudioDraft,parseTeam,supervisionTransition,teamAssemblyPayload,teamHandoverIssues,
 type CompileReport,type SupervisionAction} from './workflow-studio-compiler.js';

const DAG_TYPE='BLUEPRINT_OFFLINE_DAG';
const KINDS=['WORKFLOW','TEAM'] as const;
const offline={externalEffectsAuthorized:false as const,executionAuthorized:false as const};

function need(identity:VerifiedIdentity,permission:PermissionId){
 if(!holdsFine(identity,permission))throw new ForbiddenException('Marketing permission denied: '+permission);
}
function exact(raw:unknown,required:readonly string[],optional:readonly string[]=[]){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException('Body must be an object');
 const o=raw as Record<string,unknown>;
 const missing=required.filter(k=>!Object.hasOwn(o,k));
 const unknown=Object.keys(o).filter(k=>![...required,...optional].includes(k));
 if(missing.length||unknown.length)
  throw new BadRequestException((missing.length?'Missing field(s) '+missing.join(', ')+'. ':'')+(unknown.length?'Unknown field(s) '+unknown.join(', '):''));
 return o;
}
function text(v:unknown,field:string,min:number,max:number){
 if(typeof v!=='string'||v.trim().length<min||v.length>max)throw new BadRequestException(field+': '+min+'-'+max+' characters');
 return v.trim();
}
function intIn(v:unknown,field:string,min:number,max:number){
 if(!Number.isSafeInteger(v)||(v as number)<min||(v as number)>max)throw new BadRequestException(field+': whole number '+min+'-'+max);
 return v as number;
}
function id(v:unknown){
 if(typeof v!=='string'||!/^[A-Za-z0-9_-]{3,160}$/.test(v))throw new BadRequestException('Invalid id');
 return v;
}
const json=(v:unknown)=>v as Prisma.InputJsonValue;

/**
 * Close-out K9: Workflow Studio (S09), Blueprint Studio (S10) drafts, agent teams (WF28) and
 * run supervision (WF83). Extends MarketingWorkflowService (releases and runs) and
 * AgentManifestReleaseService (team evidence); it never signs, releases or executes anything.
 */
@Injectable()
export class WorkflowStudioService{
 constructor(private readonly db:PrismaService,private readonly agents:AgentManifestReleaseService,private readonly workflows:MarketingWorkflowService){}

 async overview(identity:VerifiedIdentity){
  need(identity,'workflow:view');
  const org=identity.organizationId;
  const drafts=await withMarketingTenant(this.db,org,tx=>tx.workflowStudioDraft.findMany({where:{organizationId:org},orderBy:{updatedAt:'desc'},take:100}));
  let releases:unknown[]=[];
  let releasesVisible=false;
  if(holdsFine(identity,'workflow:manage')){
   try{releases=await this.workflows.dagReleases(org,identity);releasesVisible=true;}catch(e){if(!(e instanceof ForbiddenException))throw e;}
  }
  const trust=offlineDagTrust();
  return{drafts:drafts.map(d=>this.view(d)),releases,releasesVisible,
   runtime:{offlineDagExecutionEnabled:process.env.MARKETING_DAG_OFFLINE_EXECUTION_ENABLED==='true',trustedSignerConfigured:!!(trust.publicKeyPem&&trust.keyId),
    signerKeyId:trust.keyId??null},...offline};
 }

 async compile(identity:VerifiedIdentity,raw:unknown){
  need(identity,'workflow:view');
  const b=exact(raw,['graph'],['stepSettings','canaryPercent']);
  return compileStudioDraft(b.graph,b.stepSettings,b.canaryPercent===undefined?100:intIn(b.canaryPercent,'canaryPercent',1,100));
 }

 async saveDraft(
  identity:VerifiedIdentity,raw:unknown,onSaved?:(tx:Prisma.TransactionClient,draftId:string)=>Promise<void>,
 ){
  need(identity,'workflow:manage');
  const b=exact(raw,['expectedVersion','kind','blueprintId','definitionVersion','title'],['id','description','graph','stepSettings','team','layout']);
  const kind=b.kind as typeof KINDS[number];
  if(!KINDS.includes(kind))throw new BadRequestException('kind must be WORKFLOW or TEAM');
  const blueprintId=typeof b.blueprintId==='string'&&/^[a-z0-9][a-z0-9_-]{2,65}$/.test(b.blueprintId)?b.blueprintId:'';
  if(!blueprintId)throw new BadRequestException('blueprintId: 3-66 lowercase letters, digits, - and _');
  const definitionVersion=intIn(b.definitionVersion,'definitionVersion',1,1000000);
  const title=text(b.title,'title',3,120),description=b.description===undefined?'':text(b.description,'description',0,2000);
  const expectedVersion=intIn(b.expectedVersion,'expectedVersion',0,1000000);
  let graph:Prisma.InputJsonValue={},team:Prisma.InputJsonValue|typeof Prisma.DbNull=Prisma.DbNull;
  if(kind==='WORKFLOW'){
   if(!b.graph||typeof b.graph!=='object'||Array.isArray(b.graph))throw new BadRequestException('graph must be an object');
   const g=b.graph as Record<string,unknown>;
   if(g.id!==blueprintId||g.version!==definitionVersion)throw new BadRequestException('graph.id and graph.version must equal blueprintId and definitionVersion');
   if(JSON.stringify(g).length>200000)throw new BadRequestException('graph too large');
   graph=json(g);
  }else{
   if(b.graph!==undefined)throw new BadRequestException('Team drafts are compiled from their members; do not send a graph');
   team=json(parseTeam(b.team));
  }
  // Close-out round 2 (S09): canvas positions for the graph's steps (workflow drafts only).
  const nodeIds=kind==='WORKFLOW'?((b.graph as {nodes?:{id?:unknown}[]}).nodes??[]).map(n=>String(n?.id??'')):[];
  const layout=parseLayout(b.layout,nodeIds);
  const stepSettings=b.stepSettings===undefined?{}:b.stepSettings;
  if(!stepSettings||typeof stepSettings!=='object'||Array.isArray(stepSettings)||JSON.stringify(stepSettings).length>50000)
   throw new BadRequestException('stepSettings must be an object');
  const org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   const released=await tx.blueprintDeployment.findFirst({where:{organizationId:org,blueprintId:kind==='TEAM'?'team-'+blueprintId.replace(/^team-/,''):blueprintId,
    revision:definitionVersion},select:{id:true}});
   if(released)throw new ConflictException('This definition version has a release; save it as definitionVersion '+(definitionVersion+1));
   const data={kind,blueprintId,definitionVersion,title,description,graph,stepSettings:json(stepSettings),team,layout:layout?json(layout):Prisma.DbNull,compileReport:Prisma.DbNull,compiledDigest:null,
    status:'DRAFT',updatedBy:identity.userId};
   let row;
   if(b.id===undefined){
    if(expectedVersion!==0)throw new ConflictException('New drafts use expectedVersion 0');
    try{row=await tx.workflowStudioDraft.create({data:{organizationId:org,createdBy:identity.userId,...data}});}
    catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2002')throw new ConflictException('A draft with this blueprintId and definitionVersion exists');throw e;}
   }else{
    const prior=await tx.workflowStudioDraft.findFirst({where:{organizationId:org,id:id(b.id)}});
    if(!prior)throw new NotFoundException('Draft not found');
    if(prior.kind!==kind)throw new BadRequestException('A draft cannot change kind');
    const changed=await tx.workflowStudioDraft.updateMany({where:{organizationId:org,id:prior.id,version:expectedVersion},data:{...data,version:{increment:1}}});
    if(changed.count!==1)throw new ConflictException('Draft changed since you opened it; reload');
    row=await tx.workflowStudioDraft.findFirstOrThrow({where:{organizationId:org,id:prior.id}});
   }
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:'STUDIO_DRAFT_SAVED',objectType:'WorkflowStudioDraft',
    objectId:row.id,correlationId:row.id,after:{kind,blueprintId,definitionVersion,version:row.version}}});
   // Close-out Z7b: package linkage commits with the canonical draft write.
   await onSaved?.(tx,row.id);
   return this.view(row);
  });
 }

 /**
  * Close-out round 2 (WF28): chat-to-team assembly. A conversation owner or member turns the conversation into a TEAM
  * draft (to edit, compile and release through the normal reviewed path). Reads the conversation only; creates no agent.
  */
 async teamFromConversation(identity:VerifiedIdentity,raw:unknown){
  need(identity,'workflow:manage');
  const b=exact(raw,['threadId','blueprintId'],['definitionVersion']);
  const threadId=id(b.threadId),org=identity.organizationId;
  const source=await withMarketingTenant(this.db,org,async tx=>{
   const thread=await tx.agentConversation.findFirst({where:{organizationId:org,id:threadId}});
   if(!thread)throw new NotFoundException('Conversation not found');
   const member=thread.ownerId===identity.userId||!!await tx.agentConversationParticipant.findFirst({where:{organizationId:org,threadId,userId:identity.userId,status:'ACTIVE',role:'MEMBER'}});
   if(!member)throw new ForbiddenException('Only the conversation owner or a member can assemble a team from it');
   const profile=await tx.tenantAgentProfile.findFirst({where:{organizationId:org,id:thread.profileId},select:{agentId:true}});
   const messages=await tx.agentConversationMessage.findMany({where:{organizationId:org,threadId},orderBy:{createdAt:'asc'},take:200,select:{message:true}});
   return{thread,agentId:profile?.agentId??'',messages:messages.map(m=>m.message)};
  });
  const team=proposeTeamFromConversation(source.agentId,source.thread.title,source.messages);
  const saved=await this.saveDraft(identity,{expectedVersion:0,kind:'TEAM',blueprintId:b.blueprintId,definitionVersion:b.definitionVersion??1,
   title:('Team: '+source.thread.title).slice(0,120).padEnd(3,'.'),description:'Assembled from conversation '+threadId+'. Review the members and handovers, then compile.',team});
  await withMarketingTenant(this.db,org,tx=>tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:'STUDIO_TEAM_FROM_CONVERSATION',
   objectType:'AgentConversation',objectId:threadId,correlationId:threadId,after:json({members:team.members.map(m=>m.agentId),externalEffectsAuthorized:false})}}));
  return{...saved as object,assembledFrom:{threadId,members:team.members.length},agentsCreated:0,...offline};
 }

 async compileDraft(identity:VerifiedIdentity,draftId:unknown,raw:unknown){
  need(identity,'workflow:manage');
  const b=exact(raw,['expectedVersion']);
  const expectedVersion=intIn(b.expectedVersion,'expectedVersion',1,1000000);
  const org=identity.organizationId;
  const draft=await withMarketingTenant(this.db,org,tx=>tx.workflowStudioDraft.findFirst({where:{organizationId:org,id:id(draftId)}}));
  if(!draft)throw new NotFoundException('Draft not found');
  if(draft.version!==expectedVersion)throw new ConflictException('Draft changed since you opened it; reload');
  let report:CompileReport,graph:unknown=draft.graph;
  if(draft.kind==='TEAM'){
   const team=parseTeam(draft.team);
   const handover=teamHandoverIssues(team.members);
   try{
    // The agent-release owner checks each member's exact, trusted, active release and capabilities.
    const evidence=await this.agents.teamPreview(org,identity,teamAssemblyPayload(draft.blueprintId,draft.definitionVersion,team.members));
    graph=evidence.manifest.draft;
    // Close-out round 2 (WF28): each member's typed handover becomes part of its signed step contract (checked at run time).
    const base=(draft.stepSettings&&typeof draft.stepSettings==='object'&&!Array.isArray(draft.stepSettings)?draft.stepSettings:{}) as Record<string,Record<string,unknown>>;
    const settings={...base,...Object.fromEntries(team.members.map((m,i)=>{const key='member-'+String(i+1).padStart(2,'0');
     return[key,{label:m.roleLabel.slice(0,80),...(base[key]??{}),handover:{input:m.input,output:m.output}}];}))};
    report=compileStudioDraft(graph,settings);
   }catch(e){
    if(!(e instanceof ForbiddenException||e instanceof ConflictException||e instanceof BadRequestException))throw e;
    report=compileStudioDraft(null);
    report.stages[0]={stage:'PARSE',status:'FAIL',issues:[{code:'TEAM_EVIDENCE_REFUSED',detail:e.message}]};
   }
   if(handover.length){
    const type=report.stages.find(s=>s.stage==='TYPE_CHECK')!;
    type.issues.push(...handover);type.status='FAIL';
    report.ok=false;report.manifest=null;report.digest=null;report.signaturePayload=null;
    const pkg=report.stages.find(s=>s.stage==='PACKAGE')!;pkg.status='SKIPPED';
   }
  }else report=compileStudioDraft(draft.graph,draft.stepSettings);
  return withMarketingTenant(this.db,org,async tx=>{
   const changed=await tx.workflowStudioDraft.updateMany({where:{organizationId:org,id:draft.id,version:expectedVersion},data:{
    compileReport:json(report),compiledDigest:report.digest,status:report.ok?'COMPILED':'DRAFT',graph:json(graph??{}),updatedBy:identity.userId,version:{increment:1}}});
   if(changed.count!==1)throw new ConflictException('Draft changed while compiling; reload');
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:'STUDIO_DRAFT_COMPILED',objectType:'WorkflowStudioDraft',
    objectId:draft.id,correlationId:draft.id,after:{ok:report.ok,digest:report.digest,profile:report.executableProfile,failed:report.stages.filter(s=>s.status==='FAIL').map(s=>s.stage)}}});
   return{draft:this.view(await tx.workflowStudioDraft.findFirstOrThrow({where:{organizationId:org,id:draft.id}})),report};
  });
 }

 async runs(identity:VerifiedIdentity){
  need(identity,'workflow:view');
  const org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   const rows=await tx.workflowExecution.findMany({where:{organizationId:org,workflowType:DAG_TYPE},orderBy:{startedAt:'desc'},take:50,
    select:{id:true,status:true,currentStep:true,version:true,startedAt:true,updatedAt:true,completedAt:true,input:true,error:true,leaseExpiresAt:true}});
   const ids=rows.map(r=>r.id);
   const steps=ids.length?await tx.workflowStepExecution.groupBy({by:['workflowExecutionId','status'],where:{organizationId:org,workflowExecutionId:{in:ids}},_count:{_all:true}}):[];
   const actions=ids.length?await tx.workflowSupervisionAction.findMany({where:{organizationId:org,workflowExecutionId:{in:ids}},orderBy:{createdAt:'desc'},take:500}):[];
   return{runs:rows.map(r=>{
    const meta=(r.input??{}) as {blueprintId?:string;deploymentId?:string;releaseDigest?:string;objective?:string};
    const err=(r.error??null) as {supervisionPaused?:boolean;pausedFrom?:string;reason?:string}|null;
    return{id:r.id,status:r.status,currentStep:r.currentStep,version:r.version,startedAt:r.startedAt,updatedAt:r.updatedAt,completedAt:r.completedAt,
     blueprintId:meta.blueprintId??null,deploymentId:meta.deploymentId??null,releaseDigest:meta.releaseDigest??null,
     paused:err?.supervisionPaused===true,pausedFrom:err?.supervisionPaused?err.pausedFrom??null:null,leaseActive:!!r.leaseExpiresAt&&r.leaseExpiresAt>new Date(),
     steps:Object.fromEntries(steps.filter(s=>s.workflowExecutionId===r.id).map(s=>[s.status,s._count._all])),
     supervision:actions.filter(a=>a.workflowExecutionId===r.id).map(a=>({action:a.action,reason:a.reason,actorId:a.actorId,fromStatus:a.fromStatus,toStatus:a.toStatus,at:a.createdAt}))};
   }),...offline};
  });
 }

 async control(identity:VerifiedIdentity,runId:unknown,raw:unknown){
  need(identity,'workflow:manage');
  const b=exact(raw,['expectedVersion','action','reason']);
  const action=b.action as SupervisionAction;
  if(!SUPERVISION_ACTIONS.includes(action))throw new BadRequestException('action must be one of '+SUPERVISION_ACTIONS.join(', '));
  const reason=text(b.reason,'reason',5,1000),expectedVersion=intIn(b.expectedVersion,'expectedVersion',1,100000000);
  const org=identity.organizationId,wid=id(runId);
  return withMarketingTenant(this.db,org,async tx=>{
   const run=await tx.workflowExecution.findFirst({where:{organizationId:org,id:wid,workflowType:DAG_TYPE}});
   if(!run)throw new NotFoundException('Workflow run not found');
   if(run.version!==expectedVersion)throw new ConflictException('Run changed since you opened it; reload');
   const t=supervisionTransition(run.status,run.error,action);
   const now=new Date();
   if(action!=='GUIDANCE'){
    // Fencing: clearing the lease and bumping its generation makes any in-flight worker step fail its
    // owner/generation check, so nothing advances after this commit.
    const fence={leaseOwner:null,leaseExpiresAt:null,leaseGeneration:{increment:1},version:{increment:1}};
    const data:Prisma.WorkflowExecutionUpdateManyMutationInput=action==='PAUSE'
     ?{...fence,status:'BLOCKED',error:json({supervisionPaused:true,pausedFrom:run.status,pausedBy:identity.userId,pausedAt:now.toISOString(),reason})}
     :action==='RESUME'
      ?{...fence,status:t.toStatus as 'RUNNING'|'WAITING_APPROVAL',error:Prisma.DbNull}
      :{...fence,status:'CANCELLED',completedAt:now,error:json({terminatedBySupervisor:true,terminatedBy:identity.userId,reason,externalEffectsAuthorized:false})};
    const changed=await tx.workflowExecution.updateMany({where:{organizationId:org,id:run.id,version:expectedVersion},data});
    if(changed.count!==1)throw new ConflictException('Run changed concurrently; reload');
    if(action==='TERMINATE'){
     // Close-out round 2 (E24): terminating a run undoes its completed internal commands that have a signed compensation.
     const meta=run.input as {deploymentId?:string;releaseDigest?:string;requestedBy?:string;blueprintId?:string};
     const rel=await tx.blueprintDeployment.findFirst({where:{organizationId:org,id:meta.deploymentId??''}});
     let manifest:ReturnType<typeof parseOfflineDagManifest>|null=null;
     try{if(rel&&rel.digest===meta.releaseDigest&&offlineDagDigest(rel.manifest)===rel.digest&&verifyOfflineDagSignature(rel.manifest,rel.signature,rel.signerKeyId,offlineDagTrust()))
      manifest=parseOfflineDagManifest(rel.manifest);}catch{manifest=null;}
     if(manifest)await runDagRecovery(tx,{organizationId:org,runId:run.id,correlationId:run.correlationId,manifest,requestedBy:meta.requestedBy??'',
      blueprintId:meta.blueprintId??'',failedStepKey:null,cause:'TERMINATED',reason:'Terminated by a supervisor: '+reason});
    }
   }
   await tx.workflowSupervisionAction.create({data:{organizationId:org,workflowExecutionId:run.id,action,reason,actorId:identity.userId,
    fromStatus:run.status,toStatus:t.toStatus,fromLeaseGeneration:run.leaseGeneration}});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:'WORKFLOW_RUN_'+action,objectType:'WorkflowExecution',
    objectId:run.id,correlationId:run.correlationId,before:{status:run.status,leaseGeneration:run.leaseGeneration},after:{status:t.toStatus,reason}}});
   const after=await tx.workflowExecution.findFirstOrThrow({where:{organizationId:org,id:run.id},select:{id:true,status:true,version:true,leaseGeneration:true}});
   return{...after,action,...offline};
  });
 }

/**
  * Close-out Z2 (WF83): per-step supervision. RETRY puts an uncertain or failed agent/command step back to pending;
  * SKIP_REQUEST asks a second supervisor to skip a non-gate step; SKIP_DECIDE records that independent decision.
  * Review gates (human tasks, approvals) and steps with signed acceptance criteria can never be skipped.
  */
 async stepControl(identity:VerifiedIdentity,runId:unknown,raw:unknown){
  need(identity,'workflow:manage');
  const b=exact(raw,['expectedVersion','action','stepKey','reason'],['decision']);
  const action=b.action as 'RETRY'|'SKIP_REQUEST'|'SKIP_DECIDE';
  if(!['RETRY','SKIP_REQUEST','SKIP_DECIDE'].includes(action))throw new BadRequestException('action must be RETRY, SKIP_REQUEST or SKIP_DECIDE');
  const reason=text(b.reason,'reason',5,1000),expectedVersion=intIn(b.expectedVersion,'expectedVersion',1,100000000);
  const stepKey=typeof b.stepKey==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(b.stepKey)?b.stepKey:null;
  if(!stepKey)throw new BadRequestException('stepKey required');
  const org=identity.organizationId,wid=id(runId);
  return withMarketingTenant(this.db,org,async tx=>{
   const run=await tx.workflowExecution.findFirst({where:{organizationId:org,id:wid,workflowType:DAG_TYPE}});
   if(!run)throw new NotFoundException('Workflow run not found');
   if(run.version!==expectedVersion)throw new ConflictException('Run changed since you opened it; reload');
   if(['COMPLETED','CANCELLED'].includes(run.status))throw new ConflictException('Run already finished');
   const step=await tx.workflowStepExecution.findFirst({where:{organizationId:org,workflowExecutionId:run.id,stepKey}});
   if(!step)throw new NotFoundException('Step not found in this run');
   const type=(step.input as {type?:string}|null)?.type??'';
   const meta=run.input as {deploymentId?:string;releaseDigest?:string};
   const release=await tx.blueprintDeployment.findFirst({where:{organizationId:org,id:meta.deploymentId??''}});
   if(!release||release.digest!==meta.releaseDigest)throw new ConflictException('The release of this run is no longer available');
   const manifest=parseOfflineDagManifest(release.manifest);
   const plan=planOfflineDag(manifest),planned=plan.find(p=>p.id===stepKey);
   const steps=await tx.workflowStepExecution.findMany({where:{organizationId:org,workflowExecutionId:run.id}});
   if(!planned||planned.predecessors.some(p=>steps.find(x=>x.stepKey===p)?.status!=='COMPLETED'))
    throw new ConflictException('Only the step the run is waiting on can be controlled');
   const fence={leaseOwner:null,leaseExpiresAt:null,leaseGeneration:{increment:1},version:{increment:1}};
   const supervisorPaused=(run.error as {supervisionPaused?:unknown}|null)?.supervisionPaused===true;
   const record=async(kind:string,toStatus:string,after:Record<string,unknown>)=>{
    await tx.workflowSupervisionAction.create({data:{organizationId:org,workflowExecutionId:run.id,action:kind,reason,actorId:identity.userId,
     fromStatus:run.status,toStatus,fromLeaseGeneration:run.leaseGeneration}});
    await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:'WORKFLOW_STEP_'+kind,objectType:'WorkflowExecution',
     objectId:run.id,correlationId:run.correlationId,after:json({stepKey,reason,...after,externalEffectsAuthorized:false})}});
   };
   if(action==='RETRY'){
    if(!['AGENT_TASK','DOMAIN_COMMAND','LOOP_BOUNDED'].includes(type)||!['RUNNING','FAILED','BLOCKED'].includes(step.status))
     throw new ConflictException('Only a stuck, failed or uncertain agent or command step can be retried');
    if(run.status!=='BLOCKED')throw new ConflictException('Retry applies to a blocked run; pause it first if it is still moving');
    await tx.workflowStepExecution.updateMany({where:{id:step.id,organizationId:org,status:step.status},data:{status:'PENDING',attempt:{increment:1},completedAt:null,
     output:json({retriedBy:identity.userId,previousStatus:step.status,previousOutput:step.output,externalEffectsAuthorized:false})}});
    const toStatus=supervisorPaused?'BLOCKED':'RUNNING';
    if(!supervisorPaused){
     const changed=await tx.workflowExecution.updateMany({where:{organizationId:org,id:run.id,version:expectedVersion},data:{...fence,status:'RUNNING',error:Prisma.DbNull,completedAt:null,currentStep:stepKey}});
     if(changed.count!==1)throw new ConflictException('Run changed concurrently; reload');
    }
    await record('RETRY',toStatus,{attempt:step.attempt+1});
    return{runId:run.id,stepKey,action,status:toStatus,...offline};
   }
   const gate=['HUMAN_TASK','APPROVAL','TRIGGER','END'].includes(type)||!!manifest.stepContracts?.[stepKey]?.acceptance.length;
   if(gate)throw new ForbiddenException('Review gates, start, end and steps with acceptance criteria cannot be skipped');
   const scopeDigest=createHash('sha256').update(JSON.stringify(['z2-step-skip',org,run.id,stepKey,step.id,release.digest])).digest('hex');
   if(action==='SKIP_REQUEST'){
    if(step.status==='COMPLETED')throw new ConflictException('Step already completed');
    const approval=await createGovernedApproval(tx,{organizationId:org,objectType:'WorkflowStepSkip',objectId:run.id+':'+stepKey,scopeDigest,requestedBy:identity.userId,
     requiredAuthority:'WORKFLOW_SUPERVISOR',riskLevel:'R2',scope:{runId:run.id,stepKey,stepId:step.id,releaseDigest:release.digest,reason}});
    await record('SKIP_REQUESTED',run.status,{approvalId:approval.id});
    return{runId:run.id,stepKey,action,approvalId:approval.id,status:run.status,...offline};
   }
   if(b.decision!=='APPROVED'&&b.decision!=='REJECTED')throw new BadRequestException('decision: APPROVED or REJECTED');
   const pending=await tx.approval.findFirst({where:{organizationId:org,objectType:'Governed:WorkflowStepSkip',objectId:run.id+':'+stepKey,decision:'PENDING'}});
   if(!pending)throw new NotFoundException('No pending skip request for this step');
   const decided=await decideGovernedApproval(tx,{organizationId:org,approvalId:pending.id,objectType:'WorkflowStepSkip',objectId:run.id+':'+stepKey,scopeDigest,
    deciderUserId:identity.userId,decision:b.decision as 'APPROVED'|'REJECTED',rationale:reason});
   if(decided.decision!=='APPROVED'){await record('SKIP_REJECTED',run.status,{approvalId:pending.id});return{runId:run.id,stepKey,action,decision:'REJECTED',status:run.status,...offline};}
   const skipped=await tx.workflowStepExecution.updateMany({where:{id:step.id,organizationId:org,status:{not:'COMPLETED'}},data:{status:'COMPLETED',completedAt:new Date(),
    output:json({skipped:true,approvalId:pending.id,previousStatus:step.status,externalEffectsAuthorized:false})}});
   if(skipped.count!==1)throw new ConflictException('Step changed concurrently');
   // A skip-approval is rejected if anything else moved the run meanwhile (the version must still match).
   const resume=run.status==='BLOCKED'&&!supervisorPaused;
   const changed=await tx.workflowExecution.updateMany({where:{organizationId:org,id:run.id,version:expectedVersion},
    data:{...fence,...(resume?{status:'RUNNING',error:Prisma.DbNull,completedAt:null}:{}),currentStep:stepKey}});
   if(changed.count!==1)throw new ConflictException('Run changed concurrently; reload');
   await record('SKIPPED',resume?'RUNNING':run.status,{approvalId:pending.id});
   return{runId:run.id,stepKey,action,decision:'APPROVED',status:resume?'RUNNING':run.status,...offline};
  });
 }

 /**
  * Close-out Z2 (WF29): moves a paused or blocked run to a newer active release of the same blueprint.
  * Completed agent, command and control steps carry over when the new release has the same step with the same
  * type and all its prerequisites also carried; review gates never carry (an approval is bound to its release),
  * so they run again. The old run is cancelled with a pointer to the new one.
  */
 async migrateRun(identity:VerifiedIdentity,runId:unknown,raw:unknown){
  need(identity,'workflow:manage');
  const b=exact(raw,['expectedVersion','targetDeploymentId','reason']);
  const reason=text(b.reason,'reason',5,1000),expectedVersion=intIn(b.expectedVersion,'expectedVersion',1,100000000),target=id(b.targetDeploymentId);
  const org=identity.organizationId,wid=id(runId);
  return withMarketingTenant(this.db,org,async tx=>{
   const run=await tx.workflowExecution.findFirst({where:{organizationId:org,id:wid,workflowType:DAG_TYPE}});
   if(!run)throw new NotFoundException('Workflow run not found');
   if(run.version!==expectedVersion)throw new ConflictException('Run changed since you opened it; reload');
   if(run.status!=='BLOCKED')throw new ConflictException('Pause the run (or let it block) before moving it to another release');
   const meta=run.input as Record<string,unknown>&{blueprintId?:string;releaseDigest?:string;agentPins?:Record<string,number>};
   if(run.causationId?.startsWith('dag-series-'))throw new ConflictException('Runs of a recurring series move with their series, not one by one');
   const next=await tx.blueprintDeployment.findFirst({where:{organizationId:org,id:target}});
   if(!next||next.status!=='ACTIVE'||next.blueprintId!==meta.blueprintId)throw new ConflictException('Target must be the active release of the same blueprint');
   if(next.digest===meta.releaseDigest)throw new ConflictException('The run already uses this release');
   const manifest=parseOfflineDagManifest(next.manifest);
   if(offlineDagDigest(manifest)!==next.digest||!verifyOfflineDagSignature(manifest,next.signature,next.signerKeyId,offlineDagTrust()))
    throw new ForbiddenException('Target release signature untrusted');
   const plan=planOfflineDag(manifest);
   const old=await tx.workflowStepExecution.findMany({where:{organizationId:org,workflowExecutionId:run.id}});
   const carried=new Map<string,typeof old[number]>();
   for(const p of plan){
    const prior=old.find(x=>x.stepKey===p.id);
    const priorType=(prior?.input as {type?:string}|null)?.type;
    if(prior?.status==='COMPLETED'&&priorType===p.type&&!['HUMAN_TASK','APPROVAL'].includes(p.type)&&p.predecessors.every(q=>carried.has(q)))carried.set(p.id,prior);
   }
   const agentIds=[...new Set(plan.map(p=>p.agentId).filter((x):x is string=>!!x))];
   const installed=await tx.agent.findMany({where:{organizationId:org,id:{in:agentIds}},select:{id:true,version:true,status:true}});
   if(installed.some(a=>a.status!=='ACTIVE'))throw new ForbiddenException('An agent in the target release is disabled');
   const agentPins=Object.fromEntries(agentIds.map(a=>[a,installed.find(x=>x.id===a)?.version??1]));
   const newId=randomUUID(),correlationId='z2-migrated-'+createHash('sha256').update(JSON.stringify([org,run.id,next.digest])).digest('hex');
   await tx.workflowExecution.create({data:{id:newId,organizationId:org,workflowType:DAG_TYPE,correlationId,causationId:run.id,status:'RUNNING',currentStep:'MIGRATED',
    input:json({...meta,deploymentId:next.id,releaseDigest:next.digest,revision:next.revision,agentPins,migratedFrom:{runId:run.id,releaseDigest:meta.releaseDigest,
     carriedSteps:[...carried.keys()]},externalEffectsAuthorized:false})}});
   await tx.workflowStepExecution.createMany({data:plan.map(p=>{const c=carried.get(p.id);return{organizationId:org,workflowExecutionId:newId,stepKey:p.id,
    status:c?'COMPLETED':'PENDING',...(c?{completedAt:c.completedAt??new Date()}:{}),
    input:json({type:p.type,agentId:p.agentId,order:p.order,predecessorKeys:p.predecessors,externalEffectsAuthorized:false}),
    ...(c?{output:json({migratedFrom:c.id,previousOutput:c.output,externalEffectsAuthorized:false})}:{})};})});
   const closed=await tx.workflowExecution.updateMany({where:{organizationId:org,id:run.id,version:expectedVersion},data:{status:'CANCELLED',completedAt:new Date(),
    leaseOwner:null,leaseExpiresAt:null,leaseGeneration:{increment:1},version:{increment:1},error:json({migratedTo:newId,targetReleaseDigest:next.digest,reason,externalEffectsAuthorized:false})}});
   if(closed.count!==1)throw new ConflictException('Run changed concurrently; reload');
   await tx.workflowSupervisionAction.create({data:{organizationId:org,workflowExecutionId:run.id,action:'MIGRATE',reason,actorId:identity.userId,
    fromStatus:run.status,toStatus:'CANCELLED',fromLeaseGeneration:run.leaseGeneration}});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:'WORKFLOW_RUN_MIGRATED',objectType:'WorkflowExecution',objectId:run.id,
    correlationId:run.correlationId,after:json({newRunId:newId,fromDigest:meta.releaseDigest,toDigest:next.digest,carried:[...carried.keys()],
     rerun:plan.filter(p=>!carried.has(p.id)).map(p=>p.id),reason,externalEffectsAuthorized:false})}});
   return{oldRunId:run.id,newRunId:newId,carried:[...carried.keys()],rerun:plan.filter(p=>!carried.has(p.id)).map(p=>p.id),...offline};
  });
 }

 private view(d:{id:string;kind:string;blueprintId:string;definitionVersion:number;title:string;description:string;graph:Prisma.JsonValue;
  stepSettings:Prisma.JsonValue;team:Prisma.JsonValue;layout?:Prisma.JsonValue;compileReport:Prisma.JsonValue;compiledDigest:string|null;status:string;createdBy:string;updatedBy:string;
  version:number;createdAt:Date;updatedAt:Date}){
  return{...d,createdAt:d.createdAt.toISOString(),updatedAt:d.updatedAt.toISOString(),...offline};
 }
}
