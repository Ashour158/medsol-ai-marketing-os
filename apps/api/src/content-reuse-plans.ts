import {BadRequestException,ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import {Prisma,type CreativeResourceAcquisition} from '@prisma/client';
import type {VerifiedIdentity} from './oidc-identity.js';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {reusableContentIn} from './content-lifecycle-operations.js';
import {rightsUsable} from './x3-creative-operations.js';
import {createGovernedApproval,decideGovernedApproval} from './approval.service.js';
import {assertVersion,audit,authorize,choice,date,exact,hash,identifier,integer,json,list,lock,offline,str,user} from './x1-work-planning-domain.js';

const day=86400000;
const serial={isolationLevel:Prisma.TransactionIsolationLevel.Serializable};

const normalize=(value:string)=>value.normalize('NFKC').replace(/\s+/g,' ').trim().toLocaleLowerCase();
function language(value:unknown){
 try{return Intl.getCanonicalLocales(str(value,20))[0]!;}
 catch{throw new BadRequestException('Invalid language or locale code');}
}
function reference(raw:unknown){
 const value=str(raw,500,3);
 if(/^(javascript|data|file):/i.test(value))throw new BadRequestException('Unsafe evidence reference');
 return value;
}
function containsPhrase(content:unknown,phrase:string):boolean{
 if(typeof content==='string')return normalize(content).includes(normalize(phrase));
 if(Array.isArray(content))return content.some(value=>containsPhrase(value,phrase));
 return !!content&&typeof content==='object'&&Object.values(content).some(value=>containsPhrase(value,phrase));
}
const acquisitionDigest=(row:CreativeResourceAcquisition)=>hash([
 row.id,row.version,row.rightsRecordId,row.rightsVersion,row.channel,row.market,row.purpose,row.evidenceRef,
]);

async function acquisitionRights(tx:Prisma.TransactionClient,org:string,id:string,channel:string,market:string){
 const row=await tx.creativeRightsRecord.findFirst({where:{organizationId:org,id}});
 if(!row)throw new NotFoundException('Tenant creative right not found');
 if(!['OWNED_RESOURCE','LICENSED_RESOURCE'].includes(row.kind)||!rightsUsable(row,channel,market))
  throw new ConflictException('Current owned or licensed rights must cover this use');
 return row;
}

export class ContentReusePlans{
 constructor(private readonly db:PrismaService){}

 async translationMemory(a:VerifiedIdentity,query:unknown){
  const q=exact(query,[],['brandId','market','locale','phrase']),org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'creative:view');
   const rows=await tx.translationMemoryEntry.findMany({
    where:{organizationId:org,...(q.brandId?{brandId:identifier(q.brandId)}:{}),...(q.market?{market:str(q.market,100)}:{}),
     ...(q.locale?{targetLocale:language(q.locale)}:{}),...(q.phrase?{sourcePhrase:{contains:str(q.phrase,240),mode:'insensitive'}}:{})},
    orderBy:{createdAt:'desc'},take:50,
   });
   const entries=[];
   for(const row of rows){
    try{
     await reusableContentIn(tx,org,row.derivativeId,row.derivativeVersion);
     entries.push(row);
    }catch(error){
     if(!(error instanceof ConflictException||error instanceof NotFoundException))throw error;
    }
   }
   return {entries,automaticTranslation:false,...offline};
  });
 }

 async captureTranslation(a:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','sourceLocale','sourcePhrase','targetPhrase']),org=a.organizationId;
  const sourceLocale=language(b.sourceLocale),sourcePhrase=str(b.sourcePhrase,240),targetPhrase=str(b.targetPhrase,240);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'creative:approve');
   await lock(tx,org,'translation-memory');
   const {row,pinned,copy}=await reusableContentIn(tx,org,identifier(id),integer(b.expectedVersion,1));
   const targetLocale=language(row.locale);
   if(row.kind!=='LOCALIZATION'||sourceLocale===targetLocale)throw new ConflictException('Approved localization with a different target locale required');
   if(!containsPhrase(pinned.revision.offlineEditableCopy??pinned.revision.offlineLayeredSpec,sourcePhrase)||!containsPhrase(copy,targetPhrase))
    throw new ConflictException('The source and translation phrases must match the approved content');
   const keyDigest=hash([row.version,sourceLocale,normalize(sourcePhrase),normalize(targetPhrase)]);
   if(await tx.translationMemoryEntry.findFirst({where:{organizationId:org,derivativeId:row.id,keyDigest}}))
    throw new ConflictException('Translation pair already recorded');
   const entry=await tx.translationMemoryEntry.create({data:{
    organizationId:org,derivativeId:row.id,derivativeVersion:row.version,brandId:pinned.revision.asset.brandId,market:row.market,
    sourceLocale,targetLocale,sourcePhrase,targetPhrase,sourceDigest:row.sourceDigest,keyDigest,createdBy:a.userId,
   }});
   await audit(tx,a,'TRANSLATION_MEMORY_CAPTURED','TranslationMemoryEntry',entry.id,{
    derivativeId:row.id,derivativeVersion:row.version,sourceLocale,targetLocale,
   });
   return {...entry,automaticTranslation:false,...offline};
  });
 }

 async series(a:VerifiedIdentity,query:unknown){
  exact(query,[]);
  const organizationId=a.organizationId;
  return withMarketingTenant(this.db,organizationId,async tx=>{
   await authorize(tx,a,'creative:view');
   const plans=await tx.contentSeriesPlan.findMany({
    where:{organizationId},orderBy:{createdAt:'desc'},take:100,include:{
     occurrences:{orderBy:{plannedAt:'desc'},take:15,select:{id:true,plannedAt:true,status:true}},
    },
   });
   return {plans,internalPlansOnly:true,...offline};
  });
 }

 async createSeries(a:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['derivativeId','expectedVersion','title','intervalDays','startsAt','endAt']),org=a.organizationId;
  const startsAt=date(b.startsAt),endAt=date(b.endAt),title=str(b.title,160);
  const intervalDays=integer(b.intervalDays,1,90);
  if(startsAt.getTime()<Date.now()-day||endAt<startsAt||endAt.getTime()-startsAt.getTime()>365*day)
   throw new BadRequestException('Plan dates must span at most one year');
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'creative:edit');
   await lock(tx,org,'content-series');
   const {row}=await reusableContentIn(tx,org,identifier(b.derivativeId),integer(b.expectedVersion,1));
   const saved=await tx.contentSeriesPlan.create({data:{
    organizationId:org,derivativeId:row.id,derivativeVersion:row.version,title,intervalDays,nextAt:startsAt,endAt,createdBy:a.userId,
   }});
   await audit(tx,a,'CONTENT_SERIES_CREATED','ContentSeriesPlan',saved.id,{derivativeId:row.id,title,intervalDays});
   return {...saved,internalPlansOnly:true,...offline};
  },serial);
 }

 async stopSeries(a:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','reason']),org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'creative:edit');
   await lock(tx,org,'content-series');
   const row=await tx.contentSeriesPlan.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!row)throw new NotFoundException('Tenant content series not found');
   assertVersion(row,b.expectedVersion);
   if(!['ACTIVE','SOURCE_HOLD'].includes(row.status))throw new ConflictException('The content series has already ended');
   if(row.createdBy!==a.userId)throw new ForbiddenException('Series author required');
   const saved=await tx.contentSeriesPlan.update({where:{id:row.id},data:{status:'STOPPED',nextAt:null,version:{increment:1}}});
   await audit(tx,a,'CONTENT_SERIES_STOPPED','ContentSeriesPlan',row.id,{reason:str(b.reason,1000,3)});
   return {...saved,internalPlansOnly:true,...offline};
  },serial);
 }

 async advocacy(a:VerifiedIdentity,query:unknown){
  exact(query,[]);
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'ugc:view');
   const programs=await tx.advocacyProgramme.findMany({where:{organizationId:org},orderBy:{createdAt:'desc'},take:100,include:{records:true}});
   const members=await tx.user.findMany({where:{organizationId:org,disabledAt:null},select:{id:true,name:true},orderBy:{name:'asc'},take:100});
   return {programs,members,manualAttestations:true,...offline};
  });
 }

 async createAdvocacy(a:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['derivativeId','expectedVersion','title','participantIds','rationale']),org=a.organizationId;
  const participantIds=[...new Set(list(b.participantIds,identifier,30,1))];
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'ugc:manage');
   await lock(tx,org,'advocacy');
   const {row}=await reusableContentIn(tx,org,identifier(b.derivativeId),integer(b.expectedVersion,1));
   if(row.channel!=='SOCIAL')throw new ConflictException('Approved social content required for advocacy');
   for(const userId of participantIds)await user(tx,org,userId);
   const program=await tx.advocacyProgramme.create({data:{
    organizationId:org,derivativeId:row.id,derivativeVersion:row.version,title:str(b.title,160),
    participantIds:json(participantIds),rationale:str(b.rationale,1000,3),createdBy:a.userId,
   }});
   await audit(tx,a,'ADVOCACY_CREATED','AdvocacyProgramme',program.id,{derivativeId:row.id,participantCount:participantIds.length});
   return {...program,manualAttestations:true,...offline};
  },serial);
 }

 async recordAdvocacy(a:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','participantId','evidenceRef','recordedAt']),org=a.organizationId;
  const dateRecorded=date(b.recordedAt),participantId=identifier(b.participantId);
  if(dateRecorded>new Date())throw new BadRequestException('Sharing record cannot be in the future');
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'ugc:manage');
   await lock(tx,org,'advocacy');
   const program=await tx.advocacyProgramme.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!program)throw new NotFoundException('Tenant advocacy programme not found');
   assertVersion(program,b.expectedVersion);
   if(program.status!=='ACTIVE')throw new ConflictException('Active advocacy programme required');
   if(dateRecorded<program.createdAt)throw new BadRequestException('Evidence must follow programme creation');
   if(!Array.isArray(program.participantIds)||!program.participantIds.includes(participantId))
    throw new BadRequestException('Participant is outside the programme');
   await user(tx,org,participantId);
   await reusableContentIn(tx,org,program.derivativeId,program.derivativeVersion);
   if(await tx.advocacyShareRecord.findFirst({where:{organizationId:org,programmeId:program.id,participantId}}))
    throw new ConflictException('Share evidence already recorded for this participant');
   const saved=await tx.advocacyShareRecord.create({data:{
    organizationId:org,programmeId:program.id,participantId,externalEvidenceRef:reference(b.evidenceRef),
    recordedAt:dateRecorded,createdBy:a.userId,
   }});
   await tx.advocacyProgramme.update({where:{id:program.id},data:{version:{increment:1}}});
   await audit(tx,a,'ADVOCACY_SHARE_RECORDED','AdvocacyProgramme',program.id,{recordId:saved.id,participantId});
   return {...saved,manualAttestations:true,...offline};
  },serial);
 }

 async acquisitions(a:VerifiedIdentity,query:unknown){
  exact(query,[]);
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'ugc:view');
   const [acquisitions,rights]=await Promise.all([
    tx.creativeResourceAcquisition.findMany({where:{organizationId:org},include:{rightsRecord:true},orderBy:{createdAt:'desc'},take:100}),
    tx.creativeRightsRecord.findMany({where:{organizationId:org,kind:{in:['OWNED_RESOURCE','LICENSED_RESOURCE']},status:'GRANTED',
     expiresAt:{gt:new Date()}},select:{id:true,version:true,title:true},take:100}),
   ]);
   return {rights,acquisitions:acquisitions.map(({rightsRecord,...row})=>({...row,title:rightsRecord.title,
    usable:row.status==='APPROVED'&&row.rightsVersion===rightsRecord.version&&rightsUsable(rightsRecord,row.channel,row.market)})),
    providerAcquisition:false,...offline};
  });
 }

 async acquire(a:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['rightsRecordId','expectedVersion','channel','market','purpose','evidenceRef']),org=a.organizationId;
  const rightsRecordId=identifier(b.rightsRecordId),channel=str(b.channel,80),market=str(b.market,80);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'ugc:manage');
   await lock(tx,org,'creative-acquisitions');
   const right=await acquisitionRights(tx,org,rightsRecordId,channel,market);
   assertVersion(right,b.expectedVersion);
   const saved=await tx.creativeResourceAcquisition.create({data:{
    organizationId:org,rightsRecordId,rightsVersion:right.version,channel,market,purpose:str(b.purpose,1000,3),
    evidenceRef:reference(b.evidenceRef),createdBy:a.userId,
   }});
   const approval=await createGovernedApproval(tx,{
    organizationId:org,objectType:'CreativeResourceAcquisition',objectId:saved.id,scopeDigest:acquisitionDigest(saved),
    requestedBy:a.userId,requiredAuthority:'CREATIVE_RIGHTS_REVIEW',riskLevel:'R2',scope:{version:saved.version,rightsVersion:right.version},
   });
   const row=await tx.creativeResourceAcquisition.update({where:{id:saved.id},data:{approvalId:approval.id}});
   await audit(tx,a,'CREATIVE_ACQUISITION_PROPOSED','CreativeResourceAcquisition',row.id,{rightsRecordId,channel,market});
   return {...row,providerAcquisition:false,...offline};
  },serial);
 }

 async reviewAcquisition(a:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','decision','rationale']),org=a.organizationId;
  const outcome=choice(b.decision,['APPROVED','REJECTED'] as const);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'ugc:manage');
   await authorize(tx,a,'creative:approve');
   await lock(tx,org,'creative-acquisitions');
   const row=await tx.creativeResourceAcquisition.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!row)throw new NotFoundException('Tenant acquisition record not found');
   assertVersion(row,b.expectedVersion);
   if(row.status!=='IN_REVIEW'||!row.approvalId)throw new ConflictException('Pending acquisition required');
   if(outcome==='APPROVED'){
    const right=await acquisitionRights(tx,org,row.rightsRecordId,row.channel,row.market);
    if(right.version!==row.rightsVersion)throw new ConflictException('Rights changed after acquisition submission');
   }
   await decideGovernedApproval(tx,{
    organizationId:org,objectType:'CreativeResourceAcquisition',objectId:row.id,approvalId:row.approvalId,
    scopeDigest:acquisitionDigest(row),deciderUserId:a.userId,decision:outcome,rationale:str(b.rationale,1000,3),
   });
   const saved=await tx.creativeResourceAcquisition.update({where:{id:row.id},data:{status:outcome,version:{increment:1}}});
   await audit(tx,a,'CREATIVE_ACQUISITION_DECIDED','CreativeResourceAcquisition',row.id,{outcome,rightsRecordId:row.rightsRecordId});
   return {...saved,providerAcquisition:false,...offline};
  },serial);
 }
}

export async function materializeContentSeries(tx:Prisma.TransactionClient,organizationId:string,now:Date){
 await lock(tx,organizationId,'content-series');
 const due=await tx.contentSeriesPlan.findMany({
  where:{organizationId,status:'ACTIVE',nextAt:{lte:now}},orderBy:{nextAt:'asc'},take:20,
 });
 let created=0;
 for(const series of due){
  const plannedAt=series.nextAt!;
  let sourceDigest:string|null=null;
  try{
   const source=await reusableContentIn(tx,organizationId,series.derivativeId,series.derivativeVersion,now);
   sourceDigest=source.row.sourceDigest;
  }catch(error){
   if(!(error instanceof ConflictException||error instanceof NotFoundException))throw error;
  }
  const next=new Date(plannedAt.getTime()+series.intervalDays*day);
  const nextAt=sourceDigest&&next<=series.endAt?next:null;
  const status=sourceDigest?(nextAt?'ACTIVE':'COMPLETE'):'SOURCE_HOLD';
  if(sourceDigest){
   await tx.contentSeriesOccurrence.create({data:{organizationId,seriesId:series.id,plannedAt,title:series.title,sourceDigest}});
   created++;
  }
  await tx.contentSeriesPlan.update({where:{id:series.id},data:{nextAt,status,version:{increment:1}}});
  await tx.auditEvent.create({data:{
   organizationId,actorId:'content-series-cadence',actorType:'SYSTEM',action:sourceDigest?'CONTENT_OCCURRENCE_PLANNED':'CONTENT_SERIES_SOURCE_HOLD',
   objectType:'ContentSeriesPlan',objectId:series.id,correlationId:series.id+':'+plannedAt.toISOString(),
   after:{plannedAt:plannedAt.toISOString(),status,...offline},
  }});
 }
 return created;
}
