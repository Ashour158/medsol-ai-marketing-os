import {createHash,createHmac,randomBytes,scrypt,timingSafeEqual} from 'node:crypto';
import {ForbiddenException,HttpException,ServiceUnavailableException,UnauthorizedException} from '@nestjs/common';
import {z} from 'zod';
import {RequestRateLimiter} from './request-rate-limit.js';

export const emailAddress=z.string().trim().max(254).email().transform(v=>v.toLowerCase());
export const newPassword=z.string().min(15).max(256);
export const emailAction=z.discriminatedUnion('action',[
 z.object({action:z.literal('request'),email:emailAddress,workspace:z.string().max(512).optional(),language:z.enum(['ar','en']).optional()}).strict(),
 z.object({action:z.literal('login'),email:emailAddress,workspace:z.string().max(512).optional(),password:newPassword}).strict(),
 z.object({action:z.literal('verify'),ticket:z.string().max(2048),companyName:z.string().trim().min(2).max(120).optional(),password:newPassword.optional()}).strict(),
]);
export const denied=()=>new UnauthorizedException('Email sign-in unavailable or expired');
export const digest=(value:string)=>createHash('sha256').update(value).digest('hex');
export const nonce=()=>randomBytes(32).toString('base64url');
export const binding=(u:{email:string;oidcSubject:string|null;invitedAt:Date|null})=>
 digest(JSON.stringify([u.email,u.oidcSubject,u.oidcSubject?null:u.invitedAt]));
function key(){
 const secret=process.env.MARKETING_EMAIL_ACCESS_SECRET;
 if(process.env.MARKETING_EMAIL_ACCESS!=='true'||process.env.MARKETING_AUTH_MODE!=='oidc'||!secret||secret.length<43)throw new ForbiddenException('Email access disabled');
 return secret;
}
function mac(scope:string,value:string){return createHmac('sha256',key()).update(scope+'|'+value).digest('base64url');}
export function sign(scope:string,value:unknown){
 const data=Buffer.from(JSON.stringify(value)).toString('base64url');
 return data+'.'+mac(scope,data);
}
export function verify(scope:string,value:string):unknown{
 const m=/^([\w-]{1,1800})\.([\w-]{43})$/.exec(value);
 if(!m||!timingSafeEqual(Buffer.from(mac(scope,m[1]!)),Buffer.from(m[2]!)))throw denied();
 try{return JSON.parse(Buffer.from(m[1]!,'base64url').toString());}catch{throw denied();}
}
const org=z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/);
export const proof=z.object({tenant:org,email:emailAddress,issued:z.number(),expires:z.number(),nonce:z.string(),create:z.boolean()});
export const sessionProof=z.object({tenant:org,id:z.string().uuid(),nonce:z.string()});
// This independent directory key must survive rotation of the short-lived proof signing secret.
export function personalTenant(email:string){
 const directory=process.env.MARKETING_EMAIL_DIRECTORY_KEY;
 if(!directory||directory.length<43||directory===key())throw new ServiceUnavailableException('Email directory unavailable');
 return 'mail_'+createHmac('sha256',directory).update(email).digest('base64url');
}
export function registrationEnabled(){
 return process.env.MARKETING_TENANT_RESOLUTION_MODE==='SIGNED_OIDC_CLAIM'&&
  process.env.MARKETING_SELF_SERVE_ONBOARDING_ENABLED==='true'&&process.env.MARKETING_EMAIL_REGISTRATION==='true';
}
export function assertEnabled(tenant:string){
 key();
 const fixed=process.env.MARKETING_BOOTSTRAP_ORGANIZATION_ID;
 if(!org.safeParse(tenant).success||(fixed&&fixed!==tenant))throw denied();
 const allowed=process.env.MARKETING_EMAIL_TENANTS?.split(',')??[];
 if(!allowed.includes(tenant)&&!(process.env.MARKETING_TENANT_RESOLUTION_MODE==='SIGNED_OIDC_CLAIM'&&process.env.MARKETING_EMAIL_DIRECTORY_KEY&&/^mail_[\w-]{43}$/.test(tenant)))throw denied();
}
export function emailTenant(email:string,workspace?:string){
 const tenant=workspace?org.safeParse(verify('workspace',workspace)).data:
  process.env.MARKETING_BOOTSTRAP_ORGANIZATION_ID??personalTenant(email);
 if(!tenant)throw denied();
 assertEnabled(tenant);
 return tenant;
}
const attempts=new RequestRateLimiter({tenant:{capacity:60,perMinute:60},user:{capacity:5,perMinute:3},maxKeys:5000});
export function throttle(email:string){
 if(!attempts.take('email',digest(email)).allowed)throw new HttpException('Try again later',429);
}
let inFlight=0;
async function derive(password:string,salt:string){
 if(inFlight>=2)throw new HttpException('Try again later',429);
 inFlight++;
 try{return await new Promise<Buffer>((resolve,reject)=>scrypt(password,salt,32,{N:131072,r:8,p:1,maxmem:160*1024*1024},
  (error,result)=>error?reject(error):resolve(result)));}
 finally{inFlight--;}
}
export async function hashPassword(password:string){
 const salt=nonce();
 return 's1:'+salt+':'+(await derive(newPassword.parse(password),salt)).toString('hex');
}
export async function matches(password:string,hash?:string|null){
 const parts=/^s1:([\w-]{43}):([0-9a-f]{64})$/.exec(hash??'');
 const computed=await derive(password,parts?.[1]??nonce());
 return !!parts&&timingSafeEqual(computed,Buffer.from(parts[2]!,'hex'));
}

// Transactional identity mail only. Never reuse a campaign key or return a link to the requester.
export async function deliver(email:string,ticket:string,create:boolean,ar:boolean){
 const {MARKETING_PUBLIC_ORIGIN:origin,MARKETING_AUTH_SENDGRID_KEY:token,MARKETING_AUTH_FROM:from}=process.env;
 if(!origin||!origin.startsWith('https://')||new URL(origin).origin!==origin||!token||!emailAddress.safeParse(from).success)
  throw new ServiceUnavailableException('Identity mail unavailable');
 const url=origin+'/email#'+(create?'register':'verify')+'='+ticket;
 const subject=ar?'تأكيد البريد الإلكتروني في ميدسول':'Verify your MedSol email';
 const note=ar?'يفتح الرابط حسابك لمدة استخدام واحدة خلال ١٥ دقيقة. لا تشاركه مع أحد.':'Use this private link once within 15 minutes. Do not forward it. Ignore it if you did not request it.';
 const result=await fetch('https://api.sendgrid.com/v3/mail/send',{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
  headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({
   personalizations:[{to:[{email}]}],from:{email:from},subject,content:[{type:'text/plain',value:note+'\n\n'+url}],
   tracking_settings:{click_tracking:{enable:false,enable_text:false},open_tracking:{enable:false}}
  })});
 if(!result.ok)throw new ServiceUnavailableException('Identity mail unavailable');
}
