import {createHash} from 'node:crypto';
import type {Prisma} from '@prisma/client';
import {liveConnectorDecision,type ConnectorDecision} from '@medsol/contracts';
import {EMAIL_CONNECTOR_IDS,sendLiveEmail,senderDomainOf,type EmailConnectorId,type ProviderAcceptance} from './email-provider-adapters.js';
import type {HttpTransport} from './live-connector-transport.js';

/**
 * E30/WF17 live email branch. It only runs AFTER the existing simulation path has passed every gate
 * (independent campaign approval, configured approval gate, consent and permanent suppression, sender-domain
 * preflight, idempotency key) and only for contacts that path marked eligible. Additionally it needs:
 * - liveConnectorDecision allowed for email.sendgrid or email.mailgun (5 conditions, default OFF);
 * - a sender (MARKETING_EMAIL_FROM) whose domain the operator lists in MARKETING_EMAIL_VERIFIED_SENDER_DOMAINS;
 * - a recipient/content source: this repo stores NO real addresses, so none is registered and live
 *   send stays blocked with LIVE_SOURCE_NOT_CONFIGURED until one is supplied.
 * Intent rows + audit are committed before any dispatch; dispatch happens after commit; no automatic retry.
 */
type Tx=Prisma.TransactionClient;
type Env=Readonly<Record<string,string|undefined>>;
export const EMAIL_MESSAGE_RECEIPT='EmailProviderMessage';
export const messageReceiptId=(ref:string)=>'email-live:'+ref;
export interface LiveEmailSource{
 /** Real addresses for eligible contacts (contacts without one are skipped). Never persisted by us. */
 recipients(tx:Tx,organizationId:string,brandId:string,contactIds:readonly string[]):Promise<ReadonlyMap<string,string>>;
 /** Approved content whose digest must equal the simulation's contentDigest. */
 content(tx:Tx,organizationId:string,campaignId:string,contentDigest:string):Promise<{subject:string;text:string;html?:string}|null>;
}
export type LiveEmailBlock='NO_CONNECTOR_ALLOWED'|'SENDER_NOT_CONFIGURED'|'SENDER_DOMAIN_NOT_VERIFIED'|'SENDER_PREFLIGHT_MISSING'|'LIVE_SOURCE_NOT_CONFIGURED'|'CONTENT_NOT_FOUND'|'NO_ELIGIBLE_RECIPIENT';
export interface LiveDispatchItem{ref:string;contactId:string;to:string}
export interface LiveDispatchPlan{connectorId:EmailConnectorId;from:string;subject:string;text:string;html?:string;items:LiveDispatchItem[]}

const list=(v:string|undefined)=>(v??'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
/** Cheap env-only pre-check so the default (OFF) path does not even read settings. */
export function envMayAllowLiveEmail(env:Env){
 return env.MARKETING_EXTERNAL_EFFECTS_ENABLED==='true'&&list(env.MARKETING_LIVE_CONNECTORS).some(id=>EMAIL_CONNECTOR_IDS.includes(id as EmailConnectorId));
}
export function chooseEmailConnector(env:Env,companySettings:Readonly<Record<string,unknown>>):{connectorId:EmailConnectorId|null;decisions:ConnectorDecision[]}{
 const preferred=env.MARKETING_EMAIL_CONNECTOR==='email.mailgun'?['email.mailgun','email.sendgrid']:['email.sendgrid','email.mailgun'];
 const decisions=preferred.map(id=>liveConnectorDecision(id,env,companySettings));
 const ok=decisions.find(d=>d.allowed);
 return{connectorId:(ok?.connectorId as EmailConnectorId|undefined)??null,decisions};
}
export const liveMessageRef=(organizationId:string,simulationId:string,contactId:string)=>
 'm'+createHash('sha256').update(JSON.stringify(['medsol-e30-live-email-v1',organizationId,simulationId,contactId])).digest('hex').slice(0,47);

export class LiveEmailSender{
 constructor(public source:LiveEmailSource|null=null,private readonly env:Env=process.env,private readonly transport?:HttpTransport){}
 envAllows(){return envMayAllowLiveEmail(this.env);}
 /** Inside the gated tenant transaction: decide, resolve, persist intent + audit. Returns null plan when blocked. */
 async plan(tx:Tx,input:{organizationId:string;actorId:string;simulationId:string;brandId:string;campaignId:string;contentDigest:string;
  eligibleContactIds:readonly string[];senderPreflightPassed:boolean;companySettings:Readonly<Record<string,unknown>>}):Promise<{plan:LiveDispatchPlan|null;blocks:LiveEmailBlock[];connectorId:EmailConnectorId|null}>{
  const {connectorId}=chooseEmailConnector(this.env,input.companySettings);
  const from=(this.env.MARKETING_EMAIL_FROM??'').trim();
  const blocks:LiveEmailBlock[]=[];
  if(!connectorId)blocks.push('NO_CONNECTOR_ALLOWED');
  if(!from)blocks.push('SENDER_NOT_CONFIGURED');
  else if(!list(this.env.MARKETING_EMAIL_VERIFIED_SENDER_DOMAINS).includes(senderDomainOf(from)))blocks.push('SENDER_DOMAIN_NOT_VERIFIED');
  if(!input.senderPreflightPassed)blocks.push('SENDER_PREFLIGHT_MISSING');
  if(!this.source)blocks.push('LIVE_SOURCE_NOT_CONFIGURED');
  if(blocks.length||!connectorId||!this.source)return{plan:null,blocks,connectorId};
  const content=await this.source.content(tx,input.organizationId,input.campaignId,input.contentDigest);
  if(!content)return{plan:null,blocks:['CONTENT_NOT_FOUND'],connectorId};
  const addresses=await this.source.recipients(tx,input.organizationId,input.brandId,input.eligibleContactIds);
  const items=input.eligibleContactIds.flatMap(contactId=>{const to=addresses.get(contactId);return to?[{ref:liveMessageRef(input.organizationId,input.simulationId,contactId),contactId,to}]:[];});
  if(!items.length)return{plan:null,blocks:['NO_ELIGIBLE_RECIPIENT'],connectorId};
  for(const i of items){
   await tx.commandReceipt.create({data:{organizationId:input.organizationId,commandId:messageReceiptId(i.ref),commandType:EMAIL_MESSAGE_RECEIPT,
    correlationId:input.simulationId,status:'DISPATCH_PENDING',response:{ref:i.ref,contactId:i.contactId,simulationId:input.simulationId,campaignId:input.campaignId,connectorId}}});
  }
  await tx.auditEvent.create({data:{organizationId:input.organizationId,actorType:'HUMAN',actorId:input.actorId,action:'EMAIL_LIVE_DISPATCH_INTENDED',
   objectType:'MarketingEmailSimulation',objectId:input.simulationId,correlationId:input.simulationId,
   after:{connectorId,messageCount:items.length,refs:items.map(i=>i.ref),automaticRetryAllowed:false,externalEffectsAuthorized:true}}});
  return{plan:{connectorId,from,...content,items},blocks:[],connectorId};
 }
 /** After commit: one provider call per message, no retry. Errors are captured per message. */
 async dispatch(plan:LiveDispatchPlan,companySettings:Readonly<Record<string,unknown>>){
  const out:{ref:string;accepted:ProviderAcceptance|null;error:string|null}[]=[];
  for(const i of plan.items){
   try{
    const accepted=await sendLiveEmail({connectorId:plan.connectorId,companySettings,env:this.env,...(this.transport?{transport:this.transport}:{}),
     ...(this.env.MARKETING_MAILGUN_REGION==='EU'?{mailgunRegion:'EU' as const}:{})},
     {ref:i.ref,to:i.to,from:plan.from,subject:plan.subject,text:plan.text,...(plan.html!==undefined?{html:plan.html}:{})});
    out.push({ref:i.ref,accepted,error:null});
   }catch(e){out.push({ref:i.ref,accepted:null,error:e instanceof Error?e.message.slice(0,300):'Provider call failed'});}
  }
  return out;
 }
 /** Second transaction: persist provider ids (never addresses or bodies) and audit. */
 async record(tx:Tx,organizationId:string,simulationId:string,results:Awaited<ReturnType<LiveEmailSender['dispatch']>>){
  for(const r of results){
   const row=await tx.commandReceipt.findUnique({where:{organizationId_commandId:{organizationId,commandId:messageReceiptId(r.ref)}}});
   if(!row||row.status!=='DISPATCH_PENDING')continue;
   await tx.commandReceipt.update({where:{organizationId_commandId:{organizationId,commandId:messageReceiptId(r.ref)}},data:{
    status:r.accepted?'PROVIDER_ACCEPTED':'DISPATCH_FAILED',
    response:{...(row.response as Record<string,unknown>),providerMessageId:r.accepted?.providerMessageId??null,providerRequestId:r.accepted?.providerRequestId??null,error:r.error,verifiedDelivery:false}}});
  }
  const accepted=results.filter(r=>r.accepted).length;
  await tx.auditEvent.create({data:{organizationId,actorType:'SYSTEM',actorId:'email-live-connector',action:'EMAIL_LIVE_DISPATCH_RECORDED',
   objectType:'MarketingEmailSimulation',objectId:simulationId,correlationId:simulationId,
   after:{accepted,failed:results.length-accepted,verifiedDelivery:false,automaticRetryAllowed:false}}});
  return{accepted,failed:results.length-accepted};
 }
}
