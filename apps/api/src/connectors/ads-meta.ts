import {BadRequestException} from '@nestjs/common';
import {connectorRequest,type ConnectorCallContext} from './live-connector-transport.js';
import {providerApiVersion} from './provider-api-versions.js';
import {asArr,asObj,assertProviderOk,count,currencyCode,decimalToMicros,mergeRows,str,type MeasurementPeriod,type ProviderMeasurementRow} from './ads-measurement-rows.js';

/**
 * ads.meta (E20, WF34): read-only Meta Marketing API ad account insights at campaign level.
 * spend -> spend_micros (account_currency), impressions, clicks, actions[lead] -> leads. Follows paging on graph.facebook.com only, max 10 pages.
 */
export const META_ADS_CONNECTOR='ads.meta';
export const META_ADS_MAX_PAGES=10;
export function metaInsightsUrl(adAccountId:string,p:MeasurementPeriod,env:Readonly<Record<string,string|undefined>>=process.env){
 const u=new URL(`https://graph.facebook.com/${providerApiVersion('meta.graph',env)}/act_${adAccountId}/insights`);
 u.searchParams.set('level','campaign');
 u.searchParams.set('fields','campaign_name,account_currency,spend,impressions,clicks,actions');
 u.searchParams.set('time_range',JSON.stringify({since:p.startDate,until:p.endDate}));
 u.searchParams.set('limit','500');
 return u;
}
export function parseMetaInsights(json:unknown):ProviderMeasurementRow[]{
 return asArr(asObj(json).data).map(r=>{
  const row=asObj(r);
  const leads=asArr(row.actions).map(asObj).filter(a=>a.action_type==='lead').reduce((s,a)=>s+count(a.value),0n);
  return{campaignKey:str(row.campaign_name),currency:currencyCode(row.account_currency),
   metrics:{spend_micros:decimalToMicros(row.spend),impressions:count(row.impressions),clicks:count(row.clicks),leads}};
 });
}
export async function fetchMetaAds(ctx:Omit<ConnectorCallContext,'connectorId'>,adAccountId:string,period:MeasurementPeriod){
 const id=adAccountId.replace(/^act_/,'');
 if(!/^\d{5,20}$/.test(id))throw new BadRequestException('Meta ad account id must be digits');
 let url:URL|null=metaInsightsUrl(id,period,ctx.env??process.env);
 const rows:ProviderMeasurementRow[]=[],requestIds:string[]=[];
 for(let page=0;url&&page<META_ADS_MAX_PAGES;page++){
  const res=await connectorRequest({...ctx,connectorId:META_ADS_CONNECTOR},url,{method:'GET'});
  assertProviderOk('Meta Ads',res);
  if(res.requestId)requestIds.push(res.requestId);
  rows.push(...parseMetaInsights(res.json));
  const next=str(asObj(asObj(res.json).paging).next);
  url=next?new URL(next):null; // transport pins the host; a foreign next link is refused there.
 }
 // More pages remain after the cap: refuse a partial import rather than understate spend.
 if(url)return{rows:[],requestIds,truncated:true as const};
 return{rows:mergeRows(rows),requestIds,truncated:false as const};
}
