import {currencyPrecision} from "./ui-format";
import {useCallback,useEffect,useState} from "react";
import {apiJson} from "./workspace-session";
export const LABELS:Record<string,string>={TODO:"To do",IN_PROGRESS:"In progress",IN_REVIEW:"In review",DONE:"Done",BLOCKED:"Blocked",CANCELLED:"Cancelled",NEW:"New",TRIAGED:"Triaged",DRAFT:"Draft",APPROVED:"Approved",REJECTED:"Rejected",REQUESTED:"Requested",QUOTED:"Quoted",PO_RECORDED:"PO recorded",DELIVERED:"Delivered",INVOICED:"Invoiced",GO_APPROVED:"Go decision approved",HOLD:"Hold",REVIEW_ACCEPTED:"Review accepted",RUNNING:"On time",WARNING:"Due soon",BREACHED:"Overdue",SATISFIED:"Completed on time",NO_DATA:"No observation",ON_TRACK:"On track",OFF_TRACK:"Off track",INCREASE:"Increase",DECREASE:"Decrease",STANDARD:"Standard",AGENCY_BRIEF:"Agency brief",LOW:"Low",NORMAL:"Normal",HIGH:"High",URGENT:"Urgent"};
export const label=(s:string)=>LABELS[s]??s.replace(/_/g," ").toLowerCase();
export const text=(f:FormData,key:string)=>String(f.get(key)??"").trim();
export const int=(f:FormData,key:string)=>Number(text(f,key));
export const split=(s:string)=>s.split(/[,\n]/).map(v=>v.trim()).filter(Boolean);
export const utc=(s:string)=>new Date(s).toISOString();
export function money(minor:number,currency:string){
 if(!Number.isSafeInteger(minor))return "Unknown";
 try{const fmt=new Intl.NumberFormat(undefined,{style:"currency",currency});const digits=currencyPrecision(currency);
 // Keep the amount as an exact integer string until display formatting.
 const divisor=10**digits,abs=Math.abs(minor),whole=Math.floor(abs/divisor),rest=String(abs%divisor).padStart(digits,"0");
 const sign=minor<0?"-":"";
 return currency+" "+sign+whole.toLocaleString()+(digits?"."+rest:"");
 }catch{return currency+" "+minor+" minor units";}
}
export function useX1<T>(path:string,allowed:boolean){
 const [data,setData]=useState<T|null>(null),[loading,setLoading]=useState(allowed),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const refresh=useCallback(async()=>{if(!allowed)return;setLoading(true);try{setData(await apiJson<T>(path));setError("");}catch(e){setError(e instanceof Error?e.message:"Could not load workspace");}finally{setLoading(false);}},[path,allowed]);
 useEffect(()=>{void refresh();},[refresh]);
 const post=useCallback(async(p:string,body:unknown,success?:(result:unknown)=>string)=>{setBusy(true);setError("");setNotice("");try{const result=await apiJson(p,{method:"POST",body});await refresh();setNotice(success?.(result)??"Saved. Workspace refreshed.");}catch(e){setError(e instanceof Error?e.message:"Operation failed");}finally{setBusy(false);}},[refresh]);
 return{data,loading,busy,error,notice,refresh,post};
}
export type Ref={id:string;name:string};
export type Task={id:string;version:number;title:string;description:string;type:string;status:string;priority:string;assignee:string;
 estimateMinutes:number;dependencies:string[];watchers:string[];checklist:{label:string;done:boolean}[];dueAt:string;sla:string;
 agency:{supplier:string;deliverables:string;rating:number|null}|null;rollover?:{week:string;automatic:boolean}};
export type Service={id:string;name:string;version:number;requiredFields:string[];defaultAssigneeRole:string;enabled:boolean;policy:{targetMinutes:number;warningMinutes:number}};
export type WorkRequest={id:string;version:number;title:string;serviceId:string;status:string;requestedBy:string;notBefore:string|null;dueBy:string|null};
export type WorkHomeData={tasks:Task[];catalog:Service[];requests:WorkRequest[];users:(Ref&{role:string})[];capacity:{assignee:string;estimateMinutes:number;weeklyMinutes:number|null;overAllocated:boolean}[];workflowGates:{id:string;workflowExecutionId:string;stepKey:string;assignedReviewerUserId:string|null}[]};
export type PlanLine={id:string;version:number;year:number;quarter:number;program:string;tactic:string;market:string;channel:string;currency:string;plannedMinor:number;committedMinor:number;actualMinor:number;varianceMinor:number;forecastMinor:number;availableMinor:number;status:string};
export type Purchase={id:string;version:number;planLineId:string;title:string;status:string;committedMinor:number;actualMinor:number;quotes:{supplier:string;minor:number;scope:string;attachments:string[]}[];selectedQuote:number|null};
export type Launch={id:string;version:number;productId:string;markets:string[];launchDate:string;status:string;checklist:{key:string;owner:string;evidence:string;approvalId:string|null}[]};
export type Closeout={id:string;version:number;campaignId:string;status:string;lessons:{text:string;tags:string[]}[];obligations:string};
export type PlanningData={lines:PlanLine[];purchases:Purchase[];currency:string;campaigns:Ref[];brands:Ref[];products:Ref[];users:Ref[];launches:Launch[];closeouts:Closeout[];allocations:{currency:string;quarter:number;channel:string;productId:string|null;plannedMinor:number;committedMinor:number;actualMinor:number}[]};
export type Kpi={id:string;version:number;objectiveId:string;name:string;unit:string;direction:string;baseline:number;target:number;actual:number|null;period:string;state:string;source:string|null;corrective:{title:string;description:string}|null;correctiveTaskId:string|null};
export type GoalsData={goals:(Ref&{status?:string})[];kpis:Kpi[]};
