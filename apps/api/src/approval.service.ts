// Blueprint: WF07
import {resolveEffectivePermissions} from './effective-permissions.js';
import {brandedApprovalsWhere,requireApprovalBrand} from './brand-access.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {CONFIGURED_GATE_TYPES,recordConfiguredVote} from './configured-approval-gates.js';
import type {ApprovalContext} from '@medsol/contracts';
import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException,Optional} from '@nestjs/common';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {ApproveObjectCommand,type ApprovalStep} from '@medsol/contracts';
import {Prisma} from '@prisma/client';
import {approvalReviewerIn,countApprovalVote,floorPermissionOf,isLegacyApprovalFloor,reroutedManagersFor,snapshotApprovalSteps,soleFloorHolderIn,type CountedVote} from './c1-approval-steps.js';
import {dagOutputPinMatches} from './wf80-dag-output-pin.js';
import {assertAssignedReviewer} from './wf54-assignment.js';
import {matchesCurrentAssignment} from './y3-gate-reassignment.js'; // Close-out Y3
import {assertUncertaintyResolved,parseUncertainty,uncertaintiesOf} from './wf80-uncertainty.js';
import {settleRescheduleIn} from './calendar-reschedule.js';
import {assertCampaignTransition} from '@medsol/domain';
import {randomUUID} from 'node:crypto';
import {approvalInboxPage} from './approval-inbox.js';
import {SYNTHETIC_LEAD_REVIEW,currentSyntheticLeadTarget,matchSyntheticQualification} from './synthetic-lead-qualification.js';
import {SOURCE_AUTHORITY_REVIEW,readSourceAuthorityScope} from './source-authority.js';
import {SYNTHETIC_EXPERIMENT,readSyntheticExperiment,validateSyntheticExperimentApproval} from './synthetic-experiment.js';
import {SYNTHETIC_PRICING,readPriceProposal,validatePriceProposalApproval} from './synthetic-price-proposal.js';
import {SYNTHETIC_CAMPAIGN_PLAN,readChannelPlan,validateChannelPlanApproval} from './synthetic-campaign-channel-plan.js';
import {ACTIVATION_REVIEW,readActivationReview,validateActivationReview} from './customer-activation-review.js';
import {SPECIALIST_REHEARSAL,readRehearsal,validateRehearsal} from './offline-specialist-rehearsal.js';
import {SPECIALIST_OUTPUT_REVIEW,readOutputReview,validateOutputReview} from './specialist-output-review.js';
import {SPECIALIST_DISCLOSURE,readDisclosure,validateDisclosure} from './specialist-disclosure.js';
import {SPECIALIST_REGISTRATION,readSpecialist,installReviewedSpecialist} from './offline-specialist.js';
import {SPECIALIST_RETIREMENT,readRetirement,retireReviewedSpecialist} from './offline-specialist-retirement.js';
import {SPECIALIST_CONFIG,readConfig,approveSpecialistConfig} from './offline-specialist-config.js';
import {OFFLINE_SUBSCRIPTION,readSubscription,validateSubscriptionDecision} from './offline-subscription.js';
import {LOYALTY,readLoyalty,validateLoyaltyApproval} from './synthetic-loyalty.js';
import {communityReviewMatches,COMMUNITY_REVIEW_OBJECT} from './community-review-scope.js';
import {assertActorPermissionInTenantTransaction} from './tenant-role-policy.service.js';
import {assertIndependentCampaignReviewer} from './campaign-segregation.js';
import {MarketingWorkflowService} from './marketing-workflow.service.js';
import {MarketingLearningService} from './marketing-learning.service.js';
import {offlineDagDigest,verifyOfflineDagSignature,offlineDagTrust}
 from './r3g-offline-dag.js';
import {assertDagEvidenceCurrent} from './r3g-dag-evidence.js';
import {EXACT_APPROVAL_EXECUTION_GRACE_MS,exactCreativeScopeHash,isExactCreativeScope} from './exact-creative-scope.js';

@Injectable() export class ApprovalService{
 constructor(private readonly db:PrismaService,private readonly workflows:MarketingWorkflowService,@Optional() private readonly learning?:MarketingLearningService){}
 inbox(actor:VerifiedIdentity,query:Record<string,unknown>){return withMarketingTenant(this.db,actor.organizationId,tx=>approvalInboxPage(tx,actor,query));}
 async workflowRequests(actor:VerifiedIdentity){return withMarketingTenant(this.db,actor.organizationId,async tx=>{
  const organizationId=actor.organizationId;
  const rows=await tx.approval.findMany({where:{organizationId,requestedBy:actor.userId,objectType:{in:['EmailSend','PublicationPlan']}},
   select:{id:true,objectId:true,objectType:true,decision:true,scopeExpiresAt:true,scope:true},orderBy:[{createdAt:'desc'},{id:'desc'}],take:60});
  const candidates=rows.flatMap(row=>{
   const resume=row.scope&&typeof row.scope==='object'&&!Array.isArray(row.scope)?row.scope.resume:null;
   if(!resume||typeof resume!=='object'||Array.isArray(resume)||typeof resume.requestKey!=='string')return [];
   return [{row,resume,requestKey:resume.requestKey}];
  });
  const keys=candidates.map(item=>item.requestKey);
  const [campaigns,emails,publications]=await Promise.all([
   tx.campaign.findMany({where:{organizationId,id:{in:rows.map(row=>row.objectId)}},select:{id:true,name:true}}),
   tx.marketingEmailSimulation.findMany({where:{organizationId,requestKey:{in:keys}},select:{requestKey:true}}),
   tx.campaignPublication.findMany({where:{organizationId,requestKey:{in:keys}},select:{requestKey:true}}),
  ]);
  const finished=new Set([...emails,...publications].map(row=>row.requestKey));
  return candidates.filter(item=>!finished.has(item.requestKey)).map(({row,resume})=>({
   id:row.id,objectType:row.objectType,campaignName:campaigns.find(c=>c.id===row.objectId)?.name??null,
   decision:row.scopeExpiresAt&&row.scopeExpiresAt<=new Date()?'EXPIRED':row.decision,body:resume,
  }));
 });}
 async listPending(organizationId:string,actor?:VerifiedIdentity){return withMarketingTenant(this.db,organizationId,async tx=>{
  const access=actor?await resolveEffectivePermissions(tx,actor):null;
  const brandFilter=await brandedApprovalsWhere(tx,organizationId,access?.brandScope??'ALL');
  const pending=await tx.approval.findMany({where:{organizationId,decision:'PENDING',...brandFilter},orderBy:{createdAt:'asc'}});
  const ids=[...new Set(pending.filter(a=>a.objectType===COMMUNITY_REVIEW_OBJECT).map(a=>a.objectId))];
  const cases=ids.length?await tx.socialCommunityCase.findMany({where:{organizationId,id:{in:ids},status:'PENDING_REVIEW'}}):[];
  return pending.filter(a=>a.objectType!==COMMUNITY_REVIEW_OBJECT||cases.some(row=>communityReviewMatches(row,a)))
   .map(a=>{
    const {id,objectType,objectId,requiredAuthority,riskLevel,workflowExecutionId,scopeDigest,scopeExpiresAt,createdAt,requestedBy}=a;
    const s=objectType===SPECIALIST_REHEARSAL?readRehearsal(a):undefined;
    const output=objectType===SPECIALIST_OUTPUT_REVIEW?readOutputReview(a):undefined;
    const disclosure=objectType===SPECIALIST_DISCLOSURE?readDisclosure(a):undefined;
    const retirement=objectType===SPECIALIST_RETIREMENT?readRetirement(a):undefined;
    const configuration=objectType===SPECIALIST_CONFIG?readConfig(a):undefined;
    return{id,objectType,objectId,requiredAuthority,riskLevel,workflowExecutionId,scopeDigest,scopeExpiresAt,createdAt,requestedBy,requiredSteps:a.requiredSteps,stepVotes:a.stepVotes,
     ...(disclosure?{specialistDisclosureReview:disclosure}:{}),
     ...(objectType==='BlueprintWorkflowStep'&&a.scope&&typeof a.scope==='object'&&!Array.isArray(a.scope)&&'outputPin' in a.scope?{outputPin:a.scope.outputPin}:{}),
     ...(objectType==='BlueprintWorkflowStep'&&a.scope&&typeof a.scope==='object'&&!Array.isArray(a.scope)&&'assignmentPin' in a.scope?{assignmentPin:a.scope.assignmentPin}:{}),
     // Close-out round 2 (WF80): the signed step contract and any recorded reviewer uncertainty travel with the gate.
     ...(objectType==='BlueprintWorkflowStep'&&a.scope&&typeof a.scope==='object'&&!Array.isArray(a.scope)&&'contract' in a.scope?{contract:a.scope.contract}:{}),
     ...(objectType==='BlueprintWorkflowStep'&&uncertaintiesOf(a.scope).length?{uncertainty:uncertaintiesOf(a.scope)}:{}),
     ...(output?{specialistOutputReview:{sourceApprovalId:output.sourceApprovalId,sourceExecutionId:output.sourceExecutionId,agentId:output.agentId,requestedBy:output.requestedBy,structuredDraftDigest:output.structuredDraftDigest,draft:output.draft,fixtureOnly:true,scientificVerification:false,executionAuthorized:false,externalEffectsAuthorized:false}}:{}),
     ...(configuration?{specialistConfiguration:{agentId:configuration.input.agentId,mission:configuration.input.mission,evidenceRequired:configuration.input.evidenceRequired,maxObjectiveChars:configuration.input.maxObjectiveChars,version:configuration.version,reviewSkills:configuration.input.reviewSkills??null,skillEvaluation:configuration.skillEvaluation??null,learningEvidence:configuration.learningEvidence??null,requestedBy:configuration.requestedBy,externalEffectsAuthorized:false}}:{}),
     ...(retirement?{specialistRetirement:{agentId:retirement.input.agentId,reason:retirement.input.reason,requestedBy:retirement.requestedBy,expectedStatus:retirement.expectedStatus,targetStatus:retirement.targetStatus,externalEffectsAuthorized:false}}:{}),
     ...(s?{specialistReview:{objective:s.input.objective,market:s.input.market,templateId:s.templateId,templateVersion:s.templateVersion,templateDigest:s.templateDigest,requestedBy:s.requestedBy,contextPin:s.contextPin??null,brainMode:s.input.brainMode??null,configuration:s.configuration??null,handover:s.handover??null,simulationMode:s.input.simulationMode??null,evaluationMode:s.input.evaluationMode??null,allocationRequestDigest:s.input.allocationRequestDigest??null,structuredDraftMode:s.input.structuredDraftMode??null,budgetRehearsalMode:s.input.budgetRehearsalMode??null,externalEffectsAuthorized:false}}:{})};
   });
 })}

 /**
  * Close-out round 2 (WF80): a reviewer records uncertainty on a pending workflow gate instead of deciding it.
  * Same independence rules as a decision; the requester is told, and the gate now needs a different reviewer.
  */
 async recordUncertainty(identity:{organizationId:string;userId:string},approvalId:string,raw:unknown){
  const org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await tx.$queryRaw`SELECT "id" FROM "Approval" WHERE "organizationId"=${org} AND "id"=${approvalId} FOR UPDATE`;
   const a=await tx.approval.findFirst({where:{id:approvalId,organizationId:org,objectType:'BlueprintWorkflowStep'}});
   if(!a)throw new NotFoundException('Workflow review not found');
   if(a.decision!=='PENDING')throw new BadRequestException('Approval is already decided');
   if(a.requestedBy===identity.userId)throw new ForbiddenException('The requester cannot review their own workflow step');
   const reviewer=await tx.user.findFirst({where:{id:identity.userId,organizationId:org,disabledAt:null}});
   if(!reviewer?.oidcSubject||!['ADMIN','SUPER_ADMIN','MARKETING_DIRECTOR','CMO'].includes(reviewer.role.toUpperCase()))throw new ForbiddenException('Approver lacks authorized marketing approval role');
   await assertActorPermissionInTenantTransaction(tx,{organizationId:org,userId:reviewer.id,email:reviewer.email,role:reviewer.role,subject:reviewer.oidcSubject},'DECIDE_APPROVAL');
   const scope=(a.scope??{}) as {contract?:{acceptance?:string[];label?:string};assignmentPin?:{reviewerUserId?:string}};
   if(scope.assignmentPin?.reviewerUserId&&scope.assignmentPin.reviewerUserId!==identity.userId)throw new ForbiddenException('Only the assigned reviewer can review this step');
   const u=parseUncertainty(raw,scope.contract?.acceptance??[]);
   const prior=uncertaintiesOf(a.scope);
   if(prior.length>=10)throw new ConflictException('Too much uncertainty recorded; reject the step or reassign it');
   const entry={reviewerId:identity.userId,...u,at:new Date().toISOString()};
   await tx.approval.update({where:{id:a.id},data:{scope:{...(a.scope as object),uncertainty:[...prior,entry]} as Prisma.InputJsonValue}});
   if(a.requestedBy)await tx.notification.createMany({data:[{organizationId:org,userId:a.requestedBy,type:'workflow.step_uncertain',severity:'ACTION',
    title:('A reviewer is unsure: '+(scope.contract?.label??a.objectId)).slice(0,160),body:u.note.slice(0,500),link:'/app/studio',sourceType:'Approval',sourceId:a.id,
    dedupeKey:('workflow.step_uncertain:'+a.id+':'+prior.length).slice(0,300)}],skipDuplicates:true});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:'APPROVAL_UNCERTAINTY_RECORDED',objectType:a.objectType,objectId:a.objectId,
    correlationId:randomUUID(),after:{approvalId:a.id,unsure:u.unsure,note:u.note,workflowExecutionId:a.workflowExecutionId,secondReviewerRequired:true}}});
   return{approvalId:a.id,uncertainty:[...prior,entry],secondReviewerRequired:true as const,decision:'PENDING' as const};
  });
 }

 private async reconcile(organizationId:string,result:{approvalId:string;decision:string;workflowExecutionId:string|null}){
  if(result.decision==='APPROVED' || result.decision==='APPROVED_WITH_CONDITIONS') await this.workflows.completeAfterApproval(result.workflowExecutionId,organizationId,result);
  if(result.decision==='REJECTED') await this.workflows.blockAfterApprovalRejection(result.approvalId,organizationId,'Rejected by authorized reviewer');
 }
 async approve(cmd:ApproveObjectCommand,actor?:VerifiedIdentity){
  const prior=await withMarketingTenant(this.db,cmd.organizationId,async tx=>{
   const scope=actor?(await resolveEffectivePermissions(tx,actor)).brandScope:'ALL';
   await requireApprovalBrand(tx,cmd.organizationId,cmd.approvalId,scope);
   const receipt=await tx.commandReceipt.findUnique({where:{organizationId_commandId:{organizationId:cmd.organizationId,commandId:cmd.commandId}}});
   if(receipt&&scope!=='ALL'&&(receipt.response as {approvalId?:string}|null)?.approvalId!==cmd.approvalId)
    throw new NotFoundException('Approval not found in your brands');
   // A command id replays only the same decision on the same approval; reuse elsewhere is a client error, never a shortcut.
   if(receipt&&(receipt.commandType!=='ApproveObject'||(receipt.response as {approvalId?:string}|null)?.approvalId!==cmd.approvalId))
    throw new ConflictException('This command id was already used for a different request; send a new one');
   return receipt;
  });if(prior){await this.reconcile(cmd.organizationId,prior.response as any);return prior.response;}
  const result=await this.db.$transaction(async tx=>{
   // Creative DAM tables are FORCE-RLS; trusted tenant context must be
   // transaction-local and cannot survive pool reuse between requests.
   await tx.$queryRaw`SELECT set_config('app.marketing_tenant_id', ${cmd.organizationId}, true)`;
   await tx.$queryRaw`SELECT "id" FROM "Approval" WHERE "organizationId"=${cmd.organizationId} AND "id"=${cmd.approvalId} FOR UPDATE`;
   if(actor)await requireApprovalBrand(tx,cmd.organizationId,cmd.approvalId,(await resolveEffectivePermissions(tx,actor)).brandScope);
   const a=await tx.approval.findFirst({where:{id:cmd.approvalId,organizationId:cmd.organizationId}});if(!a)throw new NotFoundException('Approval not found in tenant');
   if(a.decision!=='PENDING'){
    // Review R12 (eng F3): a concurrent retry of the same command replays the stored decision instead of failing.
    const again=await tx.commandReceipt.findUnique({where:{organizationId_commandId:{organizationId:cmd.organizationId,commandId:cmd.commandId}}});
    const stored=again?.response as {approvalId?:string;decision?:string;workflowExecutionId:string|null}|null|undefined;
    if(again&&again.commandType==='ApproveObject'&&stored?.approvalId===a.id&&stored.decision===cmd.decision)return stored as {approvalId:string;decision:string;workflowExecutionId:string|null};
    throw new BadRequestException('Approval is already decided');
   }
   if(a.objectType.startsWith(GOVERNED_PREFIX))throw new ConflictException('Decide this approval in its own workspace so its object state changes with the decision');
   if(a.requiredAuthority==='AGENT')throw new ForbiddenException('Human authority is required for this approval');
   const reviewer=await tx.user.findFirst({where:{id:cmd.approverUserId,organizationId:cmd.organizationId,disabledAt:null}});
   if(!reviewer || !['ADMIN','SUPER_ADMIN','MARKETING_DIRECTOR','CMO'].includes(reviewer.role.toUpperCase()))throw new ForbiddenException('Approver lacks authorized marketing approval role');
   if(a.objectType===COMMUNITY_REVIEW_OBJECT){
    // Serialize decisions against case reopening; stale reviews cannot win a race.
    await tx.$queryRaw`SELECT "id" FROM "SocialCommunityCase" WHERE "organizationId"=${cmd.organizationId} AND "id"=${a.objectId} FOR UPDATE`;
    const row=await tx.socialCommunityCase.findFirst({where:{organizationId:cmd.organizationId,id:a.objectId,status:'PENDING_REVIEW'}});
    if(!row||!communityReviewMatches(row,a))
     throw new ConflictException('Current exact community review round required');
    if(cmd.approverUserId===row.createdBy||cmd.approverUserId===row.assignedTo||!reviewer.oidcSubject)
     throw new ForbiddenException('Independent OIDC community review required');
    await assertActorPermissionInTenantTransaction(tx,{organizationId:cmd.organizationId,userId:reviewer.id,
     email:reviewer.email,role:reviewer.role,subject:reviewer.oidcSubject},'DECIDE_APPROVAL');
    if(!await tx.brand.findFirst({where:{organizationId:cmd.organizationId,id:row.brandId,status:'ACTIVE'}}))
     throw new ConflictException('Active community brand required');
   }
   let uncertaintyOutcome:ReturnType<typeof assertUncertaintyResolved>=null;
   if(a.objectType==='BlueprintWorkflowStep'){
    if(!a.workflowExecutionId||a.requestedBy===cmd.approverUserId)
     throw new ForbiddenException('Independent human decision required for pinned DAG step');
    const workflow=await tx.workflowExecution.findFirst({where:{
      id:a.workflowExecutionId,organizationId:cmd.organizationId,
      workflowType:'BLUEPRINT_OFFLINE_DAG',status:'WAITING_APPROVAL'
    }});
    const step=workflow&&await tx.workflowStepExecution.findFirst({where:{
      organizationId:cmd.organizationId,workflowExecutionId:workflow.id,
      stepKey:a.objectId,status:'WAITING_APPROVAL'
    }});
    const input=workflow?.input as {releaseDigest?:string;
     deploymentId?:string}|undefined;
    const scope=a.scope as {nodeId?:string;stepId?:string;
     deploymentId?:string;releaseDigest?:string;
     externalEffectsAuthorized?:boolean}|null;
    if(!workflow||!step||!scope||scope.nodeId!==a.objectId||
       scope.stepId!==step.id||scope.releaseDigest!==input?.releaseDigest||
       scope.deploymentId!==input?.deploymentId||
       scope.externalEffectsAuthorized!==false||
       a.scopeDigest!==input?.releaseDigest)
      throw new ConflictException('Human review must match a pending pinned offline DAG step');
    if(!await matchesCurrentAssignment(tx,{organizationId:cmd.organizationId,workflowExecutionId:workflow.id,gateStepId:step.id,stepKey:step.stepKey,releaseDigest:a.scopeDigest!,requestedBy:(workflow.input as {requestedBy?:string}).requestedBy??''},(workflow.input as {workControl?:unknown}).workControl,a.id,a.scope,step.output,cmd.approverUserId))
      throw new ForbiddenException('Decision must match exact independent assigned reviewer');
    if((a.scope as {assignmentPin?:unknown}|null)?.assignmentPin){
      if(a.requestedBy!==(workflow.input as {requestedBy?:string}).requestedBy)throw new ConflictException('Assigned review requester changed');
      await assertAssignedReviewer(tx,cmd.organizationId,a.requestedBy??'',cmd.approverUserId);
    }
    // Close-out Z2: mandatory acceptance criteria from the signed step contract cannot be skipped by the reviewer.
    const acceptance=((a.scope as {contract?:{acceptance?:unknown}}|null)?.contract?.acceptance??[]) as string[];
    if(cmd.decision!=='REJECTED'&&acceptance.length){
     const confirmed=new Set(cmd.acceptanceConfirmed??[]);
     const missing=acceptance.filter(c=>!confirmed.has(c));
     if(missing.length)throw new ConflictException('Confirm every acceptance criterion before approving: '+missing.join('; '));
    }
    // Close-out round 2 (WF80): recorded evaluator uncertainty needs a second reviewer and a written resolution.
    uncertaintyOutcome=assertUncertaintyResolved(a.scope,cmd.approverUserId,cmd.decision,cmd.uncertaintyResolution);
    // R3-J: an approval must not launder a revoked or untrusted release back
    // into RUNNING. This transaction rechecks provenance at decision time.
    if(cmd.decision==='APPROVED'){
     const rows=await tx.workflowStepExecution.findMany({where:{organizationId:cmd.organizationId,workflowExecutionId:workflow.id}});
     if(!dagOutputPinMatches({organizationId:cmd.organizationId,workflowExecutionId:workflow.id,
      gateStepId:step.id,releaseDigest:a.scopeDigest!},rows,a.scope,step.output,(workflow.input as {outputPinRequired?:boolean}).outputPinRequired===true))
      throw new ConflictException('Completed DAG output changed since independent review was requested');
     const release=await tx.blueprintDeployment.findFirst({where:{
      id:input.deploymentId??'',organizationId:cmd.organizationId,
      status:{in:['ACTIVE','SUPERSEDED','APPROVED']}
     }});
     if(!release||release.digest!==input.releaseDigest||
        offlineDagDigest(release.manifest)!==release.digest||
        !verifyOfflineDagSignature(release.manifest,release.signature,
         release.signerKeyId,offlineDagTrust()))
      throw new ConflictException('Pinned DAG release revoked or signature untrusted at human decision');
     // The existing ApprovalService is also the evidence-release gate.
     // A source revoked AFTER an agent checkpoint but BEFORE independent
     // approval cannot be laundered into a successful human decision.
     if((workflow.input as {knowledgeMode?:string}).knowledgeMode==='CITATIONS_REQUIRED'){
      const priorSteps=await tx.workflowStepExecution.findMany({where:{
       organizationId:cmd.organizationId,workflowExecutionId:workflow.id,
       status:'COMPLETED'
      }});
      for(const priorStep of priorSteps){
       const metadata=priorStep.input as {type?:string};
       if(metadata?.type!=='AGENT_TASK')continue;
       const output=priorStep.output as {knowledgeMode?:string;evidenceRefs?:unknown}|null;
       if(output?.knowledgeMode!=='CITATIONS_REQUIRED')
        throw new ConflictException('Pinned DAG agent evidence checkpoint missing');
       await assertDagEvidenceCurrent(tx,cmd.organizationId,output.evidenceRefs);
      }
     }
    }
   }
   if(a.objectType==='Campaign' && cmd.decision==='APPROVED'){
    const history=await tx.auditEvent.findMany({where:{organizationId:cmd.organizationId,objectType:'Campaign',objectId:a.objectId,action:{in:['CAMPAIGN_CREATED','CAMPAIGN_STATUS_CHANGED']}},select:{actorType:true,actorId:true,action:true}});
    assertIndependentCampaignReviewer(cmd.approverUserId,history);
   }
   // E09/E20: verifying a provider or finance source is an independent tenant-level decision on
   // the exact evidence pinned in the request; the record is this approval row and nothing else.
   if(a.objectType===SOURCE_AUTHORITY_REVIEW){
    const scope=readSourceAuthorityScope(a);
    if(!scope)throw new ConflictException('Stored source authority record no longer matches the evidence it was approved on');
    if(cmd.approverUserId===scope.requestedBy||!reviewer.oidcSubject)
     throw new ForbiddenException('Independent OIDC source authority verifier required');
    const actor={organizationId:cmd.organizationId,userId:reviewer.id,email:reviewer.email,role:reviewer.role,subject:reviewer.oidcSubject};
    await assertActorPermissionInTenantTransaction(tx,actor,'MANAGE_TENANT');
    await assertActorPermissionInTenantTransaction(tx,actor,'DECIDE_APPROVAL');
    if(cmd.decision==='APPROVED'&&!scope.revoked&&!scope.evidence.length)
     throw new ConflictException('A verified source authority needs the evidence it was verified on');
    if(cmd.decision==='APPROVED'&&!scope.revoked&&(!scope.validUntil||Date.parse(scope.validUntil)<=Date.now()))
     throw new ConflictException('The authority expired before it was verified; request it again');
   }
   if(a.objectType===SYNTHETIC_LEAD_REVIEW){
    const target=cmd.decision==='APPROVED'?await currentSyntheticLeadTarget(tx,cmd.organizationId,a.objectId):
     await tx.marketingConversionSubmission.findFirst({where:{organizationId:cmd.organizationId,id:a.objectId},include:{form:true}});
    if(!target||!matchSyntheticQualification(target,a))
     throw new ConflictException('Exact synthetic lead qualification scope invalid or stale');
    if(cmd.approverUserId===a.requestedBy||cmd.approverUserId===target.createdBy||!reviewer.oidcSubject)
     throw new ForbiddenException('Independent OIDC synthetic lead review required');
    await assertActorPermissionInTenantTransaction(tx,{organizationId:cmd.organizationId,userId:reviewer.id,
     email:reviewer.email,role:reviewer.role,subject:reviewer.oidcSubject},'DECIDE_APPROVAL');
   }
   if(a.objectType===LOYALTY){
    const scope=readLoyalty(a);
    if(cmd.approverUserId===scope.requestedBy||!reviewer.oidcSubject)throw new ForbiddenException('Independent OIDC loyalty review required');
    await assertActorPermissionInTenantTransaction(tx,{organizationId:cmd.organizationId,userId:reviewer.id,email:reviewer.email,role:reviewer.role,subject:reviewer.oidcSubject},'DECIDE_APPROVAL');
    if(cmd.decision==='APPROVED')await validateLoyaltyApproval(tx,a,new Date());
   }
   if(a.objectType===SPECIALIST_DISCLOSURE){
    const scope=readDisclosure(a);
    if(cmd.approverUserId===scope.requestedBy||!reviewer.oidcSubject)throw new ForbiddenException('Independent OIDC disclosure reviewer required');
    const actor={organizationId:cmd.organizationId,userId:reviewer.id,email:reviewer.email,role:reviewer.role,subject:reviewer.oidcSubject};
    await assertActorPermissionInTenantTransaction(tx,actor,'MANAGE_TENANT');
    await assertActorPermissionInTenantTransaction(tx,actor,'DECIDE_APPROVAL');
    if(cmd.decision==='APPROVED')await validateDisclosure(tx,a,new Date(),this.learning);
   }
   if(a.objectType===SPECIALIST_OUTPUT_REVIEW){
    const scope=readOutputReview(a);
    if(cmd.approverUserId===scope.requestedBy||!reviewer.oidcSubject)throw new ForbiddenException('Independent OIDC specialist output reviewer required');
    const actor={organizationId:cmd.organizationId,userId:reviewer.id,email:reviewer.email,role:reviewer.role,subject:reviewer.oidcSubject};
    await assertActorPermissionInTenantTransaction(tx,actor,'MANAGE_TENANT');
    await assertActorPermissionInTenantTransaction(tx,actor,'DECIDE_APPROVAL');
    if(cmd.decision==='APPROVED')await validateOutputReview(tx,a,new Date(),this.learning);
   }
   if(a.objectType===SPECIALIST_REHEARSAL){
    const scope=readRehearsal(a);
    if(cmd.approverUserId===scope.requestedBy||!reviewer.oidcSubject)throw new ForbiddenException('Independent OIDC rehearsal reviewer required');
    const actor={organizationId:cmd.organizationId,userId:reviewer.id,email:reviewer.email,role:reviewer.role,subject:reviewer.oidcSubject};
    await assertActorPermissionInTenantTransaction(tx,actor,'MANAGE_TENANT');
    await assertActorPermissionInTenantTransaction(tx,actor,'DECIDE_APPROVAL');
    if(cmd.decision==='APPROVED')await validateRehearsal(tx,a,new Date(),this.learning);
   }
   if(a.objectType===SPECIALIST_CONFIG){
    const scope=readConfig(a);
    if(cmd.approverUserId===scope.requestedBy||!reviewer.oidcSubject)throw new ForbiddenException('Independent OIDC configuration reviewer required');
    const actor={organizationId:cmd.organizationId,userId:reviewer.id,email:reviewer.email,role:reviewer.role,subject:reviewer.oidcSubject};
    await assertActorPermissionInTenantTransaction(tx,actor,'MANAGE_TENANT');
    await assertActorPermissionInTenantTransaction(tx,actor,'DECIDE_APPROVAL');
    if(cmd.decision==='APPROVED')await approveSpecialistConfig(tx,a,reviewer.id,new Date());
   }
   if(a.objectType===SPECIALIST_RETIREMENT){
    const scope=readRetirement(a);
    if(cmd.approverUserId===scope.requestedBy||!reviewer.oidcSubject)throw new ForbiddenException('Independent OIDC retirement reviewer required');
    const actor={organizationId:cmd.organizationId,userId:reviewer.id,email:reviewer.email,role:reviewer.role,subject:reviewer.oidcSubject};
    await assertActorPermissionInTenantTransaction(tx,actor,'MANAGE_TENANT');
    await assertActorPermissionInTenantTransaction(tx,actor,'DECIDE_APPROVAL');
    if(cmd.decision==='APPROVED')await retireReviewedSpecialist(tx,a,reviewer.id,new Date());
   }
   if(a.objectType===SPECIALIST_REGISTRATION){
    const scope=readSpecialist(a);
    if(cmd.approverUserId===scope.requestedBy||!reviewer.oidcSubject)throw new ForbiddenException('Independent OIDC specialist reviewer required');
    const actor={organizationId:cmd.organizationId,userId:reviewer.id,email:reviewer.email,role:reviewer.role,subject:reviewer.oidcSubject};
    await assertActorPermissionInTenantTransaction(tx,actor,'MANAGE_TENANT');
    await assertActorPermissionInTenantTransaction(tx,actor,'DECIDE_APPROVAL');
    if(cmd.decision==='APPROVED')await installReviewedSpecialist(tx,a,reviewer.id,new Date());
   }
   if(a.objectType===OFFLINE_SUBSCRIPTION){
    const scope=readSubscription(a);
    if(cmd.approverUserId===scope.requestedBy||!reviewer.oidcSubject)throw new ForbiddenException('Independent OIDC subscription reviewer required');
    const actor={organizationId:cmd.organizationId,userId:reviewer.id,email:reviewer.email,role:reviewer.role,subject:reviewer.oidcSubject};
    await assertActorPermissionInTenantTransaction(tx,actor,'MANAGE_TENANT');
    await assertActorPermissionInTenantTransaction(tx,actor,'DECIDE_APPROVAL');
    if(cmd.decision==='APPROVED')await validateSubscriptionDecision(tx,a,reviewer.id,new Date());
   }
   if(a.objectType===ACTIVATION_REVIEW){
    const scope=readActivationReview(a);
    if(cmd.approverUserId===scope.requestedBy||!reviewer.oidcSubject)throw new ForbiddenException('Independent OIDC activation review required');
    await assertActorPermissionInTenantTransaction(tx,{organizationId:cmd.organizationId,userId:reviewer.id,email:reviewer.email,role:reviewer.role,subject:reviewer.oidcSubject},'DECIDE_APPROVAL');
    if(cmd.decision==='APPROVED')await validateActivationReview(tx,a,new Date());
   }
   if(a.objectType===SYNTHETIC_CAMPAIGN_PLAN){
    const scope=readChannelPlan(a);
    if(cmd.approverUserId===scope.requestedBy||!reviewer.oidcSubject)throw new ForbiddenException('Independent OIDC channel plan review required');
    await assertActorPermissionInTenantTransaction(tx,{organizationId:cmd.organizationId,userId:reviewer.id,email:reviewer.email,role:reviewer.role,subject:reviewer.oidcSubject},'DECIDE_APPROVAL');
    if(cmd.decision==='APPROVED')await validateChannelPlanApproval(tx,a,new Date());
   }
   if(a.objectType===SYNTHETIC_PRICING){
    const scope=readPriceProposal(a);
    if(cmd.approverUserId===scope.requestedBy||!reviewer.oidcSubject)
     throw new ForbiddenException('Independent OIDC synthetic pricing review required');
    await assertActorPermissionInTenantTransaction(tx,{organizationId:cmd.organizationId,userId:reviewer.id,
     email:reviewer.email,role:reviewer.role,subject:reviewer.oidcSubject},'DECIDE_APPROVAL');
    if(cmd.decision==='APPROVED')await validatePriceProposalApproval(tx,a,new Date());
   }
   if(a.objectType===SYNTHETIC_EXPERIMENT){
    const scope=readSyntheticExperiment(a);
    if(cmd.approverUserId===scope.requestedBy||!reviewer.oidcSubject)
     throw new ForbiddenException('Independent OIDC experiment review required');
    await assertActorPermissionInTenantTransaction(tx,{organizationId:cmd.organizationId,userId:reviewer.id,
     email:reviewer.email,role:reviewer.role,subject:reviewer.oidcSubject},'DECIDE_APPROVAL');
    if(cmd.decision==='APPROVED')await validateSyntheticExperimentApproval(tx,a,new Date());
   }
   if(a.objectType==='MarketingConversionForm'&&cmd.decision==='APPROVED'){
    const form=await tx.marketingConversionForm.findFirst({where:{organizationId:cmd.organizationId,id:a.objectId,approvalId:a.id}});
    const campaign=form&&await tx.campaign.findFirst({where:{organizationId:cmd.organizationId,id:form.campaignId,
     brandId:form.brandId,status:'APPROVED',version:form.campaignVersion}});
    const brand=form&&await tx.brand.findFirst({where:{organizationId:cmd.organizationId,id:form.brandId,status:'ACTIVE'}});
    if(!form||!campaign||!brand||a.scopeDigest!==form.contentDigest||a.requestedBy!==form.createdBy)
     throw new ConflictException('Exact internal conversion form approval scope is stale or invalid');
    if(cmd.approverUserId===form.createdBy)
     throw new ForbiddenException('Independent conversion form approval required');
   }
   if(a.objectType==='CreativeAssetRevision'&&cmd.decision==='APPROVED'){
    const scope=a.scope;
    if(!isExactCreativeScope(scope)||!a.scopeDigest||!a.scopeExpiresAt||
       a.scopeExpiresAt<=new Date()||new Date(scope.scheduledAt)<=new Date()||
       Date.parse(scope.expiresAt)<=Date.parse(scope.scheduledAt)+EXACT_APPROVAL_EXECUTION_GRACE_MS||
       a.scopeExpiresAt.getTime()!==Date.parse(scope.expiresAt)||
       a.creativeAssetRevisionId!==a.objectId||
       exactCreativeScopeHash(scope)!==a.scopeDigest)
     throw new ConflictException('Exact creative scope expired, malformed or changed');
    const revision=await tx.creativeAssetRevision.findFirst({where:{
     organizationId:cmd.organizationId,id:a.objectId}});
    const asset=revision&&await tx.creativeAsset.findFirst({where:{
     organizationId:cmd.organizationId,id:revision.assetId,status:'ACTIVE'}});
    const brand=asset&&await tx.brand.findFirst({where:{
     organizationId:cmd.organizationId,id:asset.brandId,status:'ACTIVE'}});
    const master=await tx.brandMasterRevision.findFirst({where:{
     organizationId:cmd.organizationId,status:'APPROVED'},
     orderBy:{version:'desc'},select:{version:true}});
    if(!revision||revision.offlineLayeredSpec!=null||!asset||!brand||!master||
       asset.version!==revision.version||
       revision.rightsReviewedAt===null||revision.rightsExpiresAt<=new Date(scope.scheduledAt)||
       scope.assetId!==asset.id||scope.brandId!==asset.brandId||
       scope.revisionId!==revision.id||scope.revisionVersion!==revision.version||
       scope.renditionDigest!==revision.renditionDigest||
       scope.sourceRef!==revision.sourceRef||
       scope.policyVersion!=='v'+master.version)
     throw new ConflictException('Current asset version, rights, brand or policy no longer matches');
    if(a.requestedBy===cmd.approverUserId||revision.createdBy===cmd.approverUserId||
       asset.createdBy===cmd.approverUserId)
     throw new ForbiddenException('Independent creative approval reviewer required');
   }
   if(a.requestedBy===cmd.approverUserId)throw new ForbiddenException('Requesters cannot approve their own work');
   if(a.objectType==='Campaign'){
    if(a.scopeExpiresAt&&a.scopeExpiresAt<=new Date())throw new ConflictException('This approval request has expired; move the campaign back to Proposed and send it again');
    // An agent may send a campaign for approval on a person's behalf; whoever created the campaign is still its maker.
    const created=await tx.auditEvent.findFirst({where:{organizationId:cmd.organizationId,objectType:'Campaign',objectId:a.objectId,action:'CAMPAIGN_CREATED'},select:{actorId:true}});
    if(created?.actorId===cmd.approverUserId)throw new ForbiddenException('The person who created a campaign cannot approve it');
   }
   if(cmd.decision==='APPROVED_WITH_CONDITIONS')throw new BadRequestException('Conditional approval requires a conditions enforcement workflow and is not yet supported');
   if(a.objectType==='CustomMomentPlan'){
    const pin=(a.scope as {subjectVersion?:number}|null)?.subjectVersion;
    const current=pin!==undefined&&await tx.contentDraft.findFirst({where:{organizationId:cmd.organizationId,id:a.objectId,kind:'MOMENT_PLAN',status:'DRAFT',version:pin},select:{id:true}});
    if(!current)throw new ConflictException('Moment plan changed; review the current draft');
   }
   const supplemental=[...CONFIGURED_GATE_TYPES,SYNTHETIC_PRICING].includes(a.objectType);
   if(supplemental&&a.requiredSteps!==null){
    const complete=await recordConfiguredVote(tx,a,reviewer,cmd.decision,cmd.correlationId);
    if(!complete){
     const response={approvalId:a.id,decision:'PENDING',workflowExecutionId:a.workflowExecutionId};
     await tx.commandReceipt.create({data:{organizationId:cmd.organizationId,commandId:cmd.commandId,commandType:'ApproveObject',correlationId:cmd.correlationId,status:'COMPLETED',response}});
     return response;
    }
   }
   if(!supplemental&&a.requiredSteps!=null){
    if(!['Campaign','CreativeAssetRevision'].includes(a.objectType)||!Array.isArray(a.requiredSteps)||!a.requiredSteps.length||a.stepVotes!=null&&!Array.isArray(a.stepVotes))throw new ConflictException('Invalid persisted approval steps');
    const steps=a.requiredSteps as unknown as ApprovalStep[];
    // The platform-only floor preserves the original exact-scope decision contract.
    if(!isLegacyApprovalFloor(steps)){
    if(!reviewer.oidcSubject)throw new ForbiddenException('Verified independent approval reviewer required');
    const voter=await approvalReviewerIn(tx,{organizationId:cmd.organizationId,userId:reviewer.id,email:reviewer.email,role:reviewer.role,subject:reviewer.oidcSubject});
    await requireApprovalBrand(tx,cmd.organizationId,a.id,voter.brandScope);
    // A requester may vote only when nobody else in the tenant holds this approval's floor permission.
    const selfApproval=reviewer.id===a.requestedBy?(await soleFloorHolderIn(tx,cmd.organizationId,floorPermissionOf(steps),a.requestedBy)).sole:false;
    const vote=countApprovalVote(steps,(a.stepVotes??[]) as unknown as CountedVote[],a.requestedBy,voter,await reroutedManagersFor(tx,cmd.organizationId,steps,a.requestedBy),{selfApproval});
    if(cmd.decision==='APPROVED'){
     await tx.approval.update({where:{id:a.id},data:{stepVotes:vote.votes as unknown as Prisma.InputJsonValue}});
     for(const ruleId of vote.stepIds)await tx.auditEvent.create({data:{organizationId:cmd.organizationId,actorType:'HUMAN',actorId:reviewer.id,action:'APPROVAL_STEP_VOTED',objectType:a.objectType,objectId:a.objectId,correlationId:cmd.correlationId,after:{approvalId:a.id,ruleId,complete:vote.complete,selfApproved:vote.selfApproved}}});
     if(!vote.complete){
      const response={approvalId:a.id,decision:'PENDING',workflowExecutionId:a.workflowExecutionId};
      await tx.commandReceipt.create({data:{organizationId:cmd.organizationId,commandId:cmd.commandId,commandType:'ApproveObject',correlationId:cmd.correlationId,status:'COMPLETED',response}});
      return response;
     }
    }
    }else if(reviewer.oidcSubject){
     // Review R12 (marketing F1): the floor step still names a fine permission; a base role alone must not decide.
     const voter=await approvalReviewerIn(tx,{organizationId:cmd.organizationId,userId:reviewer.id,email:reviewer.email,role:reviewer.role,subject:reviewer.oidcSubject});
     if(!voter.permissions.includes(steps[0]!.permission))throw new ForbiddenException('Approver lacks the permission this approval step requires ('+steps[0]!.permission+')');
    }
   }
   const claimed=await tx.approval.updateMany({where:{id:a.id,organizationId:cmd.organizationId,decision:'PENDING'},data:{decision:cmd.decision,decidedBy:cmd.approverUserId,rationale:cmd.rationale,decidedAt:new Date()}});
   if(claimed.count!==1)throw new ConflictException('Approval was decided concurrently');
   const next=await tx.approval.findUniqueOrThrow({where:{id:a.id}});
   if(next.decision==='APPROVED' || next.decision==='APPROVED_WITH_CONDITIONS'){
    if(next.objectType==='Campaign'){
     const c=await tx.campaign.findFirst({where:{id:next.objectId,organizationId:cmd.organizationId}});if(!c)throw new NotFoundException('Approval target campaign not found');
     assertCampaignTransition(c.status,'APPROVED');
     const changed=await tx.campaign.updateMany({where:{id:c.id,organizationId:cmd.organizationId,status:c.status,version:c.version},data:{status:'APPROVED',version:{increment:1}}});
     if(changed.count!==1)throw new ConflictException('Campaign changed concurrently');
     const updated=await tx.campaign.findUniqueOrThrow({where:{id:c.id}});
     await tx.auditEvent.create({data:{organizationId:cmd.organizationId,actorType:'HUMAN',actorId:cmd.approverUserId,action:'CAMPAIGN_APPROVED',objectType:'Campaign',objectId:c.id,before:{status:c.status,version:c.version},after:{status:updated.status,version:updated.version},correlationId:cmd.correlationId}});
     await tx.outboxEvent.create({data:{organizationId:cmd.organizationId,eventId:randomUUID(),eventType:'CampaignApproved',aggregateType:'Campaign',aggregateId:c.id,payload:{campaignId:c.id,status:updated.status,approvalId:a.id},correlationId:cmd.correlationId,version:updated.version}});
    }
   }
   await tx.commandReceipt.create({data:{organizationId:cmd.organizationId,commandId:cmd.commandId,commandType:'ApproveObject',correlationId:cmd.correlationId,status:'COMPLETED',response:{approvalId:a.id,decision:next.decision,workflowExecutionId:a.workflowExecutionId}}});
   await tx.auditEvent.create({data:{organizationId:cmd.organizationId,actorType:'HUMAN',actorId:cmd.approverUserId,action:'APPROVAL_DECIDED',objectType:a.objectType,objectId:a.objectId,before:{decision:a.decision},after:{decision:next.decision,rationale:cmd.rationale,
    ...(cmd.acceptanceConfirmed?.length?{acceptanceConfirmed:cmd.acceptanceConfirmed}:{}),...(uncertaintyOutcome??{})},correlationId:cmd.correlationId}});
   if(a.objectType==='CreativeAssetRevision')await tx.auditEvent.create({data:{
    organizationId:cmd.organizationId,actorType:'HUMAN',actorId:cmd.approverUserId,
    action:'CREATIVE_SCOPE_DECIDED',objectType:'CreativeAssetRevision',objectId:a.objectId,
    correlationId:cmd.correlationId,after:{approvalId:a.id,scopeDigest:a.scopeDigest,
     decision:next.decision,externalEffectsAuthorized:false}
   }});
   // Close-out round 2 (E07/E08): deciding a moved slot's new approval applies (or rejects) the calendar move in this transaction.
   if(a.objectType==='CreativeAssetRevision')await settleRescheduleIn(tx,cmd.organizationId,a.id,next.decision,cmd.approverUserId,cmd.correlationId);
   if(next.decision==='REJECTED')await tx.auditEvent.create({data:{organizationId:cmd.organizationId,actorType:'HUMAN',actorId:cmd.approverUserId,action:'APPROVAL_BLOCKED_WORKFLOW',objectType:'WorkflowExecution',objectId:a.workflowExecutionId??a.id,before:{status:'WAITING_APPROVAL'},after:{status:'BLOCKED',approvalId:a.id},correlationId:cmd.correlationId}});
   return{approvalId:a.id,decision:next.decision,workflowExecutionId:a.workflowExecutionId};
  });
  await this.reconcile(cmd.organizationId,result);
  return result;
 }
}

// ── Build-24: governed-object approvals ────────────────────────────────
// Owners such as the company context, brand voice, regulated materials and quality
// closures keep their state machine, but every decision is an Approval row on this
// single approval owner. The generic decide path above refuses these rows so a
// decision always moves the owning object in the same transaction.
export const GOVERNED_PREFIX='Governed:';
export interface GovernedApprovalRequest{organizationId:string;objectType:string;objectId:string;scopeDigest:string;
 requestedBy:string;requiredAuthority:string;riskLevel:'R1'|'R2'|'R3';scope:Record<string,unknown>;approvalContext?:ApprovalContext}
export async function createGovernedApproval(tx:Prisma.TransactionClient,r:GovernedApprovalRequest){
 if(!/^[A-Za-z][A-Za-z0-9]{2,40}$/.test(r.objectType))throw new BadRequestException('Invalid governed object type');
 // One open review per object: a resubmission supersedes the older pending request.
 await tx.approval.updateMany({where:{organizationId:r.organizationId,objectType:GOVERNED_PREFIX+r.objectType,objectId:r.objectId,decision:'PENDING'},
  data:{decision:'REJECTED',rationale:'Superseded by a newer submission',decidedAt:new Date()}});
 const steps=r.approvalContext?await snapshotApprovalSteps(tx,r.organizationId,r.approvalContext,r.requestedBy,true):null;
 return tx.approval.create({data:{organizationId:r.organizationId,objectType:GOVERNED_PREFIX+r.objectType,objectId:r.objectId,
  requiredAuthority:r.requiredAuthority,riskLevel:r.riskLevel,requestedBy:r.requestedBy,scopeDigest:r.scopeDigest,
  scope:{...r.scope,...(r.approvalContext?.budgetMinor!==undefined&&r.approvalContext.budgetCurrency?{budgetMinor:r.approvalContext.budgetMinor,budgetCurrency:r.approvalContext.budgetCurrency}:{}),externalEffectsAuthorized:false} as Prisma.InputJsonValue,...(Array.isArray(steps)&&steps.length?{requiredSteps:steps}:{})}});
}
/**
 * Decides a governed approval inside the caller's tenant transaction. The caller has
 * already checked the decider's fine permission; this enforces the invariants that
 * no configuration can relax: exact object and digest, still pending, active decider,
 * and maker ≠ checker.
 */
export async function decideGovernedApproval(tx:Prisma.TransactionClient,d:{organizationId:string;approvalId:string;objectType:string;
 objectId:string;scopeDigest:string;deciderUserId:string;decision:'APPROVED'|'REJECTED';rationale:string}){
 await tx.$queryRaw`SELECT "id" FROM "Approval" WHERE "organizationId"=${d.organizationId} AND "id"=${d.approvalId} FOR UPDATE`;
 const a=await tx.approval.findFirst({where:{id:d.approvalId,organizationId:d.organizationId}});
 if(!a||a.objectType!==GOVERNED_PREFIX+d.objectType||a.objectId!==d.objectId)throw new NotFoundException('Approval not found for this item');
 if(a.decision!=='PENDING')throw new ConflictException('Approval is already decided');
 if(a.scopeDigest!==d.scopeDigest)throw new ConflictException('The item changed after review was requested; resubmit it');
 if(!a.requestedBy||a.requestedBy===d.deciderUserId)throw new ForbiddenException('Independent reviewer required: you cannot approve your own submission');
 const decider=await tx.user.findFirst({where:{id:d.deciderUserId,organizationId:d.organizationId,disabledAt:null},select:{id:true,email:true,role:true,oidcSubject:true}});
 if(!decider)throw new ForbiddenException('Active reviewer in this organization required');
 const rationale=d.rationale.trim();
 if(d.decision==='REJECTED'&&rationale.length<3)throw new BadRequestException('A reason is required to reject');
 if(a.requiredSteps!==null&&!await recordConfiguredVote(tx,a,decider,d.decision))return a;
 const updated=await tx.approval.update({where:{id:a.id},data:{decision:d.decision,decidedBy:d.deciderUserId,rationale:rationale||null,decidedAt:new Date()}});
 await tx.auditEvent.create({data:{organizationId:d.organizationId,actorType:'HUMAN',actorId:d.deciderUserId,action:'APPROVAL_'+d.decision,
  objectType:'Approval',objectId:a.id,correlationId:randomUUID(),before:{decision:'PENDING'},after:{decision:d.decision,objectType:a.objectType,objectId:a.objectId}}});
 return updated;
}
