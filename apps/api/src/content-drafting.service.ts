import {brandWhere,requireBrand} from './brand-access.js';
import {MarketingLearningService} from './marketing-learning.service.js';
import {requestConfiguredGate} from './configured-approval-gates.js';
import {BadRequestException,ConflictException,ForbiddenException,Injectable,Logger,NotFoundException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {searchObservances,type ObservanceOccurrence} from '@medsol/contracts';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {GovernedModelService} from './governed-model.service.js';
import {ModelBudgetService} from './model-budget.service.js';
import {holdsFine,resolveEffectivePermissions} from './effective-permissions.js';
import {CHANNELS,buildDraftPrompt,evaluateDraft,momentTimeline,parseModelDraft,templateDraft,validateDraftInput,
 type Channel,type DraftContent,type DraftInput,type DraftKind,type PlanContent,type QualityFlag,type SocialContent} from './marketing-drafting.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {GovernedProfileService} from './k6-profiles.service.js';
import {contextBriefForAgents,scoreVoice,type MarketingContext,type VoiceProfile} from './k6-context.js';
import {createGovernedApproval} from './approval.service.js';
import {voiceEditScopeDigest} from './y5-intelligence-domain.js';
// Close-out Z6
import {assertStrategyApproved,loadApprovedCampaignContext,type ApprovedCampaignContext} from './campaign-context.js';
import {draftBrandId,sameBrandDraftPin,type BrandDraftPin} from './brand-draft-policy.js';

/**
 * K3 content drafting owner. Uses the canonical GovernedModelService (budget
 * reservation + settlement) when a provider is configured; otherwise produces
 * a clearly labelled deterministic template draft. Drafts are internal only:
 * they never publish, send or approve anything.
 */
type Source='AI_MODEL'|'SIMULATED_MODEL'|'TEMPLATE';
const CONTENT_AGENT='MKT-CONT-001';
const MAX_MODEL_CALLS=5;
export type AiMode='disabled'|'simulation'|'openai'|'anthropic'|'gemini';
export function aiMode():AiMode{
 const p=process.env.MARKETING_MODEL_PROVIDER??'disabled';
 return (['disabled','simulation','openai','anthropic','gemini'] as const).includes(p as AiMode)?p as AiMode:'disabled';
}
const reserveMicros=()=>{const n=Number(process.env.MARKETING_DRAFT_RESERVE_MICROS??200000);return Number.isSafeInteger(n)&&n>0&&n<=5_000_000?n:200000;};
const safeReason=(e:unknown)=>{
 const m=e instanceof Error?e.message:'';
 if(/budget exceeded/i.test(m))return 'AI budget for this month is used up.';
 if(/spending is disabled/i.test(m))return 'No AI budget is set for your organization.';
 if(/timed out/i.test(m))return 'The AI provider timed out.';
 return 'The AI provider did not return a usable draft.';
};

// Close-out Z6: Brand Master and the approved brand-specific voice remain the policy owners.
async function brandScope(tx:Prisma.TransactionClient,identity:VerifiedIdentity,permission:'agents:view'|'agents:run'){
 const access=await resolveEffectivePermissions(tx,identity);
 if(!access.permissions.includes(permission))throw new ForbiddenException('Marketing permission denied: '+permission);
 return access.brandScope;
}

async function requireDraftBrand(tx:Prisma.TransactionClient,identity:VerifiedIdentity,brandId:string,
 permission:'agents:view'|'agents:run',active=false,
){
 const scope=await brandScope(tx,identity,permission);
 if(scope!=='ALL'&&!scope.includes(brandId))throw new NotFoundException('Drafting brand not found');
 const brand=await tx.brand.findFirst({where:{organizationId:identity.organizationId,id:brandId,...(active?{status:'ACTIVE'}:{})}});
 if(!brand)throw new NotFoundException('Drafting brand not found');
 return brand;
}

async function currentBrandPolicy(tx:Prisma.TransactionClient,identity:VerifiedIdentity,brandId:string){
 const brand=await requireDraftBrand(tx,identity,brandId,'agents:run',true);
 const org=identity.organizationId;
 const voice=await GovernedProfileService.approvedIn(tx,org,'BRAND_VOICE',brandId);
 const master=await tx.brandMasterRevision.findFirst({where:{organizationId:org,status:'APPROVED'},orderBy:{version:'desc'}});
 if(!voice||!master)throw new ConflictException('Approve the Brand Master and this brand’s voice before drafting');
 const pin:BrandDraftPin={
  brandName:brand.name,masterVersion:master.version,voiceVersion:voice.version,voiceProfileId:voice.id,
 };
 return {pin,voice:voice.content as VoiceProfile};
}

function applyVoiceFlags(content:DraftContent,profile:VoiceProfile,version:number,flags:QualityFlag[]){
 const strings:string[]=[];
 const skip=new Set(['id','startDate','endDate','date','sensitivity','dateCertainty','channel']);
 function walk(value:unknown,key=''){
  if(typeof value==='string'){
   if(!skip.has(key))strings.push(value);
  }else if(Array.isArray(value)){
   value.forEach(item=>walk(item,key));
  }else if(value&&typeof value==='object'){
   for(const [name,item] of Object.entries(value))walk(item,name);
  }
 }
 walk(content);
 const score=scoreVoice(strings.join('\n'),profile);
 const band=score.band.replace('_',' ').toLowerCase();
 flags.push({
  code:'VOICE_SCORE',severity:score.band==='OFF_VOICE'?'WARNING':'INFO',
  message:'Brand voice score '+score.score+'/100 ('+band+', heuristic, voice v'+version+').',
 });
 for(const reason of score.reasons)flags.push({code:reason.code,severity:reason.severity,message:reason.message});
}

@Injectable()
export class ContentDraftingService{
 private readonly log=new Logger('ContentDraftingService');
 constructor(private readonly db:PrismaService,private readonly models:GovernedModelService,private readonly budgets:ModelBudgetService){}

 async status(identity:VerifiedIdentity){
  const mode=aiMode();
  const org=identity.organizationId;
  const {brands,restricted}=await withMarketingTenant(this.db,org,async tx=>{
   const scope=await brandScope(tx,identity,'agents:view');
   const approvedVoices=await tx.governedProfile.findMany({where:{
    organizationId:org,kind:'BRAND_VOICE',status:'APPROVED',scopeKey:scope==='ALL'?{not:'org'}:{in:scope},
   },select:{scopeKey:true},distinct:['scopeKey'],take:200,orderBy:{scopeKey:'asc'}});
   const brands=await tx.brand.findMany({where:{organizationId:org,status:'ACTIVE',id:{in:approvedVoices.map(voice=>voice.scopeKey)}},
    select:{id:true,name:true},orderBy:[{name:'asc'},{id:'asc'}],take:200});
   return {brands,restricted:scope!=='ALL'};
  });
  const budget=restricted?null:await this.budgets.summary(org);
  return{organizationId:org,mode:restricted?'disabled':mode,brands,brandRestricted:restricted,externalEffectsAuthorized:false as const,realModel:!restricted&&(mode==='openai'||mode==='anthropic'||mode==='gemini'),
   budget:budget?.enabled?{limitUsd:Number(budget.limitMicros)/1e6,estimatedSpentUsd:Number(budget.estimatedSpentMicros)/1e6,reservedUsd:Number(budget.reservedMicros)/1e6}:null,
   label:restricted?'Brand drafts use approved templates':mode==='disabled'?'AI not connected — drafts use templates':mode==='simulation'?'Simulated AI — drafts use templates':budget?.enabled?'AI drafting on':'AI connected but no budget set — drafts use templates',
   draftsRequireHumanReview:true as const};
 }
 private moment(input:DraftInput):ObservanceOccurrence|null{
  if(!input.observanceId||!input.observanceDate)return null;
  const r=searchObservances({from:input.observanceDate,to:input.observanceDate});
  const m=r.occurrences.find(o=>o.observanceId===input.observanceId&&o.startDate===input.observanceDate);
  if(!m)throw new BadRequestException('Marketing moment not found on that date');
  return m;
 }
 /** One governed model call; returns parsed content or a reason it could not be used. */
 private async aiDraft(identity:VerifiedIdentity,input:DraftInput,moment:ObservanceOccurrence|null,correlationId:string,campaign:ApprovedCampaignContext|null=null):Promise<{content:DraftContent|null;source:Source;requestId:string|null;flag?:QualityFlag}>{
  if(aiMode()==='disabled')return{content:null,source:'TEMPLATE',requestId:null};
  const requestId='draft:'+randomUUID();
  const company=await withMarketingTenant(this.db,identity.organizationId,async tx=>{
   const ctx=await GovernedProfileService.approvedIn(tx,identity.organizationId,'MARKETING_CONTEXT','org');
   const voice=await GovernedProfileService.approvedIn(tx,identity.organizationId,'BRAND_VOICE','org');
   if(!ctx)return null;
   const v=voice?voice.content as VoiceProfile:null;
   return{version:ctx.version,brief:contextBriefForAgents(ctx.content as MarketingContext,ctx.version),
    voice:v?[v.personality,v.preferredWords.length?'Prefer: '+v.preferredWords.join(', '):'',v.bannedWords.length?'Never use: '+v.bannedWords.join(', '):''].filter(Boolean).join('. '):null};
  });
  try{
   const topic=input.brief.trim().slice(0,400);
   const context=topic.length>=3?await new MarketingLearningService(this.db).contextForAgent(identity.organizationId,CONTENT_AGENT,topic).catch(()=>null):null;
   const lessons=(context?.results??[]).filter(source=>source.sourceKey.startsWith('closeout-lesson-')).map(source=>({citation:source.citationRef,text:source.snippet}));
   const result=await this.models.complete(requestId,{organizationId:identity.organizationId,correlationId,agentId:CONTENT_AGENT,
    purpose:'INTERNAL_MARKETING_DRAFT',input:buildDraftPrompt(input,moment,company,lessons,campaign),maxOutputTokens:1200,timeoutMs:25000,estimatedCostMicros:reserveMicros()});
   if(result.text.startsWith('[SYNTHETIC'))return{content:null,source:'SIMULATED_MODEL',requestId};
   const parsed=parseModelDraft(input.kind,result.text);
   if(!parsed)return{content:null,source:'TEMPLATE',requestId,flag:{code:'MODEL_OUTPUT_UNPARSEABLE',severity:'WARNING',message:'The AI reply did not match the expected format; a template draft is shown instead.'}};
   return{content:parsed,source:'AI_MODEL',requestId};
  }catch(e){
   this.log.warn('draft model call failed: '+(e instanceof Error?e.message:e));
   return{content:null,source:'TEMPLATE',requestId:null,flag:{code:'AI_UNAVAILABLE',severity:'INFO',message:safeReason(e)+' A template draft is shown instead.'}};
  }
 }
 // Close-out Z4b: a trend preview can be prepared from a local template for fast review.
 async generate(identity:VerifiedIdentity,raw:unknown,options?:{templateOnly?:boolean;trendReviewEnd?:string}){
  if(!holdsFine(identity,'agents:run'))throw new ForbiddenException('Marketing permission denied: agents:run');
  const brandId=draftBrandId(raw);
  if(!brandId)await withMarketingTenant(this.db,identity.organizationId,async tx=>requireBrand(await brandScope(tx,identity,'agents:run'),null));
  const brand=brandId?await withMarketingTenant(this.db,identity.organizationId,tx=>currentBrandPolicy(tx,identity,brandId)):null;
  const input=validateDraftInput(raw);
  if(brand)input.brandName=brand.pin.brandName;
  const moment=this.moment(input);
  // Part XIV: a campaign draft is driven by the APPROVED strategy, brand and claims; no approved strategy, no draft.
  const campaign=input.campaignId?await loadApprovedCampaignContext(this.db,identity,input.campaignId):null;
  if(campaign)assertStrategyApproved(campaign,'AI drafting');
  const draft=async(subject:DraftInput,correlationId:string)=>{
   if(brand||options?.templateOnly)return {content:null,source:'TEMPLATE' as const,requestId:null,flag:undefined};
   return this.aiDraft(identity,subject,moment,correlationId,campaign);
  };
  const correlationId=randomUUID();
  let content:DraftContent,source:Source='TEMPLATE',requestId:string|null=null;const extra:QualityFlag[]=[];
  if(input.kind==='MOMENT_PLAN'){
   const posts:PlanContent['posts']=[];
   for(const channel of input.channels.slice(0,MAX_MODEL_CALLS)){
    const one={...input,kind:'SOCIAL_POST' as DraftKind,channel,brief:input.brief||moment!.name};
    const ai=await draft(one,correlationId);
    if(ai.flag)extra.push(ai.flag);
    if(ai.content&&ai.source==='AI_MODEL')source='AI_MODEL';else if(ai.source==='SIMULATED_MODEL'&&source==='TEMPLATE')source='SIMULATED_MODEL';
    requestId??=ai.requestId;
    posts.push({channel,...((ai.content as SocialContent|null)??templateDraft(one,moment,channel,campaign) as SocialContent)});
   }
   content={moment:{id:moment!.observanceId,name:moment!.name,startDate:moment!.startDate,endDate:moment!.endDate,sensitivity:moment!.sensitivity,dateCertainty:moment!.dateCertainty},
    guidance:moment!.guidance+(moment!.note?' '+moment!.note:''),timeline:momentTimeline(moment!,input.language),posts};
  }else{
   const ai=await draft(input,correlationId);
   if(ai.flag)extra.push(ai.flag);
   source=ai.content?'AI_MODEL':ai.source;requestId=ai.requestId;
   content=ai.content??templateDraft(input,moment,undefined,campaign);
  }
  const flags=[...extra,...evaluateDraft(input,content,moment,campaign)];
  if(source!=='AI_MODEL'){
   // Honest status: a template draft is always labelled as not AI-written.
   const message=brand?'This brand draft uses a local template and the approved voice score; it is not AI-written text.':
    source==='SIMULATED_MODEL'?'Simulated AI is configured: this is a template draft, not AI-written text.':
    options?.templateOnly?'This fast-lane draft uses a local template. It is not AI-written text.':
    'AI is not connected: this is a template draft to edit, not AI-written text.';
   flags.unshift({code:'TEMPLATE_DRAFT',severity:'INFO',message});
  }
  const title=(input.kind==='MOMENT_PLAN'?moment!.name+' content plan':('headline' in content?content.headline:'subject' in content?content.subject:'title' in content?content.title:input.brief)).slice(0,200)||'Draft';
  return withMarketingTenant(this.db,identity.organizationId,async tx=>{
   if(brand&&brandId){
    const current=await currentBrandPolicy(tx,identity,brandId);
    if(!sameBrandDraftPin(brand.pin,current.pin))throw new ConflictException('Brand policy changed during drafting; retry');
    applyVoiceFlags(content,current.voice,current.pin.voiceVersion,flags);
   }else{
    const voice=await GovernedProfileService.approvedIn(tx,identity.organizationId,'BRAND_VOICE','org');
    if(voice)applyVoiceFlags(content,voice.content as VoiceProfile,voice.version,flags);
   }
   const d=await tx.contentDraft.create({data:{
    organizationId:identity.organizationId,kind:input.kind,channel:input.channel,language:input.language,title,source,
    content:content as unknown as Prisma.InputJsonValue,qualityFlags:flags as unknown as Prisma.InputJsonValue,brief:input.brief,
    brandId,...(brand?{brandPolicyPin:brand.pin}:{}),
    observanceId:input.observanceId,observanceDate:input.observanceDate,modelRequestId:requestId,
    createdBy:identity.userId,updatedBy:identity.userId,
   }});
   await tx.auditEvent.create({data:{
    organizationId:identity.organizationId,actorType:'HUMAN',actorId:identity.userId,action:'CONTENT_DRAFT_GENERATED',
    objectType:'ContentDraft',objectId:d.id,correlationId,
    after:{kind:input.kind,source,campaignId:campaign?.campaignId??null,campaignContextMissing:campaign?.missing??null,flags:flags.map(f=>f.code),modelRequestId:requestId,brandId,brandPolicyPin:brand?.pin??null,
     ...(options?.trendReviewEnd?{trendReviewEnd:options.trendReviewEnd}:{})},
   }});
   const approvalId=input.kind==='MOMENT_PLAN'?await requestConfiguredGate(tx,{organizationId:identity.organizationId,requestedBy:identity.userId,
    objectType:'CustomMomentPlan',objectId:d.id,key:d.id+':'+d.version,context:{objectType:'CUSTOM_MOMENT',risk:'R2',...(d.channel?{channel:d.channel}:{})},
    evidence:[d.version,d.observanceId,d.observanceDate,d.content],subjectVersion:d.version}):null;
   return {...this.view(d),...(approvalId?{approvalId,approvalStatus:'PENDING' as const}:{})};
  });
 }
 private view(d:{id:string;kind:string;channel:string|null;language:string;title:string;status:string;source:string;content:unknown;qualityFlags:unknown;brief:string;
  observanceId:string|null;observanceDate:string|null;version:number;createdBy:string;updatedBy:string;createdAt:Date;updatedAt:Date;
  brandId:string|null;brandPolicyPin:unknown;
 }){
  const flags=d.qualityFlags as QualityFlag[];
  return{id:d.id,kind:d.kind,channel:d.channel,language:d.language,title:d.title,status:d.status,source:d.source,content:d.content,qualityFlags:flags,
   blockers:flags.filter(f=>f.severity==='BLOCKER').length,brief:d.brief,observanceId:d.observanceId,observanceDate:d.observanceDate,version:d.version,
   createdBy:d.createdBy,updatedBy:d.updatedBy,createdAt:d.createdAt.toISOString(),updatedAt:d.updatedAt.toISOString(),
   brandId:d.brandId,brandPolicyPin:d.brandPolicyPin,requiresHumanReview:true as const,published:false as const,externalEffectsAuthorized:false as const};
 }
 async list(identity:VerifiedIdentity,query:Record<string,unknown>|undefined){
  if(!holdsFine(identity,'agents:view'))throw new ForbiddenException('Marketing permission denied: agents:view');
  const status=query?.status==='ARCHIVED'?'ARCHIVED':'DRAFT';
  const org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   const scope=await brandScope(tx,identity,'agents:view');
   const drafts=await tx.contentDraft.findMany({
    where:{organizationId:org,status,...brandWhere(scope)},
    orderBy:{updatedAt:'desc'},take:100,
   });
   return {organizationId:org,drafts:drafts.map(d=>this.view(d)),externalEffectsAuthorized:false as const};
  });
 }
 async get(identity:VerifiedIdentity,id:string){
  if(!holdsFine(identity,'agents:view'))throw new ForbiddenException('Marketing permission denied: agents:view');
  if(!/^[A-Za-z0-9_-]{1,128}$/.test(id))throw new BadRequestException('Invalid draft');
  return withMarketingTenant(this.db,identity.organizationId,async tx=>{
   const d=await tx.contentDraft.findFirst({where:{organizationId:identity.organizationId,id,...brandWhere(await brandScope(tx,identity,'agents:view'))}});
   if(!d)throw new NotFoundException('Draft not found');
   if(d.brandId)await requireDraftBrand(tx,identity,d.brandId,'agents:view');
   return this.view(d);
  });
 }
 /** Saves a human edit as a new version and re-runs the quality gate. */
 async revise(identity:VerifiedIdentity,id:string,body:unknown){
  if(!holdsFine(identity,'agents:run'))throw new ForbiddenException('Marketing permission denied: agents:run');
  draftBrandId(body); // Reject a caller-supplied tenant before reading any draft.
  const b=(body??{}) as {content?:unknown;expectedVersion?:unknown;title?:unknown;revalidateBrand?:unknown};
  if(Object.hasOwn(b,'brandId'))throw new BadRequestException('Create a new draft to change its brand');
  if(b.revalidateBrand!==undefined&&typeof b.revalidateBrand!=='boolean')throw new BadRequestException('Invalid brand revalidation flag');
  if(!Number.isInteger(b.expectedVersion))throw new BadRequestException('expectedVersion required');
  if(!/^[A-Za-z0-9_-]{1,128}$/.test(id))throw new BadRequestException('Invalid draft');
  return withMarketingTenant(this.db,identity.organizationId,async tx=>{
   const d=await tx.contentDraft.findFirst({where:{organizationId:identity.organizationId,id,...brandWhere(await brandScope(tx,identity,'agents:run'))}});
   if(!d)throw new NotFoundException('Draft not found');
   const brand=d.brandId?await currentBrandPolicy(tx,identity,d.brandId):null;
   if(d.status!=='DRAFT')throw new BadRequestException('Archived drafts cannot be edited');
   if(d.version!==b.expectedVersion)throw new ConflictException('Draft changed; reload and retry');
   if(brand&&!sameBrandDraftPin(d.brandPolicyPin,brand.pin)&&b.revalidateBrand!==true)
    throw new ConflictException('Brand policy changed; revalidate and save the draft');
   const kind=d.kind as DraftKind;
   let content:DraftContent|null;
   if(kind==='MOMENT_PLAN'){
    const stored=d.content as unknown as PlanContent;
    const posts=(b.content as {posts?:unknown})?.posts;
    if(!Array.isArray(posts)||posts.length!==stored.posts.length)throw new BadRequestException('Plan posts must match the plan channels');
    const parsed=posts.map((p,i)=>{const c=parseModelDraft('SOCIAL_POST',JSON.stringify(p));return c?{channel:stored.posts[i]!.channel,...(c as SocialContent)}:null;});
    if(parsed.some(p=>!p))throw new BadRequestException('Each post needs headline, body, cta and hashtags');
    content={...stored,posts:parsed as PlanContent['posts']};
   }else content=parseModelDraft(kind,JSON.stringify(b.content??null));
   if(!content)throw new BadRequestException('Content does not match the '+kind+' format');
   const input=validateDraftInput({kind,channel:kind==='MOMENT_PLAN'?undefined:d.channel??undefined,language:d.language,brief:d.brief,
    observanceId:d.observanceId??undefined,observanceDate:d.observanceDate??undefined,channels:kind==='MOMENT_PLAN'?(content as PlanContent).posts.map(p=>p.channel):undefined});
   const flags=evaluateDraft(input,content,this.moment(input));
   if(brand)applyVoiceFlags(content,brand.voice,brand.pin.voiceVersion,flags);
   const title=typeof b.title==='string'&&b.title.trim().length>0&&b.title.length<=200?b.title.trim():d.title;
   const revisedContent=content as unknown as Prisma.InputJsonObject;
   const [saved]=await tx.contentDraft.updateManyAndReturn({
    where:{id,organizationId:identity.organizationId,status:'DRAFT',version:d.version},
    data:{
     content:revisedContent,qualityFlags:flags as unknown as Prisma.InputJsonValue,title,version:{increment:1},
     updatedBy:identity.userId,...(brand?{brandPolicyPin:brand.pin}:{}),
    }
   });
   if(!saved)throw new ConflictException('Draft changed; reload and retry');
   const correlationId=randomUUID();
   await tx.auditEvent.create({data:{organizationId:identity.organizationId,actorType:'HUMAN',actorId:identity.userId,action:'CONTENT_DRAFT_REVISED',
    objectType:'ContentDraft',objectId:id,correlationId,before:{version:d.version,brandPolicyPin:d.brandPolicyPin},
    after:{version:saved.version,flags:flags.map(f=>f.code),brandPolicyPin:brand?.pin??null}}});
   if(d.source==='AI_MODEL'&&!isDeepStrictEqual(d.content,revisedContent)){
    const evidence=await tx.voiceEditEvidence.create({data:{
     organizationId:identity.organizationId,draftId:id,draftVersion:saved.version,brandId:d.brandId,
     beforeContent:d.content as Prisma.InputJsonObject,afterContent:revisedContent,createdBy:identity.userId,status:'IN_REVIEW'
    }});
    const approval=await createGovernedApproval(tx,{
     organizationId:identity.organizationId,objectType:'VoiceEditEvidence',objectId:evidence.id,requestedBy:identity.userId,
     requiredAuthority:'BRAND_OWNER',riskLevel:'R2',
     scopeDigest:voiceEditScopeDigest(evidence,evidence.version),scope:{version:evidence.version}
    });
    await tx.voiceEditEvidence.update({where:{id:evidence.id},data:{approvalId:approval.id}});
    await tx.auditEvent.create({data:{
     organizationId:identity.organizationId,actorType:'HUMAN',actorId:identity.userId,action:'CONTENT_DRAFT_VOICE_EDIT_CAPTURED',
     objectType:'VoiceEditEvidence',objectId:evidence.id,correlationId,
     after:{draftId:id,draftVersion:saved.version,status:evidence.status,approvalId:approval.id}
    }});
   }
   const approvalId=saved.kind==='MOMENT_PLAN'?await requestConfiguredGate(tx,{organizationId:identity.organizationId,requestedBy:identity.userId,
    objectType:'CustomMomentPlan',objectId:saved.id,key:saved.id+':'+saved.version,context:{objectType:'CUSTOM_MOMENT',risk:'R2',...(saved.channel?{channel:saved.channel}:{})},
    evidence:[saved.version,saved.observanceId,saved.observanceDate,saved.content],subjectVersion:saved.version}):null;
   return {...this.view(saved),...(approvalId?{approvalId,approvalStatus:'PENDING' as const}:{})};
  });
 }
 async archive(identity:VerifiedIdentity,id:string){
  if(!holdsFine(identity,'agents:run'))throw new ForbiddenException('Marketing permission denied: agents:run');
  if(!/^[A-Za-z0-9_-]{1,128}$/.test(id))throw new BadRequestException('Invalid draft');
  return withMarketingTenant(this.db,identity.organizationId,async tx=>{
   const d=await tx.contentDraft.findFirst({where:{organizationId:identity.organizationId,id,...brandWhere(await brandScope(tx,identity,'agents:run'))}});
   if(!d)throw new NotFoundException('Draft not found');
   if(d.brandId)await requireDraftBrand(tx,identity,d.brandId,'agents:run');
   if(d.status==='ARCHIVED')return{id,status:'ARCHIVED',replay:true};
   await tx.contentDraft.update({where:{id},data:{status:'ARCHIVED',version:{increment:1},updatedBy:identity.userId}});
   await tx.auditEvent.create({data:{organizationId:identity.organizationId,actorType:'HUMAN',actorId:identity.userId,action:'CONTENT_DRAFT_ARCHIVED',
    objectType:'ContentDraft',objectId:id,correlationId:randomUUID(),before:{status:'DRAFT'},after:{status:'ARCHIVED'}}});
   return{id,status:'ARCHIVED',replay:false};
  });
 }
}
export {CHANNELS};
export type {Channel};
