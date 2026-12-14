import {NextResponse,type NextRequest} from "next/server";
import {assertSessionKeys,sameOrigin,seal,secureCookie,SESSION_COOKIE} from "../../../../lib/marketing-auth";
import {takeBffRate} from "../../../../lib/bff-rate-limit";

const response=(status:number,data:Record<string,unknown>={ok:false})=>
 NextResponse.json(data,{status,headers:{"cache-control":"no-store"}});
export function GET(){
 return response(200,{enabled:process.env.MARKETING_EMAIL_ACCESS==="true",
  registration:process.env.MARKETING_EMAIL_REGISTRATION==="true"&&process.env.MARKETING_SELF_SERVE_ONBOARDING_ENABLED==="true"&&
   process.env.MARKETING_TENANT_RESOLUTION_MODE==="SIGNED_OIDC_CLAIM"});
}
export async function POST(req:NextRequest){
 if(process.env.MARKETING_EMAIL_ACCESS!=="true")return response(404);
 try{
  if(!sameOrigin(req)||!req.headers.get("content-type")?.startsWith("application/json"))return response(403);
  if(!takeBffRate(req.headers,{MARKETING_TRUSTED_CLIENT_IP_HEADER:process.env.MARKETING_TRUSTED_CLIENT_IP_HEADER??"x-real-ip",
   MARKETING_BFF_RATE_LIMIT_IP_PER_MINUTE:"20"}).allowed)return response(429);
  if(Number(req.headers.get("content-length"))>4096)return response(413);
  const body=await req.text();
  if(new TextEncoder().encode(body).length>4096)return response(413);
  assertSessionKeys();
  const base=process.env.MARKETING_API_INTERNAL_URL??"http://localhost:3001";
  const result=await fetch(new URL("/marketing/sessions/email",base),{method:"POST",headers:{"content-type":"application/json"},
   body,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(15000)});
  if(!result.ok)return response(result.status===429?429:result.status>=500?503:401);
  const data=await result.json();
  if(data.sent===true)return response(200,{sent:true});
  const {sessionId,organizationId,accessToken,expiresAt}=data;
  const ttl=Math.floor((expiresAt-Date.now())/1000);
  if(typeof sessionId!=="string"||typeof organizationId!=="string"||typeof accessToken!=="string"||
   !accessToken.startsWith("local:")||!Number.isSafeInteger(expiresAt)||ttl<1||ttl>3600)return response(503);
  const res=response(200,{ok:true,...(data.created===true?{created:true}:{})});
  res.cookies.set(SESSION_COOKIE,await seal({sessionId,organizationId,accessToken,expiresAt},ttl),secureCookie(ttl));
  return res;
 }catch{return response(503);}
}
