import {localizeDigits} from "./ui-format";
import {WORKSPACE_TABS} from "@medsol/contracts";
/** Pure helpers for the approvals, inbox, organization and support screens. */
export type DecisionResult="APPROVED"|"REJECTED"|"PENDING"|"ERROR";
/** Plain sentence for an API failure: never shows permission keys, ids or stack text. */
export function humanError(e:unknown):string{
 const m=(e instanceof Error?e.message:typeof e==="string"?e:"").trim();
 if(!m)return "Something went wrong. Try again.";
 if(/permission denied|forbidden|not allowed|403/i.test(m))return "You don't have access to do this. Ask your administrator.";
 if(/maker|own submission|self[- ]approv/i.test(m))return "You can't decide on something you submitted yourself.";
 if(/expired/i.test(m))return "This request has expired. Ask the requester to submit it again.";
 if(/version|changed|conflict|409/i.test(m))return "Someone else changed this in the meantime. Refresh and try again.";
 if(/network|fetch|timeout|50\d/i.test(m))return "We couldn't reach the server. Check your connection and try again.";
 if(/^[A-Z0-9_:.-]+$/.test(m)||/[0-9a-f]{8}-[0-9a-f]{4}-/i.test(m))return "Something went wrong. Try again.";
 return m;
}
/**
 * Locale-aware absolute date and time. Arabic gets Arabic month names and
 * Western digits, matching the rest of the product: the numeral system is
 * decided once, by DEFAULT_NUMERAL_SYSTEM in lib/ui-format.ts, and this
 * formatter obeys it rather than asking for ar-EG's own digits.
 */
export function formatDateTime(iso:string|Date|null|undefined,locale:"en"|"ar"="en"):string{
 if(!iso)return "";
 const d=iso instanceof Date?iso:new Date(iso);
 if(Number.isNaN(d.getTime()))return "";
 return localizeDigits(d.toLocaleString(locale==="ar"?"ar":"en-GB",{dateStyle:"medium",timeStyle:"short"}));
}
/** Counts per result so the screen can say "2 approved, 1 failed". */
export function summarizeOutcomes(results:readonly {result:DecisionResult}[]){
 const c={APPROVED:0,REJECTED:0,PENDING:0,ERROR:0};
 for(const r of results)c[r.result]++;
 return {...c,total:results.length,allOk:c.ERROR===0};
}
/** Plain-language meaning of a risk level, never colour-only. */
export function riskLabel(level:string):string{
 return ({R0:"Minimal risk",R1:"Low risk",R2:"Medium risk",R3:"High risk",R4:"Critical risk"} as Record<string,string>)[level]??"Risk "+level;
}
/** Workspace where an approval is decided: a safe in-app link and the tab's name in the viewer's language. */
export function decisionWorkspace(path:string|null|undefined,locale:"en"|"ar"="en"):{href:string;label:string}{
 const safe=typeof path==="string"&&/^\/app\/[a-z-]{2,40}(\?section=[a-z-]{2,40})?(#[a-z-]{2,60})?$/.test(path)?path:"/app/approvals";
 const tab=WORKSPACE_TABS.find(t=>t.id===safe.slice(5).split(/[?#]/)[0]);
 return {href:safe,label:tab?(locale==="ar"?tab.labelAr:tab.label):(locale==="ar"?"مساحة العمل":"its workspace")};
}
/** A decision reason the API accepts: at least 3 characters after trimming. */
export const validReason=(reason:string|undefined)=>(reason??"").trim().length>=3;
