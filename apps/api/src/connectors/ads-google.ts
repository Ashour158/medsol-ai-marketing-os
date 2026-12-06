import {BadRequestException} from '@nestjs/common';
import {connectorRequest,type ConnectorCallContext} from './live-connector-transport.js';
import {providerApiVersion} from './provider-api-versions.js';
import {asArr,asObj,assertProviderOk,count,currencyCode,mergeRows,str,type MeasurementPeriod,type ProviderMeasurementRow} from './ads-measurement-rows.js';

/**
 * ads.google (E20, WF34): read-only Google Ads API googleAds:searchStream (GAQL) by campaign name.
 * cost_micros -> spend_micros (account currency), impressions, clicks, conversions -> leads (floored).
 * Never mutates campaigns or budgets. The developer token is server env only (MARKETING_CONNECTOR_GOOGLE_ADS_DEVELOPER_TOKEN).
 */
export const GOOGLE_ADS_CONNECTOR='ads.google';
/** Default version; the live value comes from MARKETING_GOOGLE_ADS_API_VERSION (see provider-api-versions.ts). */
export const GOOGLE_ADS_API_VERSION=providerApiVersion('google.ads',{});
export function googleAdsQuery(p:MeasurementPeriod){
 return `SELECT campaign.name, customer.currency_code, metrics.cost_micros, metrics.impressions, metrics.clicks, metrics.conversions FROM campaign WHERE segments.date BETWEEN '${p.startDate}' AND '${p.endDate}'`;
}
export function parseGoogleAdsStream(json:unknown):ProviderMeasurementRow[]{
 return mergeRows(asArr(json).flatMap(batch=>asArr(asObj(batch).results)).map(r=>{
  const row=asObj(r),m=asObj(row.metrics);
  return{campaignKey:str(asObj(row.campaign).name),currency:currencyCode(asObj(row.customer).currencyCode),
   metrics:{spend_micros:count(m.costMicros),impressions:count(m.impressions),clicks:count(m.clicks),leads:count(m.conversions)}};
 }));
}
export async function fetchGoogleAds(ctx:Omit<ConnectorCallContext,'connectorId'>,customerId:string,period:MeasurementPeriod){
 const env=ctx.env??process.env,devToken=env.MARKETING_CONNECTOR_GOOGLE_ADS_DEVELOPER_TOKEN??'';
 const cid=customerId.replace(/-/g,'');
 if(!/^\d{6,12}$/.test(cid))throw new BadRequestException('Google Ads customer id must be digits');
 const headers:Record<string,string>={'content-type':'application/json','developer-token':devToken};
 const login=(env.MARKETING_CONNECTOR_GOOGLE_ADS_LOGIN_CUSTOMER_ID??'').replace(/-/g,'');
 if(/^\d{6,12}$/.test(login))headers['login-customer-id']=login;
 const res=await connectorRequest({...ctx,connectorId:GOOGLE_ADS_CONNECTOR},
  `https://googleads.googleapis.com/${providerApiVersion('google.ads',env)}/customers/${cid}/googleAds:searchStream`,
  {method:'POST',headers,body:JSON.stringify({query:googleAdsQuery(period)})});
 assertProviderOk('Google Ads',res);
 return{rows:parseGoogleAdsStream(res.json),requestIds:res.requestId?[res.requestId]:[],truncated:false as const};
}
