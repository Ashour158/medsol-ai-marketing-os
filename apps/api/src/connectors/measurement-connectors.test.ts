import {describe,expect,it,vi,beforeEach} from 'vitest';
vi.mock('../tenant-role-policy.service.js',()=>({assertActorPermissionInTenantTransaction:vi.fn(async()=>undefined)}));
let settings:Record<string,unknown>={};
vi.mock('../settings.service.js',()=>({effectiveSettingsInTransaction:vi.fn(async()=>settings)}));
import type {HttpTransport} from './live-connector-transport.js';
import {parseGa4Report,ga4RunReportBody} from './analytics-ga4.js';
import {parseGoogleAdsStream,googleAdsQuery} from './ads-google.js';
import {parseMetaInsights} from './ads-meta.js';
import {parseHubspotPage} from './crm-hubspot.js';
import {decimalToMicros} from './ads-measurement-rows.js';
import {MeasurementSyncService,normalizeMeasurementSyncInput,normalizeForPersistence,measurementAccountAllowed} from './measurement-sync.service.js';
import {SOURCE_AUTHORITY_REVIEW,sourceAuthorityDigest,validateSourceAuthorityRequest} from '../source-authority.js';
import {assertActorPermissionInTenantTransaction} from '../tenant-role-policy.service.js';

const period={periodStart:'2026-10-01',periodEnd:'2026-10-31'};
const identity={organizationId:'org1',userId:'u1'} as never;
const allowedSettings=(id:string)=>({'features.killSwitchExternalEffects':false,'integrations.liveConnectors':[id],
 'integrations.measurementAccounts':['ads.google:1234567890','ads.meta:123456','analytics.ga4:987654','crm.hubspot:utm_campaign']});
const envFor=(id:string,cred:string,extra:Record<string,string>={})=>({MARKETING_EXTERNAL_EFFECTS_ENABLED:'true',MARKETING_LIVE_CONNECTORS:id,[cred]:'t'.repeat(24),...extra});
const authority=(sourceId:string,over:{decision?:string;validUntil?:string}={})=>{
 const validUntil=over.validUntil??new Date(Date.now()+86400000).toISOString();
 const scope=validateSourceAuthorityRequest(sourceId,{label:'Provider account used for measurement',
  statement:'Figures for the pilot campaigns are reported from this provider account',
  evidence:[{type:'PROVIDER_DOCUMENTATION',reference:'provider-account-export',digest:'sha256:'+'e'.repeat(64)}],
  covers:['impressions','clicks','leads','spend_micros'],validUntil},'maker',new Date(Date.parse(validUntil)-86400000));
 return{id:'authority-'+sourceId,objectType:SOURCE_AUTHORITY_REVIEW,objectId:sourceId,requestedBy:'maker',scope,
  scopeDigest:sourceAuthorityDigest(scope),decision:over.decision??'APPROVED',decidedBy:'verifier',decidedAt:new Date()};
};
function fakeDb(existing:Record<string,{value:bigint;campaignId:string;currency:string|null}>={},authorities:unknown[]|null=null){
 const created:Record<string,unknown>[]=[],audits:Record<string,unknown>[]=[];
 const tx={
  campaign:{findMany:vi.fn(async({where}:{where:{code:{in:string[]}}})=>[{id:'cA',code:'SPRING-26'},{id:'cB',code:'FALL-26'}].filter(c=>where.code.in.includes(c.code)))},
  marketingMetricObservation:{findUnique:vi.fn(async({where}:{where:{organizationId_sourceSystem_sourceRecordId_metricKey:{sourceRecordId:string;metricKey:string}}})=>{
   const k=where.organizationId_sourceSystem_sourceRecordId_metricKey;return existing[k.sourceRecordId+'|'+k.metricKey]??null;}),
   create:vi.fn(async({data}:{data:Record<string,unknown>})=>{created.push(data);return data;})},
  auditEvent:{create:vi.fn(async({data}:{data:Record<string,unknown>})=>{audits.push(data);return data;})},
  // E20 gate: every connector's own verified source, unless a test overrides the records.
  approval:{findMany:vi.fn(async()=>authorities??[authority('provider:ga4'),authority('provider:hubspot'),
   authority('provider:google-ads'),authority('provider:meta-ads')])},
  $queryRaw:vi.fn(async()=>[])
 };
 return{db:{$transaction:async(fn:(t:typeof tx)=>unknown)=>fn(tx)} as never,created,audits,tx};
}
const respond=(body:unknown,status=200,calls:{url:URL;init:RequestInit}[]=[]):HttpTransport=>async(url,init)=>{calls.push({url,init});return new Response(JSON.stringify(body),{status,headers:{'x-request-id':'req-1'}});};

describe('measurement adapters (pure parsing)',()=>{
 it('converts decimal amounts to micros without floats',()=>{
  expect(decimalToMicros('12.3456789')).toBe(12_345_678n);expect(decimalToMicros('-1')).toBe(0n);expect(decimalToMicros('abc')).toBe(0n);
 });
 it('GA4 maps conversions to leads, revenue in property currency, sessions unpersisted',()=>{
  expect(ga4RunReportBody({startDate:'a',endDate:'b'}).dimensions).toEqual([{name:'sessionCampaignName'}]);
  const rows=parseGa4Report({metadata:{currencyCode:'EGP'},rows:[{dimensionValues:[{value:'SPRING-26'}],metricValues:[{value:'120'},{value:'7'},{value:'1500.5'}]},
   {dimensionValues:[{value:'(not set)'}],metricValues:[{value:'9'},{value:'0'},{value:'0'}]}]});
  expect(rows).toEqual([{campaignKey:'SPRING-26',currency:'EGP',metrics:{leads:7n,reported_revenue_micros:1_500_500_000n},unpersisted:{sessions:'120'}}]);
 });
 it('Google Ads maps cost/impressions/clicks/conversions per campaign and account currency',()=>{
  expect(googleAdsQuery({startDate:'2026-10-01',endDate:'2026-10-31'})).toContain("BETWEEN '2026-10-01' AND '2026-10-31'");
  expect(parseGoogleAdsStream([{results:[{campaign:{name:'FALL-26'},customer:{currencyCode:'USD'},metrics:{costMicros:'2500000',impressions:'1000',clicks:'40',conversions:3.6}}]},
   {results:[{campaign:{name:'FALL-26'},customer:{currencyCode:'USD'},metrics:{costMicros:'500000',impressions:'10',clicks:'1',conversions:0}}]}]))
   .toEqual([{campaignKey:'FALL-26',currency:'USD',metrics:{spend_micros:3_000_000n,impressions:1010n,clicks:41n,leads:3n}}]);
 });
 it('Meta insights maps spend and lead actions',()=>{
  expect(parseMetaInsights({data:[{campaign_name:'X',account_currency:'kwd',spend:'10.5',impressions:'5',clicks:'2',actions:[{action_type:'lead',value:'3'},{action_type:'link_click',value:'2'}]}]}))
   .toEqual([{campaignKey:'X',currency:'KWD',metrics:{spend_micros:10_500_000n,impressions:5n,clicks:2n,leads:3n}}]);
 });
 it('HubSpot deals carry their own currency and contacts none',()=>{
  const p=parseHubspotPage({results:[{properties:{utm_campaign:'A',amount:'100',deal_currency_code:'EGP'}}],paging:{next:{after:'2'}}},'deals','utm_campaign');
  expect(p).toEqual({rows:[{campaignKey:'A',currency:'EGP',metrics:{qualified_leads:1n,reported_revenue_micros:100_000_000n}}],after:'2'});
  expect(normalizeForPersistence(p.rows).rows).toEqual([{campaignKey:'A',currency:null,metrics:{qualified_leads:1n}},{campaignKey:'A',currency:'EGP',metrics:{reported_revenue_micros:100_000_000n}}]);
 });
 it('never persists money without a currency',()=>{
  expect(normalizeForPersistence([{campaignKey:'A',currency:null,metrics:{spend_micros:5n,clicks:1n}}])).toEqual({rows:[{campaignKey:'A',currency:null,metrics:{clicks:1n}}],skippedMoneyWithoutCurrency:['A']});
 });
 it('validates input',()=>{
  expect(()=>normalizeMeasurementSyncInput({connectorId:'social.meta',...period,account:'1'})).toThrow('connectorId');
  expect(()=>normalizeMeasurementSyncInput({connectorId:'ads.meta',periodStart:'2026-01-01',periodEnd:'2026-12-01',account:'1'})).toThrow('93 days');
  expect(()=>normalizeMeasurementSyncInput({connectorId:'ads.meta',...period,account:'../x'})).toThrow('account');
 });
 it('requires periodEnd strictly before today (UTC)',()=>{
  const now=Date.parse('2026-11-15T23:30:00Z');
  expect(()=>normalizeMeasurementSyncInput({connectorId:'ads.meta',periodStart:'2026-11-01',periodEnd:'2026-11-15',account:'1'},now)).toThrow('before today');
  expect(()=>normalizeMeasurementSyncInput({connectorId:'ads.meta',periodStart:'2026-11-01',periodEnd:'2026-11-16',account:'1'},now)).toThrow('before today');
  expect(normalizeMeasurementSyncInput({connectorId:'ads.meta',periodStart:'2026-11-01',periodEnd:'2026-11-14',account:'1'},now).period.endDate).toBe('2026-11-14');
 });
 it('binds the account to the company registered list',()=>{
  const st={'integrations.measurementAccounts':['ads.google:123-456-7890','ads.meta:act_555555','analytics.ga4:42']};
  expect(measurementAccountAllowed(st,'ads.google','1234567890')).toBe(true);
  expect(measurementAccountAllowed(st,'ads.meta','555555')).toBe(true);
  expect(measurementAccountAllowed(st,'analytics.ga4','43')).toBe(false);
  expect(measurementAccountAllowed(st,'ads.meta','42')).toBe(false);
  expect(measurementAccountAllowed({},'analytics.ga4','42')).toBe(false);
 });
});

describe('MeasurementSyncService',()=>{
 beforeEach(()=>{settings={};vi.mocked(assertActorPermissionInTenantTransaction).mockClear();});
 it('is off by default: returns block reasons, never calls the provider, records nothing',async()=>{
  const {db,created,audits}=fakeDb(),calls:{url:URL;init:RequestInit}[]=[];
  const s=new MeasurementSyncService(db);s.env={};s.transport=respond({},200,calls);
  const r=await s.sync(identity,{connectorId:'ads.google',...period,account:'1234567890'});
  expect(r).toMatchObject({status:'BLOCKED',recorded:0,externalEffectsAuthorized:false});
  expect(r.blocks).toEqual(['DEPLOYMENT_EFFECTS_OFF','OPERATOR_NOT_ENABLED','CREDENTIAL_MISSING','COMPANY_GLOBAL_STOP_ON','COMPANY_NOT_ALLOWED']);
  expect(r.blockReasons).toHaveLength(5);expect(calls).toEqual([]);expect(created).toEqual([]);expect(audits).toEqual([]);
  expect(assertActorPermissionInTenantTransaction).toHaveBeenCalledWith(expect.anything(),identity,'MANAGE_CAMPAIGN');
 });
 it('when allowed: calls Google Ads searchStream, maps by campaign code, reports unmatched, records quarantined + audit',async()=>{
  settings=allowedSettings('ads.google');
  const {db,created,audits}=fakeDb(),calls:{url:URL;init:RequestInit}[]=[];
  const s=new MeasurementSyncService(db);s.env=envFor('ads.google','MARKETING_CONNECTOR_GOOGLE_ADS_TOKEN',{MARKETING_CONNECTOR_GOOGLE_ADS_DEVELOPER_TOKEN:'dev'});
  s.transport=respond([{results:[{campaign:{name:'SPRING-26'},customer:{currencyCode:'EGP'},metrics:{costMicros:'1000000',impressions:'50',clicks:'5',conversions:'1'}},
   {campaign:{name:'spring-26'},customer:{currencyCode:'EGP'},metrics:{costMicros:'9',impressions:'1',clicks:'1',conversions:'0'}}]}],200,calls);
  const r=await s.sync(identity,{connectorId:'ads.google',...period,account:'123-456-7890'});
  expect(calls[0]!.url.href).toBe('https://googleads.googleapis.com/v19/customers/1234567890/googleAds:searchStream');
  expect((calls[0]!.init.headers as Record<string,string>)['developer-token']).toBe('dev');
  expect(r).toMatchObject({status:'SYNCED',recorded:4,replayed:0,unmatched:['spring-26'],observationStatus:'QUARANTINED'});
  expect(created.map(c=>[c.metricKey,c.value,c.currency,c.status])).toEqual([['impressions',50n,null,'QUARANTINED'],['clicks',5n,null,'QUARANTINED'],['leads',1n,null,'QUARANTINED'],['spend_micros',1_000_000n,'EGP','QUARANTINED']]);
  expect(created.every(c=>c.campaignId==='cA'&&c.sourceSystem==='APPROVED_CONNECTOR_EXPORT'&&c.submittedBy==='u1')).toBe(true);
  expect(audits).toHaveLength(1);expect(audits[0]).toMatchObject({action:'MEASUREMENT_SYNC_RECORDED',after:expect.objectContaining({recorded:4,providerRequestIds:['req-1']})});
  expect(JSON.stringify(audits,(_k,v)=>typeof v==='bigint'?String(v):v)).not.toContain('t'.repeat(24));
 });
 it('is idempotent per campaign, provider and period; restatements are reported, not overwritten',async()=>{
  settings=allowedSettings('ads.meta');
  const sid='ads.meta:cB:2026-10-01_2026-10-31:';
  const {db,created}=fakeDb({[sid+'NONE|impressions']:{value:5n,campaignId:'cB',currency:null},[sid+'USD|spend_micros']:{value:1n,campaignId:'cB',currency:'USD'}});
  const s=new MeasurementSyncService(db);s.env=envFor('ads.meta','MARKETING_CONNECTOR_META_ADS_TOKEN');
  s.transport=respond({data:[{campaign_name:'FALL-26',account_currency:'USD',spend:'2',impressions:'5',clicks:'0',actions:[]}]});
  const r=await s.sync(identity,{connectorId:'ads.meta',...period,account:'act_123456'});
  expect(r).toMatchObject({replayed:1,conflicts:[{campaignCode:'FALL-26',metricKey:'spend_micros',currency:'USD'}]});
  expect(created.map(c=>c.metricKey)).toEqual(['clicks','leads']);
 });
 it('maps provider errors and records nothing',async()=>{
  settings=allowedSettings('analytics.ga4');
  const {db,created,audits}=fakeDb(),s=new MeasurementSyncService(db);s.env=envFor('analytics.ga4','MARKETING_CONNECTOR_GA4_TOKEN');
  s.transport=respond({error:'secret body'},403);
  await expect(s.sync(identity,{connectorId:'analytics.ga4',...period,account:'987654'})).rejects.toThrow('rejected the server credential');
  s.transport=respond({},429);
  await expect(s.sync(identity,{connectorId:'analytics.ga4',...period,account:'987654'})).rejects.toThrow('rate limit');
  s.transport=respond({},500);
  await expect(s.sync(identity,{connectorId:'analytics.ga4',...period,account:'987654'})).rejects.not.toThrow('secret body');
  expect(created).toEqual([]);expect(audits).toEqual([]);
 });
 it('HubSpot: searches contacts then deals with pagination on api.hubapi.com',async()=>{
  settings=allowedSettings('crm.hubspot');
  const {db,created}=fakeDb(),calls:{url:URL;init:RequestInit}[]=[];
  const pages=[{results:[{properties:{utm_campaign:'SPRING-26'}}],paging:{next:{after:'1'}}},{results:[{properties:{utm_campaign:'SPRING-26'}}]},
   {results:[{properties:{utm_campaign:'SPRING-26',amount:'50.25',deal_currency_code:'EGP'}},{properties:{utm_campaign:'NOPE'}}]}];
  const s=new MeasurementSyncService(db);s.env=envFor('crm.hubspot','MARKETING_CONNECTOR_HUBSPOT_TOKEN');
  s.transport=async(url,init)=>{calls.push({url,init});return new Response(JSON.stringify(pages[calls.length-1]),{status:200});};
  const r=await s.sync(identity,{connectorId:'crm.hubspot',...period,account:'utm_campaign'});
  expect(calls.map(c=>c.url.pathname)).toEqual(['/crm/v3/objects/contacts/search','/crm/v3/objects/contacts/search','/crm/v3/objects/deals/search']);
  expect(JSON.parse(String(calls[1]!.init.body)).after).toBe('1');
  expect(r.unmatched).toEqual(['NOPE']);
  expect(created.map(c=>[c.metricKey,c.value,c.currency])).toEqual([['leads',2n,null],['qualified_leads',1n,null],['reported_revenue_micros',50_250_000n,'EGP']]);
 });
 it('refuses an account another customer could own (not registered by this company) before any provider call',async()=>{
  settings=allowedSettings('analytics.ga4');
  const {db,created,audits}=fakeDb(),calls:{url:URL;init:RequestInit}[]=[];
  const s=new MeasurementSyncService(db);s.env=envFor('analytics.ga4','MARKETING_CONNECTOR_GA4_TOKEN');s.transport=respond({rows:[]},200,calls);
  await expect(s.sync(identity,{connectorId:'analytics.ga4',...period,account:'111111'})).rejects.toThrow(/not registered for your company/);
  expect(calls).toEqual([]);expect(created).toEqual([]);expect(audits).toEqual([]);
 });
 it('HubSpot: more pages after the cap -> TRUNCATED, nothing persisted',async()=>{
  settings=allowedSettings('crm.hubspot');
  const {db,created,audits}=fakeDb();let n=0;
  const s=new MeasurementSyncService(db);s.env=envFor('crm.hubspot','MARKETING_CONNECTOR_HUBSPOT_TOKEN');
  s.transport=async()=>{n++;return new Response(JSON.stringify({results:[{properties:{utm_campaign:'SPRING-26'}}],paging:{next:{after:String(n)}}}),{status:200});};
  const r=await s.sync(identity,{connectorId:'crm.hubspot',...period,account:'utm_campaign'});
  expect(r).toMatchObject({status:'TRUNCATED',recorded:0});expect((r as {message:string}).message).toMatch(/nothing was recorded/);
  expect(n).toBe(20);expect(created).toEqual([]);expect(audits).toEqual([]);
 });
 it('Meta Ads: a next link after 10 pages -> TRUNCATED, nothing persisted',async()=>{
  settings=allowedSettings('ads.meta');
  const {db,created}=fakeDb();let n=0;
  const s=new MeasurementSyncService(db);s.env=envFor('ads.meta','MARKETING_CONNECTOR_META_ADS_TOKEN');
  s.transport=async()=>{n++;return new Response(JSON.stringify({data:[{campaign_name:'FALL-26',account_currency:'USD',spend:'1',impressions:'1',clicks:'0',actions:[]}],
   paging:{next:'https://graph.facebook.com/v25.0/act_123456/insights?after='+n}}),{status:200});};
  const r=await s.sync(identity,{connectorId:'ads.meta',...period,account:'act_123456'});
  expect(r).toMatchObject({status:'TRUNCATED',recorded:0});expect(n).toBe(10);expect(created).toEqual([]);
 });
 it('GA4: rowCount above the returned rows -> TRUNCATED',async()=>{
  settings=allowedSettings('analytics.ga4');
  const {db,created}=fakeDb(),s=new MeasurementSyncService(db);s.env=envFor('analytics.ga4','MARKETING_CONNECTOR_GA4_TOKEN');
  s.transport=respond({rowCount:20000,rows:[{dimensionValues:[{value:'SPRING-26'}],metricValues:[{value:'1'},{value:'1'},{value:'0'}]}]});
  expect(await s.sync(identity,{connectorId:'analytics.ga4',...period,account:'987654'})).toMatchObject({status:'TRUNCATED'});
  expect(created).toEqual([]);
 });
});

describe('E20: measurement sync records only from a verified provider source',()=>{
 const sync=(authorities:unknown[])=>{
  const {db,created,audits}=fakeDb({},authorities);
  settings=allowedSettings('ads.google');
  const calls:{url:URL;init:RequestInit}[]=[];
  const s=new MeasurementSyncService(db);
  s.env=envFor('ads.google','MARKETING_CONNECTOR_GOOGLE_ADS_TOKEN',{MARKETING_CONNECTOR_GOOGLE_ADS_DEVELOPER_TOKEN:'dev'});
  s.transport=respond([{results:[{campaign:{name:'SPRING-26'},customer:{currencyCode:'EGP'},
   metrics:{costMicros:'1000000',impressions:'50',clicks:'5',conversions:'1'}}]}],200,calls);
  return{s,calls,created,audits};
 };
 it('refuses a provider with no authority record before any provider call',async()=>{
  const {s,calls,created}=sync([]);
  await expect(s.sync(identity,{connectorId:'ads.google',...period,account:'1234567890'}))
   .rejects.toThrow(/provider:google-ads is not a verified source for measurement sync from ads.google: no verification record exists/);
  expect(calls).toEqual([]);
  expect(created).toEqual([]);
 });
 it('refuses an expired or rejected authority',async()=>{
  const expired=sync([authority('provider:google-ads',{validUntil:new Date(Date.now()-1000).toISOString()})]);
  await expect(expired.s.sync(identity,{connectorId:'ads.google',...period,account:'1234567890'}))
   .rejects.toThrow(/the authority has expired/);
  const rejected=sync([authority('provider:google-ads',{decision:'REJECTED'})]);
  await expect(rejected.s.sync(identity,{connectorId:'ads.google',...period,account:'1234567890'}))
   .rejects.toThrow(/verification was rejected/);
  expect(expired.created).toEqual([]);
  expect(rejected.created).toEqual([]);
 });
 it('refuses a verification recorded for another provider',async()=>{
  const {s,created}=sync([authority('provider:meta-ads')]);
  await expect(s.sync(identity,{connectorId:'ads.google',...period,account:'1234567890'}))
   .rejects.toThrow(/no verification record exists/);
  expect(created).toEqual([]);
 });
 it('records when the provider has a standing verification',async()=>{
  const {s,calls,created}=sync([authority('provider:google-ads')]);
  const r=await s.sync(identity,{connectorId:'ads.google',...period,account:'1234567890'});
  expect(r).toMatchObject({status:'SYNCED',recorded:4});
  expect(calls).toHaveLength(1);
  expect(created).toHaveLength(4);
 });
});
