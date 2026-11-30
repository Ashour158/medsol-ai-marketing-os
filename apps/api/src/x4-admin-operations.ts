import {matchesFieldExpression,parseFieldExpression} from './custom-field-expression.js';
import {supportPolicy} from './y2-admin-domain.js'; // Close-out Y2
// Close-out Z4b
import {marketCode,selectMarketCalendar} from './market-sla-calendar.js';
import {captureSafetyCase} from './safety-intake-routing.js';
import {detectSafetySignals} from './k6-quality.js';
import {BadRequestException,ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import {Prisma,type MarketingConfigPackage} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {resolveEffectivePermissions} from './effective-permissions.js';
import {authorize,exact,str,choice,list,identifier,integer,assertVersion,json,hash,offline,record,taskDeadline,user} from './x1-work-planning-domain.js';
import {effectiveSettingsInTransaction,validateSettingsPatch} from './settings.service.js';
import {INDUSTRY_PACKS} from '@medsol/contracts';
import {communityElapsedPolicy} from './wf69-sla-clock.js';
const functions=['Brand','Content','Social','Events','Field','Digital','Product marketing','Analytics','CRM and email','Compliance'] as const;
export function kitCatalog(){return[...functions.map(name=>({id:'function-'+name.toLowerCase().replaceAll(' ','-'),name,kind:'FUNCTIONAL',suggestedSettings:{},suggestedKpis:['Accepted outputs','On-time delivery'],suggestedRequestTypes:[name+' request'],version:1})),...INDUSTRY_PACKS.map(p=>({id:'industry-'+p.id,name:p.label,kind:'INDUSTRY',suggestedSettings:{'org.industryPacks':[p.id]},suggestedKpis:[...p.defaultKpis],suggestedRequestTypes:[p.label+' campaign review'],version:1}))];}
export function fieldDefinition(raw:unknown){
 const b=exact(raw,['objectType','key','label','fieldType','required','options'],['requiredWhen']);
 const key=str(b.key,50);
 const reserved=['constructor','prototype','organizationid','organization_id','id','status','version','approval','consent'];
 if(!/^[a-z][a-z0-9_]{1,49}$/.test(key)||reserved.includes(key))throw new BadRequestException('Reserved or invalid field key');
 if(typeof b.required!=='boolean')throw new BadRequestException('Required flag must be boolean');
 const fieldType=choice(b.fieldType,['TEXT','NUMBER','DATE','ENUM','BOOLEAN'] as const);
 const options=list(b.options,x=>str(x,100),30);
 if(new Set(options).size!==options.length||(fieldType==='ENUM'?options.length<1:options.length!==0))
  throw new BadRequestException('Invalid field options');
 const objectType=choice(b.objectType,['CAMPAIGN','TASK','EVENT','ASSET','LEAD','ENGAGEMENT'] as const);
 const requiredWhen=b.requiredWhen;
 return {objectType,key,label:str(b.label,100),fieldType,required:b.required,options,
  ...(requiredWhen===undefined?{}:{requiredWhen:requiredWhen===null?null:parseFieldExpression(requiredWhen)}),
 };
}
export function validateCustomValue(
 field:{fieldType:string;required:boolean;options:unknown},value:unknown,
):string|number|boolean|null{
 if(value===undefined||value===null||value===''){
  if(field.required)throw new BadRequestException('Required value missing');
  return null;
 }
 switch(field.fieldType){
  case 'TEXT':return str(value,2000);
  case 'NUMBER':
   if(typeof value!=='number'||!Number.isFinite(value)||Math.abs(value)>1e12)
    throw new BadRequestException('Bounded numeric value required');
   return value;
  case 'DATE':
   if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||
      !Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)
    throw new BadRequestException('Valid ISO date required');
   return value;
  case 'ENUM':
   if(typeof value!=='string'||!Array.isArray(field.options)||!field.options.includes(value))
    throw new BadRequestException('Unknown option');
   return value;
  case 'BOOLEAN':
   if(typeof value!=='boolean')throw new BadRequestException('Boolean required');
   return value;
  default:throw new BadRequestException('Unknown field type');
 }
}
// Close-out Z5: preview and persistence use the same typed conditional validation.
export function validateCustomValues(
 definitions:readonly {key:string;label:string;fieldType:string;required:boolean;options:unknown;requiredWhen?:unknown}[],
 raw:Record<string,unknown>,
){
 const keys=new Set(definitions.map(field=>field.key));
 if(Object.keys(raw).some(key=>!keys.has(key)))throw new BadRequestException('Unknown custom field');
 const normalized=Object.fromEntries(definitions.map(field=>{
  try{return [field.key,validateCustomValue(field,raw[field.key])] as const;}
  catch(error){
   throw new BadRequestException(field.label+': '+(error instanceof Error?error.message:'invalid value'));
  }
 }));
 for(const field of definitions){
  if(normalized[field.key]===null&&field.requiredWhen&&matchesFieldExpression(parseFieldExpression(field.requiredWhen,keys),normalized))
   throw new BadRequestException(field.label+': required by the configured form rule');
 }
 return normalized;
}
export function supportDiagnostics(raw:unknown){const b=exact(raw,['appVersion','tab','errorCode']);const clean=(v:unknown)=>{const s=str(v,80,0);if(!/^[a-zA-Z0-9._ -]*$/.test(s)||/\b(?:bearer|token|password|secret|sk-proj|ghp_|credential|api.key)\b/i.test(s))throw new BadRequestException('Only privacy-safe diagnostic codes are accepted');return s;};return{appVersion:clean(b.appVersion),tab:clean(b.tab),errorCode:clean(b.errorCode)};}
export function supportTransition(status:string,action:string){const map:Record<string,Record<string,string>>={OPEN:{ASSIGN:'IN_PROGRESS'},IN_PROGRESS:{RESOLVE:'RESOLVED',ASSIGN:'IN_PROGRESS'},RESOLVED:{ACKNOWLEDGE:'CLOSED',REOPEN:'OPEN'},CLOSED:{REOPEN:'OPEN'}};const next=map[status]?.[action];if(!next)throw new ConflictException('Invalid ticket transition');return next;}
export function importPreview(raw:unknown){const b=exact(raw,['rows','key']);const key=choice(b.key,['sku','email','vendorCode','priceCode'] as const);const rows=list(b.rows,x=>record(x),2000);const seen=new Set<string>();return{key,rows:rows.map((row,index)=>{const errors:string[]=[];const value=row[key];const normalized=typeof value==='string'?value.trim().toLowerCase():'';if(!normalized||normalized.length>254)errors.push('Missing or invalid key');else if(seen.has(normalized))errors.push('Duplicate key');else seen.add(normalized);if(key==='email'&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized))errors.push('Invalid email');const consentAllowed=key==='email'&&row.consent===true&&typeof row.consentEvidence==='string'&&row.consentEvidence.trim().length>=12;return{row:index+1,key:normalized,errors,consentAllowed};}),committed:false,...offline};}
const packageDigest=(p:MarketingConfigPackage)=>hash([p.id,p.version,p.title,p.changes]);
async function audit(tx:Prisma.TransactionClient,a:VerifiedIdentity,action:string,objectType:string,objectId:string,data:unknown){await tx.auditEvent.create({data:{organizationId:a.organizationId,actorType:'HUMAN',actorId:a.userId,action:'X4_'+action,objectType,objectId,correlationId:randomUUID(),after:json({data,...offline})}});}
async function lock(tx:Prisma.TransactionClient,org:string){await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'x4:'+org}))::text`;}
export class X4AdminOperations{
 constructor(private readonly db:PrismaService){}
 async configuration(a:VerifiedIdentity){const org=a.organizationId;return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,a,'config:view');const budget=await tx.modelBudget.findUnique({where:{organizationId:org}});return{kits:kitCatalog(),fields:await tx.marketingFieldDefinition.findMany({where:{organizationId:org},take:200}),packages:await tx.marketingConfigPackage.findMany({where:{organizationId:org},take:100,orderBy:{updatedAt:'desc'}}),subscription:{activeSeats:await tx.user.count({where:{organizationId:org,disabledAt:null}}),modelBudgetMicros:budget?.limitMicros.toString()??null,spentMicros:budget?.spentMicros.toString()??null,entitlementConfigured:false},...offline};});}
 async kitPreview(a:VerifiedIdentity,raw:unknown){const b=exact(raw,['kitId']),org=a.organizationId;return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,a,'config:view');const kit=kitCatalog().find(k=>k.id===b.kitId);if(!kit)throw new NotFoundException('Management kit not found');const current=await effectiveSettingsInTransaction(tx,org);const proposed=kit.kind==='INDUSTRY'?{'org.industryPacks':[...new Set([...(Array.isArray(current['org.industryPacks'])?current['org.industryPacks']:[]),kit.id.slice(9)])]}:{};return{kit,diff:Object.entries(proposed).map(([key,value])=>({key,before:current[key],after:value})),installed:false,...offline};});}
 async saveField(a:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['definition','expectedVersion'],['id']);
  const {requiredWhen,options,...definition}=fieldDefinition(b.definition);
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'config:manage');
   await lock(tx,org);
   const prior=b.id?await tx.marketingFieldDefinition.findFirst({where:{organizationId:org,id:identifier(b.id)}}):null;
   if(b.id&&!prior)throw new NotFoundException('Field not found');
   if((prior?.version??0)!==integer(b.expectedVersion))throw new ConflictException('Version changed');
   if(prior&&(prior.objectType!==definition.objectType||prior.key!==definition.key||prior.fieldType!==definition.fieldType))
    throw new ConflictException('Field identity and type are immutable');
   const siblings=await tx.marketingFieldDefinition.findMany({where:{organizationId:org,objectType:definition.objectType},
    select:{key:true},take:201});
   if(!prior&&siblings.length>=200)throw new ConflictException('Field count exceeded');
   const references=new Set(siblings.map(field=>field.key).filter(key=>key!==definition.key));
   if(!prior&&siblings.some(field=>field.key===definition.key))throw new ConflictException('Field key already exists');
   const data={...definition,options:json(options),...(requiredWhen===undefined?{}:{
    requiredWhen:requiredWhen===null?Prisma.DbNull:json(parseFieldExpression(requiredWhen,references)),
   })};
   const row=prior
    ?await tx.marketingFieldDefinition.update({where:{id:prior.id},data:{...data,version:{increment:1}}})
    :await tx.marketingFieldDefinition.create({data:{organizationId:org,createdBy:a.userId,...data}});
   await audit(tx,a,'FIELD_SAVED','MarketingFieldDefinition',row.id,{key:row.key,version:row.version});
   return {...row,...offline};
  });
 }
 async formPreview(a:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['objectType','values']);
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'config:view');
   const objectType=choice(b.objectType,['CAMPAIGN','TASK','EVENT','ASSET','LEAD','ENGAGEMENT'] as const);
   const definitions=await tx.marketingFieldDefinition.findMany({where:{organizationId:org,objectType},take:201});
   if(definitions.length>200)throw new ConflictException('Field count exceeded');
   return {objectType,values:validateCustomValues(definitions,record(b.values)),committed:false,...offline};
  });
 }
 async package(a:VerifiedIdentity,raw:unknown){const b=exact(raw,['title','patch']),org=a.organizationId;return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,a,'config:manage');const p=await resolveEffectivePermissions(tx,a);const patch=validateSettingsPatch('ORGANIZATION',b.patch,p.permissions);if(Object.keys(patch).some(k=>!['org.displayName','org.industryPacks','org.countries','org.timezone','org.locale','org.weekStart','org.currency'].includes(k)))throw new BadRequestException('Initial configuration release only permits organization context settings');const current=await effectiveSettingsInTransaction(tx,org);const old=await tx.settingsDocument.findUnique({where:{organizationId_scope_scopeRef:{organizationId:org,scope:'ORGANIZATION',scopeRef:''}}});const changes={baseVersion:old?.version??0,before:Object.fromEntries(Object.keys(patch).map(k=>[k,current[k]])),patch};const row=await tx.marketingConfigPackage.create({data:{organizationId:org,title:str(b.title,160),changes:json(changes),createdBy:a.userId}});await audit(tx,a,'CONFIG_PROPOSED','MarketingConfigPackage',row.id,{version:row.version,keys:Object.keys(patch)});return{...row,applied:false,...offline};});}
 async packageReview(a:VerifiedIdentity,id:unknown,raw:unknown,decision=false){const b=exact(raw,decision?['expectedVersion','decision','rationale']:['expectedVersion']),org=a.organizationId;return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,a,'config:manage');await lock(tx,org);const p=await tx.marketingConfigPackage.findFirst({where:{organizationId:org,id:identifier(id)}});if(!p)throw new NotFoundException('Configuration package not found');assertVersion(p,b.expectedVersion);const changes=p.changes as {baseVersion:number;patch:unknown};const settings=await tx.settingsDocument.findUnique({where:{organizationId_scope_scopeRef:{organizationId:org,scope:'ORGANIZATION',scopeRef:''}}});if((settings?.version??0)!==changes.baseVersion)throw new ConflictException('Settings changed; create a fresh package');const permissions=(await resolveEffectivePermissions(tx,a)).permissions;validateSettingsPatch('ORGANIZATION',changes.patch,permissions);const helper=await import('./approval.service.js');if(decision){if(p.status!=='IN_REVIEW'||!p.approvalId||p.createdBy===a.userId)throw new ForbiddenException('Independent pending review required');const approval=await helper.decideGovernedApproval(tx,{organizationId:org,objectType:'MarketingConfigPackage',objectId:p.id,approvalId:p.approvalId,scopeDigest:packageDigest(p),deciderUserId:a.userId,decision:choice(b.decision,['APPROVED','REJECTED'] as const),rationale:str(b.rationale,2000,0)});const row=await tx.marketingConfigPackage.update({where:{id:p.id},data:{status:approval.decision==='APPROVED'?'REVIEW_ACCEPTED_NOT_APPLIED':'REJECTED',version:{increment:1}}});await audit(tx,a,'CONFIG_DECIDED','MarketingConfigPackage',p.id,{status:row.status});return{...row,applied:false,...offline};}if(p.status!=='DRAFT'||p.createdBy!==a.userId)throw new ConflictException('Creator submits draft');const approval=await helper.createGovernedApproval(tx,{organizationId:org,objectType:'MarketingConfigPackage',objectId:p.id,scopeDigest:packageDigest({...p,version:p.version+1}),requestedBy:a.userId,requiredAuthority:'CONFIG_REVIEW',riskLevel:'R1',scope:{version:p.version+1}});const row=await tx.marketingConfigPackage.update({where:{id:p.id},data:{status:'IN_REVIEW',approvalId:approval.id,version:{increment:1}}});await audit(tx,a,'CONFIG_SUBMITTED','MarketingConfigPackage',p.id,{approvalId:approval.id});return{...row,applied:false,...offline};});}
 async imports(a:VerifiedIdentity,raw:unknown){return withMarketingTenant(this.db,a.organizationId,async tx=>{await authorize(tx,a,'config:manage');return importPreview(raw);});}
 async support(a:VerifiedIdentity){const org=a.organizationId;return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,a,'support:view');const p=await resolveEffectivePermissions(tx,a),manage=p.permissions.includes('support:manage');const rows=await tx.marketingSupportTicket.findMany({where:{organizationId:org,...(manage?{}:{requestedBy:a.userId})},take:100,orderBy:{updatedAt:'desc'}});return{tickets:rows.map(t=>({...t,overdue:['OPEN','IN_PROGRESS'].includes(t.status)&&t.pausedAt===null&&t.dueAt<=new Date()})),users:manage?await tx.user.findMany({where:{organizationId:org,disabledAt:null},select:{id:true,name:true},take:200}):[],...offline};});}
 // Close-out Y2: new support tickets pin a calendar version; older tickets retain their deadline.
 async raise(a:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['title','category','priority','description','diagnostics'],['market']);
  const requestedMarket=b.market===undefined?null:marketCode(b.market);
  const org=a.organizationId,priority=choice(b.priority,['LOW','NORMAL','HIGH','URGENT'] as const);
  const title=str(b.title,160),description=str(b.description,3000);
  const report=title+'\n'+description;
  const safety=detectSafetySignals(report).escalate;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'support:view');
   const start=new Date();
   const selected=await selectMarketCalendar(tx,org,requestedMarket,start);
   const policy={...supportPolicy(priority,selected.calendar),market:selected.market};
   const dueAt=new Date(taskDeadline(policy,start).dueAt);
   const row=await tx.marketingSupportTicket.create({data:{organizationId:org,title:safety?'Restricted safety report':title,
    category:choice(b.category,['BUG','ACCESS','DATA','FEATURE','OTHER'] as const),priority,
    description:safety?'Details were routed to the restricted quality queue.':description,
    diagnostics:json(supportDiagnostics(b.diagnostics)),dueAt,requestedBy:a.userId,slaPolicy:json(policy),
    slaEvents:json([]),slaStartAt:start,originalDueAt:dueAt}});
   await audit(tx,a,'SUPPORT_RAISED','MarketingSupportTicket',row.id,{priority,dueAt:dueAt.toISOString(),policy});
   if(safety)await captureSafetyCase(tx,{organizationId:org,actorId:a.userId,sourceRef:'support:'+row.id,text:report},start);
   return {...row,safetyRouted:safety,...offline};
  });
 }
 async ticketAction(a:VerifiedIdentity,id:unknown,raw:unknown){const b=exact(raw,['expectedVersion','action'],['assignedTo','resolution']),org=a.organizationId,action=choice(b.action,['ASSIGN','RESOLVE','ACKNOWLEDGE','REOPEN'] as const);return withMarketingTenant(this.db,org,async tx=>{await authorize(tx,a,action==='ACKNOWLEDGE'||action==='REOPEN'?'support:view':'support:manage');await lock(tx,org);const t=await tx.marketingSupportTicket.findFirst({where:{organizationId:org,id:identifier(id)}});if(!t)throw new NotFoundException('Ticket not found');assertVersion(t,b.expectedVersion);if((action==='ACKNOWLEDGE'||action==='REOPEN')&&t.requestedBy!==a.userId)throw new ForbiddenException('Only requester may acknowledge or reopen');const status=supportTransition(t.status,action);let data:Prisma.MarketingSupportTicketUpdateInput={status,version:{increment:1}};if(action==='ASSIGN'){const assignedTo=identifier(b.assignedTo);await user(tx,org,assignedTo);data={...data,assignedTo};}if(action==='RESOLVE'){if(t.assignedTo!==a.userId)throw new ForbiddenException('Assigned support owner required');data={...data,resolution:str(b.resolution,2000,3)};}if(action==='REOPEN'){
 const start=new Date(),prior=t.slaPolicy as {market?:string|null}|null;
 const selected=await selectMarketCalendar(tx,org,prior?.market??null,start);
 const policy={...supportPolicy(t.priority,selected.calendar),market:selected.market};
 const dueAt=new Date(taskDeadline(policy,start).dueAt);
 data={...data,resolution:null,dueAt,slaPolicy:json(policy),slaStartAt:start,originalDueAt:dueAt,pausedAt:null,
  slaEvents:json([])};
 }const row=await tx.marketingSupportTicket.update({where:{id:t.id},data});await audit(tx,a,'SUPPORT_'+action,'MarketingSupportTicket',row.id,{status,notificationType:'support.ticket_updated'});return{...row,...offline};});}
}
