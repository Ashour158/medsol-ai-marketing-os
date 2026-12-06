import {describe,expect,it} from 'vitest';
import {CampaignPublicationService} from '../campaign-publication.service.js';
import {exactCreativeScopeHash,type ExactCreativeScope} from '../exact-creative-scope.js';
import {ConnectorBlockedError,type HttpTransport} from './live-connector-transport.js';

const scope:ExactCreativeScope={assetId:'a1',revisionId:'r1',revisionVersion:1,brandId:'b1',renditionDigest:'sha256:'+'b'.repeat(64),
 sourceRef:'internal:creative-source/x',channel:'SOCIAL',destinationRef:'internal:connected-destination/d',audienceRef:'internal:audience-snapshot/a',
 policyVersion:'v1',scheduledAt:'2026-12-10T00:00:00.000Z',expiresAt:'2027-01-10T00:00:00.000Z'};
const digest=exactCreativeScopeHash(scope);
const identity={organizationId:'org1',userId:'u1',subject:'s1',role:'ADMIN'} as never;
const env={MARKETING_EXTERNAL_EFFECTS_ENABLED:'true',MARKETING_LIVE_CONNECTORS:'social.meta',MARKETING_CONNECTOR_META_TOKEN:'t'.repeat(32)};
function world(o:{settings?:Record<string,unknown>;requestedBy?:string}={}){
 const audits:{action:string;after:Record<string,unknown>}[]=[];const outbox:unknown[]=[];
 const pub={id:'pub1',organizationId:'org1',status:'PREPARED',version:1,approvalId:'ap1',scopeDigest:digest,
  campaignId:'c1',creativeAssetRevisionId:'r1',copyVariantId:'cv1',copyVariantVersion:2};
 const tx:Record<string,unknown>={
  $queryRaw:async()=>[],
  user:{findFirst:async()=>({role:'ADMIN',tenantRoleDefinitionId:null,templateKey:null})},
  auditEvent:{findFirst:async({where}:{where:{action:string}})=>{const a=audits.find(x=>x.action===where.action);return a?{after:a.after}:null;},
   create:async({data}:{data:{action:string;after:Record<string,unknown>}})=>{audits.push(data);return data;}},
  outboxEvent:{create:async({data}:{data:unknown})=>{outbox.push(data);return data;}},
  campaignPublication:{findFirst:async()=>({...pub}),updateMany:async({data}:{data:{status:string}})=>{pub.status=data.status;pub.version++;return{count:1};}},
  approval:{findFirst:async()=>({id:'ap1',scope,scopeDigest:digest,decidedBy:'checker',requestedBy:o.requestedBy??'maker'})},
  publicationAttempt:{count:async()=>0},
  settingsDocument:{findUnique:async()=>({values:o.settings??{'features.killSwitchExternalEffects':false,'integrations.liveConnectors':['social.meta']}})},
  integrationConnection:{findFirst:async()=>({id:'conn1',providerKey:'META_GRAPH',status:'VERIFIED'})},
  providerAccountObservation:{findFirst:async()=>({providerAccountRef:'123456',expiresAt:new Date(Date.now()+3600000)})},
  copyVariant:{findFirst:async()=>({content:{headline:'Open day',body:'Visit us',cta:'Book'}})}
 };
 const db={$transaction:async(fn:(t:unknown)=>unknown)=>fn(tx)};
 const svc=new CampaignPublicationService(db as never);
 (svc as unknown as {check:()=>Promise<unknown>}).check=async()=>({internalReady:true,reasons:[]});
 return{svc,audits,outbox,pub};
}
const transport=(calls:URL[],replies:Array<[number,unknown]>):HttpTransport=>async(u)=>{calls.push(u);const r=replies.shift()??[200,{}];return new Response(JSON.stringify(r[1]),{status:r[0]});};

describe('E16 live social dispatch in CampaignPublicationService',()=>{
 it('is blocked by default: nothing written, transport never called',async()=>{
  const w=world({settings:{}});const calls:URL[]=[];
  w.svc.connectorEnv={};w.svc.connectorTransport=transport(calls,[]);
  await expect(w.svc.dispatchLive('org1',identity,'pub1',1,'request-key-0001')).rejects.toThrow();
  expect(calls).toEqual([]);expect(w.audits).toEqual([]);expect(w.pub.status).toBe('PREPARED');
 });
 it('company not allowing the connector blocks even with deployment on',async()=>{
  const w=world({settings:{'features.killSwitchExternalEffects':false}});const calls:URL[]=[];
  w.svc.connectorEnv=env;w.svc.connectorTransport=transport(calls,[]);
  await expect(w.svc.dispatchLive('org1',identity,'pub1',1,'request-key-0001')).rejects.toBeInstanceOf(ConnectorBlockedError);
  expect(calls).toEqual([]);expect(w.audits).toEqual([]);
 });
 it('refuses maker = checker before any call',async()=>{
  const w=world({requestedBy:'checker'});const calls:URL[]=[];
  w.svc.connectorEnv=env;w.svc.connectorTransport=transport(calls,[]);
  await expect(w.svc.dispatchLive('org1',identity,'pub1',1,'request-key-0001')).rejects.toThrow(/Maker and checker/);
  expect(calls).toEqual([]);
 });
 it('persists intent before dispatch, records request id + outcome, is idempotent, readback verifies',async()=>{
  const w=world();const calls:URL[]=[];
  w.svc.connectorEnv=env;w.svc.connectorTransport=transport(calls,[[200,{id:'123456_77777'}],[200,{id:'123456_77777',from:{id:'123456'}}]]);
  const r=await w.svc.dispatchLive('org1',identity,'pub1',1,'request-key-0001');
  expect(r).toMatchObject({status:'OUTCOME_UNKNOWN',remoteDeliveryVerified:false,outcome:{transportOutcome:'HTTP_ACCEPTED_UNVERIFIED',remotePostRef:'123456_77777'}});
  expect(w.audits.map(a=>a.action)).toEqual(['CAMPAIGN_PROVIDER_LIVE_DISPATCH_INTENT','CAMPAIGN_PROVIDER_LIVE_DISPATCH_OUTCOME']);
  expect(w.audits[0]!.after.providerRequestId).toBe(r.providerRequestId);
  expect(w.pub.status).toBe('OUTCOME_UNKNOWN');expect(calls).toHaveLength(1);
  const again=await w.svc.dispatchLive('org1',identity,'pub1',1,'request-key-0001');
  expect(again.replayed).toBe(true);expect(calls).toHaveLength(1);
  await expect(w.svc.dispatchLive('org1',identity,'pub1',1,'other-key-00002')).rejects.toThrow(/different request key/);
  const v=await w.svc.verifyLiveDispatch('org1',identity,'pub1');
  expect(v).toMatchObject({remoteDeliveryVerified:true,observedAccountRef:'123456',status:'PUBLISHED_VERIFIED'});
  expect(w.pub.status).toBe('PUBLISHED_VERIFIED');
  expect((await w.svc.verifyLiveDispatch('org1',identity,'pub1')).replayed).toBe(true);
  expect(await w.svc.dispatchLive('org1',identity,'pub1',1,'request-key-0001'))
   .toMatchObject({replayed:true,remoteDeliveryVerified:true,status:'PUBLISHED_VERIFIED'});
  expect(calls).toHaveLength(2);
  expect(w.audits.at(-1)!.action).toBe('CAMPAIGN_PROVIDER_LIVE_READBACK_VERIFIED');
  expect(JSON.stringify(w.audits)).not.toContain('t'.repeat(32));
 });
 it('records a readback mismatch instead of verifying',async()=>{
  const w=world();const calls:URL[]=[];
  w.svc.connectorEnv=env;w.svc.connectorTransport=transport(calls,[[200,{id:'123456_77777'}],[200,{id:'123456_77777',from:{id:'999999'}}]]);
  await w.svc.dispatchLive('org1',identity,'pub1',1,'request-key-0001');
  expect((await w.svc.verifyLiveDispatch('org1',identity,'pub1')).remoteDeliveryVerified).toBe(false);
  expect(w.audits.at(-1)!.action).toBe('CAMPAIGN_PROVIDER_LIVE_READBACK_MISMATCH');
  expect(w.pub.status).toBe('OUTCOME_UNKNOWN');
 });
});
