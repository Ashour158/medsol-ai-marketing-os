import {currencyMinorDigits} from "@medsol/contracts";
import {useCallback,useEffect,useState} from "react";
import {apiJson} from "./workspace-session";
const labels:Record<string,string>={IDEA:"Idea",PLANNED:"Planned",CONFIRMED:"Confirmed",LIVE:"Live",COMPLETED:"Completed",REVIEWED:"Reviewed",CANCELLED:"Cancelled",IN_REVIEW:"In review",DRAFT:"Draft",APPROVED:"Approved",REJECTED:"Rejected",CANDIDATE:"Candidate",REGISTERED:"Registered",WAITLISTED:"Waitlisted",CHECKED_IN:"Checked in",RECALLED:"Recalled",ACKNOWLEDGED:"Acknowledged",PENDING:"Pending",CONTRACT_RECORDED:"External contract recorded",DELIVERED:"Delivered",READY_FOR_OWNER:"Ready for owner — not sent",CONTENT_RECORDED:"Content reference recorded",FEEDBACK_RECORDED:"Feedback recorded",SETTLEMENT_RECORDED:"Settlement reference recorded"};
export const label=(s:string)=>labels[s]??s.replace(/_/g," ").toLowerCase();
export const val=(f:FormData,k:string)=>String(f.get(k)??"").trim();
export const num=(f:FormData,k:string)=>Number(val(f,k));
export const split=(s:string)=>s.split(/[,\n]/).map(x=>x.trim()).filter(Boolean);
export const utc=(s:string)=>new Date(s).toISOString();
export const dayStart=(s:string)=>s+"T00:00:00.000Z";
/** A person types 100 for EGP 100; the API wants whole minor units (G1-026). Rounds to the currency's own decimals. */
export function toMinor(amount:number,currency:string){return Math.round(amount*10**currencyMinorDigits(currency));}
export function money(amount:number,currency:string){try{const d=currencyMinorDigits(currency);const div=10**d;return currency+" "+Math.floor(amount/div).toLocaleString()+(d?"."+String(amount%div).padStart(d,"0"):"");}catch{return currency+" "+amount+" minor units";}}
export function useX2<T>(path:string,allowed:boolean){
 const [data,setData]=useState<T|null>(null),[loading,setLoading]=useState(allowed),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const reload=useCallback(async()=>{if(!allowed)return;setLoading(true);try{setData(await apiJson<T>(path));setError("");}catch(e){setError(e instanceof Error?e.message:"Could not load workspace");}finally{setLoading(false);}},[path,allowed]);
 useEffect(()=>{void reload();},[reload]);
 const post=useCallback(async(p:string,b:unknown)=>{setBusy(true);setError("");setNotice("");try{await apiJson(p,{method:"POST",body:b});await reload();setNotice("Saved. Workspace refreshed.");}catch(e){setError(e instanceof Error?e.message:"Unable to save");}finally{setBusy(false);}},[reload]);
 return{data,loading,busy,error,notice,reload,post};
}
export type Ref={id:string;name:string};
export type Versioned={id:string;version:number;status:string};
export type Event=Versioned&{title:string;eventType:string;purpose:string;audience:string;venue:string;virtual:boolean;startsAt:string;endsAt:string;timeZone:string;capacity:number;currency:string;goals:{leads:number;meetings:number;attendance:number;pipelineMinor:number};budget:{name:string;plannedMinor:number;planLineId:string|null}[];checklist:{key:string;label:string;dueAt:string;done:boolean;owner:string|null}[];runOfShow:{label:string;at:string}[];registered:number;waitlisted:number;checkedIn:number;consentedLeadCount:number;roi:{costMinor:number;costPerLeadMinor:number|null;costPerMeetingMinor:number|null;followUps:{title:string;dueAt:string}[]}|null;};
export type Vendor=Versioned&{eventId:string;supplier:string;category:string;quoteMinor:number;score:number};
export type Registration=Versioned&{eventId:string;name:string;company:string;consent:boolean};
export type Creator=Versioned&{handle:string;platform:string;expiresAt:string;deliverables:string};
export type Communication=Versioned&{title:string;audienceClass:string;draftRef:string;feedback:string|null};
export type EventData={currency:string;events:Event[];vendors:Vendor[];registrations:Registration[];creators:Creator[];communications:Communication[];users:Ref[]};
export type Stock=Versioned&{name:string;materialKind:string;approvalCode:string;expiresAt:string;warehouse:number;holders:{holder:string;quantity:number}[];distributionBlocked:boolean};
export type Recall=Versioned&{stockId:string;holder:string;quantity:number;reason:string};
export type Placement={id:string;version:number;channel:string;market:string;currency:string;costMinor:number;startsAt:string;endsAt:string;proofRef:string|null;results:{source:string;impressions:number;responses:number;evidence:string}|null};
export type Claim=Versioned&{partner:string;productId:string;claimMinor:number;fundMinor:number;currency:string;disputeReason:string|null};
export type FieldData={currency:string;stocks:Stock[];recalls:Recall[];placements:Placement[];claims:Claim[];trade:{id:string;version:number;retailer:string;activity:string;market:string;outcome:string}[];products:Ref[]};
export type Engagement=Versioned&{engagementType:string;professional:{name:string;specialty:string;institution:string;country:string};purpose:string;deliverables:string;fmvRef:string;compensationMinor:number;currency:string;plannedDate:string;deliveryEvidence:string|null};
/** Offset (minutes) of a time zone at an instant, from Intl only. */
function offsetMinutes(instant:number,timeZone:string){
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone,hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit'})
  .formatToParts(new Date(instant)).filter(x=>x.type!=='literal').map(x=>[x.type,Number(x.value)]));
 return (Date.UTC(p.year!,p.month!-1,p.day!,p.hour!,p.minute!,p.second!)-Math.floor(instant/1000)*1000)/60000;
}
/**
 * R6b: an event's "YYYY-MM-DDTHH:mm" is wall-clock time in the event's own zone, not the browser's. Converts it to UTC
 * (two passes settle daylight-saving boundaries). Invalid zones or values throw so the form can say so.
 */
export function zonedLocalToUtc(local:string,timeZone:string):string{
 const m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
 if(!m)throw new Error('Enter a date and time');
 new Intl.DateTimeFormat('en-US',{timeZone}); // throws RangeError for an unknown zone
 const wall=Date.UTC(+m[1]!,+m[2]!-1,+m[3]!,+m[4]!,+m[5]!);
 let guess=wall-offsetMinutes(wall,timeZone)*60000;
 guess=wall-offsetMinutes(guess,timeZone)*60000;
 return new Date(guess).toISOString();
}
/** Shows a stored instant in the event's zone, labelled with that zone. */
export function formatInZone(iso:string,timeZone:string,locale?:string){
 try{return new Intl.DateTimeFormat(locale,{timeZone,dateStyle:'medium',timeStyle:'short'}).format(new Date(iso));}
 catch{return new Date(iso).toISOString();}
}
