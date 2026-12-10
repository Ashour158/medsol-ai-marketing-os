import {BadRequestException,ConflictException} from '@nestjs/common';
import type {ConnectorResponse} from './live-connector-transport.js';

/**
 * E20/WF34/WF65: shared shape of read-only provider measurement rows. Pure helpers only.
 * Values are provider-reported figures in the provider's own currency; nothing is converted.
 */
export type MeasurementMetricKey='impressions'|'clicks'|'leads'|'qualified_leads'|'spend_micros'|'reported_revenue_micros';
export interface ProviderMeasurementRow{
 /** Provider campaign key (utm_campaign / campaign name) mapped to Campaign.code exactly. */
 campaignKey:string;
 currency:string|null;
 metrics:Partial<Record<MeasurementMetricKey,bigint>>;
 /** Provider figures with no matching platform metric key: returned to the caller, never persisted. */
 unpersisted?:Record<string,string>;
}
export interface MeasurementPeriod{startDate:string;endDate:string}
export const asObj=(v:unknown):Record<string,unknown>=>v&&typeof v==='object'&&!Array.isArray(v)?v as Record<string,unknown>:{};
export const asArr=(v:unknown):unknown[]=>Array.isArray(v)?v:[];
export const str=(v:unknown)=>typeof v==='string'?v.trim():typeof v==='number'&&Number.isFinite(v)?String(v):'';
/** Non-negative integer count; fractional provider counts (e.g. modelled conversions) are floored. */
export function count(v:unknown):bigint{
 const s=str(v);
 if(!/^\d+(\.\d+)?$/.test(s))return 0n;
 return BigInt(s.split('.')[0]!);
}
/** Decimal currency amount string (e.g. "12.345") to micro units without floating point. Negative/invalid -> 0. */
export function decimalToMicros(v:unknown):bigint{
 const s=str(v);
 if(!/^\d+(\.\d+)?$/.test(s))return 0n;
 const [whole,frac='']=s.split('.');
 return BigInt(whole!)*1_000_000n+BigInt((frac+'000000').slice(0,6));
}
export const currencyCode=(v:unknown)=>{const c=str(v).toUpperCase();return /^[A-Z]{3}$/.test(c)?c:null;};
/** Map a non-2xx provider response to a clear error. Never includes the provider body. */
export function assertProviderOk(provider:string,res:ConnectorResponse){
 if(res.ok)return;
 if(res.status===401||res.status===403)throw new BadRequestException(`${provider} rejected the server credential (HTTP ${res.status}); ask the operator to check it`);
 if(res.status===429)throw new ConflictException(`${provider} rate limit reached; retry later`);
 throw new BadRequestException(`${provider} returned HTTP ${res.status}`+(res.requestId?` (request ${res.requestId})`:''));
}
/** Sum rows that share campaign key and currency (providers may split one campaign across rows). */
export function mergeRows(rows:ProviderMeasurementRow[]):ProviderMeasurementRow[]{
 const out=new Map<string,ProviderMeasurementRow>();
 for(const r of rows){
  if(!r.campaignKey)continue;
  const k=r.campaignKey+'\u0000'+(r.currency??'');
  const prev=out.get(k);
  if(!prev){out.set(k,{...r,metrics:{...r.metrics},...(r.unpersisted?{unpersisted:{...r.unpersisted}}:{})});continue;}
  for(const [m,v] of Object.entries(r.metrics) as [MeasurementMetricKey,bigint][])prev.metrics[m]=(prev.metrics[m]??0n)+v;
  for(const [m,v] of Object.entries(r.unpersisted??{})){
   prev.unpersisted??={};prev.unpersisted[m]=String(BigInt(prev.unpersisted[m]??'0')+BigInt(v));
  }
 }
 return [...out.values()];
}
