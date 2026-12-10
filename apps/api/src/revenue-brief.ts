// Blueprint: E21/WF95
/** v2.7 Part XIII WF95: pure revenue brief builder (no I/O). Never converts or sums across currencies. */
export const QUALIFIED_STAGES=['MQL','SAL','SQL','OPPORTUNITY','WON'] as const;
export const OPPORTUNITY_STAGES=['OPPORTUNITY','WON'] as const;
export interface BriefLink{id:string;campaignId:string;channel:string;publicationId:string|null;adRef:string|null;variant:string|null}
export interface BriefCapture{linkId:string;leadRecordId:string;origin:string;/** ISO time; needed for attribution */at?:string}
/** Part XV (E21): attribution rule chosen in settings (growth.attributionModel / growth.attributionWindowDays). */
export const ATTRIBUTION_MODELS=['LAST_TOUCH','FIRST_TOUCH','LINEAR'] as const;
export type AttributionModel=typeof ATTRIBUTION_MODELS[number];
export interface AttributionRule{model:AttributionModel;windowDays:number}
export const DEFAULT_ATTRIBUTION:AttributionRule={model:'LAST_TOUCH',windowDays:30};
export function attributionRule(settings:Record<string,unknown>):AttributionRule{
 const m=settings['growth.attributionModel'],w=Number(settings['growth.attributionWindowDays']);
 return{model:(ATTRIBUTION_MODELS as readonly unknown[]).includes(m)?m as AttributionModel:DEFAULT_ATTRIBUTION.model,
  windowDays:Number.isInteger(w)&&w>=1&&w<=365?w:DEFAULT_ATTRIBUTION.windowDays};
}
export const attributionLabel=(r:AttributionRule)=>({LAST_TOUCH:'Last touch',FIRST_TOUCH:'First touch',LINEAR:'Linear (equal split)'})[r.model]+', '+r.windowDays+'-day window';
/**
 * Pure credit split per lead. Touches older than the window before the lead's last touch are dropped. FIRST/LAST give the
 * whole lead to one touch; LINEAR splits it equally. Credits per lead always sum to 1, so leads are never double counted.
 */
export function attributeCaptures(captures:readonly BriefCapture[],rule:AttributionRule):{capture:BriefCapture;credit:number}[]{
 const by=new Map<string,BriefCapture[]>();
 for(const c of captures)by.set(c.leadRecordId,[...(by.get(c.leadRecordId)??[]),c]);
 const out:{capture:BriefCapture;credit:number}[]=[];
 for(const list of by.values()){
  const sorted=[...list].sort((a,b)=>(a.at??'').localeCompare(b.at??'')||a.linkId.localeCompare(b.linkId));
  const last=Date.parse(sorted.at(-1)!.at??''),from=Number.isNaN(last)?-Infinity:last-rule.windowDays*86400000;
  const inWin=sorted.filter(c=>{const t=Date.parse(c.at??'');return Number.isNaN(t)||t>=from;});
  if(rule.model==='FIRST_TOUCH')out.push({capture:inWin[0]!,credit:1});
  else if(rule.model==='LAST_TOUCH')out.push({capture:inWin.at(-1)!,credit:1});
  else for(const c of inWin)out.push({capture:c,credit:1/inWin.length});
 }
 return out;
}
const r2=(n:number)=>Math.round(n*100)/100;
export interface SpendFigure{campaignId:string;adRef?:string|null;currency:string;micros:bigint;reviewed:boolean;simulated:boolean}
export interface MoneyLine{currency:string;micros:string;reviewed:boolean;simulated:boolean}
export interface CostPerLead{currency:string;micros:string}
export interface RevenueRow{
 key:string;level:'CAMPAIGN'|'SOURCE';campaignId:string;channel:string|null;publicationId:string|null;adRef:string|null;
 visits:number;leads:number;simulatedLeads:number;qualified:number;opportunities:number;customers:number;
 spend:MoneyLine[];costPerLead:CostPerLead[];nextSpendSuggestion:string|null;labels:string[];
}
/** WF92 hook: budget-rule suggestions keyed by row key. Interface only; WF95 does not depend on WF92 code. */
export interface NextSpendSuggestionSource{suggest(organizationId:string,keys:readonly string[]):Promise<ReadonlyMap<string,string>>}
export const sourceKey=(l:Pick<BriefLink,'campaignId'|'channel'|'publicationId'|'adRef'>)=>
 [l.campaignId,l.channel,l.adRef?'ad:'+l.adRef:l.publicationId?'pub:'+l.publicationId:'link'].join('|');
export const campaignKey=(campaignId:string)=>campaignId;
/** Sum micros per (currency, reviewed, simulated); separate currencies stay separate lines. */
export function spendLines(figures:readonly SpendFigure[]):MoneyLine[]{
 const m=new Map<string,{currency:string;micros:bigint;reviewed:boolean;simulated:boolean}>();
 for(const f of figures){const k=f.currency+'|'+f.reviewed+'|'+f.simulated,c=m.get(k);
  if(c)c.micros+=f.micros;else m.set(k,{currency:f.currency,micros:f.micros,reviewed:f.reviewed,simulated:f.simulated});}
 return [...m.values()].sort((a,b)=>a.currency.localeCompare(b.currency)||Number(b.reviewed)-Number(a.reviewed))
  .map(x=>({currency:x.currency,micros:x.micros.toString(),reviewed:x.reviewed,simulated:x.simulated}));
}
/** Cost per lead only from reviewed, non-simulated spend, per currency, over real leads. */
export function costPerLead(lines:readonly MoneyLine[],realLeads:number):CostPerLead[]{
 if(realLeads<=0)return [];
 const per=new Map<string,bigint>();
 for(const l of lines)if(l.reviewed&&!l.simulated)per.set(l.currency,(per.get(l.currency)??0n)+BigInt(l.micros));
 const hundredths=BigInt(Math.round(realLeads*100));
 return [...per].map(([currency,micros])=>({currency,micros:(micros*100n/hundredths).toString()}));
}
export function buildRevenueRows(input:{links:readonly BriefLink[];visits:ReadonlyMap<string,number>;captures:readonly BriefCapture[];
 stages:ReadonlyMap<string,string>;spend:readonly SpendFigure[];suggestions?:ReadonlyMap<string,string>;attribution?:AttributionRule}):RevenueRow[]{
 const rows=new Map<string,RevenueRow>();
 const row=(key:string,level:RevenueRow['level'],l:Pick<BriefLink,'campaignId'|'channel'|'publicationId'|'adRef'>)=>{
  let r=rows.get(key);
  if(!r){r={key,level,campaignId:l.campaignId,channel:level==='SOURCE'?l.channel:null,publicationId:level==='SOURCE'?l.publicationId:null,adRef:level==='SOURCE'?l.adRef:null,
   visits:0,leads:0,simulatedLeads:0,qualified:0,opportunities:0,customers:0,spend:[],costPerLead:[],nextSpendSuggestion:input.suggestions?.get(key)??null,labels:[]};rows.set(key,r);}
  return r;
 };
 const linkById=new Map(input.links.map(l=>[l.id,l]));
 for(const l of input.links){const v=input.visits.get(l.id)??0;row(campaignKey(l.campaignId),'CAMPAIGN',l).visits+=v;row(sourceKey(l),'SOURCE',l).visits+=v;}
 if(input.attribution){
  for(const {capture:c,credit} of attributeCaptures(input.captures,input.attribution)){
   const l=linkById.get(c.linkId);if(!l)continue;
   const stage=input.stages.get(c.leadRecordId)??'INQUIRY';
   for(const r of [row(campaignKey(l.campaignId),'CAMPAIGN',l),row(sourceKey(l),'SOURCE',l)]){
    if(c.origin!=='REAL'){r.simulatedLeads=r2(r.simulatedLeads+credit);continue;}
    r.leads=r2(r.leads+credit);if((QUALIFIED_STAGES as readonly string[]).includes(stage))r.qualified=r2(r.qualified+credit);
    if((OPPORTUNITY_STAGES as readonly string[]).includes(stage))r.opportunities=r2(r.opportunities+credit);if(stage==='WON')r.customers=r2(r.customers+credit);}
  }
 }
 const seen=new Set<string>();
 for(const c of input.attribution?[]:input.captures){
  const l=linkById.get(c.linkId);if(!l)continue;
  const targets=[row(campaignKey(l.campaignId),'CAMPAIGN',l),row(sourceKey(l),'SOURCE',l)];
  const real=c.origin==='REAL',stage=input.stages.get(c.leadRecordId)??'INQUIRY';
  // A lead counts once per row even if captured through several links of the same row.
  for(const r of targets){const k=r.key+'#'+c.leadRecordId;if(seen.has(k))continue;seen.add(k);
   if(!real){r.simulatedLeads++;continue;}
   r.leads++;if((QUALIFIED_STAGES as readonly string[]).includes(stage))r.qualified++;
   if((OPPORTUNITY_STAGES as readonly string[]).includes(stage))r.opportunities++;if(stage==='WON')r.customers++;}
 }
 const campaignSpend=new Map<string,SpendFigure[]>(),adSpend=new Map<string,SpendFigure[]>();
 for(const s of input.spend){const m=s.adRef?adSpend:campaignSpend,k=s.adRef?s.campaignId+'|'+s.adRef:s.campaignId;m.set(k,[...(m.get(k)??[]),s]);}
 for(const [campaignId,figs] of campaignSpend)row(campaignKey(campaignId),'CAMPAIGN',{campaignId,channel:'',publicationId:null,adRef:null}).spend=spendLines(figs);
 for(const r of rows.values())if(r.level==='SOURCE'&&r.adRef){const figs=adSpend.get(r.campaignId+'|'+r.adRef);if(figs)r.spend=spendLines(figs);}
 for(const r of rows.values()){
  r.costPerLead=costPerLead(r.spend,r.leads);
  if(r.spend.some(s=>!s.reviewed))r.labels.push('UNREVIEWED_SPEND');
  if(r.spend.some(s=>s.simulated))r.labels.push('SIMULATED_SPEND');
  if(r.simulatedLeads)r.labels.push('SIMULATED_LEADS');
  if(new Set(r.spend.map(s=>s.currency)).size>1)r.labels.push('MULTI_CURRENCY_NOT_CONVERTED');
  if(input.attribution)r.labels.push('ATTRIBUTION_'+input.attribution.model);
 }
 return [...rows.values()].sort((a,b)=>a.campaignId.localeCompare(b.campaignId)||(a.level==='CAMPAIGN'?-1:b.level==='CAMPAIGN'?1:a.key.localeCompare(b.key)));
}
export const isSimulatedSource=(sourceSystem:string)=>/synthetic|simulat|fixture|demo|sample/i.test(sourceSystem);
