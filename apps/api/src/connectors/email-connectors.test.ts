import {describe,expect,it} from 'vitest';
import {createHmac,generateKeyPairSync,sign} from 'node:crypto';
import {sendLiveEmail,sendGridRequest,mailgunRequest} from './email-provider-adapters.js';
import {ConnectorBlockedError,type HttpTransport} from './live-connector-transport.js';
import {chooseEmailConnector,envMayAllowLiveEmail,LiveEmailSender,liveMessageRef,type LiveEmailSource} from './email-live-send.js';
import {normalizeSendGridEvents,parseMailgunWebhook,verifyMailgunSignature,verifySendGridSignature} from './email-webhook-verification.js';
import {EmailDeliveryFeedbackService,resolveWebhookTenant} from './email-delivery-feedback.service.js';

const env={MARKETING_EXTERNAL_EFFECTS_ENABLED:'true',MARKETING_LIVE_CONNECTORS:'email.sendgrid,email.mailgun',
 MARKETING_CONNECTOR_SENDGRID_KEY:'SG.'+'k'.repeat(30),MARKETING_CONNECTOR_MAILGUN_KEY:'m'.repeat(30),
 MARKETING_EMAIL_FROM:'news@mail.example.org',MARKETING_EMAIL_VERIFIED_SENDER_DOMAINS:'mail.example.org'};
const company={'features.killSwitchExternalEffects':false,'integrations.liveConnectors':['email.sendgrid','email.mailgun']};
const msg={ref:'mref_123456789abc',to:'a@example.com',from:'news@mail.example.org',subject:'Hi',text:'Body'};
type Call={url:URL;init:RequestInit};
const fake=(calls:Call[],res:()=>Response):HttpTransport=>async(url,init)=>{calls.push({url,init});return res();};

describe('E30 email adapters',()=>{
 it('build documented request shapes with our correlation ref',()=>{
  const sg=JSON.parse(sendGridRequest(msg).body);
  expect(sg.personalizations[0]).toEqual({to:[{email:'a@example.com'}],custom_args:{medsol_ref:msg.ref}});
  const mg=mailgunRequest(msg,'EU');
  expect(mg.url).toBe('https://api.eu.mailgun.net/v3/mail.example.org/messages');
  expect(new URLSearchParams(mg.body).get('v:medsol_ref')).toBe(msg.ref);
  expect(()=>sendGridRequest({...msg,subject:'a\r\nBcc: x@y.z'})).toThrow('subject');
 });
 it('is blocked by default and never calls the transport',async()=>{
  for(const connectorId of ['email.sendgrid','email.mailgun'] as const){
   const calls:Call[]=[];
   await expect(sendLiveEmail({connectorId,companySettings:{},env:{},transport:fake(calls,()=>new Response('',{status:202}))},msg)).rejects.toBeInstanceOf(ConnectorBlockedError);
   await expect(sendLiveEmail({connectorId,companySettings:{...company,'features.killSwitchExternalEffects':true},env,transport:fake(calls,()=>new Response('',{status:202}))},msg)).rejects.toBeInstanceOf(ConnectorBlockedError);
   expect(calls).toEqual([]);
  }
  expect(envMayAllowLiveEmail({})).toBe(false);
  expect(chooseEmailConnector({},{}).connectorId).toBeNull();
 });
 it('sends via SendGrid with bearer key and via Mailgun with basic auth when allowed',async()=>{
  const calls:Call[]=[];
  const sg=await sendLiveEmail({connectorId:'email.sendgrid',companySettings:company,env,transport:fake(calls,()=>new Response('',{status:202,headers:{'x-request-id':'req1','x-message-id':'sgmsg1'}}))},msg);
  expect(sg).toMatchObject({status:'PROVIDER_ACCEPTED',providerMessageId:'sgmsg1',providerRequestId:'req1',verifiedDelivery:false});
  expect(calls[0]!.url.href).toBe('https://api.sendgrid.com/v3/mail/send');
  expect((calls[0]!.init.headers as Record<string,string>).authorization).toBe('Bearer '+env.MARKETING_CONNECTOR_SENDGRID_KEY);
  const mg=await sendLiveEmail({connectorId:'email.mailgun',companySettings:company,env,transport:fake(calls,()=>new Response('{"id":"<abc@mg>","message":"Queued"}',{status:200}))},msg);
  expect(mg.providerMessageId).toBe('<abc@mg>');
  expect((calls[1]!.init.headers as Record<string,string>).authorization).toBe('Basic '+Buffer.from('api:'+env.MARKETING_CONNECTOR_MAILGUN_KEY).toString('base64'));
 });
 it('maps provider errors',async()=>{
  const run=(status:number)=>sendLiveEmail({connectorId:'email.sendgrid',companySettings:company,env,transport:fake([],()=>new Response('{"errors":[{"message":"secret detail"}]}',{status}))},msg);
  await expect(run(401)).rejects.toThrow('rejected the server credential');
  await expect(run(429)).rejects.toThrow('no automatic retry');
  await expect(run(503)).rejects.toThrow('outcome unknown');
  await expect(run(400)).rejects.toThrow(/refused the message \(HTTP 400\)$/);
 });
});

function fakeTx(){
 const receipts=new Map<string,{commandId:string;commandType:string;status:string;response:unknown}>();
 const consents:{contactId:string;action:string;sequence:number}[]=[];const audits:unknown[]=[];
 const tx={
  commandReceipt:{
   create:async({data}:any)=>{if(receipts.has(data.commandId))throw new Error('unique');receipts.set(data.commandId,data);return data;},
   findUnique:async({where}:any)=>receipts.get(where.organizationId_commandId.commandId)??null,
   update:async({where,data}:any)=>{const r=receipts.get(where.organizationId_commandId.commandId)!;Object.assign(r,data);return r;}},
  auditEvent:{create:async({data}:any)=>{audits.push(data);return data;}},
  marketingSyntheticConsent:{findFirst:async()=>consents.at(-1)??null,create:async({data}:any)=>{consents.push(data);return data;}},
 };
 return{tx:tx as any,receipts,consents,audits};
}
const source:LiveEmailSource={recipients:async(_t,_o,_b,ids)=>new Map(ids.map(id=>[id,id+'@example.com'])),content:async()=>({subject:'S',text:'T'})};
const planInput={organizationId:'org1',actorId:'u1',simulationId:'sim1',brandId:'b1',campaignId:'c1',contentDigest:'sha256:'+'a'.repeat(64),eligibleContactIds:['c-a','c-b'],senderPreflightPassed:true,companySettings:company};

describe('E30 live branch (WF17)',()=>{
 it('stays blocked without source, verified sender or preflight; nothing persisted',async()=>{
  const {tx,receipts}=fakeTx();
  const r=await new LiveEmailSender(null,env).plan(tx,{...planInput,senderPreflightPassed:false});
  expect(r.plan).toBeNull();expect(r.blocks).toEqual(['SENDER_PREFLIGHT_MISSING','LIVE_SOURCE_NOT_CONFIGURED']);
  const r2=await new LiveEmailSender(source,{...env,MARKETING_EMAIL_VERIFIED_SENDER_DOMAINS:''}).plan(tx,planInput);
  expect(r2.blocks).toEqual(['SENDER_DOMAIN_NOT_VERIFIED']);
  const r3=await new LiveEmailSender(source,{}).plan(tx,planInput);
  expect(r3.blocks).toContain('NO_CONNECTOR_ALLOWED');
  expect(receipts.size).toBe(0);
 });
 it('persists intent before dispatch, records provider ids, and refuses duplicate intent',async()=>{
  const {tx,receipts,audits}=fakeTx();const calls:Call[]=[];
  const sender=new LiveEmailSender(source,env,fake(calls,()=>new Response('',{status:202,headers:{'x-request-id':'rq'}})));
  const {plan}=await sender.plan(tx,planInput);
  expect([...receipts.values()].map(r=>r.status)).toEqual(['DISPATCH_PENDING','DISPATCH_PENDING']);
  expect(calls).toHaveLength(0);
  const sent=await sender.dispatch(plan!,company);
  expect(calls).toHaveLength(2);
  expect(await sender.record(tx,'org1','sim1',sent)).toEqual({accepted:2,failed:0});
  const row=receipts.get('email-live:'+liveMessageRef('org1','sim1','c-a'))!;
  expect(row.status).toBe('PROVIDER_ACCEPTED');expect(row.response).toMatchObject({providerRequestId:'rq',verifiedDelivery:false});
  expect(JSON.stringify([...receipts.values(),...audits])).not.toContain('@example.com');
  await expect(sender.plan(tx,planInput)).rejects.toThrow('unique');
 });
});

describe('E31 signed delivery feedback',()=>{
 const now=1_800_000_000_000,ts=String(now/1000);
 it('verifies SendGrid ECDSA signatures with replay window',()=>{
  const {privateKey,publicKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
  const pk=publicKey.export({format:'der',type:'spki'}).toString('base64');
  const body='[{"event":"bounce","type":"bounce","sg_event_id":"e1","medsol_ref":"mref_123456789abc"}]';
  const signature=sign('sha256',Buffer.from(ts+body),privateKey).toString('base64');
  expect(()=>verifySendGridSignature({publicKey:pk,signature,timestamp:ts,rawBody:body,now})).not.toThrow();
  expect(()=>verifySendGridSignature({publicKey:pk,signature,timestamp:ts,rawBody:body.replace('e1','e2'),now})).toThrow('Invalid');
  expect(()=>verifySendGridSignature({publicKey:pk,signature,timestamp:ts,rawBody:body,now:now+301_000})).toThrow('replay');
  expect(()=>verifySendGridSignature({publicKey:undefined,signature,timestamp:ts,rawBody:body,now})).toThrow('not configured');
  expect(normalizeSendGridEvents(body)).toEqual([{provider:'SENDGRID',eventId:'e1',ref:'mref_123456789abc',action:'SIMULATED_HARD_BOUNCE'}]);
  expect(normalizeSendGridEvents('[{"event":"bounce","type":"blocked"}]')[0]!.action).toBe('IGNORED');
 });
 it('verifies Mailgun HMAC with replay window',()=>{
  const key='signing-key-xyz',token='t'.repeat(50);
  const signature=createHmac('sha256',key).update(ts+token).digest('hex');
  const body=JSON.stringify({signature:{timestamp:Number(ts),token,signature},'event-data':{id:'ev1',event:'complained','user-variables':{medsol_ref:'mref_123456789abc'}}});
  const p=parseMailgunWebhook(body);
  expect(p.event).toEqual({provider:'MAILGUN',eventId:expect.stringMatching(/^[a-f0-9]{64}$/),ref:'mref_123456789abc',action:'SIMULATED_COMPLAINT'});
  // event-data.id is unsigned: changing it must not change the dedupe id
  expect(parseMailgunWebhook(body.replace('"ev1"','"ev2"')).event.eventId).toBe(p.event.eventId);
  expect(()=>verifyMailgunSignature({signingKey:key,...p.signature,now})).not.toThrow();
  expect(()=>verifyMailgunSignature({signingKey:'other',...p.signature,now})).toThrow('Invalid');
  expect(()=>verifyMailgunSignature({signingKey:key,...p.signature,now:now-600_000})).toThrow('replay');
 });
 it('derives tenant only from the server route mapping',()=>{
  const e={MARKETING_EMAIL_WEBHOOK_ROUTES:JSON.stringify({['r'.repeat(30)]:{organizationId:'org1',provider:'mailgun'}})};
  expect(resolveWebhookTenant(e,'mailgun','r'.repeat(30))).toBe('org1');
  expect(()=>resolveWebhookTenant(e,'sendgrid','r'.repeat(30))).toThrow('Unknown');
  expect(()=>resolveWebhookTenant({},'mailgun','r'.repeat(30))).toThrow('Unknown');
 });
 it('rejects unsigned webhooks before any database access',async()=>{
  const svc=new EmailDeliveryFeedbackService({} as any);
  svc.env={MARKETING_EMAIL_WEBHOOK_ROUTES:JSON.stringify({['r'.repeat(30)]:{organizationId:'org1',provider:'mailgun'}}),MARKETING_MAILGUN_WEBHOOK_SIGNING_KEY:'k'};
  await expect(svc.receive('mailgun','r'.repeat(30),Buffer.from('{"signature":{}}'),{})).rejects.toThrow('Missing Mailgun signature');
 });
 it('applies feedback to suppression ledger idempotently and drops unmatched refs',async()=>{
  const {tx,receipts,consents}=fakeTx();
  const ref='mref_123456789abc';
  receipts.set('email-live:'+ref,{commandId:'email-live:'+ref,commandType:'EmailProviderMessage',status:'PROVIDER_ACCEPTED',response:{contactId:'c-a'}});
  const svc=new EmailDeliveryFeedbackService({} as any);
  const ev={provider:'SENDGRID' as const,eventId:'e1',ref,action:'SIMULATED_COMPLAINT' as const};
  expect(await svc.apply(tx,'org1',[ev,ev,{...ev,eventId:'e2',ref:'mref_unknown_00000'},{...ev,eventId:'e3',action:'DELIVERED'}])).toEqual({received:4,applied:2,duplicates:1,unmatched:1,ignored:0});
  expect(consents).toMatchObject([{contactId:'c-a',action:'SIMULATED_COMPLAINT',sequence:1}]);
  expect(receipts.get('email-live:'+ref)!.status).toBe('PROVIDER_REPORTED_DELIVERED');
 });
 it('rejects a Mailgun token replay even with a new event id and different event, applying nothing',async()=>{
  const {tx,receipts,consents}=fakeTx();(tx as any).$queryRaw=async()=>[];
  const ref='mref_123456789abc';
  receipts.set('email-live:'+ref,{commandId:'email-live:'+ref,commandType:'EmailProviderMessage',status:'PROVIDER_ACCEPTED',response:{contactId:'c-a'}});
  const svc=new EmailDeliveryFeedbackService({$transaction:async(fn:any)=>fn(tx)} as any);
  const route='r'.repeat(30),key='signing-key-xyz',token='k'.repeat(50);
  svc.env={MARKETING_EMAIL_WEBHOOK_ROUTES:JSON.stringify({[route]:{organizationId:'org1',provider:'mailgun'}}),MARKETING_MAILGUN_WEBHOOK_SIGNING_KEY:key};
  const signature=createHmac('sha256',key).update(ts+token).digest('hex');
  const body=(id:string,event:string)=>Buffer.from(JSON.stringify({signature:{timestamp:Number(ts),token,signature},
   'event-data':{id,event,severity:'permanent','user-variables':{medsol_ref:ref}}}));
  expect(await svc.receive('mailgun',route,body('ev1','delivered'),{},now)).toMatchObject({applied:1,replayRejected:false});
  const replay=await svc.receive('mailgun',route,body('ev-new','complained'),{},now);
  expect(replay).toMatchObject({applied:0,duplicates:1,replayRejected:true});
  expect(consents).toEqual([]);
  expect([...receipts.keys()].some(k=>k.startsWith('email-webhook-token:')&&!k.includes(token))).toBe(true);
 });
});
