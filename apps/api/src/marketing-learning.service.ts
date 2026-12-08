import {extractKnowledgeText} from './knowledge-document-text.js';
// Blueprint: E03/E33/WF20/WF21/WF37/WF38/S02/AG-MARKET
import {X5WorkforceOperations} from './x5-workforce-operations.js';
import {X6ChannelOperations} from './x6-channel-operations.js';
import type {MarketingResearchWatch} from '@prisma/client';
import {governedSourceImport} from './governed-source-import.js';
import {FEEDBACK_PREFIX,buildSyntheticFeedback,encodeSyntheticFeedback,decodeSyntheticFeedback} from './synthetic-feedback.js';
import {BUSINESS_PROFILE_PREFIX,BUSINESS_PROFILE_AGENTS,parseBusinessProfile,serializeBusinessProfile,decodeBusinessProfile,currentProfileRevision} from './business-profile.js';
import {assertActorPermissionInTenantTransaction} from './tenant-role-policy.service.js';
function sameGovernedEvidence(a:unknown,b:unknown){
 if(a===null||a===undefined||b===null||b===undefined)return (a??null)===(b??null);
 if(typeof a!=='object'||typeof b!=='object'||Array.isArray(a)||Array.isArray(b))return false;
 const x=a as Record<string,unknown>,y=b as Record<string,unknown>;
 return Object.keys(x).length===Object.keys(y).length&&Object.entries(x).every(([key,value])=>y[key]===value);
}
function watchInput(raw:unknown,keys:readonly string[]){
 if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).some(k=>!keys.includes(k)))
  throw new BadRequestException('Invalid bounded watch input');
 return raw as Record<string,unknown>;
}
export function reviewedWatchWorkerConfigured(){return process.env.MARKETING_BRAIN_WORKER_ENABLED==='true'&&process.env.MARKETING_REVIEWED_WATCH_WORKER_ENABLED==='true';}
function watchView(row:MarketingResearchWatch,now:Date){
 return{watchId:row.id,topic:row.topic,sector:row.sector,intervalHours:row.intervalHours,
  status:row.status,version:row.version,nextDueAt:row.nextDueAt.toISOString(),
  lastEvaluatedAt:row.lastEvaluatedAt?.toISOString()??null,lastEvaluation:row.lastEvaluation,
  due:row.status==='ACTIVE'&&row.nextDueAt<=now,
  externalAcquisitionEnabled:false,independentVerification:false,
  automaticEvaluationAuthorized:row.automaticAuthorizedBy!==null,
  automaticExecutionEnabled:row.automaticAuthorizedBy!==null&&reviewedWatchWorkerConfigured(),
  workerConfigured:reviewedWatchWorkerConfigured()};
}
import {agentContentRisks,safeForAgentEvidence} from './agent-content-firewall.js';
import {parseRetrievalCases,evaluationMetrics,feedbackDigest} from './knowledge-learning-evaluation.js';
import {Prisma} from '@prisma/client';
import {hasMarketingPermission} from './marketing-permissions.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {chunkKnowledge,knowledgeTerms,sparseKnowledgeVector,knowledgeCosine,
 evidenceScore,knowledgeSourceDigest} from './knowledge-retrieval.js';
import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { PrismaService,withSerializableRetry } from './prisma.service.js';
import { AGENT_ROSTER } from '@medsol/agent-runtime';
import {isSpecialistId,assertReviewedSpecialist} from './offline-specialist.js';
import {reviewedMarketSignals} from './market-signal-diagnostics.js';
import {findReviewedKnowledgeConflict} from './wf84-knowledge-conflict.js';

type SignalInput={topic:string;sector:string;sourceUrl:string;sourceTitle:string;observedAt:string;sourcePublishedAt?:string;evidence:{summary:string;excerpt?:string}};
function required(value:unknown,name:string,max=1000):string {
 if(typeof value!=='string'||!value.trim()||value.length>max)throw new BadRequestException('Invalid '+name);
 return value.trim();
}
function parseDate(value:string):Date {
 const date=new Date(value);if(!Number.isFinite(date.getTime()))throw new BadRequestException('Invalid evidence date');
 if(date.getTime()>Date.now()+86400000)throw new BadRequestException('Future evidence date');
 return date;
}
@Injectable()
export class MarketingLearningService {
 workforceOperations(){return new X5WorkforceOperations(this.db);}
 channelOperations(){return new X6ChannelOperations(this.db);}
 constructor(private readonly db:PrismaService){}
 async ingest(organizationId:string,raw:SignalInput){
  const topic=required(raw?.topic,'topic',180),sector=required(raw?.sector,'sector',120);
  const sourceUrl=required(raw?.sourceUrl,'sourceUrl',2000),sourceTitle=required(raw?.sourceTitle,'sourceTitle',300);
  let url:URL;try{url=new URL(sourceUrl)}catch{throw new BadRequestException('Invalid evidence URL')}
  if(url.protocol!=='https:'||url.username||url.password)throw new BadRequestException('Only public HTTPS source references accepted');
  const observedAt=parseDate(required(raw.observedAt,'observedAt',40));
  const sourcePublishedAt=raw.sourcePublishedAt?parseDate(raw.sourcePublishedAt):undefined;
  const summary=required(raw.evidence?.summary,'evidence summary',3000);
  const excerpt=raw.evidence?.excerpt?required(raw.evidence.excerpt,'excerpt',2000):undefined;
  const fingerprint=createHash('sha256').update(JSON.stringify([sourceUrl,topic,sector,sourcePublishedAt?.toISOString()??''])).digest('hex');
  const existing=await this.knowledgeTx(organizationId,tx=>
   tx.learningSignal.findUnique({where:{organizationId_fingerprint:{organizationId,fingerprint}}}));
  if(existing)return{signal:existing,replayed:true};
  try{
   const signal=await this.knowledgeTx(organizationId,tx=>tx.learningSignal.create({data:{
     id:randomUUID(),organizationId,fingerprint,topic,sector,sourceUrl,sourceTitle,
     observedAt,...(sourcePublishedAt?{sourcePublishedAt}:{}),
     evidence:{summary,...(excerpt?{excerpt}:{})},status:'QUARANTINED'
    }}));
   return{signal,replayed:false};
  }catch(error){
   // Preserve unique-key concurrency safety without treating arbitrary DB failures as duplicates.
   if((error as {code?:string})?.code==='P2002'){
    const signal=await this.knowledgeTx(organizationId,tx=>
      tx.learningSignal.findUnique({where:{organizationId_fingerprint:{organizationId,fingerprint}}}));
    if(signal)return{signal,replayed:true};
   }
   throw error;
  }
 }

 // R3-H. This is the single authoritative knowledge curation and learning
 // service. It does not install a second agent memory or truth authority.
 private knowledgeTx<T>(organizationId:string,
  fn:(tx:Prisma.TransactionClient)=>Promise<T>){
  if(!organizationId||organizationId.length>160)
   throw new BadRequestException('Tenant identity required');
  // Database-only and rollback-atomic, so a serialization conflict under concurrent workers is safely retried.
  return withSerializableRetry(()=>this.db.$transaction(async tx=>{
   await tx.$queryRaw`SELECT set_config('app.marketing_tenant_id', ${organizationId}, true)`;
   return fn(tx);
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable}));
 }
 private async knowledgeActor(tx:Prisma.TransactionClient,org:string,
  identity:VerifiedIdentity,action:'MANAGE_TENANT'|'READ_AUDIT'){
  if(!identity||identity.organizationId!==org||!identity.subject||
   !hasMarketingPermission(identity,action))
   throw new ForbiddenException('Verified tenant knowledge authority required');
  const user=await tx.user.findFirst({where:{
   id:identity.userId,organizationId:org,oidcSubject:identity.subject,
   disabledAt:null},select:{role:true}});
  if(!user||user.role.toUpperCase()!==identity.role.toUpperCase())
   throw new ForbiddenException('Active matching tenant OIDC identity required');
 }
 private knowledgeId(value:unknown,name='identifier'){
  if(typeof value!=='string'||!/^[A-Za-z0-9:_-]{8,160}$/.test(value))
   throw new BadRequestException('Invalid knowledge '+name);
  return value;
 }
 private knowledgeUrl(value:unknown){
  if(value===undefined||value===null||value==='')return null;
  const str=required(value,'sourceUrl',2000);
  let url:URL;try{url=new URL(str)}catch{
   throw new BadRequestException('Invalid HTTPS knowledge source URL');
  }
  if(url.protocol!=='https:'||url.username||url.password||
   !url.hostname||url.hash)
   throw new BadRequestException('Only plain HTTPS provenance URLs allowed');
  // Source is recorded only. This service never fetches URLs.
  return url.toString();
 }
 private knowledgeDate(value:unknown,name:string){
  if(value===undefined||value===null||value==='')return null;
  const raw=required(value,name,40),date=new Date(raw);
  if(!Number.isFinite(date.getTime())||date.getUTCFullYear()<1990||
   date.getTime()>Date.now()+2*365*86400000)
   throw new BadRequestException('Invalid '+name);
  return date;
 }
 private knowledgeMeta(row:{
  id:string;sourceKey:string;title:string;sourceUrl:string|null;
  status:string;accessMode:string;agentScope:string[];
  sourceType?:string;governedSourceEvidence?:Prisma.JsonValue|null;
  contentDigest:string;createdBy:string;reviewedBy:string|null;
  expiresAt:Date|null;publishedAt:Date|null;
  createdAt:Date;revokedAt:Date|null
 }){
  return{id:row.id,sourceKey:row.sourceKey,title:row.title,
   sourceUrl:row.sourceUrl,status:row.status,accessMode:row.accessMode,
   sourceType:row.sourceType??'MANUAL',governedSourceEvidence:row.status==='REVOKED'?null:row.governedSourceEvidence??null,
   agentScope:row.agentScope,contentDigest:row.contentDigest,
   createdBy:row.createdBy,reviewedBy:row.reviewedBy,
   expiresAt:row.expiresAt,publishedAt:row.publishedAt,
   createdAt:row.createdAt,revokedAt:row.revokedAt,
   independentlyVerified:false,externalEffectsAuthorized:false};
 }
 async ingestCloseoutLesson(org:string,identity:VerifiedIdentity,raw:unknown){
  const input=raw as {closeoutId?:unknown;lessonIndex?:unknown;shareWithDrafting?:unknown};
  if(!input||Object.keys(input).some(k=>!['closeoutId','lessonIndex','shareWithDrafting'].includes(k))||
    typeof input.lessonIndex!=='number'||!Number.isSafeInteger(input.lessonIndex)||input.lessonIndex<0||typeof input.shareWithDrafting!=='boolean')
   throw new BadRequestException('Choose one accepted lesson and its sharing preference');
  const closeoutId=this.knowledgeId(input.closeoutId,'closeout reference'),lessonIndex=input.lessonIndex;
  const lesson=await this.knowledgeTx(org,async tx=>{
   await this.knowledgeActor(tx,org,identity,'MANAGE_TENANT');
   const closeout=await tx.marketingCampaignCloseout.findFirst({where:{organizationId:org,id:closeoutId,status:'REVIEW_ACCEPTED'},select:{lessons:true}});
   const value=closeout&&Array.isArray(closeout.lessons)?closeout.lessons[lessonIndex]:null;
   const text=(value as {text?:unknown}|null)?.text;
   if(typeof text!=='string'||!text.trim())throw new NotFoundException('Accepted close-out lesson not found');
   return text;
  });
  const share=input.shareWithDrafting;
  return this.ingestKnowledge(org,identity,{sourceKey:`closeout-lesson-${closeoutId}-${lessonIndex}-${share?'drafting':'review'}`,
   title:'Accepted campaign close-out lesson',text:lesson,accessMode:share?'AGENT_SCOPED':'REVIEWERS_ONLY',agentScope:share?['MKT-CONT-001']:[]},true);
 }
 async ingestKnowledge(org:string,identity:VerifiedIdentity,raw:{
   sourceKey?:unknown;title?:unknown;text?:unknown;mediaType?:unknown;sourceUrl?:unknown;
   publishedAt?:unknown;expiresAt?:unknown;accessMode?:unknown;
   agentScope?:unknown;governedImport?:unknown;businessProfile?:unknown;businessProfileAttested?:unknown;syntheticFeedback?:unknown
 },closeoutOrigin=false){
  const sourceKey=this.knowledgeId(raw?.sourceKey,'source key');
  if(sourceKey.startsWith('closeout-lesson-')!==closeoutOrigin)throw new BadRequestException('Close-out lessons require accepted source intake');
  if(sourceKey.length<12)throw new BadRequestException('Source key must have at least 12 characters');
  const profileMode=raw?.businessProfile!==undefined;
  if(profileMode!==sourceKey.startsWith(BUSINESS_PROFILE_PREFIX)||(!profileMode&&raw?.businessProfileAttested!==undefined))throw new BadRequestException('Reserved business profile source key requires structured intake');
  let profile:ReturnType<typeof parseBusinessProfile>|null=null,sourceText=raw?.text;
  if(profileMode){
   if(!/^business-profile-[a-f0-9-]{36}$/.test(sourceKey)||raw?.title!==undefined||raw?.text!==undefined||raw?.governedImport!==undefined||raw?.businessProfileAttested!==true)
    throw new BadRequestException('Business profile requires its own immutable fixture key, explicit manual-source attestation and structured fields only');
   try{profile=parseBusinessProfile(raw.businessProfile);sourceText=serializeBusinessProfile(profile);}catch(e){throw new BadRequestException(e instanceof Error?e.message:'Invalid business profile');}
  }
  const feedbackMode=raw?.syntheticFeedback!==undefined;
  if(feedbackMode!==sourceKey.startsWith(FEEDBACK_PREFIX))throw new BadRequestException('Reserved synthetic feedback key requires structured intake');
  let feedback:ReturnType<typeof buildSyntheticFeedback>|null=null;
  if(feedbackMode){
   if(!/^synthetic-feedback-[a-f0-9-]{36}$/.test(sourceKey)||raw?.title!==undefined||raw?.text!==undefined||
    raw?.sourceUrl!==undefined||raw?.publishedAt!==undefined||raw?.governedImport!==undefined||profileMode)
    throw new BadRequestException('Synthetic feedback requires immutable fixture key and structured counts only');
   try{feedback=buildSyntheticFeedback(org,raw.syntheticFeedback);sourceText=encodeSyntheticFeedback(feedback);}
   catch(e){throw new BadRequestException(e instanceof Error?e.message:'Invalid feedback fixture');}
  }
  const title=feedback?'Synthetic customer feedback cohort':profile?'Business profile · '+profile.name:required(raw?.title,'knowledge title',300);
  const sourceUrl=this.knowledgeUrl(raw?.sourceUrl);
  const publishedAt=this.knowledgeDate(raw?.publishedAt,'publishedAt');
  const expiresAt=this.knowledgeDate(raw?.expiresAt,'expiresAt');
  if(expiresAt&&expiresAt<=new Date())
   throw new BadRequestException('Knowledge source already expired');
  const accessMode=raw?.accessMode??'REVIEWERS_ONLY';
  if(!['REVIEWERS_ONLY','AGENT_SCOPED'].includes(accessMode as string))
   throw new BadRequestException('Unknown knowledge access scope');
  const agents=raw?.agentScope??[];
  const specialistScope=Array.isArray(agents)&&agents.some(isSpecialistId);
  if(specialistScope&&(!Array.isArray(agents)||agents.length!==1||!isSpecialistId(agents[0])||accessMode!=='AGENT_SCOPED'||!/^specialist-fixture-[a-zA-Z0-9_-]{12,120}$/.test(sourceKey)||sourceUrl!==null||profileMode||feedbackMode||raw.governedImport!==undefined||!expiresAt||expiresAt.getTime()>Date.now()+30*86400000))
   throw new ForbiddenException('Specialist sources require a single reviewed specialist, manual fixture key, no URL and expiry within 30 days');
  if(sourceKey.startsWith('specialist-fixture-')&&!specialistScope)throw new ForbiddenException('Specialist fixture key requires exclusive specialist scope');
  if(feedback&&(!expiresAt||expiresAt.getTime()>Date.now()+90*86400000||accessMode!=='REVIEWERS_ONLY'||!Array.isArray(agents)||agents.length!==0))
   throw new BadRequestException('Synthetic feedback must be reviewer-only and expire within 90 days');
  if(profile&&(!sourceUrl||!expiresAt||expiresAt.getTime()>Date.now()+365*86400000||!Array.isArray(agents)||agents.some(a=>!BUSINESS_PROFILE_AGENTS.includes(a as typeof BUSINESS_PROFILE_AGENTS[number]))))
   throw new BadRequestException('Business profile needs HTTPS provenance, expiry within one year and only designated canonical agents');
  if(!Array.isArray(agents)||agents.length>13||
   agents.some(x=>typeof x!=='string'||(!AGENT_ROSTER.some(a=>a.id===x)&&!isSpecialistId(x)))||
   new Set(agents).size!==agents.length||
   (accessMode==='AGENT_SCOPED'&&agents.length===0)||
   (accessMode==='REVIEWERS_ONLY'&&agents.length!==0))
   throw new ForbiddenException('Knowledge scope must use explicit canonical agent IDs');
  let governed:ReturnType<typeof governedSourceImport>|null=null;
  if(raw.governedImport!==undefined){
   try{governed=governedSourceImport(raw.governedImport,sourceUrl,expiresAt,raw.text);}
   catch(e){throw new BadRequestException(e instanceof Error?e.message:'Invalid governed source import');}
  }
  const sourceType=governed?'GOVERNED_IMPORT':'MANUAL';
  if(raw.mediaType!==undefined){
   if(profileMode||feedbackMode||governed||closeoutOrigin)throw new BadRequestException('Text format is only available for manual documents');
   sourceText=extractKnowledgeText(sourceText,raw.mediaType);
  }
  const chunks=chunkKnowledge(sourceText);
  if(feedback&&chunks.length!==1)throw new BadRequestException('Synthetic feedback must occupy exactly one immutable chunk');
  if(profile&&chunks.length!==1)throw new BadRequestException('Business profile must occupy exactly one immutable chunk');
  const contentDigest=knowledgeSourceDigest(
   chunks.map(c=>c.content).join('\n[chunk-boundary]\n'));
  return this.knowledgeTx(org,async tx=>{
   await this.knowledgeActor(tx,org,identity,'MANAGE_TENANT');
   if(specialistScope){await assertActorPermissionInTenantTransaction(tx,identity,'MANAGE_TENANT');await assertReviewedSpecialist(tx,org,(agents as string[])[0]!);}
   if(feedback&&!await tx.brand.findFirst({where:{organizationId:org,id:feedback.brandId,status:'ACTIVE'},select:{id:true}}))throw new NotFoundException('Active tenant brand not found');
   const previous=await tx.knowledgeDocument.findFirst({where:{
    organizationId:org,sourceKey}});
   if(previous){
    if(previous.contentDigest!==contentDigest||
     previous.title!==title||previous.sourceUrl!==sourceUrl||
     previous.accessMode!==accessMode||previous.sourceType!==sourceType||
     !sameGovernedEvidence(previous.governedSourceEvidence,governed)||
     JSON.stringify(previous.agentScope)!==JSON.stringify(agents)||
     previous.publishedAt?.toISOString()!==publishedAt?.toISOString()||
     previous.expiresAt?.toISOString()!==expiresAt?.toISOString())
     throw new ConflictException('Immutable source key already bound to different knowledge');
    return{...this.knowledgeMeta(previous),replayed:true};
   }
   const documentId=randomUUID();
   const doc=await tx.knowledgeDocument.create({data:{
    id:documentId,organizationId:org,sourceKey,title,sourceUrl,
    sourceType,...(governed?{governedSourceEvidence:governed}:{}),publishedAt,expiresAt,contentDigest,status:'QUARANTINED',
    accessMode:accessMode as string,agentScope:agents as string[],
    createdBy:identity.userId
   }});
   await tx.knowledgeChunk.createMany({data:chunks.map(c=>({
    id:randomUUID(),organizationId:org,documentId,ordinal:c.ordinal,
    content:c.content,digest:c.digest,terms:c.terms,vector:c.vector
   }))});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',
    actorId:identity.userId,action:'KNOWLEDGE_QUARANTINED',
    objectType:'KnowledgeDocument',objectId:doc.id,correlationId:doc.id,
    after:{contentDigest,chunkCount:chunks.length,
     accessMode,sourceKey,sourceType,governedImport:governed!==null,...(profile?{businessProfileManualSourceAttested:true,legalRightsVerified:false}:{}),...(feedback?{syntheticFeedbackOnly:true,brandId:feedback.brandId,realCustomerData:false}:{}),externalEffectsAuthorized:false}}});
   return{...this.knowledgeMeta(doc),chunkCount:chunks.length,replayed:false};
  });
 }
 async knowledgeDocuments(org:string,identity:VerifiedIdentity){
  return this.knowledgeTx(org,async tx=>{
   await this.knowledgeActor(tx,org,identity,'READ_AUDIT');
   const rows=await tx.knowledgeDocument.findMany({
    where:{organizationId:org},orderBy:{createdAt:'desc'},take:100});
   const now=new Date();
   const profiles=rows.filter(d=>d.sourceKey.startsWith(BUSINESS_PROFILE_PREFIX)&&['QUARANTINED','REVIEWED'].includes(d.status)&&d.sourceUrl&&d.expiresAt&&d.expiresAt>now);
   const feedbackRows=rows.filter(d=>d.sourceKey.startsWith(FEEDBACK_PREFIX)&&['QUARANTINED','REVIEWED'].includes(d.status)&&d.expiresAt&&d.expiresAt>now&&d.accessMode==='REVIEWERS_ONLY'&&d.agentScope.length===0&&d.sourceUrl===null);
   const structured=[...profiles,...feedbackRows];
   const chunks=structured.length?await tx.knowledgeChunk.findMany({where:{organizationId:org,documentId:{in:structured.map(d=>d.id)}},select:{documentId:true,ordinal:true,content:true,digest:true},take:201}):[];
   const candidateBrandIds=[...new Set(chunks.filter(c=>feedbackRows.some(d=>d.id===c.documentId)).map(c=>decodeSyntheticFeedback(c.content)?.brandId).filter((id):id is string=>!!id))];
   const feedbackBrands=candidateBrandIds.length?await tx.brand.findMany({where:{organizationId:org,status:'ACTIVE',id:{in:candidateBrandIds}},select:{id:true},take:100}):[];
   const activeBrandIds=new Set(feedbackBrands.map(b=>b.id));
   const currentProfile=currentProfileRevision(profiles,now);
   return rows.map(d=>{
    const list=chunks.filter(c=>c.documentId===d.id),chunk=list[0];
    const cohort=feedbackRows.some(x=>x.id===d.id)&&list.length===1&&chunk?.ordinal===0&&knowledgeSourceDigest(chunk.content)===d.contentDigest&&chunk.digest===d.contentDigest?decodeSyntheticFeedback(chunk.content):null;
    const profile=profiles.some(x=>x.id===d.id)&&list.length===1&&chunk?.ordinal===0&&
     knowledgeSourceDigest(chunk.content)===d.contentDigest&&knowledgeSourceDigest(chunk.content)===chunk.digest?decodeBusinessProfile(chunk.content):null;
    return {...this.knowledgeMeta(d),...(profile&&d.title==='Business profile · '+profile.name?{businessProfile:profile,profileReviewStatus:d.status,profileAuthoritative:false,profileCurrentRevision:d.id===currentProfile,...(d.status==='REVIEWED'&&currentProfile&&d.id!==currentProfile?{profileSupersededBy:currentProfile}:{})}: {}),...(cohort&&activeBrandIds.has(cohort.brandId)&&d.title==='Synthetic customer feedback cohort'?{syntheticFeedback:cohort,feedbackReviewStatus:d.status}: {})};
   });
  });
 }
 async reviewKnowledge(org:string,identity:VerifiedIdentity,
  idInput:unknown,decisionInput:unknown,reasonInput:unknown){
  const id=this.knowledgeId(idInput,'document ID');
  if(!['REVIEW','REJECT'].includes(decisionInput as string))
   throw new BadRequestException('Explicit REVIEW or REJECT required');
  const reason=required(reasonInput,'review rationale',1600);
  if(reason.length<12)throw new BadRequestException('Detailed reviewer rationale required');
  return this.knowledgeTx(org,async tx=>{
   await this.knowledgeActor(tx,org,identity,'MANAGE_TENANT');
   const doc=await tx.knowledgeDocument.findFirst({where:{
    id,organizationId:org}});
   if(!doc)throw new NotFoundException('Knowledge document not found in tenant');
   if(doc.status!=='QUARANTINED')
    throw new ConflictException('Only quarantined knowledge can enter review');
   if(doc.createdBy===identity.userId)
    throw new ForbiddenException('Independent evidence reviewer required');
   if(decisionInput==='REVIEW'&&doc.expiresAt&&doc.expiresAt<=new Date())
    throw new ConflictException('Expired source cannot enter retrieval');
   if(decisionInput==='REVIEW'&&doc.sourceKey.startsWith(FEEDBACK_PREFIX)){
    const chunks=await tx.knowledgeChunk.findMany({where:{organizationId:org,documentId:id},select:{ordinal:true,content:true,digest:true},take:2});
    const c=chunks[0],cohort=c&&decodeSyntheticFeedback(c.content);
    if(!cohort||chunks.length!==1||c?.ordinal!==0||knowledgeSourceDigest(c.content)!==doc.contentDigest||c.digest!==doc.contentDigest||
     doc.title!=='Synthetic customer feedback cohort'||doc.sourceUrl!==null||doc.accessMode!=='REVIEWERS_ONLY'||doc.agentScope.length||
     !doc.expiresAt||doc.expiresAt<=new Date()||!await tx.brand.findFirst({where:{organizationId:org,id:cohort.brandId,status:'ACTIVE'},select:{id:true}}))
     throw new ConflictException('Invalid or expired synthetic feedback cohort');
   }
   if(decisionInput==='REVIEW'&&doc.sourceKey.startsWith(BUSINESS_PROFILE_PREFIX)){
    const chunks=await tx.knowledgeChunk.findMany({where:{organizationId:org,documentId:id},select:{ordinal:true,content:true,digest:true},take:2});
    const c=chunks[0],profile=c&&decodeBusinessProfile(c.content);
    if(!profile||chunks.length!==1||c?.ordinal!==0||knowledgeSourceDigest(c.content)!==doc.contentDigest||c.digest!==doc.contentDigest||doc.title!=='Business profile · '+profile.name||!doc.sourceUrl||!doc.expiresAt||doc.expiresAt<=new Date()||doc.agentScope.some(a=>!BUSINESS_PROFILE_AGENTS.includes(a as typeof BUSINESS_PROFILE_AGENTS[number])))
     throw new ConflictException('Invalid or expired immutable business profile evidence');
   }
   if(decisionInput==='REVIEW'&&doc.agentScope.some(isSpecialistId)){
    await assertActorPermissionInTenantTransaction(tx,identity,'MANAGE_TENANT');
    if(doc.agentScope.length!==1||!doc.sourceKey.startsWith('specialist-fixture-')||doc.sourceUrl!==null||doc.sourceType!=='MANUAL'||doc.accessMode!=='AGENT_SCOPED'||!doc.expiresAt||doc.expiresAt<=new Date())throw new ConflictException('Invalid specialist source ACL');
    await assertReviewedSpecialist(tx,org,doc.agentScope[0]!);
   }
   if(decisionInput==='REVIEW'&&doc.accessMode==='AGENT_SCOPED'){
    // Never upgrade known instruction-attack data into agent-visible evidence.
    const chunks=await tx.knowledgeChunk.findMany({
     where:{organizationId:org,documentId:id},select:{content:true}});
    if(chunks.some(chunk=>!safeForAgentEvidence(chunk.content)))
     throw new ForbiddenException(
      'Agent-scoped evidence contains instruction spoofing or exfiltration indicators; keep reviewer-only');
   }
   const status=decisionInput==='REVIEW'?'REVIEWED':'REJECTED';
   const changed=await tx.knowledgeDocument.updateMany({where:{
    id,organizationId:org,status:'QUARANTINED'
   },data:{status,reviewedBy:identity.userId,
    reviewedAt:new Date(),reviewReason:reason}});
   if(changed.count!==1)throw new ConflictException('Concurrent knowledge review');
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',
    actorId:identity.userId,action:'KNOWLEDGE_'+status,
    objectType:'KnowledgeDocument',objectId:id,correlationId:id,
    after:{status,reason,contentDigest:doc.contentDigest,
     independentlyVerified:false,externalEffectsAuthorized:false}}});
   return{documentId:id,status,independentlyVerified:false};
  });
 }
 async revokeKnowledge(org:string,identity:VerifiedIdentity,
  idInput:unknown,reasonInput:unknown){
  const id=this.knowledgeId(idInput,'document ID');
  const reason=required(reasonInput,'revocation rationale',1600);
  if(reason.length<12)throw new BadRequestException('Detailed revocation rationale required');
  return this.knowledgeTx(org,async tx=>{
   await this.knowledgeActor(tx,org,identity,'MANAGE_TENANT');
   const doc=await tx.knowledgeDocument.findFirst({where:{organizationId:org,id}});
   if(!doc)throw new NotFoundException('Knowledge document not found in tenant');
   if(doc.status==='REVOKED')return{documentId:id,status:'REVOKED',replayed:true};
   return revokeKnowledgeDocumentIn(tx,org,identity.userId,doc,reason);
  });
 }
 /**
  * Gate 1: live, human-reviewed source; Gate 2: permitted agent scope;
  * Gate 3: indexed lexical candidate shortlist + LOCAL sparse cosine scoring.
  * This is evidence retrieval, NOT fact validation or provider semantic RAG.
  */
 private async knowledgeRetrieve(org:string,queryRaw:unknown,
  agentId?:string,limitRaw?:unknown,existingTx?:Prisma.TransactionClient){
  const query=required(queryRaw,'knowledge query',400);
  if(query.length<3)throw new BadRequestException('Knowledge query too short');
  const limit=limitRaw===undefined?5:limitRaw;
  if(!Number.isSafeInteger(limit)||(limit as number)<1||(limit as number)>10)
   throw new BadRequestException('Knowledge result limit must be 1-10');
  const terms=knowledgeTerms(query);
  if(!terms.length)return{results:[],query,reviewedOnly:true,
   independentlyVerified:false,externalEffectsAuthorized:false,
   retrievalMethod:'POSTGRES_FULL_TEXT_PLUS_LOCAL_SPARSE_VECTOR' as const,
   semanticModelEmbeddings:false};
  const queryVector=sparseKnowledgeVector(query);
  const search=async(tx:Prisma.TransactionClient)=>{
   // Strictly intersect tenant, review state, source freshness, agent ACL,
   // indexed terms and FTS before any content crosses the service boundary.
   const rows=await tx.$queryRaw<Array<{
    id:string;ordinal:number;content:string;digest:string;
    vector:number[];textRank:number;documentId:string;
    title:string;sourceUrl:string|null;sourceKey:string;contentDigest:string;
    publishedAt:Date|null;expiresAt:Date|null
   }>>`
    SELECT c."id",c."ordinal",c."content",c."digest",c."vector",
     ts_rank_cd(to_tsvector('english',c."content"),
      plainto_tsquery('english',${query}))::float8 AS "textRank",
     d."id" AS "documentId",d."title",d."sourceUrl",d."sourceKey",
     d."contentDigest",d."publishedAt",d."expiresAt"
    FROM "KnowledgeChunk" c
    JOIN "KnowledgeDocument" d ON d."id"=c."documentId"
     AND d."organizationId"=c."organizationId"
    WHERE c."organizationId"=${org} AND d."organizationId"=${org}
     AND d."status"='REVIEWED'
     AND (d."expiresAt" IS NULL OR d."expiresAt">CURRENT_TIMESTAMP)
     AND (${agentId??null}::text IS NULL OR
      (d."accessMode"='AGENT_SCOPED' AND ${agentId??null}::text=ANY(d."agentScope")))
     AND (c."terms" && ${terms}::text[] OR
      to_tsvector('english',c."content") @@ plainto_tsquery('english',${query}))
    ORDER BY "textRank" DESC,c."createdAt" DESC LIMIT 250`;
   const scored=rows.filter(row=>!agentId||safeForAgentEvidence(row.content)).map(row=>{
    const cosine=knowledgeCosine(row.vector,queryVector);
    const score=evidenceScore({textRank:row.textRank,cosine,
     publishedAt:row.publishedAt});
    return{documentId:row.documentId,chunkId:row.id,ordinal:row.ordinal,
     citationRef:'kb:'+row.documentId+':'+row.ordinal+':'+row.digest.slice(7,19),
     snippet:row.content.slice(0,480),chunkDigest:row.digest,
     sourceDigest:row.contentDigest,sourceKey:row.sourceKey,
     sourceTitle:row.title,sourceUrl:row.sourceUrl,
     publishedAt:row.publishedAt,expiresAt:row.expiresAt,score,
     independentlyVerified:false,untrustedSourceText:true,
     externalEffectsAuthorized:false};
   }).sort((a,b)=>b.score-a.score||
    a.documentId.localeCompare(b.documentId)||a.ordinal-b.ordinal);
   // Avoid citation flooding: take at most two excerpts per source.
   const perSource=new Map<string,number>();
   const results= scored.filter(x=>{
    const n=perSource.get(x.documentId)??0;
    if(n>=2)return false;
    perSource.set(x.documentId,n+1);return true;
   }).slice(0,limit as number);
   return{query,results,reviewedOnly:true,
    retrievalMethod:'POSTGRES_FULL_TEXT_PLUS_LOCAL_SPARSE_VECTOR' as const,
    semanticModelEmbeddings:false,independentlyVerified:false,
    externalEffectsAuthorized:false};
  };
  return existingTx?search(existingTx):this.knowledgeTx(org,search);
 }
 async searchKnowledge(org:string,identity:VerifiedIdentity,
  query:unknown,limit?:unknown){
  await this.knowledgeTx(org,tx=>this.knowledgeActor(tx,org,identity,'READ_AUDIT'));
  return this.knowledgeRetrieve(org,query,undefined,limit);
 }
 async contextForAgent(org:string,agentId:string,query:unknown,
  existingTx?:Prisma.TransactionClient){
  if(!AGENT_ROSTER.some(a=>a.id===agentId)&&!isSpecialistId(agentId))
   throw new ForbiddenException('Unknown canonical agent or registered specialist cannot retrieve knowledge');
  const load=async(tx:Prisma.TransactionClient)=>{
   if(isSpecialistId(agentId))await assertReviewedSpecialist(tx,org,agentId);
   const retrieved=await this.knowledgeRetrieve(org,query,agentId,3,tx);
   const now=new Date();
   // E01: only the current reviewed business-profile revision reaches agents; superseded revisions are dropped.
   const profileDocs=await tx.knowledgeDocument.findMany({where:{organizationId:org,status:'REVIEWED',sourceKey:{startsWith:BUSINESS_PROFILE_PREFIX}},
    select:{id:true,status:true,reviewedAt:true,expiresAt:true},take:200});
   const currentProfile=currentProfileRevision(profileDocs,now);
   const superseded=new Set(profileDocs.filter(d=>d.id!==currentProfile).map(d=>d.id));
   const base={...retrieved,results:retrieved.results.filter(x=>!superseded.has(x.documentId))};
   // Every memory is anchored to a still-reviewed, still-allowed source.
   const memories=await tx.agentKnowledgeMemory.findMany({
    where:{organizationId:org,agentId,status:'APPROVED',expiresAt:{gt:now},
     sourceDocument:{status:'REVIEWED',accessMode:'AGENT_SCOPED',
      agentScope:{has:agentId},OR:[{expiresAt:null},{expiresAt:{gt:now}}]}},
    orderBy:{reviewedAt:'desc'},take:8,
    select:{id:true,documentId:true,content:true,contentDigest:true,
     expiresAt:true,sourceDocument:{select:{contentDigest:true,sourceKey:true}}}
   });
   const eligibleMemories=memories.filter(m=>safeForAgentEvidence(m.content));
   const conflict=await findReviewedKnowledgeConflict(tx,org,agentId,
    [...base.results.map(x=>x.documentId),...eligibleMemories.map(x=>x.documentId)],now);
   if(conflict)throw new ConflictException('Reviewed knowledge conflict requires qualified human resolution before agent use');
   const sourceIds=[...new Set(base.results.map(x=>x.documentId))];
   const relations=sourceIds.length?await tx.knowledgeRelation.findMany({
    where:{organizationId:org,status:'REVIEWED',
     fromDocumentId:{in:sourceIds},
     fromDocument:{status:'REVIEWED',accessMode:'AGENT_SCOPED',
      agentScope:{has:agentId},OR:[{expiresAt:null},{expiresAt:{gt:now}}]},
     toDocument:{status:'REVIEWED',accessMode:'AGENT_SCOPED',
      agentScope:{has:agentId},OR:[{expiresAt:null},{expiresAt:{gt:now}}]}},
    take:12,orderBy:{createdAt:'desc'},
    select:{id:true,fromDocumentId:true,toDocumentId:true,
     relationType:true,noteDigest:true,
     toDocument:{select:{title:true,contentDigest:true,sourceKey:true}}}
   }):[];
   return{...base,memories:eligibleMemories.map(m=>({
    memoryId:m.id,documentId:m.documentId,
    citationRef:'km:'+m.id+':'+m.contentDigest.slice(7,19),
    text:m.content,contentDigest:m.contentDigest,
    sourceDigest:m.sourceDocument.contentDigest,
    sourceKey:m.sourceDocument.sourceKey,expiresAt:m.expiresAt,
    humanReviewed:true,independentlyVerified:false,
    externalEffectsAuthorized:false
   })),
   relations:relations.map(edge=>({
    edgeId:edge.id,fromDocumentId:edge.fromDocumentId,
    toDocumentId:edge.toDocumentId,relationType:edge.relationType,
    relatedSourceKey:edge.toDocument.sourceKey,
    relatedTitle:edge.toDocument.title,
    relatedDigest:edge.toDocument.contentDigest,
    edgeNoteDigest:edge.noteDigest,scientificTruthVerified:false,
    externalEffectsAuthorized:false
   })),
   agentMemoryWritesAllowed:false as const,graphTruthVerified:false as const};
  };
  return existingTx?load(existingTx):this.knowledgeTx(org,load);
 }
 /** Same-canonical-context, zero-egress operator readback for inspecting which
  * reviewed source, scoped memory and approved graph evidence a particular
  * agent may see. OIDC membership and all source reads share one tenant tx.
  * No model prompts, tool calls, memory writes or skill promotions occur.
  */
 async previewAgentContext(org:string,identity:VerifiedIdentity,raw:{
  agentId?:unknown;query?:unknown
 }){
  const agentId=raw?.agentId;
  if(typeof agentId!=="string"||(!AGENT_ROSTER.some(a=>a.id===agentId)&&!isSpecialistId(agentId)))
   throw new ForbiddenException("Canonical agent or reviewed specialist identity required");
  return this.knowledgeTx(org,async tx=>{
   await this.knowledgeActor(tx,org,identity,"READ_AUDIT");
   if(isSpecialistId(agentId))await assertActorPermissionInTenantTransaction(tx,identity,"READ_AUDIT");
   const context=await this.contextForAgent(org,agentId,raw?.query,tx);
   return{...context,agentId,
    inspectionOnly:true as const,sourceReviewIsScientificTruth:false as const,
    realModelInvocations:0 as const,mcpCalls:0 as const,a2aCalls:0 as const,
    autonomousMemoryWrites:0 as const,skillPromotions:0 as const,
    externalEffectsAuthorized:false as const};
  });
 }

 /**
  * Source-approved learning can only create a QUARANTINED LearningSignal.
  * The pre-existing verify -> propose -> evaluate -> code-review pipeline
  * remains the only path for acquiring a skill; auto-learning is prohibited.
  */
 async promoteKnowledgeSignal(org:string,identity:VerifiedIdentity,
  documentIdInput:unknown,raw:{topic?:unknown;sector?:unknown}){
  const documentId=this.knowledgeId(documentIdInput,'document ID');
  const topic=required(raw?.topic,'learning topic',180);
  const sector=required(raw?.sector,'learning sector',120);
  return this.knowledgeTx(org,async tx=>{
   await this.knowledgeActor(tx,org,identity,'MANAGE_TENANT');
   const doc=await tx.knowledgeDocument.findFirst({where:{organizationId:org,
    id:documentId,status:'REVIEWED'}});
   if(doc?.agentScope.some(isSpecialistId))throw new ForbiddenException('Specialist-only evidence cannot promote shared learning signals');
   if(!doc||!doc.sourceUrl||doc.expiresAt&&doc.expiresAt<=new Date())
    throw new ConflictException('Only active reviewed HTTPS evidence may enter learning');
   const prior=await tx.learningSignal.findFirst({where:{
    organizationId:org,knowledgeDocumentId:documentId}});
   if(prior)return{signalId:prior.id,status:prior.status,replayed:true,
    skillReleased:false};
   const chunk=await tx.knowledgeChunk.findFirst({where:{
    organizationId:org,documentId},orderBy:{ordinal:'asc'}});
   if(!chunk||!chunk.content)throw new ConflictException('Source evidence unavailable');
   if(agentContentRisks(chunk.content).length)
    throw new ForbiddenException('Risk-marked evidence cannot promote learning signals');
   const fingerprint=knowledgeSourceDigest(JSON.stringify([
    'knowledge-document-v1',org,documentId,doc.contentDigest])).slice(7);
   const signal=await tx.learningSignal.create({data:{
    id:randomUUID(),organizationId:org,fingerprint,
    topic,sector,sourceUrl:doc.sourceUrl,sourceTitle:doc.title,
    observedAt:new Date(),sourcePublishedAt:doc.publishedAt,
    evidence:{summary:chunk.content.slice(0,700),
     excerpt:chunk.content.slice(0,400),
     knowledgeDocumentId:documentId,sourceDigest:doc.contentDigest,
     independentlyVerified:false},
    knowledgeDocumentId:documentId,status:'QUARANTINED'
   }});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',
    actorId:identity.userId,action:'KNOWLEDGE_LINKED_LEARNING_SIGNAL_QUARANTINED',
    objectType:'LearningSignal',objectId:signal.id,correlationId:signal.id,
    after:{knowledgeDocumentId:documentId,sourceDigest:doc.contentDigest,
     skillReleased:false,independentlyVerified:false}}});
   return{signalId:signal.id,status:'QUARANTINED',replayed:false,
    skillReleased:false};
  });
 }

 /**
  * R3-I graph edges have existing KnowledgeDocument endpoints, never
  * shadow graph nodes. Metadata records a reviewed relation, NOT truth.
  */
 async proposeKnowledgeRelation(org:string,identity:VerifiedIdentity,raw:{
  fromDocumentId?:unknown;toDocumentId?:unknown;
  relationType?:unknown;note?:unknown
 }){
  const fromDocumentId=this.knowledgeId(raw?.fromDocumentId,'source ID');
  const toDocumentId=this.knowledgeId(raw?.toDocumentId,'target ID');
  if(fromDocumentId===toDocumentId)
   throw new BadRequestException('Knowledge relation cannot link a source to itself');
  const relationType=raw?.relationType;
  if(!['SHARES_TOPIC','METHODOLOGICALLY_RELATED','REPORTS_CONFLICT'].includes(relationType as string))
   throw new BadRequestException('Only non-assertive source relationship labels allowed');
  const note=required(raw?.note,'relationship rationale',600);
  if(note.length<12)throw new BadRequestException('Detailed source relation note required');
  const noteDigest=knowledgeSourceDigest(note);
  return this.knowledgeTx(org,async tx=>{
   await this.knowledgeActor(tx,org,identity,'MANAGE_TENANT');
   const now=new Date();
   const sources=await tx.knowledgeDocument.findMany({where:{
    organizationId:org,id:{in:[fromDocumentId,toDocumentId]},
    status:'REVIEWED',OR:[{expiresAt:null},{expiresAt:{gt:now}}]
   }});
   if(sources.length!==2)throw new ConflictException(
    'Both relation endpoints must be reviewed unexpired tenant sources');
   const existing=await tx.knowledgeRelation.findFirst({where:{
    organizationId:org,fromDocumentId,toDocumentId,
    relationType:relationType as string}});
   if(existing){
    if(existing.noteDigest!==noteDigest)
     throw new ConflictException('Immutable graph edge cannot be overwritten');
    return{edgeId:existing.id,status:existing.status,
     replayed:true,scientificTruthVerified:false};
   }
   const edge=await tx.knowledgeRelation.create({data:{
    id:randomUUID(),organizationId:org,fromDocumentId,toDocumentId,
    relationType:relationType as string,note,noteDigest,
    createdBy:identity.userId,status:'PROPOSED'
   }});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',
    actorId:identity.userId,action:'KNOWLEDGE_GRAPH_EDGE_PROPOSED',
    objectType:'KnowledgeRelation',objectId:edge.id,correlationId:edge.id,
    after:{fromDocumentId,toDocumentId,relationType:relationType as string,
     noteDigest,scientificTruthVerified:false}}});
   return{edgeId:edge.id,status:'PROPOSED' as const,
    replayed:false,scientificTruthVerified:false};
  });
 }
 async reviewKnowledgeRelation(org:string,identity:VerifiedIdentity,
  idRaw:unknown,decision:unknown,reasonRaw:unknown){
  const id=this.knowledgeId(idRaw,'graph edge ID');
  if(!['APPROVE','REVOKE'].includes(decision as string))
   throw new BadRequestException('Graph review requires APPROVE or REVOKE');
  const reason=required(reasonRaw,'review rationale',1000);
  if(reason.length<12)throw new BadRequestException('Review rationale must be detailed');
  return this.knowledgeTx(org,async tx=>{
   await this.knowledgeActor(tx,org,identity,'MANAGE_TENANT');
   const edge=await tx.knowledgeRelation.findFirst({where:{id,organizationId:org}});
   if(!edge)throw new NotFoundException('Graph relation not found in tenant');
   if(edge.status!=='PROPOSED')
    throw new ConflictException('Only proposed graph edges may be reviewed');
   if(edge.createdBy===identity.userId)
    throw new ForbiddenException('Independent graph edge reviewer required');
   if(edge.relationType==='REPORTS_CONFLICT')
    await assertActorPermissionInTenantTransaction(tx,identity,'MANAGE_TENANT');
   const now=new Date();
   if(decision==='APPROVE'){
    const docs=await tx.knowledgeDocument.count({where:{
     organizationId:org,id:{in:[edge.fromDocumentId,edge.toDocumentId]},
     status:'REVIEWED',OR:[{expiresAt:null},{expiresAt:{gt:now}}]
    }});
    if(docs!==2)throw new ConflictException('Graph sources changed after proposal');
   }
   const status=decision==='APPROVE'?'REVIEWED':'REVOKED';
   const changed=await tx.knowledgeRelation.updateMany({where:{
    id,organizationId:org,status:'PROPOSED'},data:
    status==='REVIEWED'?{status,reviewedBy:identity.userId,reviewedAt:now}:{
     status:'REVOKED',note:'',revokedBy:identity.userId,revokedAt:now
    }});
   if(changed.count!==1)throw new ConflictException('Concurrent relation review');
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',
    actorId:identity.userId,action:'KNOWLEDGE_GRAPH_EDGE_'+status,
    objectType:'KnowledgeRelation',objectId:id,correlationId:id,
    after:{reason,status,noteDigest:edge.noteDigest,
     scientificTruthVerified:false,agentAutonomyAuthorized:false}}});
   return{edgeId:id,status,scientificTruthVerified:false};
  });
 }
 async revokeKnowledgeRelation(org:string,identity:VerifiedIdentity,
  idRaw:unknown,reasonRaw:unknown){
  const id=this.knowledgeId(idRaw,'graph edge ID');
  const reason=required(reasonRaw,'revocation reason',1000);
  if(reason.length<12)throw new BadRequestException('Revocation reason must be detailed');
  return this.knowledgeTx(org,async tx=>{
   await this.knowledgeActor(tx,org,identity,'MANAGE_TENANT');
   const edge=await tx.knowledgeRelation.findFirst({where:{organizationId:org,id}});
   if(!edge)throw new NotFoundException('Knowledge relation not found');
   if(edge.status==='REVOKED')return{edgeId:id,status:'REVOKED',replayed:true};
   const withdrawsConflict=edge.status==='REVIEWED'&&edge.relationType==='REPORTS_CONFLICT';
   if(withdrawsConflict){
    if(edge.createdBy===identity.userId)
     throw new ForbiddenException('Independent reviewer required to withdraw a reviewed knowledge conflict');
    await assertActorPermissionInTenantTransaction(tx,identity,'MANAGE_TENANT');
   }
   const now=new Date();
   const changed=await tx.knowledgeRelation.updateMany({where:{
    organizationId:org,id,status:edge.status},data:{
    status:'REVOKED',note:'',revokedBy:identity.userId,revokedAt:now
   }});
   if(changed.count!==1)throw new ConflictException('Concurrent relation revocation');
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',
    actorId:identity.userId,action:'KNOWLEDGE_GRAPH_EDGE_REVOKED',
    objectType:'KnowledgeRelation',objectId:id,correlationId:id,
    after:{reason,sourceRevocation:false,noteScrubbed:true,conflictHoldWithdrawn:withdrawsConflict,scientificTruthVerified:false}}});
   return{edgeId:id,status:'REVOKED' as const,replayed:false};
  });
 }
 async graphForReviewer(org:string,identity:VerifiedIdentity,docIdRaw:unknown){
  const documentId=this.knowledgeId(docIdRaw,'graph source ID');
  return this.knowledgeTx(org,async tx=>{
   await this.knowledgeActor(tx,org,identity,'READ_AUDIT');
   const source=await tx.knowledgeDocument.findFirst({where:{
    organizationId:org,id:documentId}});
   if(!source)throw new NotFoundException('Knowledge graph source not found');
   const now=new Date();
   const relations=await tx.knowledgeRelation.findMany({where:{
    organizationId:org,status:'REVIEWED',
    OR:[{fromDocumentId:documentId},{toDocumentId:documentId}],
    fromDocument:{status:'REVIEWED',
     OR:[{expiresAt:null},{expiresAt:{gt:now}}]},
    toDocument:{status:'REVIEWED',
     OR:[{expiresAt:null},{expiresAt:{gt:now}}]}
   },orderBy:{createdAt:'desc'},take:100});
   return{documentId,edges:relations.map(e=>({
    edgeId:e.id,fromDocumentId:e.fromDocumentId,toDocumentId:e.toDocumentId,
    relationType:e.relationType,note:e.note,noteDigest:e.noteDigest,
    reviewedAt:e.reviewedAt,scientificTruthVerified:false
   })),graphTruthVerified:false,externalEffectsAuthorized:false};
  });
 }
 /**
  * Human-authored memory is a scoped, short-lived projection of a reviewed
  * existing knowledge document. Agents cannot call this method themselves.
  */
 async proposeAgentMemory(org:string,identity:VerifiedIdentity,raw:{
  documentId?:unknown;agentId?:unknown;memoryKey?:unknown;
  content?:unknown;expiresAt?:unknown
 }){
  const documentId=this.knowledgeId(raw?.documentId,'memory source ID');
  const agentId=required(raw?.agentId,'agent ID',100);
  if(!AGENT_ROSTER.some(a=>a.id===agentId)&&!isSpecialistId(agentId))
   throw new ForbiddenException('Memory must use an immutable canonical agent ID or reviewed specialist ID');
  const memoryKey=this.knowledgeId(raw?.memoryKey,'memory key');
  if(memoryKey.length<12)throw new BadRequestException('Stable memory key needs 12+ characters');
  const content=required(raw?.content,'memory content',1200);
  if(content.length<40)throw new BadRequestException('Substantive memory content required');
  if(!safeForAgentEvidence(content))
   throw new ForbiddenException('Instructions or exfiltration attempts cannot become agent memory');
  const expiresAt=this.knowledgeDate(raw?.expiresAt,'memory expiry');
  if(!expiresAt||expiresAt<=new Date()||
     expiresAt.getTime()>Date.now()+30*86400000)
   throw new BadRequestException('Memory expiry must be in next 30 days');
  const contentDigest=knowledgeSourceDigest(content);
  return this.knowledgeTx(org,async tx=>{
   await this.knowledgeActor(tx,org,identity,'MANAGE_TENANT');
   if(isSpecialistId(agentId)){await assertActorPermissionInTenantTransaction(tx,identity,'MANAGE_TENANT');await assertReviewedSpecialist(tx,org,agentId);}
   const doc=await tx.knowledgeDocument.findFirst({where:{
    organizationId:org,id:documentId,status:'REVIEWED',
    accessMode:'AGENT_SCOPED',agentScope:{has:agentId},
    OR:[{expiresAt:null},{expiresAt:{gte:expiresAt}}]
   }});
   if(!doc)throw new ConflictException('Memory source must be reviewed, scoped and unexpired');
   const existing=await tx.agentKnowledgeMemory.findFirst({where:{
    organizationId:org,agentId,memoryKey}});
   if(existing){
    if(existing.documentId!==documentId||existing.contentDigest!==contentDigest||
       existing.expiresAt.getTime()!==expiresAt.getTime())
     throw new ConflictException('Immutable memory key reused for different evidence');
    return{memoryId:existing.id,status:existing.status,replayed:true};
   }
   const memory=await tx.agentKnowledgeMemory.create({data:{
    id:randomUUID(),organizationId:org,agentId,documentId,
    memoryKey,content,contentDigest,expiresAt,createdBy:identity.userId,
    status:'PROPOSED'
   }});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',
    actorId:identity.userId,action:'AGENT_MEMORY_PROPOSED',
    objectType:'AgentKnowledgeMemory',objectId:memory.id,
    correlationId:memory.id,after:{documentId,agentId,contentDigest,
     expiresAt:expiresAt.toISOString(),autonomousLearning:false}}});
   return{memoryId:memory.id,status:'PROPOSED' as const,
    replayed:false,expiresAt,autoActivated:false};
  });
 }
 async reviewAgentMemory(org:string,identity:VerifiedIdentity,
  idRaw:unknown,decision:unknown,reasonRaw:unknown){
  const id=this.knowledgeId(idRaw,'memory ID');
  if(!['APPROVE','REVOKE'].includes(decision as string))
   throw new BadRequestException('Memory decision requires APPROVE or REVOKE');
  const reason=required(reasonRaw,'memory review rationale',1000);
  if(reason.length<12)throw new BadRequestException('Memory review rationale must be detailed');
  return this.knowledgeTx(org,async tx=>{
   await this.knowledgeActor(tx,org,identity,'MANAGE_TENANT');
   const memory=await tx.agentKnowledgeMemory.findFirst({where:{
    id,organizationId:org}});
   if(!memory)throw new NotFoundException('Agent memory not found in tenant');
   if(memory.status!=='PROPOSED')
    throw new ConflictException('Only proposed memory may be reviewed');
   if(memory.createdBy===identity.userId)
    throw new ForbiddenException('Independent agent memory reviewer required');
   const now=new Date();
   if(decision==='APPROVE'){
    if(isSpecialistId(memory.agentId)){await assertActorPermissionInTenantTransaction(tx,identity,'MANAGE_TENANT');await assertReviewedSpecialist(tx,org,memory.agentId);}
    if(!safeForAgentEvidence(memory.content))
     throw new ForbiddenException('Risk-marked memory cannot be approved');
    const doc=await tx.knowledgeDocument.findFirst({where:{
     organizationId:org,id:memory.documentId,status:'REVIEWED',
     accessMode:'AGENT_SCOPED',agentScope:{has:memory.agentId},
     OR:[{expiresAt:null},{expiresAt:{gte:memory.expiresAt}}]
    }});
    if(!doc||memory.expiresAt<=now)
     throw new ConflictException('Source ACL or memory expiry changed');
   }
   const status=decision==='APPROVE'?'APPROVED':'REVOKED';
   const changed=await tx.agentKnowledgeMemory.updateMany({where:{
    organizationId:org,id,status:'PROPOSED'},data:
    status==='APPROVED'?{status,reviewedBy:identity.userId,reviewedAt:now}:{
     status:'REVOKED',content:'',revokedBy:identity.userId,revokedAt:now
    }});
   if(changed.count!==1)throw new ConflictException('Concurrent memory decision');
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',
    actorId:identity.userId,action:'AGENT_MEMORY_'+status,
    objectType:'AgentKnowledgeMemory',objectId:id,correlationId:id,
    after:{reason,agentId:memory.agentId,documentId:memory.documentId,
     contentDigest:memory.contentDigest,autonomousLearning:false}}});
   return{memoryId:id,status,autoActivated:false};
  });
 }
 async revokeAgentMemory(org:string,identity:VerifiedIdentity,
  idRaw:unknown,reasonRaw:unknown){
  const id=this.knowledgeId(idRaw,'memory ID');
  const reason=required(reasonRaw,'memory revocation reason',1000);
  if(reason.length<12)throw new BadRequestException('Memory revocation reason must be detailed');
  return this.knowledgeTx(org,async tx=>{
   await this.knowledgeActor(tx,org,identity,'MANAGE_TENANT');
   const memory=await tx.agentKnowledgeMemory.findFirst({where:{
    id,organizationId:org}});
   if(!memory)throw new NotFoundException('Agent memory not found');
   if(memory.status==='REVOKED')
    return{memoryId:id,status:'REVOKED',replayed:true};
   const changed=await tx.agentKnowledgeMemory.updateMany({where:{
    id,organizationId:org,status:memory.status},data:{
    status:'REVOKED',content:'',revokedBy:identity.userId,revokedAt:new Date()
   }});
   if(changed.count!==1)throw new ConflictException('Concurrent memory kill switch');
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',
    actorId:identity.userId,action:'AGENT_MEMORY_REVOKED',
    objectType:'AgentKnowledgeMemory',objectId:id,correlationId:id,
    after:{reason,contentScrubbed:true,sourceDocumentId:memory.documentId}}});
   return{memoryId:id,status:'REVOKED' as const,replayed:false};
  });
 }
 async memoriesForReviewer(org:string,identity:VerifiedIdentity,agentIdRaw?:unknown){
  const agentId=agentIdRaw===undefined?undefined:required(agentIdRaw,'agent ID',100);
  if(agentId&&!AGENT_ROSTER.some(a=>a.id===agentId)&&!isSpecialistId(agentId))
   throw new BadRequestException('Unknown canonical agent or registered specialist');
  return this.knowledgeTx(org,async tx=>{
   await this.knowledgeActor(tx,org,identity,'READ_AUDIT');
   if(agentId&&isSpecialistId(agentId)){await assertActorPermissionInTenantTransaction(tx,identity,'READ_AUDIT');await assertReviewedSpecialist(tx,org,agentId);}
   const rows=await tx.agentKnowledgeMemory.findMany({where:{
    organizationId:org,...(agentId?{agentId}:{})},
    take:100,orderBy:{createdAt:'desc'}});
   return rows.map(x=>({memoryId:x.id,agentId:x.agentId,documentId:x.documentId,
    memoryKey:x.memoryKey,status:x.status,expiresAt:x.expiresAt,
    contentDigest:x.contentDigest,createdBy:x.createdBy,
    reviewedBy:x.reviewedBy,content:x.content,
    independentlyVerified:false,autoActivated:false}));
  });
 }
 async recordKnowledgeFeedback(org:string,identity:VerifiedIdentity,raw:{
  query?:unknown;chunkId?:unknown;label?:unknown;reason?:unknown;agentId?:unknown
 }){
  const query=required(raw?.query,'feedback search query',400);
  if(query.length<3)throw new BadRequestException('Feedback query too short');
  const chunkId=this.knowledgeId(raw?.chunkId,'chunk ID');
  const label=raw?.label;
  if(!['RELEVANT','IRRELEVANT','MISLEADING'].includes(label as string))
   throw new BadRequestException('Feedback label not recognized');
  const reason=required(raw?.reason,'feedback review rationale',800);
  if(reason.length<12)throw new BadRequestException('Detailed feedback rationale required');
  const queryDigest=feedbackDigest(query);
  const specialist=raw?.agentId;
  if(specialist!==undefined&&!isSpecialistId(specialist))throw new BadRequestException('Explicit specialist feedback identity required');
  return this.knowledgeTx(org,async tx=>{
   await this.knowledgeActor(tx,org,identity,'MANAGE_TENANT');
   if(isSpecialistId(specialist)){await assertActorPermissionInTenantTransaction(tx,identity,'MANAGE_TENANT');await assertReviewedSpecialist(tx,org,specialist);}
   const chunk=await tx.knowledgeChunk.findFirst({where:{
    organizationId:org,id:chunkId,
    document:{status:'REVIEWED',...(isSpecialistId(specialist)?{accessMode:'AGENT_SCOPED',agentScope:{has:specialist}}:{}),
     OR:[{expiresAt:null},{expiresAt:{gt:new Date()}}]}
   }});
   if(!chunk)throw new ConflictException('Feedback must target live reviewed source chunk');
   if(isSpecialistId(specialist)&&!(await this.knowledgeRetrieve(org,query,specialist,3,tx)).results.some(x=>x.chunkId===chunkId))throw new ConflictException('Feedback must target an observed specialist retrieval result');
   const feedbackId=randomUUID();
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',
    actorId:identity.userId,action:'KNOWLEDGE_RETRIEVAL_FEEDBACK',
    objectType:'KnowledgeChunk',objectId:chunkId,correlationId:feedbackId,
    after:{queryDigest,chunkDigest:chunk.digest,documentId:chunk.documentId,
     relevance:label as string,reason,...(isSpecialistId(specialist)?{specialistAgentId:specialist}:{}),autonomousWeightChange:false,
     automaticSkillRelease:false}}});
   return{feedbackId,queryDigest,label,...(isSpecialistId(specialist)?{specialistAgentId:specialist}:{}),
    automaticRankingChange:false,automaticSkillRelease:false};
  });
 }
 async feedbackSummary(org:string,identity:VerifiedIdentity){
  return this.knowledgeTx(org,async tx=>{
   await this.knowledgeActor(tx,org,identity,'READ_AUDIT');
   const rows=await tx.auditEvent.findMany({where:{
    organizationId:org,action:'KNOWLEDGE_RETRIEVAL_FEEDBACK',
    objectType:'KnowledgeChunk'},take:200,orderBy:{occurredAt:'desc'},
    select:{after:true}});
   const counts={RELEVANT:0,IRRELEVANT:0,MISLEADING:0};
   for(const row of rows){
    const label=(row.after as {relevance?:string}|null)?.relevance;
    if(label&&label in counts)
     counts[label as keyof typeof counts]++;
   }
   return{organizationId:org,observations:rows.length,labels:counts,
    autoRetrained:false,automaticMemoryWrites:false,scientificAccuracyVerified:false};
  });
 }
 async evaluateKnowledgeRetrieval(org:string,identity:VerifiedIdentity,raw:{
  cases?:unknown;k?:unknown;agentId?:unknown
 }){
  const specialist=raw?.agentId;
  if(specialist!==undefined&&!isSpecialistId(specialist))throw new BadRequestException('Explicit specialist evaluation identity required');
  const cases=parseRetrievalCases(raw?.cases);
  const cutoff=raw?.k??5;
  if(!Number.isSafeInteger(cutoff)||(cutoff as number)<1||(cutoff as number)>10)
   throw new BadRequestException('Evaluation cutoff must be 1-10');
  return this.knowledgeTx(org,async tx=>{
   await this.knowledgeActor(tx,org,identity,'MANAGE_TENANT');
   if(isSpecialistId(specialist)){await assertActorPermissionInTenantTransaction(tx,identity,'MANAGE_TENANT');await assertReviewedSpecialist(tx,org,specialist);}
   const ids=[...new Set(cases.flatMap(c=>c.relevantDocumentIds))];
   const count=await tx.knowledgeDocument.count({where:{
    organizationId:org,id:{in:ids},status:'REVIEWED',...(isSpecialistId(specialist)?{accessMode:'AGENT_SCOPED',agentScope:{has:specialist}}:{}),
    OR:[{expiresAt:null},{expiresAt:{gt:new Date()}}]
   }});
   if(count!==ids.length)throw new ConflictException(
    'Every expected retrieval source must be reviewed, unexpired and in tenant');
   const observations=[];
   for(const item of cases){
    const result=await this.knowledgeRetrieve(org,item.query,isSpecialistId(specialist)?specialist:undefined,cutoff,tx);
    const rankedDocumentIds=[...new Set(result.results.map(x=>x.documentId))];
    observations.push({id:item.id,rankedDocumentIds,
     relevantDocumentIds:item.relevantDocumentIds});
   }
   const metrics=evaluationMetrics(observations,cutoff as number);
   const evaluationId=randomUUID();
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',
    actorId:identity.userId,action:'KNOWLEDGE_RETRIEVAL_EVALUATED',
    objectType:'KnowledgeRetrievalEvaluation',objectId:evaluationId,
    correlationId:evaluationId,after:{
     ...metrics,...(isSpecialistId(specialist)?{specialistAgentId:specialist}:{}),observations:metrics.observations.map(x=>({
      ...x,queryDigest:feedbackDigest(cases.find(c=>c.id===x.id)!.query)
     })),
     claimVerification:false,promotionAuthorized:false
    } as Prisma.InputJsonValue}});
   return{evaluationId,...metrics,...(isSpecialistId(specialist)?{specialistAgentId:specialist}:{}),automaticSkillRelease:false};
  });
 }
 async createReviewedWatch(org:string,identity:VerifiedIdentity,raw:unknown){
  const r=watchInput(raw,['topic','sector','intervalHours']);
  const topic=required(r.topic,'watch topic',180).toLowerCase(),sector=required(r.sector,'watch sector',120).toLowerCase();
  if(/[\u0000-\u001f\u007f]/.test(topic+sector)||typeof r.intervalHours!=='number'||![24,72,168].includes(r.intervalHours))
   throw new BadRequestException('Valid topic, sector and supported interval required');
  const intervalHours=r.intervalHours;
  if(!identity||identity.organizationId!==org)throw new ForbiddenException('Verified tenant watch manager required');
  try{return await this.knowledgeTx(org,async tx=>{
   await assertActorPermissionInTenantTransaction(tx,identity,'DECIDE_APPROVAL');
   const prior=await tx.marketingResearchWatch.findUnique({where:{organizationId_topic_sector:{organizationId:org,topic,sector}}});
   if(prior){
    if(prior.intervalHours!==intervalHours)throw new ConflictException('Watch already exists with different interval');
    return{...watchView(prior,new Date()),replayed:true};
   }
   if(await tx.marketingResearchWatch.count({where:{organizationId:org}})>=100)
    throw new ConflictException('Tenant watch limit reached');
   const now=new Date(),row=await tx.marketingResearchWatch.create({data:{id:randomUUID(),organizationId:org,
    topic,sector,intervalHours,createdBy:identity.userId,nextDueAt:now}});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,
    action:'REVIEWED_WATCH_CREATED',objectType:'MarketingResearchWatch',objectId:row.id,
    correlationId:row.id,after:{topic,sector,intervalHours,version:1,externalAcquisitionEnabled:false}}});
   return{...watchView(row,now),replayed:false};
  });}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&['P2002','P2034'].includes(e.code))
   throw new ConflictException('Concurrent watch creation; refresh and retry');throw e;}
 }
 async listReviewedWatches(org:string,identity:VerifiedIdentity){
  if(!identity||identity.organizationId!==org)throw new ForbiddenException('Verified tenant watch reviewer required');
  return this.knowledgeTx(org,async tx=>{
   await assertActorPermissionInTenantTransaction(tx,identity,'READ_AUDIT');
   const now=new Date(),rows=await tx.marketingResearchWatch.findMany({where:{organizationId:org},
    orderBy:[{nextDueAt:'asc'},{id:'asc'}],take:100});
   return{watches:rows.map(x=>watchView(x,now)),externalAcquisitionEnabled:false,automaticExecutionEnabled:reviewedWatchWorkerConfigured()};
  });
 }
 async transitionReviewedWatch(org:string,identity:VerifiedIdentity,idInput:unknown,raw:unknown){
  const id=this.knowledgeId(idInput,'watch ID'),r=watchInput(raw,['action','expectedVersion']);
  if(typeof r.expectedVersion!=='number'||!Number.isSafeInteger(r.expectedVersion)||r.expectedVersion<1||
    !['EVALUATE_DUE','PAUSE','RESUME','ENABLE_AUTOMATION','DISABLE_AUTOMATION'].includes(String(r.action)))
   throw new BadRequestException('Valid watch action and expected revision required');
  if(!identity||identity.organizationId!==org)throw new ForbiddenException('Verified tenant watch manager required');
  try{return await this.knowledgeTx(org,async tx=>{
   await assertActorPermissionInTenantTransaction(tx,identity,'DECIDE_APPROVAL');
   const row=await tx.marketingResearchWatch.findFirst({where:{organizationId:org,id}});
   if(!row)throw new NotFoundException('Reviewed watch not found');
   if(row.version!==r.expectedVersion)throw new ConflictException('Watch revision changed');
   const now=new Date();
   let changes:Prisma.MarketingResearchWatchUpdateManyMutationInput;
   if(r.action==='ENABLE_AUTOMATION'||r.action==='DISABLE_AUTOMATION'){
    const enabled=r.action==='ENABLE_AUTOMATION';
    if(enabled===!!row.automaticAuthorizedBy)throw new ConflictException('Watch automation authorization already in requested state');
    changes={automaticAuthorizedBy:enabled?identity.userId:null};
   }else if(r.action==='PAUSE'||r.action==='RESUME'){
    if((r.action==='PAUSE'&&row.status!=='ACTIVE')||(r.action==='RESUME'&&row.status!=='PAUSED'))
     throw new ConflictException('Invalid watch status transition');
    changes={status:r.action==='PAUSE'?'PAUSED':'ACTIVE',
     ...(r.action==='RESUME'?{nextDueAt:now}:{})};
   }else{
    if(row.status!=='ACTIVE'||row.nextDueAt>now)throw new ConflictException('Active watch is not due');
    changes=await this.evaluateReviewedWatch(tx,org,row,now);
   }
   const changed=await tx.marketingResearchWatch.updateMany({where:{organizationId:org,id,version:row.version},
    data:{...changes,version:{increment:1}}});
   if(changed.count!==1)throw new ConflictException('Watch revision changed');
   const next=await tx.marketingResearchWatch.findFirstOrThrow({where:{organizationId:org,id}});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,
    action:'REVIEWED_WATCH_'+String(r.action),objectType:'MarketingResearchWatch',objectId:id,correlationId:id,
    after:{version:next.version,status:next.status,nextDueAt:next.nextDueAt.toISOString(),
     automaticEvaluationAuthorized:next.automaticAuthorizedBy!==null,
     evaluation:r.action==='EVALUATE_DUE'?next.lastEvaluation:null,externalAcquisitionEnabled:false} as Prisma.InputJsonValue}});
   return watchView(next,now);
  });}catch(e){if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2034')
   throw new ConflictException('Concurrent watch action; refresh before retry');throw e;}
 }
 private async evaluateReviewedWatch(tx:Prisma.TransactionClient,org:string,row:MarketingResearchWatch,now:Date):Promise<Prisma.MarketingResearchWatchUpdateManyMutationInput>{
    // Query the exact watch topic/sector BEFORE applying the limit. Never infer
    // disappearance from the global recent-200 registry window.
    const signals=await tx.learningSignal.findMany({where:{organizationId:org,status:'REVIEWED',
     topic:{equals:row.topic,mode:'insensitive'},sector:{equals:row.sector,mode:'insensitive'},
     observedAt:{lte:now},OR:[{knowledgeDocumentId:null},
      {knowledgeDocument:{status:'REVIEWED',expiresAt:null}},
      {knowledgeDocument:{status:'REVIEWED',expiresAt:{gt:now}}}]},
     orderBy:[{observedAt:'desc'},{id:'asc'}],take:201,
     select:{id:true,topic:true,sector:true,sourceUrl:true,sourceTitle:true,sourcePublishedAt:true,observedAt:true}});
    if(signals.length>200)throw new ConflictException('Watch evidence exceeds bounded window; no comparison recorded');
    const diagnostics=reviewedMarketSignals(signals,now),ids=signals.map(x=>x.id).sort();
    const previous=new Set(row.lastSignalIds),current=new Set(ids);
    const added=ids.filter(x=>!previous.has(x)),removed=row.lastSignalIds.filter(x=>!current.has(x));
    const topic=diagnostics.topics[0];
    const evaluation={status:row.lastEvaluatedAt===null?'BASELINE':added.length||removed.length?'EVIDENCE_CHANGED':'NO_ID_CHANGE',
     evidenceCount:ids.length,addedCount:added.length,removedCount:removed.length,
     addedSignalIds:added,removedSignalIds:removed,distinctSourceHosts:topic?.distinctSourceHosts??0,
     lastObservedAt:topic?.lastObservedAt??null,freshness:topic?.freshness??'NO_ELIGIBLE_EVIDENCE',
     independentVerification:false,marketShareVerified:false,marketSizingVerified:false,
     externalAcquisitionEnabled:false,asOf:now.toISOString()};
    return{lastSignalIds:ids,lastEvaluation:evaluation,lastEvaluatedAt:now,
     nextDueAt:new Date(now.getTime()+row.intervalHours*3600000)};
 }

 /** Called only by the existing opted-in worker; no HTTP route and no network.
  * Manager's persisted authorization is revalidated against current tenant IAM;
  * the actual evaluation is audited as SYSTEM, never a fabricated human session. */
 async runDueReviewedWatches(org:string){
  if(!reviewedWatchWorkerConfigured())return{evaluated:0,paused:0,conflicted:0,failed:0,enabled:false};
  const candidates=await this.knowledgeTx(org,tx=>tx.marketingResearchWatch.findMany({
   where:{organizationId:org,status:'ACTIVE',automaticAuthorizedBy:{not:null},nextDueAt:{lte:new Date()}},
   orderBy:[{nextDueAt:'asc'},{id:'asc'}],take:5,select:{id:true,version:true}}));
  let evaluated=0,paused=0,conflicted=0,failed=0;
  for(const candidate of candidates){
   try{
    const result=await this.knowledgeTx(org,async tx=>{
     const row=await tx.marketingResearchWatch.findFirst({where:{organizationId:org,id:candidate.id}});
     const now=new Date();
     if(!row||row.version!==candidate.version||row.status!=='ACTIVE'||!row.automaticAuthorizedBy||row.nextDueAt>now)return 'CONFLICT';
     const sponsor=await tx.user.findFirst({where:{organizationId:org,id:row.automaticAuthorizedBy,disabledAt:null}});
     let pauseReason:string|null=null;
     if(!sponsor?.oidcSubject)pauseReason='AUTHORIZATION_REVOKED';
     else try{
      await assertActorPermissionInTenantTransaction(tx,{organizationId:org,userId:sponsor.id,
       role:sponsor.role,email:sponsor.email,subject:sponsor.oidcSubject},'DECIDE_APPROVAL');
     }catch(e){if(e instanceof ForbiddenException)pauseReason='AUTHORIZATION_REVOKED';else throw e;}
     let changes:Prisma.MarketingResearchWatchUpdateManyMutationInput;
     if(pauseReason)changes={status:'PAUSED',automaticAuthorizedBy:null};
     else try{changes=await this.evaluateReviewedWatch(tx,org,row,now);}
     catch(e){
      if(!(e instanceof ConflictException))throw e;
      pauseReason='EVIDENCE_WINDOW_EXCEEDED';changes={status:'PAUSED'};
     }
     const changed=await tx.marketingResearchWatch.updateMany({where:{organizationId:org,id:row.id,version:row.version},
      data:{...changes,version:{increment:1}}});
     if(changed.count!==1)return 'CONFLICT';
     const next=await tx.marketingResearchWatch.findFirstOrThrow({where:{organizationId:org,id:row.id}});
     await tx.auditEvent.create({data:{organizationId:org,actorType:'SYSTEM',actorId:'market-watch-scheduler',
      action:pauseReason?'REVIEWED_WATCH_AUTOMATION_PAUSED':'REVIEWED_WATCH_AUTOMATIC_EVALUATION',
      objectType:'MarketingResearchWatch',objectId:row.id,correlationId:row.id,
      after:{version:next.version,status:next.status,reason:pauseReason,
       nextDueAt:next.nextDueAt.toISOString(),evaluation:pauseReason?null:next.lastEvaluation,
       externalAcquisitionEnabled:false} as Prisma.InputJsonValue}});
     return pauseReason?'PAUSED':'EVALUATED';
    });
    if(result==='EVALUATED')evaluated++;else if(result==='PAUSED')paused++;else conflicted++;
   }catch(e){
    if(e instanceof Prisma.PrismaClientKnownRequestError&&e.code==='P2034')conflicted++;
    else failed++;
   }
  }
  return{evaluated,paused,conflicted,failed,enabled:true};
 }
 async trendBrief(organizationId:string,sector?:string){
  const normalized=typeof sector==='string'&&sector.trim()?sector.trim().slice(0,120):undefined;
  const signals=await this.knowledgeTx(organizationId,tx=>tx.learningSignal.findMany({
   where:{organizationId,status:'REVIEWED',...(normalized?{sector:normalized}:{}),
    OR:[{knowledgeDocumentId:null},{knowledgeDocument:{status:'REVIEWED',
      expiresAt:null}},{knowledgeDocument:{status:'REVIEWED',
      expiresAt:{gt:new Date()}}}]},
   orderBy:{observedAt:'desc'},take:200,
   select:{id:true,topic:true,sector:true,sourceUrl:true,sourceTitle:true,sourcePublishedAt:true,observedAt:true}
  }));
  return{organizationId,sector:normalized??null,
   ...reviewedMarketSignals(signals,new Date())};
 }
 async signals(organizationId:string){
  return this.knowledgeTx(organizationId,tx=>tx.learningSignal.findMany({
   where:{organizationId},orderBy:{createdAt:'desc'},take:100
  }));
 }
 async proposals(organizationId:string){
  return this.knowledgeTx(organizationId,tx=>tx.agentSkillProposal.findMany({
   where:{organizationId},orderBy:{createdAt:'desc'},take:100
  }));
 }
 async propose(organizationId:string,actorId:string,raw:{signalId:string;agentId:string;skillKey:string;rationale:string}){
  const signalId=required(raw?.signalId,'signalId',200),agentId=required(raw?.agentId,'agentId',100);
  const skillKey=required(raw?.skillKey,'skillKey',120),rationale=required(raw?.rationale,'rationale',3000);
  const manifest=AGENT_ROSTER.find(a=>a.id===agentId);
  if(!manifest)throw new BadRequestException('Unknown agent');
  // Learning may propose only existing declared capabilities; new executable capabilities require a code-reviewed manifest release.
  if(!manifest.capabilities.includes(skillKey))throw new ForbiddenException('Skill outside signed agent manifest');
  return this.knowledgeTx(organizationId,async tx=>{
  const signal=await tx.learningSignal.findFirst({where:{id:signalId,organizationId}});
  if(!signal)throw new NotFoundException('Evidence signal not found in tenant');
  if(signal.status!=='REVIEWED')throw new ConflictException('Evidence must be reviewed before skill proposal');
  if(signal.knowledgeDocumentId){
   const parent=await tx.knowledgeDocument.findFirst({where:{
    organizationId,id:signal.knowledgeDocumentId,status:'REVIEWED',
    OR:[{expiresAt:null},{expiresAt:{gt:new Date()}}]
   }});
   if(!parent)throw new ConflictException('Learning source has expired or been revoked');
  }
  const existing=await tx.agentSkillProposal.findUnique({where:{organizationId_agentId_skillKey_version:{organizationId,agentId,skillKey,version:1}}});
  if(existing)return existing;
  const created=await tx.agentSkillProposal.create({data:{id:randomUUID(),organizationId,agentId,skillKey,rationale,evidenceSignalId:signal.id,version:1,status:'PROPOSED',evaluation:{evaluationStatus:'NOT_RUN',proposedBy:actorId}}});
  await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',actorId,action:'AGENT_SKILL_PROPOSED',objectType:'AgentSkillProposal',objectId:created.id,correlationId:randomUUID(),after:{agentId,skillKey,evidenceSignalId:signal.id}}});
  return created;
  });
 }
 async verify(organizationId:string,actorId:string,signalId:string){
  return this.knowledgeTx(organizationId,async tx=>{
   const signal=await tx.learningSignal.findFirst({where:{
    id:signalId,organizationId,status:'QUARANTINED'
   }});
   if(!signal)throw new ConflictException('Evidence not found or already reviewed');
   if(signal.knowledgeDocumentId){
    await tx.$queryRaw`SELECT set_config('app.marketing_tenant_id', ${organizationId}, true)`;
    const document=await tx.knowledgeDocument.findFirst({where:{
     id:signal.knowledgeDocumentId,organizationId,status:'REVIEWED',
     OR:[{expiresAt:null},{expiresAt:{gt:new Date()}}]
    }});
    if(!document)throw new ConflictException('Knowledge source no longer reviewable');
    if(actorId===document.createdBy)
     throw new ForbiddenException('Source creator cannot independently attest a linked signal');
   }
   const changed=await tx.learningSignal.updateMany({where:{id:signalId,organizationId,status:'QUARANTINED'},data:{status:'REVIEWED'}});
   if(changed.count!==1)throw new ConflictException('Evidence not found or already reviewed');
   await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',actorId,action:'LEARNING_SIGNAL_REVIEWED',objectType:'LearningSignal',objectId:signalId,correlationId:randomUUID(),after:{status:'REVIEWED',verification:'NOT_INDEPENDENTLY_VERIFIED'}}});
   return{signalId,status:'REVIEWED'};
  });
 }
}

/** Revokes a knowledge source and scrubs every dependent (chunks, memories, graph edges, signals, skill proposals) in the
 * caller's tenant transaction. Close-out Z3: shared by manual revocation and governed conflict resolution (WF84). */
export async function revokeKnowledgeDocumentIn(tx:Prisma.TransactionClient,org:string,actorId:string,
 doc:{id:string;status:string;contentDigest:string},reason:string){
 const id=doc.id;
   const changed=await tx.knowledgeDocument.updateMany({where:{
    id,organizationId:org,status:doc.status},data:{
    status:'REVOKED',title:'[REVOKED]',sourceUrl:null,
    revokedBy:actorId,revokedAt:new Date()
   }});
   if(changed.count!==1)throw new ConflictException('Concurrent knowledge revocation');
   const scrub=await tx.knowledgeChunk.updateMany({where:{
    organizationId:org,documentId:id},data:{content:'',terms:[],vector:[]}});
   // Revoke every dependent memory and graph edge atomically with the source.
   // Historical agent execution records and backups require separate retention.
   const memoryScrub=await tx.agentKnowledgeMemory.updateMany({where:{
    organizationId:org,documentId:id,status:{not:'REVOKED'}},data:{
    status:'REVOKED',content:'',revokedBy:actorId,revokedAt:new Date()}});
   const edgeScrub=await tx.knowledgeRelation.updateMany({where:{
    organizationId:org,status:{not:'REVOKED'},
    OR:[{fromDocumentId:id},{toDocumentId:id}]},data:{
    status:'REVOKED',note:'',revokedBy:actorId,revokedAt:new Date()}});
   const signals=await tx.learningSignal.findMany({where:{
    organizationId:org,knowledgeDocumentId:id},select:{id:true}});
   await tx.learningSignal.updateMany({where:{
    organizationId:org,knowledgeDocumentId:id},data:{
    status:'REVOKED',sourceUrl:'https://revoked.invalid/',sourceTitle:'[REVOKED]',
    topic:'[REVOKED]',sector:'[REVOKED]',evidence:{revoked:true}
   }});
   if(signals.length){
    await tx.agentSkillProposal.updateMany({where:{
     organizationId:org,evidenceSignalId:{in:signals.map(x=>x.id)}},
     data:{status:'WITHDRAWN_SOURCE_REVOKED',
      evaluation:{evaluationStatus:'SOURCE_REVOKED',requiresNewCodeReview:true}}});
   }
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',
    actorId:actorId,action:'KNOWLEDGE_SOURCE_REVOKED_AND_SCRUBBED',
    objectType:'KnowledgeDocument',objectId:id,correlationId:id,
    after:{reason,contentDigest:doc.contentDigest,
     scrubbedChunks:scrub.count,scrubbedMemories:memoryScrub.count,
     revokedGraphEdges:edgeScrub.count,linkedSignals:signals.length,
     requiresHistoricalRetentionReview:true,externalEffectsAuthorized:false}}});
   await tx.outboxEvent.create({data:{organizationId:org,eventId:randomUUID(),
    eventType:'KnowledgeSourceRevokedInternal',aggregateType:'KnowledgeDocument',
    aggregateId:id,correlationId:id,
    payload:{documentId:id,sourceRevoked:true,externalEffectsAuthorized:false}}});
   return{documentId:id,status:'REVOKED' as const,scrubbedChunks:scrub.count,
    scrubbedMemories:memoryScrub.count,revokedGraphEdges:edgeScrub.count,
    withdrawnSignals:signals.length,replayed:false};
}
