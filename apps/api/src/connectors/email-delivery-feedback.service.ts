import {BadRequestException,Injectable,NotFoundException,UnauthorizedException} from '@nestjs/common';
import type {Prisma} from '@prisma/client';
import {createHash,randomUUID} from 'node:crypto';
import {PrismaService,withMarketingTenant} from '../prisma.service.js';
import {EMAIL_MESSAGE_RECEIPT,messageReceiptId} from './email-live-send.js';
import {normalizeSendGridEvents,parseMailgunWebhook,verifyMailgunSignature,verifySendGridSignature,WebhookVerificationError,type NormalizedEmailEvent} from './email-webhook-verification.js';

/**
 * E31: signed provider delivery feedback -> the existing consent/suppression ledger (MarketingSyntheticConsent)
 * plus the message receipts written by the E30 live branch. No user session: the signature is verified first,
 * the tenant comes ONLY from the server-side route mapping MARKETING_EMAIL_WEBHOOK_ROUTES
 * ({"<routeKey>":{"organizationId":"...","provider":"sendgrid"|"mailgun"}}), never from the body.
 * Events whose medsol_ref has no message receipt in that tenant are counted and dropped.
 */
type Tx=Prisma.TransactionClient;
type Env=Readonly<Record<string,string|undefined>>;
export type EmailWebhookProvider='sendgrid'|'mailgun';
const hash=(a:unknown[])=>createHash('sha256').update(JSON.stringify(a)).digest('hex');
export function resolveWebhookTenant(env:Env,provider:EmailWebhookProvider,routeKey:unknown):string{
 if(typeof routeKey!=='string'||!/^[A-Za-z0-9_-]{24,128}$/.test(routeKey))throw new NotFoundException('Unknown webhook route');
 let map:unknown;
 try{map=JSON.parse(env.MARKETING_EMAIL_WEBHOOK_ROUTES??'{}');}catch{map={};}
 const entry=map&&typeof map==='object'?(map as Record<string,unknown>)[routeKey]:undefined;
 const e=(entry&&typeof entry==='object'?entry:{}) as Record<string,unknown>;
 if(e.provider!==provider||typeof e.organizationId!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(e.organizationId))throw new NotFoundException('Unknown webhook route');
 return e.organizationId;
}
/** Receipt id for a consumed Mailgun signing token (hash only; the token itself is never stored). */
export const mailgunTokenReceiptId=(token:string)=>'email-webhook-token:'+createHash('sha256').update('mailgun\0'+token).digest('hex');
const header=(h:Record<string,unknown>,name:string)=>{const v=h[name];return Array.isArray(v)?v[0]:v;};

@Injectable()
export class EmailDeliveryFeedbackService{
 env:Env=process.env;
 constructor(private readonly db:PrismaService){}
 async receive(provider:EmailWebhookProvider,routeKey:unknown,rawBody:Buffer|string|undefined,headers:Record<string,unknown>,now=Date.now()){
  if(provider!=='sendgrid'&&provider!=='mailgun')throw new NotFoundException('Unknown webhook route');
  const organizationId=resolveWebhookTenant(this.env,provider,routeKey);
  if(rawBody===undefined||rawBody.length===0||rawBody.length>1_000_000)throw new BadRequestException('Raw webhook body required');
  let events:NormalizedEmailEvent[];let replayKey:string|null=null;
  try{
   if(provider==='sendgrid'){
    verifySendGridSignature({publicKey:this.env.MARKETING_SENDGRID_WEBHOOK_PUBLIC_KEY,signature:header(headers,'x-twilio-email-event-webhook-signature'),
     timestamp:header(headers,'x-twilio-email-event-webhook-timestamp'),rawBody,now});
    events=normalizeSendGridEvents(rawBody);
   }else{
    const parsed=parseMailgunWebhook(rawBody);
    verifyMailgunSignature({signingKey:this.env.MARKETING_MAILGUN_WEBHOOK_SIGNING_KEY,...parsed.signature,now});
    // Mailgun signs only timestamp+token, so the token (not the unsigned event-data.id) is the replay key.
    replayKey=mailgunTokenReceiptId(String(parsed.signature.token));
    events=[parsed.event];
   }
  }catch(e){
   if(e instanceof WebhookVerificationError)throw new UnauthorizedException(e.message);
   throw e;
  }
  return withMarketingTenant(this.db,organizationId,async tx=>{
   if(replayKey){
    if(await tx.commandReceipt.findUnique({where:{organizationId_commandId:{organizationId,commandId:replayKey}}}))
     return{received:events.length,applied:0,duplicates:events.length,unmatched:0,ignored:0,replayRejected:true};
    // Consumed before anything is applied, in the same transaction: a concurrent replay fails on the unique key.
    await tx.commandReceipt.create({data:{organizationId,commandId:replayKey,commandType:'EmailWebhookTokenConsumed',correlationId:replayKey,status:'CONSUMED',
     response:{provider:'MAILGUN',signatureVerified:true}}});
   }
   return{...await this.apply(tx,organizationId,events),replayRejected:false};
  });
 }
 async apply(tx:Tx,organizationId:string,events:NormalizedEmailEvent[]){
  let applied=0,duplicates=0,unmatched=0,ignored=0;
  for(const ev of events){
   if(ev.action==='IGNORED'){ignored++;continue;}
   if(!ev.ref){unmatched++;continue;}
   const message=await tx.commandReceipt.findUnique({where:{organizationId_commandId:{organizationId,commandId:messageReceiptId(ev.ref)}}});
   if(!message||message.commandType!==EMAIL_MESSAGE_RECEIPT){unmatched++;continue;}
   const inboxId='email-feedback:'+hash([ev.provider,ev.eventId]);
   if(await tx.commandReceipt.findUnique({where:{organizationId_commandId:{organizationId,commandId:inboxId}}})){duplicates++;continue;}
   const m=message.response as Record<string,unknown>;
   const contactId=typeof m.contactId==='string'?m.contactId:null;
   await tx.commandReceipt.create({data:{organizationId,commandId:inboxId,commandType:'EmailProviderFeedback',correlationId:message.commandId,status:'APPLIED',
    response:{provider:ev.provider,ref:ev.ref,action:ev.action,signatureVerified:true}}});
   if(ev.action==='DELIVERED'){
    await tx.commandReceipt.update({where:{organizationId_commandId:{organizationId,commandId:message.commandId}},
     data:{status:'PROVIDER_REPORTED_DELIVERED',response:{...m,providerReportedDelivery:true}}});
   }else if(contactId){
    const evidenceRef='provider-webhook/'+hash([organizationId,contactId,ev.provider,ev.eventId]);
    const latest=await tx.marketingSyntheticConsent.findFirst({where:{organizationId,contactId},orderBy:{sequence:'desc'}});
    await tx.marketingSyntheticConsent.create({data:{id:randomUUID(),organizationId,contactId,channel:'EMAIL',action:ev.action,
     sequence:(latest?.sequence??0)+1,evidenceRef,recordedBy:'system:email-webhook'}});
   }
   await tx.auditEvent.create({data:{organizationId,actorType:'SYSTEM',actorId:'email-webhook:'+ev.provider.toLowerCase(),
    action:'EMAIL_PROVIDER_FEEDBACK_APPLIED',objectType:'CommandReceipt',objectId:message.commandId,correlationId:inboxId,
    after:{provider:ev.provider,ref:ev.ref,action:ev.action,contactId,signatureVerified:true}}});
   applied++;
  }
  return{received:events.length,applied,duplicates,unmatched,ignored};
 }
}
