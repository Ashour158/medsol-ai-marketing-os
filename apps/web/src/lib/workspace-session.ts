import type { PermissionId } from "@medsol/contracts";
import {STEP_UP_EVENT,STEP_UP_HEADER} from "./step-up";
import {ApiError,friendlyApiMessage} from "./access-denied";

/**
 * Launch contract L4 — the session object every workspace tab component receives.
 * Feature components (dashboards, admin, reports, ...) export a default React
 * component `({session}:{session:WorkspaceSession})=>JSX` and never read cookies,
 * tokens or tenant ids from anywhere else. The API re-checks every request.
 */
export interface WorkspaceSession{
 userId:string;organizationId:string;email:string;
 /** Legacy coarse role from the verified OIDC identity. */
 role:string;
 /** Effective fine-grained permissions from GET /api/marketing/me/permissions. */
 permissions:readonly PermissionId[];
 /** Tenant role template / custom role key when assigned. */
 roleKey?:string;
 /** True when the user is restricted to some brands: only brand-aware workspaces are shown. */
 brandScoped?:boolean;
}
export function can(session:WorkspaceSession|null|undefined,permission:PermissionId):boolean{
 return !!session&&session.permissions.includes(permission);
}
/** Same-origin JSON call through the authenticated BFF; throws with the API message on failure. */
export async function apiJson<T>(path:string,init?:{method?:"GET"|"POST";body?:unknown}):Promise<T>{
 if(!/^[a-z0-9/_.?=&,:%-]+$/i.test(path)||path.includes(".."))throw Error("Invalid API path");
 const options:RequestInit={method:init?.method??"GET",cache:"no-store",credentials:"same-origin"};
 if(init?.body!==undefined){options.headers={"content-type":"application/json"};options.body=JSON.stringify(init.body);}
 const res=await fetch("/api/marketing/"+path.replace(/^\/+/,""),options);
 const text=await res.text();
 let value:unknown=null;
 try{value=text?JSON.parse(text):null;}catch{value={message:text.slice(0,200)};}
 if(!res.ok){
  if(res.status===403&&res.headers.get(STEP_UP_HEADER)==="1"&&typeof window!=="undefined")window.dispatchEvent(new Event(STEP_UP_EVENT));
  const m=(value as {message?:string|string[]}|null)?.message;throw new ApiError(friendlyApiMessage(res.status,Array.isArray(m)?m.join("; "):m??("Request failed ("+res.status+")")),res.status,path.startsWith("launch-spine/")?value:undefined);
 }
 return value as T;
}
