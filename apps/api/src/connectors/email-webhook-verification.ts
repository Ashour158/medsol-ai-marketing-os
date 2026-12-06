import {createHash,createHmac,createPublicKey,timingSafeEqual,verify} from 'node:crypto';

/**
 * E31: signed delivery-feedback verification. Keys come from server env only:
 * - SendGrid Signed Event Webhook: ECDSA P-256/SHA-256 over (timestamp + raw body), base64 DER signature,
 *   public key MARKETING_SENDGRID_WEBHOOK_PUBLIC_KEY (base64 SPKI DER or PEM).
 * - Mailgun: HMAC-SHA256(signingKey, timestamp + token) hex, key MARKETING_MAILGUN_WEBHOOK_SIGNING_KEY.
 * Both enforce a replay window. Normalized events carry only our own message reference and an action,
 * never addresses or provider bodies.
 */
export const EMAIL_WEBHOOK_REPLAY_WINDOW_SECONDS=300;
export type EmailFeedbackAction='SIMULATED_HARD_BOUNCE'|'SIMULATED_COMPLAINT'|'SIMULATED_WITHDRAWAL'|'DELIVERED'|'IGNORED';
export interface NormalizedEmailEvent{provider:'SENDGRID'|'MAILGUN';eventId:string;ref:string|null;action:EmailFeedbackAction}
export class WebhookVerificationError extends Error{}

const fresh=(ts:string,now:number)=>{
 if(!/^\d{9,11}$/.test(ts))throw new WebhookVerificationError('Missing or malformed webhook timestamp');
 if(Math.abs(now/1000-Number(ts))>EMAIL_WEBHOOK_REPLAY_WINDOW_SECONDS)throw new WebhookVerificationError('Webhook timestamp outside replay window');
};
function publicKey(raw:string){
 const t=raw.trim();
 return t.startsWith('-----BEGIN')?createPublicKey(t):createPublicKey({key:Buffer.from(t,'base64'),format:'der',type:'spki'});
}
export function verifySendGridSignature(input:{publicKey:string|undefined;signature:unknown;timestamp:unknown;rawBody:Buffer|string;now?:number}){
 if(!input.publicKey)throw new WebhookVerificationError('SendGrid webhook verification key not configured');
 if(typeof input.signature!=='string'||typeof input.timestamp!=='string')throw new WebhookVerificationError('Missing SendGrid signature headers');
 fresh(input.timestamp,input.now??Date.now());
 let ok=false;
 try{ok=verify('sha256',Buffer.concat([Buffer.from(input.timestamp),Buffer.isBuffer(input.rawBody)?input.rawBody:Buffer.from(input.rawBody)]),publicKey(input.publicKey),Buffer.from(input.signature,'base64'));}
 catch{ok=false;}
 if(!ok)throw new WebhookVerificationError('Invalid SendGrid webhook signature');
}
export function verifyMailgunSignature(input:{signingKey:string|undefined;timestamp:unknown;token:unknown;signature:unknown;now?:number}){
 if(!input.signingKey)throw new WebhookVerificationError('Mailgun webhook signing key not configured');
 const {timestamp,token,signature}=input;
 if(typeof timestamp!=='string'||typeof token!=='string'||typeof signature!=='string'||token.length<10||token.length>200||!/^[a-f0-9]{64}$/.test(signature))
  throw new WebhookVerificationError('Missing Mailgun signature fields');
 fresh(timestamp,input.now??Date.now());
 const expected=createHmac('sha256',input.signingKey).update(timestamp+token).digest();
 if(!timingSafeEqual(expected,Buffer.from(signature,'hex')))throw new WebhookVerificationError('Invalid Mailgun webhook signature');
}
const str=(v:unknown,max=300)=>typeof v==='string'&&v.length>0&&v.length<=max?v:null;
const refOf=(v:unknown)=>{const s=str(v,128);return s&&/^[A-Za-z0-9_-]{12,128}$/.test(s)?s:null;};
const hash=(a:unknown[])=>createHash('sha256').update(JSON.stringify(a)).digest('hex');

/** SendGrid posts a JSON array of events. Generic "blocked"/deferred never proves permanent suppression. */
export function normalizeSendGridEvents(rawBody:Buffer|string):NormalizedEmailEvent[]{
 let parsed:unknown;
 try{parsed=JSON.parse(rawBody.toString());}catch{throw new WebhookVerificationError('SendGrid webhook body is not JSON');}
 if(!Array.isArray(parsed)||parsed.length>1000)throw new WebhookVerificationError('SendGrid webhook body must be an event array');
 return parsed.map(e=>{
  const r=(e&&typeof e==='object'?e:{}) as Record<string,unknown>;
  const event=r.event,type=r.type;
  const action:EmailFeedbackAction=event==='bounce'&&(type===undefined||type==='bounce')?'SIMULATED_HARD_BOUNCE':
   event==='spamreport'?'SIMULATED_COMPLAINT':
   event==='unsubscribe'||event==='group_unsubscribe'?'SIMULATED_WITHDRAWAL':
   event==='delivered'?'DELIVERED':'IGNORED';
  const eventId=str(r.sg_event_id,200)??hash(['sendgrid',r.sg_message_id,event,r.timestamp]);
  return{provider:'SENDGRID' as const,eventId,ref:refOf(r.medsol_ref),action};
 });
}
/** Mailgun posts {signature:{timestamp,token,signature},"event-data":{...}} as JSON. */
export function parseMailgunWebhook(rawBody:Buffer|string){
 let parsed:unknown;
 try{parsed=JSON.parse(rawBody.toString());}catch{throw new WebhookVerificationError('Mailgun webhook body is not JSON');}
 const r=(parsed&&typeof parsed==='object'?parsed:{}) as Record<string,unknown>;
 const sig=(r.signature&&typeof r.signature==='object'?r.signature:{}) as Record<string,unknown>;
 const d=(r['event-data']&&typeof r['event-data']==='object'?r['event-data']:{}) as Record<string,unknown>;
 const vars=(d['user-variables']&&typeof d['user-variables']==='object'?d['user-variables']:{}) as Record<string,unknown>;
 const event=d.event;
 const action:EmailFeedbackAction=event==='failed'&&d.severity==='permanent'?'SIMULATED_HARD_BOUNCE':
  event==='complained'?'SIMULATED_COMPLAINT':event==='unsubscribed'?'SIMULATED_WITHDRAWAL':
  event==='delivered'?'DELIVERED':'IGNORED';
 const token=sig.token;
 // event-data.id is NOT covered by the signature; the signed token is the only trustworthy id.
 const eventId=hash(['mailgun',token]);
 return{signature:{timestamp:typeof sig.timestamp==='number'?String(sig.timestamp):sig.timestamp,token,signature:sig.signature},
  event:{provider:'MAILGUN' as const,eventId,ref:refOf(vars.medsol_ref),action} satisfies NormalizedEmailEvent};
}
