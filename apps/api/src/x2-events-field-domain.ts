import {BadRequestException,ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {digestOf} from './k6-context.js';
import {resolveEffectivePermissions,holdsFine} from './effective-permissions.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {effectiveSettingsInTransaction} from './settings.service.js';
import {isIndustryId,requiredClaimsReview} from '@medsol/contracts';
import {reportCsv} from './report-catalog.js';
export const offline={externalEffectsAuthorized:false as const};
export const json=(v:unknown)=>v as Prisma.InputJsonValue;
export const digest=digestOf;
export function exact(raw:unknown,required:readonly string[],optional:readonly string[]=[]){if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException('Object required');const b=raw as Record<string,unknown>;if(required.some(k=>!Object.hasOwn(b,k))||Object.keys(b).some(k=>![...required,...optional].includes(k)))throw new BadRequestException('Unexpected or missing field');return b;}
export function str(v:unknown,max=200,min=1){if(typeof v!=='string'||v.trim().length<min||v.length>max)throw new BadRequestException('Invalid bounded text');return v.trim();}
export function id(v:unknown){const s=str(v,128);if(!/^[A-Za-z0-9_-]+$/.test(s))throw new BadRequestException('Invalid reference');return s;}
export function optId(v:unknown){return v==null||v===''?null:id(v);}
export function number(v:unknown,min=0,max=2000000000){if(typeof v!=='number'||!Number.isSafeInteger(v)||v<min||v>max)throw new BadRequestException('Integer out of bounds');return v;}
export function bool(v:unknown){if(typeof v!=='boolean')throw new BadRequestException('Boolean required');return v;}
export function list<T>(v:unknown,parse:(v:unknown)=>T,max=50,min=0){if(!Array.isArray(v)||v.length>max||v.length<min)throw new BadRequestException('Invalid bounded list');return v.map(parse);}
export function choice<T extends string>(v:unknown,a:readonly T[]):T{if(typeof v!=='string'||!a.includes(v as T))throw new BadRequestException('Unsupported selection');return v as T;}
export function date(v:unknown){const s=str(v,30),d=new Date(s);if(!Number.isFinite(d.getTime())||d.toISOString()!==s)throw new BadRequestException('Canonical UTC date required');return d;}
export function dates(start:unknown,end:unknown){const startsAt=date(start),endsAt=date(end);if(endsAt<=startsAt||endsAt.getTime()-startsAt.getTime()>366*86400000)throw new BadRequestException('Invalid date interval');return{startsAt,endsAt};}
export function timeZone(v:unknown){const s=str(v,100);try{new Intl.DateTimeFormat('en-US',{timeZone:s});}catch{throw new BadRequestException('Invalid time zone');}return s;}
export function expected(row:{version:number},v:unknown){if(row.version!==number(v,1))throw new ConflictException('Version changed; refresh');}
export async function authorize(tx:Prisma.TransactionClient,actor:VerifiedIdentity,permission:string){const p=await resolveEffectivePermissions(tx,actor);if(p.brandScope!=='ALL'||!holdsFine(actor,permission))throw new ForbiddenException('Marketing permission denied: '+permission);}
export async function regulated(tx:Prisma.TransactionClient,org:string){const s=await effectiveSettingsInTransaction(tx,org),packs=Array.isArray(s['org.industryPacks'])?s['org.industryPacks'].filter(isIndustryId):[];if(requiredClaimsReview(packs).level!=='REGULATED')throw new ForbiddenException('Professional engagement requires an active regulated industry pack');}
export async function currency(tx:Prisma.TransactionClient,org:string){const s=await effectiveSettingsInTransaction(tx,org),c=str(s['org.currency'],3);if(!/^[A-Z]{3}$/.test(c))throw new BadRequestException('Organization currency required');return c;}
export async function lock(tx:Prisma.TransactionClient,org:string,key:string){await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'x2:'+org+':'+key}))::text`;}
export async function audit(tx:Prisma.TransactionClient,actor:VerifiedIdentity,action:string,objectType:string,objectId:string,after:unknown,before?:unknown){await tx.auditEvent.create({data:{organizationId:actor.organizationId,actorType:'HUMAN',actorId:actor.userId,action:'X2_'+action,objectType,objectId,correlationId:randomUUID(),after:json({data:after,...offline}),...(before===undefined?{}:{before:json(before)})}});}
export const eventTypes=['CONFERENCE','CONGRESS','EXHIBITION','WEBINAR','WORKSHOP','LAUNCH','SPONSORSHIP','INTERNAL'] as const;
const day=86400000;
export function eventChecklist(eventType:string,startsAt:Date){
 const virtual=eventType==='WEBINAR',items=[{label:virtual?'Confirm webinar platform':'Confirm venue and accessibility',offset:90},{label:'Confirm audience, objective and spend allocation',offset:60},{label:'Approve agenda and promotional materials',offset:30},{label:'Confirm vendors and staff briefing',offset:14},{label:'Test registration and logistics',offset:7},{label:'Final readiness and equipment check',offset:1}];
 return items.map((x,i)=>({key:'item-'+(i+1),label:x.label,dueAt:new Date(startsAt.getTime()-x.offset*day).toISOString(),done:false,owner:null as string|null}));
}
export function runOfShow(startsAt:Date,endsAt:Date){const duration=endsAt.getTime()-startsAt.getTime();return[{label:'Welcome and opening',at:startsAt.toISOString()},{label:'Main programme',at:new Date(startsAt.getTime()+Math.floor(duration/4)).toISOString()},{label:'Questions and next steps',at:new Date(startsAt.getTime()+Math.floor(duration*3/4)).toISOString()},{label:'Close',at:endsAt.toISOString()}];}
export function eventTransition(from:string,to:string){const graph:Record<string,string[]>={IDEA:['PLANNED','CANCELLED'],PLANNED:['CONFIRMED','CANCELLED'],CONFIRMED:['LIVE','CANCELLED'],LIVE:['COMPLETED','CANCELLED'],COMPLETED:['REVIEWED'],REVIEWED:[],CANCELLED:[]};if(!graph[from]?.includes(to))throw new ConflictException('Event transition not permitted');}
export type Criteria={price:number;quality:number;experience:number;compliance:number;availability:number};
export function vendorCriteria(raw:unknown):Criteria{const b=exact(raw,['price','quality','experience','compliance','availability']);return{price:number(b.price,0,100),quality:number(b.quality,0,100),experience:number(b.experience,0,100),compliance:number(b.compliance,0,100),availability:number(b.availability,0,100)};}
export function vendorScore(c:Criteria){return Math.round((25*c.price+25*c.quality+15*c.experience+25*c.compliance+10*c.availability)/100);}
export const leadEligible=(consent:boolean,status:string)=>consent&&status==='CHECKED_IN';
export function eventRoi(costMinor:number,leads:number,meetings:number,pipelineMinor:number,completedAt:Date){return{costMinor,leads,meetings,pipelineMinor,costPerLeadMinor:leads?Math.round(costMinor/leads):null,costPerMeetingMinor:meetings?Math.round(costMinor/meetings):null,followUps:[30,60,90].map(d=>({dueAt:new Date(completedAt.getTime()+d*day).toISOString(),title:d+'-day outcome review'})),source:'manual entry',...offline};}
export const movementKinds=['RECEIVED','DISTRIBUTED','RETURNED','DESTROYED'] as const;
export type Movement={kind:string;holder:string;quantity:number};
export function materialBalances(movements:readonly Movement[]){
 const holders=new Map<string,number>();let warehouse=0;
 for(const m of movements){const q=number(m.quantity,1);if(m.kind==='RECEIVED'){if(m.holder!=='WAREHOUSE')throw new BadRequestException('Receipts enter warehouse');warehouse+=q;}
 else if(m.kind==='DISTRIBUTED'){if(m.holder==='WAREHOUSE'||warehouse<q)throw new ConflictException('Insufficient stock');warehouse-=q;holders.set(m.holder,(holders.get(m.holder)??0)+q);}
 else if(m.kind==='RETURNED'){if(m.holder==='WAREHOUSE'||(holders.get(m.holder)??0)<q)throw new ConflictException('Insufficient holder stock');holders.set(m.holder,(holders.get(m.holder)??0)-q);warehouse+=q;}
 else if(m.kind==='DESTROYED'){if(m.holder==='WAREHOUSE'){if(warehouse<q)throw new ConflictException('Insufficient stock');warehouse-=q;}else{const balance=holders.get(m.holder)??0;if(balance<q)throw new ConflictException('Insufficient holder stock');holders.set(m.holder,balance-q);}}
 else throw new BadRequestException('Invalid stock movement');}
 return{warehouse,holders:[...holders.entries()].filter(([,q])=>q>0).map(([holder,quantity])=>({holder,quantity})),total:warehouse+[...holders.values()].reduce((a,b)=>a+b,0)};
}
export function recallCandidates(movements:readonly Movement[]){return materialBalances(movements).holders;}
export function fixtureEmail(raw:unknown){const email=str(raw,254).toLowerCase();if(!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.(invalid|test)$/.test(email))throw new BadRequestException('Simulated capture requires a reserved .invalid or .test email address');return email;}
export function disclosureCsv(rows:readonly {name:string;specialty:string;institution:string;country:string;type:string;date:string;currency:string;compensationMinor:number;status:string}[]){
 return reportCsv({columns:[{key:'name',label:'Professional'},{key:'specialty',label:'Specialty'},{key:'institution',label:'Institution'},{key:'country',label:'Country'},{key:'type',label:'Engagement'},{key:'date',label:'Date'},{key:'currency',label:'Currency'},{key:'compensationMinor',label:'Contracted compensation (minor units)'},{key:'status',label:'Status — not evidence of payment'}],rows:[...rows]});
}
export function cofundEligible(fundMinor:number,claimMinor:number,delivery:string,eligibility:string){return claimMinor>0&&claimMinor<=fundMinor&&!!delivery.trim()&&!!eligibility.trim();}
export async function submitReview(tx:Prisma.TransactionClient,actor:VerifiedIdentity,type:string,row:{id:string;version:number},scopeDigest:string,authority:string){
 return (await import('./approval.service.js')).createGovernedApproval(tx,{organizationId:actor.organizationId,objectType:type,objectId:row.id,scopeDigest,requestedBy:actor.userId,requiredAuthority:authority,riskLevel:'R2',scope:{version:row.version+1}});
}
export async function decideReview(tx:Prisma.TransactionClient,actor:VerifiedIdentity,type:string,row:{id:string;approvalId:string|null},scopeDigest:string,raw:Record<string,unknown>){
 if(!row.approvalId)throw new ConflictException('Review not requested');
 return (await import('./approval.service.js')).decideGovernedApproval(tx,{organizationId:actor.organizationId,objectType:type,objectId:row.id,scopeDigest,approvalId:row.approvalId,deciderUserId:actor.userId,decision:choice(raw.decision,['APPROVED','REJECTED'] as const),rationale:str(raw.rationale,2000,0)});
}
