import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import type {VerifiedIdentity} from './oidc-identity.js';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {authorize,exact,choice,identifier,integer,assertVersion,str,json,hash,offline} from './x1-work-planning-domain.js';
import {mappedRows} from './y2-admin-domain.js';
import {saveEventIn} from './x2-event-operations.js';
import {eventTypes} from './x2-events-field-domain.js';
import {SyntheticAudienceEmailService} from './synthetic-audience-email.service.js';
import {createGovernedApproval,decideGovernedApproval} from './approval.service.js';
import {auditY2,y2lock} from './y2-admin-operations.js';
// Close-out Z5b
import {createImportedProductIn,updateImportedProductIn} from './marketing-catalog.service.js';
type Kind='PRODUCT'|'CONTACT'|'EVENT';
type Row={line:number;values:Record<string,string>;key:string;error:string|null};
const fields:Record<Kind,string[]>={PRODUCT:['code','name','vendor'],CONTACT:['fixtureKey','brandId','consentEvidence'],
 EVENT:['title','eventType','startsAt','endsAt','timeZone','capacity','purpose','audience','venue']};
const normalize=(s:string)=>s.trim().toLowerCase();
const updateFields=['targetId','expectedVersion'] as const;
const batchSize=100;
const maxImportRows=10000;
// Each bounded commit checks native permissions and writes row-level audit evidence under FORCE RLS.
const batchCommitTimeoutMs=20_000;

function updateTarget(values:Record<string,string>){
 if(!values.targetId&&!values.expectedVersion)return null;
  if(!values.expectedVersion||!/^(0|[1-9]\d*)$/.test(values.expectedVersion))throw new BadRequestException('Expected native record version is required');
 return {id:identifier(values.targetId),version:integer(Number(values.expectedVersion),0)};
}
function validate(kind:Kind,values:Record<string,string>){
 if(kind==='PRODUCT'){
  const code=identifier(values.code);
  str(values.name,160);str(values.vendor,160,0);
  return normalize(code);
 }
 if(kind==='CONTACT'){
  const fixture=identifier(values.fixtureKey);identifier(values.brandId);
  if(!fixture.startsWith('fixture-'))throw new BadRequestException('Synthetic fixture reference required; no personal data');
  if(values.consentEvidence&&!/^fixture-[A-Za-z0-9_-]{12,100}$/.test(values.consentEvidence))
   throw new BadRequestException('Only explicit synthetic consent evidence allowed');
  return normalize(values.brandId!+':'+fixture);
 }
 choice(values.eventType,eventTypes);
 const start=new Date(values.startsAt!),end=new Date(values.endsAt!);
 if(!Number.isFinite(start.getTime())||!Number.isFinite(end.getTime())||end<=start)throw new BadRequestException('Invalid event dates');
 new Intl.DateTimeFormat('en-US',{timeZone:values.timeZone});
 integer(Number(values.capacity),1,10000);
 str(values.title,160);str(values.purpose,2000);str(values.audience,160);str(values.venue,200);
 return normalize(values.title!)+':'+start.toISOString();
}
export function importRows(kind:Kind,csv:unknown,mapping:unknown):Row[]{
 const seen=new Set<string>(),targets=new Set<string>();
 return mappedRows(csv,mapping,fields[kind],updateFields,maxImportRows).map(r=>{
  let key='',error:string|null=null;
  try{
   key=validate(kind,r.values);
   const target=updateTarget(r.values);
   if(target&&kind==='CONTACT'&&!r.values.consentEvidence)throw new BadRequestException('Synthetic consent evidence is required for contact updates');
   if(target&&kind!=='CONTACT'&&target.version===0)throw new BadRequestException('A positive native record version is required');
   if(seen.has(key)||target&&targets.has(target.id))throw new BadRequestException('Duplicate normalized key or update target');
   seen.add(key);
   if(target)targets.add(target.id);
  }
  catch(e){error=e instanceof Error?e.message:'Invalid row';}
  return {...r,key,error};
 });
}
export class Y2ImportOperations{
 constructor(private readonly db:PrismaService,private readonly audience:SyntheticAudienceEmailService){}
 async list(a:VerifiedIdentity){
  return withMarketingTenant(this.db,a.organizationId,async tx=>{
   await authorize(tx,a,'config:view');
   const imports=await tx.masterDataImport.findMany({where:{organizationId:a.organizationId},take:100,orderBy:{createdAt:'desc'}});
   return {imports:imports.map(({rows,...r})=>({...r,rowCount:(rows as unknown as Row[]).length})),fields,updateFields,maxImportRows,...offline};
  });
 }
 // Close-out Z5b
 async preview(a:VerifiedIdentity,id:string,raw:unknown){
  const query=exact(raw,[],['batch']);
  const batch=query.batch===undefined?0:integer(Number(query.batch),0,maxImportRows/batchSize-1);
  if(query.batch!==undefined&&String(batch)!==query.batch)throw new BadRequestException('Invalid import batch');
  return withMarketingTenant(this.db,a.organizationId,async tx=>{
   await authorize(tx,a,'config:manage');
   const row=await tx.masterDataImport.findFirst({
    where:{organizationId:a.organizationId,id:identifier(id)},select:{rows:true,version:true,status:true},
   });
   if(!row)throw new NotFoundException('Import not found');
   const rows=row.rows as unknown as Row[];
   const preview=rows.slice(batch*batchSize,(batch+1)*batchSize);
   if(!preview.length)throw new BadRequestException('Batch outside import');
   return {batch,rowCount:rows.length,rows:preview,version:row.version,status:row.status,...offline};
  });
 }
 async stage(a:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['kind','csv','mapping']),kind=choice(b.kind,['PRODUCT','CONTACT','EVENT'] as const);
  const rows=importRows(kind,b.csv,b.mapping);
  return withMarketingTenant(this.db,a.organizationId,async tx=>{
   await authorize(tx,a,'config:manage');
   const row=await tx.masterDataImport.create({data:{organizationId:a.organizationId,kind,rows:json(rows),status:'DRAFT',createdBy:a.userId}});
   await auditY2(tx,a,'IMPORT_STAGED','MasterDataImport',row.id,{rows:rows.length,invalid:rows.filter(r=>r.error).length});
   return {id:row.id,version:row.version,kind,rows:rows.slice(0,batchSize),rowCount:rows.length,
    invalidCount:rows.filter(item=>item.error).length,...offline};
  });
 }
 async action(a:VerifiedIdentity,id:string,raw:unknown){
  const b=exact(raw,['expectedVersion','action'],['decision','rationale','batch']);
  const action=choice(b.action,['SUBMIT','DECIDE','COMMIT'] as const),org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'config:manage');
   await y2lock(tx,org,'import:'+id);
   const row=await tx.masterDataImport.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!row)throw new NotFoundException('Import not found');
   const rows=row.rows as unknown as Row[];
   const kind=row.kind as Kind;
   if(action==='COMMIT'){
    const batch=integer(b.batch,0,maxImportRows/batchSize-1),commandId='y2-import:'+id+':'+batch;
    assertVersion(row,b.expectedVersion);
    const prior=await tx.commandReceipt.findFirst({where:{organizationId:org,commandId}});
    if(prior)return {...prior.response as object,replayed:true,...offline};
    if(row.status!=='APPROVED')throw new ConflictException('Approved import required');
    await y2lock(tx,org,'import-kind:'+kind);
    const slice=rows.slice(batch*batchSize,(batch+1)*batchSize);
    if(!slice.length)throw new BadRequestException('Batch outside import');
    const outcomes=[];
    for(const item of slice){
     if(item.error){
      outcomes.push({line:item.line,status:'FAILED',reason:item.error});
      continue;
     }
     // A row's native writes and audit entries either commit together or are cleared.
     await tx.$executeRaw`SAVEPOINT y2_import_row`;
     try{
      outcomes.push(await this.commitRow(tx,a,kind,item));
     }catch(error){
      if(!(error instanceof BadRequestException||error instanceof ConflictException||error instanceof NotFoundException)){
       throw error;
      }
      await tx.$executeRaw`ROLLBACK TO SAVEPOINT y2_import_row`;
      outcomes.push({line:item.line,status:'FAILED',reason:error.message,httpStatus:error.getStatus()});
     }
     await tx.$executeRaw`RELEASE SAVEPOINT y2_import_row`;
    }
    const result={batch,rows:outcomes,created:outcomes.filter(x=>x.status==='CREATED').length,
     skipped:outcomes.filter(x=>x.status==='SKIPPED').length,failed:outcomes.filter(x=>x.status==='FAILED').length,
     updated:outcomes.filter(x=>x.status==='UPDATED').length};
    await tx.commandReceipt.create({data:{organizationId:org,commandId,commandType:'Y2_IMPORT_BATCH',
     correlationId:row.id,status:'COMPLETED',response:json(result)}});
    await auditY2(tx,a,'IMPORT_COMMITTED','MasterDataImport',id,result);
    return {...result,replayed:false,...offline};
   }
   assertVersion(row,b.expectedVersion);
   if(action==='SUBMIT'){
    if(row.status!=='DRAFT'||row.createdBy!==a.userId)throw new ConflictException('Creator draft required');
    const approval=await createGovernedApproval(tx,{organizationId:org,objectType:'MasterDataImport',objectId:id,
     scopeDigest:hash([row.id,row.kind,row.rows,row.version+1]),requestedBy:a.userId,requiredAuthority:'CONFIG_REVIEW',
     riskLevel:'R1',scope:{version:row.version+1}});
    const updated=await tx.masterDataImport.update({where:{id},data:{status:'IN_REVIEW',approvalId:approval.id,version:{increment:1}}});
    await auditY2(tx,a,'IMPORT_SUBMITTED','MasterDataImport',id,{version:updated.version});
    return {...updated,rows:undefined,...offline};
   }
   if(row.status!=='IN_REVIEW'||!row.approvalId)throw new ConflictException('Pending review required');
   const decision=choice(b.decision,['APPROVED','REJECTED'] as const);
   await decideGovernedApproval(tx,{organizationId:org,objectType:'MasterDataImport',objectId:id,
    approvalId:row.approvalId,scopeDigest:hash([row.id,row.kind,row.rows,row.version]),deciderUserId:a.userId,decision,rationale:str(b.rationale,2000,3)});
   const updated=await tx.masterDataImport.update({where:{id},data:{status:decision,version:{increment:1}}});
   await auditY2(tx,a,'IMPORT_DECIDED','MasterDataImport',id,{decision});
   return {...updated,rows:undefined,...offline};
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,
   ...(action==='COMMIT'?{timeout:batchCommitTimeoutMs}:{})});
 }

 private async commitRow(tx:Prisma.TransactionClient,a:VerifiedIdentity,kind:Kind,item:Row){
  const org=a.organizationId;
  const v=item.values;
  const line=item.line;
  const target=updateTarget(v);
  if(kind==='PRODUCT'){
   if(target){
    const product=await updateImportedProductIn(tx,a,target.id,target.version,v);
    return {line,status:'UPDATED',id:product.id,version:product.version};
   }
   const duplicate=await tx.marketingProduct.findFirst({where:{organizationId:org,code:{equals:v.code!,mode:'insensitive'}}});
   if(duplicate)return {line,status:'SKIPPED',id:duplicate.id,reason:'Existing code retained'};
   const product=await createImportedProductIn(tx,a,v);
   return {line,status:'CREATED',id:product.id};
  }
  if(kind==='CONTACT'){
   const brandId=identifier(v.brandId);
   if(!await tx.brand.findFirst({where:{organizationId:org,id:brandId,status:'ACTIVE'}})){
    return {line,status:'FAILED',reason:'Unknown tenant brand'};
   }
   const contactKey='y2-contact:'+hash(item.key);
   const existing=await tx.commandReceipt.findFirst({where:{organizationId:org,commandId:contactKey}});
   if(target){
    if(existing?.correlationId!==target.id)throw new NotFoundException('Mapped synthetic contact fixture not in tenant');
    const latest=await tx.marketingSyntheticConsent.findFirst({
     where:{organizationId:org,contactId:target.id},orderBy:{sequence:'desc'},select:{sequence:true},
    });
    if((latest?.sequence??0)!==target.version)throw new ConflictException('Synthetic consent sequence changed');
    const consent=await this.audience.recordSyntheticConsentIn(tx,org,a,target.id,
     {action:'SIMULATED_OPT_IN',requestKey:v.consentEvidence,channel:'EMAIL'});
    return {line,status:consent.replayed?'SKIPPED':'UPDATED',id:target.id,version:consent.sequence,syntheticOnly:true};
   }
   if(existing)return {line,status:'SKIPPED',reason:'Synthetic fixture already imported'};
   const contact=await this.audience.createSyntheticContactIn(tx,org,a,{brandId});
   if(v.consentEvidence)await this.audience.recordSyntheticConsentIn(tx,org,a,contact.contactId,
    {action:'SIMULATED_OPT_IN',requestKey:v.consentEvidence,channel:'EMAIL'});
   await tx.commandReceipt.create({data:{organizationId:org,commandId:contactKey,commandType:'Y2_CONTACT_IMPORT',
    correlationId:contact.contactId,status:'COMPLETED',response:json({id:contact.contactId})}});
   return {line,status:'CREATED',id:contact.contactId,consentMissing:!v.consentEvidence};
  }
  const startsAt=new Date(v.startsAt!).toISOString();
  const endsAt=new Date(v.endsAt!).toISOString();
  const duplicate=await tx.marketingEvent.findFirst({
   where:{organizationId:org,title:{equals:v.title!,mode:'insensitive'},startsAt:new Date(startsAt),
    ...(target?{id:{not:target.id}}:{})}
  });
  if(duplicate){
   if(target)throw new ConflictException('Another tenant event uses the mapped title and start');
   return {line,status:'SKIPPED',id:duplicate.id};
  }
  const prior=target?await tx.marketingEvent.findFirst({where:{organizationId:org,id:target.id}}):null;
  if(target&&!prior)throw new NotFoundException('Tenant event not found');
  const event=await saveEventIn(tx,a,{...(target?{id:target.id}:{}),title:v.title,eventType:v.eventType,purpose:v.purpose,audience:v.audience,
   venue:v.venue,virtual:prior?.virtual??v.eventType==='WEBINAR',startsAt,endsAt,timeZone:v.timeZone,capacity:Number(v.capacity),
   goals:prior?.goals??{leads:0,meetings:0,attendance:0,pipelineMinor:0},budget:prior?.budget??[],expectedVersion:target?.version??0});
  return {line,status:target?'UPDATED':'CREATED',id:event.id,version:event.version};
 }
}
