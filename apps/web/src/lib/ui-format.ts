import {currencyMinorDigits} from "@medsol/contracts";
/** Shared, pure display helpers so every screen speaks the same plain language. */
export function currencyPrecision(currency:string):number{
 // ISO 4217 exponents, never the browser's Intl table (they disagree for e.g. IQD and HUF).
 try{return currencyMinorDigits(currency);}catch{return 2;}
}

export function parseMoneyToMinor(value:string,currency:string,precision=currencyPrecision(currency)):number|null{
 if(!/^[A-Z]{3}$/.test(currency)||!Number.isInteger(precision)||precision<0||precision>6)return null;
 const normalized=value.trim().replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)%16)).replace(/٫/g,".");
 const match=/^(-?)(?:(\d+)(?:\.(\d*))?|\.(\d+))$/.exec(normalized);
 if(!match)return null;
 const fraction=match[3]??match[4]??"";
 if(fraction.length>precision||precision===0&&normalized.includes("."))return null;
 const minor=Number((match[2]??"0")+fraction.padEnd(precision,"0"));
 return Number.isSafeInteger(minor)?match[1]&&minor?-minor:minor:null;
}

export function moneyInputValue(minor:number,currency:string,precision=currencyPrecision(currency)):string{
 if(!Number.isSafeInteger(minor))return "";
 const digits=String(Math.abs(minor)).padStart(precision+1,"0");
 const value=precision?digits.slice(0,-precision)+"."+digits.slice(-precision):digits;
 return minor<0?"-"+value:value;
}

export function formatMoney(minor:number,currency="EGP",language:"en"|"ar"="en",precision=currencyPrecision(currency)){
 // The Arabic locale with the Latin numbering system: Western digits and Latin
 // separators from Intl in one pass, with the Arabic currency abbreviation kept.
 // Post-processing ar-EG's output would leave U+066B and U+066C behind, which
 // produces a number in neither numeral system.
 const locale=language==="ar"?"ar-EG-u-nu-latn":"en-GB";
 if(!Number.isFinite(minor))return "—";
 const amount=minor/10**precision;
 try{
  return new Intl.NumberFormat(locale,{
   style:"currency",currency,minimumFractionDigits:Math.min(precision,currencyPrecision(currency)),maximumFractionDigits:precision,
  }).format(amount);
 }catch{return amount.toFixed(precision)+" "+currency;}
}

/** Shifts the decimal rate between whole-currency and API integer scales. */
export function shiftCurrencyRate(rate:string,places:number):string{
 const [whole,fraction=""]=rate.split(".");
 if(!whole||!/^\d+(?:\.\d+)?$/.test(rate))return rate;
 const digits=whole+fraction;
 const point=whole.length+places;
 const left=point<=0?"0":digits.slice(0,point).padEnd(point,"0");
 const right=point<=0?"0".repeat(-point)+digits:digits.slice(point);
 const significant=right.replace(/0+$/,"");
 return (left.replace(/^0+(?=\d)/,"")||"0")+(significant?"."+significant:"");
}

/** "IN_REVIEW" → "In review"; "approval_pending" → "Approval pending". */
export function humanize(value:string|null|undefined){
 if(!value)return "";
 const s=value.replace(/[_-]+/g," ").trim().toLowerCase();
 return s.charAt(0).toUpperCase()+s.slice(1);
}
/**
 * One place decides the numeral system for formatted output. Western digits are
 * the product default, matching the dates and the relative times already shown
 * in Arabic, and Egyptian business software generally. Changing this constant to
 * "arabic-indic" is the whole change if the decision is ever reversed.
 */
export const DEFAULT_NUMERAL_SYSTEM:"western"|"arabic-indic"="western";

const ARABIC_INDIC=/[\u0660-\u0669]/g;
export function localizeDigits(value:string,system:"western"|"arabic-indic"=DEFAULT_NUMERAL_SYSTEM){
 if(system!=="western")return value;
 return value.replace(ARABIC_INDIC,d=>String(d.charCodeAt(0)-0x0660));
}

export function relativeTime(iso:string|Date,now=new Date(),locale:"en"|"ar"="en"){
 const t=typeof iso==="string"?Date.parse(iso):iso.getTime();
 if(!Number.isFinite(t))return "";
 const s=Math.round((t-now.getTime())/1000),a=Math.abs(s);
 const rtf=new Intl.RelativeTimeFormat(locale,{numeric:"auto"});
 const out=(v:string)=>localizeDigits(v);
 if(a<60)return out(rtf.format(s,"second"));if(a<3600)return out(rtf.format(Math.round(s/60),"minute"));
 if(a<86400)return out(rtf.format(Math.round(s/3600),"hour"));if(a<86400*30)return out(rtf.format(Math.round(s/86400),"day"));
 return out(new Date(t).toLocaleDateString(locale==="en"?"en-GB":locale,{day:"numeric",month:"short",year:"numeric"}));
}
export function initials(nameOrEmail:string){
 const base=nameOrEmail.split("@")[0]!.replace(/[._-]+/g," ").trim();
 const parts=base.split(/\s+/).filter(Boolean);
 return ((parts[0]?.[0]??"?")+(parts[1]?.[0]??"")).toUpperCase();
}
/** Campaign lifecycle, grouped into the stages a marketer recognises. */
export const CAMPAIGN_FLOW:Record<string,readonly string[]>={IDEA:["ASSESSMENT"],ASSESSMENT:["PROPOSED"],PROPOSED:["APPROVAL_PENDING"],APPROVAL_PENDING:[],APPROVED:["PLANNING"],
 PLANNING:["IN_PRODUCTION"],IN_PRODUCTION:["REVIEW"],REVIEW:["READY"],READY:["LIVE"],LIVE:["OPTIMIZING","COMPLETED"],OPTIMIZING:["LIVE","COMPLETED"],COMPLETED:["ANALYZED"],
 ANALYZED:["LEARNED"],LEARNED:["ARCHIVED"],ARCHIVED:[]};
export const CAMPAIGN_STAGES:readonly {id:string;label:string;statuses:readonly string[]}[]=[
 {id:"shape",label:"Shaping",statuses:["IDEA","ASSESSMENT","PROPOSED"]},
 {id:"approve",label:"Awaiting approval",statuses:["APPROVAL_PENDING"]},
 {id:"plan",label:"Planning & production",statuses:["APPROVED","PLANNING","IN_PRODUCTION","REVIEW","READY"]},
 {id:"live",label:"Live",statuses:["LIVE","OPTIMIZING"]},
 {id:"done",label:"Completed & learning",statuses:["COMPLETED","ANALYZED","LEARNED","ARCHIVED"]},
];
export const stageOf=(status:string)=>CAMPAIGN_STAGES.find(s=>s.statuses.includes(status))?.id??"shape";
/** Approval object types → the workspace where they are decided, and a plain name. */
export function approvalKind(objectType:string):{label:string;tab:string|null}{
 const t=objectType.replace(/^Governed:/,"");
 const map:Record<string,{label:string;tab:string|null}>={
  Campaign:{label:"Campaign",tab:"campaigns"},CreativeAssetRevision:{label:"Creative asset",tab:"creative"},BlueprintWorkflowStep:{label:"Workflow step",tab:"workflows"},
  RegulatedMaterial:{label:"Regulated material",tab:"compliance"},ProfileCampaignStrategy:{label:"Campaign strategy",tab:"strategy"},
  ProfileMarketingContext:{label:"Company context",tab:"company"},ProfileBrandVoice:{label:"Brand voice",tab:"brand"},ProfileRulebook:{label:"Review rulebook",tab:"compliance"},
  CustomKpi:{label:"Custom KPI",tab:"goals"},MarketingConfigPackage:{label:"Configuration package",tab:"configuration"},PlanExchangeRate:{label:"Exchange rate",tab:"budget"},
  PublicationPlan:{label:"Publication plan",tab:"social"},EmailSend:{label:"Email rehearsal",tab:"email"},
  CustomMomentPlan:{label:"Custom moment",tab:"calendar"},SyntheticPricePromotionProposal:{label:"Price proposal",tab:"performance"},
  AnnualPlan:{label:"Yearly plan",tab:"budget"},QuarterObjective:{label:"Quarterly objective",tab:"goals"},PlanLine:{label:"Plan line",tab:"budget"},
  PlanAmendment:{label:"Plan amendment",tab:"budget"},PlanScenario:{label:"Plan scenario",tab:"budget"},
  PurchaseOrderAmendment:{label:"Purchase order amendment",tab:"budget"},SocialCommunityCase:{label:"Community case",tab:"community"},
  MarketingPlanLine:{label:"Plan line",tab:"budget"},MarketingPurchase:{label:"Purchase request",tab:"budget"},
  MarketingCampaignCloseout:{label:"Campaign close-out",tab:"budget"},MarketingLaunchReadiness:{label:"Launch readiness",tab:"readiness"},
  MarketingWorkTask:{label:"Work task",tab:"tasks"},MarketingAdProposal:{label:"Advertising proposal",tab:"ads"},
  MotionProject:{label:"Motion project",tab:"motion"},CopyVariant:{label:"Campaign copy",tab:"content"},
  CreativeTemplate:{label:"Creative template",tab:"templates"},LocalizedCreative:{label:"Localized creative",tab:"localization"},
  ContentSeriesPlan:{label:"Content series",tab:"content"},ContentDraft:{label:"Content draft",tab:"content"},
  AgentTeachingExample:{label:"Agent teaching example",tab:"workforce"},TenantAgentProfile:{label:"Agent profile",tab:"workforce"},
  KnowledgeConflictResolution:{label:"Knowledge conflict",tab:"knowledge"},SafetyProcedure:{label:"Safety procedure",tab:"quality"},
  SimulationConnection:{label:"Simulated connection",tab:"integrations"},VoiceEditEvidence:{label:"Brand voice revision",tab:"brand"},
  TenantDeletionRequest:{label:"Tenant deletion request",tab:"settings"},MasterDataImport:{label:"Master data import",tab:"configuration"},
  ManagementKitInstallation:{label:"Management kit",tab:"configuration"},
  WorkflowStepSkip:{label:"Workflow step skip",tab:"workflows"},BrainRunStepSkip:{label:"Agent run step skip",tab:"workforce"},
 };
 return map[t]??{label:humanize(t.replace(/([a-z])([A-Z])/g,"$1 $2")),tab:objectType.startsWith("Governed:")?"tasks":"approvals"};
}
/** Reported figures in millionths of a currency unit (as the performance API stores them), shown as money. */
export function formatMicros(micros:string|null|undefined,currency:string|null|undefined){
 if(micros==null||!/^\d+$/.test(micros))return "—";
 const precision=currency?currencyPrecision(currency):2;
 const minor=Number(BigInt(micros)/10n**BigInt(6-precision));
 return currency?formatMoney(minor,currency):(minor/100).toFixed(2);
}
/** Share of budget used, 0–100, or null when there is no budget. */
export const percentOf=(part:number,whole:number)=>whole>0?Math.min(100,Math.round(part*100/whole)):null;
/** CMO money view from the campaign portfolio: reported revenue and spend summed only within one currency. */
export type PortfolioResultRow={status:string;results:{spendMicros:string|null;revenueMicros:string|null;leads:string|null;currency:string|null;status:string}};
export function portfolioReturn(rows:readonly PortfolioResultRow[]){
 const reported=rows.filter(r=>r.results.status==="REPORTED");
 const currencies=new Set(reported.filter(r=>r.results.spendMicros||r.results.revenueMicros).map(r=>r.results.currency));
 const sum=(k:"spendMicros"|"revenueMicros"|"leads")=>reported.reduce((a,r)=>a+BigInt(r.results[k]??"0"),0n);
 const spend=sum("spendMicros"),revenue=sum("revenueMicros"),leads=sum("leads");
 const single=currencies.size===1?[...currencies][0]??null:null;
 return{campaignsWithResults:reported.length,live:rows.filter(r=>r.status==="LIVE"||r.status==="OPTIMIZING").length,
  leads:reported.length?leads.toString():null,currency:single,mixedCurrency:currencies.size>1,
  spendMicros:single?spend.toString():null,revenueMicros:single?revenue.toString():null,
  // Only campaigns that report both spend and revenue form the return: never revenue of one campaign over spend of another.
  returnOnSpend:single?matchedReturn(reported.filter(r=>r.results.currency===single)):null};
}
function matchedReturn(rows:readonly PortfolioResultRow[]){
 const matched=rows.filter(r=>r.results.spendMicros&&r.results.revenueMicros&&BigInt(r.results.spendMicros)>0n);
 if(!matched.length)return null;
 const spend=matched.reduce((a,r)=>a+BigInt(r.results.spendMicros!),0n),revenue=matched.reduce((a,r)=>a+BigInt(r.results.revenueMicros!),0n);
 return Number(revenue*100n/spend)/100;
}
