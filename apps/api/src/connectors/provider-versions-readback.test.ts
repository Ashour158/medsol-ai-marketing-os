import {describe,expect,it} from 'vitest';
import type {HttpTransport} from './live-connector-transport.js';
import {MetaGraphSocialAdapter} from './social-meta.js';
import {LinkedInSocialAdapter} from './social-linkedin.js';
import {providerApiVersion,providerVersionStatuses,PROVIDER_API_VERSIONS} from './provider-api-versions.js';
import {liveConnectorStatuses} from './live-connector-status.service.js';
import {LiveConnectorsController} from '../controllers/live-connectors.controller.js';
import {LiveConnectorStatusService} from './live-connector-status.service.js';

const TOKEN='t'.repeat(32);
const env=(id:string,extra:Record<string,string>={})=>({MARKETING_EXTERNAL_EFFECTS_ENABLED:'true',MARKETING_LIVE_CONNECTORS:id,
 MARKETING_CONNECTOR_META_TOKEN:TOKEN,MARKETING_CONNECTOR_LINKEDIN_TOKEN:TOKEN,...extra});
const company=(id:string)=>({'features.killSwitchExternalEffects':false,'integrations.liveConnectors':[id]});
type Call={url:URL;init:RequestInit};
const fake=(calls:Call[],replies:unknown[]):HttpTransport=>async(url,init)=>{calls.push({url,init});return new Response(JSON.stringify(replies.shift()??{}),{status:200});};
const meta=(calls:Call[],replies:unknown[],extra:Record<string,string>={})=>new MetaGraphSocialAdapter({
 ctx:{env:env('social.meta',extra),companySettings:company('social.meta'),transport:fake(calls,replies)},accountRefFor:()=>'123456'});

describe('Meta readback requests fields by target',()=>{
 it('Facebook Page post: id,from,created_time and owner from `from`',async()=>{
  const calls:Call[]=[];
  const r=await meta(calls,[{id:'123456_98765',from:{id:'123456'},created_time:'2026-12-01T00:00:00+0000'}])
   .inspectRemotePost({connectionId:'c',remotePostRef:'123456_98765',target:'FACEBOOK_PAGE'});
  expect(calls[0]!.url.searchParams.get('fields')).toBe('id,from,created_time');
  expect(r.verifiedCustomerAccountRef).toBe('123456');
 });
 it('Instagram media: id,owner,timestamp and owner from `owner`; a `from` field is not trusted',async()=>{
  const calls:Call[]=[];
  const r=await meta(calls,[{id:'17890000000000',owner:{id:'123456'},timestamp:'2026-12-01T00:00:00+0000'}])
   .inspectRemotePost({connectionId:'c',remotePostRef:'17890000000000',target:'INSTAGRAM'});
  expect(calls[0]!.url.searchParams.get('fields')).toBe('id,owner,timestamp');
  expect(r.verifiedCustomerAccountRef).toBe('123456');
  await expect(meta([],[{id:'17890000000000',from:{id:'123456'}}]).inspectRemotePost({connectionId:'c',remotePostRef:'17890000000000',target:'INSTAGRAM'}))
   .rejects.toThrow('did not return the post owner');
 });
 it('infers the target from the id shape when not given',async()=>{
  const calls:Call[]=[];
  await meta(calls,[{id:'17890000000000',owner:{id:'123456'}}]).inspectRemotePost({connectionId:'c',remotePostRef:'17890000000000'});
  await meta(calls,[{id:'123456_1',from:{id:'123456'}}]).inspectRemotePost({connectionId:'c',remotePostRef:'123456_1234'});
  expect(calls.map(c=>c.url.searchParams.get('fields'))).toEqual(['id,owner,timestamp','id,from,created_time']);
 });
});

describe('provider API versions are configurable by server env',()=>{
 it('uses defaults, accepts valid overrides and ignores malformed ones',()=>{
  expect(providerApiVersion('meta.graph',{})).toBe('v25.0');
  expect(providerApiVersion('meta.graph',{MARKETING_META_GRAPH_API_VERSION:'v26.0'})).toBe('v26.0');
  expect(providerApiVersion('meta.graph',{MARKETING_META_GRAPH_API_VERSION:'../evil'})).toBe('v25.0');
  expect(providerApiVersion('linkedin.rest',{MARKETING_LINKEDIN_API_VERSION:'202610'})).toBe('202610');
  expect(providerApiVersion('google.ads',{MARKETING_GOOGLE_ADS_API_VERSION:'v22'})).toBe('v22');
  expect(providerApiVersion('google.analytics.data',{})).toBe('v1beta');
  expect(providerApiVersion('hubspot.crm',{MARKETING_HUBSPOT_CRM_API_VERSION:'v4'})).toBe('v4');
  for(const s of Object.values(PROVIDER_API_VERSIONS))expect(s.reviewBy).toMatch(/^\d{4}-\d{2}-\d{2}$/);
 });
 it('adapters use the override in URL and header',async()=>{
  const calls:Call[]=[];
  await meta(calls,[{id:'123456_1'}],{MARKETING_META_GRAPH_API_VERSION:'v26.0'}).publish({organizationId:'o',connectionId:'c',publicationId:'p',
   scopeDigest:'sha256:'+'a'.repeat(64),mediaDigest:'sha256:'+'a'.repeat(64),mediaObjectVersion:'v1',providerRequestId:'medsol-r',message:'Hi',expectedProviderAccountRef:'123456'});
  expect(calls[0]!.url.pathname).toBe('/v26.0/123456/feed');
  const li=new LinkedInSocialAdapter({ctx:{env:env('social.linkedin',{MARKETING_LINKEDIN_API_VERSION:'202610'}),companySettings:company('social.linkedin'),
   transport:fake(calls,[{id:'urn:li:share:1'}])},accountRefFor:()=>'7788'});
  await li.publish({organizationId:'o',connectionId:'c',publicationId:'p',scopeDigest:'sha256:'+'a'.repeat(64),mediaDigest:'sha256:'+'a'.repeat(64),
   mediaObjectVersion:'v1',providerRequestId:'medsol-r',message:'Hi',expectedProviderAccountRef:'7788'});
  expect((calls[1]!.init.headers as Record<string,string>)['linkedin-version']).toBe('202610');
 });
 it('status surfaces "version review needed" for defaults past reviewBy, and clears when the operator pins a version',()=>{
  const now=Date.parse('2026-12-06T00:00:00Z');
  const s=providerVersionStatuses({},now);
  expect(s.find(x=>x.key==='google.ads')).toMatchObject({version:'v19',source:'default',reviewNeeded:true});
  expect(s.find(x=>x.key==='meta.graph')).toMatchObject({reviewNeeded:false});
  expect(providerVersionStatuses({MARKETING_GOOGLE_ADS_API_VERSION:'v22'},now).find(x=>x.key==='google.ads')).toMatchObject({source:'env',reviewNeeded:false});
  expect(providerVersionStatuses({MARKETING_GOOGLE_ADS_API_VERSION:'bad'},now).find(x=>x.key==='google.ads')).toMatchObject({invalidOverride:true,reviewNeeded:true});
  const c=liveConnectorStatuses({},{});
  expect(c.find(x=>x.id==='ads.google')!.apiVersion).toMatchObject({version:'v19',reviewNeeded:true,text:expect.stringContaining('Version review needed')});
  expect(c.find(x=>x.id==='email.sendgrid')!.apiVersion).toBeNull();
 });
});

describe('LiveConnectorsController uses the injected status service',()=>{
 it('delegates to the DI-provided LiveConnectorStatusService',async()=>{
  const svc={list:async(id:unknown)=>({called:id})} as unknown as LiveConnectorStatusService;
  const c=new LiveConnectorsController(svc);
  expect(await c.list({identity:{organizationId:'o'}} as never,{})).toEqual({called:{organizationId:'o'}});
  await expect(c.list({identity:{}} as never,{x:1})).rejects.toThrow('Unexpected query fields');
 });
});
