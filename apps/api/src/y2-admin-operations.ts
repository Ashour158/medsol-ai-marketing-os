import {CURRENCY_CODE} from '@medsol/contracts';
import {BadRequestException,ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {mkdir,open,unlink} from 'node:fs/promises';
import {constants} from 'node:fs';
import {resolve} from 'node:path';
import type {VerifiedIdentity} from './oidc-identity.js';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {authorize,exact,str,identifier,integer,choice,json,hash,offline,assertVersion,record,list,date} from './x1-work-planning-domain.js';
import {GOVERNED_PREFIX,createGovernedApproval,decideGovernedApproval} from './approval.service.js';
import {lockSeats} from './y2-seat-entitlement.js';
import {businessCalendar,documentBytes,fileDigest,openFile,sealFile,storageKey} from './y2-admin-domain.js';
import {DOCX_MIME,extractDocumentText} from './media-render.js';
import {MarketingLearningService} from './marketing-learning.service.js';
import {effectiveSettingsInTransaction} from './settings.service.js';
import {kitCatalog} from './x4-admin-operations.js';
import {addSlaTime,countSlaTime,type SlaPolicy} from './wf69-sla-clock.js';

type Tx=Prisma.TransactionClient;
const opts={isolationLevel:Prisma.TransactionIsolationLevel.Serializable};
export async function auditY2(tx:Tx,a:VerifiedIdentity,action:string,type:string,id:string,data:unknown){
 await tx.auditEvent.create({data:{organizationId:a.organizationId,actorType:'HUMAN',actorId:a.userId,
  action:'Y2_'+action,objectType:type,objectId:id,correlationId:randomUUID(),after:json({data,...offline})}});
}
export async function y2lock(tx:Tx,org:string,key:string){
 await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'y2:'+org+':'+key}))::text`;
}
const directory=()=>{
 const dir=process.env.MARKETING_DOC_STORAGE_DIR;
 if(!dir||!dir.startsWith('/'))throw new ConflictException('Document storage directory not configured');
 return resolve(dir);
};
const pathFor=(key:string)=>{if(!/^[a-f0-9-]{36}$/.test(key))throw new ConflictException('Invalid file reference');return resolve(directory(),key);};
const aad=(org:string,id:string,mime:string)=>JSON.stringify([org,id,mime]);
// Close-out Z6b
export async function loadVaultBytes(row:{organizationId:string;id:string;mime:string;storageKey:string;digest:string;size:number}){
 const f=await open(pathFor(row.storageKey),constants.O_RDONLY|constants.O_NOFOLLOW);
 try{
  const stat=await f.stat();
  if(!stat.isFile()||stat.size!==row.size+28)throw new ConflictException('Document integrity failure');
  return openFile(await f.readFile(),storageKey(),aad(row.organizationId,row.id,row.mime),row.digest,row.size);
 }finally{await f.close();}
}
export class Y2AdminOperations{
 constructor(private readonly db:PrismaService,private readonly learning:MarketingLearningService){}
 private tx<T>(a:VerifiedIdentity,fn:(tx:Tx)=>Promise<T>){return withMarketingTenant(this.db,a.organizationId,fn,opts);}
 async entitlement(a:VerifiedIdentity,raw?:unknown){
  return this.tx(a,async tx=>{
   await authorize(tx,a,raw===undefined?'settings:view':'settings:manage');
   const org=a.organizationId;
   await lockSeats(tx,org);
   const prior=await tx.tenantEntitlement.findUnique({where:{organizationId:org}});
   const occupied=await tx.user.count({where:{organizationId:org,disabledAt:null}});
   const campaignCount=await tx.campaign.count({where:{organizationId:org,status:{not:'ARCHIVED'}}});
   if(raw===undefined)return {entitlement:prior,occupied,campaignCount,...offline};
   const b=exact(raw,['plan','seatLimit','features','expectedVersion'],['campaignLimit','agentRunMonthlyLimit']);
   if((prior?.version??0)!==integer(b.expectedVersion))throw new ConflictException('Entitlement version changed');
   const seatLimit=integer(b.seatLimit,1,10000);
   if(seatLimit<occupied)throw new ConflictException('Seat limit below current occupancy');
   const features=record(b.features);
   if(Object.keys(features).length>50||Object.entries(features).some(([k,v])=>!/^internal_[a-z0-9_]{1,50}$/.test(k)||typeof v!=='boolean'))
    throw new BadRequestException('Only internal boolean entitlement flags allowed');
   const campaignLimit=b.campaignLimit===undefined?prior?.campaignLimit??null:
    b.campaignLimit===null?null:integer(b.campaignLimit,1,10000);
   if(campaignLimit!==null&&campaignLimit<campaignCount)throw new ConflictException('Campaign limit below current usage');
   const agentRunMonthlyLimit=b.agentRunMonthlyLimit===undefined?prior?.agentRunMonthlyLimit??null:
    b.agentRunMonthlyLimit===null?null:integer(b.agentRunMonthlyLimit,1,10_000_000);
   const data={plan:str(b.plan,80),seatLimit,campaignLimit,agentRunMonthlyLimit,features:json(features)};
   const row=prior?await tx.tenantEntitlement.update({where:{id:prior.id},data:{...data,version:{increment:1}}}):
    await tx.tenantEntitlement.create({data:{organizationId:org,...data}});
   await auditY2(tx,a,'ENTITLEMENT_SAVED','TenantEntitlement',row.id,{seatLimit,campaignLimit,agentRunMonthlyLimit,version:row.version});
   return {entitlement:row,occupied,campaignCount,...offline};
  });
 }
 async manualInvoices(a:VerifiedIdentity,raw?:unknown){
  return this.tx(a,async tx=>{
   await authorize(tx,a,'settings:manage');
   const organizationId=a.organizationId;
   if(raw===undefined)return {invoices:await tx.tenantManualInvoice.findMany({where:{organizationId},
    orderBy:[{issuedOn:'desc'},{id:'desc'}],take:100}),...offline};
   const b=exact(raw,['reference','amountMinor','currency','issuedOn']);
   const reference=str(b.reference,80,2),amountMinor=integer(b.amountMinor,1,2_147_483_647),currency=str(b.currency,3,3);
   const issuedOn=str(b.issuedOn,10,10);
   const timestamp=new Date(issuedOn);
   if(!CURRENCY_CODE.test(currency)||!/^\d{4}-\d{2}-\d{2}$/.test(issuedOn)||
    Number.isNaN(+timestamp)||timestamp.toISOString().slice(0,10)!==issuedOn)
    throw new BadRequestException('Use a currency code and a valid issue date');
   await lockSeats(tx,organizationId);
   const prior=await tx.tenantManualInvoice.findUnique({where:{organizationId_reference:{organizationId,reference}}});
   if(prior){
    if(prior.amountMinor!==amountMinor||prior.currency!==currency||prior.issuedOn!==issuedOn)
     throw new ConflictException('Invoice reference already recorded with different details');
    return {invoice:prior,replayed:true,...offline};
   }
   const entitlement=await tx.tenantEntitlement.findUnique({where:{organizationId},select:{plan:true}});
   if(!entitlement)throw new ConflictException('Configure a tenant plan before recording an invoice');
   const invoice=await tx.tenantManualInvoice.create({data:{organizationId,reference,amountMinor,currency,issuedOn,plan:entitlement.plan}});
   await auditY2(tx,a,'MANUAL_INVOICE_RECORDED','TenantManualInvoice',invoice.id,{reference,amountMinor,currency,issuedOn});
   return {invoice,replayed:false,...offline};
  });
 }
 async deletion(a:VerifiedIdentity,raw?:unknown){
  return this.tx(a,async tx=>{
   await authorize(tx,a,'settings:manage');
   const org=a.organizationId;
   await y2lock(tx,org,'deletion');
   // Close-out Z5b
   if(raw===undefined)return {requests:await tx.tenantDeletionRequest.findMany({
    where:{organizationId:org},orderBy:{createdAt:'desc'},take:100,
   }),deletionExecuted:false,...offline};
   const b=exact(raw,['reason']);
   if(await tx.tenantDeletionRequest.findFirst({where:{organizationId:org,status:{in:['IN_REVIEW','SCHEDULED','READY_FOR_HANDOFF']}}}))
    throw new ConflictException('Deletion request already exists');
   const row=await tx.tenantDeletionRequest.create({data:{organizationId:org,status:'IN_REVIEW',
    requestedBy:a.userId,reason:str(b.reason,2000,12),notBefore:new Date(Date.now()+30*86400000)}});
   const scopeDigest=hash([row.id,row.version,row.reason,row.notBefore.toISOString()]);
   const approval=await createGovernedApproval(tx,{organizationId:org,objectType:'TenantDeletionRequest',objectId:row.id,
    scopeDigest,requestedBy:a.userId,requiredAuthority:'TENANT_ADMIN',riskLevel:'R1',scope:{version:row.version}});
   await auditY2(tx,a,'DELETION_REQUESTED','TenantDeletionRequest',row.id,{notBefore:row.notBefore.toISOString()});
   return {...await tx.tenantDeletionRequest.update({where:{id:row.id},data:{approvalId:approval.id}}),deletionExecuted:false,...offline};
  });
 }
 async decideDeletion(a:VerifiedIdentity,id:string,raw:unknown){
  // Close-out Z5b
  const b=exact(raw,['expectedVersion','decision','rationale'],['readiness']);
  const decision=choice(b.decision,['APPROVED','REJECTED','READY_FOR_HANDOFF','CANCELLED'] as const);
  const rationale=str(b.rationale,2000,3);
  if(decision!=='READY_FOR_HANDOFF'&&b.readiness!==undefined)throw new BadRequestException('Readiness is available only for handoff');
  return this.tx(a,async tx=>{
   await authorize(tx,a,'settings:manage');
   await y2lock(tx,a.organizationId,'deletion');
   const row=await tx.tenantDeletionRequest.findFirst({where:{organizationId:a.organizationId,id:identifier(id)}});
   if(!row)throw new NotFoundException('Deletion request not found');
   assertVersion(row,b.expectedVersion);
   if(decision==='CANCELLED'){
    if(!['SCHEDULED','READY_FOR_HANDOFF'].includes(row.status))throw new ConflictException('An approved offboarding request is required');
    const updated=await tx.tenantDeletionRequest.update({
     where:{id:row.id},data:{status:'CANCELLED',version:{increment:1}},
    });
    await auditY2(tx,a,'OFFBOARDING_CANCELLED','TenantDeletionRequest',row.id,{rationale,previousStatus:row.status});
    return {...updated,deletionExecuted:false,...offline};
   }
   if(decision==='READY_FOR_HANDOFF'){
    if(row.status!=='SCHEDULED'||!row.approvalId)throw new ConflictException('Scheduled offboarding is required');
    if(row.notBefore>new Date())throw new ConflictException('Offboarding waiting period has not elapsed');
    const approval=await tx.approval.findFirst({where:{
     organizationId:a.organizationId,id:row.approvalId,objectType:GOVERNED_PREFIX+'TenantDeletionRequest',objectId:row.id,
     requestedBy:row.requestedBy,decision:'APPROVED',
    }});
    if(!approval?.decidedBy||approval.decidedBy===row.requestedBy)throw new ConflictException('Independent approval is required');
    if(a.userId===row.requestedBy)throw new ForbiddenException('Independent offboarding reviewer required');
    const readiness=exact(b.readiness,['accessReviewRef','retentionReviewRef','handoffOwnerId']);
    const handoffOwnerId=identifier(readiness.handoffOwnerId);
    if(!await tx.user.findFirst({where:{organizationId:a.organizationId,id:handoffOwnerId,disabledAt:null}}))
     throw new BadRequestException('An active tenant handoff owner is required');
    const evidence={
     accessReviewRef:str(readiness.accessReviewRef,500),retentionReviewRef:str(readiness.retentionReviewRef,500),handoffOwnerId,
    };
    const updated=await tx.tenantDeletionRequest.update({
     where:{id:row.id},data:{status:decision,readiness:json({...evidence,reviewedBy:a.userId}),version:{increment:1}},
    });
    await auditY2(tx,a,'OFFBOARDING_HANDOFF_READY','TenantDeletionRequest',row.id,{rationale,approvalId:approval.id,...evidence});
    return {...updated,deletionExecuted:false,...offline};
   }
   if(row.status!=='IN_REVIEW'||!row.approvalId)throw new ConflictException('Pending request required');
   await decideGovernedApproval(tx,{organizationId:a.organizationId,objectType:'TenantDeletionRequest',objectId:row.id,
    approvalId:row.approvalId,scopeDigest:hash([row.id,row.version,row.reason,row.notBefore.toISOString()]),
    deciderUserId:a.userId,decision,rationale});
   const updated=await tx.tenantDeletionRequest.update({where:{id:row.id},data:{status:decision==='APPROVED'?'SCHEDULED':'REJECTED',
    version:{increment:1},notBefore:new Date(Math.max(row.notBefore.getTime(),Date.now()+30*86400000))}});
   await auditY2(tx,a,'DELETION_DECIDED','TenantDeletionRequest',row.id,{status:updated.status});
   return {...updated,deletionExecuted:false,...offline};
  });
 }
 async exportData(a:VerifiedIdentity,raw:unknown){
  exact(raw,[]);
  return this.tx(a,async tx=>{
   await authorize(tx,a,'settings:manage');
   const organizationId=a.organizationId,where={organizationId};
   const [users,products,events,requests,tickets,settings]=await Promise.all([
    tx.user.findMany({where,take:5001,select:{id:true,name:true,email:true,role:true,disabledAt:true}}),
    tx.marketingProduct.findMany({where,take:5001}),
    tx.marketingEvent.findMany({where,take:5001}),
    tx.marketingWorkRequest.findMany({where,take:5001}),
    tx.marketingSupportTicket.findMany({where,take:5001,select:{id:true,title:true,category:true,status:true,createdAt:true}}),
    effectiveSettingsInTransaction(tx,organizationId)]);
   if([users,products,events,requests,tickets].some(x=>x.length>5000))throw new ConflictException('Export exceeds bounded snapshot');
   await auditY2(tx,a,'DATA_EXPORT','Organization',organizationId,{scopes:['users','products','events','requests','tickets','settings']});
   return {users,products,events,requests,tickets,settings,completeTenantExport:false,...offline};
  });
 }
 async calendar(a:VerifiedIdentity,raw?:unknown){
  return this.tx(a,async tx=>{
   await authorize(tx,a,raw===undefined?'settings:view':'settings:manage');
   const org=a.organizationId;
   await y2lock(tx,org,'calendar');
   const prior=await tx.slaCalendarRevision.findFirst({where:{organizationId:org},orderBy:{version:'desc'}});
   if(raw===undefined)return {calendar:prior,...offline};
   const b=exact(raw,['expectedVersion','calendar']);
   if((prior?.version??0)!==integer(b.expectedVersion))throw new ConflictException('Calendar version changed');
   const version=(prior?.version??0)+1,id=randomUUID();
   const c=businessCalendar(b.calendar,id,version);
   const row=await tx.slaCalendarRevision.create({data:{id,organizationId:org,version,calendar:json(c)}});
   await auditY2(tx,a,'CALENDAR_SAVED','SlaCalendarRevision',id,{version});
   return {calendar:row,...offline};
  });
 }
 async exception(a:VerifiedIdentity,id:string,raw:unknown){
  const b=exact(raw,['expectedVersion','action','reason'],['minutes']);
  return this.tx(a,async tx=>{
   await authorize(tx,a,'support:manage');
   const org=a.organizationId;
   await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'x4:'+org}))::text`;
   const row=await tx.marketingSupportTicket.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!row)throw new NotFoundException('Ticket not found');
   assertVersion(row,b.expectedVersion);
   if(!['OPEN','IN_PROGRESS'].includes(row.status))throw new ConflictException('Active ticket required');
   const action=choice(b.action,['PAUSE','RESUME','EXTEND'] as const),reason=str(b.reason,500,3);
   const now=new Date();
   if(row.dueAt<=now&&!row.pausedAt)throw new ConflictException('Breached deadline cannot be reset');
   const events=Array.isArray(row.slaEvents)?row.slaEvents:[];
   if(events.length>=100)throw new ConflictException('SLA exception history limit');
   let pausedAt=row.pausedAt,dueAt=row.dueAt;
   if(action==='PAUSE'){
    if(pausedAt)throw new ConflictException('Already paused');
    pausedAt=now;
   }else if(action==='RESUME'){
    if(!pausedAt)throw new ConflictException('Ticket is not paused');
    const policy=row.slaPolicy as unknown as SlaPolicy|null;
    const remaining=policy?countSlaTime(policy,pausedAt.getTime(),dueAt.getTime()):dueAt.getTime()-pausedAt.getTime();
    dueAt=new Date(policy?addSlaTime(policy,now.getTime(),remaining):now.getTime()+Math.max(0,remaining));
    pausedAt=null;
   }else{
    if(pausedAt)throw new ConflictException('Resume before extension');
    const minutes=integer(b.minutes,1,43200);
    dueAt=new Date(row.slaPolicy?addSlaTime(row.slaPolicy as unknown as SlaPolicy,dueAt.getTime(),minutes*60000):
     dueAt.getTime()+minutes*60000);
   }
   const updated=await tx.marketingSupportTicket.update({where:{id:row.id},data:{dueAt,pausedAt,
    originalDueAt:row.originalDueAt??row.dueAt,slaEvents:json([...events,{action,reason,actor:a.userId,at:now.toISOString()}]),
    version:{increment:1}}});
   await auditY2(tx,a,'SLA_EXCEPTION','MarketingSupportTicket',row.id,{action,reason,dueAt:dueAt.toISOString()});
   return {...updated,...offline};
  });
 }
 async diagnostics(a:VerifiedIdentity,id:string){
  return this.tx(a,async tx=>{
   await authorize(tx,a,'support:manage');
   const org=a.organizationId;
   const row=await tx.marketingSupportTicket.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!row)throw new NotFoundException('Ticket not found');
   const recent=await tx.auditEvent.findMany({where:{organizationId:org,objectId:id},take:30,
    orderBy:{occurredAt:'desc'},select:{action:true,correlationId:true,occurredAt:true}});
   return {requestId:id,status:row.status,dueAt:row.dueAt,pausedAt:row.pausedAt,diagnostics:row.diagnostics,recent,
    workerHealth:await new (await import('./marketing-worker-health.service.js')).MarketingWorkerHealthService(this.db).summary(),...offline};
  });
 }
 async vault(a:VerifiedIdentity){
  return this.tx(a,async tx=>{
   await authorize(tx,a,'knowledge:view');
   const rows=await tx.knowledgeVaultFile.findMany({where:{organizationId:a.organizationId},take:200,
    select:{id:true,name:true,mime:true,size:true,digest:true,status:true,version:true,knowledgeDocumentId:true}});
   // Close-out Z5b
   const linkedIds=rows.flatMap(file=>file.knowledgeDocumentId?[file.knowledgeDocumentId]:[]);
   const linked=linkedIds.length?await tx.knowledgeDocument.findMany({
    where:{organizationId:a.organizationId,id:{in:linkedIds}},select:{id:true,status:true,expiresAt:true},
   }):[];
   return {documents:rows.map(row=>({...row,review:linked.find(document=>document.id===row.knowledgeDocumentId)??null})),...offline};
  });
 }
 async upload(a:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['name','mime','base64']),name=str(b.name,240),mime=str(b.mime,120);
  if(/[\/\\\x00-\x1f]/.test(name))throw new BadRequestException('Safe file name required');
  const bytes=documentBytes(b.base64,mime),key=storageKey(),id=randomUUID(),org=a.organizationId;
  await this.tx(a,tx=>authorize(tx,a,'knowledge:manage'));
  await mkdir(directory(),{recursive:true,mode:0o700});
  const file=await open(pathFor(id),constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);
  try{await file.writeFile(sealFile(bytes,key,aad(org,id,mime)));await file.sync();}
  finally{await file.close();}
  try{
   return await this.tx(a,async tx=>{
    await authorize(tx,a,'knowledge:manage');
    const row=await tx.knowledgeVaultFile.create({data:{id,organizationId:org,name,mime,size:bytes.length,
     digest:fileDigest(bytes),storageKey:id,createdBy:a.userId,status:'QUARANTINED'}});
    await auditY2(tx,a,'VAULT_UPLOADED','KnowledgeVaultFile',id,{size:row.size,digest:row.digest,mime});
    const {storageKey:_,...view}=row;
    return {...view,...offline};
   });
  }catch(e){await unlink(pathFor(id)).catch(()=>undefined);throw e;}
 }
 async download(a:VerifiedIdentity,id:string){
  return this.tx(a,async tx=>{
   await authorize(tx,a,'knowledge:manage');
   const row=await tx.knowledgeVaultFile.findFirst({where:{organizationId:a.organizationId,id:identifier(id)}});
   if(!row)throw new NotFoundException('Document not found');
   if(row.status==='REVOKED')throw new ForbiddenException('Document withdrawn');
   const bytes=await loadVaultBytes(row);
   await auditY2(tx,a,'VAULT_DOWNLOADED','KnowledgeVaultFile',id,{digest:row.digest});
   return {name:row.name,mime:row.mime,base64:bytes.toString('base64'),digest:row.digest,...offline};
  });
 }
 async ingest(a:VerifiedIdentity,id:string,raw:unknown){
  const b=exact(raw,['expectedVersion'],['agentScope','expiresAt']);
  const agentScope=b.agentScope===undefined?[]:list(b.agentScope,identifier,13);
  const expiresAt=b.expiresAt===undefined?undefined:date(b.expiresAt);
  if(agentScope.length&&!expiresAt)throw new BadRequestException('Agent-scoped documents require an expiry');
  const row=await this.tx(a,async tx=>{
   await authorize(tx,a,'knowledge:manage');
   const found=await tx.knowledgeVaultFile.findFirst({where:{organizationId:a.organizationId,id:identifier(id)}});
   if(!found)throw new NotFoundException('Document not found');
   assertVersion(found,b.expectedVersion);
   // Close-out Y6: PDF and DOCX extraction (approved pdfjs-dist / mammoth) alongside plain text.
   if(found.status!=='QUARANTINED'||!(found.mime.startsWith('text/')||found.mime==='application/pdf'||found.mime===DOCX_MIME))
    throw new ConflictException('Extraction is available for text, PDF and DOCX documents');
   return found;
  });
  const bytes=await loadVaultBytes(row);
  const isText=row.mime.startsWith('text/');
  const text=isText?bytes.toString('utf8'):(await extractDocumentText(bytes,row.mime)).text;
  if(!text.trim())throw new BadRequestException('No extractable text (scanned documents need OCR, which is not enabled)');
  if(text.length>24000)throw new BadRequestException('Text exceeds knowledge intake limit; split into reviewed documents');
  const doc=await this.learning.ingestKnowledge(a.organizationId,a,{sourceKey:'vault-'+row.id,title:row.name,text,
   ...(isText?{mediaType:row.mime}:{}),accessMode:agentScope.length?'AGENT_SCOPED':'REVIEWERS_ONLY',agentScope,expiresAt:expiresAt?.toISOString()});
  return this.tx(a,async tx=>{
   await authorize(tx,a,'knowledge:manage');
   const result=await tx.knowledgeVaultFile.updateMany({where:{organizationId:a.organizationId,id,version:row.version,
    status:'QUARANTINED'},data:{knowledgeDocumentId:doc.id,status:'INGESTED',version:{increment:1}}});
   if(result.count!==1)throw new ConflictException('Document changed; review current linkage');
   await auditY2(tx,a,'VAULT_INGESTED','KnowledgeVaultFile',id,{knowledgeDocumentId:doc.id});
   return {knowledgeDocumentId:doc.id,...offline};
  });
 }
 async kits(a:VerifiedIdentity){
  return this.tx(a,async tx=>{
   await authorize(tx,a,'config:view');
   return {catalog:kitCatalog(),installations:await tx.managementKitInstallation.findMany({where:{organizationId:a.organizationId}}),...offline};
  });
 }
}
