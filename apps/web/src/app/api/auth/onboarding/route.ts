import {NextRequest,NextResponse} from "next/server";
import {authConfig,seal,secureCookie,SESSION_COOKIE,TENANT_ONBOARDING_COOKIE,unseal,type PendingOnboarding}
 from "../../../../lib/marketing-auth";

export async function POST(request:NextRequest){
 const {origin}=authConfig();
 const go=(path:string)=>NextResponse.redirect(new URL(path,origin),303);
 if(request.headers.get("origin")!==origin||Number(request.headers.get("content-length")??0)>4096||
    process.env.MARKETING_SELF_SERVE_ONBOARDING_ENABLED!=="true")return go("/onboarding?error=refused");
 const pending=await unseal<PendingOnboarding>(request.cookies.get(TENANT_ONBOARDING_COOKIE)?.value);
 if(!pending||pending.expiresAt<=Date.now())return go("/onboarding?error=refused");
 // The session lives as long as the access token, not the short onboarding window.
 const sessionExpiresAt=Math.max(pending.expiresAt,pending.sessionExpiresAt??pending.expiresAt);
 try{
  const form=await request.formData();
  const companyName=form.get("companyName");
  if(typeof companyName!=="string"||companyName.trim().length<2||companyName.length>120)return go("/onboarding?error=refused");
  const api=process.env.MARKETING_API_INTERNAL_URL??"http://localhost:3001";
  const headers={authorization:"Bearer "+pending.accessToken,"content-type":"application/json"};
  const provision=await fetch(new URL("/marketing/tenancy/onboarding",api),{
   method:"POST",headers,body:JSON.stringify({companyName}),cache:"no-store",signal:AbortSignal.timeout(8000),
  });
  if(!provision.ok)return go("/onboarding?error="+(provision.status===409?"exists":"refused"));
  const registered=await fetch(new URL("/marketing/sessions",api),{
   method:"POST",headers,body:JSON.stringify({expiresAt:sessionExpiresAt}),cache:"no-store",signal:AbortSignal.timeout(8000),
  });
  if(!registered.ok)return go("/api/auth/login");
  const {sessionId}=await registered.json();
  if(typeof sessionId!=="string")return go("/api/auth/login");
  const ttl=Math.max(1,Math.floor((sessionExpiresAt-Date.now())/1000));
  const result=go("/app/company");
  result.cookies.set(TENANT_ONBOARDING_COOKIE,"",secureCookie(0));
  result.cookies.set(SESSION_COOKIE,await seal({accessToken:pending.accessToken,organizationId:pending.organizationId,expiresAt:sessionExpiresAt,sessionId},ttl),secureCookie(ttl));
  return result;
 }catch{return go("/onboarding?error=refused");}
}
