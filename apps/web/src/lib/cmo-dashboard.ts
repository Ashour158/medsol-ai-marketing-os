// Blueprint: WF97
/** v2.8 Part XIV WF97 CMO command dashboard: response types and pure view helpers (no React). */
export type ReviewState="APPROVED"|"COMMITTED"|"REVIEWED"|"UNREVIEWED"|"RECORDED"|"PENDING"|"ESTIMATED"|"VERIFIED"|"NOT_AVAILABLE";
export interface Figure<T>{value:T;source:string;reviewState:ReviewState;simulated:boolean;note?:string}
export interface Unavailable{available:false;reason:string}
export interface BudgetRow{currency:string;approvedPlanMinor:Figure<number>;strategyPlannedMinor:Figure<number>;strategyCapMinor:Figure<number|null>;
 committedMinor:Figure<number>;committedSimulatedMinor:Figure<number>;actualReviewedMicros:Figure<string>;actualUnreviewedMicros:Figure<string>;actualSimulatedMicros:Figure<string>;
 bars:{plan:number;committed:number;actualReviewed:number;actualUnreviewed:number};labels:string[]}
export interface ChannelRow{channel:string;publications:number;visits:number;leads:number;simulatedLeads:number;qualified:number;opportunities:number;customers:number}
export interface TrendPoint{weekStart:string;leads:number;qualified:number;opportunities:number;customers:number}
export interface ApprovalAgingRow{objectType:string;workspacePath:string|null;total:number;actionableByMe:number;oldestHours:number;bands:Record<string,number>}
export interface ReviewItem extends Figure<number>{kind:string;href:string}
export interface CmoDashboard{organizationId:string;asOf:string;filters:{from:string;to:string;brandId:string|null};
 budget:{rows:BudgetRow[];truncated:boolean;currencyNote:string;href:string}|Unavailable;
 channels:(Figure<ChannelRow[]>&{windowDays:number;customersSource:string;href:string})|Unavailable;
 pipeline:{trend:Figure<TrendPoint[]>;truncated:boolean;href:string}|Unavailable;
 approvals:Figure<ApprovalAgingRow[]>&{truncated:boolean;href:string};
 production:{campaignsByPhase:Figure<{status:string;count:number}[]>;awaitingReview:ReviewItem[];href:string};
 ai:{estimatedUsd:Figure<number>;verifiedBilledUsd:Figure<number>;monthlyBudget:Figure<{limitMicros:string;spentMicros:string;reservedMicros:string}|null>;href:string}|Unavailable;
 incidents:Figure<{open:number;shown:number}>&{href:string};
 /** Part XV (E26/WF63): how people received AI output. Optional so older API responses still render. */
 aiQuality?:Figure<AiQuality>&{truncated:boolean;href:string};
 externalEffectsAuthorized:false}

export const isAvailable=<T extends object>(s:T|Unavailable):s is T=>!("available" in s&&s.available===false);
const DATE=/^\d{4}-\d{2}-\d{2}$/,ID=/^[A-Za-z0-9_-]{1,128}$/;
/** API path for the dashboard with optional filters; invalid values are dropped (the API re-validates). */
export function cmoDashboardPath(f:{from?:string;to?:string;brandId?:string}={}){
 const q=[f.from&&DATE.test(f.from)?"from="+f.from:"",f.to&&DATE.test(f.to)?"to="+f.to:"",f.brandId&&ID.test(f.brandId)?"brandId="+f.brandId:""].filter(Boolean);
 return "dashboards/cmo"+(q.length?"?"+q.join("&"):"");
}
/** Badge text for a figure: review state plus a simulation marker. */
export function figureBadge(f:Pick<Figure<unknown>,"reviewState"|"simulated">){
 const state:Record<ReviewState,string>={APPROVED:"Approved",COMMITTED:"Committed",REVIEWED:"Reviewed",UNREVIEWED:"Unreviewed",RECORDED:"Recorded",PENDING:"Pending review",ESTIMATED:"Estimate",VERIFIED:"Verified billing",NOT_AVAILABLE:"Not available"};
 return f.simulated?state[f.reviewState]+" · Simulated":state[f.reviewState];
}
export const microsToMajor=(micros:string)=>Number(BigInt(micros))/1e6;
/** Bar widths (0–100 %) for one currency, scaled to the largest of its own figures only. */
export function budgetBars(r:BudgetRow){
 const b=r.bars,max=Math.max(b.plan,b.committed,b.actualReviewed+b.actualUnreviewed,0);
 const pct=(v:number)=>max>0?Math.round(v/max*1000)/10:0;
 return{plan:pct(b.plan),committed:pct(b.committed),actualReviewed:pct(b.actualReviewed),actualUnreviewed:pct(b.actualUnreviewed),
  utilisation:b.plan>0?Math.round((b.actualReviewed/b.plan)*100):null};
}
/** Polyline points for a small trend chart (inline SVG, no chart library). */
export function trendPoints(values:readonly number[],w=240,h=60){
 if(!values.length)return "";const max=Math.max(1,...values),step=values.length>1?w/(values.length-1):0;
 return values.map((v,i)=>(i*step).toFixed(1)+","+(h-(v/max)*h).toFixed(1)).join(" ");
}
export const ageTone=(hours:number):"ok"|"warn"|"danger"=>hours<24?"ok":hours<=72?"warn":"danger";
/** Workspace path for an approval type, falling back to the approvals inbox. */
export const approvalHref=(r:Pick<ApprovalAgingRow,"workspacePath">)=>r.workspacePath&&r.workspacePath.startsWith("/app/")?r.workspacePath:"/app/approvals";
/** Format a micros amount (spend observations, AI budget) in its own currency. */
export function formatMicros(micros:string,currency:string,locale="en-GB"){
 try{return new Intl.NumberFormat(locale,{style:"currency",currency}).format(microsToMajor(micros));}catch{return microsToMajor(micros).toFixed(2)+" "+currency;}
}
export const AGE=["Under 24h","1–3 days","Over 3 days"] as const;
export type AiQuality={drafts:{source:string;total:number;keptAsWritten:number;edited:number;discarded:number;inProgress:number;acceptanceRate:number|null}[];
 runs:{completed:number;needsPerson:number;failed:number;other:number;successRate:number|null}};
export const DRAFT_SOURCE_LABELS:Record<string,string>={AI_MODEL:"AI-written",TEMPLATE:"Template (not AI)",SIMULATED_MODEL:"Simulated AI (not AI)"};
export const pctLabel=(n:number|null)=>n===null?"—":n+"%";
