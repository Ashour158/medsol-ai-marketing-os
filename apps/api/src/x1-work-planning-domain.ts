import {BadRequestException,ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {digestOf} from './k6-context.js';
import {resolveEffectivePermissions,holdsFine} from './effective-permissions.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {addSlaTime,validateSlaPolicy,type SlaPolicy} from './wf69-sla-clock.js';
import {CANONICAL_AGENT_IDS} from '@medsol/contracts';
export const offline={externalEffectsAuthorized:false as const};
export const record=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=='object'||Array.isArray(v))throw new BadRequestException('Object required');return v as Record<string,unknown>;};
export function exact(v:unknown,required:readonly string[],optional:readonly string[]=[]){const o=record(v);if(required.some(k=>!Object.hasOwn(o,k))||Object.keys(o).some(k=>![...required,...optional].includes(k)))throw new BadRequestException('Invalid or unexpected fields: '+[...required,...optional].join(', '));return o;}
export function str(v:unknown,max=200,min=1){if(typeof v!=='string'||v.trim().length<min||v.length>max)throw new BadRequestException('Invalid text');return v.trim();}
export function identifier(v:unknown){const s=str(v,128);if(!/^[A-Za-z0-9_-]+$/.test(s))throw new BadRequestException('Invalid reference');return s;}
export const optionalId=(v:unknown)=>v===undefined||v===null||v===''?null:identifier(v);
export function integer(v:unknown,min=0,max=2000000000){if(typeof v!=='number'||!Number.isSafeInteger(v)||v<min||v>max)throw new BadRequestException('Integer out of bounds');return v;}
export function finite(v:unknown){if(typeof v!=='number'||!Number.isFinite(v)||Math.abs(v)>1e12)throw new BadRequestException('Invalid numeric measurement');return v;}
export function choice<T extends string>(v:unknown,a:readonly T[]):T{if(typeof v!=='string'||!a.includes(v as T))throw new BadRequestException('Expected one of '+a.join(', '));return v as T;}
export function list<T>(v:unknown,parse:(x:unknown)=>T,max=50,min=0){if(!Array.isArray(v)||v.length>max||v.length<min)throw new BadRequestException('Invalid bounded list');return v.map(parse);}
export const ids=(v:unknown)=>{const a=list(v,identifier,30);if(new Set(a).size!==a.length)throw new BadRequestException('Duplicate references');return a;};
export function date(v:unknown){const s=str(v,30);const d=new Date(s);if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(s)||!Number.isFinite(d.getTime())||d.toISOString()!==s)throw new BadRequestException('Canonical UTC date required');return d;}
export const version=(raw:unknown)=>integer(raw,1);
export function assertVersion(row:{version:number},expected:unknown){if(row.version!==version(expected))throw new ConflictException('Version changed; reload before retrying');}
export const json=(x:unknown)=>x as Prisma.InputJsonValue;
export const hash=digestOf;
export async function authorize(tx:Prisma.TransactionClient,actor:VerifiedIdentity,permission:string){const p=await resolveEffectivePermissions(tx,actor);if(p.brandScope!=='ALL'||!holdsFine(actor,permission))throw new ForbiddenException('Marketing permission denied: '+permission);}
export async function lock(tx:Prisma.TransactionClient,org:string,key:string){await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'x1:'+org+':'+key}))::text`;}
export async function audit(tx:Prisma.TransactionClient,actor:VerifiedIdentity,action:string,objectType:string,objectId:string,after:unknown,before?:unknown){
 await tx.auditEvent.create({data:{organizationId:actor.organizationId,actorType:'HUMAN',actorId:actor.userId,action:'X1_'+action,objectType,objectId,correlationId:randomUUID(),after:json({data:after,...offline}),...(before===undefined?{}:{before:json(before)})}});
}
export async function user(tx:Prisma.TransactionClient,org:string,id:string){const u=await tx.user.findFirst({where:{organizationId:org,id,disabledAt:null},select:{id:true,role:true}});if(!u)throw new BadRequestException('Active tenant user required');return u;}
export async function links(tx:Prisma.TransactionClient,org:string,campaignId:string|null,brandId:string|null,productId:string|null){
 if(campaignId&&!await tx.campaign.findFirst({where:{organizationId:org,id:campaignId}}))throw new BadRequestException('Unknown tenant campaign');
 if(brandId&&!await tx.brand.findFirst({where:{organizationId:org,id:brandId,status:'ACTIVE'}}))throw new BadRequestException('Unknown tenant brand');
 if(productId&&!await tx.marketingProduct.findFirst({where:{organizationId:org,id:productId}}))throw new BadRequestException('Unknown tenant product');
}
export const WORK_TYPE='MARKETING_WORK_TASK';
export const taskStates=['TODO','IN_PROGRESS','IN_REVIEW','DONE','BLOCKED','CANCELLED'] as const;
export type TaskState=typeof taskStates[number];
export const priorities=['LOW','NORMAL','HIGH','URGENT'] as const;
export type TaskInput={title:string;description:string;type:string;priority:typeof priorities[number];assignee:string;estimateMinutes:number;dependencies:string[];watchers:string[];checklist:{label:string;done:boolean}[];campaignId:string|null;brandId:string|null;agency:{supplier:string;deliverables:string;rating:number|null}|null;dueAt:string;warningAt:string;policy:SlaPolicy;requestedBy:string;serviceId:string|null;requestId:string|null};
// Close-out Z4b
export type PlannedTaskInput=TaskInput&{rollover?:{week:string;automatic:boolean}};
export const taskInput=(v:unknown)=>v as PlannedTaskInput;
export function assertTransition(from:string,to:TaskState,reason:string){
 const transitions:Record<string,readonly string[]>={TODO:['IN_PROGRESS','BLOCKED','CANCELLED'],IN_PROGRESS:['IN_REVIEW','BLOCKED','CANCELLED'],BLOCKED:['TODO','IN_PROGRESS','CANCELLED'],IN_REVIEW:[] ,DONE:[],CANCELLED:[]};
 if(!transitions[from]?.includes(to))throw new ConflictException('Task transition not allowed');
 if(['BLOCKED','CANCELLED'].includes(to)&&reason.length<3)throw new BadRequestException('Reason required');
}
export function assertDependencies(id:string,deps:string[],graph:ReadonlyMap<string,readonly string[]>){const seen=new Set<string>(),active=new Set<string>([id]);function visit(k:string){if(active.has(k))throw new BadRequestException('Task dependency cycle');if(seen.has(k))return;const next=graph.get(k);if(!next)throw new BadRequestException('Unknown dependency');active.add(k);for(const d of next)visit(d);active.delete(k);seen.add(k);}for(const d of deps)visit(d);}
export function parsePolicy(raw:unknown):SlaPolicy{
 const p=exact(raw,['id','version','mode','targetMinutes','warningMinutes','calendar','pauseReasons']) as unknown as SlaPolicy;
 try{validateSlaPolicy(p);if(p.targetMinutes>43200||p.pauseReasons.length)throw Error('Initial policy is limited to 30 days with no pause rules');}catch(e){throw new BadRequestException(e instanceof Error?e.message:'Invalid SLA');}
 return p;
}
export function taskDeadline(policy:SlaPolicy,start:Date){
 try{return{dueAt:new Date(addSlaTime(policy,start.getTime(),policy.targetMinutes*60000)).toISOString(),warningAt:new Date(addSlaTime(policy,start.getTime(),(policy.targetMinutes-policy.warningMinutes)*60000)).toISOString()};}
 catch(e){throw new BadRequestException(e instanceof Error?e.message:'SLA exceeds horizon');}
}
export function taskSla(input:TaskInput,status:string,completedAt:Date|null,now:Date){
 const at=(completedAt??now).getTime(),due=Date.parse(input.dueAt);
 return status==='CANCELLED'?'CANCELLED':at>=due?'BREACHED':status==='DONE'?'SATISFIED':at>=Date.parse(input.warningAt)?'WARNING':'RUNNING';
}
export function capacity(estimateMinutes:number,weeklyMinutes:number|null){return{estimateMinutes,weeklyMinutes,overAllocated:weeklyMinutes!==null&&estimateMinutes>weeklyMinutes};}
export function budgetMath(plannedMinor:number,committedMinor:number,actualMinor:number){
 const outstandingMinor=Math.max(0,committedMinor-actualMinor),forecastMinor=actualMinor+outstandingMinor;
 return{plannedMinor,committedMinor,actualMinor,outstandingMinor,forecastMinor,varianceMinor:plannedMinor-forecastMinor,availableMinor:plannedMinor-Math.max(committedMinor,actualMinor)};
}
export function kpiStatus(direction:string,target:number,actual:number|null){return actual===null?'NO_DATA':(direction==='INCREASE'?actual>=target:actual<=target)?'ON_TRACK':'OFF_TRACK';}
export function correctiveProposal(name:string,direction:string,target:number,actual:number|null){return kpiStatus(direction,target,actual)==='OFF_TRACK'?{title:'Review KPI: '+name,description:'Investigate manual result '+actual+' against target '+target+'; propose a corrective action for human review.'}:null;}
export function proposeWeeklyPlan(input:{tasks:readonly {id:string;title:string;status:string;priority:string;dueAt:string;sla:string}[];budgetLines?:readonly {id:string;title:string;varianceMinor:number}[];kpis?:readonly {id:string;name:string;state:string}[];calendarMoments?:readonly {name:string;date:string}[]}){
 const candidates=[...input.tasks.filter(t=>!['DONE','CANCELLED'].includes(t.status)).map(t=>({id:t.id,title:t.title,score:(t.sla==='BREACHED'?100:t.sla==='WARNING'?60:0)+(t.priority==='URGENT'?30:t.priority==='HIGH'?20:5),dueAt:t.dueAt,reason:t.sla==='BREACHED'?'Overdue task':t.sla==='WARNING'?'SLA warning':'Open work'})),
 ...(input.budgetLines??[]).filter(b=>b.varianceMinor<0).map(b=>({id:b.id,title:b.title,score:80,dueAt:'',reason:'Forecast above allocation'})),
 ...(input.kpis??[]).filter(k=>k.state==='OFF_TRACK').map(k=>({id:k.id,title:k.name,score:50,dueAt:'',reason:'KPI off track'})),
 ...(input.calendarMoments??[]).map((m,i)=>({id:'moment-'+i,title:m.name,score:20,dueAt:m.date,reason:'Upcoming calendar moment'}))];
 return{proposals:candidates.sort((a,b)=>b.score-a.score||a.dueAt.localeCompare(b.dueAt)||a.id.localeCompare(b.id)).slice(0,100),advisory:true,...offline};
}
export const canonicalAgent=(s:string)=>(CANONICAL_AGENT_IDS as readonly string[]).includes(s);
export const readyKeys=['claims','price','stock','training','channels','materials'] as const;
export function readiness(items:readonly {key:string;owner:string;evidence:string;approvalId:string|null}[]){return readyKeys.every(k=>items.some(i=>i.key===k&&i.owner&&i.evidence&&(!['claims','materials'].includes(k)||i.approvalId)));}
export function purchaseNext(from:string,to:string){const allowed:Record<string,string[]>={REQUESTED:['QUOTED'],QUOTED:['IN_REVIEW'],APPROVED:['PO_RECORDED'],PO_RECORDED:['DELIVERED'],DELIVERED:['INVOICED']};if(!allowed[from]?.includes(to))throw new ConflictException('Purchase transition not allowed');}
