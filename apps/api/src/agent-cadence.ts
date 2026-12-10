import {Prisma} from '@prisma/client';
import type {PermissionId} from '@medsol/contracts';
import {GovernedProfileService} from './k6-profiles.service.js';
import {contextCompleteness,type MarketingContext} from './k6-context.js';
import {trendCards,type Observation} from './k6-intel.js';
// Close-out Z5b
import {companyReviewWeek,readCompanyReviewHistory} from './company-context-review.js';
import {TERMINAL} from './k6-quality.js';
// Close-out Z4b
import {canTakeOverSafety,safetySpecialists} from './safety-intake-routing.js';
import {OPERATIONS_SECTIONS,operationsSignals,type OperationsSection} from './cadence-operations.js';

/**
 * Build-24 K7: one source of truth for the daily/weekly operating cadence (WF42) of the
 * new engines. The same signals feed the K2 notification sweep and the daily brief, so
 * an alert and the brief never disagree. Signals are advisory and computed from the
 * owning tables in the caller's tenant transaction; nothing here writes or calls out.
 */
export interface CadenceSignal{
 /** Notification type (launch-settings) raised for this signal, if any. */
 type:string|null;
 /** Daily-brief section id. */
 section:'setup'|'compliance'|'trends'|'safety-quality'|OperationsSection;
 permission:PermissionId;severity:'INFO'|'ACTION'|'WARNING'|'CRITICAL';
 /** When set, only these users receive it (e.g. the task assignee); permission still gates them. */
 userIds?:string[];
 excludeUserIds?:string[];
 title:string;detail:string;link:string;sourceType:string;sourceId:string;dedupeKey:string;
 /** Hook that owns the signal (K6_AGENT_HOOKS id), for the AI workforce view. */
 hookId:string;
}
export const CADENCE_SECTIONS:Record<CadenceSignal['section'],string>={...OPERATIONS_SECTIONS,setup:'Company setup',compliance:'Regulated materials',trends:'Trends to act on','safety-quality':'Safety and quality'};
const DAY=86400000;
const iso=(d:Date)=>d.toISOString().slice(0,10);

export async function cadenceSignals(tx:Prisma.TransactionClient,organizationId:string,now=new Date()):Promise<CadenceSignal[]>{
 const out:CadenceSignal[]=[];
 // WF44: setup missing or incomplete.
 const ctxProfile=await GovernedProfileService.approvedIn(tx,organizationId,'MARKETING_CONTEXT','org');
 const ctx=ctxProfile?ctxProfile.content as MarketingContext:null;
 if(!ctxProfile)out.push({type:null,section:'setup',permission:'company:view',severity:'ACTION',title:'Company setup not approved yet',
  detail:'Agents plan without your company context until an administrator completes and a second administrator approves it.',link:'/app/company',
  sourceType:'GovernedProfile',sourceId:'MARKETING_CONTEXT',dedupeKey:'setup.missing',hookId:'k6-context-gap-review'});
 else{const c=contextCompleteness(ctx!);
  if(c.unknown.length)out.push({type:null,section:'setup',permission:'company:view',severity:'INFO',title:'Company setup '+c.percent+'% complete',
   detail:'Unknown to agents: '+c.unknown.join(', ')+'.',link:'/app/company',sourceType:'GovernedProfile',sourceId:ctxProfile.id,dedupeKey:'setup.unknown:'+ctxProfile.version,hookId:'k6-context-gap-review'});}
 // Close-out Z5b
 if(ctxProfile){
  const {sections}=await readCompanyReviewHistory(tx,organizationId,now);
  for(const section of sections.filter(section=>section.complete&&section.stale&&section.lastReviewedAt)){
   out.push({
    type:'company.section_stale',section:'setup',permission:'company:manage',severity:'ACTION',
    title:'Company setup review due · '+section.label,
    detail:'Last approved section change '+section.lastReviewedAt!.slice(0,10)+'. Review the current values in Company setup.',
    link:'/app/company',sourceType:'GovernedProfile',sourceId:ctxProfile.id,
    dedupeKey:['company.section_stale',section.id,section.lastReviewedAt,companyReviewWeek(now)].join(':'),
    hookId:'z5b-company-section-review',
   });
  }
 }
 // WF45: re-review due, expiry within 14 days, withdrawn/re-opened in the last 7 days.
 for(const m of await tx.regulatedMaterial.findMany({where:{organizationId,status:'APPROVED',OR:[{reviewDueAt:{lte:now}},{expiresAt:{lte:new Date(now.getTime()+14*DAY)}}]},
  select:{id:true,title:true,approvalCode:true,expiresAt:true,reviewDueAt:true},take:100})){
  const expired=!!m.expiresAt&&m.expiresAt<=now;
  out.push({type:'material.review_due',section:'compliance',permission:'compliance:view',severity:expired?'CRITICAL':'WARNING',
   title:(expired?'Expired: ':'Re-review due: ')+m.title,detail:(m.approvalCode?'Code '+m.approvalCode+' · ':'')+(m.expiresAt?'expires '+iso(m.expiresAt):'no expiry')+(expired?' — stop using it and run the expiry check.':''),
   link:'/app/compliance',sourceType:'RegulatedMaterial',sourceId:m.id,dedupeKey:'material.review_due:'+m.id+':'+(expired?'expired':iso(m.reviewDueAt??now)),hookId:'k6-material-expiry-watch'});
 }
 for(const m of await tx.regulatedMaterial.findMany({where:{organizationId,status:{in:['WITHDRAWN','REVIEW_REQUIRED']},updatedAt:{gte:new Date(now.getTime()-7*DAY)}},
  select:{id:true,title:true,status:true,withdrawnReason:true,version:true},take:100}))
  out.push({type:'material.withdrawn',section:'compliance',permission:'compliance:view',severity:'WARNING',title:(m.status==='WITHDRAWN'?'Withdrawn: ':'Re-opened: ')+m.title,
   detail:m.withdrawnReason??'Check where this material is in use.',link:'/app/compliance',sourceType:'RegulatedMaterial',sourceId:m.id,
   dedupeKey:'material.withdrawn:'+m.id+':'+m.version,hookId:'k6-material-expiry-watch'});
 for(const r of await tx.claimReference.findMany({where:{organizationId,status:'ACTIVE',validUntil:{gte:now,lte:new Date(now.getTime()+30*DAY)}},select:{id:true,claimText:true,validUntil:true},take:50}))
  out.push({type:null,section:'compliance',permission:'compliance:view',severity:'ACTION',title:'Claim reference expires '+iso(r.validUntil!),detail:'"'+r.claimText.slice(0,80)+'" — renew or retire it; dependent materials will expire with it.',
   link:'/app/compliance',sourceType:'ClaimReference',sourceId:r.id,dedupeKey:'claimref.expiring:'+r.id,hookId:'k6-material-expiry-watch'});
 // Close-out round 2 (E40): a regulator filing past its response deadline.
 for(const r of await tx.regulatorSubmission.findMany({where:{organizationId,status:{in:['SUBMITTED','ACKNOWLEDGED','QUERIED']},dueAt:{lt:now}},
  select:{id:true,authority:true,status:true,dueAt:true,reference:true},take:50}))
  out.push({type:null,section:'compliance',permission:'compliance:view',severity:'CRITICAL',title:(r.status==='QUERIED'?'Regulator query response overdue: ':'Regulator deadline passed: ')+r.authority,
   detail:(r.reference?'Reference '+r.reference+'. ':'')+'Due '+iso(r.dueAt!)+'. Record the response or the authority\'s answer.',link:'/app/compliance',sourceType:'RegulatorSubmission',
   sourceId:r.id,dedupeKey:'regulator.overdue:'+r.id+':'+iso(r.dueAt!),hookId:'k6-material-expiry-watch'});
 // Close-out Z2 (WF29/WF80): a workflow review gate past its signed deadline escalates to its requester and assigned reviewer.
 for(const ap of await tx.approval.findMany({where:{organizationId,objectType:'BlueprintWorkflowStep',decision:'PENDING'},take:200,
  select:{id:true,objectId:true,requestedBy:true,scope:true,workflowExecutionId:true}})){
  const sc=(ap.scope??{}) as {contract?:{label?:string;dueAt?:string|null};assignmentPin?:{reviewerUserId?:string}};
  const due=sc.contract?.dueAt;
  if(!due||new Date(due)>now)continue;
  const users=[ap.requestedBy,sc.assignmentPin?.reviewerUserId].filter((u):u is string=>typeof u==='string');
  out.push({type:'workflow.step_overdue',section:'work',permission:'workflow:view',severity:'WARNING',title:'Overdue review: '+(sc.contract?.label??ap.objectId),
   detail:'Was due '+due.slice(0,16).replace('T',' ')+' UTC. Decide it, reassign the reviewer or pause the run.',link:'/app/studio',sourceType:'Approval',sourceId:ap.id,
   dedupeKey:'workflow.step_overdue:'+ap.id,...(users.length?{userIds:users}:{}),hookId:'k9-stalled-run-watch'});
 }
 // E44 / WF47: relevant rising trends with an open window.
 const obs=(await tx.marketObservation.findMany({where:{organizationId,kind:'TREND',observedAt:{gte:new Date(now.getTime()-14*DAY)}},take:2000}))
  .map(o=>({kind:'TREND' as const,subject:o.subject,sourceLabel:o.sourceLabel,sourceRef:o.sourceRef,observedAt:o.observedAt,metrics:o.metrics as Record<string,number>,notes:o.notes}) as Observation);
 for(const c of trendCards(obs,ctx,now).filter(c=>c.actBy&&(c.relevance===null||c.relevance>=25)).slice(0,5))
  out.push({type:'trend.window_open',section:'trends',permission:'trends:view',severity:'ACTION',title:'Rising: '+c.subject,
   detail:(c.velocityPct>0?'+':'')+c.velocityPct+'% week on week'+(c.relevance!==null?' · relevance '+c.relevance+'/100':'')+' · act by '+c.actBy,link:'/app/trends',
   sourceType:'Trend',sourceId:c.subject.toLowerCase(),dedupeKey:'trend.window_open:'+c.subject.toLowerCase()+':'+c.actBy,hookId:'k6-trend-radar'});
 // WF63 / WF64 / WF66: open safety signals and overdue cases.
 const qualityCases=await tx.qualityCase.findMany({
  where:{organizationId,OR:[{kind:'SAFETY',status:{in:['REPORTED','ACKNOWLEDGED']}},{dueAt:{lt:now}}]},
  select:{id:true,kind:true,title:true,status:true,severity:true,dueAt:true,createdBy:true,ownerUserId:true,actions:true},take:100,
 });
 const specialists=qualityCases.some(row=>row.kind==='SAFETY')?await safetySpecialists(tx,organizationId):[];
 for(const q of qualityCases){
  if(TERMINAL.has(q.status))continue;
  if(q.kind==='SAFETY'){
   const primary=specialists.filter(member=>q.ownerUserId?member.id===q.ownerUserId:member.id!==q.createdBy);
   const backups=specialists.filter(member=>canTakeOverSafety(q,member,now));
   const base={
    type:'safety.signal',section:'safety-quality' as const,permission:'quality:manage' as const,severity:'CRITICAL' as const,
    link:'/app/quality',sourceType:'QualityCase',sourceId:q.id,hookId:'z4b-specialist-safety-routing',
   };
   if(primary.length)out.push({...base,userIds:primary.map(member=>member.id),title:'Restricted safety review',
    detail:'Open the quality queue to review the recorded signal.',dedupeKey:'safety.signal:'+q.id});
   if(backups.length&&q.ownerUserId)out.push({...base,userIds:backups.map(member=>member.id),title:'Safety acknowledgment overdue',
    detail:'An eligible specialist can take over and acknowledge the report.',dedupeKey:'safety.signal:takeover:'+q.id});
   continue;
  }
  const dedupeKey='quality.overdue:'+q.id+(q.kind==='CAPA'&&q.dueAt?':'+q.dueAt.toISOString():'');
  const deadline=q.dueAt?'Due '+q.dueAt.toISOString().slice(0,16).replace('T',' ')+' UTC · ':'';
  out.push({type:'quality.overdue',section:'safety-quality',permission:'quality:view',severity:'WARNING',title:'Overdue: '+q.title,
   detail:deadline+q.status.toLowerCase().replace(/_/g,' '),link:'/app/quality',sourceType:'QualityCase',sourceId:q.id,dedupeKey,
   hookId:q.kind==='DATA_QUALITY'?'k6-data-quality-check':'k6-capa-follow-up'});
 }
 // Close-out Z4: the existing queue and brief share the independent CAPA review deadline.
 for(const c of await tx.qualityCase.findMany({
  where:{organizationId,kind:'CAPA',status:'CLOSED',effectivenessDueAt:{lte:now},effectivenessReview:{equals:Prisma.DbNull}},
  select:{id:true,title:true,effectivenessDueAt:true},orderBy:{effectivenessDueAt:'asc'},take:100,
 })){
  out.push({
   type:'quality.overdue',section:'safety-quality',permission:'quality:manage',severity:'WARNING',
   title:'Effectiveness review due: '+c.title,detail:'Record the independent effectiveness review in Quality and Safety.',
   link:'/app/quality',sourceType:'QualityCase',sourceId:c.id,
   dedupeKey:'quality.effectiveness:'+c.id+':'+c.effectivenessDueAt!.toISOString(),hookId:'z4-corrective-follow-up',
  });
 }
 // Close-out K8: department operations (X1–X6): tasks, budget, events and field, rights, support and leads.
 out.push(...await operationsSignals(tx,organizationId,now));
 return out;
}

/** Who may decide a governed approval (Build-24 objects use their own reviewer permission). */
export function approverPermission(objectType:string):PermissionId{
 if(objectType==='CreativeAssetRevision')return 'creative:approve';
 if(objectType==='Governed:ProfileMarketingContext')return 'company:manage';
 // Close-out Z6b
 if(objectType==='Governed:ProfileBrandPolicy')return 'brand:manage';
 if(objectType==='Governed:BrandedClaimReference')return 'claims:review';
 if(['Governed:PurchaseOrderAmendment','Governed:CampaignSettlementEvidence',
  'Governed:ProductPortfolioRevision','Governed:MarketProductEntitlement'].includes(objectType))return 'budget:manage';
 if(objectType==='Governed:ProfileBrandVoice')return 'brand:manage';
 if(objectType==='Governed:ProfileRulebook'||objectType==='Governed:RegulatedMaterial')return 'claims:review';
 // Close-out K10: custom KPIs and configuration packages go to their own reviewers.
 if(objectType==='Governed:CustomKpi')return 'reports:manage';
 if(objectType==='Governed:MarketingConfigPackage')return 'config:manage';
 // Close-out Z6
 if(objectType==='Governed:PlanExchangeRate')return 'budget:manage';
 if(objectType==='Governed:AgentSkillRollout')return 'agents:manage';
 if(objectType.startsWith('Governed:'))return 'campaign:approve';
 return 'campaign:approve';
}
