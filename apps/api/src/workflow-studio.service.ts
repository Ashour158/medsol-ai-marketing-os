import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import type {PermissionId} from '@medsol/contracts';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {holdsFine} from './effective-permissions.js';
import {AgentManifestReleaseService} from './agent-manifest-release.service.js';
import {MarketingWorkflowService} from './marketing-workflow.service.js';
import {offlineDagTrust} from './r3g-offline-dag.js';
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

 async saveDraft(identity:VerifiedIdentity,raw:unknown){
  need(identity,'workflow:manage');
  const b=exact(raw,['expectedVersion','kind','blueprintId','definitionVersion','title'],['id','description','graph','stepSettings','team']);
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
  const stepSettings=b.stepSettings===undefined?{}:b.stepSettings;
  if(!stepSettings||typeof stepSettings!=='object'||Array.isArray(stepSettings)||JSON.stringify(stepSettings).length>50000)
   throw new BadRequestException('stepSettings must be an object');
  const org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   const released=await tx.blueprintDeployment.findFirst({where:{organizationId:org,blueprintId:kind==='TEAM'?'team-'+blueprintId.replace(/^team-/,''):blueprintId,
    revision:definitionVersion},select:{id:true}});
   if(released)throw new ConflictException('This definition version has a release; save it as definitionVersion '+(definitionVersion+1));
   const data={kind,blueprintId,definitionVersion,title,description,graph,stepSettings:json(stepSettings),team,compileReport:Prisma.DbNull,compiledDigest:null,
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
   return this.view(row);
  });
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
    report=compileStudioDraft(graph,draft.stepSettings);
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
   }
   await tx.workflowSupervisionAction.create({data:{organizationId:org,workflowExecutionId:run.id,action,reason,actorId:identity.userId,
    fromStatus:run.status,toStatus:t.toStatus,fromLeaseGeneration:run.leaseGeneration}});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:'WORKFLOW_RUN_'+action,objectType:'WorkflowExecution',
    objectId:run.id,correlationId:run.correlationId,before:{status:run.status,leaseGeneration:run.leaseGeneration},after:{status:t.toStatus,reason}}});
   const after=await tx.workflowExecution.findFirstOrThrow({where:{organizationId:org,id:run.id},select:{id:true,status:true,version:true,leaseGeneration:true}});
   return{...after,action,...offline};
  });
 }

 private view(d:{id:string;kind:string;blueprintId:string;definitionVersion:number;title:string;description:string;graph:Prisma.JsonValue;
  stepSettings:Prisma.JsonValue;team:Prisma.JsonValue;compileReport:Prisma.JsonValue;compiledDigest:string|null;status:string;createdBy:string;updatedBy:string;
  version:number;createdAt:Date;updatedAt:Date}){
  return{...d,createdAt:d.createdAt.toISOString(),updatedAt:d.updatedAt.toISOString(),...offline};
 }
}
