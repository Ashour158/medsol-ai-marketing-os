// Blueprint: WF96
import {INDUSTRY_PACKS} from '@medsol/contracts';
import {BadRequestException,ConflictException,ForbiddenException,HttpException,HttpStatus,Injectable,Logger,NotFoundException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {GovernedModelService} from './governed-model.service.js';
import {aiMode} from './content-drafting.service.js';
import {holdsFine,resolveEffectivePermissions} from './effective-permissions.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {loadApprovedCampaignContext,contextPromptBlock,type ApprovedCampaignContext} from './campaign-context.js';
import {GovernedProfileService} from './k6-profiles.service.js';
import {CampaignStrategyService} from './campaign-strategy.service.js';
import {MotionStudioService} from './motion-studio.service.js';
import {ComplianceService} from './k6.service.js';
import {ContentLifecycleOperations} from './content-lifecycle-operations.js';
import {X1WorkOperations} from './x1-work-operations.js';
import {COPILOT_OBJECT_TYPES,COPILOT_SKILLS,GUIDED_LABEL,buildSkillPrompt,guidedTurn,initialState,parseModelDraft,parseSkill,prefillFromContext,parseState,redactSecrets,
 toBriefDetails,toCampaignStrategy,toMotionStoryboard,type CopilotDraft,type CopilotObjectType,type CopilotSkill,type CopilotState} from './copilot-skills.js';
import {bannedPhrasesFrom,buildCritiquePrompt,deterministicReview,parseCritique,subjectFromAdLaunch,subjectFromBrief,subjectFromCampaign,subjectFromCopy,
 subjectFromDraft,subjectFromStoryboard,subjectFromStrategyPlan,type ReviewComment,type ReviewSubject} from './copilot-review.js';

/**
 * v2.8 Part XIV WF96 — marketing co-pilot conversation owner. Conversations belong to one user in one tenant.
 * Replies come from the governed model (budgeted) when a provider is configured, otherwise from the deterministic
 * guided mode. Drafts are saved only through their owning services, as drafts; the co-pilot never approves,
 * submits, publishes, sends or spends.
 */
const ID=/^[A-Za-z0-9_-]{1,128}$/;
const AGENT='MKT-CONT-001';
const offline={externalEffectsAuthorized:false as const,canApprove:false as const,canPublish:false as const};
const json=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Prisma.InputJsonValue;
const id=(v:unknown,label:string)=>{if(typeof v!=='string'||!ID.test(v))throw new BadRequestException(label+': invalid id');return v;};
const obj=(v:unknown,allowed:readonly string[]):Record<string,unknown>=>{
 if(v===undefined||v===null)return{};
 if(typeof v!=='object'||Array.isArray(v))throw new BadRequestException('Body must be an object');
 const o=v as Record<string,unknown>;
 if(Object.hasOwn(o,'organizationId'))throw new BadRequestException('organizationId comes from your sign-in, not the request');
 const bad=Object.keys(o).filter(k=>!allowed.includes(k));
 if(bad.length)throw new BadRequestException('Unknown field(s): '+bad.join(', '));
 return o;
};
export const ratePerMinute=()=>{const n=Number(process.env.MARKETING_COPILOT_MESSAGES_PER_MINUTE??20);return Number.isSafeInteger(n)&&n>0&&n<=200?n:20;};
const realModel=()=>['openai','anthropic','gemini','simulation'].includes(aiMode());
const modeLabel=()=>aiMode()==='disabled'?GUIDED_LABEL:aiMode()==='simulation'?'Simulated AI (no real provider)':'AI co-pilot (drafts need human review)';
const need=(identity:VerifiedIdentity,p:Parameters<typeof holdsFine>[1])=>{if(!holdsFine(identity,p))throw new ForbiddenException('Marketing permission denied: '+p);};

@Injectable()
export class CopilotService{
 private readonly log=new Logger('CopilotService');
 constructor(private readonly db:PrismaService,private readonly models:GovernedModelService,private readonly strategies:CampaignStrategyService,
  private readonly motion:MotionStudioService,private readonly compliance:ComplianceService){}

 status(identity:VerifiedIdentity){
  need(identity,'agents:view');
  return{mode:aiMode()==='disabled'?'GUIDED':aiMode()==='simulation'?'SIMULATED_MODEL':'AI_MODEL',label:modeLabel(),skills:COPILOT_SKILLS,objectTypes:COPILOT_OBJECT_TYPES,
   messagesPerMinute:ratePerMinute(),draftsOnly:true as const,...offline};
 }

 private async own(tx:Prisma.TransactionClient,identity:VerifiedIdentity,conversationId:unknown){
  const c=await tx.copilotConversation.findFirst({where:{organizationId:identity.organizationId,id:id(conversationId,'conversation'),userId:identity.userId}});
  if(!c)throw new NotFoundException('Conversation not found');
  return c;
 }
 private async campaignInScope(tx:Prisma.TransactionClient,identity:VerifiedIdentity,campaignId:string){
  const c=await tx.campaign.findFirst({where:{organizationId:identity.organizationId,id:campaignId},select:{id:true,brandId:true,name:true,status:true,metadata:true}});
  if(!c)throw new NotFoundException('Campaign not found');
  const scope=(await resolveEffectivePermissions(tx,identity)).brandScope;
  if(scope!=='ALL'&&(!c.brandId||!scope.includes(c.brandId)))throw new NotFoundException('Campaign not found');
  return c;
 }
 private async context(tx:Prisma.TransactionClient,identity:VerifiedIdentity,campaignId:string|null){
  if(!campaignId)return null;
  return loadApprovedCampaignContext(tx,identity,campaignId);
 }

 async list(identity:VerifiedIdentity,query:Record<string,unknown>|undefined){
  need(identity,'agents:view');
  const q=obj(query,['campaignId']),campaignId=q.campaignId===undefined?undefined:id(q.campaignId,'campaignId');
  return withMarketingTenant(this.db,identity.organizationId,async tx=>({
   items:await tx.copilotConversation.findMany({where:{organizationId:identity.organizationId,userId:identity.userId,...(campaignId?{campaignId}:{})},
    select:{id:true,title:true,skill:true,campaignId:true,objectType:true,objectId:true,version:true,createdAt:true,updatedAt:true},orderBy:{updatedAt:'desc'},take:100}),
   label:modeLabel(),...offline}));
 }

 async start(identity:VerifiedIdentity,body:unknown){
  need(identity,'agents:run');
  const b=obj(body,['title','skill','campaignId','objectType','objectId']);
  const skill=b.skill===undefined||b.skill===null?null:parseSkill(b.skill);
  const campaignId=b.campaignId===undefined||b.campaignId===null?null:id(b.campaignId,'campaignId');
  const objectType=b.objectType===undefined||b.objectType===null?null:(COPILOT_OBJECT_TYPES as readonly string[]).includes(b.objectType as string)?b.objectType as CopilotObjectType:
   (()=>{throw new BadRequestException('objectType: one of '+COPILOT_OBJECT_TYPES.join(', '));})();
  const objectId=b.objectId===undefined||b.objectId===null?null:id(b.objectId,'objectId');
  if((objectType===null)!==(objectId===null))throw new BadRequestException('objectType and objectId go together');
  const title=typeof b.title==='string'&&b.title.trim()?b.title.trim().slice(0,160):'Co-pilot conversation';
  const org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   if(campaignId)await this.campaignInScope(tx,identity,campaignId);
   const c=await tx.copilotConversation.create({data:{organizationId:org,userId:identity.userId,title:redactSecrets(title),skill,campaignId,objectType,objectId,state:json(initialState(skill))}});
   const welcome=await tx.copilotMessage.create({data:{organizationId:org,conversationId:c.id,userId:identity.userId,role:'ASSISTANT',skill,source:'SYSTEM',
    content:'Hi. I can build a strategy, write a brief, build a storyboard, draft copy, or review work for mistakes. I only prepare drafts: I cannot approve, publish, send or spend. Mode: '+modeLabel()+'.'}});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:'COPILOT_CONVERSATION_STARTED',objectType:'CopilotConversation',
    objectId:c.id,correlationId:c.id,after:json({skill,campaignId,objectType,objectId,messageId:welcome.id})}});
   return{conversation:c,messages:[welcome],label:modeLabel(),...offline};
  });
 }

 async get(identity:VerifiedIdentity,conversationId:unknown){
  need(identity,'agents:view');
  return withMarketingTenant(this.db,identity.organizationId,async tx=>{
   const c=await this.own(tx,identity,conversationId);
   const messages=await tx.copilotMessage.findMany({where:{organizationId:identity.organizationId,conversationId:c.id},orderBy:{createdAt:'asc'},take:300});
   return{conversation:c,state:parseState(c.state),messages,label:modeLabel(),...offline};
  });
 }

 /** Durable per-user rate limit (counts this user's messages in the last minute across instances). */
 private async rateLimit(tx:Prisma.TransactionClient,identity:VerifiedIdentity){
  const n=await tx.copilotMessage.count({where:{organizationId:identity.organizationId,userId:identity.userId,role:'USER',createdAt:{gte:new Date(Date.now()-60000)}}});
  if(n>=ratePerMinute())throw new HttpException('Too many co-pilot messages; wait a minute and try again',HttpStatus.TOO_MANY_REQUESTS);
 }

 async post(identity:VerifiedIdentity,conversationId:unknown,body:unknown){
  need(identity,'agents:run');
  const b=obj(body,['text','skill','expectedVersion']);
  if(typeof b.text!=='string'||!b.text.trim()||b.text.length>4000)throw new BadRequestException('text: 1-4000 characters');
  const text=redactSecrets(b.text.trim()),skill=b.skill===undefined||b.skill===null?null:parseSkill(b.skill);
  const org=identity.organizationId;
  const pre=await withMarketingTenant(this.db,org,async tx=>{
   await this.rateLimit(tx,identity);
   const c=await this.own(tx,identity,conversationId);
   if(b.expectedVersion!==undefined&&b.expectedVersion!==c.version)throw new ConflictException('Conversation changed; reload');
   const ctx=await this.context(tx,identity,c.campaignId);
   return{c,ctx};
  });
  const state=parseState(pre.c.state);
  const turn=guidedTurn(state,text,{skill,prefill:turnPrefill(skill??state.skill,pre.ctx)});
  let reply=turn.reply,draft:CopilotDraft|null=turn.draft,source:'GUIDED'|'AI_MODEL'|'SIMULATED_MODEL'|'RULES'='GUIDED',requestId:string|null=null;
  let comments:ReviewComment[]|null=null;
  const block=pre.ctx?contextPromptBlock(pre.ctx):'';
  if(turn.runReview){
   const r=await this.runReview(identity,pre.c.objectType&&pre.c.objectId?{objectType:pre.c.objectType as CopilotObjectType,objectId:pre.c.objectId}:null,state.draft,pre.c.campaignId);
   comments=r.comments;source=r.source==='AI_MODEL'?'AI_MODEL':'RULES';requestId=r.requestId;reply=reviewSummary(r.comments);
  }else if(draft&&turn.state.skill&&turn.state.skill!=='REVIEW'&&realModel()){
   const m=await this.modelDraft(identity,turn.state.skill,turn.state.answers,block,text,draft,pre.c.id);
   requestId=m.requestId;
   if(m.draft){draft=m.draft;source='AI_MODEL';}else if(m.simulated)source='SIMULATED_MODEL';
  }
  const next:CopilotState={...turn.state,draft:draft??turn.state.draft};
  const labelled=source==='GUIDED'?'['+GUIDED_LABEL+'] '+reply:source==='SIMULATED_MODEL'?'[Simulated AI — guided draft shown] '+reply:reply;
  return withMarketingTenant(this.db,org,async tx=>{
   await this.rateLimit(tx,identity);
   const changed=await tx.copilotConversation.updateMany({where:{organizationId:org,id:pre.c.id,userId:identity.userId,version:pre.c.version},
    data:{state:json(next),skill:next.skill,version:{increment:1}}});
   if(changed.count!==1)throw new ConflictException('Conversation changed; reload');
   const userMsg=await tx.copilotMessage.create({data:{organizationId:org,conversationId:pre.c.id,userId:identity.userId,role:'USER',skill:next.skill,source:'USER',content:text}});
   const answer=await tx.copilotMessage.create({data:{organizationId:org,conversationId:pre.c.id,userId:identity.userId,role:'ASSISTANT',skill:next.skill,source,
    content:labelled.slice(0,8000),modelRequestId:requestId,payload:json({draft:turn.runReview?null:draft,question:turn.question,comments,draftsOnly:true,...offline})}});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:'COPILOT_MESSAGE_POSTED',objectType:'CopilotConversation',
    objectId:pre.c.id,correlationId:pre.c.id,after:json({userMessageId:userMsg.id,assistantMessageId:answer.id,skill:next.skill,source,modelRequestId:requestId,
     draftKind:draft?.kind??null,comments:comments?.length??null})}});
   return{conversationVersion:pre.c.version+1,messages:[userMsg,answer],state:next,label:modeLabel(),...offline};
  });
 }

 private async modelDraft(identity:VerifiedIdentity,skill:Exclude<CopilotSkill,'REVIEW'>,answers:Record<string,string>,block:string,text:string,fallback:CopilotDraft,correlationId:string){
  const requestId='copilot:'+randomUUID();
  try{
   const r=await this.models.complete(requestId,{organizationId:identity.organizationId,correlationId,agentId:AGENT,purpose:'INTERNAL_MARKETING_DRAFT',
    input:buildSkillPrompt(skill,answers,block,text),maxOutputTokens:1200,timeoutMs:25000,estimatedCostMicros:200000});
   if(r.text.startsWith('[SYNTHETIC'))return{draft:null,simulated:true,requestId};
   return{draft:parseModelDraft(skill,r.text,fallback),simulated:false,requestId};
  }catch(e){
   this.log.warn('co-pilot model call failed: '+(e instanceof Error?e.message.slice(0,200):'unknown'));
   return{draft:null,simulated:false,requestId:null};
  }
 }

 /** Loads the object (tenant, brand scope, permission) as a review subject plus the campaign it belongs to. */
 private async subject(tx:Prisma.TransactionClient,identity:VerifiedIdentity,objectType:CopilotObjectType,objectId:string):Promise<{subject:ReviewSubject;campaignId:string|null;brandId:string|null}>{
  const org=identity.organizationId;
  if(objectType==='STRATEGY'||objectType==='CAMPAIGN'){
   need(identity,'campaign:view');
   const c=await this.campaignInScope(tx,identity,objectId);
   if(objectType==='CAMPAIGN')return{subject:subjectFromCampaign(c),campaignId:c.id,brandId:c.brandId};
   const p=await tx.governedProfile.findFirst({where:{organizationId:org,kind:'CAMPAIGN_STRATEGY',scopeKey:c.id,status:{not:'SUPERSEDED'}},orderBy:{version:'desc'}});
   if(!p)throw new NotFoundException('No strategy plan for this campaign yet');
   return{subject:subjectFromStrategyPlan(p.content),campaignId:c.id,brandId:c.brandId};
  }
  if(objectType==='COPY'){
   need(identity,'creative:view');
   const v=await tx.copyVariant.findFirst({where:{organizationId:org,id:objectId}});
   if(!v)throw new NotFoundException('Copy variant not found');
   const c=await this.campaignInScope(tx,identity,v.campaignId);
   return{subject:subjectFromCopy(v),campaignId:c.id,brandId:c.brandId};
  }
  if(objectType==='STORYBOARD'){
   need(identity,'creative:view');
   const m=await tx.motionProject.findFirst({where:{organizationId:org,id:objectId}});
   const scope=(await resolveEffectivePermissions(tx,identity)).brandScope;
   if(!m||(scope!=='ALL'&&!scope.includes(m.brandId)))throw new NotFoundException('Motion project not found');
   return{subject:subjectFromStoryboard(m.storyboard),campaignId:null,brandId:m.brandId};
  }
  if(objectType==='BRIEF'){
   need(identity,'tasks:view');
   const r=await tx.marketingWorkRequest.findFirst({where:{organizationId:org,id:objectId,...(holdsFine(identity,'tasks:manage')?{}:{requestedBy:identity.userId})}});
   if(!r)throw new NotFoundException('Brief not found');
   return{subject:subjectFromBrief(r),campaignId:null,brandId:null};
  }
  need(identity,'campaign:view');
  const a=await tx.adLaunch.findFirst({where:{organizationId:org,id:objectId}});
  if(!a)throw new NotFoundException('Ad launch not found');
  const c=await this.campaignInScope(tx,identity,a.campaignId);
  return{subject:subjectFromAdLaunch(a),campaignId:c.id,brandId:c.brandId};
 }

 private async runReview(identity:VerifiedIdentity,target:{objectType:CopilotObjectType;objectId:string}|null,draft:CopilotDraft|null,fallbackCampaignId:string|null){
  const org=identity.organizationId;
  if(!target&&!draft)return{comments:[{code:'NOTHING_TO_REVIEW',severity:'INFO' as const,field:'general',message:'Open the co-pilot on a strategy, brief, storyboard, copy, campaign or ad launch, or finish a draft first.',source:'RULE' as const}],source:'RULES' as const,requestId:null};
  const loaded=await withMarketingTenant(this.db,org,async tx=>{
   const s=target?await this.subject(tx,identity,target.objectType,target.objectId):{subject:subjectFromDraft(draft!),campaignId:fallbackCampaignId,brandId:null};
   const campaignId=s.campaignId??fallbackCampaignId;
   const ctx:ApprovedCampaignContext|null=campaignId?await loadApprovedCampaignContext(tx,identity,campaignId):null;
   const brandKey=s.brandId??ctx?.brand?.brandId??'org';
   const voice=await GovernedProfileService.approvedIn(tx,org,'BRAND_VOICE',brandKey);
   const banned=bannedPhrasesFrom(ctx?.brand?.rules??[],((voice?.content as {bannedWords?:unknown}|undefined)?.bannedWords as string[]|undefined)??[]);
   // Part XV (E13/WF96): regulated wording checks come from the approved company context's industry packs.
   const company=await GovernedProfileService.approvedIn(tx,org,'MARKETING_CONTEXT','org');
   const industries=((company?.content as {industries?:unknown}|undefined)?.industries as string[]|undefined)??[];
   const regulatedTopics=INDUSTRY_PACKS.filter(p=>industries.includes(p.id)).flatMap(p=>p.sensitiveClaimTopics.map(topic=>({topic,industry:p.label,reviewer:p.claimsReviewerRole,regulated:p.claimsReview==='REGULATED'})));
   return{...s,ctx,banned,regulatedTopics};
  });
  const comments=deterministicReview(loaded.subject,{budgetCapMinor:loaded.ctx?.strategy?.budgetCapMinor??null,currency:loaded.ctx?.strategy?.currency??null,
   approvedClaims:loaded.ctx?.approvedClaims??[],bannedPhrases:loaded.banned,strategyApproved:loaded.ctx?.strategyApproved??false,
   campaignSelected:!!loaded.ctx,today:new Date().toISOString().slice(0,10),regulatedTopics:loaded.regulatedTopics});
  if(!realModel())return{comments,source:'RULES' as const,requestId:null};
  const requestId='copilot-review:'+randomUUID();
  try{
   const r=await this.models.complete(requestId,{organizationId:org,correlationId:requestId,agentId:AGENT,purpose:'INTERNAL_MARKETING_DRAFT',
    input:buildCritiquePrompt(loaded.subject,loaded.ctx?contextPromptBlock(loaded.ctx):'',comments),maxOutputTokens:800,timeoutMs:25000,estimatedCostMicros:150000});
   if(r.text.startsWith('[SYNTHETIC'))return{comments,source:'RULES' as const,requestId};
   return{comments:[...comments,...parseCritique(r.text,loaded.subject)],source:'AI_MODEL' as const,requestId};
  }catch(e){
   this.log.warn('co-pilot critique failed: '+(e instanceof Error?e.message.slice(0,200):'unknown'));
   return{comments,source:'RULES' as const,requestId:null};
  }
 }

 /** Stand-alone review of an object; the result is recorded (and appended to a conversation when one is given). */
 async review(identity:VerifiedIdentity,body:unknown){
  need(identity,'agents:view');
  const b=obj(body,['objectType','objectId','conversationId']);
  if(!(COPILOT_OBJECT_TYPES as readonly string[]).includes(b.objectType as string))throw new BadRequestException('objectType: one of '+COPILOT_OBJECT_TYPES.join(', '));
  const target={objectType:b.objectType as CopilotObjectType,objectId:id(b.objectId,'objectId')};
  const org=identity.organizationId;
  if(b.conversationId!==undefined)await withMarketingTenant(this.db,org,async tx=>{await this.rateLimit(tx,identity);await this.own(tx,identity,b.conversationId);});
  const r=await this.runReview(identity,target,null,null);
  return withMarketingTenant(this.db,org,async tx=>{
   let messageId:string|null=null;
   if(b.conversationId!==undefined){
    const c=await this.own(tx,identity,b.conversationId);
    const m=await tx.copilotMessage.create({data:{organizationId:org,conversationId:c.id,userId:identity.userId,role:'ASSISTANT',skill:'REVIEW',source:r.source,
     content:reviewSummary(r.comments),modelRequestId:r.requestId,payload:json({comments:r.comments,target,...offline})}});
    await tx.copilotConversation.update({where:{organizationId_id:{organizationId:org,id:c.id}},data:{version:{increment:1}}});
    messageId=m.id;
   }
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:'COPILOT_REVIEW_RUN',objectType:'CopilotReview',
    objectId:target.objectId,correlationId:randomUUID(),after:json({target,messageId,source:r.source,blockers:r.comments.filter(c=>c.severity==='BLOCKER').length,total:r.comments.length})}});
   return{target,comments:r.comments,source:r.source,messageId,label:r.source==='RULES'?'Rule-based review'+(realModel()?'':' — '+GUIDED_LABEL):'Rules plus AI critique (advisory)',advisoryOnly:true as const,...offline};
  });
 }

 /** Saves a draft from an assistant message into its owning workspace, as a draft only. */
 async saveDraft(identity:VerifiedIdentity,conversationId:unknown,body:unknown){
  need(identity,'agents:run');
  const b=obj(body,['messageId','brandId','serviceId']),org=identity.organizationId;
  // Part XV (WF96): one transaction. The owner service's own transaction joins this one, so the owner's
  // draft, its audit, and the co-pilot record and audit commit or fail together.
  return withMarketingTenant(this.db,org,async outer=>{
   const db=joinTransaction(outer);
   const strategies=new CampaignStrategyService(db,new GovernedProfileService(db)),motion=new MotionStudioService(db);
    const {c,draft}=await withMarketingTenant(db,org,async tx=>{
     const c=await this.own(tx,identity,conversationId);
     const m=await tx.copilotMessage.findFirst({where:{organizationId:org,conversationId:c.id,id:id(b.messageId,'messageId'),role:'ASSISTANT'}});
     const draft=(m?.payload as {draft?:CopilotDraft|null}|null)?.draft;
     if(!m||!draft)throw new NotFoundException('No draft on that message');
     return{c,draft};
    });
    let saved:{objectType:string;id:string;owner:string};
    if(draft.kind==='STRATEGY'){
     if(!c.campaignId)throw new BadRequestException('Open the co-pilot on a campaign to save a strategy');
     const campaignId=c.campaignId;
     const {latest,cap}=await withMarketingTenant(db,org,async tx=>{
      await this.campaignInScope(tx,identity,campaignId);
      const ctx=await loadApprovedCampaignContext(tx,identity,campaignId);
      const p=await tx.governedProfile.findFirst({where:{organizationId:org,kind:'CAMPAIGN_STRATEGY',scopeKey:campaignId},orderBy:{version:'desc'},select:{version:true}});
      return{latest:p?.version??0,cap:ctx.strategy?.budgetCapMinor??null};
     });
     const r=await strategies.save(identity,campaignId,{strategy:toCampaignStrategy(draft,cap),expectedVersion:latest});
     saved={objectType:'CAMPAIGN_STRATEGY',id:(r as {id:string}).id,owner:'E06 campaign strategy (draft)'};
    }else if(draft.kind==='STORYBOARD'){
     let brandId=b.brandId===undefined?null:id(b.brandId,'brandId');
     if(!brandId&&c.campaignId){const campaignId=c.campaignId;brandId=(await withMarketingTenant(db,org,tx=>this.campaignInScope(tx,identity,campaignId))).brandId;}
     if(!brandId)throw new BadRequestException('brandId is required to save a storyboard');
     const r=await motion.saveProject(identity,{expectedVersion:0,brandId,storyboard:toMotionStoryboard(draft)});
     saved={objectType:'MotionProject',id:r.id,owner:'M1 motion storyboard (draft)'};
    }else if(draft.kind==='COPY'){
     if(!c.campaignId)throw new BadRequestException('Open the co-pilot on a campaign to save copy');
     const r=await new ContentLifecycleOperations(db,this.compliance).saveCopy(identity,{campaignId:c.campaignId,channel:draft.channel,
      content:{headline:draft.headline,body:draft.body,cta:draft.cta},expectedVersion:0});
     saved={objectType:'CopyVariant',id:r.id,owner:'Copy variant (draft)'};
    }else{
     const serviceId=id(b.serviceId,'serviceId');
     const required=await withMarketingTenant(db,org,async tx=>{
      const s=await tx.workServiceCatalog.findFirst({where:{organizationId:org,id:serviceId,enabled:true},select:{requiredFields:true}});
      if(!s)throw new NotFoundException('Service not found');
      return s.requiredFields as string[];
     });
     const {details,missing}=toBriefDetails(draft,required);
     if(missing.length)throw new BadRequestException('The brief is missing what this service needs: '+missing.join(', '));
     const r=await new X1WorkOperations(db).request(identity,{serviceId,title:draft.title.slice(0,160),details});
     saved={objectType:'MarketingWorkRequest',id:r.id,owner:'Work request brief (new, not triaged)'};
    }
    return withMarketingTenant(db,org,async tx=>{
     const m=await tx.copilotMessage.create({data:{organizationId:org,conversationId:c.id,userId:identity.userId,role:'SYSTEM',skill:c.skill,source:'SYSTEM',
      content:'Saved as draft: '+saved.owner+' '+saved.id+'. Nothing was submitted, approved or published.',payload:json({saved,...offline})}});
     await tx.copilotConversation.update({where:{organizationId_id:{organizationId:org,id:c.id}},data:{version:{increment:1}}});
     await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:'COPILOT_DRAFT_SAVED',objectType:'CopilotConversation',
      objectId:c.id,correlationId:c.id,after:json({saved,draftKind:draft.kind,messageId:m.id})}});
     return{saved,message:m,submitted:false as const,...offline};
    });
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
 }
}

/** A database handle whose nested $transaction calls run inside the given transaction (tenant already set). */
function joinTransaction(tx:Prisma.TransactionClient):PrismaService{
 const bound:unknown=new Proxy(tx as object,{get(t,k){
  if(k==='$transaction')return(work:unknown)=>typeof work==='function'?(work as (c:unknown)=>unknown)(bound):Promise.all(work as Promise<unknown>[]);
  return Reflect.get(t,k);}});
 return bound as PrismaService;
}

function turnPrefill(skill:CopilotSkill|null,ctx:ApprovedCampaignContext|null){
 return !skill||skill==='REVIEW'?{}:prefillFromContext(skill,ctx);
}
export function reviewSummary(comments:readonly ReviewComment[]){
 if(!comments.length)return'No problems found by the checks. A human reviewer still decides.';
 const b=comments.filter(c=>c.severity==='BLOCKER').length,w=comments.filter(c=>c.severity==='WARNING').length;
 return comments.length+' comment(s): '+b+' blocker(s), '+w+' warning(s). '+comments.slice(0,3).map(c=>c.field+': '+c.message).join(' ');
}
