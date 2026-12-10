import {expect,type Page,type APIRequestContext} from '@playwright/test';
import {seal,SESSION_COOKIE} from '../../src/lib/marketing-auth';

const frontend='https://127.0.0.1:3443';
export const api='http://127.0.0.1:3210';
export const issuer='http://127.0.0.1:3216';
export const org='r3y-tenant-a';
type Persona='admin'|'reviewer'|'viewer'|'foreign';
const orgOf=(p:Persona)=>p==='foreign'?'r3y-tenant-b':org;

export async function signIn(page:Page,request:APIRequestContext,actor:Persona){
 const issued=await request.post(issuer+'/__issue?persona='+actor);
 expect(issued.status()).toBe(200);
 const jwt=String((await issued.json()).token);
 const expiresAt=Date.now()+9*60_000;
 const created=await request.post(api+'/marketing/sessions',{headers:{authorization:'Bearer '+jwt,'x-organization-id':orgOf(actor)},data:{expiresAt}});
 expect(created.status(),await created.text()).toBe(201);
 const {sessionId}=await created.json();
 const cookie=await seal({accessToken:jwt,organizationId:orgOf(actor),sessionId,expiresAt},540);
 await page.context().clearCookies();
 await page.context().addCookies([{name:SESSION_COOKIE,value:cookie,url:frontend,httpOnly:true,secure:true,sameSite:'Lax'}]);
}
