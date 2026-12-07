// Blueprint: WF92
import {connectorRequest} from './live-connector-transport.js';
import {providerApiVersion} from './provider-api-versions.js';
import {minorToMicros} from '../ads-launch-rules.js';
import {failureOf,o,reqIds,thrownFailure,type AdLaunchOutcome,type AdLaunchPayload,type AdsManageAdapter,type AdsManageCtx,type BudgetChangeOutcome} from './ads-manage-common.js';

/**
 * ads.google.manage (WF92): Google Ads API REST mutate on googleads.googleapis.com only.
 * Launch: campaignBudgets:mutate (approved amountMicros) → campaigns:mutate (PAUSED, schedule) → adGroups:mutate
 * → adGroupAds:mutate (responsive search ad from the approved copy, final URL) → campaigns:mutate status ENABLED;
 * readback googleAds:search for campaign status and budget amount. Budget change: campaignBudgets:mutate update amountMicros.
 * The developer token comes from server env only.
 */
export const ADS_GOOGLE_MANAGE='ads.google.manage';
const day=(d:Date)=>d.toISOString().slice(0,10);
export class GoogleAdsManageAdapter implements AdsManageAdapter{
 constructor(private readonly ctx:AdsManageCtx){}
 private headers(){
  const env=this.ctx.env??process.env,h:Record<string,string>={'content-type':'application/json','developer-token':env.MARKETING_CONNECTOR_GOOGLE_ADS_DEVELOPER_TOKEN??''};
  const login=(env.MARKETING_CONNECTOR_GOOGLE_ADS_LOGIN_CUSTOMER_ID??'').replace(/-/g,'');
  if(/^\d{6,12}$/.test(login))h['login-customer-id']=login;
  return h;
 }
 private url(cid:string,op:string){return `https://googleads.googleapis.com/${providerApiVersion('google.ads',this.ctx.env??process.env)}/customers/${cid}/${op}`;}
 private post(cid:string,op:string,body:unknown,key?:string){
  return connectorRequest({...this.ctx,connectorId:ADS_GOOGLE_MANAGE},this.url(cid,op),{method:'POST',headers:this.headers(),body:JSON.stringify(body),...(key?{idempotencyKey:key}:{})});
 }
 private async readBudget(cid:string,budgetRef:string,campaignRef:string|null,currency:string){
  const where=campaignRef?`campaign.resource_name = '${campaignRef}'`:`campaign_budget.resource_name = '${budgetRef}'`;
  const r=await this.post(cid,'googleAds:search',{query:`SELECT campaign.status, campaign_budget.amount_micros FROM campaign WHERE ${where} LIMIT 1`});
  const row=o((Array.isArray(o(r.json).results)?o(r.json).results as unknown[]:[])[0]);
  const micros=o(row.campaignBudget).amountMicros,status=o(row.campaign).status;
  let daily:number|null=null;
  if(r.ok&&(typeof micros==='string'||typeof micros==='number')&&/^\d+$/.test(String(micros))){
   const unit=minorToMicros(1,currency);const m=BigInt(String(micros));if(m%unit===0n)daily=Number(m/unit);
  }
  return{res:r,status:typeof status==='string'?status:null,daily};
 }
 async launch(p:AdLaunchPayload):Promise<AdLaunchOutcome>{
  const out:AdLaunchOutcome={ok:false,campaignRef:null,budgetRef:null,adRef:null,requestIds:[],readback:null,failure:null};
  const cid=p.accountRef;
  try{
   const step=async(name:string,op:string,operation:unknown)=>{
    const r=await this.post(cid,op,{operations:[operation]},`${p.requestKey}:${name}`);out.requestIds.push(...reqIds(r));
    const rn=o((Array.isArray(o(r.json).results)?o(r.json).results as unknown[]:[])[0]).resourceName;
    if(!r.ok||typeof rn!=='string'||!rn.startsWith(`customers/${cid}/`)){out.failure=failureOf(name,r);return null;}
    return rn;
   };
   const budget=await step('budget','campaignBudgets:mutate',{create:{name:p.name+' '+p.requestKey,amountMicros:minorToMicros(p.dailyBudgetMinor,p.currency).toString(),deliveryMethod:'STANDARD',explicitlyShared:false}});
   if(!budget)return out;out.budgetRef=budget;
   const campaign=await step('campaign','campaigns:mutate',{create:{name:p.name,status:'PAUSED',advertisingChannelType:'SEARCH',campaignBudget:budget,manualCpc:{},
    startDate:day(p.startsAt),endDate:day(p.endsAt),networkSettings:{targetGoogleSearch:true,targetSearchNetwork:false,targetContentNetwork:false}}});
   if(!campaign)return out;out.campaignRef=campaign;
   const group=await step('adgroup','adGroups:mutate',{create:{name:p.name,campaign,status:'ENABLED',type:'SEARCH_STANDARD'}});
   if(!group)return out;
   const h=p.headline.slice(0,30);
   const ad=await step('ad','adGroupAds:mutate',{create:{adGroup:group,status:'ENABLED',ad:{finalUrls:[p.destinationUrl],responsiveSearchAd:{
    headlines:[{text:h},{text:(p.cta.replace(/_/g,' ')).slice(0,30)},{text:p.headline.slice(30,60)||h+' '}],descriptions:[{text:p.body.slice(0,90)},{text:p.body.slice(90,180)||p.body.slice(0,90)}]}}}});
   if(!ad)return out;out.adRef=ad;
   const act=await this.post(cid,'campaigns:mutate',{operations:[{update:{resourceName:campaign,status:'ENABLED'},updateMask:'status'}]},`${p.requestKey}:activate`);
   out.requestIds.push(...reqIds(act));
   if(!act.ok){out.failure=failureOf('activate',act);return out;}
   const rb=await this.readBudget(cid,budget,campaign,p.currency);out.requestIds.push(...reqIds(rb.res));
   out.readback={status:rb.status,dailyBudgetMinor:rb.daily,matches:rb.daily===p.dailyBudgetMinor&&rb.status==='ENABLED'};
   out.ok=true;return out;
  }catch(e){out.failure=thrownFailure(e);return out;}
 }
 async setDailyBudget(p:{accountRef:string;budgetRef:string;dailyBudgetMinor:number;currency:string;requestKey:string}):Promise<BudgetChangeOutcome>{
  try{
   const r=await this.post(p.accountRef,'campaignBudgets:mutate',{operations:[{update:{resourceName:p.budgetRef,amountMicros:minorToMicros(p.dailyBudgetMinor,p.currency).toString()},updateMask:'amount_micros'}]},p.requestKey);
   if(!r.ok)return{ok:false,requestIds:reqIds(r),readbackDailyBudgetMinor:null,failure:failureOf('budget',r)};
   const rb=await this.readBudget(p.accountRef,p.budgetRef,null,p.currency);
   return{ok:true,requestIds:reqIds(r,rb.res),readbackDailyBudgetMinor:rb.daily,failure:null};
  }catch(e){return{ok:false,requestIds:[],readbackDailyBudgetMinor:null,failure:thrownFailure(e)};}
 }
}
