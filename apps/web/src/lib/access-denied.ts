/** One way to show server-side authorization refusals: the server decides, the UI never shows the raw
 * "Marketing permission denied: X" text. Main data shows the access panel; secondary panels say one plain sentence. */
export const ACCESS_DENIED_TEXT="You don't have access to this information. Ask your organization administrator if you need it.";
const RAW_DENIAL=/marketing permission denied|permission required\b|^forbidden$/i;
/** Error carrying the HTTP status of an API answer. */
export class ApiError extends Error{constructor(message:string,readonly status:number,readonly details?:unknown){super(message);this.name="ApiError";}}
/** Maps a raw permission refusal to the standard sentence; keeps every other message (maker≠checker, conflicts…) as the API wrote it. */
export function friendlyApiMessage(status:number,message:string):string{
 return status===403&&RAW_DENIAL.test(message)?ACCESS_DENIED_TEXT:message;
}
const messageOf=(e:unknown)=>(e instanceof Error?e.message:typeof e==="string"?e:"").replace(/^\s*(Api)?Error:\s*/,"").trim();
/** True for a permission refusal (raw or already mapped), not for other 403 reasons such as self-approval. */
export function isAccessDenied(e:unknown):boolean{
 const m=messageOf(e);
 return m===ACCESS_DENIED_TEXT||RAW_DENIAL.test(m);
}
/** Text for a failed load: the standard access sentence for refusals, else the API's message or the fallback. */
export function loadErrorMessage(e:unknown,fallback="Something went wrong. Try again."):string{
 if(isAccessDenied(e))return ACCESS_DENIED_TEXT;
 return messageOf(e)||fallback;
}
/** Professional engagement is refused (403) when no regulated industry pack is on: an empty state, not an error. */
export const needsRegulatedPack=(error:unknown)=>/requires an active regulated industry pack/i.test(typeof error==="string"?error:error instanceof Error?error.message:"");
