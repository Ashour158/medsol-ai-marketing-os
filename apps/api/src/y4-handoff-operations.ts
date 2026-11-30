import {holdsFine} from './effective-permissions.js';
import {BadRequestException,ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import {Prisma,type OperationalHandoff} from '@prisma/client';
import {isIndustryId,requiredClaimsReview} from '@medsol/contracts';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {authorize,lock,audit,exact,choice,identifier,integer,str,list,json,hash,offline,user,assertVersion,record,WORK_TYPE,taskInput} from './x1-work-planning-domain.js';
import {createStandaloneTask} from './x1-work-operations.js';
import {planProjection} from './x1-commercial-operations.js';
import {consentedRegistrationChoices,createLeadIn,normalizeEmail} from './x6-channel-operations.js';
import {effectiveSettingsInTransaction} from './settings.service.js';
import {sourceKinds,sourcePermission,handoffTemplates,checklist,relativeDue,mayConvert,acceptanceStatus,type SourceKind} from './y4-handoff-domain.js';
import {lock as lockX2} from './x2-events-field-domain.js';
const serial={isolationLevel:Prisma.TransactionIsolationLevel.Serializable};
const sourceLock:Record<SourceKind,string>={EVENT:'events',PLACEMENT:'field',STOCK:'stock',TRADE:'field',ENGAGEMENT:'engagements',
 CREATOR:'creators',COFUND:'cofund',COMMUNICATION:'internal-comms'};
const sourceTable:Record<SourceKind,Prisma.Sql>={
 EVENT:Prisma.sql`"MarketingEvent"`,
 PLACEMENT:Prisma.sql`"MarketingOfflinePlacement"`,
 STOCK:Prisma.sql`"MarketingMaterialStock"`,
 TRADE:Prisma.sql`"MarketingTradeActivity"`,
 ENGAGEMENT:Prisma.sql`"ProfessionalEngagement"`,
 CREATOR:Prisma.sql`"MarketingCreatorAgreement"`,
 COFUND:Prisma.sql`"MarketingCoopClaim"`,
 COMMUNICATION:Prisma.sql`"MarketingInternalCommunication"`
};
type Source={id:string;version:number;title:string;organizerId:string;anchor:Date;currency?:string;amount?:number;lineId?:string|null};
type SourceBinding=Pick<OperationalHandoff,'sourceId'|'sourceVersion'|'sourceDigest'|'leadIds'>;
const sourceDigest=(kind:SourceKind,s:Source)=>hash([kind,s.id,s.version,s.organizerId,s.anchor.toISOString()]);
async function fenceSource(tx:Prisma.TransactionClient,org:string,kind:SourceKind,id:string){
 await lockX2(tx,org,kind==='STOCK'?'stock:'+id:sourceLock[kind]);
 // The serializable snapshot can predate the advisory lock. A row lock forces a retry when the source changed meanwhile.
 await tx.$queryRaw`SELECT id FROM ${sourceTable[kind]} WHERE "organizationId" = ${org} AND id = ${id} FOR SHARE`;
 if(kind==='STOCK'){
  await tx.$queryRaw`SELECT m.id FROM "RegulatedMaterial" m JOIN "MarketingMaterialStock" s ON s."regulatedMaterialId" = m.id
   WHERE m."organizationId" = ${org} AND s."organizationId" = ${org} AND s.id = ${id} FOR SHARE OF m`;
 }
}
async function approved(tx:Prisma.TransactionClient,org:string,row:{id:string;approvalId:string|null;createdBy:string},type:string){
 const decision=row.approvalId&&await tx.approval.findFirst({where:{organizationId:org,id:row.approvalId,
  objectType:'Governed:'+type,objectId:row.id,decision:'APPROVED'}});
 if(!decision||decision.decidedBy===row.createdBy)throw new ConflictException('Independent source approval required');
}
async function source(tx:Prisma.TransactionClient,org:string,kind:SourceKind,id:string):Promise<Source>{
 const where={organizationId:org,id};
 const found=<T>(r:T|null):T=>{if(!r)throw new NotFoundException('Handoff source not found');return r;};
 if(kind==='EVENT'){
  const r=found(await tx.marketingEvent.findFirst({where}));
  if(!['CONFIRMED','LIVE','COMPLETED','REVIEWED'].includes(r.status))throw new ConflictException('Confirmed event required');
  return {id,version:r.version,title:r.title,organizerId:r.createdBy,anchor:r.startsAt,currency:r.currency};
 }
 if(kind==='PLACEMENT'){
  const r=found(await tx.marketingOfflinePlacement.findFirst({where}));
  if(!r.proofRef||!r.results)throw new ConflictException('Observed placement evidence required');
  return {id,version:r.version,title:r.channel+' placement',organizerId:r.createdBy,anchor:r.endsAt,currency:r.currency,amount:r.costMinor,lineId:r.planLineId};
 }
 if(kind==='STOCK'){
  const r=found(await tx.marketingMaterialStock.findFirst({where}));
  const m=await tx.regulatedMaterial.findFirst({where:{organizationId:org,id:r.regulatedMaterialId,status:'APPROVED',approvalCode:r.approvalCode,expiresAt:{gt:new Date()}}});
  if(r.status!=='ACTIVE'||r.expiresAt<=new Date()||!m)throw new ConflictException('Current approved material required');
  if(!m.approvalId||!await tx.approval.findFirst({where:{organizationId:org,id:m.approvalId,objectId:m.id,objectType:'Governed:RegulatedMaterial',decision:'APPROVED'}}))
   throw new ConflictException('Material approval missing');
  return {id,version:r.version,title:r.name,organizerId:r.createdBy,anchor:r.updatedAt};
 }
 if(kind==='TRADE'){
  const r=found(await tx.marketingTradeActivity.findFirst({where}));
  if(!r.photoAuditRef||!r.displayRef||!r.outcome)throw new ConflictException('Observed trade evidence required');
  return {id,version:r.version,title:r.activity,organizerId:r.createdBy,anchor:r.observedAt};
 }
 if(kind==='ENGAGEMENT'){
  const r=found(await tx.professionalEngagement.findFirst({where}));
  if(!['APPROVED','CONTRACT_RECORDED','DELIVERED'].includes(r.status))throw new ConflictException('Approved engagement required');
  await approved(tx,org,r,'ProfessionalEngagement');
  return {id,version:r.version,title:r.engagementType,organizerId:r.createdBy,anchor:r.plannedDate,currency:r.currency,amount:r.compensationMinor};
 }
 if(kind==='CREATOR'){
  const r=found(await tx.marketingCreatorAgreement.findFirst({where}));
  if(!['APPROVED','CONTENT_RECORDED'].includes(r.status)||r.expiresAt<=new Date())throw new ConflictException('Current creator agreement required');
  await approved(tx,org,r,'MarketingCreatorAgreement');
  return {id,version:r.version,title:'Creator '+r.handle,organizerId:r.createdBy,anchor:r.updatedAt};
 }
 if(kind==='COFUND'){
  const r=found(await tx.marketingCoopClaim.findFirst({where}));
  if(!['APPROVED','SETTLEMENT_RECORDED'].includes(r.status))throw new ConflictException('Approved supplier claim required');
  await approved(tx,org,r,'MarketingCoopClaim');
  return {id,version:r.version,title:'Co-funding '+r.partner,organizerId:r.createdBy,anchor:r.updatedAt,currency:r.currency,amount:r.claimMinor};
 }
 const r=found(await tx.marketingInternalCommunication.findFirst({where}));
 if(!['READY_FOR_OWNER','FEEDBACK_RECORDED'].includes(r.status))throw new ConflictException('Reviewed communication required');
 await approved(tx,org,r,'MarketingInternalCommunication');
 return {id,version:r.version,title:r.title,organizerId:r.createdBy,anchor:r.updatedAt};
}
async function regulated(tx:Prisma.TransactionClient,org:string){
 const settings=await effectiveSettingsInTransaction(tx,org),raw=settings['org.industryPacks'];
 return requiredClaimsReview(Array.isArray(raw)?raw.filter(isIndustryId):[]).level!=='STANDARD';
}
function ids(value:unknown){return list(value,identifier,100);}

async function fenceRegistrations(tx:Prisma.TransactionClient,org:string,eventId:string,registrationIds:string[]){
 if(!registrationIds.length)return;
 await tx.$queryRaw`SELECT id FROM "MarketingEventRegistration" WHERE "organizationId" = ${org}
   AND "eventId" = ${eventId} AND id IN (${Prisma.join(registrationIds)}) ORDER BY id FOR SHARE`;
}

async function assertCurrentSource(tx:Prisma.TransactionClient,org:string,kind:SourceKind,row:SourceBinding,lockLinks=false){
 const current=await source(tx,org,kind,row.sourceId);
 if(current.version!==row.sourceVersion||sourceDigest(kind,current)!==row.sourceDigest){
  throw new ConflictException('Source version changed; create a handoff for the current version');
 }
 const leadIds=ids(row.leadIds);
 if(!leadIds.length)return;
 if(lockLinks){
  await tx.$queryRaw`SELECT id FROM "MarketingLeadRecord" WHERE "organizationId" = ${org}
    AND id IN (${Prisma.join(leadIds)}) ORDER BY id FOR SHARE`;
 }
 const leads=await tx.marketingLeadRecord.findMany({
  where:{organizationId:org,id:{in:leadIds}},select:{source:true,consentEvidence:true}
 });
 const registrationIds=leads.filter(lead=>lead.consentEvidence&&lead.source.startsWith('EVENT:')).map(lead=>lead.source.slice(6));
 if(lockLinks)await fenceRegistrations(tx,org,row.sourceId,registrationIds);
 const currentRegistrations=await tx.marketingEventRegistration.count({
  where:{organizationId:org,eventId:row.sourceId,id:{in:registrationIds},consent:true,consentAt:{not:null},status:'CHECKED_IN'}
 });
 if(currentRegistrations!==leadIds.length)throw new ConflictException('Linked lead registration consent is no longer current');
}

async function sourceIsCurrent(tx:Prisma.TransactionClient,org:string,kind:SourceKind,row:SourceBinding){
 try{
  await assertCurrentSource(tx,org,kind,row);
  return true;
 }catch(error){
  if(error instanceof ConflictException||error instanceof NotFoundException)return false;
  throw error;
 }
}

export class Y4HandoffOperations{
 constructor(private readonly db:PrismaService){}
 async list(a:VerifiedIdentity,scope:'events'|'field'|'engagements'){
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,scope+':view');
   const kinds=sourceKinds.filter(k=>sourcePermission(k)===scope);
   const rows=await tx.operationalHandoff.findMany({where:{organizationId:org,sourceKind:{in:kinds}},orderBy:{updatedAt:'desc'},take:100});
   const result=[];
   for(const r of rows){
    const tasks=await tx.workflowExecution.findMany({where:{organizationId:org,workflowType:WORK_TYPE,id:{in:ids(r.taskIds)}},select:{id:true,currentStep:true}});
    const currentSource=await sourceIsCurrent(tx,org,choice(r.sourceKind,sourceKinds),r);
    result.push({...r,taskCount:ids(r.taskIds).length,doneTasks:tasks.filter(t=>t.currentStep==='DONE').length,currentSource,simulated:true});
   }
   const allocations=holdsFine(a,'budget:manage')?await tx.marketingPlanLine.findMany({
    where:{organizationId:org,status:'APPROVED'},select:{id:true,program:true,tactic:true,currency:true},
    orderBy:[{program:'asc'},{tactic:'asc'},{id:'asc'}],take:200,
   }):[];
   const registrations=scope==='events'&&holdsFine(a,'leads:manage')?await consentedRegistrationChoices(tx,org):[];
   return {handoffs:result,registrations,
    allocations:allocations.map(row=>({id:row.id,name:row.program+' · '+row.tactic+' ('+row.currency+')'})),templates:handoffTemplates.filter(t=>kinds.includes(t.kind)),regulated:await regulated(tx,org),
    users:await tx.user.findMany({where:{organizationId:org,disabledAt:null},select:{id:true,name:true},take:200}),...offline};
  });
 }
 async create(a:VerifiedIdentity,scope:'events'|'field'|'engagements',raw:unknown){
  const b=exact(raw,['kind','sourceId','sourceVersion','templateId','ownerId'],['planLineId','registrationIds']);
  const kind=choice(b.kind,sourceKinds),id=identifier(b.sourceId),sourceVersion=integer(b.sourceVersion,1),ownerId=identifier(b.ownerId);
  const org=a.organizationId,planLineId=b.planLineId?identifier(b.planLineId):null,registrationIds=ids(b.registrationIds??[]);
  if(sourcePermission(kind)!==scope)throw new BadRequestException('Source outside workspace');
  if(registrationIds.length&&kind!=='EVENT')throw new BadRequestException('Only consented event registration references can be converted');
  if(new Set(registrationIds).size!==registrationIds.length)throw new BadRequestException('Duplicate registration references');
  const requestDigest=hash({kind,id,sourceVersion,templateId:b.templateId,ownerId,planLineId,registrationIds});
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,scope+':manage');await authorize(tx,a,'tasks:manage');
   if(planLineId)await authorize(tx,a,'budget:manage');
   if(registrationIds.length)await authorize(tx,a,'leads:manage');
   await fenceSource(tx,org,kind,id);
   await lock(tx,org,'y4:'+kind+':'+id);
   await user(tx,org,ownerId);
   const s=await source(tx,org,kind,id);assertVersion(s,sourceVersion);
   const prior=await tx.operationalHandoff.findFirst({where:{organizationId:org,sourceKind:kind,sourceId:id,sourceVersion}});
   if(prior){
    if(prior.requestDigest!==requestDigest)throw new ConflictException('Handoff already exists with different inputs');
    await assertCurrentSource(tx,org,kind,prior,true);
    return {...prior,replayed:true,...offline};
   }
   const needsReview=await regulated(tx,org),items=checklist(kind,b.templateId,needsReview);
   const lineId=planLineId??s.lineId??null;
   if(s.lineId&&lineId!==s.lineId)throw new ConflictException('Existing placement allocation cannot be replaced');
   if(lineId){
    await authorize(tx,a,'budget:manage');await lock(tx,org,'planning');
    const line=await tx.marketingPlanLine.findFirst({where:{organizationId:org,id:lineId,status:'APPROVED'}});
    if(!line||s.currency&&line.currency!==s.currency||s.amount!==undefined&&line.plannedMinor<s.amount)
     throw new ConflictException('Compatible approved allocation required');
   }
   const taskIds:string[]=[],leadIds:string[]=[];
   for(const item of items){
    const dueAt=relativeDue(s.anchor,item.offsetDays);
    const task=await createStandaloneTask(tx,a,{title:item.title,description:kind+' '+id+' version '+sourceVersion+'; target '+dueAt,
     type:'STANDARD',priority:'HIGH',assignee:ownerId,estimateMinutes:60});
    const wf=await tx.workflowExecution.findFirstOrThrow({where:{organizationId:org,id:task.id}});
    await tx.workflowExecution.update({where:{id:wf.id},data:{input:json({...taskInput(wf.input),dueAt,
     warningAt:new Date(Date.parse(dueAt)-86400000).toISOString(),...offline})}});
    taskIds.push(task.id);
   }
   await fenceRegistrations(tx,org,id,registrationIds);
   for(const regId of registrationIds){
    const reg=await tx.marketingEventRegistration.findFirst({where:{organizationId:org,id:regId,eventId:id}});
    if(!reg||!mayConvert(reg))throw new ConflictException('Current checked-in registration consent required');
    const priorLead=await tx.marketingLeadRecord.findFirst({where:{organizationId:org,email:normalizeEmail(reg.email)}});
    if(priorLead){
     if(priorLead.source!=='EVENT:'+reg.id||!priorLead.consentEvidence)throw new ConflictException('Duplicate lead requires owner review');
     leadIds.push(priorLead.id);
    }else leadIds.push((await createLeadIn(tx,a,{ownerId,eventRegistrationId:reg.id})).id);
   }
   const row=await tx.operationalHandoff.create({data:{organizationId:org,sourceKind:kind,sourceId:id,sourceVersion,
    sourceDigest:sourceDigest(kind,s),templateId:str(b.templateId,100),
    planLineId:lineId,taskIds:json(taskIds),leadIds:json(leadIds),requestDigest,organizerId:s.organizerId,createdBy:a.userId}});
   if(leadIds.length)await assertCurrentSource(tx,org,kind,row,true);
   await audit(tx,a,'Y4_HANDOFF_CREATED','OperationalHandoff',row.id,{kind,sourceId:id,sourceVersion,taskIds,leadIds,lineId});
   return {...row,replayed:false,...offline};
  },serial);
 }
 async accept(a:VerifiedIdentity,scope:'events'|'field'|'engagements',id:string,raw:unknown){
  const b=exact(raw,['expectedVersion','status','evidence','deviations']),org=a.organizationId;
  const deviations=list(b.deviations,x=>{const d=exact(x,['description','ownerId']);return {description:str(d.description,1000,3),ownerId:identifier(d.ownerId)};},30);
  const evidence=str(b.evidence,3000,3);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,scope+':manage');
   const initial=await tx.operationalHandoff.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!initial||sourcePermission(choice(initial.sourceKind,sourceKinds))!==scope)throw new NotFoundException('Handoff not found');
   const kind=choice(initial.sourceKind,sourceKinds);
   await fenceSource(tx,org,kind,initial.sourceId);
   await lock(tx,org,'y4:'+kind+':'+initial.sourceId);
   const row=await tx.operationalHandoff.findFirstOrThrow({where:{organizationId:org,id}});
   assertVersion(row,b.expectedVersion);
   if(row.status!=='OPEN')throw new ConflictException('Handoff already accepted');
   if(row.organizerId===a.userId||row.createdBy===a.userId)throw new ForbiddenException('Independent acceptance owner required');
   await assertCurrentSource(tx,org,kind,row,true);
   if(await regulated(tx,org))await authorize(tx,a,'claims:review');
   for(const d of deviations)await user(tx,org,d.ownerId);
   const count=await tx.workflowExecution.count({where:{organizationId:org,id:{in:ids(row.taskIds)},workflowType:WORK_TYPE,currentStep:'DONE'}});
   const status=acceptanceStatus(b.status,ids(row.taskIds).length-count,deviations.length);
   const updated=await tx.operationalHandoff.update({where:{id},data:{status,version:{increment:1},
    acceptance:json({reviewerId:a.userId,acceptedAt:new Date().toISOString(),evidence,deviations})}});
   await audit(tx,a,'Y4_HANDOFF_ACCEPTED','OperationalHandoff',id,{status,evidence,deviations});
   return {...updated,...offline};
  },serial);
 }
 async transparency(a:VerifiedIdentity){
  return withMarketingTenant(this.db,a.organizationId,async tx=>{
   const org=a.organizationId;await authorize(tx,a,'engagements:manage');await authorize(tx,a,'claims:review');
   const rows=await tx.professionalEngagement.findMany({where:{organizationId:org,status:{in:['CONTRACT_RECORDED','DELIVERED']}},
    take:1001,orderBy:{plannedDate:'desc'}});
   if(rows.length>1000)throw new ConflictException('Transparency review exceeds bounded inventory');
   const groups=new Map<string,{name:string;institution:string;currency:string;amountMinor:number;engagementIds:string[]}>();
   for(const r of rows){
    await approved(tx,org,r,'ProfessionalEngagement');
    const p=record(r.professional),name=str(p.name,160),institution=str(p.institution,160);
    const key=hash([name.toLowerCase(),institution.toLowerCase(),p.country,r.currency]);
    const g=groups.get(key)??{name,institution,currency:r.currency,amountMinor:0,engagementIds:[]};
    g.amountMinor+=r.compensationMinor;g.engagementIds.push(r.id);groups.set(key,g);
   }
   return {entries:[...groups.values()],draftForComplianceReview:true,paymentVerified:false,...offline};
  });
 }
 async budget(a:VerifiedIdentity,scope:'events'|'field'|'engagements',id:string){
  return withMarketingTenant(this.db,a.organizationId,async tx=>{
   const org=a.organizationId;await authorize(tx,a,scope+':view');await authorize(tx,a,'budget:view');
   const row=await tx.operationalHandoff.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!row||sourcePermission(choice(row.sourceKind,sourceKinds))!==scope)throw new NotFoundException('Handoff not found');
   const plan=await planProjection(tx,org);
   return {plan:plan.lines.find(l=>l.id===row.planLineId)??null,source:'Existing approved plan line; not an external settlement',...offline};
  });
 }
}
