// Blueprint: WF93
/** WF93 social inbox view logic (pure; tested with vitest). */
export type InboxChannel="INSTAGRAM"|"FACEBOOK"|"TIKTOK";
export interface InboxMessage{id:string;direction:"INBOUND"|"OUTBOUND";authorHandle:string;text:string;sentAt:string;sendMode:string|null;sendOutcome:string|null;templateId:string|null}
export interface InboxThread{id:string;channel:InboxChannel;kind:"COMMENT"|"DM";authorHandle:string;lastMessageAt:string;buyerTag:"BUYER_INTENT"|"GENERAL";
 buyerTagSource:"CLASSIFIER"|"HUMAN";buyerSignals:string[];leadCandidate:boolean;simulated:boolean;version:number;messages:InboxMessage[];
 suggestedReply:{text:string;templateId:string|null;source:"APPROVED_TEMPLATE"|"BUILT_IN_SUGGESTION";advisory:true}}
export interface ReplyTemplate{id:string;name:string;body:string;intent:"BUYER_INTENT"|"GENERAL";autoSend:boolean;status:"DRAFT"|"IN_REVIEW"|"APPROVED"|"RETIRED";
 approvalId:string|null;createdBy:string;version:number;includesLeadLink:boolean;updatedAt:string}
export interface InboxView{threads:InboxThread[];templates:ReplyTemplate[];autoReplyTemplatesEnabled:boolean;retentionDays:number;
 connectors:{id:string;allowed:boolean}[];externalEffectsAuthorized:false}
export type InboxFilter="ALL"|"BUYER"|InboxChannel;

export const CHANNEL_LABEL:Readonly<Record<InboxChannel,string>>={INSTAGRAM:"Instagram",FACEBOOK:"Facebook",TIKTOK:"TikTok"};
export function filterThreads(threads:readonly InboxThread[],f:InboxFilter){
 return threads.filter(t=>f==="ALL"||(f==="BUYER"?t.buyerTag==="BUYER_INTENT":t.channel===f));
}
export function inboxCounts(threads:readonly InboxThread[]){
 return{total:threads.length,buyers:threads.filter(t=>t.buyerTag==="BUYER_INTENT").length,leads:threads.filter(t=>t.leadCandidate).length,simulated:threads.filter(t=>t.simulated).length};
}
/** Maker ≠ checker in the UI too (the API enforces it). */
export function canDecideTemplate(t:ReplyTemplate,userId:string,permissions:readonly string[]){
 return t.status==="IN_REVIEW"&&t.createdBy!==userId&&permissions.includes("approvals:decide");
}
export function canSubmitTemplate(t:ReplyTemplate,userId:string){return t.status==="DRAFT"&&t.createdBy===userId;}
export const containsLink=(text:string)=>/https?:\/\/|www\.|\{\{\s*leadLink\s*\}\}/i.test(text);
/** Free text with a link cannot be sent; the user must pick an approved template. */
export function replyBody(text:string,templateId:string|null):{text:string}|{templateId:string}|null{
 if(templateId)return{templateId};
 const t=text.trim();
 return t&&t.length<=1000&&!containsLink(t)?{text:t}:null;
}
export const outcomeTone=(o:string|null)=>o==="SIMULATED"?"sim":o==="HTTP_ACCEPTED_UNVERIFIED"?"ok":o?"warn":"neutral";
