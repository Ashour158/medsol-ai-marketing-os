/** Pure request builders and result summaries for the fix-pass screens (knowledge conflicts, agency
 * grants, close-out archive/lessons, measurement sync, motion render jobs). The API re-validates everything. */
type Built<T>={ok:true;body:T}|{ok:false;error:string};
const reasonOk=(r:string,min:number,max:number)=>r.length>=min&&r.length<=max;

export const CONFLICT_OUTCOMES=[
 {id:"KEEP_FROM",name:"Keep the first source, replace the second"},
 {id:"KEEP_TO",name:"Keep the second source, replace the first"},
 {id:"BOTH_VALID",name:"Both sources are valid"},
] as const;
/** Z3 (WF84) resolve body: {outcome, reason (12-1000 chars)}. */
export function conflictResolveBody(outcome:string,reason:string):Built<{outcome:string;reason:string}>{
 const r=reason.trim();
 if(!CONFLICT_OUTCOMES.some(o=>o.id===outcome))return{ok:false,error:"Choose an outcome."};
 if(!reasonOk(r,12,1000))return{ok:false,error:"Explain the resolution in at least 12 characters."};
 return{ok:true,body:{outcome,reason:r}};
}
/** Z3 (WF84) decide body: {decision APPROVED|REJECTED, reason (12-1000 chars)}. */
export function conflictDecideBody(decision:string,reason:string):Built<{decision:string;reason:string}>{
 const r=reason.trim();
 if(decision!=="APPROVED"&&decision!=="REJECTED")return{ok:false,error:"Choose approve or reject."};
 if(!reasonOk(r,12,1000))return{ok:false,error:"Explain the decision in at least 12 characters."};
 return{ok:true,body:{decision,reason:r}};
}

export const DELEGABLE_ACTIONS=[
 {id:"CAMPAIGN_READ",name:"Read campaigns"},
 {id:"ASSET_DRAFT",name:"Draft assets"},
 {id:"REVIEW_COMMENT",name:"Comment on reviews"},
 {id:"REPORT_READ",name:"Read reports"},
] as const;
export type AgencyGrantRow={id:string;brandId:string;agencyOrganizationId:string;actions:string[];status:string;expiresAt:string;
 revokedAt:string|null;version:number;createdAt:string;acceptance:{acceptedAt:string}|null};
/** Grant body: the agency tenant id, one brand, non-publishing actions, expiry between 1 hour and 90 days ahead (end of the chosen local day). */
export function agencyGrantBody(input:{agencyOrganizationId:string;brandId:string;actions:readonly string[];expiresOn:string},now=new Date())
 :Built<{agencyOrganizationId:string;brandId:string;actions:string[];expiresAt:string}>{
 const agency=input.agencyOrganizationId.trim();
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(agency))return{ok:false,error:"Enter the agency organization ID."};
 if(!input.brandId)return{ok:false,error:"Choose a brand."};
 const actions=[...new Set(input.actions)];
 if(!actions.length||actions.some(a=>!DELEGABLE_ACTIONS.some(d=>d.id===a)))return{ok:false,error:"Choose at least one allowed action."};
 const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(input.expiresOn);
 if(!m)return{ok:false,error:"Choose an expiry date."};
 const end=new Date(+m[1]!,+m[2]!-1,+m[3]!,23,59,0);
 const ms=end.getTime()-now.getTime();
 if(!(ms>3600000&&ms<=90*86400000))return{ok:false,error:"The grant must expire within 90 days and at least one hour from now."};
 return{ok:true,body:{agencyOrganizationId:agency,brandId:input.brandId,actions,expiresAt:end.toISOString()}};
}
export function grantState(g:Pick<AgencyGrantRow,"status"|"expiresAt"|"acceptance">,now=new Date()):"Revoked"|"Expired"|"Waiting for the agency to accept"|"Active"{
 if(g.status==="REVOKED")return"Revoked";
 if(new Date(g.expiresAt).getTime()<=now.getTime())return"Expired";
 return g.acceptance?"Active":"Waiting for the agency to accept";
}

export type CloseoutArchive={openPurchases:unknown[];openTasks:unknown[];settlementEvidence:unknown[];activeAssets:unknown[];complete:boolean};
/** Plain summary of the archive bundle. The bundle never claims payment status. */
export function archiveSummary(a:CloseoutArchive):string[]{
 return[
  "Open purchases: "+a.openPurchases.length,
  "Open tasks: "+a.openTasks.length,
  "Approved settlement evidence: "+a.settlementEvidence.length,
  "Active assets: "+a.activeAssets.length,
  "Payment status is not tracked here; check your accounting system.",
 ];
}
/** Lessons go to the knowledge base only from an accepted close-out, by someone with budget and knowledge management. */
export const canSendLessons=(status:string,permissions:readonly string[])=>
 status==="REVIEW_ACCEPTED"&&permissions.includes("budget:manage")&&permissions.includes("knowledge:manage");

export const MEASUREMENT_CONNECTOR_IDS=["analytics.ga4","crm.hubspot","ads.google","ads.meta"] as const;
export const MEASUREMENT_CONNECTOR_LABEL:Readonly<Record<string,string>>={"analytics.ga4":"Google Analytics 4","crm.hubspot":"HubSpot","ads.google":"Google Ads","ads.meta":"Meta Ads"};
/** Registered accounts for one connector from the company setting integrations.measurementAccounts ('<connectorId>:<account>'). */
export function measurementAccountsFor(setting:unknown,connectorId:string):string[]{
 if(!Array.isArray(setting))return[];
 const prefix=connectorId+":";
 return [...new Set(setting.filter((x):x is string=>typeof x==="string"&&x.startsWith(prefix)).map(x=>x.slice(prefix.length).trim()).filter(Boolean))];
}
/** Default sync window: the 30 local days ending yesterday. */
export function defaultSyncPeriod(now=new Date()):{periodStart:string;periodEnd:string}{
 const day=(offset:number)=>{const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()-offset);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;};
 return{periodStart:day(30),periodEnd:day(1)};
}
export function measurementSyncBody(input:{connectorId:string;periodStart:string;periodEnd:string;account:string})
 :Built<{connectorId:string;periodStart:string;periodEnd:string;account:string}>{
 if(!(MEASUREMENT_CONNECTOR_IDS as readonly string[]).includes(input.connectorId))return{ok:false,error:"Choose a measurement connector."};
 if(!/^\d{4}-\d{2}-\d{2}$/.test(input.periodStart)||!/^\d{4}-\d{2}-\d{2}$/.test(input.periodEnd))return{ok:false,error:"Choose a start and end date."};
 if(input.periodEnd<input.periodStart)return{ok:false,error:"The end date must be on or after the start date."};
 if(!input.account.trim())return{ok:false,error:"Choose a registered account."};
 return{ok:true,body:{connectorId:input.connectorId,periodStart:input.periodStart,periodEnd:input.periodEnd,account:input.account.trim()}};
}
export type MeasurementSyncResult={status:"BLOCKED"|"SYNCED";blockReasons:string[];recorded:number;replayed:number;
 conflicts:{campaignCode:string;metricKey:string;currency:string|null}[];unmatched:string[];skippedMoneyWithoutCurrency?:string[]};
export function syncSummary(r:MeasurementSyncResult):{blocked:boolean;lines:string[]}{
 if(r.status==="BLOCKED")return{blocked:true,lines:r.blockReasons.length?r.blockReasons:["This connector is switched off."]};
 const lines=["Recorded: "+r.recorded+" (waiting for independent review before they count)","Already recorded (no change): "+r.replayed,"Provider restatements not applied: "+r.conflicts.length];
 if(r.unmatched.length)lines.push("No campaign with this code: "+r.unmatched.join(", "));
 if(r.skippedMoneyWithoutCurrency?.length)lines.push("Money figures skipped because the provider gave no currency: "+r.skippedMoneyWithoutCurrency.length);
 return{blocked:false,lines};
}

/** Render requests: 409 'rendering not enabled' is shown exactly as the API says it, other errors say what failed. */
export function renderRequestError(e:unknown):string{
 const m=e instanceof Error?e.message:"";
 if(/render(ing)?\b.*not (enabled|available)|not enabled/i.test(m))return m;
 return "Could not queue the render."+(m&&!/^[A-Z0-9_:.-]+$/.test(m)?" "+m:"");
}
