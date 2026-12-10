// Blueprint: WF99 (Part XVI.4) automation rules owner: governed rule lifecycle, dry run, and evaluation inside the notification sweep.
import {BadRequestException,Injectable,NotFoundException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {notificationEventType,type PermissionId} from '@medsol/contracts';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {assertVersion,audit,authorize,exact,identifier,json,lock,offline,str} from './x1-work-planning-domain.js';
import {AUTOMATION_FIRED,firingKey,matches,ruleAction,ruleInput,ruleTransition,type RuleDefinition,type RuleEvent,type RuleInput} from './automation-rules.js';

export const AUTOMATION_SYSTEM_ACTOR='wf99-automation-rules';
const HOUR=3600000;
/** A notification draft as the sweep builds it; rules read these and add their own. */
export type SweepDraft=RuleEvent&{audience:{permission:PermissionId}|{userIds:string[]};requires?:PermissionId};
const definitionOf=(r:RuleInput):RuleDefinition=>({when:r.when,conditions:r.conditions,then:r.then,hourlyCap:r.hourlyCap});

async function checkRecipients(tx:Prisma.TransactionClient,org:string,d:RuleInput){
 if(!d.then.userIds.length)return;
 const found=await tx.user.count({where:{organizationId:org,id:{in:d.then.userIds},disabledAt:null}});
 if(found!==d.then.userIds.length)throw new BadRequestException('then.userIds: every person must be an active user of this company');
}

/** Evaluates active rules against this sweep's events. Idempotent per rule and event (unique firing key),
 *  capped per rule per hour, and never triggered by its own output. Internal notifications only. */
export async function automationDrafts(tx:Prisma.TransactionClient,org:string,events:readonly SweepDraft[],now:Date):Promise<SweepDraft[]>{
 const rules=await tx.automationRule.findMany({where:{organizationId:org,status:'ACTIVE'},take:200,orderBy:{createdAt:'asc'}});
 const out:SweepDraft[]=[];
 for(const rule of rules){
  const d=rule.definition as unknown as RuleDefinition;
  const hits=events.filter(e=>matches(d,e));
  if(!hits.length)continue;
  const keys=hits.map(e=>firingKey(rule.id,e));
  const seen=new Set((await tx.automationRuleFiring.findMany({where:{organizationId:org,firingKey:{in:keys}},select:{firingKey:true}})).map(f=>f.firingKey));
  let budget=d.hourlyCap-await tx.automationRuleFiring.count({where:{organizationId:org,ruleId:rule.id,firedAt:{gte:new Date(now.getTime()-HOUR)}}});
  let fired=0;
  for(const e of hits){
   const key=firingKey(rule.id,e);
   if(seen.has(key))continue;
   if(budget<=0)break;
   const audiences:SweepDraft['audience'][]=[...(d.then.userIds.length?[{userIds:d.then.userIds}]:[]),...(d.then.permission?[{permission:d.then.permission}]:[])];
   for(const audience of audiences)out.push({type:AUTOMATION_FIRED,title:(rule.name+': '+e.title).slice(0,160),
    body:(d.then.message?d.then.message+'\n\n':'')+e.body,link:e.link,sourceType:'AutomationRule',sourceId:rule.id,dedupeKey:'automation:'+key,audience,requires:notificationEventType(e.type).audiencePermission});
   await tx.automationRuleFiring.create({data:{organizationId:org,ruleId:rule.id,ruleVersion:rule.version,firingKey:key,eventType:e.type,sourceType:e.sourceType,sourceId:e.sourceId,recipients:audiences.length}});
   budget--;fired++;
  }
  if(fired){
   await tx.automationRule.update({where:{id:rule.id},data:{lastFiredAt:now}});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'SYSTEM',actorId:AUTOMATION_SYSTEM_ACTOR,action:'AUTOMATION_RULE_FIRED',objectType:'AutomationRule',objectId:rule.id,
    correlationId:randomUUID(),after:json({ruleVersion:rule.version,fired,capped:budget<=0,...offline})}});
  }
 }
 return out;
}

@Injectable()
export class AutomationRulesService{
 constructor(private readonly db:PrismaService){}
 async list(identity:VerifiedIdentity){
  const org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,identity,'settings:view');
   const rules=await tx.automationRule.findMany({where:{organizationId:org},orderBy:{updatedAt:'desc'},take:200});
   const since=new Date(Date.now()-7*24*HOUR);
   const counts=await tx.automationRuleFiring.groupBy({by:['ruleId'],where:{organizationId:org,firedAt:{gte:since}},_count:{_all:true}});
   const fired=new Map(counts.map(c=>[c.ruleId,c._count._all]));
   return{rules:rules.map(r=>({...r,firedLast7Days:fired.get(r.id)??0})),...offline};
  });
 }
 async create(identity:VerifiedIdentity,raw:unknown){
  const d=ruleInput(raw),org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,identity,'rules:manage');
   await checkRecipients(tx,org,d);
   const row=await tx.automationRule.create({data:{organizationId:org,name:d.name,definition:json(definitionOf(d)),createdBy:identity.userId}});
   await audit(tx,identity,'AUTOMATION_RULE_CREATED','AutomationRule',row.id,{name:d.name,when:d.when,conditions:d.conditions.length});
   return{...row,...offline};
  });
 }
 async update(identity:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','rule']),d=ruleInput(b.rule),org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,identity,'rules:manage');
   await lock(tx,org,'automation-rule');
   const r=await tx.automationRule.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!r)throw new NotFoundException('Automation rule not found');
   assertVersion(r,b.expectedVersion);
   if(r.status!=='DRAFT')throw new BadRequestException('Only a draft can be edited; reject or retire the rule and start a new draft');
   await checkRecipients(tx,org,d);
   const row=await tx.automationRule.update({where:{id:r.id},data:{name:d.name,definition:json(definitionOf(d)),version:{increment:1}}});
   await audit(tx,identity,'AUTOMATION_RULE_UPDATED','AutomationRule',r.id,{name:d.name,when:d.when},{name:r.name,definition:r.definition});
   return{...row,...offline};
  });
 }
 async action(identity:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','action'],['note']),action=ruleAction(b.action),org=identity.organizationId;
  const note=b.note===undefined?null:str(b.note,500);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,identity,'rules:manage');
   await lock(tx,org,'automation-rule');
   const r=await tx.automationRule.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!r)throw new NotFoundException('Automation rule not found');
   assertVersion(r,b.expectedVersion);
   const status=ruleTransition(r,action,identity.userId);
   const row=await tx.automationRule.update({where:{id:r.id},data:{status,version:{increment:1},
    ...(action==='SUBMIT'?{submittedBy:identity.userId,reviewedBy:null,reviewedAt:null,reviewNote:null}:{}),
    ...(action==='APPROVE'?{reviewedBy:identity.userId,reviewedAt:new Date(),reviewNote:note}:{}),
    ...(action==='REJECT'?{submittedBy:null,reviewNote:note}:{})}});
   await audit(tx,identity,'AUTOMATION_RULE_'+action,'AutomationRule',r.id,{status,note},{status:r.status});
   return{...row,...offline};
  });
 }
 /** Which already-delivered notifications of the last 7 days this rule would have fired on. Acts on nothing. */
 async dryRun(identity:VerifiedIdentity,id:unknown){
  const org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,identity,'settings:view');
   const r=await tx.automationRule.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!r)throw new NotFoundException('Automation rule not found');
   const d=r.definition as unknown as RuleDefinition;
   const rows=await tx.notification.findMany({where:{organizationId:org,type:d.when,createdAt:{gte:new Date(Date.now()-7*24*HOUR)}},
    distinct:['dedupeKey'],orderBy:{createdAt:'desc'},take:500,select:{type:true,title:true,body:true,link:true,sourceType:true,sourceId:true,dedupeKey:true,createdAt:true}});
   const hits=rows.filter(e=>matches(d,e));
   return{ruleId:r.id,checked:rows.length,wouldFire:Math.min(hits.length,d.hourlyCap*24*7),
    samples:hits.slice(0,10).map(e=>({title:e.title,sourceType:e.sourceType,link:e.link,at:e.createdAt})),
    basis:'Notifications already delivered in the last 7 days. A dry run sends nothing.',...offline};
  });
 }
}
