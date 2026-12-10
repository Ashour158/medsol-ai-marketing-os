import {Prisma} from '@prisma/client';
import type {PermissionId} from '@medsol/contracts';
import {currencyMinorDigits} from '@medsol/contracts';
import {WORK_TYPE,budgetMath,taskInput} from './x1-work-planning-domain.js';

/**
 * Close-out K8: operating-cadence signals of the department-operations engines (X1–X6).
 * Same contract as the K6/K7 signals in agent-cadence.ts: computed in the caller's tenant
 * transaction, advisory, no writes and no external calls. Signals with `userIds` go only to
 * those people (e.g. the task assignee); the rest go to holders of `permission`.
 */
export type OperationsSection='work'|'budget'|'events-field'|'rights'|'service';
export interface OperationsSignal{
 type:string|null;section:OperationsSection;permission:PermissionId;userIds?:string[];
 excludeUserIds?:string[];
 severity:'INFO'|'ACTION'|'WARNING'|'CRITICAL';
 title:string;detail:string;link:string;sourceType:string;sourceId:string;dedupeKey:string;hookId:string;
}
export const OPERATIONS_SECTIONS:Record<OperationsSection,string>={
 work:'Your tasks','budget':'Budget','events-field':'Events and field','rights':'Rights and creators','service':'Support and leads',
};
/** Owning advisory hooks (declared by X1–X6 in their *_AGENT_HOOKS), shown in the AI workforce view. */
export const OPERATIONS_HOOKS={
 tasks:'x1-weekly-plan-proposal',budget:'x1-budget-variance-watch',eventFollowUp:'x2-event-roi-review',eventReadiness:'x2-event-plan-checklist',
 material:'x2-material-expiry-watch',engagement:'x2-engagement-compliance-check',rights:'x3-rights-expiry-watch',creator:'x2-creator-vetting',
 support:'x4-support-triage-suggestion',lead:'x6-lead-review',
} as const;
const H=OPERATIONS_HOOKS;
const DAY=86400000;
const iso=(d:Date)=>d.toISOString().slice(0,10);
const OPEN_TASK=new Set(['TODO','IN_PROGRESS','BLOCKED']);
const OPEN_LEAD=new Set(['INQUIRY','MQL','SAL','SQL','OPPORTUNITY']);
const OPEN_TICKET=new Set(['OPEN','IN_PROGRESS']);

/** Budget alert level for one plan line: 90 % of plan forecast is a warning, over plan is critical. */
export function budgetLevel(plannedMinor:number,committedMinor:number,actualMinor:number):'OK'|'WARNING'|'CRITICAL'{
 if(plannedMinor<=0)return committedMinor>0||actualMinor>0?'CRITICAL':'OK';
 const m=budgetMath(plannedMinor,committedMinor,actualMinor);
 const used=Math.max(m.forecastMinor,committedMinor);
 return used>plannedMinor?'CRITICAL':used>=plannedMinor*0.9?'WARNING':'OK';
}
/** Days until a date (negative when past), whole days, for human labels. */
export function daysUntil(at:Date,now:Date){return Math.ceil((at.getTime()-now.getTime())/DAY);}
export function expiryLabel(at:Date,now:Date){
 const d=daysUntil(at,now);
 return d<0?'expired '+iso(at):d===0?'expires today':'expires in '+d+' day'+(d===1?'':'s')+' ('+iso(at)+')';
}
// ISO 4217 exponent per currency (JPY 0, KWD 3); never assume cents.
const money=(minor:number,currency:string)=>{let d=2;try{d=currencyMinorDigits(currency);}catch{}return (minor/10**d).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d})+' '+currency;};

// Close-out Z4b: managers receive a distinct, deduplicated SLA escalation.
function managerEscalation(input:{
 section:OperationsSection;permission:PermissionId;sourceId:string;sourceType:string;link:string;due:Date;owner:string|null;label:string;
}):OperationsSignal{
 const {section,permission,sourceId,sourceType,link,due,owner,label}=input;
 return {
  type:'sla.escalated',section,permission,sourceId,sourceType,link,severity:'WARNING',
  ...(owner?{excludeUserIds:[owner]}:{}),title:label+' SLA breached',
  detail:'The deadline passed on '+iso(due)+'. Review coverage in the owning queue.',
  dedupeKey:'sla.escalated:'+sourceType+':'+sourceId+':'+due.toISOString(),hookId:'z4b-market-sla-escalation',
 };
}

export async function operationsSignals(tx:Prisma.TransactionClient,organizationId:string,now=new Date()):Promise<OperationsSignal[]>{
 const out:OperationsSignal[]=[];
 const org=organizationId;
 // E37: tasks newly assigned (last 7 days), due soon, or overdue — to the assignee only.
 const tasks=await tx.workflowExecution.findMany({where:{organizationId:org,workflowType:WORK_TYPE,currentStep:{in:[...OPEN_TASK]}},
  select:{id:true,currentStep:true,input:true,startedAt:true},take:1000});
 for(const t of tasks){
  const input=taskInput(t.input);
  if(!input?.assignee||!input.dueAt)continue;
  const due=new Date(input.dueAt);
  if(Number.isNaN(due.getTime()))continue;
  const base={section:'work' as const,permission:'tasks:view' as PermissionId,userIds:[input.assignee],link:'/app/tasks',sourceType:'WorkflowExecution',sourceId:t.id};
  if(due<now)out.push({...base,type:'task.overdue',severity:'WARNING',title:'Overdue: '+input.title,
   detail:'Was due '+due.toISOString().slice(0,16).replace('T',' ')+' UTC · '+t.currentStep.toLowerCase().replace(/_/g,' ')+(input.priority?' · '+input.priority.toLowerCase()+' priority':''),
   dedupeKey:'task.overdue:'+t.id+':'+iso(due),hookId:H.tasks});
  else if(t.startedAt.getTime()>=now.getTime()-7*DAY&&t.currentStep==='TODO')out.push({...base,type:'task.assigned',severity:'ACTION',title:'Assigned to you: '+input.title,
   detail:'Due '+iso(due)+(input.priority?' · '+input.priority.toLowerCase()+' priority':''),dedupeKey:'task.assigned:'+t.id+':'+input.assignee,hookId:H.tasks});
  else if(due.getTime()-now.getTime()<=2*DAY)out.push({...base,type:null,severity:'ACTION',title:'Due soon: '+input.title,detail:'Due '+due.toISOString().slice(0,16).replace('T',' ')+' UTC',
   dedupeKey:'task.due_soon:'+t.id,hookId:H.tasks});
  if(due<now)out.push(managerEscalation({...base,permission:'tasks:manage',due,owner:input.assignee,label:'Work task'}));
 }
 const utcDay=new Date(now.toISOString().slice(0,10)+'T00:00:00.000Z');
 for(const request of await tx.marketingWorkRequest.findMany({
  where:{organizationId:org,status:{in:['NEW','TRIAGED']},dueBy:{lt:utcDay}},
  select:{id:true,title:true,dueBy:true,requestedBy:true},
  orderBy:[{dueBy:'desc'},{id:'asc'}],take:200,
 })){
  const deadline=iso(request.dueBy!);
  out.push({type:'request.overdue',section:'work',permission:'tasks:view',severity:'WARNING',
   title:'Request overdue: '+request.title,detail:'Requested by '+deadline,
   link:'/app/tasks?section=requests',sourceType:'MarketingWorkRequest',sourceId:request.id,
   dedupeKey:'request.overdue:'+request.id+':'+deadline,userIds:[request.requestedBy],hookId:H.tasks});
 }
 // E38 / WF56: plan lines whose committed or forecast spend reaches 90 % of plan.
 const lines=await tx.marketingPlanLine.findMany({where:{organizationId:org,status:{in:['APPROVED','ACTIVE']}},
  select:{id:true,program:true,tactic:true,plannedMinor:true,currency:true,year:true,quarter:true},take:500});
 if(lines.length){
  const purchases=await tx.marketingPurchase.groupBy({by:['planLineId'],where:{organizationId:org,planLineId:{in:lines.map(l=>l.id)},status:{notIn:['DRAFT','REJECTED','CANCELLED']}},
   _sum:{committedMinor:true,actualMinor:true}});
  const spent=new Map(purchases.map(p=>[p.planLineId,{committed:p._sum.committedMinor??0,actual:p._sum.actualMinor??0}]));
  for(const l of lines){
   const s=spent.get(l.id)??{committed:0,actual:0};
   const level=budgetLevel(l.plannedMinor,s.committed,s.actual);
   if(level==='OK')continue;
   out.push({type:'budget.threshold',section:'budget',permission:'budget:view',severity:level,title:(level==='CRITICAL'?'Over plan: ':'90 % of plan used: ')+l.program+' · '+l.tactic,
    detail:'Planned '+money(l.plannedMinor,l.currency)+' · committed '+money(s.committed,l.currency)+' · actual '+money(s.actual,l.currency)+' (Q'+l.quarter+' '+l.year+')',
    link:'/app/budget',sourceType:'MarketingPlanLine',sourceId:l.id,dedupeKey:'budget.threshold:'+l.id+':'+level,hookId:H.budget});
  }
 }
 // E39 / WF49: events that ended in the last 14 days without a recorded outcome.
 for(const e of await tx.marketingEvent.findMany({where:{organizationId:org,status:{notIn:['DRAFT','IN_REVIEW','CANCELLED','REJECTED']},
  endsAt:{gte:new Date(now.getTime()-14*DAY),lt:now},outcome:{equals:Prisma.DbNull}},select:{id:true,title:true,endsAt:true},take:100}))
  out.push({type:'event.follow_up',section:'events-field',permission:'events:view',severity:'ACTION',title:'Record outcome and follow-ups: '+e.title,
   detail:'Ended '+iso(e.endsAt)+'. Record attendance and results, then hand consented contacts to leads.',link:'/app/events',
   sourceType:'MarketingEvent',sourceId:e.id,dedupeKey:'event.follow_up:'+e.id,hookId:H.eventFollowUp});
 // E39: approved events starting within 7 days (brief only).
 for(const e of await tx.marketingEvent.findMany({where:{organizationId:org,status:'APPROVED',startsAt:{gte:now,lte:new Date(now.getTime()+7*DAY)}},
  select:{id:true,title:true,startsAt:true},take:50}))
  out.push({type:null,section:'events-field',permission:'events:view',severity:'INFO',title:'Starting soon: '+e.title,detail:'Starts '+e.startsAt.toISOString().slice(0,16).replace('T',' ')+' UTC',
   link:'/app/events',sourceType:'MarketingEvent',sourceId:e.id,dedupeKey:'event.starting:'+e.id,hookId:H.eventReadiness});
 // E45 / WF45: field material recalls not yet acknowledged by the holder, and stock expiring within 30 days.
 for(const r of await tx.marketingMaterialRecall.findMany({where:{organizationId:org,status:'RECALLED',acknowledgedAt:null},
  select:{id:true,holder:true,quantity:true,reason:true,stockId:true},take:200}))
  out.push({type:'material.recalled',section:'events-field',permission:'field:view',severity:'CRITICAL',title:'Recall not acknowledged: '+r.quantity+' held by '+r.holder,
   detail:r.reason,link:'/app/field',sourceType:'MarketingMaterialRecall',sourceId:r.id,dedupeKey:'material.recalled:'+r.id,hookId:H.material});
 for(const m of await tx.marketingMaterialStock.findMany({where:{organizationId:org,status:'ACTIVE',expiresAt:{lte:new Date(now.getTime()+30*DAY)}},
  select:{id:true,name:true,expiresAt:true},take:100}))
  out.push({type:null,section:'events-field',permission:'field:view',severity:m.expiresAt<=now?'WARNING':'ACTION',title:'Field material '+expiryLabel(m.expiresAt,now)+': '+m.name,
   detail:'Plan a replacement, or recall remaining stock when it expires.',link:'/app/field',sourceType:'MarketingMaterialStock',sourceId:m.id,
   dedupeKey:'material.expiring:'+m.id,hookId:H.material});
 // Close-out Z3 (WF45): stock whose regulated material was withdrawn must be recalled.
 for(const m of await tx.marketingMaterialStock.findMany({where:{organizationId:org,status:'RECALL_REQUIRED'},select:{id:true,name:true},take:100}))
  out.push({type:'material.recalled',section:'events-field',permission:'field:view',severity:'CRITICAL',title:'Recall required: '+m.name,
   detail:'Its regulated material was withdrawn. Record the recall so holders are told to return it.',link:'/app/field',sourceType:'MarketingMaterialStock',
   sourceId:m.id,dedupeKey:'material.recall_required:'+m.id,hookId:H.material});
 // E46: approved professional engagements past their planned date without delivery evidence (brief only).
 for(const g of await tx.professionalEngagement.findMany({where:{organizationId:org,status:{in:['APPROVED','CONTRACT_RECORDED']},deliveredAt:null,plannedDate:{lt:now}},
  select:{id:true,engagementType:true,plannedDate:true},take:100}))
  out.push({type:null,section:'events-field',permission:'engagements:view',severity:'ACTION',title:'Record delivery: '+g.engagementType.toLowerCase().replace(/_/g,' '),
   detail:'Planned for '+iso(g.plannedDate)+'. Record delivery evidence or cancel it.',link:'/app/engagements',sourceType:'ProfessionalEngagement',sourceId:g.id,
   dedupeKey:'engagement.delivery_due:'+g.id,hookId:H.engagement});
 // E43 / WF48: active content rights and creator agreements expiring within 30 days.
 const horizon=new Date(now.getTime()+30*DAY);
 for(const r of await tx.creativeRightsRecord.findMany({where:{organizationId:org,status:'GRANTED',expiresAt:{lte:horizon}},select:{id:true,title:true,expiresAt:true},take:200}))
  out.push({type:'rights.expiring',section:'rights',permission:'ugc:view',severity:r.expiresAt!<=now?'CRITICAL':'WARNING',title:'Rights '+expiryLabel(r.expiresAt!,now)+': '+r.title,
   detail:'Stop reuse after expiry, or record a renewed grant.',link:'/app/ugc',sourceType:'CreativeRightsRecord',sourceId:r.id,
   dedupeKey:'rights.expiring:'+r.id+':'+(r.expiresAt!<=now?'expired':iso(r.expiresAt!)),hookId:H.rights});
 for(const c of await tx.marketingCreatorAgreement.findMany({where:{organizationId:org,status:{notIn:['DRAFT','IN_REVIEW','REJECTED','WITHDRAWN','EXPIRED']},expiresAt:{lte:horizon}},
  select:{id:true,handle:true,platform:true,expiresAt:true},take:200}))
  out.push({type:'rights.expiring',section:'rights',permission:'ugc:view',severity:c.expiresAt<=now?'CRITICAL':'WARNING',
   title:'Creator agreement '+expiryLabel(c.expiresAt,now)+': '+c.handle+' ('+c.platform+')',detail:'Content usage rights end with the agreement.',link:'/app/engagements',
   sourceType:'MarketingCreatorAgreement',sourceId:c.id,dedupeKey:'rights.expiring:creator:'+c.id+':'+(c.expiresAt<=now?'expired':iso(c.expiresAt)),hookId:H.creator});
 // Close-out Z4: paused support clocks have no active escalation deadline.
 for(const t of await tx.marketingSupportTicket.findMany({
  where:{organizationId:org,status:{in:[...OPEN_TICKET]},pausedAt:null,dueAt:{lt:now}},
  select:{id:true,title:true,priority:true,assignedTo:true,dueAt:true},take:200})){
  out.push({type:'support.ticket_updated',section:'service',permission:t.assignedTo?'support:view':'support:manage',...(t.assignedTo?{userIds:[t.assignedTo]}:{}),
   severity:'WARNING',title:'Support request overdue: '+t.title,detail:(t.assignedTo?'':'Unassigned · ')+t.priority.toLowerCase()+' priority · was due '+iso(t.dueAt),
   link:'/app/support',sourceType:'MarketingSupportTicket',sourceId:t.id,dedupeKey:'support.overdue:'+t.id+':'+iso(t.dueAt),hookId:H.support});
  if(t.assignedTo)out.push(managerEscalation({
   section:'service',permission:'support:manage',sourceId:t.id,sourceType:'MarketingSupportTicket',
   link:'/app/support',due:t.dueAt,owner:t.assignedTo,label:'Support request',
  }));
 }
 // WF76: requests resolved in the last 3 days — tell the requester.
 for(const t of await tx.marketingSupportTicket.findMany({where:{organizationId:org,status:'RESOLVED',updatedAt:{gte:new Date(now.getTime()-3*DAY)}},
  select:{id:true,title:true,requestedBy:true,version:true},take:200}))
  out.push({type:'support.ticket_updated',section:'service',permission:'support:view',userIds:[t.requestedBy],severity:'INFO',title:'Resolved: '+t.title,
   detail:'Check the resolution and acknowledge it, or reopen the request.',link:'/app/support',sourceType:'MarketingSupportTicket',sourceId:t.id,
   dedupeKey:'support.resolved:'+t.id+':'+t.version,hookId:H.support});
 // WF57: open leads past their follow-up SLA — to the lead owner.
 for(const l of await tx.marketingLeadRecord.findMany({where:{organizationId:org,stage:{in:[...OPEN_LEAD]},dueAt:{lt:now}},
  select:{id:true,name:true,company:true,stage:true,ownerId:true,dueAt:true},take:200})){
  out.push({type:'lead.sla_breached',section:'service',permission:'leads:view',userIds:[l.ownerId],severity:'WARNING',title:'Follow up: '+l.name+(l.company?' ('+l.company+')':''),
   detail:l.stage+' · follow-up was due '+iso(l.dueAt)+' · synthetic lead record',link:'/app/leads',sourceType:'MarketingLeadRecord',sourceId:l.id,
   dedupeKey:'lead.sla_breached:'+l.id+':'+iso(l.dueAt),hookId:H.lead});
  out.push(managerEscalation({
   section:'service',permission:'leads:manage',sourceId:l.id,sourceType:'MarketingLeadRecord',
   link:'/app/leads',due:l.dueAt,owner:l.ownerId,label:'Lead follow-up',
  }));
 }
 return out;
}
