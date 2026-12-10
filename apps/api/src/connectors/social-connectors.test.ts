import {describe,expect,it} from 'vitest';
import {ConflictException} from '@nestjs/common';
import {ConnectorBlockedError,type HttpTransport} from './live-connector-transport.js';
import {MetaGraphSocialAdapter} from './social-meta.js';
import {LinkedInSocialAdapter} from './social-linkedin.js';
import {socialAdapterFor} from './social-adapters.js';
import {readMetaPageDiscussions} from './listening-meta.js';

const TOKEN='t'.repeat(32);
const env=(id:string)=>({MARKETING_EXTERNAL_EFFECTS_ENABLED:'true',MARKETING_LIVE_CONNECTORS:id,
 MARKETING_CONNECTOR_META_TOKEN:TOKEN,MARKETING_CONNECTOR_LINKEDIN_TOKEN:TOKEN});
const company=(id:string)=>({'features.killSwitchExternalEffects':false,'integrations.liveConnectors':[id]});
type Call={url:URL;init:RequestInit};
const fake=(calls:Call[],replies:Array<[number,unknown]|Error>):HttpTransport=>async(url,init)=>{
 calls.push({url,init});const r=replies.shift()??[200,{}];
 if(r instanceof Error)throw r;
 return new Response(JSON.stringify(r[1]),{status:r[0],headers:{'x-fb-trace-id':'trace-1'}});
};
const payload={organizationId:'org1',connectionId:'conn1',publicationId:'pub1',scopeDigest:'sha256:'+'a'.repeat(64),
 mediaDigest:'sha256:'+'a'.repeat(64),mediaObjectVersion:'v1',providerRequestId:'medsol-req-1',message:'Approved copy'};
const meta=(calls:Call[],replies:Array<[number,unknown]|Error>,id='social.meta',blocked=false)=>new MetaGraphSocialAdapter({
 ctx:{env:blocked?{}:env(id),companySettings:company(id),transport:fake(calls,replies)},accountRefFor:()=>'123456'});
const linkedin=(calls:Call[],replies:Array<[number,unknown]|Error>,blocked=false)=>new LinkedInSocialAdapter({
 ctx:{env:env('social.linkedin'),companySettings:blocked?{}:company('social.linkedin'),transport:fake(calls,replies)},accountRefFor:()=>'7788'});

describe('E16 social.meta adapter',()=>{
 it('is blocked by default and never touches the transport',async()=>{
  const calls:Call[]=[];
  await expect(meta(calls,[],'social.meta',true).publish({...payload,expectedProviderAccountRef:'123456'})).rejects.toBeInstanceOf(ConnectorBlockedError);
  await expect(meta(calls,[],'social.meta',true).inspectRemotePost({connectionId:'conn1',remotePostRef:'123456_99999'})).rejects.toBeInstanceOf(ConnectorBlockedError);
  expect(calls).toEqual([]);
 });
 it('posts approved copy to the page feed with the idempotency key; accepted is not verified',async()=>{
  const calls:Call[]=[];
  const out=await meta(calls,[[200,{id:'123456_98765'}]]).publish({...payload,expectedProviderAccountRef:'123456'});
  expect(calls).toHaveLength(1);
  expect(calls[0]!.url.href).toBe('https://graph.facebook.com/v25.0/123456/feed');
  expect(calls[0]!.init.method).toBe('POST');
  expect(JSON.parse(String(calls[0]!.init.body))).toEqual({message:'Approved copy'});
  const h=calls[0]!.init.headers as Record<string,string>;
  expect(h['idempotency-key']).toBe('medsol-req-1');expect(h.authorization).toBe('Bearer '+TOKEN);
  expect(out).toMatchObject({providerKey:'META_GRAPH',transportOutcome:'HTTP_ACCEPTED_UNVERIFIED',remotePostRef:'123456_98765',
   providerRequestId:'medsol-req-1',providerTraceRef:'trace-1',remoteDeliveryVerified:false});
 });
 it('publishes Instagram in two steps only with a public media URL',async()=>{
  const calls:Call[]=[];
  await expect(meta(calls,[]).publish({...payload,expectedProviderAccountRef:'123456',target:'INSTAGRAM'})).rejects.toThrow(/media URL/);
  const out=await meta(calls,[[200,{id:'5555'}],[200,{id:'6666'}]]).publish({...payload,expectedProviderAccountRef:'123456',target:'INSTAGRAM',mediaUrl:'https://cdn.example/x.jpg'});
  expect(calls.map(c=>c.url.pathname)).toEqual(['/v25.0/123456/media','/v25.0/123456/media_publish']);
  expect(JSON.parse(String(calls[1]!.init.body))).toEqual({creation_id:'5555'});
  expect(out.remotePostRef).toBe('6666');
 });
 it('maps provider errors and transport failures without throwing raw bodies',async()=>{
  const calls:Call[]=[];
  const a=meta(calls,[[400,{error:{message:'secret detail'}}],[503,{}],Object.assign(new Error('t'),{name:'TimeoutError'})]);
  const p={...payload,expectedProviderAccountRef:'123456'};
  expect((await a.publish(p)).transportOutcome).toBe('HTTP_REJECTED_UNVERIFIED');
  expect((await a.publish(p)).transportOutcome).toBe('SERVER_ERROR');
  expect((await a.publish(p)).transportOutcome).toBe('TIMEOUT');
  await expect(meta(calls,[[401,{}]]).inspectRemotePost({connectionId:'c',remotePostRef:'123456_1234'})).rejects.toBeInstanceOf(ConflictException);
  await expect(meta(calls,[]).publish({...p,expectedProviderAccountRef:'999999'})).rejects.toThrow(/does not match/);
 });
 it('reads back the post owner with GET only and reads granted scopes',async()=>{
  const calls:Call[]=[];
  const r=await meta(calls,[[200,{id:'123456_98765',from:{id:'123456'}}]]).inspectRemotePost({connectionId:'conn1',remotePostRef:'123456_98765'});
  expect(calls[0]!.init.method).toBe('GET');
  expect(r).toMatchObject({verifiedCustomerAccountRef:'123456',remotePostRef:'123456_98765',observedMediaDigest:'provider:not-observable'});
  const cap=await meta(calls,[[200,{data:[{permission:'pages_manage_posts',status:'granted'},{permission:'instagram_content_publish',status:'declined'}]}]]).inspectAccountCapability('conn1');
  expect(cap.officialCapabilities).toEqual(['PUBLISH_PAGE_POST']);
 });
});

describe('E16 social.linkedin adapter',()=>{
 it('is blocked when the company has not allowed it',async()=>{
  const calls:Call[]=[];
  await expect(linkedin(calls,[],true).publish({...payload,expectedProviderAccountRef:'7788'})).rejects.toBeInstanceOf(ConnectorBlockedError);
  expect(calls).toEqual([]);
 });
 it('creates an organization post with versioned headers',async()=>{
  const calls:Call[]=[];
  const out=await linkedin(calls,[[201,{id:'urn:li:share:123'}]]).publish({...payload,expectedProviderAccountRef:'7788'});
  expect(calls[0]!.url.href).toBe('https://api.linkedin.com/rest/posts');
  const h=calls[0]!.init.headers as Record<string,string>;
  expect(h['linkedin-version']).toBe('202608');expect(h['x-restli-protocol-version']).toBe('2.0.0');
  expect(JSON.parse(String(calls[0]!.init.body))).toMatchObject({author:'urn:li:organization:7788',commentary:'Approved copy',lifecycleState:'PUBLISHED'});
  expect(out).toMatchObject({transportOutcome:'HTTP_ACCEPTED_UNVERIFIED',remotePostRef:'urn:li:share:123',remoteDeliveryVerified:false});
  expect((await linkedin(calls,[[422,{}]]).publish({...payload,expectedProviderAccountRef:'7788'})).transportOutcome).toBe('HTTP_REJECTED_UNVERIFIED');
 });
 it('reads back author and admin capability',async()=>{
  const calls:Call[]=[];
  const r=await linkedin(calls,[[200,{id:'urn:li:share:123',author:'urn:li:organization:7788'}]]).inspectRemotePost({connectionId:'c',remotePostRef:'urn:li:share:123'});
  expect(calls[0]!.url.pathname).toBe('/rest/posts/urn%3Ali%3Ashare%3A123');
  expect(r.verifiedCustomerAccountRef).toBe('7788');
  const cap=await linkedin(calls,[[200,{elements:[{organization:'urn:li:organization:7788',role:'ADMINISTRATOR',state:'APPROVED'}]}]]).inspectAccountCapability('c');
  expect(cap.officialCapabilities).toEqual(['PUBLISH_ORG_POST']);
 });
 it('factory picks the adapter by provider key',()=>{
  const o={ctx:{companySettings:{}},accountRefFor:()=>'1'};
  expect(socialAdapterFor('META_GRAPH',o).providerKey).toBe('META_GRAPH');
  expect(socialAdapterFor('LINKEDIN',o).providerKey).toBe('LINKEDIN');
 });
});

describe('E17/WF36 listening.meta',()=>{
 it('is off by default (social.meta permission does not enable listening)',async()=>{
  const calls:Call[]=[];
  await expect(readMetaPageDiscussions('org1','123456',{ctx:{env:env('social.meta'),companySettings:company('social.meta'),transport:fake(calls,[])}})).rejects.toBeInstanceOf(ConnectorBlockedError);
  expect(calls).toEqual([]);
 });
 it('reads comments and mentions with GET only into the triage intake',async()=>{
  const calls:Call[]=[];
  const out=await readMetaPageDiscussions('org1','123456',{ctx:{env:env('listening.meta'),companySettings:company('listening.meta'),transport:fake(calls,[
   [200,{data:[{id:'123456_1',comments:{data:[{id:'1_2',message:'When does the clinic open?',created_time:'2026-12-01T10:00:00+0000'},{id:'bad id',message:'x'}]}}]}],
   [200,{data:[{id:'777_8',message:'Great event @page'},{id:'9_9'}]}]])}});
  expect(calls.every(c=>c.init.method==='GET')).toBe(true);
  expect(calls.map(c=>c.url.pathname)).toEqual(['/v25.0/123456/feed','/v25.0/123456/tagged']);
  expect(out.map(o=>[o.discussionId,o.source])).toEqual([['meta-comment-1_2','PAGE_COMMENT'],['meta-mention-777_8','PAGE_MENTION']]);
  expect(out[0]!.triage).toBeTruthy();expect(out[0]!.readOnly).toBe(true);
 });
});
