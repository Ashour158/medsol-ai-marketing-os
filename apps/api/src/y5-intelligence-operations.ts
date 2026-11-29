import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException} from '@nestjs/common';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {GovernedProfileService} from './k6-profiles.service.js';
import {MarketingLearningService,revokeKnowledgeDocumentIn} from './marketing-learning.service.js';
import {approvedVoiceProfile} from './k6.service.js';
import {validateMarketingContext,validateVoiceProfile,type MarketingContext} from './k6-context.js';
import {authorize,exact,str,choice,list,identifier,integer,assertVersion,json,hash,offline,lock,audit,date} from './x1-work-planning-domain.js';
import {createGovernedApproval,decideGovernedApproval} from './approval.service.js';
import {extractContext,selectedContext,voiceGuidelines,trendBaseline,reconcileMetric,
 conflictFacts,rcaTemplate,loyaltyJournal,voiceEditScopeDigest} from './y5-intelligence-domain.js';
import {loyaltyBalance} from './synthetic-loyalty.js';
// Close-out Z4
import {correctiveActionDueAt} from './k6-quality.js';
// Close-out Z5
import {CONTEXT_REVIEW_HISTORY_LIMIT,contextReviewHistory} from './company-context-review.js';

@Injectable()
export class Y5IntelligenceOperations{
 constructor(private readonly db:PrismaService,private readonly profiles:GovernedProfileService,
  private readonly learning:MarketingLearningService){}
 async importContext(a:VerifiedIdentity,raw:unknown,save=false){
  const b=exact(raw,save?['selectedLines','expectedVersion','sourceDigest']:[],['text','documentId','format']);
  if((typeof b.text==='string')===(typeof b.documentId==='string'))throw new BadRequestException('Supply text or a reviewed document reference');
  const org=a.organizationId;
  const proposal=await withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'company:manage');
   let source=b.text;
   let sourceRef:string|null=null;
   const format=b.format===undefined?'TEXT':choice(b.format,['TEXT','CSV'] as const);
   if(b.documentId!==undefined){
    await authorize(tx,a,'knowledge:manage');
    const doc=await tx.knowledgeDocument.findFirst({where:{organizationId:org,id:identifier(b.documentId),status:'REVIEWED',
     OR:[{expiresAt:null},{expiresAt:{gt:new Date()}}]},include:{chunks:{orderBy:{ordinal:'asc'},take:101}}});
    if(!doc)throw new NotFoundException('Reviewed document not found');
    if(doc.chunks.length>100)throw new BadRequestException('Document too large for context preview');
    source=doc.chunks.map(c=>c.content).join('\n');
    sourceRef=doc.id;
   }
   const approved=await GovernedProfileService.approvedIn(tx,org,'MARKETING_CONTEXT','org');
   const sourceDigest=hash(format==='TEXT'?source:[format,source]);
   if(save&&b.sourceDigest!==sourceDigest)throw new ConflictException('Source changed since preview');
   const extracted=extractContext(source,format);
   const selected=save?list(b.selectedLines,v=>integer(v,1,1000),1000,1):[];
   if(new Set(selected).size!==selected.length)throw new BadRequestException('Duplicate line');
   return{...extracted,sourceRef,sourceDigest,format,selected,
    context:save?selectedContext(extracted.fields,selected,(approved?.content as MarketingContext|undefined)??null):null};
  });
  if(!save)return{...proposal,...offline};
  const row=await this.profiles.saveDraft(a,'MARKETING_CONTEXT','org',proposal.context,integer(b.expectedVersion),
   validateMarketingContext,json({sourceRef:proposal.sourceRef,sourceDigest:proposal.sourceDigest,format:proposal.format,
    accepted:proposal.fields.filter(f=>proposal.selected.includes(f.line)).map(f=>({field:f.field,line:f.line})),
    rejected:proposal.fields.filter(f=>!proposal.selected.includes(f.line)).map(f=>({field:f.field,line:f.line}))}));
  return{draft:row,applied:false,...offline};
 }
 async contextReview(a:VerifiedIdentity){
  const rows=await withMarketingTenant(this.db,a.organizationId,async tx=>{
   await authorize(tx,a,'company:view');
   return tx.governedProfile.findMany({
    where:{organizationId:a.organizationId,kind:'MARKETING_CONTEXT',scopeKey:'org',
     status:{in:['APPROVED','SUPERSEDED']},decidedAt:{not:null}},
    orderBy:{version:'desc'},take:CONTEXT_REVIEW_HISTORY_LIMIT+1,select:{version:true,content:true,decidedAt:true},
   });
  });
  return {...contextReviewHistory(rows),basis:'Approved section changes',...offline};
 }
 async voice(a:VerifiedIdentity,brand:unknown){
  return withMarketingTenant(this.db,a.organizationId,async tx=>{
   await authorize(tx,a,'brand:view');
   const brandId=brand==null||brand===''?null:identifier(brand);
   if(brandId&&!await tx.brand.findFirst({where:{organizationId:a.organizationId,id:brandId,status:'ACTIVE'}}))
    throw new NotFoundException('Brand not found');
   const p=await approvedVoiceProfile(tx,a.organizationId,brandId);
   return{voice:p,export:p?voiceGuidelines(p.profile):null,...offline};
  });
 }
 async voiceExamples(a:VerifiedIdentity){
  return withMarketingTenant(this.db,a.organizationId,async tx=>{
   await authorize(tx,a,'brand:manage');
   return{examples:await tx.voiceEditEvidence.findMany({where:{organizationId:a.organizationId},take:100,orderBy:{createdAt:'desc'}}),...offline};
  });
 }
 async voiceReview(a:VerifiedIdentity,id:unknown,raw:unknown,decide=false){
  const b=exact(raw,decide?['expectedVersion','decision','rationale']:['expectedVersion']);
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'brand:manage');
   await lock(tx,org,'y5-voice');
   const row=await tx.voiceEditEvidence.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!row)throw new NotFoundException('Voice example not found');
   assertVersion(row,b.expectedVersion);
   if(!decide){
    if(row.status!=='PENDING'||row.createdBy!==a.userId)throw new ForbiddenException('Edit author submits example');
    const ap=await createGovernedApproval(tx,{organizationId:org,objectType:'VoiceEditEvidence',objectId:row.id,
     requestedBy:a.userId,requiredAuthority:'BRAND_OWNER',riskLevel:'R2',
     scopeDigest:voiceEditScopeDigest(row,row.version+1),scope:{version:row.version+1}});
    const updated=await tx.voiceEditEvidence.update({where:{id:row.id},data:{status:'IN_REVIEW',approvalId:ap.id,version:{increment:1}}});
    await audit(tx,a,'Y5_VOICE_SUBMITTED','VoiceEditEvidence',row.id,{version:updated.version});
    return{...updated,...offline};
   }
   if(row.status!=='IN_REVIEW'||!row.approvalId)throw new ConflictException('Pending review required');
   const ap=await decideGovernedApproval(tx,{organizationId:org,objectType:'VoiceEditEvidence',objectId:row.id,
    approvalId:row.approvalId,scopeDigest:voiceEditScopeDigest(row,row.version),deciderUserId:a.userId,
    decision:choice(b.decision,['APPROVED','REJECTED'] as const),rationale:str(b.rationale,2000,3)});
   const updated=await tx.voiceEditEvidence.update({where:{id:row.id},data:{status:ap.decision,version:{increment:1}}});
   await audit(tx,a,'Y5_VOICE_DECIDED','VoiceEditEvidence',row.id,{status:ap.decision});
   return{...updated,automaticallyApplied:false,...offline};
  });
 }
 async voiceTerm(a:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['exampleId','word','kind','expectedVersion']);
  const org=a.organizationId;
  const proposal=await withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'brand:manage');
   const e=await tx.voiceEditEvidence.findFirst({where:{organizationId:org,id:identifier(b.exampleId),status:'APPROVED'}});
   if(!e)throw new NotFoundException('Approved voice example not found');
   const scope=e.brandId??'org';
   const p=await approvedVoiceProfile(tx,org,e.brandId);
   if(!p)throw new ConflictException('Approved voice required');
   const field=choice(b.kind,['PREFERRED','BANNED'] as const)==='PREFERRED'?'preferredWords':'bannedWords';
   const word=str(b.word,80);
   const profile=validateVoiceProfile({...p.profile,[field]:[...new Set([...p.profile[field],word])]});
   return{scope,profile,evidenceId:e.id};
  });
  const row=await this.profiles.saveDraft(a,'BRAND_VOICE',proposal.scope,proposal.profile,integer(b.expectedVersion),
   validateVoiceProfile,json({voiceEvidenceId:proposal.evidenceId}));
  return{draft:row,automaticallyApplied:false,...offline};
 }
 async baselines(a:VerifiedIdentity){
  return withMarketingTenant(this.db,a.organizationId,async tx=>{
   await authorize(tx,a,'trends:view');
   const rows=await tx.marketObservation.findMany({where:{organizationId:a.organizationId,kind:'TREND',
    observedAt:{gte:new Date(Date.now()-400*86400000),lte:new Date()}},orderBy:{observedAt:'asc'},take:10001});
   if(rows.length>10000)throw new ConflictException('Too many observations; narrow the reporting scope');
   const groups=new Map<string,{subject:string;metric:string;source:string;samples:{at:Date;value:number}[]}>();
   for(const row of rows){
    for(const [metric,value] of Object.entries(row.metrics as Record<string,unknown>)){
     if(typeof value!=='number'||!Number.isFinite(value))continue;
     const key=JSON.stringify([row.subject,metric,row.sourceLabel]);
     const group=groups.get(key)??{subject:row.subject,metric,source:row.sourceLabel,samples:[]};
     group.samples.push({at:row.observedAt,value});
     groups.set(key,group);
    }
   }
   return{baselines:[...groups.values()].map(g=>({subject:g.subject,metric:g.metric,source:g.source,...trendBaseline(g.samples)})),...offline};
  });
 }
 async reconcile(a:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['campaignId','metric','currency','leftSource','rightSource','from','to','tolerance']);
  const org=a.organizationId,campaignId=identifier(b.campaignId),metric=str(b.metric,80);
  const currency=b.currency===null?null:str(b.currency,3,3);
  const left=str(b.leftSource,80),right=str(b.rightSource,80),from=date(b.from),to=date(b.to);
  const tolerance=BigInt(integer(b.tolerance));
  if(left===right||from>=to||to>new Date())throw new BadRequestException('Distinct sources and historical window required');
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'quality:manage');
   await lock(tx,org,'y5-reconcile');
   if(!await tx.campaign.findFirst({where:{organizationId:org,id:campaignId}}))throw new NotFoundException('Campaign not found');
   const total=async(sourceSystem:string)=>{
    const r=await tx.marketingMetricObservation.aggregate({where:{organizationId:org,campaignId,metricKey:metric,currency,
     sourceSystem,status:'REVIEWED',observedAt:{gte:from,lt:to}},_sum:{value:true}});
    return r._sum.value;
   };
   const result=reconcileMetric(await total(left),await total(right),tolerance);
   const sourceRef='reconcile:'+hash([campaignId,metric,currency,left,right,from.toISOString(),to.toISOString()]);
   let qualityCaseId:string|null=null;
   if(result.status!=='MATCH'){
    const old=await tx.qualityCase.findFirst({where:{organizationId:org,kind:'DATA_QUALITY',sourceRef,status:{in:['OPEN','FIXING']}}});
    if(old)qualityCaseId=old.id;
    else{
     const row=await tx.qualityCase.create({data:{organizationId:org,kind:'DATA_QUALITY',sourceRef,status:'OPEN',
      title:'Metric reconciliation: '+metric,description:JSON.stringify(result),severity:'MEDIUM',actions:[],
      dueAt:new Date(Date.now()+7*86400000),createdBy:a.userId}});
     qualityCaseId=row.id;
     await audit(tx,a,'Y5_RECONCILIATION_CASE','QualityCase',row.id,{sourceRef,result});
    }
   }
   return{...result,qualityCaseId,sourceRef,evidenceLabel:'Reviewed stored observations only',...offline};
  });
 }
 async conflicts(a:VerifiedIdentity){
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'knowledge:manage');
   const docs=await tx.knowledgeDocument.findMany({where:{organizationId:org,status:'REVIEWED',
    OR:[{expiresAt:null},{expiresAt:{gt:new Date()}}]},include:{chunks:{orderBy:{ordinal:'asc'},take:100}},take:201});
   if(docs.length>200)throw new ConflictException('Review scope exceeds 200 documents');
   const facts=conflictFacts(docs.map(d=>({id:d.id,authority:d.sourceType==='GOVERNED_IMPORT'?2:
    d.sourceKey.startsWith('business-profile:')?3:1,content:d.chunks.map(c=>c.content).join('\n')})));
   const relations=await tx.knowledgeRelation.findMany({where:{organizationId:org,relationType:'REPORTS_CONFLICT',
    fromDocumentId:{in:docs.map(d=>d.id)},toDocumentId:{in:docs.map(d=>d.id)}},take:500});
   return{facts,relations,sources:docs.map(d=>({id:d.id,title:d.title,sourceType:d.sourceType})),...offline};
  });
 }
 async conflictProposal(a:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['fromDocumentId','toDocumentId','subject']);
  const from=identifier(b.fromDocumentId),to=identifier(b.toDocumentId),subject=str(b.subject,80);
  const scan=await this.conflicts(a);
  if(!scan.facts.some(f=>f.subject===subject&&f.entries.some(e=>e.id===from)&&f.entries.some(e=>e.id===to)))
   throw new ConflictException('No current conflict in the selected reviewed sources');
  const row=await this.learning.proposeKnowledgeRelation(a.organizationId,a,{fromDocumentId:from,toDocumentId:to,
   relationType:'REPORTS_CONFLICT',note:'Conflicting field: '+subject+'; human authority review required.'});
  return{...row,...offline};
 }
 async conflictReview(a:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['decision','reason']);
  await withMarketingTenant(this.db,a.organizationId,tx=>authorize(tx,a,'knowledge:manage'));
  const row=await this.learning.reviewKnowledgeRelation(a.organizationId,a,id,choice(b.decision,['APPROVE','REVOKE'] as const),str(b.reason,1000,12));
  return{...row,...offline};
 }
 /**
  * Close-out Z3 (WF84): explicit, governed resolution of a reviewed conflict. One person proposes the outcome
  * (keep one source and replace the other, or record both as valid); a different person decides it. Keeping one
  * revokes the other through the shared revocation (chunks, memories, edges and skill proposals scrubbed), which
  * also ends the conflict hold; the impact report lists workflow runs whose cited evidence must be re-checked.
  */
 async conflictResolve(a:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['outcome','reason']),org=a.organizationId,edgeId=identifier(id);
  const outcome=choice(b.outcome,['KEEP_FROM','KEEP_TO','BOTH_VALID'] as const),reason=str(b.reason,1000,12);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'knowledge:manage');
   const edge=await this.reviewedConflict(tx,org,edgeId);
   const approval=await createGovernedApproval(tx,{organizationId:org,objectType:'KnowledgeConflictResolution',objectId:edge.id,
    scopeDigest:hash(['wf84-resolution',edge.id,outcome,edge.fromDocument.contentDigest,edge.toDocument.contentDigest]),requestedBy:a.userId,
    requiredAuthority:'KNOWLEDGE_REVIEW',riskLevel:'R2',scope:{outcome,reason,fromDocumentId:edge.fromDocumentId,toDocumentId:edge.toDocumentId}});
   await audit(tx,a,'KNOWLEDGE_CONFLICT_RESOLUTION_PROPOSED','KnowledgeRelation',edge.id,{outcome,approvalId:approval.id});
   return{edgeId:edge.id,outcome,approvalId:approval.id,status:'PENDING_INDEPENDENT_DECISION',...offline};
  });
 }
 async conflictDecide(a:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['decision','reason']),org=a.organizationId,edgeId=identifier(id);
  const decision=choice(b.decision,['APPROVED','REJECTED'] as const),reason=str(b.reason,1000,12);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'knowledge:manage');
   const edge=await this.reviewedConflict(tx,org,edgeId);
   const pending=await tx.approval.findFirst({where:{organizationId:org,objectType:'Governed:KnowledgeConflictResolution',objectId:edge.id,decision:'PENDING'}});
   if(!pending)throw new NotFoundException('No pending resolution for this conflict');
   const outcome=(pending.scope as {outcome?:string}|null)?.outcome as 'KEEP_FROM'|'KEEP_TO'|'BOTH_VALID';
   const decided=await decideGovernedApproval(tx,{organizationId:org,approvalId:pending.id,objectType:'KnowledgeConflictResolution',objectId:edge.id,
    scopeDigest:hash(['wf84-resolution',edge.id,outcome,edge.fromDocument.contentDigest,edge.toDocument.contentDigest]),deciderUserId:a.userId,decision,rationale:reason});
   if(decided.decision!=='APPROVED'){await audit(tx,a,'KNOWLEDGE_CONFLICT_RESOLUTION_REJECTED','KnowledgeRelation',edge.id,{outcome});return{edgeId:edge.id,decision:'REJECTED',...offline};}
   let replaced=null;
   if(outcome==='BOTH_VALID'){
    await tx.knowledgeRelation.updateMany({where:{organizationId:org,id:edge.id,status:'REVIEWED'},data:{status:'REVOKED',note:'',revokedBy:a.userId,revokedAt:new Date()}});
   }else{
    const loser=outcome==='KEEP_FROM'?edge.toDocument:edge.fromDocument;
    replaced=await revokeKnowledgeDocumentIn(tx,org,a.userId,loser,'Replaced by conflict resolution '+pending.id+': '+reason);
   }
   // Impact: offline runs whose agent steps cited the replaced source; the existing evidence gate blocks them at their next tick.
   const loserId=outcome==='KEEP_FROM'?edge.toDocumentId:outcome==='KEEP_TO'?edge.fromDocumentId:null;
   const cited=loserId?(await tx.workflowStepExecution.findMany({where:{organizationId:org,status:'COMPLETED'},select:{workflowExecutionId:true,output:true},take:5000}))
    .filter(st=>JSON.stringify((st.output as {evidenceRefs?:unknown}|null)?.evidenceRefs??[]).includes(loserId)).map(st=>st.workflowExecutionId):[];
   const impact={replacedDocumentId:loserId,runsToRecheck:[...new Set(cited)],scrub:replaced};
   await audit(tx,a,'KNOWLEDGE_CONFLICT_RESOLVED','KnowledgeRelation',edge.id,{outcome,approvalId:pending.id,impact});
   return{edgeId:edge.id,decision:'APPROVED',outcome,impact,...offline};
  });
 }
 private async reviewedConflict(tx:Parameters<Parameters<typeof withMarketingTenant>[2]>[0],org:string,edgeId:string){
  const edge=await tx.knowledgeRelation.findFirst({where:{organizationId:org,id:edgeId,relationType:'REPORTS_CONFLICT',status:'REVIEWED'},
   include:{fromDocument:{select:{id:true,status:true,contentDigest:true}},toDocument:{select:{id:true,status:true,contentDigest:true}}}});
  if(!edge)throw new NotFoundException('Reviewed conflict not found');
  return edge;
 }
 async quality(a:VerifiedIdentity){
  return withMarketingTenant(this.db,a.organizationId,async tx=>{
   await authorize(tx,a,'quality:manage');
   return{cases:await tx.qualityCase.findMany({where:{organizationId:a.organizationId,kind:'CAPA'},take:100,orderBy:{updatedAt:'desc'}}),
    procedure:await tx.safetyProcedure.findMany({where:{organizationId:a.organizationId},take:20,orderBy:{createdAt:'desc'}}),...offline};
  });
 }
 async rootCause(a:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','method','answers','effectivenessDays'],['incidentId']);
  const org=a.organizationId,evidence=rcaTemplate(b.method,b.answers),days=integer(b.effectivenessDays,1,365);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'quality:manage');
   await lock(tx,org,'y5-quality');
   const c=await tx.qualityCase.findFirst({where:{organizationId:org,id:identifier(id),kind:'CAPA'}});
   if(!c)throw new NotFoundException('CAPA case not found');
   assertVersion(c,b.expectedVersion);
   if(c.status==='CLOSED')throw new ConflictException('Closed CAPA cannot be edited');
   const incidentRef=b.incidentId?identifier(b.incidentId):null;
   if(incidentRef&&!await tx.incidentResponse.findFirst({where:{organizationId:org,id:incidentRef}}))throw new NotFoundException('Incident not found');
   const row=await tx.qualityCase.update({where:{id:c.id},data:{rootCauseEvidence:json({method:b.method,answers:evidence,effectivenessDays:days}),
    rootCause:evidence.map(e=>e.prompt+': '+e.answer).join('\n').slice(0,4000),incidentRef,version:{increment:1}}});
   await audit(tx,a,'Y5_CAPA_RCA','QualityCase',c.id,{method:b.method,incidentRef,version:row.version});
   return{...row,...offline};
  });
 }
 async effectiveness(a:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','effective','evidence']);
  if(typeof b.effective!=='boolean')throw new BadRequestException('Explicit effectiveness result required');
  const caseId=identifier(id);
  return withMarketingTenant(this.db,a.organizationId,async tx=>{
   await authorize(tx,a,'quality:manage');
   const org=a.organizationId;
   await lock(tx,org,'y5-quality');
   await tx.$queryRaw`SELECT "id" FROM "QualityCase" WHERE "organizationId"=${org} AND "id"=${caseId} FOR UPDATE`;
   const c=await tx.qualityCase.findFirst({where:{organizationId:org,id:caseId,kind:'CAPA'}});
   if(!c)throw new NotFoundException('CAPA case not found');
   assertVersion(c,b.expectedVersion);
   const now=new Date();
   if(c.status!=='CLOSED'||!c.effectivenessDueAt||c.effectivenessDueAt>now||c.effectivenessReview!==null)
    throw new ConflictException('Effectiveness review not due or already recorded');
   if(c.createdBy===a.userId||c.closedBy===a.userId)throw new ForbiddenException('Independent effectiveness reviewer required');
   const result={effective:b.effective,evidence:str(b.evidence,2000,12),reviewer:a.userId,at:now.toISOString()};
   // Close-out Z4: a failed independent review starts a fresh corrective cycle.
   const followUp=b.effective?{}:{
    status:'INVESTIGATING',dueAt:correctiveActionDueAt(now),closure:null,closedBy:null,effectivenessDueAt:null,
    actions:json([...(c.actions as unknown[]),{at:result.at,by:a.userId,from:c.status,to:'INVESTIGATING',note:result.evidence}]),
   };
   const row=await tx.qualityCase.update({where:{id:c.id},data:{...followUp,effectivenessReview:json(result),version:{increment:1}}});
   await audit(tx,a,'Y5_CAPA_EFFECTIVENESS','QualityCase',c.id,result);
   if(!b.effective)await audit(tx,a,'Z4_CORRECTIVE_FOLLOW_UP','QualityCase',c.id,{dueAt:row.dueAt?.toISOString(),version:row.version});
   return{...row,requiresCorrectiveReview:!b.effective,...offline};
  });
 }
 async safetyProcedure(a:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['fields','routingRole','maxForwardMinutes']);
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'quality:manage');
   await lock(tx,org,'y5-procedure');
   const intakeFields=list(b.fields,v=>choice(v,['source reference','receipt time','product reference','description','country'] as const),5,1);
   const routingRole=choice(b.routingRole,['ADMIN','SUPER_ADMIN','MARKETING_DIRECTOR','CMO'] as const);
   if(new Set(intakeFields).size!==intakeFields.length)throw new BadRequestException('Duplicate fields');
   const maxForwardMinutes=integer(b.maxForwardMinutes,1,240);
   const row=await tx.safetyProcedure.create({data:{organizationId:org,intakeFields:json(intakeFields),
    routingRole,maxForwardMinutes,createdBy:a.userId,status:'IN_REVIEW'}});
   const ap=await createGovernedApproval(tx,{organizationId:org,objectType:'SafetyProcedure',objectId:row.id,requestedBy:a.userId,
    requiredAuthority:'SAFETY_PROCEDURE_REVIEW',riskLevel:'R3',
    scopeDigest:hash([row.id,row.version,intakeFields,routingRole,maxForwardMinutes]),scope:{version:row.version}});
   const saved=await tx.safetyProcedure.update({where:{id:row.id},data:{approvalId:ap.id}});
   await audit(tx,a,'Y5_SAFETY_PROCEDURE_SUBMITTED','SafetyProcedure',row.id,{version:row.version});
   return{...saved,label:'Tenant procedure, not clinical or legal assessment',...offline};
  });
 }
 async safetyDecide(a:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','decision','rationale']);
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'quality:manage');
   await lock(tx,org,'y5-procedure');
   const r=await tx.safetyProcedure.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!r)throw new NotFoundException('Procedure not found');
   assertVersion(r,b.expectedVersion);
   if(r.status!=='IN_REVIEW'||!r.approvalId)throw new ConflictException('Pending procedure required');
   const ap=await decideGovernedApproval(tx,{organizationId:org,objectType:'SafetyProcedure',objectId:r.id,approvalId:r.approvalId,
    scopeDigest:hash([r.id,r.version,r.intakeFields,r.routingRole,r.maxForwardMinutes]),deciderUserId:a.userId,
    decision:choice(b.decision,['APPROVED','REJECTED'] as const),rationale:str(b.rationale,2000,3)});
   if(ap.decision==='APPROVED'){
    const old=await tx.safetyProcedure.findMany({where:{organizationId:org,status:'APPROVED'}});
    for(const p of old){
     await tx.safetyProcedure.update({where:{id:p.id},data:{status:'SUPERSEDED',version:{increment:1}}});
     await audit(tx,a,'Y5_SAFETY_PROCEDURE_SUPERSEDED','SafetyProcedure',p.id,{replacement:r.id});
    }
   }
   const saved=await tx.safetyProcedure.update({where:{id:r.id},data:{status:ap.decision,version:{increment:1}}});
   await audit(tx,a,'Y5_SAFETY_PROCEDURE_DECIDED','SafetyProcedure',r.id,{status:ap.decision});
   return{...saved,...offline};
  });
 }
 async communitySafety(a:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','description']);
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'quality:manage');
   await lock(tx,org,'y5-safety');
   const source=await tx.socialCommunityCase.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!source)throw new NotFoundException('Community case not found');
   assertVersion(source,b.expectedVersion);
   const proc=await tx.safetyProcedure.findFirst({where:{organizationId:org,status:'APPROVED'},orderBy:{createdAt:'desc'}});
   if(!proc)throw new ConflictException('Approved tenant safety procedure required');
   const sourceRef='community:'+source.id;
   const existing=await tx.qualityCase.findFirst({where:{organizationId:org,kind:'SAFETY',sourceRef}});
   if(existing)return{caseId:existing.id,replayed:true,...offline};
   const owner=await tx.user.findFirst({where:{organizationId:org,role:proc.routingRole,disabledAt:null},orderBy:{id:'asc'}});
   if(!owner)throw new ConflictException('No active configured safety routing owner');
   const row=await tx.qualityCase.create({data:{organizationId:org,kind:'SAFETY',sourceRef,status:'REPORTED',title:'Possible community safety signal',
    description:str(b.description,2000,3),severity:'CRITICAL',ownerUserId:owner.id,dueAt:new Date(Date.now()+proc.maxForwardMinutes*60000),
    actions:[],createdBy:a.userId}});
   await audit(tx,a,'Y5_COMMUNITY_SAFETY_LINK','QualityCase',row.id,{sourceRef,procedureId:proc.id});
   return{caseId:row.id,label:'Potential signal; human review required',...offline};
  });
 }
 async ledger(a:VerifiedIdentity){
  return withMarketingTenant(this.db,a.organizationId,async tx=>{
   await authorize(tx,a,'email:manage');
   const contacts=await tx.marketingSyntheticContact.findMany({where:{organizationId:a.organizationId},select:{id:true},take:201});
   if(contacts.length>200)throw new ConflictException('Ledger scope too large; no truncated balance');
   const entries=[];
   for(const c of contacts)entries.push(...(await loyaltyBalance(tx,a.organizationId,c.id)).entries);
   const rewards=await tx.syntheticRewardDefinition.findMany({where:{organizationId:a.organizationId},take:100,orderBy:{createdAt:'desc'}});
   return{...loyaltyJournal(entries),rewards,...offline};
  });
 }
 async reward(a:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['name','points','description']);
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'email:manage');
   const row=await tx.syntheticRewardDefinition.create({data:{organizationId:org,name:str(b.name,120),points:integer(b.points,1,100000),
    description:str(b.description,1000),createdBy:a.userId}});
   const ap=await createGovernedApproval(tx,{organizationId:org,objectType:'SyntheticRewardDefinition',objectId:row.id,
    requestedBy:a.userId,requiredAuthority:'REWARD_REVIEW',riskLevel:'R2',scopeDigest:hash([row.id,row.version,row.name,row.points,row.description]),
    scope:{version:row.version,synthetic:true}});
   const saved=await tx.syntheticRewardDefinition.update({where:{id:row.id},data:{approvalId:ap.id}});
   await audit(tx,a,'Y5_REWARD_SUBMITTED','SyntheticRewardDefinition',row.id,{version:row.version});
   return{...saved,synthetic:true,...offline};
  });
 }
 async rewardDecision(a:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','decision','rationale']);
  const org=a.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,a,'email:manage');
   await authorize(tx,a,'budget:manage');
   await lock(tx,org,'y5-rewards');
   const r=await tx.syntheticRewardDefinition.findFirst({where:{organizationId:org,id:identifier(id)}});
   if(!r)throw new NotFoundException('Reward not found');
   assertVersion(r,b.expectedVersion);
   if(r.status!=='IN_REVIEW'||!r.approvalId)throw new ConflictException('Pending reward required');
   const ap=await decideGovernedApproval(tx,{organizationId:org,objectType:'SyntheticRewardDefinition',objectId:r.id,approvalId:r.approvalId,
    scopeDigest:hash([r.id,r.version,r.name,r.points,r.description]),deciderUserId:a.userId,
    decision:choice(b.decision,['APPROVED','REJECTED'] as const),rationale:str(b.rationale,2000,3)});
   const row=await tx.syntheticRewardDefinition.update({where:{id:r.id},data:{status:ap.decision,version:{increment:1}}});
   await audit(tx,a,'Y5_REWARD_DECIDED','SyntheticRewardDefinition',r.id,{status:ap.decision});
   return{...row,synthetic:true,financialLiabilityCreated:false,...offline};
  });
 }
}
