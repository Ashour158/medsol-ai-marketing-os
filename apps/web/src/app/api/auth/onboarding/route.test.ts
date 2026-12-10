import {afterEach,beforeEach,describe,expect,it,vi} from "vitest";
import {randomBytes} from "node:crypto";
import {NextRequest} from "next/server";
import {POST} from "./route";
import {seal,SESSION_COOKIE,TENANT_ONBOARDING_COOKIE} from "../../../../lib/marketing-auth";

/** R3f security regression: the self-serve onboarding handler refuses every unsafe request before calling the API. */
const original={...process.env};
const origin="https://marketing.medsol.example";
beforeEach(()=>{
 process.env.MARKETING_SESSION_SECRET=randomBytes(32).toString("base64url");
 process.env.MARKETING_PUBLIC_ORIGIN=origin;
 process.env.MARKETING_ENTRA_TENANT_ID="11111111-1111-4111-8111-111111111111";
 process.env.MARKETING_OIDC_ISSUER="https://login.microsoftonline.com/11111111-1111-4111-8111-111111111111/v2.0";
 process.env.MARKETING_OIDC_CLIENT_ID="medsol-web";
 process.env.MARKETING_TENANT_RESOLUTION_MODE="SIGNED_OIDC_CLAIM";
 delete process.env.MARKETING_BOOTSTRAP_ORGANIZATION_ID;
 process.env.MARKETING_SELF_SERVE_ONBOARDING_ENABLED="true";
});
afterEach(()=>{process.env={...original};vi.unstubAllGlobals();});
const pendingCookie=(expiresAt=Date.now()+120_000,sessionExpiresAt=Date.now()+3_000_000)=>seal({accessToken:"signed-token",organizationId:"new-tenant",expiresAt,sessionExpiresAt},120);
async function call(o:{origin?:string;cookie?:string;company?:string}={}){
 const body=new URLSearchParams({companyName:o.company??"Acme Clinics"}).toString();
 return POST(new NextRequest(origin+"/api/auth/onboarding",{method:"POST",body,headers:{
  origin:o.origin??origin,"content-type":"application/x-www-form-urlencoded",
  ...(o.cookie?{cookie:TENANT_ONBOARDING_COOKIE+"="+o.cookie}:{})}}));
}
const refused=(r:Response)=>expect(r.headers.get("location")).toBe(origin+"/onboarding?error=refused");
describe("self-serve onboarding route",()=>{
 it("refuses a cross-origin post, a disabled feature, a missing or expired pending sign-in and a bad company name without calling the API",async()=>{
  const fetchMock=vi.fn();vi.stubGlobal("fetch",fetchMock);
  refused(await call({origin:"https://evil.example",cookie:await pendingCookie()}));
  refused(await call({}));
  refused(await call({cookie:"not-a-sealed-value"}));
  refused(await call({cookie:await pendingCookie(Date.now()-1)}));
  refused(await call({cookie:await pendingCookie(),company:"x"}));
  process.env.MARKETING_SELF_SERVE_ONBOARDING_ENABLED="false";
  refused(await call({cookie:await pendingCookie()}));
  expect(fetchMock).not.toHaveBeenCalled();
 });
 it("provisions with the sealed token, opens a session and clears the pending cookie",async()=>{
  const fetchMock=vi.fn(async(url:URL,_init?:RequestInit)=>new Response(JSON.stringify(url.pathname==="/marketing/sessions"?{sessionId:"s-1"}:{ok:true}),{status:200}));
  vi.stubGlobal("fetch",fetchMock);
  const r=await call({cookie:await pendingCookie()});
  expect(r.headers.get("location")).toBe(origin+"/app/company");
  expect(fetchMock.mock.calls.map(c=>(c[0] as URL).pathname)).toEqual(["/marketing/tenancy/onboarding","/marketing/sessions"]);
  expect((fetchMock.mock.calls[0]![1] as RequestInit).headers).toMatchObject({authorization:"Bearer signed-token"});
  const cookies=r.headers.getSetCookie().join("\n");
  expect(cookies).toMatch(new RegExp(TENANT_ONBOARDING_COOKIE+"=;"));
  expect(cookies).toMatch(new RegExp(SESSION_COOKIE+"=[^;]+;.*HttpOnly","i"));
  // The session follows the token lifetime (~50 min here), not the 2-minute onboarding window.
  const body=JSON.parse(String((fetchMock.mock.calls[1]![1] as RequestInit).body));
  expect(body.expiresAt).toBeGreaterThan(Date.now()+2_900_000);
  expect(Number(/Max-Age=(\d+)/i.exec(cookies.split("\n").find(c=>c.startsWith(SESSION_COOKIE))!)![1])).toBeGreaterThan(2_900);
 });
 it("reports an existing tenant without opening a session",async()=>{
  const fetchMock=vi.fn(async()=>new Response("{}",{status:409}));vi.stubGlobal("fetch",fetchMock);
  const r=await call({cookie:await pendingCookie()});
  expect(r.headers.get("location")).toBe(origin+"/onboarding?error=exists");
  expect(fetchMock).toHaveBeenCalledTimes(1);
 });
});
