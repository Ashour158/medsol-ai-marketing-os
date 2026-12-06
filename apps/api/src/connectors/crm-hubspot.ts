import {BadRequestException} from '@nestjs/common';
import {connectorRequest,type ConnectorCallContext} from './live-connector-transport.js';
import {providerApiVersion} from './provider-api-versions.js';
import {asArr,asObj,assertProviderOk,currencyCode,decimalToMicros,mergeRows,str,type MeasurementPeriod,type ProviderMeasurementRow} from './ads-measurement-rows.js';

/**
 * crm.hubspot (E09, E35, WF33): read-only HubSpot CRM v3 search of contacts and deals created in the period,
 * grouped by an explicit campaign property (default utm_campaign) whose value must equal Campaign.code.
 * contacts -> leads; deals -> qualified_leads; deal amount -> reported_revenue_micros in deal_currency_code
 * (deals without a currency code contribute no revenue). Max 20 pages of 100 per object. No CRM writes.
 */
export const HUBSPOT_CONNECTOR='crm.hubspot';
export const HUBSPOT_MAX_PAGES=20;
export function hubspotSearchBody(campaignProperty:string,p:MeasurementPeriod,extra:string[],after?:string){
 return{filterGroups:[{filters:[{propertyName:'createdate',operator:'BETWEEN',value:`${p.startDate}T00:00:00.000Z`,highValue:`${p.endDate}T23:59:59.999Z`},
  {propertyName:campaignProperty,operator:'HAS_PROPERTY'}]}],properties:[campaignProperty,...extra],limit:100,...(after?{after}:{})};
}
export function parseHubspotPage(json:unknown,kind:'contacts'|'deals',campaignProperty:string):{rows:ProviderMeasurementRow[];after:string|null}{
 const body=asObj(json);
 const rows=asArr(body.results).map(r=>{
  const p=asObj(asObj(r).properties),key=str(p[campaignProperty]);
  if(kind==='contacts')return{campaignKey:key,currency:null,metrics:{leads:1n}};
  const currency=currencyCode(p.deal_currency_code),amount=decimalToMicros(p.amount);
  return{campaignKey:key,currency:currency&&amount>0n?currency:null,
   metrics:{qualified_leads:1n,...(currency&&amount>0n?{reported_revenue_micros:amount}:{})}};
 });
 return{rows,after:str(asObj(asObj(body.paging).next).after)||null};
}
/** Deals carry a currency; contacts do not, so split each campaign's count metrics away from its revenue rows. */
function splitCountsFromMoney(rows:ProviderMeasurementRow[]):ProviderMeasurementRow[]{
 return rows.flatMap(r=>{
  const {reported_revenue_micros,...counts}=r.metrics;
  return [{campaignKey:r.campaignKey,currency:null,metrics:counts},
   ...(reported_revenue_micros&&r.currency?[{campaignKey:r.campaignKey,currency:r.currency,metrics:{reported_revenue_micros}}]:[])];
 });
}
export async function fetchHubspot(ctx:Omit<ConnectorCallContext,'connectorId'>,campaignProperty:string,period:MeasurementPeriod){
 if(!/^[a-z0-9_]{1,100}$/.test(campaignProperty))throw new BadRequestException('Invalid HubSpot campaign property name');
 const rows:ProviderMeasurementRow[]=[],requestIds:string[]=[];
 for(const kind of ['contacts','deals'] as const){
  let after:string|null=null;
  for(let page=0;page<HUBSPOT_MAX_PAGES;page++){
   const res=await connectorRequest({...ctx,connectorId:HUBSPOT_CONNECTOR},`https://api.hubapi.com/crm/${providerApiVersion('hubspot.crm',ctx.env??process.env)}/objects/${kind}/search`,
    {method:'POST',headers:{'content-type':'application/json'},
     body:JSON.stringify(hubspotSearchBody(campaignProperty,period,kind==='deals'?['amount','deal_currency_code']:[],after??undefined))});
   assertProviderOk('HubSpot',res);
   if(res.requestId)requestIds.push(res.requestId);
   const parsed=parseHubspotPage(res.json,kind,campaignProperty);
   rows.push(...parsed.rows);
   if(!(after=parsed.after))break;
  }
  // More pages remain after the cap: a partial import would silently understate leads and revenue.
  if(after)return{rows:[],requestIds,truncated:true as const};
 }
 return{rows:mergeRows(splitCountsFromMoney(rows)),requestIds,truncated:false as const};
}
