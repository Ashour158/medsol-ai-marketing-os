// Blueprint: WF04
import {handoverInputSatisfied} from './workflow-studio-compiler.js';
import {X1WorkOperations} from './x1-work-operations.js';
import {WORK_TYPE} from './x1-work-planning-domain.js';
import {AGENT_ROSTER} from '@medsol/agent-runtime';
import {parseWorkControl,validateNewWorkControl,startWindowState,assertWorkLedger,projectWorkControl,type WorkControl} from './wf54-work-control.js';
import {assignmentPin,assertAssignedReviewer} from './wf54-assignment.js';
import {matchesCurrentAssignment} from './y3-gate-reassignment.js'; // Close-out Y3
import {DAG_SERIES,dagRecurringConfigured,parseRecurrence,recurrenceWindows,seriesIdFor,occurrenceKey,ownerSubjectDigest,sealSeries,readSeries,occurrenceControl,matchesOccurrence,type Recurrence,type SeriesGrant} from './wf54-recurring-dag.js';
import {createDagOutputPin,dagOutputPinMatches} from './wf80-dag-output-pin.js';
import {parseOfflineDagManifest,offlineDagDigest,verifyOfflineDagSignature,
 offlineDagTrust,planOfflineDag,canaryAllows,SAFE_DAG_CAPABILITY}
 from './r3g-offline-dag.js';
import { Prisma } from '@prisma/client';
import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import {MarketingLearningService} from './marketing-learning.service.js';
import {curateDagEvidence,assertDagEvidenceCurrent,type DagEvidenceRef} from './r3g-dag-evidence.js';
import { createHash,randomUUID } from 'node:crypto';
import { MarketingRequest, MarketingRequestSchema,simulateBlueprintDraft,type BlueprintSimulationResult } from '@medsol/contracts';
import { PrismaService,withMarketingTenant,withSerializableRetry } from './prisma.service.js';
import { AgentService } from './agent.service.js';
import { CampaignService } from './campaign.service.js';
import { WorkflowLeaseService, type WorkflowLease } from './workflow-lease.service.js';
import {hasMarketingPermission} from './marketing-permissions.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {assertActorPermissionInTenantTransaction} from './tenant-role-policy.service.js';
import {runDagRecovery} from './dag-recovery.js';
import {createStandaloneTask} from './x1-work-operations.js';

type WorkflowResult = { workflowExecutionId: string; status: string; currentStep: string; correlationId: string; output?: unknown };

/** Part XV C9a (WF28): at most this many parallel branch agents run at once in one DAG run. */
export const DAG_PARALLEL_AGENT_LIMIT=4;
@Injectable()
export class MarketingWorkflowService {
  workOperations(){return new X1WorkOperations(this.db);}
  constructor(private readonly db: PrismaService, private readonly agents: AgentService, private readonly campaigns: CampaignService, private readonly leases: WorkflowLeaseService,
    @Optional() private readonly learning?: MarketingLearningService) {}


  /**
   * R3 virtual graph run. The existing WorkflowExecution/WorkflowStepExecution
   * is the sole execution ledger. It is a deterministic, atomic no-effect
   * simulation: does NOT call agents, models, MCP, A2A, or domain commands.
   * Later real graph execution must use the canonical lease/fencing engine.
   */
  async simulateBlueprint(organizationId:string,identity:VerifiedIdentity,
    input:{draft?:unknown;requestKey?:unknown}){
    if(!identity||identity.organizationId!==organizationId||
       !identity.userId||!identity.subject||
       !hasMarketingPermission(identity,'EXECUTE_WORKFLOW'))
      throw new ForbiddenException('Verified tenant workflow operator required');
    const requestKey=input?.requestKey;
    if(typeof requestKey!=='string'||requestKey.length<12||
       requestKey.length>160||!/^[A-Za-z0-9_-]+$/.test(requestKey))
      throw new BadRequestException('Stable 12-160 character simulation idempotency key required');
    const preview=simulateBlueprintDraft(input?.draft);
    const sourceDigest=createHash('sha256').update(
     JSON.stringify(input?.draft??null)).digest('hex');
    const fingerprint=createHash('sha256').update(JSON.stringify([
     'medsol-r3-virtual-blueprint-v1',organizationId,identity.userId,requestKey
    ])).digest('hex');
    const correlationId='r3-virtual-'+fingerprint;
    const authorize=async(tx:Prisma.TransactionClient)=>{
      const actor=await tx.user.findFirst({where:{
       organizationId,id:identity.userId,oidcSubject:identity.subject,disabledAt:null
      },select:{role:true}});
      if(!actor||actor.role.toUpperCase()!==identity.role.toUpperCase())
       throw new ForbiddenException('Active OIDC tenant operator required');
    };
    const lookup=async(tx:Prisma.TransactionClient)=>{
      const row=await tx.workflowExecution.findFirst({where:{
       organizationId,correlationId,workflowType:'BLUEPRINT_VIRTUAL_SIMULATION'
      }});
      if(!row)return null;
      const meta=row.input as {sourceDigest?:string};
      if(meta?.sourceDigest!==sourceDigest)
       throw new ConflictException('Blueprint simulation key already bound to another draft');
      return{workflowExecutionId:row.id,status:'SIMULATED' as const,
       replayed:true,saved:true,preview:row.output as unknown as BlueprintSimulationResult,
       externalEffectsAuthorized:false as const};
    };
    const work=async(tx:Prisma.TransactionClient)=>{
      await tx.$queryRaw`SELECT set_config('app.marketing_tenant_id', ${organizationId}, true)`;
      await authorize(tx);
      const existing=await lookup(tx);
      if(existing)return existing;
      if(preview.status!=='SIMULATED')
       return{workflowExecutionId:null,status:'BLOCKED' as const,
        replayed:false,saved:false,preview,externalEffectsAuthorized:false as const};
      const now=new Date();
      const workflow=await tx.workflowExecution.create({data:{
       id:randomUUID(),organizationId,correlationId,
       workflowType:'BLUEPRINT_VIRTUAL_SIMULATION',
       currentStep:'SIMULATED_END',status:'COMPLETED',
       input:{blueprintId:preview.blueprintId,version:preview.version,
        sourceDigest,simulationOnly:true,externalEffectsAuthorized:false},
       output:preview as unknown as Prisma.InputJsonValue,
       completedAt:now
      }});
      await tx.workflowStepExecution.createMany({data:preview.steps.map(step=>({
       organizationId,workflowExecutionId:workflow.id,stepKey:step.nodeId,
       status:'COMPLETED',
       input:{nodeId:step.nodeId,nodeType:step.nodeType,
        virtualAgentId:step.agentId},
       output:{kind:step.kind,order:step.order,
        predecessors:step.predecessors,downstream:step.downstream,
        requiresHumanDecision:step.requiresHumanDecision,
        isActualAgentExecution:false,externalEffectsAuthorized:false},
       completedAt:now
      }))});
      await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',
       actorId:identity.userId,action:'BLUEPRINT_VIRTUAL_SIMULATION_COMPLETED',
       objectType:'WorkflowExecution',objectId:workflow.id,
       correlationId:workflow.id,after:{blueprintId:preview.blueprintId,
        sourceDigest,virtualSteps:preview.stepCount,
        realAgentExecutions:0,modelCalls:0,mcpCalls:0,domainWrites:0,
        externalEffectsAuthorized:false}}});
      await tx.outboxEvent.create({data:{organizationId,eventId:randomUUID(),
       eventType:'BlueprintVirtualSimulationCompletedInternal',
       aggregateType:'WorkflowExecution',aggregateId:workflow.id,
       correlationId:workflow.id,
       payload:{workflowExecutionId:workflow.id,
        blueprintId:preview.blueprintId,virtualSteps:preview.stepCount,
        externalEffectsAuthorized:false}}});
      return{workflowExecutionId:workflow.id,status:'SIMULATED' as const,
       replayed:false,saved:true,preview,externalEffectsAuthorized:false as const};
    };
    try{
      return await this.db.$transaction(work,{
       isolationLevel:Prisma.TransactionIsolationLevel.Serializable
      });
    }catch(error){
      if(!['P2002','P2034'].includes((error as {code?:string})?.code??''))
       throw error;
      return this.db.$transaction(async tx=>{
       await tx.$queryRaw`SELECT set_config('app.marketing_tenant_id', ${organizationId}, true)`;
       await authorize(tx);
       const existing=await lookup(tx);
       if(existing)return existing;
       throw new ConflictException('Concurrent blueprint simulation claim; retry same key');
      },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
    }
  }


  // R3-G. This is the existing canonical workflow authority; there is
  // intentionally no second scheduler, agent registry or workflow ledger.
  private dagTransaction<T>(organizationId:string,
    fn:(tx:Prisma.TransactionClient)=>Promise<T>){
    if(!/^[A-Za-z0-9_-]{3,160}$/.test(organizationId))
      throw new BadRequestException('Stable tenant identifier required');
    return withSerializableRetry(()=>this.db.$transaction(async tx=>{
      await tx.$queryRaw`SELECT set_config('app.marketing_tenant_id', ${organizationId}, true)`;
      return fn(tx);
    },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable}));
  }
  private async dagAuthorize(tx:Prisma.TransactionClient,organizationId:string,
   identity:VerifiedIdentity,permission:'MANAGE_TENANT'|'EXECUTE_WORKFLOW'|'READ_AUDIT'){
    if(!identity||identity.organizationId!==organizationId||!identity.subject||
       !hasMarketingPermission(identity,permission))
      throw new ForbiddenException('Verified tenant workflow authority required');
    const user=await tx.user.findFirst({where:{
      id:identity.userId,organizationId,oidcSubject:identity.subject,disabledAt:null
    },select:{role:true}});
    if(!user||user.role.toUpperCase()!==identity.role.toUpperCase())
      throw new ForbiddenException('Active matching tenant OIDC user required');
    if(permission==='MANAGE_TENANT'&&
       !['ADMIN','SUPER_ADMIN'].includes(user.role.toUpperCase()))
      throw new ForbiddenException('Tenant administrator required');
  }
  private dagId(raw:unknown){
    if(typeof raw!=='string'||!/^[A-Za-z0-9_-]{3,160}$/.test(raw))
      throw new BadRequestException('Stable workflow release identifier required');
    return raw;
  }
  private dagRevision(raw:unknown,zero=false){
    if(!Number.isSafeInteger(raw)||(raw as number)<(zero?0:1)||
       (raw as number)>1000000)
      throw new BadRequestException('Expected active revision required');
    return raw as number;
  }
  private dagEnabled(){
    if(process.env.MARKETING_DAG_OFFLINE_EXECUTION_ENABLED!=='true')
      throw new ForbiddenException('Offline DAG runtime is disabled by default');
    if(process.env.MARKETING_AI_REASONING_ENABLED==='true')
      throw new ForbiddenException('Offline DAG refuses external model-enabled agent runtime');
  }
  private dagReleaseProjection(row:{
   id:string;blueprintId:string;revision:number;manifest:Prisma.JsonValue;
   digest:string;signature:string;signerKeyId:string;status:string;
   createdBy:string;approvedBy:string|null;approvedAt:Date|null;
   activatedAt:Date|null;revokedAt:Date|null
  }){
    const trusted=verifyOfflineDagSignature(row.manifest,row.signature,
     row.signerKeyId,offlineDagTrust());
    const manifest=parseOfflineDagManifest(row.manifest);
    return{id:row.id,blueprintId:row.blueprintId,revision:row.revision,
     digest:row.digest,status:row.status,canaryPercent:manifest.canaryPercent,
     stepCount:manifest.draft.nodes.length,signatureTrusted:trusted,
     createdBy:row.createdBy,approvedBy:row.approvedBy,
     approvedAt:row.approvedAt,activatedAt:row.activatedAt,
     revokedAt:row.revokedAt,externalEffectsAuthorized:false as const};
  }
  async dagReleases(organizationId:string,identity:VerifiedIdentity,blueprintId?:unknown){
    const filter=blueprintId===undefined?undefined:this.dagId(blueprintId);
    return this.dagTransaction(organizationId,async tx=>{
      await this.dagAuthorize(tx,organizationId,identity,'MANAGE_TENANT');
      const rows=await tx.blueprintDeployment.findMany({
       where:{organizationId,...(filter?{blueprintId:filter}:{})},
       orderBy:[{blueprintId:'asc'},{revision:'desc'}],take:100});
      return rows.map(row=>this.dagReleaseProjection(row));
    });
  }
  async dagPropose(organizationId:string,identity:VerifiedIdentity,input:{
    manifest?:unknown;signature?:unknown;signerKeyId?:unknown
  }){
    const manifest=parseOfflineDagManifest(input?.manifest);
    const digest=offlineDagDigest(manifest);
    const signature=typeof input?.signature==='string'?input.signature:'';
    const signerKeyId=this.dagId(input?.signerKeyId);
    if(!verifyOfflineDagSignature(manifest,signature,signerKeyId,offlineDagTrust()))
      throw new ForbiddenException('Separately trusted Ed25519 DAG release required');
    return this.dagTransaction(organizationId,async tx=>{
      await this.dagAuthorize(tx,organizationId,identity,'MANAGE_TENANT');
      const prior=await tx.blueprintDeployment.findFirst({where:{
       organizationId,blueprintId:manifest.draft.id,
       revision:manifest.draft.version}});
      if(prior){
        if(prior.digest!==digest||prior.signature!==signature||
           prior.signerKeyId!==signerKeyId)
          throw new ConflictException('Immutable blueprint version already registered');
        return{...this.dagReleaseProjection(prior),replayed:true};
      }
      const previous=await tx.blueprintDeployment.findFirst({
       where:{organizationId,blueprintId:manifest.draft.id},
       orderBy:{revision:'desc'},select:{revision:true}});
      if(manifest.draft.version!==(previous?.revision??0)+1)
       throw new ConflictException('Blueprint revisions must advance monotonically by one');
      const row=await tx.blueprintDeployment.create({data:{
       id:randomUUID(),organizationId,blueprintId:manifest.draft.id,
       revision:manifest.draft.version,
       manifest:manifest as unknown as Prisma.InputJsonValue,digest,
       signature,signerKeyId,status:'PROPOSED',createdBy:identity.userId
      }});
      await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',
       actorId:identity.userId,action:'DAG_RELEASE_PROPOSED',
       objectType:'BlueprintDeployment',objectId:row.id,correlationId:row.id,
       after:{digest,revision:row.revision,externalEffectsAuthorized:false}}});
      return{...this.dagReleaseProjection(row),replayed:false};
    });
  }
  async dagApprove(organizationId:string,identity:VerifiedIdentity,
   idInput:unknown,expectedRevision:unknown){
    const id=this.dagId(idInput),expected=this.dagRevision(expectedRevision);
    return this.dagTransaction(organizationId,async tx=>{
      await this.dagAuthorize(tx,organizationId,identity,'MANAGE_TENANT');
      const row=await tx.blueprintDeployment.findFirst({where:{organizationId,id}});
      if(!row)throw new NotFoundException('Blueprint release not found');
      if(row.revision!==expected||row.status!=='PROPOSED')
       throw new ConflictException('Stale or already reviewed blueprint');
      if(row.createdBy===identity.userId)
       throw new ForbiddenException('Independent blueprint release reviewer required');
      if(offlineDagDigest(row.manifest)!==row.digest||
       !verifyOfflineDagSignature(row.manifest,row.signature,
        row.signerKeyId,offlineDagTrust()))
       throw new ForbiddenException('Blueprint signature or immutable digest invalid');
      const changed=await tx.blueprintDeployment.updateMany({
       where:{id,organizationId,status:'PROPOSED',revision:expected},
       data:{status:'APPROVED',approvedBy:identity.userId,approvedAt:new Date()}});
      if(changed.count!==1)throw new ConflictException('Concurrent blueprint decision');
      await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',
       actorId:identity.userId,action:'DAG_RELEASE_APPROVED',
       objectType:'BlueprintDeployment',objectId:id,correlationId:id,
       after:{digest:row.digest,dispatchAuthorized:false}}});
      return this.dagReleaseProjection(await tx.blueprintDeployment.findFirstOrThrow({
       where:{id,organizationId}}));
    });
  }
  /** Activating a previously superseded revision is an audited rollback. */
  async dagActivate(organizationId:string,identity:VerifiedIdentity,
   idInput:unknown,expectedActiveRevision:unknown){
    const id=this.dagId(idInput),expected=this.dagRevision(expectedActiveRevision,true);
    return this.dagTransaction(organizationId,async tx=>{
      await this.dagAuthorize(tx,organizationId,identity,'MANAGE_TENANT');
      const target=await tx.blueprintDeployment.findFirst({
       where:{id,organizationId}});
      if(!target)throw new NotFoundException('Blueprint release not found');
      const current=await tx.blueprintDeployment.findFirst({where:{
       organizationId,blueprintId:target.blueprintId,status:'ACTIVE'}});
      if((current?.revision??0)!==expected)
       throw new ConflictException('Stale active blueprint revision');
      if(current?.id===id)return{
       ...this.dagReleaseProjection(current),replayed:true};
      if(!['APPROVED','SUPERSEDED'].includes(target.status))
       throw new ConflictException('Signed approved or superseded release required');
      if(offlineDagDigest(target.manifest)!==target.digest||
       !verifyOfflineDagSignature(target.manifest,target.signature,
        target.signerKeyId,offlineDagTrust()))
       throw new ForbiddenException('Untrusted or changed blueprint release');
      if(current){
       const changed=await tx.blueprintDeployment.updateMany({where:{
        id:current.id,organizationId,status:'ACTIVE'},
        data:{status:'SUPERSEDED'}});
       if(changed.count!==1)throw new ConflictException('Concurrent blueprint switch');
      }
      const changed=await tx.blueprintDeployment.updateMany({where:{
       id,organizationId,status:target.status},
       data:{status:'ACTIVE',activatedBy:identity.userId,activatedAt:new Date()}});
      if(changed.count!==1)throw new ConflictException('Concurrent blueprint activation');
      const action=target.status==='SUPERSEDED'?'DAG_RELEASE_ROLLBACK':'DAG_RELEASE_ACTIVATED';
      await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',
       actorId:identity.userId,action,objectType:'BlueprintDeployment',
       objectId:id,correlationId:id,before:{activeRevision:expected},
       after:{activeRevision:target.revision,digest:target.digest,
        canaryPercent:parseOfflineDagManifest(target.manifest).canaryPercent,
        externalEffectsAuthorized:false}}});
      await tx.outboxEvent.create({data:{organizationId,eventId:randomUUID(),
       eventType:'OfflineDagDeploymentChangedInternal',aggregateType:'BlueprintDeployment',
       aggregateId:id,version:target.revision,correlationId:id,
       payload:{blueprintId:target.blueprintId,
        activeRevision:target.revision,externalEffectsAuthorized:false}}});
      return{...this.dagReleaseProjection(await tx.blueprintDeployment.findFirstOrThrow({
       where:{id,organizationId}})),replayed:false};
    });
  }
  async dagRevoke(organizationId:string,identity:VerifiedIdentity,
   idInput:unknown,reasonInput:unknown){
    const id=this.dagId(idInput);
    const reason=typeof reasonInput==='string'?reasonInput.trim():'';
    if(reason.length<12||reason.length>500)
     throw new BadRequestException('Explicit release revocation reason required');
    return this.dagTransaction(organizationId,async tx=>{
     await this.dagAuthorize(tx,organizationId,identity,'MANAGE_TENANT');
     const row=await tx.blueprintDeployment.findFirst({where:{id,organizationId}});
     if(!row)throw new NotFoundException('Blueprint release not found');
     if(row.status==='REVOKED')return{...this.dagReleaseProjection(row),replayed:true};
     const change=await tx.blueprintDeployment.updateMany({where:{
      id,organizationId,status:row.status},
      data:{status:'REVOKED',revokedBy:identity.userId,revokedAt:new Date()}});
     if(change.count!==1)throw new ConflictException('Concurrent blueprint revocation');
     await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',
      actorId:identity.userId,action:'DAG_RELEASE_REVOKED',
      objectType:'BlueprintDeployment',objectId:id,correlationId:id,
      after:{reason,externalEffectsAuthorized:false}}});
     await tx.outboxEvent.create({data:{organizationId,eventId:randomUUID(),
      eventType:'OfflineDagReleaseRevokedInternal',aggregateType:'BlueprintDeployment',
      aggregateId:id,version:row.revision,correlationId:id,
      payload:{reason,revoked:true,externalEffectsAuthorized:false}}});
     return{...this.dagReleaseProjection(await tx.blueprintDeployment.findFirstOrThrow({
      where:{id,organizationId}})),replayed:false};
    });
  }
  /** Pinned immutable definition + all PENDING steps in canonical workflow ledger. */
  async dagLaunch(organizationId:string,identity:VerifiedIdentity,input:{
   blueprintId?:unknown;requestKey?:unknown;objective?:unknown;market?:unknown;workControl?:unknown;recurrence?:unknown
  }){
    this.dagEnabled();
    const blueprintId=this.dagId(input?.blueprintId);
    const requestKey=this.dagId(input?.requestKey);
    if(requestKey.length<12)
     throw new BadRequestException('Launch idempotency key needs 12+ characters');
    const objective=typeof input?.objective==='string'?input.objective.trim():'';
    const market=typeof input?.market==='string'?input.market.trim():'';
    if(objective.length<3||objective.length>1000||market.length>120)
     throw new BadRequestException('Bounded objective and market required');
    let workControl:WorkControl|null;
    try{workControl=parseWorkControl(input?.workControl);}catch(e){throw new BadRequestException(e instanceof Error?e.message:'Invalid work control');}
    let recurrence:Recurrence|null;
    try{recurrence=parseRecurrence(input?.recurrence);if(recurrence&&workControl?.startWindow)throw Error('A recurring series owns its occurrence start windows');}catch(e){throw new BadRequestException(e instanceof Error?e.message:'Invalid recurrence');}
    const seriesId=seriesIdFor(organizationId,blueprintId,requestKey);
    const correlationId='r3g-'+createHash('sha256').update(JSON.stringify([
     'medsol-r3g-run-v1',organizationId,blueprintId,requestKey
    ])).digest('hex');
    return this.dagTransaction(organizationId,async tx=>{
     await this.dagAuthorize(tx,organizationId,identity,'EXECUTE_WORKFLOW');
     const series=await tx.commandReceipt.findUnique({where:{organizationId_commandId:{organizationId,commandId:seriesId}}});
     if(recurrence){
      await this.dagAuthorize(tx,organizationId,identity,'MANAGE_TENANT');
      await assertActorPermissionInTenantTransaction(tx,identity,'MANAGE_TENANT');
      await assertActorPermissionInTenantTransaction(tx,identity,'EXECUTE_WORKFLOW');
      if(series){
       const g=readSeries(organizationId,series.response,seriesId);
       if(series.commandType!==DAG_SERIES||g.ownerId!==identity.userId||g.ownerSubjectDigest!==ownerSubjectDigest(organizationId,identity.subject)||g.objective!==objective||g.market!==market||JSON.stringify(parseRecurrence(g.recurrence))!==JSON.stringify(recurrence)||JSON.stringify(parseWorkControl(g.workControl??undefined))!==JSON.stringify(workControl))throw new ConflictException('Series key reused with different input');
       return this.seriesReadback(tx,organizationId,g,series.status,true);
      }
      if(!dagRecurringConfigured())throw new ForbiddenException('Recurring offline workflow worker is disabled');
      try{recurrenceWindows(recurrence,new Date());}catch(e){throw new BadRequestException(e instanceof Error?e.message:'Invalid recurrence window');}
     }else if(series)throw new ConflictException('Workflow key already belongs to a recurring series');
     const existing=await tx.workflowExecution.findFirst({where:{
      organizationId,workflowType:'BLUEPRINT_OFFLINE_DAG',correlationId}});
     if(existing){
      if(recurrence||existing.causationId?.startsWith('dag-series-'))throw new ConflictException('Workflow key belongs to a different launch authority');
      const previous=existing.input as {objective?:string;market?:string;requestedBy?:string;workControl?:unknown};
      if(previous?.objective!==objective||previous?.market!==market||
         JSON.stringify(parseWorkControl(previous?.workControl??undefined))!==JSON.stringify(workControl)||
         (workControl!==null&&previous.requestedBy!==identity.userId))
       throw new ConflictException('Workflow key reused with different input');
      return{workflowExecutionId:existing.id,status:existing.status,
       replayed:true,externalEffectsAuthorized:false as const};
     }
     const release=await tx.blueprintDeployment.findFirst({where:{
      organizationId,blueprintId,status:'ACTIVE'}});
     if(!release)throw new ConflictException('No active approved offline blueprint');
     const manifest=parseOfflineDagManifest(release.manifest);
     if(offlineDagDigest(manifest)!==release.digest||
      !verifyOfflineDagSignature(manifest,release.signature,
       release.signerKeyId,offlineDagTrust()))
      throw new ForbiddenException('Active blueprint signature untrusted');
     if(recurrence&&manifest.canaryPercent!==100)throw new ForbiddenException('Recurring execution requires a fully activated 100% canary release');
     if(!canaryAllows(organizationId,blueprintId,requestKey,manifest.canaryPercent))
      return{workflowExecutionId:null,status:'CANARY_NOT_SELECTED' as const,
       replayed:false,externalEffectsAuthorized:false as const};
     const plan=planOfflineDag(manifest);
     try{validateNewWorkControl(workControl,plan,new Date());}catch(e){throw new BadRequestException(e instanceof Error?e.message:'Invalid work control');}
     if(workControl?.assignments?.length){
      await this.dagAuthorize(tx,organizationId,identity,'MANAGE_TENANT');
      await assertActorPermissionInTenantTransaction(tx,identity,'MANAGE_TENANT');
      for(const reviewer of new Set(workControl.assignments.map(a=>a.reviewerUserId)))
       await assertAssignedReviewer(tx,organizationId,identity.userId,reviewer);
     }
     const agentIds=[...new Set(plan.map(s=>s.agentId).filter((x):x is string=>!!x))];
     const installed=await tx.agent.findMany({where:{
      organizationId,id:{in:agentIds}},select:{id:true,version:true,status:true}});
     const agentPins:Record<string,number>=Object.fromEntries(agentIds.map(id=>{
      const row=installed.find(a=>a.id===id);
      if(row&&row.status!=='ACTIVE')
       throw new ForbiddenException('Referenced canonical agent is administratively disabled');
      return[id,row?.version??1];
     }));
     if(recurrence){
      // The serializable tenant transaction protects the finite admission budget.
      const pending=await tx.workflowExecution.count({where:{organizationId,workflowType:'BLUEPRINT_OFFLINE_DAG',causationId:{startsWith:'dag-series-'},status:{in:['RUNNING','WAITING_APPROVAL']}}});
      if(pending+recurrence.count>28)throw new ConflictException('Recurring workflow tenant capacity limit reached');
      const g=sealSeries(organizationId,{schema:'medsol.wf54-recurring.v1',seriesId,ownerId:identity.userId,ownerSubjectDigest:ownerSubjectDigest(organizationId,identity.subject),blueprintId,deploymentId:release.id,releaseDigest:release.digest,revision:release.revision,objective,market,agentPins,knowledgeMode:process.env.MARKETING_DAG_KNOWLEDGE_ENABLED==='true'?'CITATIONS_REQUIRED':'DISABLED',recurrence,workControl});
      await tx.commandReceipt.create({data:{organizationId,commandId:seriesId,commandType:DAG_SERIES,correlationId:seriesId,status:'ACTIVE',response:g as unknown as Prisma.InputJsonValue}});
      for(let index=0;index<recurrence.count;index++){
       const key=occurrenceKey(seriesId,index),control=occurrenceControl(g,index);
       const run=await tx.workflowExecution.create({data:{id:randomUUID(),organizationId,workflowType:'BLUEPRINT_OFFLINE_DAG',causationId:seriesId,correlationId:'r3g-'+createHash('sha256').update(JSON.stringify(['medsol-r3g-run-v1',organizationId,blueprintId,key])).digest('hex'),status:'RUNNING',currentStep:'QUEUED',input:{blueprintId,requestKey:key,objective,market,requestedBy:identity.userId,deploymentId:release.id,releaseDigest:release.digest,revision:release.revision,agentPins,workControl:control,recurrence:{schema:g.schema,seriesId,index,digest:g.digest},outputPinRequired:true,knowledgeMode:g.knowledgeMode,offlineOnly:true,externalEffectsAuthorized:false}}});
       await tx.workflowStepExecution.createMany({data:plan.map(step=>({organizationId,workflowExecutionId:run.id,stepKey:step.id,status:'PENDING',input:{type:step.type,agentId:step.agentId,order:step.order,predecessorKeys:step.predecessors,externalEffectsAuthorized:false}}))});
      }
      await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',actorId:identity.userId,action:'DAG_RECURRING_SERIES_AUTHORIZED',objectType:'CommandReceipt',objectId:seriesId,correlationId:seriesId,after:{digest:g.digest,recurrence,releaseDigest:release.digest,externalEffectsAuthorized:false}}});
      return this.seriesReadback(tx,organizationId,g,'ACTIVE',false);
     }
     const row=await tx.workflowExecution.create({data:{
      id:randomUUID(),organizationId,workflowType:'BLUEPRINT_OFFLINE_DAG',
      correlationId,status:'RUNNING',currentStep:'QUEUED',
      input:{blueprintId,requestKey,objective,market,requestedBy:identity.userId,
       deploymentId:release.id,releaseDigest:release.digest,revision:release.revision,
       agentPins,...(workControl?{workControl}:{}),outputPinRequired:true,knowledgeMode:process.env.MARKETING_DAG_KNOWLEDGE_ENABLED==='true'?
        'CITATIONS_REQUIRED':'DISABLED',offlineOnly:true,externalEffectsAuthorized:false}
     }});
     await tx.workflowStepExecution.createMany({data:plan.map(step=>({
      organizationId,workflowExecutionId:row.id,stepKey:step.id,status:'PENDING',
      input:{type:step.type,agentId:step.agentId,order:step.order,
       predecessorKeys:step.predecessors,externalEffectsAuthorized:false}
     }))});
     await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',
      actorId:identity.userId,action:'DAG_OFFLINE_RUN_LAUNCHED',
      objectType:'WorkflowExecution',objectId:row.id,correlationId,
      after:{blueprintId,revision:release.revision,steps:plan.length,
       ...(workControl?{workControl}:{}),externalEffectsAuthorized:false}}});
     return{workflowExecutionId:row.id,status:'RUNNING' as const,
      replayed:false,externalEffectsAuthorized:false as const};
    });
  }
  private async seriesReadback(tx:Prisma.TransactionClient,organizationId:string,g:SeriesGrant,status:string,replayed:boolean){
    const runs=await tx.workflowExecution.findMany({where:{organizationId,workflowType:'BLUEPRINT_OFFLINE_DAG',causationId:g.seriesId},take:8});
    if(runs.length!==g.recurrence.count||runs.some(r=>!matchesOccurrence(organizationId,g,r.input,r.correlationId,r.causationId)))throw new ConflictException('Recurring occurrence ledger integrity failed');
    const occurrences=runs.map(r=>({id:r.id,index:(r.input as {recurrence:{index:number}}).recurrence.index,status:r.status,currentStep:r.currentStep,startWindow:(r.input as {workControl:WorkControl}).workControl.startWindow})).sort((a,b)=>a.index-b.index);
    if(new Set(occurrences.map(r=>r.index)).size!==g.recurrence.count)throw new ConflictException('Duplicate recurring occurrence');
    const displayStatus=status==='ACTIVE'&&occurrences.every(o=>['COMPLETED','BLOCKED','FAILED','CANCELLED'].includes(o.status))?'EXHAUSTED':status;
    return{seriesId:g.seriesId,workflowExecutionId:occurrences[0]!.id,status:displayStatus,occurrences,replayed,externalEffectsAuthorized:false as const};
  }
  async dagSeries(organizationId:string,identity:VerifiedIdentity,idInput:unknown,cancel=false){
    const id=this.dagId(idInput);
    return this.dagTransaction(organizationId,async tx=>{
     await this.dagAuthorize(tx,organizationId,identity,'MANAGE_TENANT');
     await assertActorPermissionInTenantTransaction(tx,identity,'MANAGE_TENANT');
     const receipt=await tx.commandReceipt.findUnique({where:{organizationId_commandId:{organizationId,commandId:id}}});
     if(!receipt||receipt.commandType!==DAG_SERIES)throw new NotFoundException('Recurring series not found in tenant');
     const g=readSeries(organizationId,receipt.response,id);
     if(cancel&&receipt.status==='ACTIVE'){
      const cancelled=await tx.commandReceipt.updateMany({where:{organizationId,commandId:id,commandType:DAG_SERIES,status:'ACTIVE'},data:{status:'CANCELLED'}});
      if(cancelled.count!==1)throw new ConflictException('Recurring series cancellation raced');
      await tx.workflowExecution.updateMany({where:{organizationId,workflowType:'BLUEPRINT_OFFLINE_DAG',causationId:id,status:'RUNNING',currentStep:'QUEUED',OR:[{leaseExpiresAt:null},{leaseExpiresAt:{lte:new Date()}}]},data:{status:'CANCELLED',currentStep:'SERIES_CANCELLED',completedAt:new Date(),version:{increment:1}}});
      await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',actorId:identity.userId,action:'DAG_RECURRING_SERIES_CANCELLED',objectType:'CommandReceipt',objectId:id,correlationId:id,after:{digest:g.digest,externalEffectsAuthorized:false}}});
     }
     return this.seriesReadback(tx,organizationId,g,cancel?'CANCELLED':receipt.status,false);
    });
  }
  async dagTick(organizationId:string,identity:VerifiedIdentity,idInput:unknown){
    this.dagEnabled();
    const id=this.dagId(idInput);
    await this.dagTransaction(organizationId,async tx=>{
     await this.dagAuthorize(tx,organizationId,identity,'EXECUTE_WORKFLOW');
     const run=await tx.workflowExecution.findFirst({where:{organizationId,id,workflowType:'BLUEPRINT_OFFLINE_DAG'},select:{causationId:true}});
     if(run?.causationId?.startsWith('dag-series-'))await assertActorPermissionInTenantTransaction(tx,identity,'EXECUTE_WORKFLOW');
    });
    return this.dagAdvance(organizationId,id,false);
  }
  /** Called only from the opted-in existing nervous-system worker. No synthetic OIDC session. */
  async runDueRecurringDag(organizationId:string){
    if(!dagRecurringConfigured())return{status:'DISABLED',observed:0};
    const now=new Date();
    const rows=await withMarketingTenant(this.db,organizationId,tx=>tx.$queryRaw<Array<{id:string}>>`
     SELECT w.id FROM "WorkflowExecution" w
     WHERE w."organizationId"=${organizationId} AND w."workflowType"='BLUEPRINT_OFFLINE_DAG' AND w.status='RUNNING'
      AND w."causationId" LIKE 'dag-series-%' AND (w."leaseExpiresAt" IS NULL OR w."leaseExpiresAt"<=${now})
      AND COALESCE(w.input #>> '{workControl,startWindow,notBefore}','')<=${now.toISOString()}
      AND (w."currentStep"='QUEUED' OR NOT EXISTS (SELECT 1 FROM "CommandReceipt" r WHERE r."organizationId"=w."organizationId" AND r."commandId"=w."causationId" AND r."commandType"='DAG_RECURRING_SERIES' AND r.status='CANCELLED'))
      AND NOT EXISTS (SELECT 1 FROM "WorkflowStepExecution" s WHERE s."organizationId"=w."organizationId" AND s."workflowExecutionId"=w.id AND s.status='COMPLETED' AND s.input->>'type' IN ('HUMAN_TASK','APPROVAL'))
     ORDER BY w."updatedAt",w.id LIMIT 1`);
    if(!rows[0])return{status:'EMPTY',observed:0};
    const result=await this.dagAdvance(organizationId,rows[0].id,true);
    return{status:result.status,observed:1};
  }
  /** Close-out Z2: resumes runs whose SCHEDULE step is due (called by the opted-in DAG worker pass). */
  async runDueSchedules(organizationId:string){
    const now=Date.now();
    const due=await this.dagTransaction(organizationId,async tx=>{
     const steps=await tx.workflowStepExecution.findMany({where:{organizationId,status:'RUNNING',workflow:{workflowType:'BLUEPRINT_OFFLINE_DAG',status:'RUNNING'}},
      select:{workflowExecutionId:true,output:true},take:200});
     return [...new Set(steps.filter(st=>{const d=(st.output as {scheduleDueAt?:unknown}|null)?.scheduleDueAt;return typeof d==='string'&&Date.parse(d)<=now;})
      .map(st=>st.workflowExecutionId))].slice(0,10);
    });
    let resumed=0,failed=0;
    for(const id of due){try{await this.dagAdvance(organizationId,id,false);resumed++;}catch{failed++;}}
    return{observed:due.length,resumed,failed};
  }
  private async dagAdvance(organizationId:string,id:string,automatic:boolean){
    this.dagEnabled();
    if(automatic&&!dagRecurringConfigured())throw new ForbiddenException('Recurring offline worker disabled');
    const lease=await this.leases.claim(organizationId,id,300000);
    try{
      for(let iteration=0;iteration<20;iteration++){
        if(automatic&&!dagRecurringConfigured())return{workflowExecutionId:id,status:'RUNNING' as const,manualHandoff:true,externalEffectsAuthorized:false};
        await this.leases.assertActive(lease);
        const action=await this.dagTransaction(organizationId,async tx=>{
          const wf=await tx.workflowExecution.findFirst({where:{
           id,organizationId,workflowType:'BLUEPRINT_OFFLINE_DAG'}});
          if(!wf||wf.status!=='RUNNING'||wf.leaseOwner!==lease.owner||
             wf.leaseGeneration!==lease.generation||
             !wf.leaseExpiresAt||wf.leaseExpiresAt<=new Date())
            throw new ConflictException('DAG lease, status or execution fence changed');
          const meta=wf.input as {deploymentId?:string;releaseDigest?:string;
           blueprintId?:string;objective?:string;market?:string;
           requestedBy?:string;agentPins?:Record<string,number>;
           knowledgeMode?:string};
          const release=await tx.blueprintDeployment.findFirst({where:{
           organizationId,id:meta.deploymentId??''}});
          if(!release||release.status==='REVOKED'||release.digest!==meta.releaseDigest||
             offlineDagDigest(release.manifest)!==release.digest||
             !verifyOfflineDagSignature(release.manifest,release.signature,
              release.signerKeyId,offlineDagTrust())){
            await tx.workflowExecution.updateMany({where:{id,organizationId,
             leaseOwner:lease.owner,leaseGeneration:lease.generation,status:'RUNNING'},
             data:{status:'BLOCKED',currentStep:'RELEASE_REVOKED_OR_UNTRUSTED',
              error:{releaseRevokedOrUntrusted:true,externalEffectsAuthorized:false},
              completedAt:new Date(),version:{increment:1}}});
            return{kind:'BLOCKED' as const};
          }
          const plan=planOfflineDag(release.manifest);
          // Close-out Z2: node parameters and step contracts come from the signed manifest only.
          const signed=parseOfflineDagManifest(release.manifest);
          const nodeOf=(nodeId:string)=>signed.draft.nodes.find(n=>n.id===nodeId)!;
          const steps=await tx.workflowStepExecution.findMany({where:{
           workflowExecutionId:id,organizationId}});
          let ledger:Map<string,typeof steps[number]>,control:WorkControl|null;
          try{
           ledger=assertWorkLedger(plan,steps) as Map<string,typeof steps[number]>;
           control=parseWorkControl((wf.input as {workControl?:unknown}).workControl);
           validateNewWorkControl(control&&{...control,startWindow:null},plan,new Date());
          }catch{
           await tx.workflowExecution.updateMany({where:{id,organizationId,leaseOwner:lease.owner,leaseGeneration:lease.generation,status:'RUNNING'},data:{status:'BLOCKED',currentStep:'WORK_LEDGER_INVALID',error:{reason:'Signed work control or ledger integrity failed',externalEffectsAuthorized:false},completedAt:new Date(),version:{increment:1}}});
           await tx.auditEvent.create({data:{organizationId,actorType:'SYSTEM',actorId:'wf54-work-integrity',action:'DAG_WORK_LEDGER_INVALID',objectType:'WorkflowExecution',objectId:id,correlationId:wf.correlationId,after:{externalEffectsAuthorized:false}}});
           return{kind:'BLOCKED' as const};
          }
          const trigger=plan.find(p=>p.type==='TRIGGER')!;
          const triggered=ledger.get(trigger.id)?.status==='COMPLETED';
          const seriesId=wf.causationId;
          if(automatic||seriesId?.startsWith('dag-series-')||(wf.input as {recurrence?:unknown}).recurrence!==undefined){
           let allowed=false,manualHandoff=false;
           try{
            if(!seriesId||!seriesId.startsWith('dag-series-'))throw Error('Missing recurring series identity');
            const receipt=await tx.commandReceipt.findUnique({where:{organizationId_commandId:{organizationId,commandId:seriesId}}});
            if(!receipt||receipt.commandType!==DAG_SERIES)throw Error('Missing series grant');
            const g=readSeries(organizationId,receipt.response,seriesId);
            if(!matchesOccurrence(organizationId,g,wf.input,wf.correlationId,wf.causationId))throw Error('Occurrence pin invalid');
            if(triggered&&!automatic)allowed=true;
            else if(triggered&&automatic&&(receipt.status==='CANCELLED'||plan.some(p=>['APPROVAL','HUMAN_TASK'].includes(p.type)&&ledger.get(p.id)?.status==='COMPLETED')))manualHandoff=true;
            else if(receipt.status==='ACTIVE'&&release.status==='ACTIVE'&&dagRecurringConfigured()){
             const owner=await tx.user.findFirst({where:{organizationId,id:g.ownerId,disabledAt:null},select:{id:true,role:true,email:true,oidcSubject:true}});
             if(owner?.oidcSubject&&g.ownerSubjectDigest===ownerSubjectDigest(organizationId,owner.oidcSubject)){
              const bound={organizationId,userId:owner.id,role:owner.role,email:owner.email,subject:owner.oidcSubject};
              await assertActorPermissionInTenantTransaction(tx,bound,'MANAGE_TENANT');
              await assertActorPermissionInTenantTransaction(tx,bound,'EXECUTE_WORKFLOW');
              allowed=true;
             }
            }
           }catch(e){if(!(e instanceof ForbiddenException)&&(!(e instanceof Error)||e.constructor!==Error))throw e;}
           if(manualHandoff)return{kind:'MANUAL_HANDOFF' as const};
           if(!allowed){
            await tx.workflowExecution.updateMany({where:{id,organizationId,leaseOwner:lease.owner,leaseGeneration:lease.generation,status:'RUNNING'},data:{status:'BLOCKED',currentStep:'RECURRING_GRANT_INVALID',error:{reason:'Recurring grant cancelled, invalid or no longer authorized',externalEffectsAuthorized:false},completedAt:new Date(),version:{increment:1}}});
            await tx.auditEvent.create({data:{organizationId,actorType:'SYSTEM',actorId:'wf54-recurring-dispatch',action:'DAG_RECURRING_GRANT_BLOCKED',objectType:'WorkflowExecution',objectId:id,correlationId:wf.correlationId,after:{seriesId,externalEffectsAuthorized:false}}});
            return{kind:'BLOCKED' as const};
           }
          }
          const scheduleState=startWindowState(control,triggered,new Date());
          if(scheduleState==='NOT_DUE')return{kind:'SCHEDULED' as const};
          if(scheduleState==='EXPIRED'){
           await tx.workflowExecution.updateMany({where:{id,organizationId,leaseOwner:lease.owner,leaseGeneration:lease.generation,status:'RUNNING'},data:{status:'BLOCKED',currentStep:'START_WINDOW_EXPIRED',error:{reason:'Start window expired before trigger execution',externalEffectsAuthorized:false},completedAt:new Date(),version:{increment:1}}});
           await tx.auditEvent.create({data:{organizationId,actorType:'SYSTEM',actorId:'wf54-start-window',action:'DAG_START_WINDOW_EXPIRED',objectType:'WorkflowExecution',objectId:id,correlationId:wf.correlationId,after:{startWindow:control!.startWindow!,externalEffectsAuthorized:false}}});
           return{kind:'BLOCKED' as const};
          }
          if(meta.knowledgeMode==='CITATIONS_REQUIRED'){
           // No source revocation may be bypassed by a later tick, even after
           // the human approval was granted. Recheck in the SAME tenant TX.
           try{
            for(const priorStep of steps){
             const priorInput=priorStep.input as {type?:string};
             if(priorStep.status!=='COMPLETED'||priorInput?.type!=='AGENT_TASK')
              continue;
             const priorOutput=priorStep.output as {
              knowledgeMode?:string;evidenceRefs?:unknown
             }|null;
             if(priorOutput?.knowledgeMode!=='CITATIONS_REQUIRED')
              throw new ConflictException('Signed DAG evidence checkpoint missing');
             await assertDagEvidenceCurrent(tx,organizationId,priorOutput.evidenceRefs);
            }
           }catch{
            await tx.workflowExecution.updateMany({where:{id,organizationId,
             leaseOwner:lease.owner,leaseGeneration:lease.generation,
             status:'RUNNING'},data:{
             status:'BLOCKED',currentStep:'CITED_KNOWLEDGE_INVALIDATED',
             error:{reason:'Reviewed source or memory invalid at DAG tick',
              automaticReplayAllowed:false,externalEffectsAuthorized:false},
             completedAt:new Date(),version:{increment:1}}});
            await tx.auditEvent.create({data:{organizationId,
             actorType:'SYSTEM',actorId:'r3g-dag-evidence-gate',
             action:'DAG_CITATION_INVALIDATED',objectType:'WorkflowExecution',
             objectId:id,correlationId:wf.correlationId,
             after:{stepCount:steps.length,externalEffectsAuthorized:false}}});
            return{kind:'BLOCKED' as const};
           }
          }
          // The ledger has already been checked against the signed definition.
          const ready=plan.find(step=>ledger.get(step.id)?.status!=='COMPLETED'&&
           step.predecessors.every(p=>ledger.get(p)?.status==='COMPLETED'));
          if(!ready){
           if(steps.every(s=>s.status==='COMPLETED')){
            await tx.workflowExecution.updateMany({where:{id,organizationId,
             leaseOwner:lease.owner,leaseGeneration:lease.generation,status:'RUNNING'},
             data:{status:'COMPLETED',currentStep:'END',completedAt:new Date(),
              output:{complete:true,offlineOnly:true,externalEffectsAuthorized:false},
              version:{increment:1}}});
            return{kind:'COMPLETED' as const};
           }
           throw new ConflictException('Workflow is deadlocked or has inconsistent join');
          }
          const current=ledger.get(ready.id)!;
          // Close-out Z2: a SCHEDULE step waits (RUNNING with a due time) and completes once due.
          if(ready.type==='SCHEDULE'){
           const node=nodeOf(ready.id),now=new Date(),out=current.output as {scheduleDueAt?:string}|null;
           if(current.status==='PENDING'){
            const due=new Date(now.getTime()+(node.delayMinutes??1)*60000).toISOString();
            const claimed=await tx.workflowStepExecution.updateMany({where:{id:current.id,organizationId,status:'PENDING'},
             data:{status:'RUNNING',startedAt:now,output:{scheduleDueAt:due,delayMinutes:node.delayMinutes??1,externalEffectsAuthorized:false}}});
            if(claimed.count!==1)throw new ConflictException('Concurrent schedule claim');
            await tx.workflowExecution.updateMany({where:{id,organizationId,leaseOwner:lease.owner,leaseGeneration:lease.generation,status:'RUNNING'},
             data:{currentStep:ready.id,version:{increment:1}}});
            await tx.auditEvent.create({data:{organizationId,actorType:'SYSTEM',actorId:'z2-dag-schedule',action:'DAG_SCHEDULE_WAITING',objectType:'WorkflowExecution',
             objectId:id,correlationId:wf.correlationId,after:{stepKey:ready.id,dueAt:due,externalEffectsAuthorized:false}}});
            return{kind:'SCHEDULED' as const};
           }
           if(current.status==='RUNNING'&&typeof out?.scheduleDueAt==='string'){
            if(new Date(out.scheduleDueAt)>now)return{kind:'SCHEDULED' as const};
            const done=await tx.workflowStepExecution.updateMany({where:{id:current.id,organizationId,status:'RUNNING'},
             data:{status:'COMPLETED',completedAt:now,output:{...out,releasedAt:now.toISOString(),externalEffectsAuthorized:false}}});
            if(done.count!==1)throw new ConflictException('Concurrent schedule release');
            return{kind:'CONTINUE' as const};
           }
          }
          if(current.status!=='PENDING'){
           // A crashed AGENT_TASK may have produced an internal decision.
           // Never blindly rerun an in-flight or unknown task.
           await tx.workflowExecution.updateMany({where:{id,organizationId,
            leaseOwner:lease.owner,leaseGeneration:lease.generation,status:'RUNNING'},
            data:{status:'BLOCKED',currentStep:ready.id,
             error:{reason:'UNCERTAIN_STEP_OUTCOME_MANUAL_REVIEW',stepKey:ready.id},
             completedAt:new Date(),version:{increment:1}}});
           return{kind:'BLOCKED' as const};
          }
          if(ready.type==='HUMAN_TASK'||ready.type==='APPROVAL'){
           const outputPin=createDagOutputPin({organizationId,workflowExecutionId:id,
            gateStepId:current.id,releaseDigest:release.digest},steps);
           const assigned=assignmentPin({organizationId,workflowExecutionId:id,gateStepId:current.id,stepKey:ready.id,releaseDigest:release.digest,requestedBy:meta.requestedBy??''},control);
           if(assigned){
            try{await assertAssignedReviewer(tx,organizationId,meta.requestedBy??'',assigned.reviewerUserId);}
            catch(e){
             if(!(e instanceof ForbiddenException))throw e;
             await tx.workflowExecution.updateMany({where:{id,organizationId,leaseOwner:lease.owner,leaseGeneration:lease.generation,status:'RUNNING'},data:{status:'BLOCKED',currentStep:'ASSIGNED_REVIEWER_UNAVAILABLE',error:{reason:'Assigned reviewer is no longer eligible',automaticReplayAllowed:false,externalEffectsAuthorized:false},completedAt:new Date(),version:{increment:1}}});
             await tx.auditEvent.create({data:{organizationId,actorType:'SYSTEM',actorId:'wf54-assignment-fence',action:'DAG_ASSIGNED_REVIEWER_UNAVAILABLE',objectType:'WorkflowExecution',objectId:id,correlationId:wf.correlationId,after:{stepKey:ready.id,assignmentPin:assigned,externalEffectsAuthorized:false}}});
             return{kind:'BLOCKED' as const};
            }
           }
           const approval=await tx.approval.create({data:{
            organizationId,objectType:'BlueprintWorkflowStep',objectId:ready.id,
            requiredAuthority:'HUMAN',riskLevel:'R2',decision:'PENDING',
            requestedBy:meta.requestedBy??null,workflowExecutionId:id,
            scopeDigest:release.digest,
            scope:{deploymentId:release.id,releaseDigest:release.digest,
             stepId:current.id,nodeId:ready.id,outputPin,...(assigned?{assignmentPin:assigned}:{}),
             // Close-out Z2: the signed step contract travels with the gate (acceptance enforced at decision time).
             ...(signed.stepContracts?.[ready.id]?{contract:{label:signed.stepContracts[ready.id]!.label,acceptance:signed.stepContracts[ready.id]!.acceptance,
              dueAt:signed.stepContracts[ready.id]!.slaHours?new Date(Date.now()+signed.stepContracts[ready.id]!.slaHours!*3600000).toISOString():null}}:{}),
             externalEffectsAuthorized:false}
           }});
           await tx.workflowStepExecution.updateMany({where:{
            id:current.id,organizationId,status:'PENDING'},data:{
            status:'WAITING_APPROVAL',output:{approvalId:approval.id,outputPin,...(assigned?{assignmentPin:assigned}:{})},
            completedAt:null}});
           await tx.workflowExecution.updateMany({where:{id,organizationId,
            leaseOwner:lease.owner,leaseGeneration:lease.generation,status:'RUNNING'},
            data:{status:'WAITING_APPROVAL',currentStep:ready.id,
             version:{increment:1}}});
           await tx.auditEvent.create({data:{organizationId,actorType:'SYSTEM',
            actorId:'r3g-canonical-workflow',action:'DAG_WAITING_INDEPENDENT_HUMAN',
            objectType:'WorkflowExecution',objectId:id,correlationId:wf.correlationId,
            after:{stepKey:ready.id,approvalId:approval.id,outputPin,...(assigned?{assignmentPin:assigned}:{}),
             externalEffectsAuthorized:false}}});
           return{kind:'WAITING_APPROVAL' as const,approvalId:approval.id,
            stepKey:ready.id};
          }
          if(ready.type==='AGENT_TASK'){
           if(process.env.MARKETING_AI_REASONING_ENABLED==='true')
            throw new ForbiddenException('Remote model enabled; offline DAG cannot run');
           // Close-out round 2 (WF28): a team member starts only on the typed handover its signed contract expects from the
           // nearest upstream agent(s), including results carried over by a run migration.
           // Part XV C9a (WF28): every agent step that is ready on a parallel branch is claimed together and run concurrently.
           const prepare=async(st:typeof ready)=>{
           const cur=ledger.get(st.id)!;
           const expectsType=signed.stepContracts?.[st.id]?.handover?.input;
           if(expectsType){
            // Part XV (WF28): after a join, the parallel branches must hand on exactly the expected set of types, one each.
            const received=upstreamAgentSteps(plan,st.id).map(u=>{const h=handoverOf(ledger.get(u)?.output);return{stepKey:u,type:h?.type??null,digest:h?.payloadDigest??null};});
            const check=handoverInputSatisfied(expectsType,received);
            if(!check.ok){const mismatch={stepKey:check.stepKey??'none',handover:{type:received.map(r=>r.type??'missing').join('+')||'missing'}};
             await tx.workflowExecution.updateMany({where:{id,organizationId,leaseOwner:lease.owner,leaseGeneration:lease.generation,status:'RUNNING'},data:{status:'BLOCKED',
              currentStep:'HANDOVER_TYPE_MISMATCH',error:{reason:check.reason+' ('+st.id+' expects '+expectsType+')',
               stepKey:st.id,automaticReplayAllowed:false,externalEffectsAuthorized:false},completedAt:new Date(),version:{increment:1}}});
             await tx.auditEvent.create({data:{organizationId,actorType:'SYSTEM',actorId:'wf28-handover-check',action:'DAG_HANDOVER_REJECTED',objectType:'WorkflowExecution',
              objectId:id,correlationId:wf.correlationId,after:{stepKey:st.id,from:mismatch.stepKey,expected:expectsType,received:mismatch.handover.type,externalEffectsAuthorized:false}}});
             return{kind:'BLOCKED' as const};
            }
           }
           const agentId=st.agentId!;
           const pin=meta.agentPins?.[agentId];
           const installed=await tx.agent.findFirst({where:{
            organizationId,id:agentId},select:{version:true,status:true}});
           if(!Number.isSafeInteger(pin)||(installed?.version??1)!==pin||
              (installed&&installed.status!=='ACTIVE')){
            if(!automatic)throw new ConflictException('Pinned agent manifest version has changed');
            await tx.workflowExecution.updateMany({where:{id,organizationId,leaseOwner:lease.owner,leaseGeneration:lease.generation,status:'RUNNING'},data:{status:'BLOCKED',currentStep:'RECURRING_AGENT_PIN_INVALID',error:{reason:'Pinned agent manifest version changed',externalEffectsAuthorized:false},completedAt:new Date(),version:{increment:1}}});
            await tx.auditEvent.create({data:{organizationId,actorType:'SYSTEM',actorId:'wf54-recurring-dispatch',action:'DAG_RECURRING_AGENT_PIN_BLOCKED',objectType:'WorkflowExecution',objectId:id,correlationId:wf.correlationId,after:{seriesId,agentId,externalEffectsAuthorized:false}}});
            return{kind:'BLOCKED' as const};
           }
           const claimed=await tx.workflowStepExecution.updateMany({where:{
            id:cur.id,organizationId,status:'PENDING'},data:{
            status:'RUNNING',startedAt:new Date()}});
           if(claimed.count!==1)throw new ConflictException('Concurrent agent step claim');
           return{stepId:cur.id,agentId};
           };
           const batch=[ready,...plan.filter(step=>step.id!==ready.id&&step.type==='AGENT_TASK'&&ledger.get(step.id)?.status==='PENDING'&&
            step.predecessors.every(p=>ledger.get(p)?.status==='COMPLETED'))].slice(0,DAG_PARALLEL_AGENT_LIMIT);
           const tasks:{stepId:string;agentId:string}[]=[];
           for(const st of batch){const r=await prepare(st);if('kind' in r)return r;tasks.push(r);}
           await tx.workflowExecution.updateMany({where:{id,organizationId,
            leaseOwner:lease.owner,leaseGeneration:lease.generation,status:'RUNNING'},
            data:{currentStep:batch.map(b=>b.id).join('+').slice(0,190),version:{increment:1}}});
           if(tasks.length>1)await tx.auditEvent.create({data:{organizationId,actorType:'SYSTEM',actorId:'wf28-parallel-dispatch',action:'DAG_PARALLEL_AGENTS_STARTED',
            objectType:'WorkflowExecution',objectId:id,correlationId:wf.correlationId,after:{stepKeys:batch.map(b=>b.id),externalEffectsAuthorized:false}}});
           return{kind:'AGENT_TASK' as const,tasks,objective:meta.objective??'',market:meta.market??'',
            correlationId:wf.correlationId,knowledgeMode:meta.knowledgeMode??'DISABLED'};
          }
          if(ready.type==='DOMAIN_COMMAND'||ready.type==='LOOP_BOUNDED'){
           // Close-out Z2: allowlisted internal command(s), executed atomically in this fenced tenant transaction
           // on behalf of the run's requester, who must still be an active user allowed to execute workflows.
           const node=nodeOf(ready.id),items=ready.type==='LOOP_BOUNDED'?node.items??[]:[node.title??''];
           const owner=await tx.user.findFirst({where:{organizationId,id:meta.requestedBy??'',disabledAt:null},select:{id:true,role:true,email:true,oidcSubject:true}});
           let actor:VerifiedIdentity|null=null;
           if(owner?.oidcSubject){
            actor={organizationId,userId:owner.id,role:owner.role,email:owner.email,subject:owner.oidcSubject};
            try{await assertActorPermissionInTenantTransaction(tx,actor,'EXECUTE_WORKFLOW');}catch(e){if(!(e instanceof ForbiddenException))throw e;actor=null;}
           }
           // Close-out round 2 (E24): a failed command blocks the run, then its error handler and compensations run once.
           const failCommand=async(currentStep:string,reason:string)=>{
            await tx.workflowStepExecution.updateMany({where:{id:current.id,organizationId,status:'PENDING'},data:{status:'FAILED',completedAt:new Date(),
             error:{reason,externalEffectsAuthorized:false}}});
            await tx.workflowExecution.updateMany({where:{id,organizationId,leaseOwner:lease.owner,leaseGeneration:lease.generation,status:'RUNNING'},data:{status:'BLOCKED',
             currentStep,error:{reason,stepKey:ready.id,externalEffectsAuthorized:false},completedAt:new Date(),version:{increment:1}}});
            await runDagRecovery(tx,{organizationId,runId:id,correlationId:wf.correlationId,manifest:signed,requestedBy:meta.requestedBy??'',blueprintId:meta.blueprintId??'',
             failedStepKey:ready.id,cause:'STEP_FAILED',reason});
            return{kind:'BLOCKED' as const};
           };
           if(!actor)return failCommand('COMMAND_REQUESTER_UNAVAILABLE','The run requester can no longer execute workflows');
           const results:string[]=[];
           await tx.$executeRawUnsafe('SAVEPOINT e24_dag_command');
           try{
           for(const [i,item] of items.entries()){
            if(node.command==='CREATE_TASK'){
             const task=await createStandaloneTask(tx,actor,{title:item,description:'Created by workflow '+(meta.blueprintId??'')+' step '+ready.id+' ('+(i+1)+'/'+items.length+')',
              type:'STANDARD',priority:'NORMAL',assignee:actor.userId,estimateMinutes:30});
             results.push(task.id);
            }else{
             const n=await tx.notification.createMany({data:[{organizationId,userId:actor.userId,type:'workflow.notice',severity:'INFO',title:item.slice(0,160),
              body:'From workflow '+(meta.blueprintId??'')+', step '+ready.id+'.',link:'/app/studio',sourceType:'WorkflowExecution',sourceId:id,
              dedupeKey:('workflow.notice:'+id+':'+ready.id+':'+i).slice(0,300)}],skipDuplicates:true});
             results.push(n.count?'notified':'already-notified');
            }
           }
           }catch(e){
            // Only a refused domain command is handled; anything else (database, fencing) aborts the transaction as before.
            if(!(e instanceof BadRequestException||e instanceof ConflictException||e instanceof ForbiddenException))throw e;
            await tx.$executeRawUnsafe('ROLLBACK TO SAVEPOINT e24_dag_command');
            return failCommand('DOMAIN_COMMAND_FAILED','The internal command was refused: '+(e as Error).message.slice(0,300));
           }
           await tx.$executeRawUnsafe('RELEASE SAVEPOINT e24_dag_command');
           const done=await tx.workflowStepExecution.updateMany({where:{id:current.id,organizationId,status:'PENDING'},data:{status:'COMPLETED',completedAt:new Date(),
            output:{command:node.command,items:items.length,results,actorId:actor.userId,offlineOnly:true,externalEffectsAuthorized:false}}});
           if(done.count!==1)throw new ConflictException('Concurrent domain command');
           await tx.workflowExecution.updateMany({where:{id,organizationId,leaseOwner:lease.owner,leaseGeneration:lease.generation,status:'RUNNING'},
            data:{currentStep:ready.id,version:{increment:1}}});
           await tx.auditEvent.create({data:{organizationId,actorType:'SYSTEM',actorId:'z2-dag-domain-command',action:'DAG_DOMAIN_COMMAND_EXECUTED',objectType:'WorkflowExecution',
            objectId:id,correlationId:wf.correlationId,after:{stepKey:ready.id,command:node.command,items:items.length,results,onBehalfOf:actor.userId,externalEffectsAuthorized:false}}});
           return{kind:'CONTINUE' as const};
          }
          const claimed=await tx.workflowStepExecution.updateMany({where:{
           id:current.id,organizationId,status:'PENDING'},data:{
           status:'COMPLETED',completedAt:new Date(),
           output:{controlNode:ready.type,offlineOnly:true,externalEffectsAuthorized:false}}});
          if(claimed.count!==1)throw new ConflictException('Concurrent control node');
          if(ready.type==='TRIGGER'&&control?.startWindow)await tx.auditEvent.create({data:{organizationId,actorType:'SYSTEM',actorId:'wf54-start-window',action:'DAG_START_WINDOW_RELEASED',objectType:'WorkflowExecution',objectId:id,correlationId:wf.correlationId,after:{startWindow:control.startWindow,...(seriesId?.startsWith('dag-series-')?{seriesId,automaticDispatch:automatic}:{}),externalEffectsAuthorized:false}}});
          await tx.workflowExecution.updateMany({where:{id,organizationId,
           leaseOwner:lease.owner,leaseGeneration:lease.generation,status:'RUNNING'},
           data:{currentStep:ready.id,version:{increment:1}}});
          return{kind:'CONTINUE' as const};
        });
        if(action.kind==='MANUAL_HANDOFF')return{workflowExecutionId:id,status:'RUNNING' as const,manualHandoff:true,externalEffectsAuthorized:false};
        if(action.kind==='SCHEDULED')return{workflowExecutionId:id,status:'RUNNING' as const,scheduleState:'NOT_DUE' as const,externalEffectsAuthorized:false};
        if(action.kind==='BLOCKED'||action.kind==='COMPLETED'||
           action.kind==='WAITING_APPROVAL')
          return{workflowExecutionId:id,status:action.kind,
           ...(action.kind==='WAITING_APPROVAL'?{
            stepKey:action.stepKey,approvalId:action.approvalId}:{}),
           externalEffectsAuthorized:false};
        if(action.kind==='AGENT_TASK'){
          // Part XV C9a (WF28): parallel branch agents run concurrently; each result is checkpointed under the lease fence.
          const runOne=async(task:{stepId:string;agentId:string})=>{
           const capability=SAFE_DAG_CAPABILITY[task.agentId];
           if(!capability)throw new ForbiddenException('Agent capability not in offline allowlist');
           let evidence:ReturnType<typeof curateDagEvidence>|null=null;
           if(action.knowledgeMode==='CITATIONS_REQUIRED'){
            if(process.env.MARKETING_DAG_KNOWLEDGE_ENABLED!=='true'||!this.learning)
             throw new ForbiddenException('Signed DAG knowledge policy disabled or unavailable');
            const retrieved=await this.learning.contextForAgent(organizationId,
             task.agentId,action.objective.slice(0,400));
            evidence=curateDagEvidence(retrieved,task.agentId);
           }else if(action.knowledgeMode!=='DISABLED')
            throw new ForbiddenException('Unknown pinned DAG knowledge policy');
           const result=await this.agents.execute(task.agentId,{
            organizationId,correlationId:action.correlationId,
            causationId:id,input:{objective:action.objective,
             // Market is optional at DAG launch; an explicit unresolved marker is safer than inventing one.
             market:action.market.trim()||'Unspecified market; human review required',
             requestedOutcome:action.objective,
             ...(evidence?{knowledgeContext:evidence.context}:{})},
            capabilities:[capability]});
           return{result,evidence};
          };
          const settled=await Promise.allSettled(action.tasks.map(runOne));
          let firstError:unknown=null;
          // Successful branches are checkpointed before any failure blocks the run, so a sibling's
          // completed result is never left RUNNING behind a quarantined branch.
          const order=action.tasks.map((task,i)=>({task,outcome:settled[i]!}))
           .sort((a,b)=>Number(a.outcome.status==='rejected')-Number(b.outcome.status==='rejected'));
          for(const {task,outcome} of order){
           try{
            if(outcome.status==='rejected')throw outcome.reason;
            await this.leases.assertActive(lease);
            const {result,evidence}=outcome.value;
            await this.dagCheckpointAgentStep(lease,task.stepId,
             task.agentId,result.executionId,result.decision.action,
             result.decision.approvalRequired,evidence?.refs??[]);
           }catch(error){
            // Losing the lease must not corrupt a successor's state.
            // A current owner quarantines uncertain outcomes atomically.
            try{await this.dagQuarantineAgentStep(lease,task.stepId);}
            catch(quarantineError){
             if(!(quarantineError instanceof ConflictException))throw quarantineError;
            }
            firstError??=error;
           }
          }
          if(firstError)throw firstError;
        }
      }
      return{workflowExecutionId:id,status:'RUNNING',batchLimitReached:true,
       externalEffectsAuthorized:false};
    }finally{await this.leases.release(lease);}
  }

  /**
   * R3-J crash-window checkpoint. The worker's in-memory lease assertion is
   * insufficient: fence verification, completed AgentExecution proof, and the
   * step ledger write MUST share a locked PostgreSQL transaction. This keeps
   * the single canonical workflow ledger authoritative, even across workers.
   */
  private async dagCheckpointAgentStep(lease:WorkflowLease,stepId:string,
    agentId:string,executionId:string,action:string,reviewRequired:boolean,
    evidenceRefs:DagEvidenceRef[]=[]){
    if(process.env.MARKETING_DAG_OFFLINE_EXECUTION_ENABLED!=='true'||
       process.env.MARKETING_AI_REASONING_ENABLED==='true')
     throw new ForbiddenException('Offline-only DAG runtime gate changed before checkpoint');
    return this.dagTransaction(lease.organizationId,async tx=>{
      const locked=await tx.$queryRaw<Array<{id:string}>>`
       SELECT "id" FROM "WorkflowExecution"
       WHERE "id"=${lease.workflowId} AND "organizationId"=${lease.organizationId}
       FOR UPDATE`;
      if(locked.length!==1)
       throw new ConflictException('Fenced DAG workflow no longer exists');
      const now=new Date();
      const wf=await tx.workflowExecution.findFirst({where:{
       id:lease.workflowId,organizationId:lease.organizationId,
       workflowType:'BLUEPRINT_OFFLINE_DAG',status:'RUNNING',
       leaseOwner:lease.owner,leaseGeneration:lease.generation,
       leaseExpiresAt:{gt:now}
      }});
      if(!wf)throw new ConflictException('DAG agent checkpoint lease superseded or expired');
      const meta=wf.input as {deploymentId?:string;releaseDigest?:string;
       agentPins?:Record<string,number>;knowledgeMode?:string};
      const release=await tx.blueprintDeployment.findFirst({where:{
       organizationId:lease.organizationId,id:meta.deploymentId??'',
       status:{not:'REVOKED'}
      }});
      if(!release||release.digest!==meta.releaseDigest||
       offlineDagDigest(release.manifest)!==release.digest||
       !verifyOfflineDagSignature(release.manifest,release.signature,
        release.signerKeyId,offlineDagTrust()))
       throw new ConflictException('DAG release revoked or signature untrusted at checkpoint');
      const installed=await tx.agent.findFirst({where:{
       organizationId:lease.organizationId,id:agentId},select:{
        version:true,status:true}});
      if(!Number.isSafeInteger(meta.agentPins?.[agentId])||
       (installed?.version??1)!==meta.agentPins?.[agentId]||
       (installed&&installed.status!=='ACTIVE'))
       throw new ConflictException('Pinned agent release changed before checkpoint');
      const execution=await tx.agentExecution.findFirst({where:{
       id:executionId,organizationId:lease.organizationId,agentId,
       correlationId:wf.correlationId,causationId:lease.workflowId,
       status:'COMPLETED'
      },select:{id:true,decision:true}});
      const decision=execution?.decision as {releaseEvidence?:{
       modelCallsAuthorized?:boolean;toolCallsAuthorized?:boolean;
       externalEffectsAuthorized?:boolean}}|null|undefined;
      if(meta.knowledgeMode==='CITATIONS_REQUIRED'){
       if(process.env.MARKETING_DAG_KNOWLEDGE_ENABLED!=='true')
        throw new ConflictException('Pinned knowledge gate changed during execution');
       await assertDagEvidenceCurrent(tx,lease.organizationId,evidenceRefs);
      }else if(evidenceRefs.length)
       throw new ConflictException('Unpinned knowledge is not permitted in DAG checkpoint');
      if(!execution||decision?.releaseEvidence?.modelCallsAuthorized!==false||
       decision?.releaseEvidence?.toolCallsAuthorized!==false||
       decision?.releaseEvidence?.externalEffectsAuthorized!==false)
       throw new ConflictException('Completed no-egress agent execution proof missing');
      // Close-out round 2 (WF28): a team member's result is sealed as a typed handover envelope for the next member.
      const stepRow=await tx.workflowStepExecution.findFirst({where:{id:stepId,organizationId:lease.organizationId,workflowExecutionId:lease.workflowId},select:{stepKey:true}});
      const outType=stepRow?parseOfflineDagManifest(release.manifest).stepContracts?.[stepRow.stepKey]?.handover?.output:undefined;
      let handover:{type:string;producedBy:string;payloadDigest:string}|undefined;
      if(outType){
       const payload=execution.decision as {action?:unknown}|null;
       if(!payload||typeof payload!=='object'||typeof payload.action!=='string'||!payload.action)
        throw new ConflictException('Team handover payload is missing or malformed');
       handover={type:outType,producedBy:agentId,payloadDigest:'sha256:'+createHash('sha256').update(JSON.stringify(payload)).digest('hex')};
      }
      const changed=await tx.workflowStepExecution.updateMany({where:{
       id:stepId,organizationId:lease.organizationId,
       workflowExecutionId:lease.workflowId,status:'RUNNING'
      },data:{status:'COMPLETED',completedAt:now,output:{
       agentExecutionId:executionId,action,reviewRequired,
       releaseDigest:release.digest,leaseGeneration:lease.generation,
       evidenceRefs,knowledgeMode:meta.knowledgeMode??'DISABLED',
       ...(handover?{handover}:{}),
       externalEffectsAuthorized:false}}});
      if(changed.count!==1)
       throw new ConflictException('DAG agent checkpoint already decided');
      await tx.auditEvent.create({data:{
       organizationId:lease.organizationId,actorType:'SYSTEM',
       actorId:'r3j-fenced-dag-checkpoint',action:'DAG_AGENT_FENCED_CHECKPOINT',
       objectType:'WorkflowExecution',objectId:lease.workflowId,
       correlationId:wf.correlationId,causationId:executionId,
       after:{stepId,agentId,executionId,
        leaseGeneration:lease.generation,releaseDigest:release.digest,
        evidenceReferences:evidenceRefs.length,externalEffectsAuthorized:false}
      }});
      return{stepId,status:'COMPLETED' as const,executionId};
    });
  }
  /**
   * Ambiguous completions are quarantined only by the STILL-CURRENT lease
   * holder. Stale owners cannot overwrite a successor's live step ledger.
   * No automatic retry or detached remote effect is attempted.
   */
  private async dagQuarantineAgentStep(lease:WorkflowLease,stepId:string){
    return this.dagTransaction(lease.organizationId,async tx=>{
      const locked=await tx.$queryRaw<Array<{id:string}>>`
       SELECT "id" FROM "WorkflowExecution"
       WHERE "id"=${lease.workflowId} AND "organizationId"=${lease.organizationId}
       FOR UPDATE`;
      if(locked.length!==1)return{quarantined:false};
      const wf=await tx.workflowExecution.findFirst({where:{
       id:lease.workflowId,organizationId:lease.organizationId,
       workflowType:'BLUEPRINT_OFFLINE_DAG',status:'RUNNING',
       leaseOwner:lease.owner,leaseGeneration:lease.generation,
       leaseExpiresAt:{gt:new Date()}
      }});
      if(!wf)return{quarantined:false};
      const step=await tx.workflowStepExecution.updateMany({where:{
       id:stepId,organizationId:lease.organizationId,
       workflowExecutionId:lease.workflowId,status:'RUNNING'
      },data:{status:'OUTCOME_UNKNOWN',completedAt:new Date(),
       error:{reason:'Agent task requires manual recovery review',
        automaticReplayAllowed:false}}});
      if(step.count!==1)return{quarantined:false};
      const changed=await tx.workflowExecution.updateMany({where:{
       id:lease.workflowId,organizationId:lease.organizationId,
       leaseOwner:lease.owner,leaseGeneration:lease.generation,
       status:'RUNNING'},data:{status:'BLOCKED',
        currentStep:'UNCERTAIN_AGENT_STEP',completedAt:new Date(),
        version:{increment:1}}});
      if(changed.count!==1)
       throw new ConflictException('Agent quarantine lease changed');
      await tx.auditEvent.create({data:{
       organizationId:lease.organizationId,actorType:'SYSTEM',
       actorId:'r3j-fenced-dag-checkpoint',action:'DAG_AGENT_OUTCOME_UNKNOWN',
       objectType:'WorkflowExecution',objectId:lease.workflowId,
       correlationId:wf.correlationId,
       after:{stepId,leaseGeneration:lease.generation,
        automaticReplayAllowed:false,externalEffectsAuthorized:false}
      }});
      return{quarantined:true};
    });
  }

  /**
   * R3-J operator-only evidence for an uncertain offline DAG. Every fact is
   * read from the existing workflow, approval, deployment, agent and audit
   * ledgers; the report never retries or silently repairs an execution.
   */
  async dagRecoveryEvidence(organizationId:string,identity:VerifiedIdentity,
    rawId:unknown){
    const id=this.dagId(rawId);
    return this.dagTransaction(organizationId,async tx=>{
      await this.dagAuthorize(tx,organizationId,identity,'READ_AUDIT');
      const workflow=await tx.workflowExecution.findFirst({where:{
       id,organizationId,workflowType:'BLUEPRINT_OFFLINE_DAG'}});
      if(!workflow)throw new NotFoundException('Offline DAG run not found in tenant');
      const meta=workflow.input as {
       deploymentId?:string;releaseDigest?:string;revision?:number
      };
      const release=await tx.blueprintDeployment.findFirst({where:{
       organizationId,id:meta.deploymentId??''
      }});
      const releaseTrusted=!!release&&release.status!=='REVOKED'&&
       release.digest===meta.releaseDigest&&
       offlineDagDigest(release.manifest)===release.digest&&
       verifyOfflineDagSignature(release.manifest,release.signature,
        release.signerKeyId,offlineDagTrust());
      const steps=await tx.workflowStepExecution.findMany({where:{
       organizationId,workflowExecutionId:id
      },orderBy:{startedAt:'asc'},take:40});
      const approvalRows=await tx.approval.findMany({where:{
       organizationId,workflowExecutionId:id,objectType:'BlueprintWorkflowStep'
      },orderBy:{createdAt:'asc'},take:40,
       select:{id:true,objectId:true,decision:true,decidedBy:true}});
      const agentRows=await tx.agentExecution.findMany({where:{
       organizationId,causationId:id,correlationId:workflow.correlationId
      },select:{id:true,agentId:true,status:true,completedAt:true},
       orderBy:{startedAt:'asc'},take:100});
      const leaseExpired=!workflow.leaseExpiresAt||
       workflow.leaseExpiresAt<=new Date();
      const suspiciousSteps=steps.filter(x=>
       ['RUNNING','OUTCOME_UNKNOWN','FAILED','BLOCKED'].includes(x.status));
      const code=!releaseTrusted?'RELEASE_REVOKED_OR_UNTRUSTED':
       suspiciousSteps.length?'UNCERTAIN_STEP_REVIEW_REQUIRED':
       workflow.status==='BLOCKED'?'BLOCKED_MANUAL_REVIEW':
       workflow.status==='WAITING_APPROVAL'?'PENDING_INDEPENDENT_APPROVAL':
       workflow.status==='RUNNING'&&leaseExpired?'LEASE_EXPIRED_INSPECT_FIRST':
       workflow.status==='RUNNING'?'ACTIVE_LEASE_DO_NOT_TAKE_OVER':
       workflow.status==='COMPLETED'?'NO_REPLAY_REQUIRED':
       'UNEXPECTED_STATE_MANUAL_REVIEW';
      return{
       workflowExecutionId:id,organizationId,status:workflow.status,
       correlationId:workflow.correlationId,revision:meta.revision??null,
       release:{deploymentId:meta.deploymentId??null,
        digest:meta.releaseDigest??null,
        status:release?.status??'MISSING',signatureTrusted:releaseTrusted},
       lease:{generation:workflow.leaseGeneration,
        leaseHeld:!!workflow.leaseOwner&&!leaseExpired,
        expired:leaseExpired,expiresAt:workflow.leaseExpiresAt},
       steps:steps.map(step=>({stepKey:step.stepKey,status:step.status,
        startedAt:step.startedAt,completedAt:step.completedAt})),
       approvals:approvalRows,agentProofs:agentRows,
       evidenceStatus:code,unresolvedSteps:suspiciousSteps.length,
       truncated:{steps:steps.length>=40,agents:agentRows.length>=100},
       automaticReplayAllowed:false,directStepResumeAllowed:false,
       outputCertified:false,externalEffectsAuthorized:false,
       requiredOperatorAction:code==='NO_REPLAY_REQUIRED'?
        'Review completed workflow evidence; no recovery needed':
        'Investigate authoritative step and agent execution evidence; no automatic replay or manual SQL rewrite'
      };
    });
  }

  /** Called by the canonical ApprovalService only after its own durable human decision. */
  private async dagReconcileApproval(organizationId:string,approvalId:string,
   decision:'APPROVED'|'REJECTED'){
    await this.dagTransaction(organizationId,async tx=>{
     const approval=await tx.approval.findFirst({where:{organizationId,
      id:approvalId,objectType:'BlueprintWorkflowStep',
      decision,workflowExecutionId:{not:null}}});
     if(!approval?.workflowExecutionId)return;
     const wf=await tx.workflowExecution.findFirst({where:{
      organizationId,id:approval.workflowExecutionId,
      workflowType:'BLUEPRINT_OFFLINE_DAG',status:'WAITING_APPROVAL'}});
     if(!wf)return;
     const step=await tx.workflowStepExecution.findFirst({where:{
      organizationId,workflowExecutionId:wf.id,stepKey:approval.objectId,
      status:'WAITING_APPROVAL'}});
     if(!step||approval.scopeDigest!==(wf.input as {releaseDigest?:string}).releaseDigest)
      throw new ConflictException('Human approval does not match pinned DAG step and digest');
     // A crash can separate the approval command receipt and its downstream
     // workflow reconciliation. Recheck the release in THIS transaction;
     // replaying an old APPROVED receipt must never revive revoked code.
     const meta=wf.input as {deploymentId?:string;releaseDigest?:string};
     const release=decision==='APPROVED'?await tx.blueprintDeployment.findFirst({
      where:{organizationId,id:meta.deploymentId??''}
     }):null;
     let releaseTrusted=decision!=='APPROVED';
     if(decision==='APPROVED'){
      try{
       releaseTrusted=!!release&&release.status!=='REVOKED'&&
        release.digest===meta.releaseDigest&&
        offlineDagDigest(release.manifest)===release.digest&&
        verifyOfflineDagSignature(release.manifest,release.signature,
         release.signerKeyId,offlineDagTrust());
      }catch{releaseTrusted=false;}
     }
     // Reconcile the exact reviewed evidence after a crash or delayed receipt.
     // Historical release-only approvals keep their original semantics.
     let evidenceCurrent=true;
     if(decision==='APPROVED'&&releaseTrusted){
      const rows=await tx.workflowStepExecution.findMany({where:{organizationId,workflowExecutionId:wf.id}});
      evidenceCurrent=dagOutputPinMatches({organizationId,workflowExecutionId:wf.id,
       gateStepId:step.id,releaseDigest:approval.scopeDigest!},rows,approval.scope,step.output,(wf.input as {outputPinRequired?:boolean}).outputPinRequired===true);
     }
     let assignmentCurrent=await matchesCurrentAssignment(tx,{organizationId,workflowExecutionId:wf.id,gateStepId:step.id,stepKey:step.stepKey,releaseDigest:approval.scopeDigest!,requestedBy:(wf.input as {requestedBy?:string}).requestedBy??''},(wf.input as {workControl?:unknown}).workControl,approval.id,approval.scope,step.output,approval.decidedBy);
     if(assignmentCurrent&&decision==='APPROVED'&&(approval.scope as {assignmentPin?:unknown}|null)?.assignmentPin){
      if(approval.requestedBy!==(wf.input as {requestedBy?:string}).requestedBy)assignmentCurrent=false;
      try{await assertAssignedReviewer(tx,organizationId,approval.requestedBy??'',approval.decidedBy??'');}catch(e){if(!(e instanceof ForbiddenException))throw e;assignmentCurrent=false;}
     }
     const permitted=decision==='APPROVED'&&releaseTrusted&&evidenceCurrent&&assignmentCurrent;
     await tx.workflowStepExecution.updateMany({where:{id:step.id,
      organizationId,status:'WAITING_APPROVAL'},data:{
      status:permitted?'COMPLETED':'BLOCKED',
      completedAt:new Date(),
      output:{approvalId,decision,
       ...((approval.scope as {outputPin?:Prisma.InputJsonValue}|null)?.outputPin!==undefined?
        {outputPin:(approval.scope as {outputPin:Prisma.InputJsonValue}).outputPin}:{}),
       ...((approval.scope as {assignmentPin?:Prisma.InputJsonValue}|null)?.assignmentPin!==undefined?{assignmentPin:(approval.scope as {assignmentPin:Prisma.InputJsonValue}).assignmentPin}:{}),
       assignmentChangedAfterHumanDecision:!assignmentCurrent,
       evidenceChangedAfterHumanDecision:!evidenceCurrent,
       revokedAfterHumanDecision:decision==='APPROVED'&&!releaseTrusted,
       externalEffectsAuthorized:false}}});
     await tx.workflowExecution.updateMany({where:{id:wf.id,organizationId,
      status:'WAITING_APPROVAL'},data:{
      status:permitted?'RUNNING':'BLOCKED',
      currentStep:permitted?approval.objectId:!assignmentCurrent?'CHANGED_ASSIGNMENT_APPROVAL_RECONCILIATION':!evidenceCurrent?'CHANGED_OUTPUT_APPROVAL_RECONCILIATION':'REVOKED_RELEASE_APPROVAL_RECONCILIATION',
      ...(!permitted?{completedAt:new Date()}:{}),
      version:{increment:1}}});
     if(decision==='REJECTED'){
      // Close-out round 2 (E24): a rejected gate runs its error handler and the run's compensations (signed release only).
      const rel=await tx.blueprintDeployment.findFirst({where:{organizationId,id:meta.deploymentId??''}});
      let manifest:ReturnType<typeof parseOfflineDagManifest>|null=null;
      try{if(rel&&rel.digest===meta.releaseDigest&&offlineDagDigest(rel.manifest)===rel.digest&&verifyOfflineDagSignature(rel.manifest,rel.signature,rel.signerKeyId,offlineDagTrust()))
       manifest=parseOfflineDagManifest(rel.manifest);}catch{manifest=null;}
      if(manifest)await runDagRecovery(tx,{organizationId,runId:wf.id,correlationId:wf.correlationId,manifest,requestedBy:(wf.input as {requestedBy?:string}).requestedBy??'',
       blueprintId:(wf.input as {blueprintId?:string}).blueprintId??'',failedStepKey:approval.objectId,cause:'GATE_REJECTED',reason:'Review gate rejected'+(approval.rationale?': '+approval.rationale:'')});
     }
     if(decision==='APPROVED'&&(!releaseTrusted||!evidenceCurrent||!assignmentCurrent))
      await tx.auditEvent.create({data:{organizationId,actorType:'SYSTEM',
       actorId:'r3j-fenced-approval-reconciliation',
       action:'DAG_APPROVAL_RECEIPT_QUARANTINED',
       objectType:'WorkflowExecution',objectId:wf.id,
       correlationId:wf.correlationId,
       after:{approvalId,revokedAfterHumanDecision:!releaseTrusted,
        evidenceChangedAfterHumanDecision:!evidenceCurrent,assignmentChangedAfterHumanDecision:!assignmentCurrent,
        automaticReplayAllowed:false,externalEffectsAuthorized:false}}});
    });
  }

  async start(request: MarketingRequest,authenticatedInitiatorId?:string): Promise<WorkflowResult> {
    // Only the Nest OIDC guard supplies this optional human ID. Never trust a
    // requestedBy or initiator from the untrusted workflow request body.
    // The persisted workflow input owns provenance across crash/recovery.
    if(authenticatedInitiatorId){
      const author=await withMarketingTenant(this.db,request.organizationId,tx=>
        tx.user.findFirst({where:{id:authenticatedInitiatorId,
          organizationId:request.organizationId,disabledAt:null},
          select:{id:true}}));
      if(!author)throw new ForbiddenException('Authenticated workflow initiator not provisioned in tenant');
    }
    const correlationId = randomUUID();
    const input={...request,...(authenticatedInitiatorId?{
      initiatedBy:authenticatedInitiatorId
    }:{})};
    const workflow = await withMarketingTenant(this.db,request.organizationId,tx=>tx.workflowExecution.create({
      data:{organizationId:request.organizationId,workflowType:'MARKETING_CAMPAIGN_LIFECYCLE',
        currentStep:'CMO_ASSESSMENT',correlationId,input}
    }));
    return this.runWithLease(workflow.id,request,correlationId,authenticatedInitiatorId);
  }

  async resume(id: string, organizationId: string): Promise<WorkflowResult> {
    const workflow = await withMarketingTenant(this.db,organizationId,tx=>tx.workflowExecution.findFirst({ where: { id, organizationId } }));
    if (!workflow||workflow.workflowType===WORK_TYPE) throw new NotFoundException('Workflow execution not found in tenant');
    if (['WAITING_APPROVAL', 'COMPLETED', 'BLOCKED', 'CANCELLED'].includes(workflow.status)) {
      return { workflowExecutionId: workflow.id, status: workflow.status, currentStep: workflow.currentStep, correlationId: workflow.correlationId, output: workflow.output ?? undefined };
    }
    if (workflow.status === 'RUNNING') throw new ConflictException('RUNNING recovery is disabled until all external side effects are fenced');
    const claimed = await withMarketingTenant(this.db,organizationId,tx=>tx.workflowExecution.updateMany({
      where: { id, organizationId, status: 'FAILED', version: workflow.version },
      data: { status: 'RUNNING', currentStep: 'RECOVERING', completedAt: null, version: { increment: 1 } }
    }));
    if (claimed.count !== 1) throw new ConflictException('Workflow recovery already claimed');
    const owner=(workflow.input as {initiatedBy?:unknown})?.initiatedBy;
    const originalHuman=typeof owner==='string'&&owner.length>0?owner:undefined;
    return this.runWithLease(workflow.id,MarketingRequestSchema.parse(workflow.input),
      workflow.correlationId,originalHuman);
  }

  private async runWithLease(workflowId: string, request: MarketingRequest, correlationId: string,originalHuman?:string): Promise<WorkflowResult> {
    const lease = await this.leases.claim(request.organizationId, workflowId, 300000);
    try { return await this.execute(workflowId, request, correlationId, lease,originalHuman); }
    finally { await this.leases.release(lease); }
  }

  private async execute(workflowId: string, request: MarketingRequest, correlationId: string, lease: WorkflowLease,originalHuman?:string): Promise<WorkflowResult> {
    try {
      const cmo = await this.step(workflowId, lease, 'CMO_ASSESSMENT', request, () => this.agents.execute('MKT-CMO-001', { organizationId: request.organizationId, correlationId, input: request, capabilities: ['ASSESS_OBJECTIVE'] }));
      const strategy = await this.step(workflowId, lease, 'STRATEGY_ASSESSMENT', { request, cmo: cmo.decision.payload }, () => this.agents.execute('MKT-STR-001', { organizationId: request.organizationId, correlationId, causationId: cmo.executionId, input: { request, cmo: cmo.decision.payload }, capabilities: ['ASSESS_MARKET'] }));
      if (!request.objectiveId) return this.finish(workflowId, lease, 'OBJECTIVE_REQUIRED', { cmo: cmo.decision.payload, strategy: strategy.decision.payload, nextAction: 'Provide objectiveId before campaign creation.' });
      const code = 'MKT-' + Date.now().toString(36).toUpperCase() + '-' + randomUUID().slice(0, 6).toUpperCase();
      const campaign = await this.step(workflowId, lease, 'CAMPAIGN_CREATION', { request, strategy: strategy.decision.payload }, () => this.campaigns.create({ commandId: workflowId + ':CAMPAIGN_CREATION', correlationId, organizationId: request.organizationId, objectiveId: request.objectiveId!, productId: request.productId, brandId: request.brandId, code, name: request.requestedOutcome, riskLevel: 'R2' },originalHuman));
      const transitions = [['ASSESSMENT', 'CAMPAIGN_ASSESSMENT'], ['PROPOSED', 'CAMPAIGN_PROPOSAL'], ['APPROVAL_PENDING', 'APPROVAL_GATE']] as const;
      let last = campaign;
      for (const [to, stepKey] of transitions) {
        const currentVersion = (last as { version: number }).version;
        last = await this.step(workflowId, lease, stepKey, last, () => this.campaigns.transition({ commandId: workflowId + ':' + stepKey, correlationId, organizationId: request.organizationId, campaignId: (campaign as {campaignId:string}).campaignId, to, expectedVersion: currentVersion, workflowExecutionId: workflowId },originalHuman));
      }
      await this.leases.assertActive(lease);
      const waiting = await withMarketingTenant(this.db,request.organizationId,tx=>tx.workflowExecution.updateMany({ where: { id: workflowId, organizationId: request.organizationId, leaseOwner: lease.owner, leaseGeneration: lease.generation, leaseExpiresAt: { gt: new Date() }, status: 'RUNNING' }, data: { status: 'WAITING_APPROVAL', currentStep: 'APPROVAL_GATE', output: { campaign: last, workflow: 'WAITING_FOR_HUMAN_APPROVAL' } as any, version: { increment: 1 } } }));
      if (waiting.count !== 1) throw new ConflictException('Workflow lease lost before approval transition');
      return { workflowExecutionId: workflowId, status: 'WAITING_APPROVAL', currentStep: 'APPROVAL_GATE', correlationId, output: { campaign: last, message: 'Campaign is waiting for human approval.' } };
    } catch (error) {
      await withMarketingTenant(this.db,request.organizationId,tx=>tx.workflowExecution.updateMany({ where: { id: workflowId, organizationId: request.organizationId, leaseOwner: lease.owner, leaseGeneration: lease.generation, leaseExpiresAt: { gt: new Date() }, status: 'RUNNING' }, data: { status: 'FAILED', currentStep: 'FAILED', error: { message: error instanceof Error ? error.message : 'Unknown error' } as any, completedAt: new Date(), version: { increment: 1 } } }));
      throw error;
    }
  }

  async completeAfterApproval(workflowExecutionId: string | null, organizationId: string, approval: unknown): Promise<void> {
    if (!workflowExecutionId) return;
    const workflow = await withMarketingTenant(this.db,organizationId,tx=>tx.workflowExecution.findFirst({ where: { id: workflowExecutionId, organizationId, status: 'WAITING_APPROVAL' } }));
    if (!workflow) return;
    if(workflow.workflowType==='BLUEPRINT_OFFLINE_DAG'){
      const approvalId=(approval as {approvalId?:unknown})?.approvalId;
      if(typeof approvalId!=='string')throw new ConflictException('Durable workflow approval identity missing');
      await this.dagReconcileApproval(organizationId,approvalId,'APPROVED');
      return;
    }
    await this.completeWorkflow(organizationId,workflow.id, 'APPROVAL_COMPLETED', approval, 'COMPLETED');
  }

  async blockAfterApprovalRejection(approvalId: string, organizationId: string, rationale: string): Promise<void> {
    const approval = await withMarketingTenant(this.db,organizationId,tx=>tx.approval.findFirst({ where: { id: approvalId, organizationId } }));
    if (!approval?.workflowExecutionId) return;
    const workflowExecutionId=approval.workflowExecutionId;
    const workflow = await withMarketingTenant(this.db,organizationId,tx=>tx.workflowExecution.findFirst({ where: { id: workflowExecutionId, organizationId, status: 'WAITING_APPROVAL' } }));
    if (!workflow) return;
    if(workflow.workflowType==='BLUEPRINT_OFFLINE_DAG'){
      await this.dagReconcileApproval(organizationId,approvalId,'REJECTED');
      return;
    }
    await this.completeWorkflow(organizationId,workflow.id, 'APPROVAL_REJECTED', { approvalId, rationale, blocked: true }, 'BLOCKED');
  }

  private async completeWorkflow(organizationId:string,id: string, stepKey: string, output: unknown, status: 'COMPLETED' | 'BLOCKED'): Promise<void> {
    await withMarketingTenant(this.db,organizationId,async tx => {
      const workflow = await tx.workflowExecution.findFirst({ where: { id, organizationId, status: 'WAITING_APPROVAL' } });
      if (!workflow) return;
      await tx.workflowExecution.updateMany({ where: { id: workflow.id, organizationId, status: 'WAITING_APPROVAL' }, data: { status, currentStep: stepKey, output: output as any, completedAt: new Date(), version: { increment: 1 } } });
      await tx.workflowStepExecution.updateMany({ where: { organizationId,workflowExecutionId: workflow.id, stepKey: 'APPROVAL_GATE', status: 'RUNNING' }, data: { status: 'COMPLETED', output: output as any, completedAt: new Date() } });
    });
  }

  async get(id: string, organizationId: string): Promise<unknown> {
    const workflow = await withMarketingTenant(this.db,organizationId,tx=>tx.workflowExecution.findFirst({ where: { id, organizationId }, include: { steps: { orderBy: { startedAt: 'asc' } } } }));
    if (!workflow||workflow.workflowType===WORK_TYPE) throw new NotFoundException('Workflow execution not found in tenant');
    if(workflow.workflowType==='BLUEPRINT_OFFLINE_DAG'){
     const meta=workflow.input as {deploymentId?:string;releaseDigest?:string;workControl?:unknown};
     const release=await withMarketingTenant(this.db,organizationId,tx=>tx.blueprintDeployment.findFirst({where:{organizationId,id:meta.deploymentId??''}}));
     if(release&&release.digest===meta.releaseDigest){
      try{
       if(offlineDagDigest(release.manifest)===release.digest&&verifyOfflineDagSignature(release.manifest,release.signature,release.signerKeyId,offlineDagTrust()))
        return{...workflow,workControlView:projectWorkControl(parseWorkControl(meta.workControl),planOfflineDag(release.manifest),workflow.steps,new Date(),workflow.status)};
      }catch{/* Legacy/inconsistent work records remain visible for investigation. */}
     }
    }
    return workflow;
  }

  private async step<T>(workflowId: string, lease: WorkflowLease, stepKey: string, input: unknown, run: () => Promise<T>): Promise<T> {
    await this.leases.assertActive(lease);
    const existing = await withMarketingTenant(this.db,lease.organizationId,tx=>tx.workflowStepExecution.findUnique({ where: { workflowExecutionId_stepKey: { workflowExecutionId: workflowId, stepKey } } }));
    if (existing?.status === 'COMPLETED') return existing.output as T;
    if (existing?.status === 'FAILED') await withMarketingTenant(this.db,lease.organizationId,tx=>tx.workflowStepExecution.update({ where: { id: existing.id }, data: { status: 'RUNNING', attempt: { increment: 1 }, error: Prisma.DbNull, completedAt: null } }));
    const workflow = await withMarketingTenant(this.db,lease.organizationId,tx=>tx.workflowExecution.findUniqueOrThrow({ where: { id: workflowId } }));
    const step = existing ?? await withMarketingTenant(this.db,lease.organizationId,tx=>tx.workflowStepExecution.create({ data: { workflowExecutionId: workflowId, organizationId: workflow.organizationId, stepKey, status: 'RUNNING', input: input as any } }));
    const advanced = await withMarketingTenant(this.db,lease.organizationId,tx=>tx.workflowExecution.updateMany({ where: { id: workflowId, organizationId: lease.organizationId, leaseOwner: lease.owner, leaseGeneration: lease.generation, leaseExpiresAt: { gt: new Date() }, status: 'RUNNING' }, data: { currentStep: stepKey } }));
    if (advanced.count !== 1) throw new ConflictException('Workflow lease lost before step');
    try {
      await this.leases.assertActive(lease);
      const output = await run();
      await this.leases.assertActive(lease);
      await withMarketingTenant(this.db,lease.organizationId,tx=>tx.workflowStepExecution.update({ where: { id: step.id }, data: { status: 'COMPLETED', output: output as any, completedAt: new Date() } }));
      return output;
    } catch (error) {
      await withMarketingTenant(this.db,lease.organizationId,tx=>tx.workflowStepExecution.update({ where: { id: step.id }, data: { status: 'FAILED', error: { message: error instanceof Error ? error.message : 'Unknown error' } as any, completedAt: new Date() } }));
      throw error;
    }
  }

  private async finish(workflowId: string, lease: WorkflowLease, step: string, output: unknown): Promise<WorkflowResult> {
    await this.leases.assertActive(lease);
    const changed = await withMarketingTenant(this.db,lease.organizationId,tx=>tx.workflowExecution.updateMany({ where: { id: workflowId, organizationId: lease.organizationId, leaseOwner: lease.owner, leaseGeneration: lease.generation, leaseExpiresAt: { gt: new Date() }, status: 'RUNNING' }, data: { status: 'COMPLETED', currentStep: step, output: output as any, completedAt: new Date(), version: { increment: 1 } } }));
    if (changed.count !== 1) throw new ConflictException('Workflow lease lost before completion');
    const workflow = await withMarketingTenant(this.db,lease.organizationId,tx=>tx.workflowExecution.findUniqueOrThrow({ where: { id: workflowId } }));
    return { workflowExecutionId: workflow.id, status: workflow.status, currentStep: workflow.currentStep, correlationId: workflow.correlationId, output };
  }
}
/** Close-out round 2 (WF28): nearest AGENT_TASK ancestors of a step, walking through gates and control nodes. */
export function upstreamAgentSteps(plan:readonly {id:string;type:string;predecessors:string[]}[],stepId:string):string[]{
 const byId=new Map(plan.map(p=>[p.id,p])),out=new Set<string>(),seen=new Set<string>();
 const walk=(id:string)=>{for(const p of byId.get(id)?.predecessors??[]){if(seen.has(p))continue;seen.add(p);
  if(byId.get(p)?.type==='AGENT_TASK')out.add(p);else walk(p);}};
 walk(stepId);return[...out].sort();
}
/** The handover envelope of a completed agent step (or of the step a migration carried over). */
export function handoverOf(output:unknown):{type:string;producedBy:string;payloadDigest:string}|null{
 const o=output as {handover?:unknown;previousOutput?:unknown}|null;
 const h=(o?.handover??(o?.previousOutput as {handover?:unknown}|null)?.handover) as {type?:unknown;producedBy?:unknown;payloadDigest?:unknown}|undefined;
 return h&&typeof h.type==='string'&&typeof h.producedBy==='string'&&typeof h.payloadDigest==='string'?{type:h.type,producedBy:h.producedBy,payloadDigest:h.payloadDigest}:null;
}
