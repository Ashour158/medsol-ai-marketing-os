// Blueprint: E04/E29/WF16/WF18/WF35/S06/AG-EMAIL
import {campaignApprovalBudget,requestConfiguredGate} from './configured-approval-gates.js';
import {X6ChannelOperations} from './x6-channel-operations.js';
import {CAMPAIGN_EXECUTABLE_STATUSES} from '@medsol/domain';
import {BadRequestException,ConflictException,ForbiddenException,Injectable,NotFoundException} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import {createHash,randomUUID} from 'node:crypto';
import {PrismaService,withSerializableRetry} from './prisma.service.js';
import {hasMarketingPermission} from './marketing-permissions.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {assertSyntheticEmailScenario,simulateSyntheticEmailTransport} from './synthetic-email-transport.js';
import {parseSyntheticJourney,syntheticJourneyDigest,simulateSyntheticJourney} from './synthetic-email-journey.js';
import {normalizeSyntheticProviderFeedback,type SyntheticProviderFeedback} from './synthetic-provider-feedback.js';
import {senderDomainFixture} from './synthetic-sender-domain.js';
import {LiveEmailSender} from './connectors/email-live-send.js';
import {effectiveSettingsInTransaction} from './settings.service.js';
import {LOYALTY,normalizeLoyalty,loyaltyId,readLoyalty,buildLoyalty,loyaltyBalance} from './synthetic-loyalty.js';

/** R2H: first bounded synthetic-only Audience/Consent & Email simulation
 * authority. It stores NO actual email addresses, legal consent, send tokens,
 * mailing lists, SMTP/ESP credentials or customer-delivery receipts.
 * Never expose a live send endpoint through this service.
 */
type Tx=Prisma.TransactionClient;
type ConsentChannel='EMAIL'|'WHATSAPP'|'SMS';
const channelOf=(value:unknown):ConsentChannel=>{if(value===undefined)return 'EMAIL';if(value==='EMAIL'||value==='WHATSAPP'||value==='SMS')return value;throw new BadRequestException('Known synthetic consent channel required');};
type ConsentAction='SIMULATED_OPT_IN'|'SIMULATED_WITHDRAWAL'|'SIMULATED_COMPLAINT'|'SIMULATED_HARD_BOUNCE';
const actions=new Set<string>([
 'SIMULATED_OPT_IN','SIMULATED_WITHDRAWAL','SIMULATED_COMPLAINT','SIMULATED_HARD_BOUNCE'
]);
const permanentActions=['SIMULATED_COMPLAINT','SIMULATED_HARD_BOUNCE'];
const eligibility=(latest:string|undefined,permanent:readonly string[])=>
 permanent.includes('SIMULATED_COMPLAINT')?'COMPLAINT_SUPPRESSED':
 permanent.includes('SIMULATED_HARD_BOUNCE')?'HARD_BOUNCE_SUPPRESSED':
 latest==='SIMULATED_OPT_IN'?'SYNTHETIC_ELIGIBLE':
 latest==='SIMULATED_WITHDRAWAL'?'WITHDRAWN':'MISSING_CONSENT';
const key=(v:unknown,label:string,max=160)=>{
 if(typeof v!=='string'||v.length<12||v.length>max||
  !/^[a-zA-Z0-9_-]+$/.test(v))
  throw new BadRequestException('Invalid '+label);
 return v;
};
const refId=(v:unknown,label:string)=>{
 if(typeof v!=='string'||v.length<1||v.length>128||
  !/^[a-zA-Z0-9_-]+$/.test(v))throw new BadRequestException('Invalid '+label);
 return v;
};
const digest=(a:unknown[])=>'sha256:'+createHash('sha256')
 .update(JSON.stringify(a)).digest('hex');
const source=(a:unknown[])=>createHash('sha256')
 .update(JSON.stringify(a)).digest('hex');

@Injectable()
export class SyntheticAudienceEmailService{
 channelOperations(){return new X6ChannelOperations(this.db);}
 /** E30 live branch (default OFF: needs the E16 decision, a verified sender and a recipient/content source). */
 liveEmail=new LiveEmailSender();
 constructor(private readonly db:PrismaService){}
 private scoped<T>(organizationId:string,fn:(tx:Tx)=>Promise<T>):Promise<T>{
  refId(organizationId,'tenant');
  return withSerializableRetry(()=>this.db.$transaction(async tx=>{
   await tx.$queryRaw`SELECT set_config('app.marketing_tenant_id', ${organizationId}, true)`;
   return fn(tx);
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable}));
 }
 private async permanentSuppressions(tx:Tx,organizationId:string,contactIds:string[],channel:ConsentChannel='EMAIL'){
  const rows=await tx.marketingSyntheticConsent.groupBy({by:['contactId','action'],
   where:{organizationId,contactId:{in:contactIds},channel,action:{in:permanentActions}}});
  const result=new Map<string,string[]>();
  for(const r of rows)result.set(r.contactId,[...(result.get(r.contactId)??[]),r.action]);
  return result;
 }
 private async administrator(tx:Tx,organizationId:string,identity:VerifiedIdentity){
  if(!identity||identity.organizationId!==organizationId||
     !identity.userId||!identity.subject||
     !hasMarketingPermission(identity,'MANAGE_TENANT'))
   throw new ForbiddenException('Verified tenant audience administrator required');
  const user=await tx.user.findFirst({where:{
   organizationId,id:identity.userId,oidcSubject:identity.subject,disabledAt:null
  },select:{role:true}});
  if(!user||user.role.toUpperCase()!==identity.role.toUpperCase()||
     !['ADMIN','SUPER_ADMIN'].includes(user.role.toUpperCase()))
   throw new ForbiddenException('Active matching OIDC audience administrator required');
 }
 async createSyntheticContact(organizationId:string,identity:VerifiedIdentity,raw:unknown){
  return this.scoped(organizationId,tx=>this.createSyntheticContactIn(tx,organizationId,identity,raw));
 }
 // Close-out Y2
 async createSyntheticContactIn(tx:Tx,organizationId:string,identity:VerifiedIdentity,raw:unknown){
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||
     Object.keys(raw).some(k=>k!=='brandId'))
   throw new BadRequestException('Only brandId is accepted; never submit email or PII');
  const brandId=refId((raw as {brandId?:unknown}).brandId,'brand');
  {
   await this.administrator(tx,organizationId,identity);
   const brand=await tx.brand.findFirst({where:{
    organizationId,id:brandId,status:'ACTIVE'},select:{id:true}});
   if(!brand)throw new NotFoundException('Active tenant brand not found');
   const contactId=randomUUID(),syntheticRecipientRef='internal:synthetic-recipient/'+
    source(['medsol-r2h-synthetic-recipient-v1',organizationId,brandId,contactId]);
   await tx.marketingSyntheticContact.create({data:{id:contactId,organizationId,
    brandId,syntheticRecipientRef,createdBy:identity.userId}});
   await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',
    actorId:identity.userId,action:'SYNTHETIC_AUDIENCE_CONTACT_CREATED',
    objectType:'MarketingSyntheticContact',objectId:contactId,
    correlationId:contactId,after:{brandId,syntheticOnly:true,
     legalConsentVerified:false,externalEffectsAuthorized:false}}});
   return{contactId,brandId,syntheticRecipientRef,
    syntheticOnly:true,legalConsentVerified:false,
    externalEffectsAuthorized:false};
  }
 }
 async listSyntheticContacts(organizationId:string,identity:VerifiedIdentity,
  brandIdInput:unknown,channelInput?:unknown){
  const brandId=refId(brandIdInput,'brand'),channel=channelOf(channelInput);
  return this.scoped(organizationId,async tx=>{
   await this.administrator(tx,organizationId,identity);
   const rows=await tx.marketingSyntheticContact.findMany({where:{
    organizationId,brandId},orderBy:{createdAt:'desc'},take:100,
    include:{consentEvents:{where:{channel},orderBy:{sequence:'desc'},take:1}}});
   const permanent=await this.permanentSuppressions(tx,organizationId,rows.map(r=>r.id),channel);
   return rows.map(r=>({contactId:r.id,brandId:r.brandId,channel,
    syntheticRecipientRef:r.syntheticRecipientRef,
    latestSimulatedConsent:r.consentEvents[0]?.action??'NONE',
    effectiveSyntheticEligibility:eligibility(r.consentEvents[0]?.action,permanent.get(r.id)??[]),
    syntheticOnly:true,verifiedLegalConsent:false}));
  });
 }
 async recordSyntheticConsent(organizationId:string,identity:VerifiedIdentity,contactIdInput:unknown,raw:unknown){
  return this.scoped(organizationId,tx=>this.recordSyntheticConsentIn(tx,organizationId,identity,contactIdInput,raw));
 }
 // Close-out Y2
 async recordSyntheticConsentIn(tx:Tx,organizationId:string,identity:VerifiedIdentity,
  contactIdInput:unknown,raw:unknown){
  const contactId=refId(contactIdInput,'contact');
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||
    Object.keys(raw).some(k=>!['action','requestKey','providerFeedback','channel'].includes(k)))
   throw new BadRequestException('Synthetic consent action and key, or anonymous provider feedback only');
  const r=raw as Record<string,unknown>;
  const channel=channelOf(r.channel);
  let action:ConsentAction;
  let feedback:SyntheticProviderFeedback|undefined;
  let eventKey:unknown[];
  if(Object.prototype.hasOwnProperty.call(r,'providerFeedback')){
   if(Object.keys(r).length!==1||channel!=='EMAIL')
    throw new BadRequestException('Do not mix manual consent and provider feedback fixtures');
   try{feedback=normalizeSyntheticProviderFeedback(r.providerFeedback)}
   catch(e){throw new BadRequestException(e instanceof Error?e.message:'Invalid synthetic provider fixture')}
   action=feedback.action;
   // Bind retry identity to the fixture, not an operator-generated retry key.
   // The immutable ledger still owns all consent and suppression state.
   eventKey=['medsol-synthetic-provider-feedback-v1',organizationId,contactId,
    feedback.provider,feedback.fixtureEventId];
  }else{
   if(typeof r.action!=='string'||!actions.has(r.action))
    throw new BadRequestException('Synthetic consent action not recognized');
   action=r.action as ConsentAction;
   const requestKey=key(r.requestKey,'synthetic consent idempotency key');
   eventKey=channel==='EMAIL'?['medsol-r2h-consent-event-v1',organizationId,contactId,requestKey]:['medsol-synthetic-channel-consent-v1',organizationId,contactId,channel,requestKey];
  }
  const evidenceRef='internal:synthetic-consent/'+source(eventKey);
  const provenance=feedback?{providerFixture:feedback.provider,verifiedProviderReceipt:false as const,
   syntheticOnly:true as const}:{};
  {
   await this.administrator(tx,organizationId,identity);
   const contact=await tx.marketingSyntheticContact.findFirst({where:{
    organizationId,id:contactId}});
   if(!contact)throw new NotFoundException('Synthetic contact not in tenant');
   const prior=await tx.marketingSyntheticConsent.findFirst({where:{
    organizationId,contactId,evidenceRef
   }});
   if(prior){
    if(prior.action!==action||prior.channel!==channel)
     throw new ConflictException('Consent event key reused for a different action');
    return{contactId,channel,action,sequence:prior.sequence,replayed:true,...provenance,
     verifiedLegalConsent:false,externalEffectsAuthorized:false};
   }
   const latest=await tx.marketingSyntheticConsent.findFirst({where:{
    organizationId,contactId},orderBy:{sequence:'desc'}});
   if(action==='SIMULATED_OPT_IN'){
    const suppression=await tx.marketingSyntheticConsent.findFirst({where:{
     organizationId,contactId,channel,action:{in:permanentActions}}});
    if(suppression)throw new ConflictException('Permanent suppression is irreversible for synthetic contact');
   }
   const event=await tx.marketingSyntheticConsent.create({data:{
    id:randomUUID(),organizationId,contactId,sequence:(latest?.sequence??0)+1,
    channel,action,evidenceRef,recordedBy:identity.userId
   }});
   await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',
    actorId:identity.userId,action:'SYNTHETIC_CONSENT_EVENT_RECORDED',
    objectType:'MarketingSyntheticConsent',objectId:event.id,
    correlationId:contactId,after:{contactId,channel,action,sequence:event.sequence,...provenance,
     simulatedOnly:true,verifiedLegalConsent:false,externalEffectsAuthorized:false}}});
   return{contactId,channel,action,sequence:event.sequence,replayed:false,...provenance,
    verifiedLegalConsent:false,externalEffectsAuthorized:false};
  }
 }
 async simulateEmailJourney(organizationId:string,identity:VerifiedIdentity,
  raw:unknown){
  if(!raw||typeof raw!=='object'||Array.isArray(raw)||
     Object.keys(raw).some(k=>!['campaignId','brandId','contactIds',
      'contentDigest','requestKey','scenario','journey','senderDomainScenario'].includes(k)))
   throw new BadRequestException('Only bounded synthetic email simulation input is accepted');
  const v=raw as Record<string,unknown>;
  const campaignId=refId(v.campaignId,'campaign'),brandId=refId(v.brandId,'brand');
  const requestKey=key(v.requestKey,'email simulation idempotency key');
  let scenario;
  try{scenario=assertSyntheticEmailScenario(v.scenario??'ACCEPTED');}
  catch{throw new BadRequestException('Unknown synthetic email provider scenario');}
  let domainPreflight:ReturnType<typeof senderDomainFixture>|null=null;
  try{if(v.senderDomainScenario!==undefined)domainPreflight=senderDomainFixture(v.senderDomainScenario);}
  catch(e){throw new BadRequestException(e instanceof Error?e.message:'Invalid synthetic sender-domain scenario');}
  const domainBlocked=domainPreflight!==null&&!domainPreflight.fixtureEligible;
  let journey;
  try{journey=v.journey===undefined?null:parseSyntheticJourney(v.journey);}
  catch(e){throw new BadRequestException(e instanceof Error?e.message:'Invalid synthetic journey');}
  const journeyDigest=journey?syntheticJourneyDigest(journey):null;
  if(typeof v.contentDigest!=='string'||!/^sha256:[a-f0-9]{64}$/.test(v.contentDigest))
   throw new BadRequestException('Immutable email content digest required');
  const contentDigest=v.contentDigest;
  if(!Array.isArray(v.contactIds)||v.contactIds.length<1||v.contactIds.length>100)
   throw new BadRequestException('1-100 synthetic contacts required');
  const ids=v.contactIds.map(x=>refId(x,'synthetic contact'));
  if(new Set(ids).size!==ids.length)
   throw new BadRequestException('Duplicate synthetic recipient cannot enter audience snapshot');
  const sorted=[...ids].sort();
  const outcome=await this.scoped(organizationId,async tx=>{
   await this.administrator(tx,organizationId,identity);
   const campaign=await tx.campaign.findFirst({where:{
    organizationId,id:campaignId,status:{in:[...CAMPAIGN_EXECUTABLE_STATUSES]},brandId
   },select:{id:true}});
   if(!campaign)throw new ConflictException('Same-brand independently approved campaign required');
   const approval=await tx.approval.findFirst({where:{organizationId,objectType:'Campaign',
    objectId:campaignId,decision:'APPROVED',decidedBy:{not:null}},
    select:{requestedBy:true,decidedBy:true}});
   if(!approval?.decidedBy||approval.decidedBy===approval.requestedBy)
    throw new ConflictException('Recorded independent campaign approval required');
   const contacts=await tx.marketingSyntheticContact.findMany({where:{
    organizationId,brandId,id:{in:sorted}
   },include:{consentEvents:{where:{channel:'EMAIL'},orderBy:{sequence:'desc'},take:1}}});
   if(contacts.length!==sorted.length)
    throw new ConflictException('Audience contains absent, foreign-tenant or cross-brand contact');
   const permanent=await this.permanentSuppressions(tx,organizationId,sorted);
   const latest=new Map(contacts.map(contact=>[contact.id,contact.consentEvents[0]]));
   let syntheticEligible=0,withdrawn=0,complaintSuppressed=0,hardBounceSuppressed=0,missingConsent=0;
   const snapshot=sorted.map(contactId=>{
    const event=latest.get(contactId);
    const reason=eligibility(event?.action,permanent.get(contactId)??[]);
    if(reason==='COMPLAINT_SUPPRESSED')complaintSuppressed++;
    else if(reason==='HARD_BOUNCE_SUPPRESSED')hardBounceSuppressed++;
    else if(reason==='SYNTHETIC_ELIGIBLE')syntheticEligible++;
    else if(reason==='WITHDRAWN')withdrawn++;
    else missingConsent++;
    return[contactId,event?.id??null,event?.sequence??0,reason] as const;
   });
   const audienceDigest=digest(['medsol-r2h-synthetic-audience-snapshot-v1',
    organizationId,brandId,campaignId,snapshot]);
   const existing=await tx.marketingEmailSimulation.findUnique({where:{
    organizationId_requestKey:{organizationId,requestKey}
   }});
   if(existing){
    const previous=existing.result as Record<string,unknown>;
    if(existing.campaignId!==campaignId||existing.brandId!==brandId||
       existing.contentDigest!==contentDigest||existing.audienceDigest!==audienceDigest||
       previous.syntheticTransportScenario!==scenario||
       (previous.syntheticJourneyDigest??null)!==journeyDigest||
       (previous.senderDomainScenario??null)!==(domainPreflight?.scenario??null))
     throw new ConflictException('Email simulation key reused for changed audience, consent or creative');
    return{response:{simulationId:existing.id,status:existing.status,
     audienceDigest,results:existing.result,replayed:true,
     externalEffectsAuthorized:false},live:null};
   }
   const pendingApprovalId=await requestConfiguredGate(tx,{organizationId,requestedBy:identity.userId,objectType:'EmailSend',objectId:campaignId,
    key:requestKey,context:{objectType:'EMAIL_SEND',risk:'R2',channel:'EMAIL',...await campaignApprovalBudget(tx,organizationId,campaignId)},
    resume:{campaignId,brandId,contactIds:sorted,contentDigest,requestKey,scenario,...(journey?{journey:JSON.parse(JSON.stringify(journey))}:{}),...(domainPreflight?{senderDomainScenario:domainPreflight.scenario}:{})},
    evidence:[brandId,audienceDigest,contentDigest,scenario,journeyDigest,domainPreflight?.scenario??null]});
   if(pendingApprovalId)return{response:{simulationId:null,status:'APPROVAL_PENDING' as const,approvalId:pendingApprovalId,audienceDigest,results:null,replayed:false,externalEffectsAuthorized:false},live:null};
   const syntheticTransport=simulateSyntheticEmailTransport({
    organizationId,brandId,campaignId,contentDigest,audienceDigest,
    eligibleCount:domainBlocked?0:syntheticEligible,scenario
   });
   const syntheticJourneyPlan=journey&&!domainBlocked?simulateSyntheticJourney({
    organizationId,brandId,campaignId,contentDigest,audienceDigest,
    eligibleAtSnapshot:syntheticEligible,definition:journey
   }):null;
   const results={
    syntheticTransportScenario:scenario,syntheticTransport,
    senderDomainScenario:domainPreflight?.scenario??null,senderDomainPreflight:domainPreflight,
    domainBlockedEligible:domainBlocked?syntheticEligible:0,
    syntheticJourneyDigest:journeyDigest,syntheticJourneyPlan,
    syntheticRecipients:sorted.length,syntheticEligible,withdrawn,
    complaintSuppressed,hardBounceSuppressed,missingConsent,
    actualMessagesSent:0,verifiedProviderReceipts:0,
    syntheticOnly:true,realConsentVerified:false,
    externalEffectsAuthorized:false,automaticRetryAllowed:false
   };
   const status=syntheticEligible>0&&!domainBlocked?'SIMULATED':'BLOCKED';
   const row=await tx.marketingEmailSimulation.create({data:{
    id:randomUUID(),organizationId,brandId,campaignId,
    audienceDigest,contentDigest,requestKey,status,result:results,
    createdBy:identity.userId
   }});
   await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',
    actorId:identity.userId,action:'EMAIL_JOURNEY_SYNTHETIC_SIMULATED',
    objectType:'MarketingEmailSimulation',objectId:row.id,
    correlationId:row.id,after:{campaignId,brandId,audienceDigest,
     contentDigest,status,...results}}});
   await tx.outboxEvent.create({data:{organizationId,eventId:randomUUID(),
    eventType:'EmailJourneySyntheticSimulatedInternal',
    aggregateType:'MarketingEmailSimulation',aggregateId:row.id,
    correlationId:row.id,payload:{simulationId:row.id,campaignId,brandId,
     audienceDigest,status,actualMessagesSent:0,
     verifiedProviderReceipts:0,externalEffectsAuthorized:false}}});
   const response={simulationId:row.id,status,audienceDigest,
    results,replayed:false,externalEffectsAuthorized:false};
   // E30 live branch: only after every gate above passed; default OFF leaves the response unchanged.
   if(status!=='SIMULATED'||!this.liveEmail.envAllows())return{response,live:null};
   const companySettings=await effectiveSettingsInTransaction(tx,organizationId);
   const planned=await this.liveEmail.plan(tx,{organizationId,actorId:identity.userId,simulationId:row.id,brandId,campaignId,contentDigest,
    eligibleContactIds:snapshot.filter(x=>x[3]==='SYNTHETIC_ELIGIBLE').map(x=>x[0]),
    senderPreflightPassed:domainPreflight?.fixtureEligible===true,companySettings});
   return{response,live:{...planned,simulationId:row.id,companySettings}};
  });
  const {response,live}=outcome;
  if(!live)return response;
  if(!live.plan)return{...response,liveDispatch:{status:'LIVE_BLOCKED' as const,connectorId:live.connectorId,blocks:live.blocks,actualMessagesSent:0,externalEffectsAuthorized:false}};
  const sent=await this.liveEmail.dispatch(live.plan,live.companySettings);
  const recorded=await this.scoped(organizationId,tx=>this.liveEmail.record(tx,organizationId,live.simulationId,sent));
  return{...response,liveDispatch:{status:'PROVIDER_SUBMITTED' as const,connectorId:live.plan.connectorId,...recorded,
   verifiedDelivery:false,automaticRetryAllowed:false,externalEffectsAuthorized:true}};
 }
 async rehearseMessage(organizationId:string,identity:VerifiedIdentity,raw:unknown){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new BadRequestException('Exact synthetic messaging fixture required');
  const v=raw as Record<string,unknown>,fields=['campaignId','brandId','contactIds','contentDigest','requestKey','channel','purpose','scenario','fixtureOnly'];
  if(Object.keys(v).length!==fields.length||fields.some(k=>!Object.prototype.hasOwnProperty.call(v,k))||v.fixtureOnly!==true)
   throw new BadRequestException('Exact synthetic messaging fixture required');
  const channel=channelOf(v.channel);
  if(channel==='EMAIL'||!['CAMPAIGN','RETENTION_CHECK_IN','RENEWAL_REMINDER','WIN_BACK'].includes(String(v.purpose))||
   !['MOCK_ACCEPTED','MOCK_REJECTED','OUTCOME_UNKNOWN','TEMPLATE_REJECTED'].includes(String(v.scenario)))
   throw new BadRequestException('Known non-email channel, purpose and mock outcome required');
  const campaignId=refId(v.campaignId,'campaign'),brandId=refId(v.brandId,'brand'),requestKey=key(v.requestKey,'message rehearsal key');
  if(typeof v.contentDigest!=='string'||!/^sha256:[a-f0-9]{64}$/.test(v.contentDigest)||!Array.isArray(v.contactIds)||v.contactIds.length<1||v.contactIds.length>100)
   throw new BadRequestException('Bounded anonymous audience and exact content digest required');
  const contentDigest=v.contentDigest,ids=v.contactIds.map(x=>refId(x,'contact')).sort();
  if(new Set(ids).size!==ids.length)throw new BadRequestException('Duplicate synthetic contact');
  const purpose=String(v.purpose),scenario=String(v.scenario),commandId='message-'+source([organizationId,requestKey]);
  return this.scoped(organizationId,async tx=>{
   await this.administrator(tx,organizationId,identity);
   const campaign=await tx.campaign.findFirst({where:{organizationId,id:campaignId,brandId,status:{in:[...CAMPAIGN_EXECUTABLE_STATUSES]}},select:{id:true,version:true}});
   const brand=await tx.brand.findFirst({where:{organizationId,id:brandId,status:'ACTIVE'},select:{id:true}});
   const approval=await tx.approval.findFirst({where:{organizationId,objectType:'Campaign',objectId:campaignId,decision:'APPROVED',decidedBy:{not:null}},select:{id:true,requestedBy:true,decidedBy:true}});
   if(!campaign||!brand||!approval?.decidedBy||approval.decidedBy===approval.requestedBy)
    throw new ConflictException('Current independent same-brand campaign approval required');
   const contacts=await tx.marketingSyntheticContact.findMany({where:{organizationId,brandId,id:{in:ids}},include:{consentEvents:{where:{channel},orderBy:{sequence:'desc'},take:1}}});
   if(contacts.length!==ids.length)throw new ConflictException('Absent or cross-brand synthetic contact');
   const permanent=await this.permanentSuppressions(tx,organizationId,ids,channel);
   const snapshot=ids.map(id=>{const event=contacts.find(c=>c.id===id)?.consentEvents[0];return[id,event?.id??null,eligibility(event?.action,permanent.get(id)??[])];});
   const audienceDigest=digest(['synthetic-channel-audience-v1',organizationId,brandId,campaignId,channel,snapshot]);
   const inputDigest=digest(['synthetic-message-v1',organizationId,brandId,campaignId,campaign.version,approval.id,channel,purpose,scenario,contentDigest,audienceDigest]);
   const prior=await tx.commandReceipt.findUnique({where:{organizationId_commandId:{organizationId,commandId}}});
   const n=snapshot.filter(x=>x[2]==='SYNTHETIC_ELIGIBLE').length;
   const result={schema:'medsol.synthetic-messaging.v1',campaignId,brandId,channel,purpose,scenario,contentDigest,audienceDigest,inputDigest,
    status:n===0?'BLOCKED':'SIMULATED',syntheticRecipients:ids.length,syntheticEligible:n,suppressedOrMissing:ids.length-n,
    virtualAccepted:scenario==='MOCK_ACCEPTED'?n:0,virtualOutcomeUnknown:scenario==='OUTCOME_UNKNOWN'?n:0,
    virtualRejected:['MOCK_REJECTED','TEMPLATE_REJECTED'].includes(scenario)?n:0,
    actualMessagesSent:0,actualNetworkRequests:0,verifiedProviderReceipts:0,realConsentVerified:false,
    realLoyaltyPointsIssued:0,financialLiabilityCreated:false,automaticRetryAllowed:false,externalEffectsAuthorized:false,syntheticOnly:true};
   if(prior){const p=prior.response as Record<string,unknown>|null;
    if(prior.commandType!=='SyntheticMessageRehearsal'||p?.inputDigest!==inputDigest||p?.externalEffectsAuthorized!==false)
     throw new ConflictException('Message key reused with changed consent, creative or scope; no automatic retry');
    return{...result,rehearsalId:commandId,replayed:true};}
   await tx.commandReceipt.create({data:{organizationId,commandId,commandType:'SyntheticMessageRehearsal',correlationId:commandId,status:'COMPLETED',response:result}});
   await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',actorId:identity.userId,action:'SYNTHETIC_MESSAGE_REHEARSAL_RECORDED',objectType:'Campaign',objectId:campaignId,correlationId:commandId,after:result}});
   return{...result,rehearsalId:commandId,replayed:false};
  });
 }
 async proposeLoyalty(organizationId:string,identity:VerifiedIdentity,raw:unknown){
  const input=normalizeLoyalty(raw),approvalId=loyaltyId(organizationId,input.sourceEventKey);
  return this.scoped(organizationId,async tx=>{
   await this.administrator(tx,organizationId,identity);
   const prior=await tx.approval.findFirst({where:{organizationId,id:approvalId}});
   if(prior){
    const s=readLoyalty(prior);
    if(s.requestedBy!==identity.userId||JSON.stringify(s.input)!==JSON.stringify(input))throw new ConflictException('Duplicate reward fixture with changed scope');
    return{approvalId,decision:prior.decision,...s,replayed:true};
   }
   const {scope,scopeDigest}=await buildLoyalty(tx,organizationId,identity.userId,input,new Date());
   await tx.approval.create({data:{id:approvalId,organizationId,objectType:LOYALTY,objectId:input.contactId,requestedBy:identity.userId,requiredAuthority:'HUMAN_MARKETING_AUTHORITY',riskLevel:'R2',scope,scopeDigest,scopeExpiresAt:new Date(input.expiresAt)}});
   await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',actorId:identity.userId,action:'SYNTHETIC_LOYALTY_PROPOSED',objectType:LOYALTY,objectId:input.contactId,correlationId:approvalId,after:{scopeDigest,externalEffectsAuthorized:false}}});
   return{approvalId,decision:'PENDING',...scope,replayed:false};
  });
 }
 async readLoyaltyAccount(organizationId:string,identity:VerifiedIdentity,contactIdInput:unknown){
  const contactId=refId(contactIdInput,'contact');
  return this.scoped(organizationId,async tx=>{
   await this.administrator(tx,organizationId,identity);
   const contact=await tx.marketingSyntheticContact.findFirst({where:{organizationId,id:contactId}});
   if(!contact)throw new NotFoundException('Synthetic contact not found');
   const ledger=await loyaltyBalance(tx,organizationId,contactId);
   const pending=await tx.approval.findMany({where:{organizationId,objectType:LOYALTY,objectId:contactId,decision:'PENDING'},orderBy:{createdAt:'desc'},take:101});
   return{contactId,brandId:contact.brandId,...ledger,pending:pending.slice(0,100).map(a=>({approvalId:a.id,...readLoyalty(a),expired:!!a.scopeExpiresAt&&a.scopeExpiresAt<=new Date()})),pendingWindowCapped:pending.length>100,syntheticOnly:true,realPointsIssued:0,financialLiabilityCreated:false,externalEffectsAuthorized:false};
  });
 }
 async listMessageRehearsals(organizationId:string,identity:VerifiedIdentity){
  return this.scoped(organizationId,async tx=>{
   await this.administrator(tx,organizationId,identity);
   const rows=await tx.commandReceipt.findMany({where:{organizationId,commandType:'SyntheticMessageRehearsal'},orderBy:{commandId:'asc'},take:101});
   return{rehearsals:rows.slice(0,100).map(x=>({rehearsalId:x.commandId,result:x.response,historicalOnly:true})),windowCapped:rows.length>100,externalEffectsAuthorized:false};
  });
 }
 async listEmailSimulations(organizationId:string,identity:VerifiedIdentity){
  return this.scoped(organizationId,async tx=>{
   await this.administrator(tx,organizationId,identity);
   return tx.marketingEmailSimulation.findMany({where:{organizationId},
    select:{id:true,brandId:true,campaignId:true,status:true,
     audienceDigest:true,contentDigest:true,result:true,createdAt:true},
    orderBy:{createdAt:'desc'},take:100});
  });
 }
}
