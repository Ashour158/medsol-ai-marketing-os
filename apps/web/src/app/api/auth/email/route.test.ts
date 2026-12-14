import {afterEach,beforeEach,expect,it,vi} from "vitest";
import {randomBytes} from "node:crypto";
import {NextRequest} from "next/server";
import {GET,POST} from "./route";
import {SESSION_COOKIE,unseal} from "../../../../lib/marketing-auth";
const origin="https://workspace.example.org";
const run=(caller=origin,body="{}")=>POST(new NextRequest(origin+"/api/auth/email",{method:"POST",headers:{origin:caller,"content-type":"application/json"},body}));
beforeEach(()=>{
 vi.stubEnv("MARKETING_SESSION_SECRET",randomBytes(32).toString("base64url"));
 vi.stubEnv("MARKETING_SESSION_SECRETS",undefined);
 vi.stubEnv("MARKETING_PUBLIC_ORIGIN",origin);
 vi.stubEnv("MARKETING_ENTRA_TENANT_ID","11111111-1111-4111-8111-111111111111");
 vi.stubEnv("MARKETING_OIDC_ISSUER","https://login.microsoftonline.com/11111111-1111-4111-8111-111111111111/v2.0");
 vi.stubEnv("MARKETING_OIDC_CLIENT_ID","medsol-web");
 vi.stubEnv("MARKETING_TENANT_RESOLUTION_MODE","SIGNED_OIDC_CLAIM");
 vi.stubEnv("MARKETING_BOOTSTRAP_ORGANIZATION_ID",undefined);
 vi.stubEnv("MARKETING_EMAIL_ACCESS","true");
});
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();});
it("requires explicit enablement, a same-origin post and a bounded body",async()=>{
 const f=vi.fn();vi.stubGlobal("fetch",f);
 expect((await run("https://other.example")).status).toBe(403);
 expect((await run(origin,"x".repeat(4097))).status).toBe(413);
 vi.stubEnv("MARKETING_EMAIL_ACCESS","false");
 expect((await run()).status).toBe(404);
 expect(await GET().json()).toMatchObject({enabled:false});
 expect(f).not.toHaveBeenCalled();
});
it("keeps the proof and session token out of the response body",async()=>{
 const session={sessionId:"test-session",accessToken:"local:opaque",organizationId:"company",expiresAt:Date.now()+60000};
 vi.stubGlobal("fetch",vi.fn().mockResolvedValueOnce(Response.json({sent:true,ticket:"never"})).mockResolvedValueOnce(Response.json(session)));
 const pending=await run();
 expect(await pending.json()).toEqual({sent:true});
 expect(pending.cookies.get(SESSION_COOKIE)).toBeUndefined();
 const loggedIn=await run();
 expect(await loggedIn.json()).toEqual({ok:true});
 const cookie=loggedIn.cookies.get(SESSION_COOKIE);
 expect(cookie).toMatchObject({secure:true,httpOnly:true,sameSite:"lax",path:"/"});
 expect(await unseal(cookie?.value)).toMatchObject(session);
});
it("does not consume a verification link when the browser session cannot be encrypted",async()=>{
 vi.stubEnv("MARKETING_SESSION_SECRET","bad-key");
 const f=vi.fn();vi.stubGlobal("fetch",f);
 expect((await run(origin,JSON.stringify({action:"verify",ticket:"private"}))).status).toBe(503);
 expect(f).not.toHaveBeenCalled();
});
