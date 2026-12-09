// Blueprint: WF94
/** v2.7 Part XIII WF94: client-side helpers for tracking links and the hosted lead page (no I/O except the BFF helper). */
export interface TrackingLinkView{id:string;code:string;url:string;leadFormUrl:string;campaignId:string;channel:string;publicationId:string|null;adRef:string|null;
 variant:string|null;destinationUrl:string;status:"ACTIVE"|"DISABLED";version:number;createdAt:string;visits:number;botVisits:number}
export interface LinksResponse{links:TrackingLinkView[];allowedDomains:string[];consentTextConfigured:boolean;externalEffectsAuthorized:false}
export interface CapturedLead{id:string;leadRecordId:string;name:string|null;phone:string|null;email:string|null;stage:string|null;
 source:{linkId:string;campaignId:string;channel:string;publicationId:string|null;adRef:string|null;variant:string|null};
 consent:{purpose:string;digest:string;at:string};origin:string;simulated:boolean;erased:boolean;createdAt:string}
export const isTrackingCode=(v:unknown):v is string=>typeof v==="string"&&/^[A-Za-z0-9]{12,32}$/.test(v);
/** Absolute share URL for a link on this deployment's origin. */
export function shareUrl(origin:string,path:string){return origin.replace(/\/+$/,"")+path;}
export function sourceLabel(s:CapturedLead["source"]){
 return [s.channel,s.adRef?"ad "+s.adRef:s.publicationId?"post "+s.publicationId:null,s.variant?"variant "+s.variant:null].filter(Boolean).join(" · ");
}
/** Body the create form sends; empty optional fields are omitted (never a tenant id). */
export function linkRequest(f:{campaignId:string;channel:string;target:"publication"|"ad";targetId:string;variant:string;destinationUrl:string}){
 const body:Record<string,string>={campaignId:f.campaignId.trim(),channel:f.channel.trim().toLowerCase(),destinationUrl:f.destinationUrl.trim()};
 if(f.targetId.trim())body[f.target==="ad"?"adRef":"publicationId"]=f.targetId.trim();
 if(f.variant.trim())body.variant=f.variant.trim();
 return body;
}
/** Public lead form payload (honeypot "website" included as typed; the server discards bot submissions). */
export function leadFormPayload(form:{name:string;phone:string;email:string;consent:boolean;website:string;consentDigest:string}){
 return {name:form.name,phone:form.phone,...(form.email.trim()?{email:form.email.trim()}:{}),consent:form.consent,website:form.website,consentDigest:form.consentDigest};
}
/** Client IP for the rate-limit key (hashed by the API, never stored). With one trusted proxy hop the proxy appends the real address, so the LAST x-forwarded-for entry is used; earlier entries are client-controlled (review R12, eng F7). */
export function clientKey(forwardedFor:string|null,realIp:string|null){return (forwardedFor?.split(",").map(x=>x.trim()).filter(Boolean).at(-1)??realIp??"").trim().slice(0,100);}
