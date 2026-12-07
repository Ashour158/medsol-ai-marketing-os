// Blueprint: WF92
import {connectorRequest} from './live-connector-transport.js';
import {providerApiVersion} from './provider-api-versions.js';
import {failureOf,o,reqIds,thrownFailure,type AdLaunchOutcome,type AdLaunchPayload,type AdsManageAdapter,type AdsManageCtx,type BudgetChangeOutcome} from './ads-manage-common.js';

/**
 * ads.meta.manage (WF92): Meta Marketing API on graph.facebook.com only.
 * Launch: campaign (PAUSED) → ad set with the approved daily_budget, schedule and targeting (PAUSED)
 * → ad creative (approved copy, image hash, destination) → ad (PAUSED); then campaign, ad set and ad → ACTIVE;
 * readback GET /{adset}?fields=daily_budget,effective_status. Budget change: POST /{adset} daily_budget, then readback.
 * daily_budget is in the ad account currency's minor units (the rule service never converts currencies).
 */
export const ADS_META_MANAGE='ads.meta.manage';
const CTA:Readonly<Record<string,string>>={LEARN_MORE:'LEARN_MORE',SIGN_UP:'SIGN_UP',CONTACT_US:'CONTACT_US',BOOK_NOW:'BOOK_TRAVEL',GET_QUOTE:'GET_QUOTE'};
export class MetaAdsManageAdapter implements AdsManageAdapter{
 constructor(private readonly ctx:AdsManageCtx){}
 private get G(){return `https://graph.facebook.com/${providerApiVersion('meta.graph',this.ctx.env??process.env)}`;}
 private call(method:'GET'|'POST',path:string,body?:Record<string,unknown>,key?:string){
  return connectorRequest({...this.ctx,connectorId:ADS_META_MANAGE},`${this.G}/${path}`,
   {method,...(body?{headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{}),...(key?{idempotencyKey:key}:{})});
 }
 private async readAdSet(id:string){
  const r=await this.call('GET',`${id}?fields=daily_budget,effective_status`);
  const j=o(r.json),b=Number(j.daily_budget);
  return{res:r,status:typeof j.effective_status==='string'?j.effective_status:null,daily:r.ok&&Number.isSafeInteger(b)?b:null};
 }
 async launch(p:AdLaunchPayload):Promise<AdLaunchOutcome>{
  const out:AdLaunchOutcome={ok:false,campaignRef:null,budgetRef:null,adRef:null,requestIds:[],readback:null,failure:null};
  const act=`act_${p.accountRef}`;
  try{
   const step=async(name:string,path:string,body:Record<string,unknown>)=>{
    const r=await this.call('POST',path,body,`${p.requestKey}:${name}`);out.requestIds.push(...reqIds(r));
    const id=o(r.json).id;
    if(!r.ok||typeof id!=='string'||!/^\d{4,32}$/.test(id)){out.failure=failureOf(name,r);return null;}
    return id;
   };
   const campaign=await step('campaign',`${act}/campaigns`,{name:p.name,objective:'OUTCOME_TRAFFIC',status:'PAUSED',special_ad_categories:[]});
   if(!campaign)return out;out.campaignRef=campaign;
   const adset=await step('adset',`${act}/adsets`,{name:p.name,campaign_id:campaign,daily_budget:String(p.dailyBudgetMinor),billing_event:'IMPRESSIONS',
    optimization_goal:'LINK_CLICKS',bid_strategy:'LOWEST_COST_WITHOUT_CAP',start_time:p.startsAt.toISOString(),end_time:p.endsAt.toISOString(),status:'PAUSED',
    targeting:{geo_locations:{countries:p.audience.countries},age_min:p.audience.ageMin,age_max:p.audience.ageMax}});
   if(!adset)return out;out.budgetRef=adset;
   const creative=await step('creative',`${act}/adcreatives`,{name:p.name,object_story_spec:{page_id:p.identityRef,link_data:{link:p.destinationUrl,
    message:p.body,name:p.headline,image_hash:p.creativeRef,call_to_action:{type:CTA[p.cta]??'LEARN_MORE',value:{link:p.destinationUrl}}}}});
   if(!creative)return out;
   const ad=await step('ad',`${act}/ads`,{name:p.name,adset_id:adset,creative:{creative_id:creative},status:'PAUSED'});
   if(!ad)return out;out.adRef=ad;
   for(const [name,id] of [['activate-campaign',campaign],['activate-adset',adset],['activate-ad',ad]] as const){
    const r=await this.call('POST',id,{status:'ACTIVE'},`${p.requestKey}:${name}`);out.requestIds.push(...reqIds(r));
    if(!r.ok){out.failure=failureOf(name,r);return out;}
   }
   const rb=await this.readAdSet(adset);out.requestIds.push(...reqIds(rb.res));
   out.readback={status:rb.status,dailyBudgetMinor:rb.daily,matches:rb.daily===p.dailyBudgetMinor&&rb.status==='ACTIVE'};
   out.ok=true;return out;
  }catch(e){out.failure=thrownFailure(e);return out;}
 }
 async setDailyBudget(p:{accountRef:string;budgetRef:string;dailyBudgetMinor:number;currency:string;requestKey:string}):Promise<BudgetChangeOutcome>{
  try{
   const r=await this.call('POST',p.budgetRef,{daily_budget:String(p.dailyBudgetMinor)},p.requestKey);
   if(!r.ok)return{ok:false,requestIds:reqIds(r),readbackDailyBudgetMinor:null,failure:failureOf('budget',r)};
   const rb=await this.readAdSet(p.budgetRef);
   return{ok:true,requestIds:reqIds(r,rb.res),readbackDailyBudgetMinor:rb.daily,failure:null};
  }catch(e){return{ok:false,requestIds:[],readbackDailyBudgetMinor:null,failure:thrownFailure(e)};}
 }
}
