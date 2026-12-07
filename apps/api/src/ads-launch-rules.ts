// Blueprint: WF92
import {BadRequestException} from '@nestjs/common';
import {currencyMinorDigits,CURRENCY_CODE} from '@medsol/contracts';
import {exact,identifier,integer,list,str,choice} from './validation.js';
import {digestOf} from './k6-context.js';

/**
 * WF92 (Blueprint v2.7 Part XIII): pure rules for paid ad launch and budget rules.
 * No I/O. The service (ads-launch.service.ts) owns persistence, approvals and dispatch.
 */
export const ADS_PROVIDERS=['META','GOOGLE'] as const;
export type AdsProvider=typeof ADS_PROVIDERS[number];
export const ADS_MANAGE_CONNECTOR:Readonly<Record<AdsProvider,'ads.meta.manage'|'ads.google.manage'>>={META:'ads.meta.manage',GOOGLE:'ads.google.manage'};
/** Read connector whose registered-account list (integrations.measurementAccounts) names the accounts this company may manage. */
export const ADS_READ_CONNECTOR:Readonly<Record<AdsProvider,'ads.meta'|'ads.google'>>={META:'ads.meta',GOOGLE:'ads.google'};
export const BUDGET_METRICS=['COST_PER_LEAD','ROAS','CTR'] as const;
export type BudgetMetric=typeof BUDGET_METRICS[number];
export const AD_CTAS=['LEARN_MORE','SIGN_UP','CONTACT_US','BOOK_NOW','GET_QUOTE'] as const;
/** An approval of an exact ad stays usable for at most this long (and never past the ad's end). */
export const AD_APPROVAL_VALIDITY_MS=14*86400000;
export const MAX_DAILY_BUDGET_MINOR=1_000_000_000;

export interface AdAudience{countries:string[];ageMin:number;ageMax:number;interests:string[]}
export interface AdSpec{
 provider:AdsProvider;accountRef:string;identityRef:string|null;campaignId:string;proposalId:string|null;
 headline:string;body:string;cta:typeof AD_CTAS[number];creativeRef:string;audience:AdAudience;
 dailyBudgetMinor:number;currency:string;startsAt:Date;endsAt:Date;destinationUrl:string;
}
const ACCOUNT:Record<AdsProvider,RegExp>={META:/^(act_)?\d{5,20}$/,GOOGLE:/^\d{3}-?\d{3}-?\d{4}$/};
export function normalizeAccount(provider:AdsProvider,v:unknown){
 const a=str(v,40,1,'Ad account is required');
 if(!ACCOUNT[provider].test(a))throw new BadRequestException(provider==='META'?'Meta ad account id must be digits (act_ optional)':'Google Ads customer id must look like 123-456-7890');
 return provider==='META'?a.replace(/^act_/,''):a.replace(/-/g,'');
}
export function currencyCode(v:unknown){
 const c=str(v,3,3,'Currency must be a 3-letter ISO code');
 if(!CURRENCY_CODE.test(c))throw new BadRequestException('Currency must be a 3-letter ISO code');
 return c;
}
function isoDate(v:unknown,label:string){
 const s=str(v,30,1,label+' is required'),d=new Date(s);
 if(!Number.isFinite(d.getTime())||d.toISOString()!==s)throw new BadRequestException(label+' must be a canonical UTC date');
 return d;
}
export function destinationUrl(v:unknown){
 let u:URL;try{u=new URL(str(v,500,1,'Destination URL is required'));}catch{throw new BadRequestException('Destination must be an HTTPS URL');}
 if(u.protocol!=='https:'||u.username||u.password)throw new BadRequestException('Destination must be an HTTPS URL without credentials');
 return u.toString();
}
export function normalizeAdSpec(raw:unknown,now=new Date()):AdSpec{
 const b=exact(raw,['provider','accountRef','campaignId','headline','body','cta','creativeRef','audience','dailyBudgetMinor','currency','startsAt','endsAt','destinationUrl'],['identityRef','proposalId']);
 const provider=choice(b.provider,ADS_PROVIDERS);
 const a=exact(b.audience,['countries','ageMin','ageMax'],['interests']);
 const countries=list(a.countries,v=>{const c=str(v,2,2,'Country must be ISO alpha-2');if(!/^[A-Z]{2}$/.test(c))throw new BadRequestException('Country must be ISO alpha-2');return c;},25,1);
 const ageMin=integer(a.ageMin,18,65),ageMax=integer(a.ageMax,18,65);
 if(ageMax<ageMin)throw new BadRequestException('Audience maximum age must be at least the minimum age');
 const interests=a.interests===undefined?[]:list(a.interests,v=>str(v,80),20,0);
 const startsAt=isoDate(b.startsAt,'Start'),endsAt=isoDate(b.endsAt,'End');
 if(endsAt.getTime()<=startsAt.getTime())throw new BadRequestException('End must be after start');
 if(endsAt.getTime()<=now.getTime())throw new BadRequestException('End must be in the future');
 if(endsAt.getTime()-startsAt.getTime()>366*86400000)throw new BadRequestException('Schedule may not exceed one year');
 const creativeRef=str(b.creativeRef,128,1,'Creative reference is required');
 if(!/^[A-Za-z0-9_:.\/-]+$/.test(creativeRef))throw new BadRequestException('Creative reference may only hold letters, digits and _:./-');
 const identityRef=b.identityRef===undefined||b.identityRef===null||b.identityRef===''?null:str(b.identityRef,40);
 if(identityRef!==null&&!/^\d{4,32}$/.test(identityRef))throw new BadRequestException('Page id must be digits');
 if(provider==='META'&&!identityRef)throw new BadRequestException('Meta ads need the Facebook Page id that runs them');
 return{provider,accountRef:normalizeAccount(provider,b.accountRef),identityRef,campaignId:identifier(b.campaignId),
  proposalId:b.proposalId===undefined||b.proposalId===null||b.proposalId===''?null:identifier(b.proposalId),
  headline:str(b.headline,90,1,'Headline is required (up to 90 characters)'),body:str(b.body,1000,1,'Ad text is required (up to 1000 characters)'),
  cta:choice(b.cta,AD_CTAS),creativeRef,audience:{countries,ageMin,ageMax,interests},
  dailyBudgetMinor:integer(b.dailyBudgetMinor,1,MAX_DAILY_BUDGET_MINOR),currency:currencyCode(b.currency),startsAt,endsAt,destinationUrl:destinationUrl(b.destinationUrl)};
}
/** Everything a reviewer approves: copy, creative, audience, budget, currency, schedule, destination and account. */
export function adSpecDigest(id:string,version:number,s:Omit<AdSpec,'startsAt'|'endsAt'>&{startsAt:Date|string;endsAt:Date|string}){
 const iso=(d:Date|string)=>typeof d==='string'?d:d.toISOString();
 return digestOf(['WF92_AD',id,version,s.provider,s.accountRef,s.identityRef,s.campaignId,s.proposalId,s.headline,s.body,s.cta,s.creativeRef,
  s.audience,s.dailyBudgetMinor,s.currency,iso(s.startsAt),iso(s.endsAt),s.destinationUrl]);
}
/** The approval is exact, decided by someone else, and unexpired. Returns the reason it cannot be used, or null. */
export function launchApprovalProblem(a:{decision:string;scopeDigest:string|null;requestedBy:string|null;decidedBy:string|null;scopeExpiresAt:Date|null}|null,
 digest:string,makerId:string,now:Date):string|null{
 if(!a)return 'No approval is recorded for this ad';
 if(a.decision!=='APPROVED')return 'The ad is not approved';
 if(a.scopeDigest!==digest)return 'The ad changed after it was approved';
 if(!a.decidedBy||a.decidedBy===makerId||a.decidedBy===a.requestedBy)return 'An independent reviewer must approve the ad';
 if(!a.scopeExpiresAt||a.scopeExpiresAt.getTime()<=now.getTime())return 'The approval has expired; submit the ad for review again';
 return null;
}
export const approvalExpiry=(decidedAt:Date,endsAt:Date)=>new Date(Math.min(decidedAt.getTime()+AD_APPROVAL_VALIDITY_MS,endsAt.getTime()));

// ── Budget rules ──
export interface BudgetRuleSpec{
 name:string;provider:AdsProvider;accountRef:string;currency:string;metric:BudgetMetric;
 windowHours:number;minSpendMinor:number;minImpressions:number;maxShareBps:number;
 spendCapMinor:number;periodDays:number;minDailyBudgetMinor:number;launchIds:string[];
}
export function normalizeBudgetRule(raw:unknown):BudgetRuleSpec{
 const b=exact(raw,['name','provider','accountRef','currency','metric','spendCapMinor','launchIds'],['windowHours','minSpendMinor','minImpressions','maxSharePercent','periodDays','minDailyBudgetMinor']);
 const provider=choice(b.provider,ADS_PROVIDERS);
 const launchIds=list(b.launchIds,identifier,50,2);
 if(new Set(launchIds).size!==launchIds.length)throw new BadRequestException('Each ad may appear once in a rule');
 const pct=b.maxSharePercent===undefined?30:integer(b.maxSharePercent,1,50);
 return{name:str(b.name,120,3,'Rule name is required (3–120 characters)'),provider,accountRef:normalizeAccount(provider,b.accountRef),currency:currencyCode(b.currency),
  metric:choice(b.metric,BUDGET_METRICS),windowHours:b.windowHours===undefined?48:integer(b.windowHours,24,24*14),
  minSpendMinor:b.minSpendMinor===undefined?0:integer(b.minSpendMinor,0,MAX_DAILY_BUDGET_MINOR),
  minImpressions:b.minImpressions===undefined?1000:integer(b.minImpressions,0,1e9),maxShareBps:pct*100,
  spendCapMinor:integer(b.spendCapMinor,1,2_000_000_000),periodDays:b.periodDays===undefined?30:integer(b.periodDays,1,31),
  minDailyBudgetMinor:b.minDailyBudgetMinor===undefined?100:integer(b.minDailyBudgetMinor,1,MAX_DAILY_BUDGET_MINOR),launchIds};
}
export function budgetRuleDigest(id:string,version:number,r:BudgetRuleSpec){
 return digestOf(['WF92_RULE',id,version,r.name,r.provider,r.accountRef,r.currency,r.metric,r.windowHours,r.minSpendMinor,r.minImpressions,
  r.maxShareBps,r.spendCapMinor,r.periodDays,r.minDailyBudgetMinor,r.launchIds]);
}

export type PerformanceSource='REVIEWED'|'PROVIDER_OBSERVED'|'SIMULATED';
export interface AdPerformance{
 launchId:string;currency:string;dailyBudgetMinor:number;
 /** Spend and revenue in minor units of `currency`; counts are raw. */
 spendMinor:number;revenueMinor:number;impressions:number;clicks:number;leads:number;source:PerformanceSource;
}
export interface BudgetEntry{launchId:string;beforeMinor:number;afterMinor:number}
export type MoveKind='REALLOCATE'|'CAP_TRIM'|'REVERSAL';
export interface ProposedMove{kind:MoveKind;fromLaunchId:string|null;toLaunchId:string|null;amountMinor:number;budgets:BudgetEntry[]}
export type EvaluationStatus='MOVE_PROPOSED'|'CAP_TRIM'|'NO_MOVE'|'INSUFFICIENT_DATA';
export interface ScoredAd{launchId:string;score:number|null;eligible:boolean;reason:string|null}
export interface EvaluationResult{
 status:EvaluationStatus;reasons:string[];scored:ScoredAd[];move:ProposedMove|null;
 excludedForCurrency:string[];projectedPeriodSpendMinor:number;spendCapMinor:number;withinCap:boolean;
 sources:PerformanceSource[];
}
/** Higher is better for every metric: cost per lead is negated. */
export function metricScore(metric:BudgetMetric,p:AdPerformance):number|null{
 if(metric==='COST_PER_LEAD')return p.leads>0?-(p.spendMinor/p.leads):null;
 if(metric==='ROAS')return p.spendMinor>0?p.revenueMinor/p.spendMinor:null;
 return p.impressions>0?p.clicks/p.impressions:null;
}
/**
 * Evaluates one approved budget rule on one window of performance.
 * - Never moves money across currencies: ads in another currency are excluded and untouched.
 * - Hard cap first: if spend so far plus current daily budgets for the remaining days exceeds the cap,
 *   budgets are trimmed proportionally (CAP_TRIM) and nothing is reallocated.
 * - Otherwise one zero-sum move from the worst to the best eligible ad, of at most maxShare of the
 *   worst ad's budget, never below the minimum daily budget.
 */
export function evaluateBudgetRule(rule:Pick<BudgetRuleSpec,'currency'|'metric'|'minSpendMinor'|'minImpressions'|'maxShareBps'|'spendCapMinor'|'minDailyBudgetMinor'>,
 performance:readonly AdPerformance[],ctx:{periodSpendMinor:number;remainingDays:number}):EvaluationResult{
 const same=performance.filter(p=>p.currency===rule.currency);
 const excludedForCurrency=performance.filter(p=>p.currency!==rule.currency).map(p=>p.launchId);
 const remainingDays=Math.max(1,Math.floor(ctx.remainingDays));
 const totalDaily=same.reduce((s,p)=>s+p.dailyBudgetMinor,0);
 const projected=Math.max(0,ctx.periodSpendMinor)+totalDaily*remainingDays;
 const base={excludedForCurrency,projectedPeriodSpendMinor:projected,spendCapMinor:rule.spendCapMinor,sources:[...new Set(same.map(p=>p.source))]};
 const reasons=excludedForCurrency.length?['Ads in another currency were left out; budgets never move across currencies']:[];
 if(projected>rule.spendCapMinor&&totalDaily>0){
  const allowedDaily=Math.max(0,Math.floor((rule.spendCapMinor-Math.max(0,ctx.periodSpendMinor))/remainingDays));
  const budgets=same.map(p=>({launchId:p.launchId,beforeMinor:p.dailyBudgetMinor,afterMinor:Math.floor(p.dailyBudgetMinor*allowedDaily/totalDaily)}));
  const trimmed=budgets.reduce((s,b)=>s+b.beforeMinor-b.afterMinor,0);
  return{...base,status:'CAP_TRIM',withinCap:false,reasons:[...reasons,'Projected spend exceeds the hard cap for the period; budgets are reduced to fit it'],
   scored:same.map(p=>({launchId:p.launchId,score:null,eligible:false,reason:'CAP_TRIM'})),
   move:{kind:'CAP_TRIM',fromLaunchId:null,toLaunchId:null,amountMinor:trimmed,budgets}};
 }
 const scored:ScoredAd[]=same.map(p=>{
  const score=metricScore(rule.metric,p);
  const reason=p.spendMinor<rule.minSpendMinor?'BELOW_MIN_SPEND':p.impressions<rule.minImpressions?'BELOW_MIN_IMPRESSIONS':score===null?'NO_METRIC':null;
  return{launchId:p.launchId,score,eligible:reason===null,reason};
 });
 const eligible=same.filter((_,i)=>scored[i]!.eligible).map(p=>({p,score:metricScore(rule.metric,p)!}))
  .sort((a,b)=>b.score-a.score||a.p.launchId.localeCompare(b.p.launchId));
 if(eligible.length<2)return{...base,status:'INSUFFICIENT_DATA',withinCap:true,scored,move:null,reasons:[...reasons,'At least two ads need the minimum spend and impressions in the window']};
 const best=eligible[0]!,worst=eligible.at(-1)!;
 if(best.score===worst.score)return{...base,status:'NO_MOVE',withinCap:true,scored,move:null,reasons:[...reasons,'Ads perform the same on this metric']};
 const amount=Math.min(Math.floor(worst.p.dailyBudgetMinor*rule.maxShareBps/10000),worst.p.dailyBudgetMinor-rule.minDailyBudgetMinor,
  MAX_DAILY_BUDGET_MINOR-best.p.dailyBudgetMinor);
 if(amount<=0)return{...base,status:'NO_MOVE',withinCap:true,scored,move:null,reasons:[...reasons,'The weakest ad is already at the minimum daily budget']};
 return{...base,status:'MOVE_PROPOSED',withinCap:true,scored,reasons,
  move:{kind:'REALLOCATE',fromLaunchId:worst.p.launchId,toLaunchId:best.p.launchId,amountMinor:amount,budgets:[
   {launchId:worst.p.launchId,beforeMinor:worst.p.dailyBudgetMinor,afterMinor:worst.p.dailyBudgetMinor-amount},
   {launchId:best.p.launchId,beforeMinor:best.p.dailyBudgetMinor,afterMinor:best.p.dailyBudgetMinor+amount}]}};
}
/** A move is applied without a person only if all of these hold; otherwise it waits for one-click approval. */
export function autoApplyAllowed(c:{ruleApproved:boolean;withinCapAfterMove:boolean;gateAllowed:boolean;sources:readonly PerformanceSource[]}){
 return c.ruleApproved&&c.withinCapAfterMove&&c.gateAllowed&&c.sources.length>0&&c.sources.every(s=>s==='REVIEWED');
}
/** Projected period spend after a move never exceeds the cap (CAP_TRIM moves are what bring it under). */
export function projectedAfterMove(periodSpendMinor:number,remainingDays:number,currentDaily:readonly {launchId:string;dailyBudgetMinor:number}[],move:ProposedMove){
 const after=new Map(move.budgets.map(b=>[b.launchId,b.afterMinor]));
 return Math.max(0,periodSpendMinor)+currentDaily.reduce((s,a)=>s+(after.get(a.launchId)??a.dailyBudgetMinor),0)*Math.max(1,Math.floor(remainingDays));
}
export const reversalOf=(m:Pick<ProposedMove,'budgets'>):ProposedMove=>({kind:'REVERSAL',fromLaunchId:null,toLaunchId:null,
 amountMinor:m.budgets.reduce((s,b)=>s+Math.abs(b.afterMinor-b.beforeMinor),0)/2,
 budgets:m.budgets.map(b=>({launchId:b.launchId,beforeMinor:b.afterMinor,afterMinor:b.beforeMinor}))});
/** Provider spend in micros to integer minor units of the same currency (floored). */
export function microsToMinor(micros:bigint,currency:string){
 const d=currencyMinorDigits(currency);return Number(micros/10n**BigInt(6-d));
}
export function minorToMicros(minor:number,currency:string){
 const d=currencyMinorDigits(currency);return BigInt(minor)*10n**BigInt(6-d);
}
/** Deterministic labelled synthetic performance for SIMULATION launches with no observations. */
export function simulatedPerformance(launchId:string,currency:string,dailyBudgetMinor:number,windowHours:number):AdPerformance{
 let h=0;for(const ch of launchId)h=(h*31+ch.charCodeAt(0))>>>0;
 const days=windowHours/24,spend=Math.round(dailyBudgetMinor*days*(0.7+(h%30)/100)),impressions=Math.round(spend*(3+(h%7)));
 const clicks=Math.round(impressions*(0.005+(h%11)/1000)),leads=Math.max(0,Math.round(clicks*(0.02+(h%5)/100)));
 return{launchId,currency,dailyBudgetMinor,spendMinor:spend,revenueMinor:Math.round(spend*(0.5+(h%13)/5)),impressions,clicks,leads,source:'SIMULATED'};
}

// ── Part XIV: approved campaign budget conformance (pure) ──
/** The part of the approved campaign context these checks read (structurally an ApprovedCampaignContext). */
export interface CampaignBudgetContext{campaignId:string;campaignName:string;strategyApproved:boolean;
 strategy:{tactics:{name:string;channel?:string;budgetMinor?:number}[];budgetCapMinor?:number;currency?:string}|null}
/** Strategy channels a paid ad on each provider draws its budget from. */
export const PROVIDER_STRATEGY_CHANNELS:Readonly<Record<AdsProvider,readonly string[]>>={META:['SOCIAL','DISPLAY','VIDEO'],GOOGLE:['SEARCH','DISPLAY','VIDEO']};
/** Statuses whose planned spend no longer counts against the campaign budget. */
export const LAUNCH_RELEASED_STATUSES=['REJECTED','FAILED','CANCELLED'] as const;
export const plannedDays=(startsAt:Date,endsAt:Date)=>Math.max(1,Math.ceil((endsAt.getTime()-startsAt.getTime())/86400000));
export const plannedTotalMinor=(a:{dailyBudgetMinor:number;startsAt:Date;endsAt:Date})=>a.dailyBudgetMinor*plannedDays(a.startsAt,a.endsAt);
/** Campaign limit: the approved cap, else the sum of approved tactic budgets. Null when no approved strategy. */
export function campaignLimitMinor(c:CampaignBudgetContext):number|null{
 if(!c.strategyApproved||!c.strategy)return null;
 return c.strategy.budgetCapMinor??c.strategy.tactics.reduce((s,t)=>s+(t.budgetMinor??0),0);
}
function strategyCurrencyProblem(c:CampaignBudgetContext,currency:string,what:string):string|null{
 if(!c.strategyApproved||!c.strategy)return 'Campaign "'+c.campaignName+'" has no approved strategy; approve its strategy and budget before '+what;
 if(!c.strategy.currency)return 'Campaign "'+c.campaignName+'" strategy has no currency';
 if(c.strategy.currency!==currency)return what[0]!.toUpperCase()+what.slice(1)+' is in '+currency+' but campaign "'+c.campaignName+'" budget is approved in '+c.strategy.currency+'; budgets are never converted across currencies';
 return null;
}
/**
 * An ad's planned spend (daily budget × planned days), plus what other live or pending ads of the same campaign already plan,
 * must fit both the approved campaign cap and the approved budget of the tactics on the provider's channels.
 */
export function launchBudgetProblem(c:CampaignBudgetContext,ad:{provider:AdsProvider;dailyBudgetMinor:number;currency:string;startsAt:Date;endsAt:Date},
 committed:{campaignMinor:number;channelMinor:number}={campaignMinor:0,channelMinor:0}):string|null{
 const cur=strategyCurrencyProblem(c,ad.currency,'launching paid ads');if(cur)return cur;
 const planned=plannedTotalMinor(ad),limit=campaignLimitMinor(c)!;
 if(committed.campaignMinor+planned>limit)return 'Planned spend '+planned+' ('+ad.dailyBudgetMinor+' × '+plannedDays(ad.startsAt,ad.endsAt)+' days) plus '+committed.campaignMinor+
  ' already planned exceeds the approved campaign budget of '+limit+' '+ad.currency+' minor units';
 const channels=PROVIDER_STRATEGY_CHANNELS[ad.provider];
 const tactics=c.strategy!.tactics.filter(t=>t.channel!==undefined&&channels.includes(t.channel));
 if(!tactics.length)return 'The approved strategy for "'+c.campaignName+'" has no tactic on '+channels.join('/')+' channels for '+ad.provider+' ads';
 const tacticBudget=tactics.reduce((s,t)=>s+(t.budgetMinor??0),0);
 if(committed.channelMinor+planned>tacticBudget)return 'Planned spend '+planned+' plus '+committed.channelMinor+' already planned exceeds the approved tactic budget of '+tacticBudget+' '+ad.currency+
  ' minor units ('+tactics.map(t=>t.name).join(', ')+')';
 return null;
}
/** A budget rule's spend cap may not exceed the approved budgets of the campaigns its ads belong to (one currency). */
export function ruleBudgetProblem(campaigns:readonly CampaignBudgetContext[],rule:{currency:string;spendCapMinor:number}):string|null{
 let limit=0;
 for(const c of campaigns){const p=strategyCurrencyProblem(c,rule.currency,'a budget rule');if(p)return p;limit+=campaignLimitMinor(c)!;}
 if(rule.spendCapMinor>limit)return 'Rule spend cap '+rule.spendCapMinor+' exceeds the approved campaign budget of '+limit+' '+rule.currency+' minor units';
 return null;
}
/**
 * After a move, each campaign's projected spend for the remaining days (its ads' daily budgets after the move) must stay within
 * its approved limit, and the move may not raise the total daily budget unless it is a reversal.
 */
export function moveCampaignBudgetProblem(move:Pick<ProposedMove,'kind'|'budgets'>,launches:readonly {launchId:string;campaignId:string;dailyBudgetMinor:number}[],
 limits:ReadonlyMap<string,number|null>,remainingDays:number):string|null{
 const after=new Map(move.budgets.map(b=>[b.launchId,b.afterMinor]));
 const before=move.budgets.reduce((s,b)=>s+b.beforeMinor,0),afterTotal=move.budgets.reduce((s,b)=>s+b.afterMinor,0);
 if(move.kind!=='REVERSAL'&&afterTotal>before)return 'The move raises total daily budget; moves must keep totals within the cap';
 if(move.kind==='CAP_TRIM')return null; // trims only reduce spend
 const days=Math.max(1,Math.floor(remainingDays)),per=new Map<string,number>();
 for(const l of launches)per.set(l.campaignId,(per.get(l.campaignId)??0)+(after.get(l.launchId)??l.dailyBudgetMinor)*days);
 for(const [campaignId,projected] of per){
  const limit=limits.get(campaignId);
  if(limit===null||limit===undefined)return 'Campaign '+campaignId+' has no approved budget; budget moves are blocked';
  if(projected>limit)return 'After the move campaign '+campaignId+' would plan '+projected+' minor units for the remaining '+days+' day(s), over its approved budget of '+limit;
 }
 return null;
}
