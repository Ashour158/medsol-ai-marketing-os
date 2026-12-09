// Blueprint: WF99 (Part XVI.4) automation rules: when an existing platform event happens and conditions hold, notify people.
import {BadRequestException,ConflictException,ForbiddenException} from '@nestjs/common';
import {NOTIFICATION_EVENT_TYPES,PERMISSION_CATALOG,notificationEventType,type PermissionId} from '@medsol/contracts';
import {choice,exact,identifier,str} from './x1-work-planning-domain.js';

export const AUTOMATION_FIRED='automation.rule_fired';
export const RULE_ACTIONS=['SUBMIT','APPROVE','REJECT','PAUSE','RESUME','RETIRE'] as const;
export type RuleAction=typeof RULE_ACTIONS[number];
export type RuleStatus='DRAFT'|'IN_REVIEW'|'ACTIVE'|'PAUSED'|'RETIRED';
const FIELDS=['severity','sourceType','text'] as const;
const OPS=['equals','notEquals','contains'] as const;
export type Condition={field:typeof FIELDS[number];op:typeof OPS[number];value:string};
/** Internal actions only. A rule can never post, send to customers, spend or call a third party. */
export type RuleThen={kind:'NOTIFY';userIds:string[];permission:PermissionId|null;message:string|null};
export interface RuleDefinition{when:string;conditions:Condition[];then:RuleThen;hourlyCap:number}
export interface RuleInput extends RuleDefinition{name:string}
/** The event a rule sees: one notification draft the platform already produced. */
export interface RuleEvent{type:string;title:string;body:string;link:string|null;sourceType:string;sourceId:string;dedupeKey:string}

const TRIGGERS=new Set(NOTIFICATION_EVENT_TYPES.map(e=>e.type).filter(id=>id!==AUTOMATION_FIRED));
const PERMISSIONS=new Set<string>(PERMISSION_CATALOG.map(p=>p.id));
function condition(raw:unknown):Condition{
 const c=exact(raw,['field','op','value']);
 const field=choice(c.field,FIELDS),op=choice(c.op,OPS),value=str(c.value,120).trim();
 if(!value)throw new BadRequestException('conditions: value required');
 if(field==='severity'&&op==='contains')throw new BadRequestException('conditions: severity supports equals or notEquals');
 return{field,op,value};
}
export function ruleInput(raw:unknown):RuleInput{
 const b=exact(raw,['name','when','then'],['conditions','hourlyCap']);
 const name=str(b.name,120).trim();
 if(name.length<3)throw new BadRequestException('name: 3-120 characters');
 const when=str(b.when,64);
 if(!TRIGGERS.has(when))throw new BadRequestException('when: unknown or unsupported event type');
 const rawConditions=b.conditions===undefined?[]:b.conditions;
 if(!Array.isArray(rawConditions)||rawConditions.length>10)throw new BadRequestException('conditions: at most 10');
 const t=exact(b.then,['kind'],['userIds','permission','message']);
 if(t.kind!=='NOTIFY')throw new BadRequestException('then.kind: only NOTIFY is available; rules never act outside the platform');
 const userIds=t.userIds===undefined?[]:Array.isArray(t.userIds)&&t.userIds.length<=20?t.userIds.map(x=>identifier(x)):(()=>{throw new BadRequestException('then.userIds: at most 20');})();
 if(new Set(userIds).size!==userIds.length)throw new BadRequestException('then.userIds: duplicates are not allowed');
 const permission=t.permission===undefined||t.permission===null?null:str(t.permission,64);
 if(permission!==null&&!PERMISSIONS.has(permission))throw new BadRequestException('then.permission: unknown permission');
 if(!userIds.length&&!permission)throw new BadRequestException('then: name people or a permission to notify');
 const message=t.message===undefined||t.message===null?null:str(t.message,300).trim()||null;
 const cap=b.hourlyCap===undefined?20:b.hourlyCap;
 if(typeof cap!=='number'||!Number.isInteger(cap)||cap<1||cap>100)throw new BadRequestException('hourlyCap: 1-100');
 return{name,when,conditions:rawConditions.map(condition),then:{kind:'NOTIFY',userIds,permission:permission as PermissionId|null,message},hourlyCap:cap};
}
export const ruleAction=(v:unknown)=>choice(v,RULE_ACTIONS);
/** Maker ≠ checker: whoever submitted a rule can never approve or reject it. */
export function ruleTransition(r:{status:string;submittedBy:string|null},action:RuleAction,actor:string):RuleStatus{
 const need=(ok:boolean,msg:string)=>{if(!ok)throw new ConflictException(msg);};
 switch(action){
  case 'SUBMIT':need(r.status==='DRAFT','Only a draft can be submitted');return 'IN_REVIEW';
  case 'APPROVE':case 'REJECT':
   need(r.status==='IN_REVIEW','Only a rule in review can be decided');
   if(r.submittedBy===actor)throw new ForbiddenException('A second person must review a rule you submitted');
   return action==='APPROVE'?'ACTIVE':'DRAFT';
  case 'PAUSE':need(r.status==='ACTIVE','Only an active rule can be paused');return 'PAUSED';
  case 'RESUME':need(r.status==='PAUSED','Only a paused rule can be resumed');return 'ACTIVE';
  case 'RETIRE':need(r.status!=='RETIRED','Rule already retired');return 'RETIRED';
 }
}
function test(c:Condition,e:RuleEvent){
 const actual=c.field==='severity'?notificationEventType(e.type).severity:c.field==='sourceType'?e.sourceType:e.title+'\n'+e.body;
 const a=actual.toLowerCase(),v=c.value.toLowerCase();
 return c.op==='equals'?a===v:c.op==='notEquals'?a!==v:a.includes(v);
}
/** True when the event is the rule's trigger and every condition holds. Rule output never triggers rules (loop guard). */
export function matches(d:RuleDefinition,e:RuleEvent){
 return e.type!==AUTOMATION_FIRED&&e.type===d.when&&d.conditions.every(c=>test(c,e));
}
export const firingKey=(ruleId:string,e:RuleEvent)=>(ruleId+':'+e.dedupeKey).slice(0,300);
