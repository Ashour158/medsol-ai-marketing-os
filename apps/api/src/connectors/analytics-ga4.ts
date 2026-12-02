import {connectorRequest,type ConnectorCallContext} from './live-connector-transport.js';
import {asArr,asObj,assertProviderOk,count,currencyCode,decimalToMicros,mergeRows,str,type MeasurementPeriod,type ProviderMeasurementRow} from './ads-measurement-rows.js';

/**
 * analytics.ga4 (E20, WF65): read-only GA4 Data API runReport, by session campaign (utm_campaign).
 * sessions -> returned only (no platform metric key); conversions (key events) -> leads; totalRevenue -> reported_revenue_micros
 * in the property currency (metadata.currencyCode). No writes to Google.
 */
export const GA4_CONNECTOR='analytics.ga4';
export function ga4RunReportBody(period:MeasurementPeriod){
 return{dateRanges:[{startDate:period.startDate,endDate:period.endDate}],dimensions:[{name:'sessionCampaignName'}],
  metrics:[{name:'sessions'},{name:'conversions'},{name:'totalRevenue'}],limit:10000};
}
export function parseGa4Report(json:unknown):ProviderMeasurementRow[]{
 const body=asObj(json),currency=currencyCode(asObj(body.metadata).currencyCode);
 return mergeRows(asArr(body.rows).map(r=>{
  const row=asObj(r),dims=asArr(row.dimensionValues),vals=asArr(row.metricValues).map(v=>asObj(v).value);
  const key=str(asObj(dims[0]).value);
  const revenue=decimalToMicros(vals[2]);
  return{campaignKey:key==='(not set)'||key==='(direct)'?'':key,currency:revenue>0n?currency:null,
   metrics:{leads:count(vals[1]),...(revenue>0n&&currency?{reported_revenue_micros:revenue}:{})},
   unpersisted:{sessions:count(vals[0]).toString()}};
 }));
}
export async function fetchGa4(ctx:Omit<ConnectorCallContext,'connectorId'>,propertyId:string,period:MeasurementPeriod){
 const res=await connectorRequest({...ctx,connectorId:GA4_CONNECTOR},
  `https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(propertyId)}:runReport`,
  {method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(ga4RunReportBody(period))});
 assertProviderOk('Google Analytics',res);
 return{rows:parseGa4Report(res.json),requestIds:res.requestId?[res.requestId]:[]};
}
