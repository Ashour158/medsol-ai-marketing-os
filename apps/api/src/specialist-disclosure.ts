import {BadRequestException,ConflictException,ForbiddenException} from '@nestjs/common';
import type {Approval,Prisma} from '@prisma/client';
import {assertModelProviderKey,type ModelProviderKey} from '@medsol/agent-runtime';
import type {MarketingLearningService} from './marketing-learning.service.js';
import {SPECIALIST_OUTPUT_REVIEW,readOutputReview,validateOutputReview} from './specialist-output-review.js';
import {SPECIALIST_REHEARSAL,readRehearsal} from './offline-specialist-rehearsal.js';
import {specialistPlanDigest,specialistMissionPlan} from './specialist-mission-brain.js';
import {specialistDecision} from './specialist-decision-brain.js';
import {prepareStructuredDraftFixture} from './specialist-structured-model-draft.js';
import {assertActorPermissionInTenantTransaction} from './tenant-role-policy.service.js';
export const SPECIALIST_DISCLOSURE='OfflineSpecialistDisclosure';
export const CALL_CLAIM='SPECIALIST_DISCLOSURE_CALL_CLAIM';
export const CALL_OUTCOME='SPECIALIST_DISCLOSURE_CALL_OUTCOME';
export const DISCLOSURE_RESERVE_MICROS=1000;
const sha=(v:unknown):v is string=>typeof v==='string'&&/^sha256:[a-f0-9]{64}$/.test(v);
const outputId=(v:unknown):v is string=>typeof v==='string'&&/^specialist-output-[a-f0-9]{64}$/.test(v);
const disclosureId=(v:unknown):v is string=>typeof v==='string'&&/^specialist-disclosure-[a-f0-9]{64}$/.test(v);
export function disclosureInput(raw:unknown){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException('Exact offline disclosure command required');
 const v=raw as Record<string,unknown>,keys=Object.keys(v).sort().join(',');
 if(v.fixtureOnly!==true)throw new BadRequestException('Offline fixture only');
 if(v.action==='PREVIEW'&&keys==='action,fixtureOnly,outputReviewId,providerKey'&&outputId(v.outputReviewId))
  return{action:'PREVIEW' as const,outputReviewId:v.outputReviewId,providerKey:assertModelProviderKey(v.providerKey)};
 if(v.action==='REQUEST'&&keys==='action,expectedDigest,fixtureOnly,outputReviewId,providerKey'&&outputId(v.outputReviewId)&&sha(v.expectedDigest))
  return{action:'REQUEST' as const,outputReviewId:v.outputReviewId,providerKey:assertModelProviderKey(v.providerKey),expectedDigest:v.expectedDigest};
 if((v.action==='EXECUTE'||v.action==='INSPECT'||v.action==='RECOVER')&&keys==='action,approvalId,fixtureOnly'&&disclosureId(v.approvalId))
  return{action:v.action,approvalId:v.approvalId};
 throw new BadRequestException('Invalid exact disclosure command');
}
export const disclosureApprovalId=(org:string,source:string,provider:ModelProviderKey)=>'specialist-disclosure-'+specialistPlanDigest([SPECIALIST_DISCLOSURE,org,source,provider]).slice(7);
export const disclosureClaimId=(id:string)=>id+':claim';
export const disclosureOutcomeId=(id:string)=>id+':outcome';
export async function currentDisclosureSource(tx:Prisma.TransactionClient,org:string,sourceId:string,now:Date,learning?:MarketingLearningService){
 const output=await tx.approval.findFirst({where:{organizationId:org,id:sourceId,objectType:SPECIALIST_OUTPUT_REVIEW,decision:'APPROVED'}});
 if(!output||!output.scopeDigest||!output.decidedBy||output.decidedBy===output.requestedBy||!output.decidedAt||!output.scopeExpiresAt||output.decidedAt>=output.scopeExpiresAt)throw new ConflictException('Current independently reviewed source output required');
 const s=await validateOutputReview(tx,output,now,learning);
 const reviewer=await tx.user.findFirst({where:{organizationId:org,id:output.decidedBy,disabledAt:null},select:{id:true,email:true,role:true,oidcSubject:true}});
 if(!reviewer?.oidcSubject)throw new ForbiddenException('Current output reviewer required');
 const identity={organizationId:org,userId:reviewer.id,email:reviewer.email,role:reviewer.role,subject:reviewer.oidcSubject};
 await assertActorPermissionInTenantTransaction(tx,identity,'MANAGE_TENANT');
 await assertActorPermissionInTenantTransaction(tx,identity,'DECIDE_APPROVAL');
 const source=await tx.approval.findFirstOrThrow({where:{organizationId:org,id:s.sourceApprovalId,objectType:SPECIALIST_REHEARSAL}});
 const scope=readRehearsal(source);
 const execution=await tx.agentExecution.findFirstOrThrow({where:{organizationId:org,id:s.sourceExecutionId,agentId:s.agentId,correlationId:s.sourceApprovalId,status:'COMPLETED'}});
 const d=execution.decision as Record<string,unknown>;
 if(!scope.contextPin||!d.missionPlan||!d.specialistDecision)throw new ConflictException('Current exact structured source required');
 const prepared=prepareStructuredDraftFixture({organizationId:org,approvalId:source.id,scopeDigest:s.sourceScopeDigest,templateAgentId:scope.templateId,plan:d.missionPlan as ReturnType<typeof specialistMissionPlan>,decision:d.specialistDecision as ReturnType<typeof specialistDecision>,contextPin:scope.contextPin});
 return{output,s,prepared};
}
export function disclosureScope(org:string,actor:string,providerKey:ModelProviderKey,source:Awaited<ReturnType<typeof currentDisclosureSource>>){
 const {output,s,prepared}=source;
 if(s.requestedBy!==actor||!output.scopeDigest)throw new ForbiddenException('Original reviewed source operator required');
 return{schema:'medsol.specialist-disclosure-fixture.v1',organizationId:org,requestedBy:actor,agentId:s.agentId,outputReviewId:output.id,outputReviewDigest:output.scopeDigest,sourceApprovalId:s.sourceApprovalId,sourceScopeDigest:s.sourceScopeDigest,providerKey,model:'synthetic:local-structured-v1',templateAgentId:prepared.request.agentId,requestDigest:prepared.requestDigest,payloadDigest:specialistPlanDigest(prepared.request.input),payload:prepared.request.input,maxOutputTokens:prepared.request.maxOutputTokens,timeoutMs:prepared.request.timeoutMs,reserveMicros:DISCLOSURE_RESERVE_MICROS,expiresAt:s.expiresAt,fixtureOnly:true,externalDisclosureAuthorized:false,liveModelAuthorized:false,externalEffectsAuthorized:false};
}
type Scope=ReturnType<typeof disclosureScope>;
export function readDisclosure(a:Approval):Scope{
 const s=a.scope as unknown as Scope;
 if(!s||s.schema!=='medsol.specialist-disclosure-fixture.v1'||a.objectType!==SPECIALIST_DISCLOSURE||a.requiredAuthority!=='HUMAN_MARKETING_AUTHORITY'||s.organizationId!==a.organizationId||s.requestedBy!==a.requestedBy||s.agentId!==a.objectId||!outputId(s.outputReviewId)||!sha(s.outputReviewDigest)||!sha(s.sourceScopeDigest)||!sha(s.requestDigest)||!sha(s.payloadDigest)||!['OPENAI','ANTHROPIC','GEMINI','LOCAL'].includes(s.providerKey)||s.model!=='synthetic:local-structured-v1'||typeof s.payload!=='string'||s.payload.length>32000||specialistPlanDigest(s.payload)!==s.payloadDigest||s.reserveMicros!==DISCLOSURE_RESERVE_MICROS||s.fixtureOnly!==true||s.externalDisclosureAuthorized!==false||s.liveModelAuthorized!==false||s.externalEffectsAuthorized!==false||!a.scopeExpiresAt||a.scopeExpiresAt.toISOString()!==s.expiresAt||a.id!==disclosureApprovalId(a.organizationId,s.outputReviewId,s.providerKey)||specialistPlanDigest(s)!==a.scopeDigest)throw new ConflictException('Invalid exact disclosure fixture scope');
 return s;
}
export async function validateDisclosure(tx:Prisma.TransactionClient,a:Approval,now:Date,learning?:MarketingLearningService){
 const s=readDisclosure(a);
 if(!a.scopeExpiresAt||a.scopeExpiresAt<=now)throw new ConflictException('Disclosure fixture expired');
 const source=await currentDisclosureSource(tx,a.organizationId,s.outputReviewId,now,learning);
 if(specialistPlanDigest(disclosureScope(a.organizationId,s.requestedBy,s.providerKey,source))!==a.scopeDigest)throw new ConflictException('Disclosure payload or source changed');
 return{scope:s,prepared:source.prepared};
}
export function disclosureClaim(a:Approval,scope:Scope,usageId:string){
 if(!a.scopeDigest||!usageId)throw new ConflictException('Exact call claim required');
 return{schema:'medsol.specialist-call-claim.v1',approvalId:a.id,scopeDigest:a.scopeDigest,requestDigest:scope.requestDigest,providerKey:scope.providerKey,usageId,reserveMicros:scope.reserveMicros,fixtureOnly:true,externalDisclosureAuthorized:false,externalEffectsAuthorized:false};
}
export function disclosureOutcome(claim:ReturnType<typeof disclosureClaim>,status:'COMPLETED'|'RECOVERED_NO_CALL',draftDigest:string|null){
 if(status==='COMPLETED'?!sha(draftDigest):draftDigest!==null)throw new ConflictException('Invalid disclosure fixture outcome');
 return{schema:'medsol.specialist-call-outcome.v1',claimDigest:specialistPlanDigest(claim),usageId:claim.usageId,status,draftDigest,actualCostMicros:0,providerRequestsMade:0,realModelInvocations:0,invoiceVerified:false,fixtureOnly:true,externalDisclosureAuthorized:false,externalEffectsAuthorized:false};
}
