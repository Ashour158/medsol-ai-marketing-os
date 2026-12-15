// Blueprint: E54 Annual Operating Cycle (Part XVIII): WF112 template draft, WF113 review, WF114 role targets.
// Extends the one approval engine and the audit trail; the draft is a deterministic template, never a model call.
import {BadRequestException,ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import type {Prisma} from '@prisma/client';
import {draftAnnualPlanTargets,parsePlanInput,parsePlanTargets,productionRequestFor,summarizePlan,periodBounds,targetProgress,targetsForRole,MEASURABLE_CHANNELS,type PlanGoal,type PlanStrategy,type PlanTarget} from '@medsol/contracts';
import {resolveEffectivePermissions} from './effective-permissions.js';
import {audit,authorize,exact,json,lock,str} from './x1-work-planning-domain.js';
import {createGovernedApproval,decideGovernedApproval} from './approval.service.js';
import {knowledgeSourceDigest} from './knowledge-retrieval.js';
import type {VerifiedIdentity} from './oidc-identity.js';

const offline={externalEffectsAuthorized:false as const,modelCall:false as const};
const yearOf=(raw:unknown)=>{const y=Number(raw);if(!Number.isInteger(y)||y<2020||y>2100)throw new BadRequestException('A plan year such as 2027 is required');return y;};
type Row={id:string;year:number;budgetMinor:number;currency:string;goals:unknown;strategies:unknown;version:number;targets:PlanTarget[]};
const digest=(p:Row)=>knowledgeSourceDigest(JSON.stringify([p.id,p.year,p.budgetMinor,p.currency,p.goals,p.strategies,p.version,
 p.targets.map(t=>[t.roleKey,t.channel,t.deliverable,t.cadence,t.count,t.budgetMinor])]));
const targetOf=(t:{roleKey:string;channel:string;deliverable:string;cadence:string;count:number;budgetMinor:number}):PlanTarget=>t as PlanTarget;
async function load(tx:Prisma.TransactionClient,organizationId:string,where:{id?:string;year?:number}){
 const p=await tx.annualPlan.findFirst({where:{organizationId,...where},include:{targets:{orderBy:[{roleKey:'asc'},{channel:'asc'},{deliverable:'asc'}]}}});
 return p?{...p,targets:p.targets.map(targetOf)}:null;
}
/** The plan for a year with the CMO's review summary: where the money goes and what each role must deliver. */
export async function annualPlanView(tx:Prisma.TransactionClient,actor:VerifiedIdentity,rawYear:unknown){
 await authorize(tx,actor,'budget:view');
 const year=yearOf(rawYear),plan=await load(tx,actor.organizationId,{year});
 return{year,plan:plan?{...plan,summary:summarizePlan(plan.budgetMinor,plan.targets)}:null,...offline};
}
/** Creates or replaces the DRAFT plan for a year. With no targets supplied, a template draft is generated from the chosen channels. */
export async function saveAnnualPlanDraft(tx:Prisma.TransactionClient,actor:VerifiedIdentity,raw:unknown){
 const b=exact(raw,['year','budgetMinor','currency','goals','strategies','channels'],['targets','expectedVersion']),organizationId=actor.organizationId;
 await authorize(tx,actor,'budget:manage');
 const input=parsePlanInput(b);if(!input.ok)throw new BadRequestException(input.error);
 const v=input.value;
 let targets:PlanTarget[],source:'TEMPLATE'|'MANUAL';
 if(b.targets===undefined){targets=draftAnnualPlanTargets(v);source='TEMPLATE';if(!targets.length)throw new BadRequestException('Choose at least one channel');}
 else{const t=parsePlanTargets(b.targets);if(!t.ok)throw new BadRequestException(t.error);targets=t.value;source='MANUAL';}
 if(summarizePlan(v.budgetMinor,targets).overBudget)throw new BadRequestException('Target budgets add up to more than the plan budget');
 await lock(tx,organizationId,'annual-plan:'+v.year);
 const existing=await load(tx,organizationId,{year:v.year});
 if(existing&&existing.status!=='DRAFT')throw new ConflictException('Only a draft plan can be changed; this one is '+existing.status.toLowerCase().replace('_',' '));
 if(existing&&b.expectedVersion!==undefined&&existing.version!==b.expectedVersion)throw new ConflictException('Version changed; reload before retrying');
 if(existing&&existing.createdBy!==actor.userId)throw new ForbiddenException('Only the drafter can change this draft');
 const data={budgetMinor:v.budgetMinor,currency:v.currency,goals:json(v.goals),strategies:json(v.strategies),draftSource:source};
 const plan=existing
  ?await tx.annualPlan.update({where:{id:existing.id},data:{...data,version:{increment:1}}})
  :await tx.annualPlan.create({data:{organizationId,year:v.year,createdBy:actor.userId,...data}});
 await tx.annualPlanTarget.deleteMany({where:{organizationId,annualPlanId:plan.id}});
 await tx.annualPlanTarget.createMany({data:targets.map(t=>({organizationId,annualPlanId:plan.id,...t}))});
 await audit(tx,actor,existing?'ANNUAL_PLAN_DRAFT_UPDATED':'ANNUAL_PLAN_DRAFTED','AnnualPlan',plan.id,{year:v.year,source,targets:targets.length,budgetMinor:v.budgetMinor,...offline});
 return annualPlanView(tx,actor,v.year);
}
/** SUBMIT (drafter), then APPROVED or REJECTED by a different person through the governed approval engine. */
export async function reviewAnnualPlan(tx:Prisma.TransactionClient,actor:VerifiedIdentity,id:string,raw:unknown){
 const b=exact(raw,['action'],['rationale']),action=str(b.action,20),organizationId=actor.organizationId;
 if(!['SUBMIT','APPROVED','REJECTED'].includes(action))throw new BadRequestException('Invalid plan action');
 await authorize(tx,actor,action==='SUBMIT'?'budget:manage':'campaign:approve');
 await lock(tx,organizationId,'annual-plan');
 const plan=await load(tx,organizationId,{id});
 if(!plan)throw new NotFoundException('Annual plan not found');
 if(action==='SUBMIT'){
  if(plan.createdBy!==actor.userId)throw new ForbiddenException('Plan drafter required');
  if(plan.status!=='DRAFT'||!plan.targets.length)throw new ConflictException('A draft with at least one target is required');
  const approval=await createGovernedApproval(tx,{organizationId,objectType:'AnnualPlan',objectId:id,scopeDigest:digest(plan),requestedBy:actor.userId,
   requiredAuthority:'HUMAN_MARKETING_AUTHORITY',riskLevel:'R2',scope:{year:plan.year,budgetMinor:plan.budgetMinor,targets:plan.targets.length}});
  await audit(tx,actor,'ANNUAL_PLAN_SUBMITTED','AnnualPlan',id,{approvalId:approval.id});
  await tx.annualPlan.update({where:{id},data:{status:'IN_REVIEW',approvalId:approval.id}});
  return annualPlanView(tx,actor,plan.year);
 }
 if(plan.status!=='IN_REVIEW'||!plan.approvalId)throw new ConflictException('Plan is not in review');
 if(plan.createdBy===actor.userId)throw new ForbiddenException('Independent reviewer required');
 const approval=await decideGovernedApproval(tx,{organizationId,objectType:'AnnualPlan',objectId:id,approvalId:plan.approvalId,scopeDigest:digest(plan),
  deciderUserId:actor.userId,decision:action as 'APPROVED'|'REJECTED',rationale:str(b.rationale,2000,3)});
 // A multi-step approval rule can leave the request pending after one vote: the plan stays in review.
 if(approval.decision==='PENDING'){await audit(tx,actor,'ANNUAL_PLAN_STEP_RECORDED','AnnualPlan',id,{approvalId:approval.id});return annualPlanView(tx,actor,plan.year);}
 const approved=approval.decision==='APPROVED';
 await audit(tx,actor,'ANNUAL_PLAN_DECIDED','AnnualPlan',id,{status:approved?'APPROVED':'DRAFT',approvalId:approval.id});
 await tx.annualPlan.update({where:{id},data:approved?{status:'APPROVED',approvedBy:actor.userId,approvedAt:new Date()}:{status:'DRAFT',approvalId:null}});
 return annualPlanView(tx,actor,plan.year);
}

/** WF115: the studio request for one target of an APPROVED plan. The producer must hold the target's role or manage budgets. Reads only. */
export async function productionRequestForTarget(tx:Prisma.TransactionClient,actor:VerifiedIdentity,targetId:string){
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(targetId))throw new BadRequestException('Invalid target id');
 const perms=await resolveEffectivePermissions(tx,actor);
 const t=await tx.annualPlanTarget.findFirst({where:{organizationId:actor.organizationId,id:targetId},include:{plan:true}});
 if(!t)throw new NotFoundException('Target not found');
 if(t.plan.status!=='APPROVED')throw new ConflictException('Production starts only from an approved yearly plan');
 if(perms.roleKey!==t.roleKey&&!perms.permissions.includes('budget:manage'))throw new ForbiddenException('This target belongs to another role');
 const req=productionRequestFor({channel:t.channel as PlanTarget["channel"],deliverable:t.deliverable},t.plan.goals as unknown as PlanGoal[],t.plan.strategies as unknown as PlanStrategy[]);
 if(!req)throw new BadRequestException('No studio drafts '+t.channel.toLowerCase()+' yet; this target is produced by people');
 return{target:targetOf(t),planId:t.plan.id,year:t.plan.year,request:req};
}
/** WF115: ties the produced draft to its target in the audit trail. The draft stays DRAFT for the role holder's own review; nothing is approved or published. */
export async function recordTargetProduction(tx:Prisma.TransactionClient,actor:VerifiedIdentity,planId:string,targetId:string,draftId:string){
 await audit(tx,actor,'ANNUAL_PLAN_TARGET_PRODUCED','AnnualPlanTarget',targetId,{planId,draftId,source:'TEMPLATE'});
}

/**
 * WF114: what the caller's role must deliver this period, from the APPROVED plan. Read model: no tasks are created per occurrence.
 * Progress counts content drafts on the channel in the period (all holders of the role together). Channels with no draft output are shown unmeasured.
 */
export async function annualPlanMyTargets(tx:Prisma.TransactionClient,actor:VerifiedIdentity,rawYear:unknown,now:Date=new Date()){
 const p=await resolveEffectivePermissions(tx,actor);
 if(!p.permissions.includes('tasks:view'))throw new ForbiddenException('Missing permission tasks:view');
 const year=yearOf(rawYear===undefined||rawYear===''||rawYear===null?now.getUTCFullYear():rawYear);
 const plan=await load(tx,actor.organizationId,{year}),seesAll=p.permissions.includes('budget:view');
 if(!plan||plan.status!=='APPROVED')return{year,roleKey:p.roleKey,planStatus:plan?.status??null,seesAll,targets:[],...offline};
 const mine=targetsForRole(plan.targets,p.roleKey,seesAll),rows=[];
 for(const t of mine){
  let counts:{drafted:number;approved:number}|null=null;
  if(MEASURABLE_CHANNELS.includes(t.channel)){
   const{start,end}=periodBounds(t.cadence,now),where={organizationId:actor.organizationId,channel:{in:[t.channel,t.channel.toLowerCase()]},createdAt:{gte:start,lt:end}};
   const [drafted,approved]=await Promise.all([tx.contentDraft.count({where:{...where,status:{not:'ARCHIVED'}}}),tx.contentDraft.count({where:{...where,status:'APPROVED'}})]);
   counts={drafted,approved};
  }
  rows.push(targetProgress(t,counts,now));
 }
 return{year,roleKey:p.roleKey,planStatus:plan.status,seesAll,targets:rows,...offline};
}
