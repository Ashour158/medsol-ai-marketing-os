import {BadRequestException,ForbiddenException,Injectable} from '@nestjs/common';
import {Prisma} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {liveConnectorDecision,CONNECTOR_BLOCK_TEXT} from '@medsol/contracts';
import type {VerifiedIdentity} from '../oidc-identity.js';
import {PrismaService,withMarketingTenant} from '../prisma.service.js';
import {assertActorPermissionInTenantTransaction} from '../tenant-role-policy.service.js';
import {effectiveSettingsInTransaction} from '../settings.service.js';
import type {HttpTransport} from './live-connector-transport.js';
import {mergeRows,type MeasurementMetricKey,type MeasurementPeriod,type ProviderMeasurementRow} from './ads-measurement-rows.js';
import {fetchGa4,GA4_CONNECTOR} from './analytics-ga4.js';
import {fetchHubspot,HUBSPOT_CONNECTOR} from './crm-hubspot.js';
import {fetchGoogleAds,GOOGLE_ADS_CONNECTOR} from './ads-google.js';
import {fetchMetaAds,META_ADS_CONNECTOR} from './ads-meta.js';
import {SourceAuthorityService} from '../source-authority.service.js';

/**
 * E20/WF65 (analytics), E09/E35/WF33 (CRM), WF34 (ads): on-demand, read-only measurement sync.
 * - Off by default: when liveConnectorDecision blocks, returns the block reasons and records nothing (no provider call).
 * - Mapping is explicit: provider campaign key (utm_campaign / campaign name / CRM property) === Campaign.code. Unmatched rows are reported, never guessed.
 * - Rows become MarketingMetricObservation (sourceSystem APPROVED_CONNECTOR_EXPORT, status QUARANTINED) in the provider's
 *   own currency; nothing is converted. An independent reviewer still has to review them (maker != checker) before they count.
 * - Idempotent per (campaign, connector, period, currency, metric): a replay with equal values is a no-op; a provider restatement is reported as a conflict, never overwritten.
 * - Audited in the same transaction. Provider bodies and credentials are never persisted or logged; provider request ids are.
 */
export const MEASUREMENT_CONNECTORS=[GA4_CONNECTOR,HUBSPOT_CONNECTOR,GOOGLE_ADS_CONNECTOR,META_ADS_CONNECTOR] as const;
export type MeasurementConnectorId=typeof MEASUREMENT_CONNECTORS[number];
/** E20: the verified source each connector's figures must come from. Nothing is recorded without it. */
export const MEASUREMENT_SOURCES:Readonly<Record<MeasurementConnectorId,string>>={
 [GA4_CONNECTOR]:'provider:ga4',[HUBSPOT_CONNECTOR]:'provider:hubspot',
 [GOOGLE_ADS_CONNECTOR]:'provider:google-ads',[META_ADS_CONNECTOR]:'provider:meta-ads'};
export interface MeasurementSyncInput{connectorId:MeasurementConnectorId;period:MeasurementPeriod;account:string}
const SOURCE_SYSTEM='APPROVED_CONNECTOR_EXPORT';
const DAY=/^\d{4}-\d{2}-\d{2}$/;
export function normalizeMeasurementSyncInput(raw:unknown,now=Date.now()):MeasurementSyncInput{
 const b=raw&&typeof raw==='object'?raw as Record<string,unknown>:{};
 const connectorId=b.connectorId;
 if(typeof connectorId!=='string'||!(MEASUREMENT_CONNECTORS as readonly string[]).includes(connectorId))
  throw new BadRequestException('connectorId must be one of '+MEASUREMENT_CONNECTORS.join(', '));
 const startDate=b.periodStart,endDate=b.periodEnd;
 if(typeof startDate!=='string'||typeof endDate!=='string'||!DAY.test(startDate)||!DAY.test(endDate))
  throw new BadRequestException('periodStart and periodEnd must be YYYY-MM-DD');
 const s=Date.parse(startDate+'T00:00:00Z'),e=Date.parse(endDate+'T00:00:00Z');
 if(!Number.isFinite(s)||!Number.isFinite(e)||e<s||e-s>92*86400000||s<now-3*365*86400000)
  throw new BadRequestException('Period must be a past range of at most 93 days within the last 3 years');
 // Providers still restate the current (and partial) day; only complete UTC days are imported.
 const todayUtc=Math.floor(now/86400000)*86400000;
 if(e>=todayUtc)throw new BadRequestException('periodEnd must be before today (UTC); today\'s figures are not final yet');
 const account=typeof b.account==='string'?b.account.trim():'';
 if(!/^[A-Za-z0-9_-]{1,100}$/.test(account))
  throw new BadRequestException('account is required: GA4 property id, Google Ads customer id, Meta ad account id, or HubSpot campaign property name');
 return{connectorId:connectorId as MeasurementConnectorId,period:{startDate,endDate},account};
}
const accountKey=(connectorId:string,account:string)=>{
 const a=account.trim();
 if(connectorId===GOOGLE_ADS_CONNECTOR)return a.replace(/-/g,'');
 if(connectorId===META_ADS_CONNECTOR)return a.replace(/^act_/,'');
 return a;
};
/** The account is caller-chosen, while credentials are deployment-wide: only accounts the company registered in
 * integrations.measurementAccounts ('<connectorId>:<account>') may be read. */
export function measurementAccountAllowed(settings:Readonly<Record<string,unknown>>,connectorId:string,account:string):boolean{
 const list=Array.isArray(settings['integrations.measurementAccounts'])?settings['integrations.measurementAccounts'] as unknown[]:[];
 const want=accountKey(connectorId,account);
 return list.some(v=>{
  if(typeof v!=='string')return false;
  const i=v.indexOf(':');
  return i>0&&v.slice(0,i)===connectorId&&accountKey(connectorId,v.slice(i+1))===want;
 });
}
/** Count metrics never carry a currency; money metrics keep the provider currency or are skipped. */
export function normalizeForPersistence(rows:ProviderMeasurementRow[]){
 const kept:ProviderMeasurementRow[]=[],skippedMoneyWithoutCurrency:string[]=[];
 for(const r of rows){
  const {spend_micros,reported_revenue_micros,...counts}=r.metrics;
  kept.push({campaignKey:r.campaignKey,currency:null,metrics:counts,...(r.unpersisted?{unpersisted:r.unpersisted}:{})});
  const money={...(spend_micros!==undefined?{spend_micros}:{}),...(reported_revenue_micros!==undefined?{reported_revenue_micros}:{})};
  if(!Object.keys(money).length)continue;
  if(r.currency)kept.push({campaignKey:r.campaignKey,currency:r.currency,metrics:money});
  else if(Object.values(money).some(v=>v>0n))skippedMoneyWithoutCurrency.push(r.campaignKey);
 }
 return{rows:mergeRows(kept),skippedMoneyWithoutCurrency:[...new Set(skippedMoneyWithoutCurrency)]};
}
export const measurementSourceRecordId=(connectorId:string,campaignId:string,p:MeasurementPeriod,currency:string|null)=>
 `${connectorId}:${campaignId}:${p.startDate}_${p.endDate}:${currency??'NONE'}`;

@Injectable()
export class MeasurementSyncService{
 /** Tests inject env/transport; production uses process.env and fetch through connectorRequest. */
 env:Readonly<Record<string,string|undefined>>=process.env;
 transport:HttpTransport|undefined;
 constructor(private readonly db:PrismaService){}
 private fetchRows(input:MeasurementSyncInput,companySettings:Record<string,unknown>){
  const ctx={companySettings,env:this.env,...(this.transport?{transport:this.transport}:{})};
  switch(input.connectorId){
   case GA4_CONNECTOR:return fetchGa4(ctx,input.account,input.period);
   case HUBSPOT_CONNECTOR:return fetchHubspot(ctx,input.account,input.period);
   case GOOGLE_ADS_CONNECTOR:return fetchGoogleAds(ctx,input.account,input.period);
   case META_ADS_CONNECTOR:return fetchMetaAds(ctx,input.account,input.period);
  }
 }
 async sync(identity:VerifiedIdentity,raw:unknown){
  const input=normalizeMeasurementSyncInput(raw);
  if(!identity?.organizationId||!identity.userId)throw new ForbiddenException('Verified identity required');
  const org=identity.organizationId;
  const companySettings=await withMarketingTenant(this.db,org,async tx=>{
   await assertActorPermissionInTenantTransaction(tx,identity,'MANAGE_CAMPAIGN');
   // E20: a provider figure is recorded only from a source an independent verifier marked verified.
   // Refused before the provider is called, with the record's own reason.
   await SourceAuthorityService.requireVerifiedIn(tx,org,MEASUREMENT_SOURCES[input.connectorId],
    'measurement sync from '+input.connectorId);
   return effectiveSettingsInTransaction(tx,org);
  });
  const base={connectorId:input.connectorId,period:input.period,readOnly:true,adSpendWritesAuthorized:false,externalEffectsAuthorized:false};
  const decision=liveConnectorDecision(input.connectorId,this.env,companySettings);
  if(!decision.allowed)return{...base,status:'BLOCKED' as const,blocks:decision.blocks,
   blockReasons:decision.blocks.map(b=>CONNECTOR_BLOCK_TEXT[b]),recorded:0,replayed:0,conflicts:[],unmatched:[]};
  if(!measurementAccountAllowed(companySettings,input.connectorId,input.account))
   throw new ForbiddenException('This account is not registered for your company. Add "'+input.connectorId+':'+input.account+
    '" to the "Provider accounts this company may read for measurement" setting first.');
  // Provider read happens outside any DB transaction; nothing is persisted if it fails.
  const fetched=await this.fetchRows(input,companySettings);
  if(fetched.truncated)return{...base,status:'TRUNCATED' as const,blocks:[],blockReasons:[],recorded:0,replayed:0,conflicts:[],unmatched:[],
   message:'The provider returned more pages than one sync reads, so nothing was recorded (a partial import would understate results). Sync a shorter period.',
   providerRequestIds:fetched.requestIds};
  const {rows,skippedMoneyWithoutCurrency}=normalizeForPersistence(fetched.rows);
  const keys=[...new Set(rows.map(r=>r.campaignKey))];
  return withMarketingTenant(this.db,org,async tx=>{
   await assertActorPermissionInTenantTransaction(tx,identity,'MANAGE_CAMPAIGN');
   const campaigns=await tx.campaign.findMany({where:{organizationId:org,code:{in:keys}},select:{id:true,code:true}});
   const byCode=new Map(campaigns.map(c=>[c.code,c.id]));
   const unmatched=keys.filter(k=>!byCode.has(k)).sort();
   const observedAt=new Date(input.period.endDate+'T23:59:59.999Z');
   const sourceReference=`internal:connector/${input.connectorId}/${input.period.startDate}_${input.period.endDate}`;
   let recorded=0,replayed=0;const conflicts:{campaignCode:string;metricKey:string;currency:string|null}[]=[];
   const recordedByCampaign:Record<string,number>={};
   for(const row of rows){
    const campaignId=byCode.get(row.campaignKey);
    if(!campaignId)continue;
    const sourceRecordId=measurementSourceRecordId(input.connectorId,campaignId,input.period,row.currency);
    for(const [metricKey,value] of Object.entries(row.metrics) as [MeasurementMetricKey,bigint][]){
     const existing=await tx.marketingMetricObservation.findUnique({where:{organizationId_sourceSystem_sourceRecordId_metricKey:{organizationId:org,sourceSystem:SOURCE_SYSTEM,sourceRecordId,metricKey}}});
     if(existing){
      if(existing.value===value&&existing.campaignId===campaignId&&(existing.currency??null)===row.currency)replayed++;
      else conflicts.push({campaignCode:row.campaignKey,metricKey,currency:row.currency});
      continue;
     }
     await tx.marketingMetricObservation.create({data:{id:randomUUID(),organizationId:org,campaignId,sourceSystem:SOURCE_SYSTEM,
      sourceRecordId,metricKey,value,currency:row.currency,observedAt,sourceReference,submittedBy:identity.userId,status:'QUARANTINED'}});
     recorded++;recordedByCampaign[row.campaignKey]=(recordedByCampaign[row.campaignKey]??0)+1;
    }
   }
   const syncId=randomUUID();
   await tx.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:identity.userId,action:'MEASUREMENT_SYNC_RECORDED',
    objectType:'MeasurementSync',objectId:`${input.connectorId}:${input.period.startDate}_${input.period.endDate}`,correlationId:syncId,
    after:{connectorId:input.connectorId,period:{...input.period},recorded,replayed,conflicts:conflicts.length,unmatched:unmatched.slice(0,50),
     providerRequestIds:fetched.requestIds.slice(0,20),status:'QUARANTINED',readOnly:true,externalEffectsAuthorized:false}}});
   return{...base,status:'SYNCED' as const,syncId,blocks:[],blockReasons:[],recorded,replayed,conflicts,unmatched,recordedByCampaign,
    skippedMoneyWithoutCurrency,providerRequestIds:fetched.requestIds,
    unpersisted:rows.filter(r=>r.unpersisted&&byCode.has(r.campaignKey)).map(r=>({campaignCode:r.campaignKey,...r.unpersisted})),
    observationStatus:'QUARANTINED',reviewRequired:true,independentlyVerified:false};
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
 }
}
