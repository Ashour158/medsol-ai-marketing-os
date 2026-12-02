import {BadRequestException,ConflictException} from '@nestjs/common';
import {connectorRequest,type ConnectorCallContext} from './live-connector-transport.js';

/**
 * E30/WF17 live email adapters (E16 connectors email.sendgrid / email.mailgun), switched OFF by default.
 * Every call goes through connectorRequest, so nothing leaves the process unless liveConnectorDecision allows.
 * Official REST endpoints only: SendGrid v3 POST /v3/mail/send; Mailgun POST /v3/{domain}/messages.
 * Each message carries our own reference (`medsol_ref`) so signed delivery events can be correlated
 * without trusting anything else in the webhook body. A 2xx is "accepted by provider", never "delivered".
 */
export type EmailConnectorId='email.sendgrid'|'email.mailgun';
export const EMAIL_CONNECTOR_IDS:readonly EmailConnectorId[]=['email.sendgrid','email.mailgun'];
export interface LiveEmailMessage{
 ref:string;            // our idempotent message reference (persisted before dispatch)
 to:string;from:string;subject:string;text:string;html?:string;
}
export interface ProviderAcceptance{connectorId:EmailConnectorId;ref:string;status:'PROVIDER_ACCEPTED';providerMessageId:string|null;providerRequestId:string|null;verifiedDelivery:false}

const EMAIL_RE=/^[^\s@<>",;]{1,64}@[A-Za-z0-9.-]{1,190}\.[A-Za-z]{2,63}$/;
const REF_RE=/^[A-Za-z0-9_-]{12,128}$/;
export function assertLiveEmailMessage(m:LiveEmailMessage){
 if(!REF_RE.test(m.ref))throw new BadRequestException('Invalid live email reference');
 if(!EMAIL_RE.test(m.to)||!EMAIL_RE.test(m.from))throw new BadRequestException('Invalid live email address');
 if(typeof m.subject!=='string'||!m.subject.trim()||m.subject.length>998||/[\r\n]/.test(m.subject))throw new BadRequestException('Invalid live email subject');
 if(typeof m.text!=='string'||!m.text||m.text.length>200000||(m.html!==undefined&&m.html.length>500000))throw new BadRequestException('Invalid live email body');
}
export const senderDomainOf=(from:string)=>from.slice(from.lastIndexOf('@')+1).toLowerCase();

export function sendGridRequest(m:LiveEmailMessage){
 assertLiveEmailMessage(m);
 const content=[{type:'text/plain',value:m.text},...(m.html!==undefined?[{type:'text/html',value:m.html}]:[])];
 return{url:'https://api.sendgrid.com/v3/mail/send',body:JSON.stringify({
  personalizations:[{to:[{email:m.to}],custom_args:{medsol_ref:m.ref}}],
  from:{email:m.from},subject:m.subject,content})};
}
export function mailgunRequest(m:LiveEmailMessage,region:'US'|'EU'='US'){
 assertLiveEmailMessage(m);
 const form=new URLSearchParams({from:m.from,to:m.to,subject:m.subject,text:m.text,'v:medsol_ref':m.ref,'h:X-Medsol-Ref':m.ref});
 if(m.html!==undefined)form.set('html',m.html);
 const host=region==='EU'?'api.eu.mailgun.net':'api.mailgun.net';
 return{url:`https://${host}/v3/${encodeURIComponent(senderDomainOf(m.from))}/messages`,body:form.toString()};
}
function providerError(connectorId:string,status:number):never{
 if(status===401||status===403)throw new ConflictException(`${connectorId} rejected the server credential (HTTP ${status}); nothing was sent`);
 if(status===429)throw new ConflictException(`${connectorId} rate limited the send (HTTP 429); no automatic retry`);
 if(status>=500)throw new ConflictException(`${connectorId} provider error (HTTP ${status}); outcome unknown, no automatic retry`);
 throw new BadRequestException(`${connectorId} refused the message (HTTP ${status})`);
}
export async function sendLiveEmail(ctx:Omit<ConnectorCallContext,'connectorId'>&{connectorId:EmailConnectorId;mailgunRegion?:'US'|'EU'},m:LiveEmailMessage):Promise<ProviderAcceptance>{
 if(ctx.connectorId==='email.sendgrid'){
  const r=sendGridRequest(m);
  const res=await connectorRequest(ctx,r.url,{method:'POST',headers:{'content-type':'application/json'},body:r.body});
  if(res.status!==202&&!res.ok)providerError(ctx.connectorId,res.status);
  return{connectorId:ctx.connectorId,ref:m.ref,status:'PROVIDER_ACCEPTED',providerMessageId:res.resourceId&&res.resourceId.length<=300?res.resourceId:null,providerRequestId:res.requestId,verifiedDelivery:false};
 }
 const r=mailgunRequest(m,ctx.mailgunRegion);
 const env=ctx.env??process.env;
 const key=env.MARKETING_CONNECTOR_MAILGUN_KEY??'';
 const res=await connectorRequest(ctx,r.url,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded',authorization:'Basic '+Buffer.from('api:'+key).toString('base64')},body:r.body});
 if(!res.ok)providerError(ctx.connectorId,res.status);
 const id=res.json&&typeof res.json==='object'?(res.json as Record<string,unknown>).id:undefined;
 return{connectorId:ctx.connectorId,ref:m.ref,status:'PROVIDER_ACCEPTED',providerMessageId:typeof id==='string'&&id.length<=300?id:null,providerRequestId:res.requestId,verifiedDelivery:false};
}
