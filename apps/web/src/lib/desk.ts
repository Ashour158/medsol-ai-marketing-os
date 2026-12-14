import {dueOrder} from "./daily-loop";
export function deadline(at:string|null|undefined,now:number){
 const remaining=dueOrder(at)-now;
 return remaining===Infinity?"No deadline":remaining<=0?"Expired":remaining<=86400000?"Due within 24 hours":"Upcoming";
}
export function byDeadline<T extends {scopeExpiresAt:string|null}>(items:T[]){
 return [...items].sort((a,b)=>dueOrder(a.scopeExpiresAt)-dueOrder(b.scopeExpiresAt));
}
export interface Copy {
 id:string;campaignId:string;createdBy:string;version:number;status:string;channel:string;
 content:{headline:string;body:string;cta:string};
 /** G1-006: the reviewer's decision and note, once one was recorded. */
 reviewerDecision?:{decision:string;rationale:string|null;decidedAt:string|null};
}
export function personalCopies(items:Copy[],me:string){
 const mine=items.filter(item=>item.createdBy===me);
 return {drafts:mine.filter(i=>["DRAFT","REVIEW_REQUIRED"].includes(i.status)),returned:mine.filter(i=>i.status==="REJECTED")};
}
export function loopError(error:unknown){
 const text=error instanceof Error?error.message:String(error);
 if(/own submission|maker|self.approv/i.test(text))return "You submitted this; another approver decides.";
 if(/permission|forbidden|403/i.test(text))return "You don't have access to do this. Ask your administrator.";
 if(/version|conflict|409/i.test(text))return "Someone else changed this in the meantime. Refresh and try again.";
 return "We could not complete this request. Check your connection and try again.";
}
export function approvedMessage(content:unknown){
 const msgs=(content as {keyMessages?:{message?:unknown}[]}|null)?.keyMessages;
 return Array.isArray(msgs)?msgs.flatMap(m=>typeof m?.message==="string"?[m.message]:[]).join("\n").slice(0,4000):"";
}
