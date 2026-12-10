import {BadRequestException,ConflictException,ForbiddenException,NotFoundException} from '@nestjs/common';
import {Prisma,type AgentSkillRollout} from '@prisma/client';
import {AGENT_ROSTER} from '@medsol/agent-runtime';
import type {VerifiedIdentity} from './oidc-identity.js';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {canaryAllows} from './r3g-offline-dag.js';
import {createGovernedApproval,decideGovernedApproval} from './approval.service.js';
import {assertVersion,audit,authorize,canonicalAgent,choice,exact,hash,identifier,integer,json,list,lock,offline,str} from './x1-work-planning-domain.js';

const serial={isolationLevel:Prisma.TransactionIsolationLevel.Serializable};
const rolloutDigest=(row:AgentSkillRollout)=>hash([
 row.id,row.version,row.proposalId,row.proposalVersion,row.agentId,row.skillKey,row.canaryPercent,row.reason,row.previousRolloutId,
]);
const deployed=['CANARY','ACTIVE'];
const isRequested=(value:unknown)=>value!==undefined&&value!==null&&value!==false&&(!Array.isArray(value)||value.length>0);

export function dispatchPolicyDecision(
 policy:{active:boolean;capabilities:unknown}|null,capabilities:readonly string[],input:unknown,signed:boolean,
){
 const raw=input&&typeof input==='object'&&!Array.isArray(input)?input as Record<string,unknown>:{};
 const localOnly=!!policy?.active||signed;
 const tool=Object.hasOwn(raw,'toolRequests')&&isRequested(raw.toolRequests)
  ||localOnly&&['toolCalls','tools','toolKeys','mcpRequests'].some(key=>Object.hasOwn(raw,key)&&isRequested(raw[key]));
 const allowed=Array.isArray(policy?.capabilities)?policy.capabilities:[];
 let denied:string|null=null;
 if(tool)denied='External tool dispatch is disabled';
 else if(localOnly&&isRequested(raw.remoteModel))denied='Remote model dispatch is disabled';
 else if(policy?.active&&capabilities.some(capability=>!allowed.includes(capability)))denied='Tenant runtime policy does not permit this capability';
 return {forceOffline:localOnly,denied,toolDispatchAuthorized:false};
}

async function currentProposalIn(tx:Prisma.TransactionClient,org:string,proposalId:string,version:number){
 const proposal=await tx.agentSkillProposal.findFirst({where:{organizationId:org,id:proposalId,version,status:'APPROVED_FOR_CODE_RELEASE'}});
 if(!proposal||!AGENT_ROSTER.some(row=>row.id===proposal.agentId&&row.capabilities.includes(proposal.skillKey)))return null;
 const evaluation=proposal.evaluation as {evaluationStatus?:string;cases?:{passed?:boolean}[]}|null;
 if(evaluation?.evaluationStatus!=='PASSED'||!evaluation.cases?.length||evaluation.cases.some(row=>row.passed!==true))return null;
 const signal=await tx.learningSignal.findFirst({where:{organizationId:org,id:proposal.evidenceSignalId,status:'REVIEWED'}});
 if(!signal)return null;
 if(signal.knowledgeDocumentId&&!await tx.knowledgeDocument.findFirst({where:{
  organizationId:org,id:signal.knowledgeDocumentId,status:'REVIEWED',OR:[{expiresAt:null},{expiresAt:{gt:new Date()}}],
 }}))return null;
 return proposal;
}

export async function rollbackSkillIn(tx:Prisma.TransactionClient,org:string,id:string,reason:string){
 await lock(tx,org,'agent-runtime');
 const row=await tx.agentSkillRollout.findFirst({where:{organizationId:org,id,status:{in:deployed}}});
 if(!row)return false;
 const changed=await tx.agentSkillRollout.updateMany({
  where:{organizationId:org,id,version:row.version},data:{status:'ROLLED_BACK',version:{increment:1}},
 });
 if(changed.count!==1)throw new ConflictException('Runtime release changed');
 let restoredRolloutId:string|null=null;
 if(row.status==='ACTIVE'&&row.previousRolloutId){
  const prior=await tx.agentSkillRollout.findFirst({where:{
   organizationId:org,id:row.previousRolloutId,agentId:row.agentId,skillKey:row.skillKey,status:'SUPERSEDED',
  }});
  if(prior&&await currentProposalIn(tx,org,prior.proposalId,prior.proposalVersion)){
   await tx.agentSkillRollout.update({where:{id:prior.id},data:{status:'ACTIVE',version:{increment:1}}});
   restoredRolloutId=prior.id;
  }
 }
 await tx.auditEvent.create({data:{
  organizationId:org,actorType:'SYSTEM',actorId:'agent-runtime',action:'AGENT_SKILL_ROLLED_BACK',
  objectType:'AgentSkillRollout',objectId:id,correlationId:id,after:{reason,restoredRolloutId,...offline},
 }});
 return true;
}

export async function resolveRuntimeDispatch(
 tx:Prisma.TransactionClient,org:string,agentId:string,capabilities:readonly string[],correlationId:string,input:unknown,signed:boolean,
){
 const skillKey=AGENT_ROSTER.find(row=>row.id===agentId)?.capabilities.find(capability=>capabilities.includes(capability));
 const [policy,rollouts]=await Promise.all([
  tx.agentDispatchPolicy.findFirst({where:{organizationId:org,agentId}}),
  skillKey?tx.agentSkillRollout.findMany({
   where:{organizationId:org,agentId,skillKey,status:{in:deployed}},orderBy:{createdAt:'desc'},take:2,
  }):[],
 ]);
 const gate=dispatchPolicyDecision(policy,capabilities,input,signed||rollouts.length>0);
 if(gate.denied){
  await tx.auditEvent.create({data:{
   organizationId:org,actorType:'SYSTEM',actorId:'agent-runtime',action:'AGENT_DISPATCH_REFUSED',
   objectType:'Agent',objectId:agentId,correlationId,after:{policyId:policy?.id??null,reason:gate.denied,...offline},
  }});
  return {...gate,policyVersion:policy?.version??null,rolloutId:null};
 }
 // A dispatch has at most one pinned canary. An unselected canary leaves its active predecessor available.
 const selected=rollouts.find(row=>row.status==='CANARY'&&canaryAllows(org,row.id,correlationId,row.canaryPercent))??
  rollouts.find(row=>row.status==='ACTIVE')??null;
 if(selected&&!await currentProposalIn(tx,org,selected.proposalId,selected.proposalVersion)){
  await rollbackSkillIn(tx,org,selected.id,'Approved skill evidence is no longer current');
  return {...gate,policyVersion:policy?.version??null,rolloutId:null,forceOffline:true};
 }
 return {...gate,policyVersion:policy?.version??null,rolloutId:selected?.id??null};
}

export class AgentRolloutOperations{
 constructor(private readonly db:PrismaService){}

 async savePolicy(actor:VerifiedIdentity,agentInput:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','active','capabilities','reason']),org=actor.organizationId,agentId=identifier(agentInput);
  if(!canonicalAgent(agentId))throw new BadRequestException('Unknown canonical agent');
  if(typeof b.active!=='boolean')throw new BadRequestException('Policy active flag required');
  const active=b.active;
  const baseline=AGENT_ROSTER.find(row=>row.id===agentId)!;
  const capabilities=[...new Set(list(b.capabilities,capability=>choice(capability,baseline.capabilities),30))].sort();
  const reason=str(b.reason,1000,3);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,actor,'agents:manage');
   await lock(tx,org,'agent-runtime');
   const prior=await tx.agentDispatchPolicy.findFirst({where:{organizationId:org,agentId}});
   if((prior?.version??0)!==integer(b.expectedVersion))throw new ConflictException('Runtime policy version changed');
   const data={active,capabilities:json(capabilities),reason};
   const saved=prior?await tx.agentDispatchPolicy.update({where:{id:prior.id},data:{...data,version:{increment:1}}}):
    await tx.agentDispatchPolicy.create({data:{organizationId:org,agentId,createdBy:actor.userId,...data}});
   await audit(tx,actor,'AGENT_DISPATCH_POLICY_SAVED','AgentDispatchPolicy',saved.id,{agentId,version:saved.version,active,capabilities});
   return {...saved,offlineOnly:active,toolDispatchAuthorized:false,...offline};
  },serial);
 }

 async propose(actor:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['proposalId','proposalVersion','expectedVersion','canaryPercent','reason']),org=actor.organizationId;
  const proposalId=identifier(b.proposalId),proposalVersion=integer(b.proposalVersion,1);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,actor,'agents:manage');
   await lock(tx,org,'agent-runtime');
   const proposal=await currentProposalIn(tx,org,proposalId,proposalVersion);
   if(!proposal)throw new ConflictException('Current safe code-approved skill proposal required');
   const key={organizationId:org,agentId:proposal.agentId,skillKey:proposal.skillKey};
   const active=await tx.agentSkillRollout.findFirst({where:{...key,status:'ACTIVE'}});
   if((active?.version??0)!==integer(b.expectedVersion))throw new ConflictException('Active skill rollout version changed');
   if(await tx.agentSkillRollout.findFirst({where:{...key,status:{in:['IN_REVIEW','CANARY']}}}))
    throw new ConflictException('Finish the pending rollout before proposing another');
   const row=await tx.agentSkillRollout.create({data:{
    ...key,proposalId,proposalVersion,canaryPercent:integer(b.canaryPercent,1,100),
    previousRolloutId:active?.id??null,createdBy:actor.userId,reason:str(b.reason,1000,3),
   }});
   const approval=await createGovernedApproval(tx,{
    organizationId:org,objectType:'AgentSkillRollout',objectId:row.id,scopeDigest:rolloutDigest(row),
    requestedBy:actor.userId,requiredAuthority:'AGENT_RUNTIME_REVIEW',riskLevel:'R2',
    scope:{version:row.version,previousVersion:active?.version??0,previousRolloutId:active?.id??null},
   });
   const saved=await tx.agentSkillRollout.update({where:{id:row.id},data:{approvalId:approval.id}});
   await audit(tx,actor,'AGENT_SKILL_ROLLOUT_PROPOSED','AgentSkillRollout',row.id,{approvalId:approval.id,proposalId,canaryPercent:row.canaryPercent});
   return {...saved,...offline};
  },serial);
 }

 async action(actor:VerifiedIdentity,idInput:unknown,raw:unknown){
  const b=exact(raw,['expectedVersion','action','reason'],['decision']),org=actor.organizationId,id=identifier(idInput);
  const action=choice(b.action,['DECIDE','PROMOTE','ROLLBACK'] as const),reason=str(b.reason,1000,3);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,actor,'agents:manage');
   await authorize(tx,actor,'approvals:decide');
   await lock(tx,org,'agent-runtime');
   const row=await tx.agentSkillRollout.findFirst({where:{organizationId:org,id}});
   if(!row)throw new NotFoundException('Tenant skill rollout not found');
   assertVersion(row,b.expectedVersion);
   if(action==='ROLLBACK'){
    if(!await rollbackSkillIn(tx,org,id,reason))throw new ConflictException('Active or canary rollout required');
    await audit(tx,actor,'AGENT_SKILL_ROLLBACK_REQUESTED','AgentSkillRollout',id,{reason});
    return {...await tx.agentSkillRollout.findFirstOrThrow({where:{id}}),...offline};
   }
   if(action==='DECIDE'){
    if(row.status!=='IN_REVIEW'||!row.approvalId)throw new ConflictException('Pending skill rollout required');
    const decision=choice(b.decision,['APPROVED','REJECTED'] as const);
    if(decision==='APPROVED'&&!await currentProposalIn(tx,org,row.proposalId,row.proposalVersion))
     throw new ConflictException('Skill source changed after review was requested');
    await decideGovernedApproval(tx,{
     organizationId:org,objectType:'AgentSkillRollout',objectId:id,approvalId:row.approvalId,scopeDigest:rolloutDigest(row),
     deciderUserId:actor.userId,decision,rationale:reason,
    });
    const status=decision==='APPROVED'?'CANARY':'REJECTED';
    const saved=await tx.agentSkillRollout.update({where:{id},data:{status,version:{increment:1}}});
    await audit(tx,actor,'AGENT_SKILL_ROLLOUT_DECIDED','AgentSkillRollout',id,{status,reason});
    return {...saved,...offline};
   }
   if(row.status!=='CANARY'||!row.approvalId)throw new ConflictException('Approved canary rollout required');
   if(row.createdBy===actor.userId)throw new ForbiddenException('Independent rollout promoter required');
   if(!await currentProposalIn(tx,org,row.proposalId,row.proposalVersion))throw new ConflictException('Skill source expired');
   const evidence=await tx.agentRuntimeEvaluation.findMany({
    where:{organizationId:org,rolloutId:id},select:{status:true},take:2,orderBy:{recordedAt:'desc'},
   });
   if(!evidence.length||evidence.some(item=>item.status!=='PASSED'))
    throw new ConflictException('A successful runtime evaluation is required for promotion');
   const active=await tx.agentSkillRollout.findFirst({where:{organizationId:org,agentId:row.agentId,skillKey:row.skillKey,status:'ACTIVE'}});
   const approval=await tx.approval.findFirst({where:{
    organizationId:org,id:row.approvalId,objectType:'Governed:AgentSkillRollout',objectId:id,decision:'APPROVED',
   }});
   const scope=approval?.scope as {previousVersion?:number}|null|undefined;
   if(!approval||approval.scopeDigest!==rolloutDigest({...row,version:row.version-1})||
    (active?.id??null)!==row.previousRolloutId||(active?.version??0)!==scope?.previousVersion)
    throw new ConflictException('Approved rollout scope or active skill changed during canary');
   if(active)await tx.agentSkillRollout.update({where:{id:active.id},data:{status:'SUPERSEDED',version:{increment:1}}});
   const saved=await tx.agentSkillRollout.update({where:{id},data:{status:'ACTIVE',version:{increment:1}}});
   await audit(tx,actor,'AGENT_SKILL_PROMOTED','AgentSkillRollout',id,{reason,previousRolloutId:active?.id??null});
   return {...saved,...offline};
  },serial);
 }
}
