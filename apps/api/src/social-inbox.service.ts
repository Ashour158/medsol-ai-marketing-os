// Blueprint: WF93
import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException} from '@nestjs/common';
import {Prisma,type SocialInboxThread,type SocialInboxMessage,type SocialReplyTemplate} from '@prisma/client';
import {createHash,randomUUID} from 'node:crypto';
import {liveConnectorDecision} from '@medsol/contracts';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {effectiveSettingsInTransaction} from './settings.service.js';
import {authorize} from './x1-work-planning-domain.js';
import {createGovernedApproval,decideGovernedApproval} from './approval.service.js';
import {classifyBuyerIntent,type BuyerTag} from './social-inbox-classifier.js';
import {readMetaInbox} from './connectors/inbox-meta.js';
import {readTikTokComments} from './connectors/inbox-tiktok.js';
import {sendMetaReply,type ReplyOutcome} from './connectors/inbox-reply-meta.js';
import type {InboxItem} from './connectors/inbox-common.js';
import type {HttpTransport} from './connectors/live-connector-transport.js';

/**
 * WF93 unified social inbox (E17 listening, E18 community, E09 commercial opportunity).
 * - Ingestion is read-only through inbox.meta / inbox.tiktok; when the gate blocks, a clearly
 *   labelled SIMULATION feed is ingested instead (no network).
 * - Buyer-intent tags are advisory (deterministic classifier) and a person may override them.
 * - Replies: a person sends. Auto-send happens ONLY for an independently approved template with
 *   autoSend=true AND the company setting `inbox.autoReplyTemplates` === true (default off).
 * - Lead links appear only through approved templates via `{{leadLink}}` and leadLinkFor(threadId).
 * - Retention: `inbox.retentionDays` setting if present, else 90 days; expired rows are purged on sync.
 */
export const INBOX_DEFAULT_RETENTION_DAYS=90;
export const AUTO_REPLY_SETTING='inbox.autoReplyTemplates';
export const LEAD_LINK_TOKEN='{{leadLink}}';
export const LEAD_LINK_PENDING='[lead link pending]';
/** WF94 seam: returns the tracking/lead link for a thread, or null until WF94 provides one. */
export type LeadLinkFor=(threadId:string)=>Promise<string|null>;
export const placeholderLeadLinkFor:LeadLinkFor=async()=>null;

type Tx=Prisma.TransactionClient;
type Settings=Readonly<Record<string,unknown>>;
const json=(v:unknown)=>v as Prisma.InputJsonValue;
const flags={externalEffectsAuthorized:false as const,advisoryTags:true as const};
const idOf=(v:unknown)=>{if(typeof v!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(v))throw new BadRequestException('Invalid id');return v;};
const exact=(raw:unknown,required:readonly string[],optional:readonly string[]=[])=>{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException('JSON object body required');
 const b=raw as Record<string,unknown>,keys=Object.keys(b);
 const bad=keys.filter(k=>!required.includes(k)&&!optional.includes(k));
 if(bad.length)throw new BadRequestException('Unexpected fields: '+bad.join(', '));
 const missing=required.filter(k=>b[k]===undefined);
 if(missing.length)throw new BadRequestException('Missing fields: '+missing.join(', '));
 return b;
};
const version=(v:unknown)=>{if(!Number.isInteger(v)||(v as number)<1)throw new BadRequestException('expectedVersion must be a positive integer');return v as number;};
const tagOf=(v:unknown):BuyerTag=>{if(v!=='BUYER_INTENT'&&v!=='GENERAL')throw new BadRequestException('tag: BUYER_INTENT or GENERAL');return v;};
const digest=(v:unknown)=>'sha256:'+createHash('sha256').update(JSON.stringify(v)).digest('hex');
export const retentionDays=(s:Settings)=>{const v=s['inbox.retentionDays'];return Number.isInteger(v)&&(v as number)>=1&&(v as number)<=3650?v as number:INBOX_DEFAULT_RETENTION_DAYS;};
export const autoReplyEnabled=(s:Settings)=>s[AUTO_REPLY_SETTING]===true;
const hasLink=(t:string)=>/https?:\/\/|www\.|\{\{\s*leadLink\s*\}\}/i.test(t);

/** Deterministic SIMULATION feed used when the read connector is blocked. Synthetic handles only. */
export function simulationFeed(source:'meta'|'tiktok',now:Date):InboxItem[]{
 const at=(m:number)=>new Date(now.getTime()-m*60000).toISOString();
 const meta:InboxItem[]=[
  {channel:'INSTAGRAM',kind:'COMMENT',providerThreadId:'sim-ig-c1',providerMessageId:'sim-ig-c1',authorHandle:'sim.visitor.1',text:'How much is the whitening session?',sentAt:at(50)},
  {channel:'INSTAGRAM',kind:'DM',providerThreadId:'sim-ig-d1',providerMessageId:'sim-ig-d1-m1',authorHandle:'sim.visitor.2',text:'بكم الجلسة؟ وهل يوجد موعد متاح هذا الأسبوع؟',sentAt:at(40)},
  {channel:'FACEBOOK',kind:'COMMENT',providerThreadId:'sim-fb-c1',providerMessageId:'sim-fb-c1',authorHandle:'Sim Visitor 3',text:'Lovely photos, thank you!',sentAt:at(30)},
  {channel:'FACEBOOK',kind:'DM',providerThreadId:'sim-fb-d1',providerMessageId:'sim-fb-d1-m1',authorHandle:'Sim Visitor 4',text:'Can I book an appointment for Saturday?',sentAt:at(20)}
 ];
 const tiktok:InboxItem[]=[
  {channel:'TIKTOK',kind:'COMMENT',providerThreadId:'sim-tt-c1',providerMessageId:'sim-tt-c1',authorHandle:'sim_viewer_5',text:'is this available in Riyadh? price?',sentAt:at(15)},
  {channel:'TIKTOK',kind:'COMMENT',providerThreadId:'sim-tt-c2',providerMessageId:'sim-tt-c2',authorHandle:'sim_viewer_6',text:'رائع 👏',sentAt:at(10)}
 ];
 return source==='meta'?meta:tiktok;
}

/** Template-based reply suggestion (no model call). Advisory; a person reviews and sends. */
export function suggestReply(tag:BuyerTag,templates:readonly Pick<SocialReplyTemplate,'id'|'body'|'intent'|'status'>[],arabic:boolean){
 const t=templates.find(x=>x.status==='APPROVED'&&x.intent===tag);
 if(t)return{text:t.body,templateId:t.id,source:'APPROVED_TEMPLATE' as const,advisory:true as const};
 const text=tag==='BUYER_INTENT'
  ?(arabic?'شكرًا لتواصلك! يسعدنا مساعدتك، سنرسل لك التفاصيل في رسالة خاصة.':'Thanks for reaching out! We would be glad to help and will send you the details in a private message.')
  :(arabic?'شكرًا لك على تعليقك!':'Thank you for your comment!');
 return{text,templateId:null,source:'BUILT_IN_SUGGESTION' as const,advisory:true as const};
}
const isArabic=(t:string)=>/[؀-ۿ]/.test(t);

export interface InboxRuntime{env?:Readonly<Record<string,string|undefined>>;transport?:HttpTransport;now?:()=>Date;leadLinkFor?:LeadLinkFor}

@Injectable()
export class SocialInboxService{
 /** Overridable for tests; production uses process env, real fetch (only when the gate allows) and the WF94 placeholder. */
 runtime:InboxRuntime={};
 constructor(private readonly db:PrismaService){}
 private env(){return this.runtime.env??process.env;}
 private now(){return this.runtime.now?.()??new Date();}
 private ctx(settings:Settings){return{companySettings:settings,env:this.env(),...(this.runtime.transport?{transport:this.runtime.transport}:{})};}
 private settings(identity:VerifiedIdentity,permission:string){
  return withMarketingTenant(this.db,identity.organizationId,async tx=>{await authorize(tx,identity,permission);return effectiveSettingsInTransaction(tx,identity.organizationId) as Promise<Settings>;});
 }

 async list(identity:VerifiedIdentity){
  const org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,identity,'social:view');
   const settings=await effectiveSettingsInTransaction(tx,org) as Settings;
   const [threads,templates]=await Promise.all([
    tx.socialInboxThread.findMany({where:{organizationId:org},orderBy:{lastMessageAt:'desc'},take:100,include:{messages:{orderBy:{sentAt:'asc'},take:50}}}),
    tx.socialReplyTemplate.findMany({where:{organizationId:org,status:{not:'RETIRED'}},orderBy:{updatedAt:'desc'},take:100})
   ]);
   const env=this.env();
   return{organizationId:org,
    threads:threads.map(t=>this.view(t,t.messages,templates)),
    templates:templates.map(t=>({...this.templateView(t)})),
    autoReplyTemplatesEnabled:autoReplyEnabled(settings),retentionDays:retentionDays(settings),
    connectors:['inbox.meta','inbox.tiktok','reply.meta'].map(id=>({id,allowed:liveConnectorDecision(id,env,settings).allowed})),
    ...flags};
  });
 }
 private view(t:SocialInboxThread,messages:SocialInboxMessage[],templates:SocialReplyTemplate[]){
  const lastIn=[...messages].reverse().find(m=>m.direction==='INBOUND');
  return{id:t.id,channel:t.channel,kind:t.kind,authorHandle:t.authorHandle,lastMessageAt:t.lastMessageAt.toISOString(),
   buyerTag:t.buyerTag,buyerTagSource:t.buyerTagSource,buyerSignals:t.buyerSignals,leadCandidate:t.leadCandidate,simulated:t.simulated,version:t.version,
   messages:messages.map(m=>({id:m.id,direction:m.direction,authorHandle:m.authorHandle,text:m.text,sentAt:m.sentAt.toISOString(),sendMode:m.sendMode,sendOutcome:m.sendOutcome,templateId:m.templateId})),
   suggestedReply:suggestReply(t.buyerTag as BuyerTag,templates,isArabic(lastIn?.text??''))};
 }
 private templateView(t:SocialReplyTemplate){
  return{id:t.id,name:t.name,body:t.body,intent:t.intent,autoSend:t.autoSend,status:t.status,approvalId:t.approvalId,createdBy:t.createdBy,version:t.version,
   includesLeadLink:t.body.includes(LEAD_LINK_TOKEN),updatedAt:t.updatedAt.toISOString()};
 }

 /** Reads the provider (if allowed) or the SIMULATION feed, then upserts idempotently per tenant. */
 async sync(identity:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['source'],['pageId','instagramAccountId','businessId','videoIds']);
  if(b.source!=='meta'&&b.source!=='tiktok')throw new BadRequestException('source: meta or tiktok');
  const source=b.source,settings=await this.settings(identity,'social:schedule');
  const connectorId=source==='meta'?'inbox.meta':'inbox.tiktok';
  const live=liveConnectorDecision(connectorId,this.env(),settings).allowed;
  let items:InboxItem[];
  if(live){
   const opts={ctx:this.ctx(settings)};
   if(source==='meta'){
    if(typeof b.pageId!=='string')throw new BadRequestException('pageId is required for a live Meta inbox read');
    items=await readMetaInbox(b.pageId,typeof b.instagramAccountId==='string'?b.instagramAccountId:null,opts);
   }else{
    if(typeof b.businessId!=='string'||!Array.isArray(b.videoIds)||b.videoIds.some(v=>typeof v!=='string'))throw new BadRequestException('businessId and videoIds are required for a live TikTok read');
    items=await readTikTokComments(b.businessId,b.videoIds as string[],opts);
   }
  }else items=simulationFeed(source,this.now());
  const result=await this.ingest(identity,items,!live,connectorId);
  for(const a of result.autoSend)await this.dispatch(identity,a.threadId,a.templateId,'AUTO_TEMPLATE');
  return{...result,autoSend:result.autoSend.length,mode:live?'LIVE_READ':'SIMULATION',...flags};
 }

 async ingest(identity:VerifiedIdentity,items:readonly InboxItem[],simulated:boolean,connectorId:string){
  const org=identity.organizationId,now=this.now();
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,identity,'social:schedule');
   const settings=await effectiveSettingsInTransaction(tx,org) as Settings;
   const retainUntil=new Date(now.getTime()+retentionDays(settings)*86400000);
   const purged=await tx.socialInboxThread.deleteMany({where:{organizationId:org,retainUntil:{lt:now}}});
   await tx.socialInboxMessage.deleteMany({where:{organizationId:org,retainUntil:{lt:now}}});
   const groups=new Map<string,InboxItem[]>();
   for(const i of items)groups.set(i.channel+'\u0000'+i.providerThreadId,[...(groups.get(i.channel+'\u0000'+i.providerThreadId)??[]),i]);
   let created=0,newLeads=0;const autoSend:{threadId:string;templateId:string}[]=[];
   const autoTemplates=autoReplyEnabled(settings)?await tx.socialReplyTemplate.findMany({where:{organizationId:org,status:'APPROVED',autoSend:true}}):[];
   for(const group of groups.values()){
    const first=group[0]!,last=group.reduce((a,b)=>a.sentAt>b.sentAt?a:b);
    const thread=await tx.socialInboxThread.upsert({
     where:{organizationId_channel_providerThreadId:{organizationId:org,channel:first.channel,providerThreadId:first.providerThreadId}},
     create:{organizationId:org,channel:first.channel,kind:first.kind,providerThreadId:first.providerThreadId,authorHandle:first.authorHandle,lastMessageAt:new Date(last.sentAt),simulated,retainUntil},
     update:{retainUntil}});
    const existing=new Set((await tx.socialInboxMessage.findMany({where:{organizationId:org,threadId:thread.id,providerMessageId:{in:group.map(g=>g.providerMessageId)}},select:{providerMessageId:true}})).map(m=>m.providerMessageId));
    const fresh=group.filter(g=>!existing.has(g.providerMessageId));
    if(!fresh.length)continue;
    const inserted=await tx.socialInboxMessage.createMany({skipDuplicates:true,data:fresh.map(g=>({organizationId:org,threadId:thread.id,providerMessageId:g.providerMessageId,
     direction:'INBOUND',authorHandle:g.authorHandle,text:g.text,sentAt:new Date(g.sentAt),retainUntil}))});
    created+=inserted.count;
    const c=classifyBuyerIntent(fresh.map(g=>g.text).join('\n'));
    const tag=thread.buyerTagSource==='HUMAN'?thread.buyerTag as BuyerTag:(thread.buyerTag==='BUYER_INTENT'?'BUYER_INTENT':c.tag);
    const becomesLead=tag==='BUYER_INTENT'&&!thread.leadCandidate;
    await tx.socialInboxThread.update({where:{id:thread.id},data:{
     lastMessageAt:new Date(Math.max(thread.lastMessageAt.getTime(),new Date(last.sentAt).getTime())),
     ...(thread.buyerTagSource==='HUMAN'?{}:{buyerTag:tag,buyerSignals:[...new Set([...thread.buyerSignals,...c.signals])].sort()}),
     ...(becomesLead?{leadCandidate:true}:{}),version:{increment:1}}});
    if(becomesLead){newLeads++;await this.leadCandidate(tx,org,thread.id,thread.channel,'CLASSIFIER');}
    const auto=autoTemplates.find(t=>t.intent===tag);
    // One auto reply per thread at most; later messages wait for a person.
    if(auto&&!await tx.socialInboxMessage.findFirst({where:{organizationId:org,threadId:thread.id,sendMode:'AUTO_TEMPLATE'},select:{id:true}}))autoSend.push({threadId:thread.id,templateId:auto.id});
   }
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:'SOCIAL_INBOX_SYNCED',objectType:'SocialInbox',objectId:connectorId,
    correlationId:randomUUID(),after:json({connectorId,simulated,received:items.length,created,newLeadCandidates:newLeads,purgedThreads:purged.count,...flags})}});
   return{received:items.length,created,newLeadCandidates:newLeads,purgedThreads:purged.count,autoSend};
  });
 }
 /** E09 hand-off: MarketingLeadRecord needs an email, so a social thread becomes a lead *candidate* announced on the outbox. */
 private async leadCandidate(tx:Tx,org:string,threadId:string,channel:string,source:'CLASSIFIER'|'HUMAN'){
  await tx.outboxEvent.create({data:{organizationId:org,eventId:randomUUID(),eventType:'SocialInboxLeadCandidate',aggregateType:'SocialInboxThread',aggregateId:threadId,
   correlationId:threadId,payload:json({threadId,channel,source,advisory:true,externalEffectsAuthorized:false})}});
 }

 async tag(identity:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,['tag','expectedVersion']),tid=idOf(id),tag=tagOf(b.tag),expected=version(b.expectedVersion),org=identity.organizationId;
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,identity,'social:schedule');
   const t=await tx.socialInboxThread.findFirst({where:{organizationId:org,id:tid}});
   if(!t)throw new NotFoundException('Inbox thread not found');
   const becomesLead=tag==='BUYER_INTENT'&&!t.leadCandidate;
   const changed=await tx.socialInboxThread.updateMany({where:{organizationId:org,id:tid,version:expected},
    data:{buyerTag:tag,buyerTagSource:'HUMAN',...(becomesLead?{leadCandidate:true}:{}),version:{increment:1}}});
   if(changed.count!==1)throw new ConflictException('Thread changed since you opened it; reload');
   if(becomesLead)await this.leadCandidate(tx,org,tid,t.channel,'HUMAN');
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:'SOCIAL_INBOX_TAG_OVERRIDDEN',objectType:'SocialInboxThread',objectId:tid,
    correlationId:randomUUID(),before:json({buyerTag:t.buyerTag,source:t.buyerTagSource}),after:json({buyerTag:tag,source:'HUMAN'})}});
   return{id:tid,buyerTag:tag,buyerTagSource:'HUMAN',leadCandidate:t.leadCandidate||becomesLead,...flags};
  });
 }

 /** A person sends a reply (free text without links, or an approved template). */
 async reply(identity:VerifiedIdentity,id:unknown,raw:unknown){
  const b=exact(raw,[],['text','templateId']),tid=idOf(id);
  if((b.text===undefined)===(b.templateId===undefined))throw new BadRequestException('Provide exactly one of text or templateId');
  if(b.text!==undefined){
   if(typeof b.text!=='string'||!b.text.trim()||b.text.length>1000)throw new BadRequestException('text: 1–1000 characters');
   if(hasLink(b.text))throw new BadRequestException('Links can only be sent from an approved reply template');
  }
  return this.dispatch(identity,tid,b.templateId===undefined?null:idOf(b.templateId),'HUMAN',typeof b.text==='string'?b.text.trim():undefined);
 }
 private async dispatch(identity:VerifiedIdentity,threadId:string,templateId:string|null,mode:'HUMAN'|'AUTO_TEMPLATE',freeText?:string){
  const org=identity.organizationId;
  const prep=await withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,identity,'social:schedule');
   const settings=await effectiveSettingsInTransaction(tx,org) as Settings;
   const t=await tx.socialInboxThread.findFirst({where:{organizationId:org,id:threadId}});
   if(!t)throw new NotFoundException('Inbox thread not found');
   let body=freeText??'';
   if(templateId){
    const tpl=await tx.socialReplyTemplate.findFirst({where:{organizationId:org,id:templateId}});
    if(!tpl||tpl.status!=='APPROVED')throw new ConflictException('Only an independently approved reply template can be used');
    if(mode==='AUTO_TEMPLATE'&&(!tpl.autoSend||!autoReplyEnabled(settings)))throw new ForbiddenException('Auto-send is not switched on for this template');
    body=tpl.body;
   }
   return{t,settings,body};
  });
  const live=liveConnectorDecision('reply.meta',this.env(),prep.settings).allowed&&!prep.t.simulated&&prep.t.channel!=='TIKTOK';
  let text=prep.body,leadLinkInserted=false;
  if(text.includes(LEAD_LINK_TOKEN)){
   const link=await (this.runtime.leadLinkFor??placeholderLeadLinkFor)(threadId);
   if(!link&&live)throw new ConflictException('Lead link is not available yet (WF94); the reply was not sent');
   text=text.split(LEAD_LINK_TOKEN).join(link??LEAD_LINK_PENDING);leadLinkInserted=!!link;
  }
  const providerMessageId='out-'+randomUUID();
  const sent:{outcome:ReplyOutcome;blocks:string[]}=await sendMetaReply({channel:prep.t.channel as 'INSTAGRAM',kind:prep.t.kind as 'COMMENT',providerThreadId:prep.t.providerThreadId,
   pageId:null,recipientId:null,simulated:prep.t.simulated},text,this.ctx(prep.settings),providerMessageId);
  return withMarketingTenant(this.db,org,async tx=>{
   const m=await tx.socialInboxMessage.create({data:{organizationId:org,threadId,providerMessageId,direction:'OUTBOUND',authorHandle:'business',text,sentAt:this.now(),
    sendMode:mode,sendOutcome:sent.outcome,templateId,createdBy:identity.userId,retainUntil:prep.t.retainUntil}});
   await tx.auditEvent.create({data:{organizationId:org,actorType:mode==='HUMAN'?'HUMAN':'SYSTEM',actorId:identity.userId,action:mode==='HUMAN'?'SOCIAL_INBOX_REPLY_SENT':'SOCIAL_INBOX_AUTO_REPLY_SENT',
    objectType:'SocialInboxThread',objectId:threadId,correlationId:providerMessageId,
    after:json({messageId:m.id,templateId,outcome:sent.outcome,blocks:sent.blocks,leadLinkInserted,externalEffectsAuthorized:sent.outcome!=='SIMULATED'})}});
   return{messageId:m.id,outcome:sent.outcome,simulated:sent.outcome==='SIMULATED',blocks:sent.blocks,leadLinkInserted,
    externalEffectsAuthorized:sent.outcome!=='SIMULATED',deliveryVerified:false as const};
  });
 }

 async createTemplate(identity:VerifiedIdentity,raw:unknown){
  const b=exact(raw,['name','body','intent'],['autoSend']),org=identity.organizationId;
  if(typeof b.name!=='string'||!b.name.trim()||b.name.length>80)throw new BadRequestException('name: 1–80 characters');
  if(typeof b.body!=='string'||!b.body.trim()||b.body.length>1000)throw new BadRequestException('body: 1–1000 characters');
  if(/https?:\/\/|www\./i.test(b.body))throw new BadRequestException('Use {{leadLink}} instead of a literal link');
  if(b.autoSend!==undefined&&typeof b.autoSend!=='boolean')throw new BadRequestException('autoSend must be boolean');
  const intent=tagOf(b.intent);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,identity,'social:schedule');
   const t=await tx.socialReplyTemplate.create({data:{organizationId:org,name:b.name as string,body:(b.body as string).trim(),intent,autoSend:b.autoSend===true,createdBy:identity.userId}});
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:'SOCIAL_REPLY_TEMPLATE_CREATED',objectType:'SocialReplyTemplate',objectId:t.id,
    correlationId:t.id,after:json({name:t.name,intent,autoSend:t.autoSend})}});
   return{...this.templateView(t),...flags};
  });
 }
 /** submit (author) → independent decide (approvals:decide, maker ≠ checker) → APPROVED; retire stops any further use. */
 async templateAction(identity:VerifiedIdentity,id:unknown,action:'submit'|'decide'|'retire',raw:unknown){
  const b=action==='decide'?exact(raw,['expectedVersion','decision'],['rationale']):exact(raw,['expectedVersion']);
  const org=identity.organizationId,tid=idOf(id),expected=version(b.expectedVersion);
  return withMarketingTenant(this.db,org,async tx=>{
   await authorize(tx,identity,action==='decide'?'approvals:decide':'social:schedule');
   const t=await tx.socialReplyTemplate.findFirst({where:{organizationId:org,id:tid}});
   if(!t)throw new NotFoundException('Reply template not found');
   if(t.version!==expected)throw new ConflictException('Template changed since you opened it; reload');
   const scopeDigest=digest(['social-reply-template',t.id,t.version+(action==='submit'?1:0),t.body,t.intent,t.autoSend]);
   let data:Prisma.SocialReplyTemplateUpdateManyMutationInput,after:Record<string,unknown>;
   if(action==='submit'){
    if(t.status!=='DRAFT')throw new ConflictException('Only a draft template can be submitted');
    if(t.createdBy!==identity.userId)throw new ForbiddenException('The template author submits it for review');
    const a=await createGovernedApproval(tx,{organizationId:org,objectType:'SocialReplyTemplate',objectId:t.id,scopeDigest,requestedBy:identity.userId,
     requiredAuthority:'SOCIAL_REPLY_REVIEW',riskLevel:t.autoSend?'R2':'R1',scope:{version:t.version+1,name:t.name,body:t.body,intent:t.intent,autoSend:t.autoSend}});
    data={status:'IN_REVIEW',approvalId:a.id};after={approvalId:a.id};
   }else if(action==='decide'){
    if(t.status!=='IN_REVIEW'||!t.approvalId)throw new ConflictException('Template is not waiting for review');
    if(b.decision!=='APPROVED'&&b.decision!=='REJECTED')throw new BadRequestException('decision: APPROVED or REJECTED');
    const a=await decideGovernedApproval(tx,{organizationId:org,approvalId:t.approvalId,objectType:'SocialReplyTemplate',objectId:t.id,scopeDigest,
     deciderUserId:identity.userId,decision:b.decision,rationale:typeof b.rationale==='string'?b.rationale:''});
    data={status:a.decision==='APPROVED'?'APPROVED':a.decision==='REJECTED'?'DRAFT':'IN_REVIEW'};after={decision:a.decision};
   }else{
    if(t.status==='RETIRED')throw new ConflictException('Template is already retired');
    data={status:'RETIRED'};after={};
   }
   const changed=await tx.socialReplyTemplate.updateMany({where:{organizationId:org,id:t.id,version:expected},data:{...data,version:{increment:1}}});
   if(changed.count!==1)throw new ConflictException('Template changed concurrently');
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:'SOCIAL_REPLY_TEMPLATE_'+action.toUpperCase(),objectType:'SocialReplyTemplate',
    objectId:t.id,correlationId:t.id,before:json({status:t.status}),after:json({status:data.status,...after})}});
   return{...this.templateView(await tx.socialReplyTemplate.findFirstOrThrow({where:{organizationId:org,id:t.id}})),...flags};
  });
 }
}
