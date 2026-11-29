import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import type {PermissionId} from '@medsol/contracts';
import {createHash} from 'node:crypto';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {holdsFine} from './effective-permissions.js';
import {SettingsService,effectiveSettingsInTransaction} from './settings.service.js';
import {GOVERNED_PREFIX,createGovernedApproval,decideGovernedApproval} from './approval.service.js';
import {validateCustomValue} from './x4-admin-operations.js';
import {WORK_TYPE} from './x1-work-planning-domain.js';
import {METRIC_CATALOG,evaluateKpi,metricById,parseKpiDefinition,type KpiDefinitionInput} from './custom-kpi.js';

const offline={externalEffectsAuthorized:false as const};
const json=(v:unknown)=>v as Prisma.InputJsonValue;
function need(identity:VerifiedIdentity,p:PermissionId){if(!holdsFine(identity,p))throw new ForbiddenException('Marketing permission denied: '+p);}
function exact(raw:unknown,required:readonly string[],optional:readonly string[]=[]){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException('Body must be an object');
 const o=raw as Record<string,unknown>;
 const missing=required.filter(k=>!Object.hasOwn(o,k)),unknown=Object.keys(o).filter(k=>![...required,...optional].includes(k));
 if(missing.length||unknown.length)throw new BadRequestException((missing.length?'Missing field(s) '+missing.join(', ')+'. ':'')+(unknown.length?'Unknown field(s) '+unknown.join(', '):''));
 return o;
}
const ver=(v:unknown,min=0)=>{if(!Number.isSafeInteger(v)||(v as number)<min)throw new BadRequestException('expectedVersion must be a whole number');return v as number;};
const idOf=(v:unknown)=>{if(typeof v!=='string'||!/^[A-Za-z0-9_-]{3,160}$/.test(v))throw new BadRequestException('Invalid id');return v;};
const reasonOf=(v:unknown)=>{if(typeof v!=='string'||v.trim().length<5||v.length>1000)throw new BadRequestException('reason: 5-1000 characters');return v.trim();};
const digest=(v:unknown)=>'sha256:'+createHash('sha256').update(JSON.stringify(v)).digest('hex');

/** WF72: objects that take custom field values, with their owner table and permissions. */
export const CUSTOM_FIELD_OBJECTS={
 CAMPAIGN:{label:'Campaign',view:'campaign:view',edit:'campaign:edit'},
 TASK:{label:'Task',view:'tasks:view',edit:'tasks:manage'},
 EVENT:{label:'Event',view:'events:view',edit:'events:manage'},
 ASSET:{label:'Creative asset',view:'creative:view',edit:'creative:edit'},
 LEAD:{label:'Lead',view:'leads:view',edit:'leads:manage'},
 ENGAGEMENT:{label:'Professional engagement',view:'engagements:view',edit:'engagements:manage'},
} as const satisfies Record<string,{label:string;view:PermissionId;edit:PermissionId}>;
type ObjectType=keyof typeof CUSTOM_FIELD_OBJECTS;
const objectTypeOf=(v:unknown):ObjectType=>{
 if(typeof v!=='string'||!Object.hasOwn(CUSTOM_FIELD_OBJECTS,v))throw new BadRequestException('objectType must be one of '+Object.keys(CUSTOM_FIELD_OBJECTS).join(', '));
 return v as ObjectType;
};
/** Recent owner objects of a type (id + human label), read from the owning table only. */
async function ownerObjects(tx:Prisma.TransactionClient,org:string,t:ObjectType,objectId?:string):Promise<{id:string;label:string}[]>{
 const where={organizationId:org,...(objectId?{id:objectId}:{})};
 const take=objectId?1:50;
 switch(t){
  case 'CAMPAIGN':return(await tx.campaign.findMany({where,select:{id:true,name:true},orderBy:{updatedAt:'desc'},take})).map(x=>({id:x.id,label:x.name}));
  case 'TASK':return(await tx.workflowExecution.findMany({where:{...where,workflowType:WORK_TYPE},select:{id:true,input:true},orderBy:{updatedAt:'desc'},take}))
   .map(x=>({id:x.id,label:String((x.input as {title?:string}|null)?.title??'Task')}));
  case 'EVENT':return(await tx.marketingEvent.findMany({where,select:{id:true,title:true},orderBy:{updatedAt:'desc'},take})).map(x=>({id:x.id,label:x.title}));
  case 'ASSET':return(await tx.creativeAsset.findMany({where,select:{id:true,title:true},orderBy:{updatedAt:'desc'},take})).map(x=>({id:x.id,label:x.title}));
  case 'LEAD':return(await tx.marketingLeadRecord.findMany({where,select:{id:true,name:true,company:true},orderBy:{updatedAt:'desc'},take}))
   .map(x=>({id:x.id,label:x.name+(x.company?' ('+x.company+')':'')}));
  case 'ENGAGEMENT':return(await tx.professionalEngagement.findMany({where,select:{id:true,engagementType:true,plannedDate:true},orderBy:{updatedAt:'desc'},take}))
   .map(x=>({id:x.id,label:x.engagementType.toLowerCase().replace(/_/g,' ')+' · '+x.plannedDate.toISOString().slice(0,10)}));
 }
}

/**
 * Close-out K10: staged configuration release (WF73), custom field values (WF72) and custom
 * KPIs (WF75). Extends the existing owners: SettingsService stays the only settings writer,
 * X4's MarketingConfigPackage stays the release record, ApprovalService decides every review.
 */
@Injectable()
export class ConfigReportingService{
 constructor(private readonly db:PrismaService,private readonly settings:SettingsService){}

 // ── WF73: apply and roll back an independently approved configuration package ──
 async releaseHistory(identity:VerifiedIdentity,packageId:unknown){
  need(identity,'config:view');
  const org=identity.organizationId,pid=idOf(packageId);
  return withMarketingTenant(this.db,org,async tx=>{
   const p=await tx.marketingConfigPackage.findFirst({where:{organizationId:org,id:pid}});
   if(!p)throw new NotFoundException('Configuration package not found');
   const history=await tx.configReleaseApplication.findMany({where:{organizationId:org,packageId:pid},orderBy:{createdAt:'asc'}});
   return{package:p,history,...offline};
  });
 }
 async releaseApply(identity:VerifiedIdentity,packageId:unknown,raw:unknown){
  need(identity,'config:manage');
  const b=exact(raw,['expectedVersion']),org=identity.organizationId,pid=idOf(packageId),expected=ver(b.expectedVersion,1);
  return withMarketingTenant(this.db,org,async tx=>{
   await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'x4:'+org}))::text`;
   const p=await tx.marketingConfigPackage.findFirst({where:{organizationId:org,id:pid}});
   if(!p)throw new NotFoundException('Configuration package not found');
   if(p.version!==expected)throw new ConflictException('Package changed since you opened it; reload');
   if(p.status!=='REVIEW_ACCEPTED_NOT_APPLIED')throw new ConflictException('Only an independently approved, not yet applied package can be applied');
   const approval=p.approvalId?await tx.approval.findFirst({where:{organizationId:org,id:p.approvalId}}):null;
   if(!approval||approval.decision!=='APPROVED'||approval.objectType!==GOVERNED_PREFIX+'MarketingConfigPackage'||approval.objectId!==p.id)
    throw new ForbiddenException('The package has no matching independent approval');
   const changes=p.changes as {baseVersion:number;before:Record<string,unknown>;patch:Record<string,unknown>};
   const doc=await tx.settingsDocument.findUnique({where:{organizationId_scope_scopeRef:{organizationId:org,scope:'ORGANIZATION',scopeRef:''}}});
   const before=doc?.version??0;
   if(before!==changes.baseVersion)throw new ConflictException('Settings changed after this package was reviewed; create and review a fresh package');
   const current=await effectiveSettingsInTransaction(tx,org);
   const previous=Object.fromEntries(Object.keys(changes.patch).map(k=>[k,current[k]]));
   const saved=await this.settings.updateInTransaction(tx,identity,{scope:'ORGANIZATION',ref:'',expectedVersion:before,patch:changes.patch});
   const verification=await this.verify(tx,org,changes.patch);
   const row=await tx.configReleaseApplication.create({data:{organizationId:org,packageId:p.id,action:'APPLY',settingsVersionBefore:before,settingsVersionAfter:saved.version,
    before:json(previous),after:json(changes.patch),verification:json(verification),reason:'Applied after independent approval '+approval.id,actorId:identity.userId}});
   const changed=await tx.marketingConfigPackage.updateMany({where:{organizationId:org,id:p.id,version:expected},data:{status:'APPLIED',version:{increment:1}}});
   if(changed.count!==1)throw new ConflictException('Package changed concurrently');
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:'CONFIG_RELEASE_APPLIED',objectType:'MarketingConfigPackage',
    objectId:p.id,correlationId:row.id,before:json({settingsVersion:before,values:previous}),after:json({settingsVersion:saved.version,values:changes.patch,verification})}});
   return{packageId:p.id,status:'APPLIED',settingsVersion:saved.version,verification,applicationId:row.id,...offline};
  });
 }
 async releaseRollback(identity:VerifiedIdentity,packageId:unknown,raw:unknown){
  need(identity,'config:manage');
  const b=exact(raw,['expectedVersion','reason']),org=identity.organizationId,pid=idOf(packageId),expected=ver(b.expectedVersion,1),reason=reasonOf(b.reason);
  return withMarketingTenant(this.db,org,async tx=>{
   await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'x4:'+org}))::text`;
   const p=await tx.marketingConfigPackage.findFirst({where:{organizationId:org,id:pid}});
   if(!p)throw new NotFoundException('Configuration package not found');
   if(p.version!==expected)throw new ConflictException('Package changed since you opened it; reload');
   if(p.status!=='APPLIED')throw new ConflictException('Only an applied package can be rolled back');
   const applied=await tx.configReleaseApplication.findFirst({where:{organizationId:org,packageId:p.id,action:'APPLY'},orderBy:{createdAt:'desc'}});
   if(!applied)throw new ConflictException('No application record for this package');
   const doc=await tx.settingsDocument.findUnique({where:{organizationId_scope_scopeRef:{organizationId:org,scope:'ORGANIZATION',scopeRef:''}}});
   const now=doc?.version??0;
   if(now!==applied.settingsVersionAfter)throw new ConflictException('Settings changed after this release was applied; roll back with a new reviewed package instead');
   const restore=applied.before as Record<string,unknown>;
   const saved=await this.settings.updateInTransaction(tx,identity,{scope:'ORGANIZATION',ref:'',expectedVersion:now,patch:restore});
   const verification=await this.verify(tx,org,restore);
   const row=await tx.configReleaseApplication.create({data:{organizationId:org,packageId:p.id,action:'ROLLBACK',settingsVersionBefore:now,settingsVersionAfter:saved.version,
    before:applied.after as Prisma.InputJsonValue,after:json(restore),verification:json(verification),reason,actorId:identity.userId}});
   const changed=await tx.marketingConfigPackage.updateMany({where:{organizationId:org,id:p.id,version:expected},data:{status:'ROLLED_BACK',version:{increment:1}}});
   if(changed.count!==1)throw new ConflictException('Package changed concurrently');
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:'CONFIG_RELEASE_ROLLED_BACK',objectType:'MarketingConfigPackage',
    objectId:p.id,correlationId:row.id,after:json({settingsVersion:saved.version,restored:restore,reason,verification})}});
   return{packageId:p.id,status:'ROLLED_BACK',settingsVersion:saved.version,verification,applicationId:row.id,...offline};
  });
 }
 /** Post-change monitoring: read the effective settings back and compare every changed key. */
 private async verify(tx:Prisma.TransactionClient,org:string,expected:Record<string,unknown>){
  const eff=await effectiveSettingsInTransaction(tx,org);
  const mismatches=Object.keys(expected).filter(k=>JSON.stringify(eff[k])!==JSON.stringify(expected[k]));
  return{checkedKeys:Object.keys(expected),mismatches,ok:mismatches.length===0,checkedAt:new Date().toISOString()};
 }

 // ── WF72: custom field values on owner objects ──
 async customFields(identity:VerifiedIdentity,objectTypeRaw:unknown){
  const t=objectTypeOf(objectTypeRaw);need(identity,CUSTOM_FIELD_OBJECTS[t].view);
  const org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   const definitions=await tx.marketingFieldDefinition.findMany({where:{organizationId:org,objectType:t},orderBy:{key:'asc'},take:100});
   const objects=await ownerObjects(tx,org,t);
   const values=objects.length?await tx.customFieldValue.findMany({where:{organizationId:org,objectType:t,objectId:{in:objects.map(o=>o.id)}}}):[];
   return{objectType:t,label:CUSTOM_FIELD_OBJECTS[t].label,definitions,canEdit:holdsFine(identity,CUSTOM_FIELD_OBJECTS[t].edit),
    objects:objects.map(o=>{const v=values.find(x=>x.objectId===o.id);return{...o,values:v?.values??{},version:v?.version??0};}),...offline};
  });
 }
 async saveCustomFields(identity:VerifiedIdentity,objectTypeRaw:unknown,objectIdRaw:unknown,raw:unknown){
  const t=objectTypeOf(objectTypeRaw);need(identity,CUSTOM_FIELD_OBJECTS[t].edit);
  const b=exact(raw,['expectedVersion','values']),org=identity.organizationId,objectId=idOf(objectIdRaw),expected=ver(b.expectedVersion);
  if(!b.values||typeof b.values!=='object'||Array.isArray(b.values))throw new BadRequestException('values must be an object keyed by field');
  const input=b.values as Record<string,unknown>;
  return withMarketingTenant(this.db,org,async tx=>{
   if(!(await ownerObjects(tx,org,t,objectId)).length)throw new NotFoundException(CUSTOM_FIELD_OBJECTS[t].label+' not found');
   const definitions=await tx.marketingFieldDefinition.findMany({where:{organizationId:org,objectType:t},take:100});
   const unknown=Object.keys(input).filter(k=>!definitions.some(d=>d.key===k));
   if(unknown.length)throw new BadRequestException('Unknown custom field(s) '+unknown.join(', '));
   const values:Record<string,unknown>={};
   for(const d of definitions){
    try{const v=validateCustomValue(d,input[d.key]);if(v!==null)values[d.key]=v;}
    catch(e){throw new BadRequestException(d.label+': '+(e instanceof Error?e.message:'invalid'));}
   }
   const prior=await tx.customFieldValue.findUnique({where:{organizationId_objectType_objectId:{organizationId:org,objectType:t,objectId}}});
   if((prior?.version??0)!==expected)throw new ConflictException('Custom fields changed since you opened them; reload');
   const row=prior
    ?await tx.customFieldValue.update({where:{id:prior.id},data:{values:json(values),updatedBy:identity.userId,version:{increment:1}}})
    :await tx.customFieldValue.create({data:{organizationId:org,objectType:t,objectId,values:json(values),updatedBy:identity.userId}});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:'CUSTOM_FIELDS_SAVED',objectType:t,objectId,
    correlationId:row.id,before:json(prior?.values??{}),after:json(values)}});
   return{objectType:t,objectId,values:row.values,version:row.version,...offline};
  });
 }

 // ── WF75: custom KPI lifecycle over the governed metric catalog ──
 async kpis(identity:VerifiedIdentity,now=new Date()){
  need(identity,'reports:view');
  const org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   const rows=await tx.customKpiDefinition.findMany({where:{organizationId:org},orderBy:{updatedAt:'desc'},take:200});
   const out=[];
   for(const r of rows){
    const d=r.definition as KpiDefinitionInput,metric=metricById(d.metricId);
    const visible=!!metric&&holdsFine(identity,metric.permission);
    out.push({...r,metric:metric?{id:metric.id,label:metric.label,unit:metric.unit,source:metric.source,simulated:metric.simulated}:null,
     result:r.status==='APPROVED'?(visible?await evaluateKpi(tx,org,d,now):{status:'PERMISSION_REQUIRED',permission:metric?.permission??null}):null});
   }
   return{kpis:out,catalog:METRIC_CATALOG.map(m=>({id:m.id,label:m.label,unit:m.unit,source:m.source,permission:m.permission,filters:m.filters,simulated:m.simulated,
    description:m.description})),...offline};
  });
 }
 /** Approved KPI values for the dashboard source and the report (caller's permission applies per metric). */
 async approvedValues(identity:VerifiedIdentity,now=new Date()){
  const all=await this.kpis(identity,now);
  return all.kpis.filter(k=>k.status==='APPROVED').map(k=>({id:k.id,name:k.name,metric:k.metric,result:k.result}));
 }
 async saveKpi(identity:VerifiedIdentity,raw:unknown){
  need(identity,'reports:manage');
  const b=exact(raw,['expectedVersion','definition'],['id']),org=identity.organizationId,expected=ver(b.expectedVersion);
  const d=parseKpiDefinition(b.definition);
  const metric=metricById(d.metricId)!;
  need(identity,metric.permission);
  return withMarketingTenant(this.db,org,async tx=>{
   let row;
   if(b.id===undefined){
    if(expected!==0)throw new ConflictException('New KPIs use expectedVersion 0');
    row=await tx.customKpiDefinition.create({data:{organizationId:org,name:d.name,definition:json(d),createdBy:identity.userId}});
   }else{
    const prior=await tx.customKpiDefinition.findFirst({where:{organizationId:org,id:idOf(b.id)}});
    if(!prior)throw new NotFoundException('KPI not found');
    if(prior.status!=='DRAFT')throw new ConflictException('Only a draft KPI can be edited; retire it and create a new one');
    const changed=await tx.customKpiDefinition.updateMany({where:{organizationId:org,id:prior.id,version:expected},data:{name:d.name,definition:json(d),version:{increment:1}}});
    if(changed.count!==1)throw new ConflictException('KPI changed since you opened it; reload');
    row=await tx.customKpiDefinition.findFirstOrThrow({where:{organizationId:org,id:prior.id}});
   }
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:'CUSTOM_KPI_SAVED',objectType:'CustomKpiDefinition',objectId:row.id,
    correlationId:row.id,after:json({definition:d,version:row.version})}});
   return{...row,...offline};
  });
 }
 async kpiAction(identity:VerifiedIdentity,id:unknown,action:'submit'|'decide'|'retire',raw:unknown){
  need(identity,'reports:manage');
  const b=action==='decide'?exact(raw,['expectedVersion','decision'],['rationale']):action==='retire'?exact(raw,['expectedVersion','reason']):exact(raw,['expectedVersion']);
  const org=identity.organizationId,kid=idOf(id),expected=ver(b.expectedVersion,1);
  return withMarketingTenant(this.db,org,async tx=>{
   const k=await tx.customKpiDefinition.findFirst({where:{organizationId:org,id:kid}});
   if(!k)throw new NotFoundException('KPI not found');
   if(k.version!==expected)throw new ConflictException('KPI changed since you opened it; reload');
   const scopeDigest=digest(['custom-kpi',k.id,k.version+(action==='submit'?1:0),k.definition]);
   let data:Prisma.CustomKpiDefinitionUpdateManyMutationInput,after:Record<string,unknown>;
   if(action==='submit'){
    if(k.status!=='DRAFT')throw new ConflictException('Only a draft KPI can be submitted');
    if(k.createdBy!==identity.userId)throw new ForbiddenException('The KPI author submits it for review');
    const a=await createGovernedApproval(tx,{organizationId:org,objectType:'CustomKpi',objectId:k.id,scopeDigest,requestedBy:identity.userId,
     requiredAuthority:'REPORTS_REVIEW',riskLevel:'R1',scope:{version:k.version+1,definition:k.definition}});
    data={status:'IN_REVIEW',approvalId:a.id};after={approvalId:a.id};
   }else if(action==='decide'){
    if(k.status!=='IN_REVIEW'||!k.approvalId)throw new ConflictException('KPI is not waiting for review');
    if(b.decision!=='APPROVED'&&b.decision!=='REJECTED')throw new BadRequestException('decision: APPROVED or REJECTED');
    const a=await decideGovernedApproval(tx,{organizationId:org,approvalId:k.approvalId,objectType:'CustomKpi',objectId:k.id,
     scopeDigest:digest(['custom-kpi',k.id,k.version,k.definition]),deciderUserId:identity.userId,decision:b.decision,rationale:typeof b.rationale==='string'?b.rationale:''});
    data={status:a.decision==='APPROVED'?'APPROVED':'DRAFT'};after={decision:a.decision};
   }else{
    if(k.status!=='APPROVED'&&k.status!=='DRAFT')throw new ConflictException('KPI cannot be retired from '+k.status.toLowerCase());
    data={status:'RETIRED'};after={reason:reasonOf(b.reason)};
   }
   const changed=await tx.customKpiDefinition.updateMany({where:{organizationId:org,id:k.id,version:expected},data:{...data,version:{increment:1}}});
   if(changed.count!==1)throw new ConflictException('KPI changed concurrently');
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:'CUSTOM_KPI_'+action.toUpperCase(),objectType:'CustomKpiDefinition',
    objectId:k.id,correlationId:k.id,before:{status:k.status},after:json({status:data.status,...after})}});
   return{...await tx.customKpiDefinition.findFirstOrThrow({where:{organizationId:org,id:k.id}}),...offline};
  });
 }
}
