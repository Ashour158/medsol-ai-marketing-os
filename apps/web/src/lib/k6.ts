import {currencyPrecision} from "./ui-format";
/** Build-24 K6 web helpers: human labels and small pure transforms (tested with vitest). */
export const AUDIENCE_LABELS:Record<string,string>={PROFESSIONAL:"Healthcare / trade professionals",PATIENT_CONSUMER:"Patients and consumers",CONSUMER:"Consumers",
 B2B_BUYER:"Business buyers",DISTRIBUTOR:"Distributors",TENDER:"Tenders and hospitals",INTERNAL:"Internal staff",GENERAL:"General public"};
export const CHANNEL_LABELS:Record<string,string>={LINKEDIN:"LinkedIn",INSTAGRAM:"Instagram",FACEBOOK:"Facebook",X:"X",TIKTOK:"TikTok",YOUTUBE:"YouTube",EMAIL:"Email",
 WEBSITE:"Website",SEARCH:"Search",PAID_SOCIAL:"Paid social",EVENTS:"Events",PRINT:"Print",OOH:"Outdoor",BROADCAST:"TV / radio",FIELD:"Field force",PR:"PR",WHATSAPP:"WhatsApp",OTHER:"Other"};
export const REGIME_LABELS:Record<string,string>={NONE:"None",FDA_RX:"US FDA — prescription drugs",FDA_DEVICE:"US FDA — medical devices",EU_RX:"EU — medicines",EU_MDR:"EU MDR — devices (CE)",
 EFPIA_CODE:"EFPIA code",IFPMA_CODE:"IFPMA code",EG_EDA:"Egypt EDA",SA_SFDA:"Saudi SFDA",AE_MOHAP:"UAE MOHAP",GDPR:"GDPR (privacy)",OTHER:"Other"};
export const JURISDICTION_LABELS:Record<string,string>={US:"United States",EU:"European Union",UK:"United Kingdom",EG:"Egypt",SA:"Saudi Arabia",AE:"United Arab Emirates",GLOBAL:"Global / general"};
export const PRODUCT_TYPE_LABELS:Record<string,string>={RX_DRUG:"Prescription medicine",OTC_DRUG:"Over-the-counter medicine",MEDICAL_DEVICE:"Medical device",SUPPLEMENT:"Supplement",COSMETIC:"Cosmetic",GENERAL:"General product or service"};
export const STATUS_LABELS:Record<string,string>={DRAFT:"Draft",IN_REVIEW:"In review",APPROVED:"Approved",REJECTED:"Rejected",SUPERSEDED:"Superseded",CHECKS_FAILED:"Checks failed",
 READY_FOR_REVIEW:"Ready for review",REVIEW_REQUIRED:"Re-review required",EXPIRED:"Expired",WITHDRAWN:"Withdrawn",OPEN:"Open",INVESTIGATING:"Investigating",ACTION_PLANNED:"Action planned",
 VERIFYING:"Verifying",CLOSED:"Closed",REPORTED:"Reported",ACKNOWLEDGED:"Acknowledged",FORWARDED:"Forwarded to owner",CLOSED_NOT_SAFETY:"Closed — not a safety case",
 FIXING:"Fixing",RESOLVED:"Resolved",ACCEPTED_RISK:"Risk accepted",RISING_FAST:"Rising fast",NEW:"New, no earlier week to compare",RISING:"Rising",STEADY:"Steady",COOLING:"Cooling"};
export const label=(map:Record<string,string>,v:string)=>map[v]??v.toLowerCase().replace(/_/g," ").replace(/^\w/,c=>c.toUpperCase());
export const statusLabel=(v:string)=>label(STATUS_LABELS,v);
/** Turns API errors into actionable text; names the missing permission. */
export function friendlyError(e:unknown){
 const m=e instanceof Error?e.message:String(e);
 const p=/permission denied: ([a-z-]+:[a-z]+)/i.exec(m);
 if(p)return "You need the "+p[1]+" permission for this. Ask your administrator.";
 if(/changed|reload/i.test(m))return m.replace(/\.$/,"")+".";
 return m||"Something went wrong. Try again.";
}
/** Splits a comma/newline separated text field into a clean, de-duplicated list. */
export const splitList=(v:string,max=100)=>[...new Set(v.split(/[\n,]/).map(x=>x.trim()).filter(Boolean))].slice(0,max);
export const VERDICT_LABEL:Record<string,string>={BLOCKED:"Blocked — fix the failed checks",CHECKS_PASSED_HUMAN_SIGNOFF_REQUIRED:"Checks passed — human sign-off required",
 NO_APPROVED_RULEBOOK:"No approved rulebook for this market and audience"};
export const OUTCOME_STYLE:Record<string,{bg:string;fg:string;text:string;tone:"ok"|"danger"|"warn"}>={
 PASS:{bg:"var(--ok-50)",fg:"var(--ok-ink)",text:"Pass",tone:"ok"},
 FAIL:{bg:"var(--danger-50)",fg:"var(--danger-ink)",text:"Fail",tone:"danger"},
 NEEDS_HUMAN:{bg:"var(--warn-50)",fg:"var(--warn-ink)",text:"Reviewer must check",tone:"warn"},
};
export function outcomeTone(outcome:string):"ok"|"danger"|"warn"{
 return OUTCOME_STYLE[outcome]?.tone??"danger";
}
export const VOICE_BAND:Record<string,string>={ON_VOICE:"On voice",NEEDS_EDIT:"Needs edits",OFF_VOICE:"Off voice"};
export const TRAITS=[{id:"formality",low:"Casual",high:"Formal"},{id:"warmth",low:"Reserved",high:"Warm"},{id:"energy",low:"Calm",high:"Energetic"},
 {id:"technicality",low:"Plain language",high:"Technical"},{id:"humor",low:"Serious",high:"Playful"}] as const;
export function moneyLabel(minor:number,currency:string){
 const major=minor/10**currencyPrecision(currency);
 try{return new Intl.NumberFormat(undefined,{style:"currency",currency,maximumFractionDigits:0}).format(major);}catch{return major.toFixed(0)+" "+currency;}
}
