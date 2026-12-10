import {requestWindow} from './wf54-work-control.js';
import {BadRequestException,ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import {Prisma,type WorkflowExecution} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {holdsFine} from './effective-permissions.js';
import {searchObservances} from '@medsol/contracts';
import {audit,authorize,lock,exact,str,identifier,optionalId,integer,ids,list,choice,assertVersion,json,hash,user,links,WORK_TYPE,taskStates,priorities,taskInput,assertTransition,assertDependencies,parsePolicy,taskDeadline,taskSla,capacity,budgetMath,kpiStatus,proposeWeeklyPlan,canonicalAgent,offline,type TaskInput,type TaskState} from './x1-work-planning-domain.js';
import type {SlaPolicy} from './wf69-sla-clock.js';
import {BRIEF_LIMITS,extractBriefFields,paletteOf,parseBriefFiles} from './brief-intake.js';
import {extractDocumentText} from './media-render.js';
import {store as storeEncrypted} from './encrypted-file-store.js';
import {createHash} from 'node:crypto';
// Close-out Z4b
import {planningWeek,rolloverTaskStates,workWeek} from './work-rollover.js';
const active=(s:string)=>!['DONE','CANCELLED'].includes(s);
const status=(s:TaskState)=>s==='DONE'?'COMPLETED' as const:s==='CANCELLED'?'CANCELLED' as const:s==='BLOCKED'?'BLOCKED' as const:s==='IN_REVIEW'?'WAITING_APPROVAL' as const:'RUNNING' as const;
const stepStatus=(s:TaskState)=>s==='DONE'?'COMPLETED':s==='CANCELLED'?'CANCELLED':s==='BLOCKED'?'BLOCKED':s==='IN_REVIEW'?'WAITING_APPROVAL':s==='IN_PROGRESS'?'RUNNING':'PENDING';
function view(row:WorkflowExecution,now=new Date()){
 const input=taskInput(row.input);
 return{id:row.id,version:row.version,status:row.currentStep,...input,sla:taskSla(input,row.currentStep,row.completedAt,now),review:row.output,createdAt:row.startedAt.toISOString(),...offline};
}
const defaultPolicy:SlaPolicy={id:'x1-default',version:1,mode:'ELAPSED',targetMinutes:1440,warningMinutes:240,calendar:null,pauseReasons:[]};
const queryTasks=(tx:Prisma.TransactionClient,org:string)=>tx.workflowExecution.findMany({where:{organizationId:org,workflowType:WORK_TYPE},orderBy:{updatedAt:'desc'},take:501});
async function findTask(tx:Prisma.TransactionClient,org:string,id:unknown){const row=await tx.workflowExecution.findFirst({where:{organizationId:org,id:identifier(id),workflowType:WORK_TYPE}});if(!row)throw new NotFoundException('Work task not found');return row;}
async function graph(tx:Prisma.TransactionClient,org:string){const rows=await queryTasks(tx,org);if(rows.length>500)throw new ConflictException('Task graph exceeds initial capacity; contact administrator');return new Map(rows.map(r=>[r.id,taskInput(r.input).dependencies]));}
type TaskCreationOptions={policy?:SlaPolicy;requestId?:string;serviceId?:string;slaStart?:Date};
async function parseTask(tx:Prisma.TransactionClient,actor:VerifiedIdentity,raw:unknown,options:TaskCreationOptions):Promise<TaskInput>{
 const {policy=defaultPolicy,requestId=null,serviceId=null,slaStart}=options;
 const b=exact(raw,['title','description','type','priority','assignee','estimateMinutes'],['dependencies','watchers','checklist','campaignId','brandId','agency']);
 const org=actor.organizationId,assignee=identifier(b.assignee),type=choice(b.type,['STANDARD','AGENCY_BRIEF'] as const),campaignId=optionalId(b.campaignId),brandId=optionalId(b.brandId);
 if(!canonicalAgent(assignee))await user(tx,org,assignee);
 const watchers=ids(b.watchers??[]);for(const w of watchers)await user(tx,org,w);
 await links(tx,org,campaignId,brandId,null);
 let agency:TaskInput['agency']=null;
 if(type==='AGENCY_BRIEF'){const a=exact(b.agency,['supplier','deliverables']);agency={supplier:str(a.supplier,160),deliverables:str(a.deliverables,2000),rating:null};}
 else if(b.agency!==undefined)throw new BadRequestException('Agency brief only');
 return {
  title:str(b.title,160),description:str(b.description,4000),type,priority:choice(b.priority,priorities),assignee,
  estimateMinutes:integer(b.estimateMinutes,15,24000),dependencies:ids(b.dependencies??[]),watchers,
  checklist:list(b.checklist??[],x=>({label:str(x,200),done:false}),30),campaignId,brandId,agency,
  ...taskDeadline(policy,slaStart??new Date()),policy,requestedBy:actor.userId,serviceId,requestId,
 };
}
export async function createStandaloneTask(
 tx:Prisma.TransactionClient,actor:VerifiedIdentity,raw:unknown,options:TaskCreationOptions={},
){
 const org=actor.organizationId;
 await lock(tx,org,'task-graph');
 const input=await parseTask(tx,actor,raw,options),id=randomUUID();
 const existing=await graph(tx,org);if(existing.size>=500)throw new ConflictException('Initial tenant task inventory limit reached');assertDependencies(id,input.dependencies,existing);
 const schedule=options.requestId?await tx.marketingWorkRequest.findFirst({
  where:{id:options.requestId,organizationId:org},select:{notBefore:true,dueBy:true},
 }):null;
 let capacityWarning=null;
 if(schedule&&(schedule.notBefore||schedule.dueBy)){
  const taskDue=new Date(input.dueAt);
  const planningDate=taskDue<(schedule.notBefore??taskDue)?schedule.notBefore!:
   taskDue>(schedule.dueBy??taskDue)?schedule.dueBy!:taskDue;
  input.requestPlanDate=planningDate.toISOString();
  const limit=await tx.marketingWorkCapacity.findUnique({where:{organizationId_userId:{organizationId:org,userId:input.assignee}}});
  if(limit){
   const week=workWeek(planningDate);
   const existingTasks=await queryTasks(tx,org);
   const allotted=existingTasks.filter(task=>active(task.currentStep)).map(task=>taskInput(task.input))
    .filter(task=>task.assignee===input.assignee&&workWeek(new Date(task.requestPlanDate??task.dueAt))===week)
    .reduce((total,task)=>total+task.estimateMinutes,0);
   const projected=capacity(allotted+input.estimateMinutes,limit.weeklyMinutes);
   if(projected.overAllocated)capacityWarning={week,...projected};
  }
 }
 const row=await tx.workflowExecution.create({data:{id,organizationId:org,workflowType:WORK_TYPE,currentStep:'TODO',status:'RUNNING',correlationId:id,input:json({...input,...offline})}});
 await tx.workflowStepExecution.create({data:{organizationId:org,workflowExecutionId:id,stepKey:'HUMAN_TASK',status:'PENDING',input:json({type:'HUMAN_TASK',...offline})}});
 await audit(tx,actor,'TASK_CREATED','WorkflowExecution',id,{title:input.title,assignee:input.assignee,requestId:input.requestId,dueAt:input.dueAt,...(capacityWarning?{capacityWarning}:{})});
 return {...view(row),...(capacityWarning?{capacityWarning}:{})};
}
/**
 * Close-out round 2 (E24): a workflow compensation cancels a task it created, unless someone already finished it or sent it
 * for review. The task owner (this module) applies the change; the workflow only asks for it.
 */
export async function cancelTaskForCompensation(tx:Prisma.TransactionClient,org:string,taskId:string,reason:string,correlationId:string){
 const row=await tx.workflowExecution.findFirst({where:{organizationId:org,id:taskId,workflowType:WORK_TYPE}});
 if(!row)return{taskId,outcome:'NOT_FOUND' as const};
 if(!['TODO','IN_PROGRESS','BLOCKED'].includes(row.currentStep??''))return{taskId,outcome:'KEPT' as const,status:row.currentStep};
 const now=new Date(),output={cancelledByCompensation:true,reason,...offline};
 const changed=await tx.workflowExecution.updateMany({where:{id:row.id,organizationId:org,workflowType:WORK_TYPE,version:row.version},
  data:{currentStep:'CANCELLED',status:'CANCELLED',output:json(output),completedAt:now,version:{increment:1}}});
 if(changed.count!==1)throw new ConflictException('Task changed during compensation');
 await tx.workflowStepExecution.updateMany({where:{organizationId:org,workflowExecutionId:row.id,stepKey:'HUMAN_TASK'},data:{status:'CANCELLED',output:json(output),completedAt:now}});
 await tx.auditEvent.create({data:{organizationId:org,actorType:'SYSTEM',actorId:'e24-dag-compensation',action:'TASK_CHANGED',objectType:'WorkflowExecution',objectId:row.id,correlationId,
  before:{status:row.currentStep,version:row.version},after:json({status:'CANCELLED',version:row.version+1,reason,cancelledByCompensation:true})}});
 return{taskId,outcome:'CANCELLED' as const};
}
async function updateTask(tx:Prisma.TransactionClient,actor:VerifiedIdentity,row:WorkflowExecution,next:TaskState,input:TaskInput,output:unknown){
 const terminal=['DONE','CANCELLED'].includes(next),now=new Date();
 const changed=await tx.workflowExecution.updateMany({where:{id:row.id,organizationId:actor.organizationId,workflowType:WORK_TYPE,version:row.version},data:{currentStep:next,status:status(next),input:json({...input,...offline}),output:json(output),completedAt:terminal?now:null,version:{increment:1}}});
 if(changed.count!==1)throw new ConflictException('Task changed');
 const step=await tx.workflowStepExecution.updateMany({where:{organizationId:actor.organizationId,workflowExecutionId:row.id,stepKey:'HUMAN_TASK'},data:{status:stepStatus(next),output:json(output),completedAt:terminal?now:null}});
 if(step.count!==1)throw new ConflictException('Canonical task step missing');
 await audit(tx,actor,'TASK_CHANGED','WorkflowExecution',row.id,{status:next,version:row.version+1,assignee:input.assignee,review:output},{status:row.currentStep,version:row.version});
 return view(await findTask(tx,actor.organizationId,row.id));
}
// Close-out Z4b: move the planning week on the canonical task, preserving its original deadline and history.
export async function sweepWorkRollover(db:PrismaService,org:string,now:Date){
 const week=workWeek(now);
 return withMarketingTenant(db,org,async tx=>{
  await lock(tx,org,'task-graph');
  const candidates=await tx.workflowExecution.findMany({
   where:{organizationId:org,workflowType:WORK_TYPE,currentStep:{in:rolloverTaskStates},
    input:{path:['rollover','automatic'],equals:true}},
   orderBy:{id:'asc'},take:500,select:{id:true,input:true,version:true},
  });
  const due=candidates.filter(task=>{
   const planned=taskInput(task.input).rollover;
   return planned?.automatic===true&&typeof planned.week==='string'&&planned.week<week;
  }).slice(0,25);
  for(const task of due){
   const input=taskInput(task.input);
   const changed=await tx.workflowExecution.updateMany({
    where:{id:task.id,organizationId:org,version:task.version},
    data:{input:json({...input,rollover:{week,automatic:true}}),version:{increment:1}},
   });
   if(changed.count!==1)throw new ConflictException('Work changed during rollover');
   await tx.auditEvent.create({data:{
    organizationId:org,actorType:'SYSTEM',actorId:'work-week-rollover',action:'X1_TASK_ROLLED_OVER',
    objectType:'WorkflowExecution',objectId:task.id,correlationId:task.id,
    before:{week:input.rollover!.week,version:task.version},after:{week,version:task.version+1,dueAt:input.dueAt,...offline},
   }});
  }
  return {rolledOver:due.length,...offline};
 });
}
export class X1WorkOperations{
 constructor(private readonly db:PrismaService){}
 async home(actor:VerifiedIdentity){
  const org=actor.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,actor,'tasks:view');
   const rows=await queryTasks(tx,org),tasks=rows.slice(0,500).map(r=>view(r)),manager=holdsFine(actor,'tasks:manage');
   const catalog=await tx.workServiceCatalog.findMany({where:{organizationId:org,...(manager?{}:{enabled:true})},take:100,orderBy:{name:'asc'}});
   const requests=await tx.marketingWorkRequest.findMany({where:{organizationId:org,...(manager?{}:{requestedBy:actor.userId})},orderBy:{updatedAt:'desc'},take:200});
   const caps=await tx.marketingWorkCapacity.findMany({where:{organizationId:org},take:500});
   const minutes=new Map<string,number>();
   for(const t of tasks.filter(t=>active(t.status)))minutes.set(t.assignee,(minutes.get(t.assignee)??0)+t.estimateMinutes);
   const workforce=[...new Set([...minutes.keys(),...caps.map(c=>c.userId)])].map(id=>({assignee:id,...capacity(minutes.get(id)??0,caps.find(c=>c.userId===id)?.weeklyMinutes??null)}));
   const users=manager?await tx.user.findMany({where:{organizationId:org,disabledAt:null},select:{id:true,name:true,role:true},take:500,orderBy:{name:'asc'}}):[];
   // Signed graph gates remain in their original DAG/Approval owner. Read-only references, never duplicate tasks.
   const gates=await tx.workflowStepExecution.findMany({where:{organizationId:org,status:'WAITING_APPROVAL',workflow:{workflowType:'BLUEPRINT_OFFLINE_DAG',organizationId:org}},select:{id:true,workflowExecutionId:true,stepKey:true,input:true,output:true},take:100});
   return{tasks,catalog,requests,capacity:workforce,users,workflowGates:gates.map(g=>({id:g.id,workflowExecutionId:g.workflowExecutionId,stepKey:g.stepKey,assignedReviewerUserId:(g.output as {assignmentPin?:{reviewerUserId?:string}}|null)?.assignmentPin?.reviewerUserId??null})),truncated:rows.length>500,...offline};
  });
 }
 async catalog(actor:VerifiedIdentity,raw:unknown){
  return withMarketingTenant(this.db,actor.organizationId,tx=>saveServiceCatalogIn(tx,actor,raw));
 }
 async request(actor:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['serviceId','title','details'],['attachmentIds','notBefore','dueBy']),org=actor.organizationId;
  const window=requestWindow(b.notBefore,b.dueBy);
  // Close-out round 2 (E32): files staged by this requester through the multimodal intake travel with the request.
  const attachmentIds=b.attachmentIds===undefined?[]:list(b.attachmentIds,identifier,BRIEF_LIMITS.files);
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'tasks:view');const service=await tx.workServiceCatalog.findFirst({where:{organizationId:org,id:identifier(b.serviceId),enabled:true}});if(!service)throw new NotFoundException('Service not found');
   const details=exact(b.details,service.requiredFields as string[]);const data=Object.fromEntries(Object.entries(details).map(([k,v])=>[k,str(v,2000)]));
   // Close-out Y3: duplicate intake is serialized per requester and service.
   const title=str(b.title,160);
   await lock(tx,org,'y3-request:'+actor.userId+':'+service.id);
   const duplicate=await tx.marketingWorkRequest.findFirst({where:{organizationId:org,requestedBy:actor.userId,
    serviceId:service.id,title:{equals:title,mode:'insensitive'},createdAt:{gte:new Date(Date.now()-86400000)},
    status:{in:['NEW','TRIAGED','DELIVERY_ACCEPTED']}}});
   if(duplicate)throw new ConflictException('Similar request already exists within the last 24 hours');

   const row=await tx.marketingWorkRequest.create({data:{organizationId:org,serviceId:service.id,title,details:json(data),requestedBy:actor.userId,...window}});
   if(attachmentIds.length){
    const linked=await tx.workRequestAttachment.updateMany({where:{organizationId:org,id:{in:attachmentIds},uploadedBy:actor.userId,requestId:null,
     createdAt:{gte:new Date(Date.now()-86400000)}},data:{requestId:row.id}});
    if(linked.count!==new Set(attachmentIds).size)throw new ConflictException('Attach only your own files staged in the last 24 hours, once');
   }
   await audit(tx,actor,'REQUEST_RAISED','MarketingWorkRequest',row.id,{serviceId:service.id,title:row.title,attachments:attachmentIds.length,notBefore:window.notBefore?.toISOString()??null,dueBy:window.dueBy?.toISOString()??null});return{...row,attachments:attachmentIds.length,...offline};
  });
 }
 /**
  * Close-out round 2 (E32): multimodal brief intake. Stages up to five files (documents, text, images), stores them
  * encrypted, extracts document text and image facts, and proposes the service's required fields from labelled lines,
  * with the source of each value. The requester reviews the proposal and raises the request with it. No model reads the files.
  */
 async intake(actor:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['serviceId','files'],['text']),org=actor.organizationId;
  const files=parseBriefFiles(b.files);
  const note=b.text===undefined?null:str(b.text,BRIEF_LIMITS.textChars,1);
  const service=await withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'tasks:view');
   const s=await tx.workServiceCatalog.findFirst({where:{organizationId:org,id:identifier(b.serviceId),enabled:true}});if(!s)throw new NotFoundException('Service not found');return s;});
  const prepared=[] as {id:string;name:string;mime:string;kind:string;size:number;digest:string;storageKey:string;text:string|null;imageMeta:Record<string,unknown>|null}[];
  for(const f of files){
   let text:string|null=null,imageMeta:Record<string,unknown>|null=null;
   if(f.kind==='DOCUMENT')text=(await extractDocumentText(f.bytes,f.mime)).text.slice(0,BRIEF_LIMITS.textChars);
   else if(f.kind==='TEXT')text=f.bytes.toString('utf8').slice(0,BRIEF_LIMITS.textChars);
   else{
    const sharp=(await import('sharp')).default;
    const meta=await sharp(f.bytes,{limitInputPixels:40_000_000}).metadata();
    const thumb=await sharp(f.bytes,{limitInputPixels:40_000_000}).resize(8,8,{fit:'fill'}).removeAlpha().raw().toBuffer();
    imageMeta={width:meta.width??null,height:meta.height??null,format:meta.format??null,palette:paletteOf(thumb,3),ocr:false};
   }
   const id=randomUUID();
   prepared.push({id,name:f.name,mime:f.mime,kind:f.kind,size:f.bytes.length,digest:'sha256:'+createHash('sha256').update(f.bytes).digest('hex'),
    storageKey:await storeEncrypted(org,id,f.mime,f.bytes),text,imageMeta});
  }
  await withMarketingTenant(this.db,org,async tx=>{
   for(const p of prepared)await tx.workRequestAttachment.create({data:{id:p.id,organizationId:org,uploadedBy:actor.userId,name:p.name,mime:p.mime,kind:p.kind,size:p.size,
    digest:p.digest,storageKey:p.storageKey,extractedText:p.text,...(p.imageMeta?{imageMeta:json(p.imageMeta)}:{})}});
   await audit(tx,actor,'BRIEF_FILES_STAGED','WorkServiceCatalog',service.id,{files:prepared.map(p=>({id:p.id,kind:p.kind,digest:p.digest}))});
  });
  const sources=[...(note?[{source:'Typed brief',text:note}]:[]),...prepared.filter(p=>p.text).map(p=>({source:p.name,text:p.text!}))];
  return{serviceId:service.id,requiredFields:service.requiredFields as string[],...extractBriefFields(sources,service.requiredFields as string[]),
   attachments:prepared.map(p=>({id:p.id,name:p.name,kind:p.kind,size:p.size,digest:p.digest,textChars:p.text?.length??0,imageMeta:p.imageMeta})),
   ocrUsed:false as const,...offline};
 }
 async triage(actor:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','task']),org=actor.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'tasks:manage');await lock(tx,org,'request:'+identifier(id));
   const r=await tx.marketingWorkRequest.findFirst({where:{organizationId:org,id:identifier(id)}});if(!r)throw new NotFoundException('Request not found');assertVersion(r,b.expectedVersion);if(r.status!=='NEW')throw new ConflictException('Request already triaged');
   const service=await tx.workServiceCatalog.findFirst({where:{organizationId:org,id:r.serviceId,enabled:true}});if(!service)throw new ConflictException('Service is disabled');
   const task=await createStandaloneTask(tx,actor,b.task,{policy:parsePolicy(service.policy),requestId:r.id,serviceId:service.id});
   await tx.marketingWorkRequest.update({where:{id:r.id},data:{status:'TRIAGED',taskId:task.id,version:{increment:1}}});
   await audit(tx,actor,'REQUEST_TRIAGED','MarketingWorkRequest',r.id,{taskId:task.id});return task;
  });
 }
 async create(actor:VerifiedIdentity,raw:unknown){return withMarketingTenant(this.db,actor.organizationId,async tx=>{await authorize(tx,actor,'tasks:manage');return createStandaloneTask(tx,actor,raw);});}
 async edit(actor:VerifiedIdentity,id:unknown,raw:unknown){
  // Close-out Z4b
  const b=exact(raw,['expectedVersion'],['assignee','dependencies','watchers','estimateMinutes','checklistDone','rollover']);
  const org=actor.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'tasks:manage');await lock(tx,org,'task-graph');const row=await findTask(tx,org,id);assertVersion(row,b.expectedVersion);
   if(!['TODO','IN_PROGRESS','BLOCKED'].includes(row.currentStep))throw new ConflictException('Task immutable during/after review');
   const input=taskInput(row.input);
   if(b.assignee!==undefined){input.assignee=identifier(b.assignee);if(!canonicalAgent(input.assignee))await user(tx,org,input.assignee);}
   if(b.dependencies!==undefined){input.dependencies=ids(b.dependencies);assertDependencies(row.id,input.dependencies,await graph(tx,org));}
   if(b.watchers!==undefined){input.watchers=ids(b.watchers);for(const w of input.watchers)await user(tx,org,w);}
   if(b.estimateMinutes!==undefined)input.estimateMinutes=integer(b.estimateMinutes,15,24000);
   if(b.checklistDone!==undefined){const done=list(b.checklistDone,x=>{if(typeof x!=='boolean')throw new BadRequestException('Checklist boolean required');return x;},30);if(done.length!==input.checklist.length)throw new BadRequestException('Checklist length changed');input.checklist=input.checklist.map((c,i)=>({...c,done:done[i]!}));}
   if(b.rollover!==undefined){
    const plan=exact(b.rollover,['week','automatic','reason']);
    if(typeof plan.automatic!=='boolean')throw new BadRequestException('Choose whether to carry work forward automatically');
    const reason=str(plan.reason,300,3);
    const previous=input.rollover??null;
    input.rollover={week:planningWeek(plan.week,new Date()),automatic:plan.automatic};
    return updateTask(tx,actor,row,row.currentStep as TaskState,input,{reason,previous,rollover:input.rollover,...offline});
   }
   return updateTask(tx,actor,row,row.currentStep as TaskState,input,{reason:'Work details updated',...offline});
  });
 }
 async transition(actor:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','to','reason'],['rating']),org=actor.organizationId,to=choice(b.to,taskStates),reason=str(b.reason,2000,0);
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'tasks:manage');await lock(tx,org,'task-graph');const row=await findTask(tx,org,id);assertVersion(row,b.expectedVersion);assertTransition(row.currentStep,to,reason);
   const input=taskInput(row.input);
   if(['IN_PROGRESS','IN_REVIEW'].includes(to)&&input.dependencies.length){const deps=await tx.workflowExecution.findMany({where:{organizationId:org,id:{in:input.dependencies},workflowType:WORK_TYPE,currentStep:'DONE'},select:{id:true}});if(deps.length!==input.dependencies.length)throw new ConflictException('Dependencies are not completed');}
   if(to==='IN_REVIEW'){
    if(input.checklist.some(x=>!x.done)||reason.length<3)throw new BadRequestException('Complete checklist and supply acceptance evidence');
    if(input.agency)input.agency.rating=integer(b.rating,1,5);else if(b.rating!==undefined)throw new BadRequestException('Agency rating not applicable');
    const digest=hash([row.id,row.version+1,input,reason]),a=await (await import('./approval.service.js')).createGovernedApproval(tx,{organizationId:org,objectType:'MarketingWorkTask',objectId:row.id,scopeDigest:digest,requestedBy:actor.userId,requiredAuthority:'TASK_REVIEW',riskLevel:'R2',scope:{version:row.version+1,assignee:input.assignee}});
    return updateTask(tx,actor,row,to,input,{approvalId:a.id,digest,evidence:reason,submittedBy:actor.userId,...offline});
   }
   if(b.rating!==undefined)throw new BadRequestException('Rating only at review');
   return updateTask(tx,actor,row,to,input,{reason,...offline});
  });
 }
 async decide(actor:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','decision','rationale']),org=actor.organizationId,decision=choice(b.decision,['APPROVED','REJECTED'] as const),rationale=str(b.rationale,2000,0);
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'tasks:manage');await lock(tx,org,'task-graph');const row=await findTask(tx,org,id);assertVersion(row,b.expectedVersion);if(row.currentStep!=='IN_REVIEW')throw new ConflictException('Task not awaiting review');
   const input=taskInput(row.input),o=row.output as {approvalId:string;digest:string;evidence:string;submittedBy:string};
   if(!o?.approvalId||o.digest!==hash([row.id,row.version,input,o.evidence])||actor.userId===input.assignee||actor.userId===input.requestedBy)throw new ForbiddenException('Independent task reviewer required');
   const a=await (await import('./approval.service.js')).decideGovernedApproval(tx,{organizationId:org,approvalId:o.approvalId,objectType:'MarketingWorkTask',objectId:row.id,scopeDigest:o.digest,deciderUserId:actor.userId,decision,rationale});
   return updateTask(tx,actor,row,decision==='APPROVED'?'DONE':'IN_PROGRESS',input,{approvalId:a.id,decision,rationale,evidence:o.evidence,...offline});
  });
 }
 async setCapacity(actor:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['userId','weeklyMinutes','expectedVersion']),org=actor.organizationId,id=identifier(b.userId),weeklyMinutes=integer(b.weeklyMinutes,0,10080);
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'tasks:manage');await user(tx,org,id);await lock(tx,org,'capacity:'+id);const old=await tx.marketingWorkCapacity.findUnique({where:{organizationId_userId:{organizationId:org,userId:id}}});if((old?.version??0)!==integer(b.expectedVersion,0))throw new ConflictException('Capacity version changed');
   const row=old?await tx.marketingWorkCapacity.update({where:{id:old.id},data:{weeklyMinutes,version:{increment:1}}}):await tx.marketingWorkCapacity.create({data:{organizationId:org,userId:id,weeklyMinutes}});
   await audit(tx,actor,'CAPACITY_SAVED','MarketingWorkCapacity',row.id,{userId:id,weeklyMinutes,version:row.version});return{...row,...offline};
  });
 }
 async weekly(actor:VerifiedIdentity){
  const org=actor.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,actor,'tasks:view');
   const week=workWeek(new Date());
   const tasks=(await queryTasks(tx,org)).slice(0,500).map(r=>view(r)).filter(t=>!t.rollover||t.rollover.week<=week);
   const now=new Date(),from=now.toISOString().slice(0,10),to=new Date(now.getTime()+6*86400000).toISOString().slice(0,10);
   const calendarMoments=searchObservances({from,to,countries:[],industries:[],limit:30}).occurrences.map(o=>({name:o.name,date:o.startDate}));
   // Budget/KPI evidence is not disclosed to a tasks-only caller.
   const budgetLines:{id:string;title:string;varianceMinor:number}[]=[],kpis:{id:string;name:string;state:string}[]=[];
   if(holdsFine(actor,'budget:view')){
    const lines=await tx.marketingPlanLine.findMany({where:{organizationId:org,status:'APPROVED'},take:200});
    const purchases=await tx.marketingPurchase.findMany({where:{organizationId:org,planLineId:{in:lines.map(l=>l.id)},status:{in:['APPROVED','PO_RECORDED','DELIVERED','INVOICED']}}});
    for(const p of lines){const rows=purchases.filter(x=>x.planLineId===p.id);budgetLines.push({id:p.id,title:p.tactic,varianceMinor:budgetMath(p.plannedMinor,rows.reduce((s,x)=>s+x.committedMinor,0),rows.reduce((s,x)=>s+x.actualMinor,0)).varianceMinor});}
    for(const k of await tx.marketingKpiTarget.findMany({where:{organizationId:org,period:from.slice(0,7)},take:200}))kpis.push({id:k.id,name:k.name,state:kpiStatus(k.direction,k.target,k.actual)});
   }
   return proposeWeeklyPlan({tasks,calendarMoments,budgetLines,kpis});
  });
 }
}

// Close-out Y2: existing service catalog owner accepts atomic kit changes.
export async function saveServiceCatalogIn(tx:Prisma.TransactionClient,actor:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['name','policy','requiredFields','defaultAssigneeRole','enabled','expectedVersion'],['id']),org=actor.organizationId;
  const name=str(b.name,120),policy=parsePolicy(b.policy),requiredFields=list(b.requiredFields,x=>str(x,60),12),defaultAssigneeRole=str(b.defaultAssigneeRole,80);
  if(new Set(requiredFields).size!==requiredFields.length||requiredFields.some(k=>! /^[A-Za-z][A-Za-z0-9_-]{0,59}$/.test(k)||['organizationId','__proto__','constructor','prototype'].includes(k))||typeof b.enabled!=='boolean')throw new BadRequestException('Invalid service catalog fields');
  const enabled=b.enabled;
  {await authorize(tx,actor,'tasks:manage');await lock(tx,org,'catalog');
   const id=optionalId(b.id),prior=id?await tx.workServiceCatalog.findFirst({where:{organizationId:org,id}}):null;
   if(id&&!prior)throw new NotFoundException('Service not found');
   if((prior?.version??0)!==integer(b.expectedVersion,0))throw new ConflictException('Service version changed');
   // Close-out Z5b: a catalog entry can be retired after its assignee role becomes vacant.
   if((enabled||!prior||prior.defaultAssigneeRole!==defaultAssigneeRole)
    &&!await tx.user.findFirst({where:{organizationId:org,role:defaultAssigneeRole,disabledAt:null},select:{id:true}}))
    throw new BadRequestException('Default role has no active tenant member');
   const data={name,policy:json(policy),requiredFields:json(requiredFields),defaultAssigneeRole,enabled};
   const duplicate=await tx.workServiceCatalog.findFirst({where:{organizationId:org,name,...(prior?{id:{not:prior.id}}:{})}});if(duplicate)throw new ConflictException('Service name already used');
   const row=prior?await tx.workServiceCatalog.update({where:{id:prior.id},data:{...data,version:{increment:1}}}):await tx.workServiceCatalog.create({data:{organizationId:org,...data}});
   await audit(tx,actor,'SERVICE_SAVED','WorkServiceCatalog',row.id,{name,version:row.version,enabled});return{...row,...offline};
  }
}
