import {BadRequestException,ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import {Prisma,type RecurringWorkRule} from '@prisma/client';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {audit,authorize,lock,exact,str,choice,identifier,integer,assertVersion,json,hash,offline,user,
 WORK_TYPE,taskInput,parsePolicy,record} from './x1-work-planning-domain.js';
import {createStandaloneTask} from './x1-work-operations.js';
import {holdsFine} from './effective-permissions.js';
import {occurrenceDates,recurrenceInput} from './y3-work-finance-domain.js';
const serial={isolationLevel:Prisma.TransactionIsolationLevel.Serializable};

// Close-out Z4: manual and scheduled runs share the same task owner and receipts.
async function generateOccurrences(
 tx:Prisma.TransactionClient,actor:VerifiedIdentity,rule:RecurringWorkRule,now:Date,limit:number,trigger:'MANUAL'|'CADENCE',
){
 const org=actor.organizationId;
 const frequency=choice(rule.frequency,['DAILY','WEEKLY','MONTHLY'] as const);
 const schedule=occurrenceDates(rule.firstAt,rule.endAt,frequency,rule.endAt);
 const due=schedule.filter(instant=>Date.parse(instant)<=now.getTime());
 const commands=due.map(instant=>({instant,id:'y3-work-'+hash([org,rule.id,instant])}));
 const receipts=new Map((await tx.commandReceipt.findMany({
  where:{organizationId:org,commandId:{in:commands.map(command=>command.id)}}
 })).map(receipt=>[receipt.commandId,receipt]));
 const taskIds:string[]=[];
 let created=0;
 for(const command of commands){
  const prior=receipts.get(command.id);
  if(prior){
   const response=record(prior.response);
   if(prior.commandType!=='Y3_RECURRING_TASK'||prior.correlationId!==rule.id||
      response.instant!==command.instant||typeof response.taskId!=='string')
    throw new ConflictException('Invalid recurring occurrence receipt');
   taskIds.push(response.taskId);
   continue;
  }
  if(created>=limit)break;
  const task=await createStandaloneTask(tx,actor,rule.task,{slaStart:new Date(command.instant)});
  await tx.commandReceipt.create({data:{
   organizationId:org,commandId:command.id,commandType:'Y3_RECURRING_TASK',
   correlationId:rule.id,status:'COMPLETED',response:json({taskId:task.id,instant:command.instant,ruleVersion:rule.version})
  }});
  taskIds.push(task.id);
  created++;
 }
 const next=schedule[taskIds.length];
 const nextRunAt=next===undefined?null:new Date(next);
 const advanced=(rule.nextRunAt?.getTime()??null)!==(nextRunAt?.getTime()??null);
 if(advanced){
  await tx.recurringWorkRule.update({where:{organizationId_id:{organizationId:org,id:rule.id}},data:{nextRunAt}});
 }
 if(created||advanced){
  await audit(tx,actor,'Y3_OCCURRENCES_CREATED','RecurringWorkRule',rule.id,{
   created,taskIds,trigger,nextRunAt:nextRunAt?.toISOString()??null
  });
 }
 return {taskIds,created,remaining:due.length-taskIds.length,...offline};
}

export async function sweepRecurringWork(
 db:PrismaService,org:string,now:Date,onError:(id:string,error:unknown)=>void,
){
 const candidates=await withMarketingTenant(db,org,tx=>tx.recurringWorkRule.findMany({
  where:{organizationId:org,enabled:true,nextRunAt:{lte:now}},select:{id:true},
  orderBy:[{nextRunAt:'asc'},{id:'asc'}],take:100
 }));
 for(const {id} of candidates){
  try{
   await withMarketingTenant(db,org,async tx=>{
    await lock(tx,org,'y3-recurring');
    const rule=await tx.recurringWorkRule.findFirst({where:{organizationId:org,id,enabled:true,nextRunAt:{lte:now}}});
    if(!rule)return;
    const owner=await tx.user.findFirst({
     where:{organizationId:org,id:rule.createdBy,disabledAt:null},
     select:{id:true,role:true,email:true,oidcSubject:true}
    });
    if(!owner?.oidcSubject)throw new ForbiddenException('Active recurring rule owner required');
    const actor={organizationId:org,userId:owner.id,role:owner.role,email:owner.email,subject:owner.oidcSubject};
    await authorize(tx,actor,'tasks:manage');
    await generateOccurrences(tx,actor,rule,now,5,'CADENCE');
   },serial);
  }catch(error){onError(id,error);}
 }
}

export class Y3WorkOperations{
 constructor(private readonly db:PrismaService){}
 async list(a:VerifiedIdentity){
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'tasks:view');
   const manage=holdsFine(a,'tasks:manage');
   const rules=manage?await tx.recurringWorkRule.findMany({where:{organizationId:org},take:100,orderBy:{createdAt:'desc'}}):[];
   const requests=await tx.marketingWorkRequest.findMany({where:{organizationId:org,...(manage?{}:{requestedBy:a.userId})},take:100});
   const tasks=await tx.workflowExecution.findMany({where:{organizationId:org,workflowType:WORK_TYPE},take:501});
   if(tasks.length>500)throw new ConflictException('Task inventory exceeds bounded projection');
   const users=manage?await tx.user.findMany({where:{organizationId:org,disabledAt:null},select:{id:true,name:true},take:500}):[];
   const lineage=requests.map(r=>({...r,tasks:tasks.filter(t=>taskInput(t.input).requestId===r.id)
    .map(t=>({id:t.id,title:taskInput(t.input).title,status:t.currentStep,version:t.version}))}));
   const gates=manage&&holdsFine(a,'approvals:decide')?await tx.workflowStepExecution.findMany({where:{organizationId:org,status:'WAITING_APPROVAL',
    workflow:{workflowType:'BLUEPRINT_OFFLINE_DAG',organizationId:org,status:'WAITING_APPROVAL'}},
    select:{id:true,stepKey:true,workflowExecutionId:true,output:true,workflow:{select:{version:true}}},take:100}):[];
   return {rules,requests:lineage,users,gates:gates.flatMap(g=>{
    const o=g.output as {approvalId?:string;assignmentPin?:{reviewerUserId?:string}}|null;
    return o?.approvalId&&o.assignmentPin?.reviewerUserId?[{id:g.id,workflowId:g.workflowExecutionId,
     stepKey:g.stepKey,version:g.workflow.version,approvalId:o.approvalId,reviewerUserId:o.assignmentPin.reviewerUserId}]:[];
   }),...offline};
  });
 }
 async saveRule(a:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['rule'],['id']),input=recurrenceInput(b.rule),org=a.organizationId;
  const task=exact(input.task,['title','description','assignee','estimateMinutes','priority'],['campaignId']);
  const assignee=identifier(task.assignee),campaignId=task.campaignId===undefined?null:identifier(task.campaignId);
  const normalized={title:str(task.title,160),description:str(task.description,3000),type:'STANDARD',
   priority:choice(task.priority,['LOW','NORMAL','HIGH','URGENT'] as const),assignee,
   estimateMinutes:integer(task.estimateMinutes,15,24000),campaignId};
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'tasks:manage');
   await lock(tx,org,'y3-recurring');
   await user(tx,org,assignee);
   if(campaignId&&!await tx.campaign.findFirst({where:{organizationId:org,id:campaignId}}))
    throw new BadRequestException('Unknown tenant campaign');
   const prior=b.id?await tx.recurringWorkRule.findFirst({where:{organizationId:org,id:identifier(b.id)}}):null;
   if(b.id&&!prior)throw new NotFoundException('Recurring rule not found');
   if((prior?.version??0)!==input.expectedVersion)throw new ConflictException('Rule version changed');
   if(prior){
    if(prior.createdBy!==a.userId)throw new ForbiddenException('Rule owner required');
    if(await tx.commandReceipt.findFirst({where:{organizationId:org,commandType:'Y3_RECURRING_TASK',correlationId:prior.id}}))
     throw new ConflictException('Generated rule is immutable; disable it and create a replacement');
   }
   const data={title:input.title,frequency:input.frequency,firstAt:input.firstAt,endAt:input.endAt,
    task:json(normalized),nextRunAt:input.firstAt};
   const row=prior?await tx.recurringWorkRule.update({where:{id:prior.id},data:{...data,version:{increment:1}}}):
    await tx.recurringWorkRule.create({data:{organizationId:org,createdBy:a.userId,...data}});
   await audit(tx,a,'Y3_RULE_SAVED','RecurringWorkRule',row.id,{version:row.version});
   return {...row,...offline};
  },serial);
 }
 async generate(a:VerifiedIdentity,id:string,raw:unknown){
  const b=exact(raw,['expectedVersion','action']),org=a.organizationId;
  const action=choice(b.action,['GENERATE_DUE','DISABLE'] as const);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'tasks:manage');
   await lock(tx,org,'y3-recurring');
   const rule=await tx.recurringWorkRule.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!rule)throw new NotFoundException('Recurring rule not found');
   assertVersion(rule,b.expectedVersion);
   if(rule.createdBy!==a.userId)throw new ForbiddenException('Rule owner required');
   if(action==='DISABLE'){
    const row=await tx.recurringWorkRule.update({where:{id},data:{enabled:false,nextRunAt:null,version:{increment:1}}});
    await audit(tx,a,'Y3_RULE_DISABLED','RecurringWorkRule',id,{version:row.version});
    return {...row,...offline};
   }
   if(!rule.enabled)throw new ConflictException('Recurring rule disabled');
   return generateOccurrences(tx,a,rule,new Date(),20,'MANUAL');
  },serial);
 }
 async requestAction(a:VerifiedIdentity,id:string,raw:unknown){
  const b=exact(raw,['expectedVersion','action','reason'],['task']),org=a.organizationId;
  const action=choice(b.action,['ADD_TASK','ACCEPT','REJECT','RESTART'] as const);
  const reason=str(b.reason,2000,3);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,action==='ADD_TASK'?'tasks:manage':'tasks:view');
   await lock(tx,org,'request:'+identifier(id));
   const row=await tx.marketingWorkRequest.findFirst({where:{organizationId:org,id}});
   if(!row)throw new NotFoundException('Request not found');
   assertVersion(row,b.expectedVersion);
   if(action==='ADD_TASK'){
    if(row.status!=='TRIAGED')throw new ConflictException('Triaged request required');
    const service=await tx.workServiceCatalog.findFirst({where:{organizationId:org,id:row.serviceId,enabled:true}});
    if(!service)throw new ConflictException('Service not available');
    const task=await createStandaloneTask(tx,a,b.task,{policy:parsePolicy(service.policy),requestId:row.id,serviceId:service.id});
    await tx.marketingWorkRequest.update({where:{id},data:{version:{increment:1}}});
    await audit(tx,a,'Y3_REQUEST_TASK_ADDED','MarketingWorkRequest',id,{taskId:task.id,reason});
    return {task,...offline};
   }
   if(row.requestedBy!==a.userId)throw new ForbiddenException('Only requester may accept, reject or restart delivery');
   if(action==='RESTART'){
    if(row.status!=='DELIVERY_REJECTED')throw new ConflictException('Rejected delivery required');
    const next=await tx.marketingWorkRequest.update({where:{id},data:{status:'NEW',version:{increment:1}}});
    await audit(tx,a,'Y3_REQUEST_RESTARTED','MarketingWorkRequest',id,{reason,previousTaskId:row.taskId});
    return {...next,...offline};
   }
   if(row.status!=='TRIAGED')throw new ConflictException('Triaged request required');
   const linked=await tx.workflowExecution.findMany({where:{organizationId:org,workflowType:WORK_TYPE,
    input:{path:['requestId'],equals:id}},take:501});
   if(linked.length>500)throw new ConflictException('Task inventory exceeds bounded projection');
   // A rejection records exactly which tasks belonged to that delivery. Keep them in the request history.
   const rejections=await tx.auditEvent.findMany({where:{organizationId:org,objectType:'MarketingWorkRequest',objectId:id,
    action:'X1_Y3_REQUEST_DELIVERY',after:{path:['data','status'],equals:'DELIVERY_REJECTED'}},select:{after:true},take:501});
   if(rejections.length>500)throw new ConflictException('Delivery history exceeds bounded projection');
   const previousTaskIds=new Set<string>();
   for(const event of rejections){
    const ids=(event.after as {data?:{taskIds?:unknown}}|null)?.data?.taskIds;
    if(!Array.isArray(ids)||ids.some(taskId=>typeof taskId!=='string'))
     throw new ConflictException('Invalid prior delivery evidence');
    for(const taskId of ids)previousTaskIds.add(taskId);
   }
   const tasks=linked.filter(task=>!previousTaskIds.has(task.id));
   if(!tasks.some(t=>t.id===row.taskId)||tasks.some(t=>!['DONE','CANCELLED'].includes(t.currentStep))||
      !tasks.some(t=>t.currentStep==='DONE'))throw new ConflictException('All current work must be terminal with delivery evidence');
   const status=action==='ACCEPT'?'DELIVERY_ACCEPTED':'DELIVERY_REJECTED';
   const updated=await tx.marketingWorkRequest.update({where:{id},data:{status,version:{increment:1}}});
   await audit(tx,a,'Y3_REQUEST_DELIVERY','MarketingWorkRequest',id,{status,reason,taskIds:tasks.map(t=>t.id)});
   return {...updated,...offline};
  },serial);
 }
}
