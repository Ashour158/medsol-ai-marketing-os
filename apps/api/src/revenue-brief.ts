// Blueprint: E21/WF95
/** v2.7 Part XIII WF95: pure revenue brief builder (no I/O). Never converts or sums across currencies. */
export const QUALIFIED_STAGES=['MQL','SAL','SQL','OPPORTUNITY','WON'] as const;
export const OPPORTUNITY_STAGES=['OPPORTUNITY','WON'] as const;
export interface BriefLink{id:string;campaignId:string;channel:string;publicationId:string|null;adRef:string|null;variant:string|null}
export interface BriefCapture{linkId:string;leadRecordId:string;origin:string}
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
 return [...per].map(([currency,micros])=>({currency,micros:(micros/BigInt(realLeads)).toString()}));
}
export function buildRevenueRows(input:{links:readonly BriefLink[];visits:ReadonlyMap<string,number>;captures:readonly BriefCapture[];
 stages:ReadonlyMap<string,string>;spend:readonly SpendFigure[];suggestions?:ReadonlyMap<string,string>}):RevenueRow[]{
 const rows=new Map<string,RevenueRow>();
 const row=(key:string,level:RevenueRow['level'],l:Pick<BriefLink,'campaignId'|'channel'|'publicationId'|'adRef'>)=>{
  let r=rows.get(key);
  if(!r){r={key,level,campaignId:l.campaignId,channel:level==='SOURCE'?l.channel:null,publicationId:level==='SOURCE'?l.publicationId:null,adRef:level==='SOURCE'?l.adRef:null,
   visits:0,leads:0,simulatedLeads:0,qualified:0,opportunities:0,customers:0,spend:[],costPerLead:[],nextSpendSuggestion:input.suggestions?.get(key)??null,labels:[]};rows.set(key,r);}
  return r;
 };
 const linkById=new Map(input.links.map(l=>[l.id,l]));
 for(const l of input.links){const v=input.visits.get(l.id)??0;row(campaignKey(l.campaignId),'CAMPAIGN',l).visits+=v;row(sourceKey(l),'SOURCE',l).visits+=v;}
 const seen=new Set<string>();
 for(const c of input.captures){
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
 }
 return [...rows.values()].sort((a,b)=>a.campaignId.localeCompare(b.campaignId)||(a.level==='CAMPAIGN'?-1:b.level==='CAMPAIGN'?1:a.key.localeCompare(b.key)));
}
export const isSimulatedSource=(sourceSystem:string)=>/synthetic|simulat|fixture|demo|sample/i.test(sourceSystem);
