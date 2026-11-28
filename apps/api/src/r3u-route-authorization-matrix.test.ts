import {describe,it,expect} from "vitest";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {permissionForMarketingRoute,hasMarketingPermission} from "./marketing-permissions.js";
import type {VerifiedIdentity} from "./oidc-identity.js";
const source=readFileSync(resolve(process.cwd(),"src/main.ts"),"utf8");
const endpoints=[...source.matchAll(/@(Get|Post)\('([^']+)'\)/g)]
 .map(m=>({method:m[1]==="Get"?"GET":"POST",pattern:"/"+m[2]!,
  route:"/"+m[2]!.replace(/:([A-Za-z]+)/g,(_,key:string)=>
   key==="kind"?"BRAIN_STALE":"id-acceptance")}));
const actor=(role:string):VerifiedIdentity=>({
 userId:"offline-user",organizationId:"tenant-a",
 email:"offline@example.invalid",subject:"oidc-offline",role
});
describe("R3-U exhaustive controller permission and danger-route matrix",()=>{
 it("T03-025 covers all 214 real API method/path decorators in the single permission registry",()=>{
  // +3 read-only marketing-moments calendar routes (observances, .ics export, industry packs).
  // +2 K1 workspace layout routes, +11 K2 notification and report routes.
  // +8 K3 drafting, daily brief and moment plan routes.
  expect(endpoints).toHaveLength(214);
  for(const r of ['/marketing/ai/status','/marketing/brief/daily','/marketing/drafts','/marketing/drafts/id-acceptance'])expect(permissionForMarketingRoute('GET',r)).toBe('READ_PORTFOLIO');
  for(const r of ['/marketing/drafts/generate','/marketing/drafts/id-acceptance/revise','/marketing/drafts/id-acceptance/archive','/marketing/calendar/plan-proposals'])expect(permissionForMarketingRoute('POST',r)).toBe('EXECUTE_WORKFLOW');
  for(const r of ['/marketing/notifications','/marketing/notifications/unread-count','/marketing/notifications/preferences','/marketing/reports','/marketing/reports/schedules','/marketing/reports/approvals-sla','/marketing/reports/approvals-sla/csv'])
   expect(permissionForMarketingRoute('GET',r)).toBe('READ_PORTFOLIO');
  expect(permissionForMarketingRoute('POST','/marketing/notifications/read')).toBe('READ_PORTFOLIO');
  expect(permissionForMarketingRoute('POST','/marketing/reports/schedules')).toBe('MANAGE_CAMPAIGN');
  expect(permissionForMarketingRoute('POST','/marketing/reports/schedules/id-acceptance/disable')).toBe('MANAGE_CAMPAIGN');
  expect(permissionForMarketingRoute('GET','/marketing/workspace/layout')).toBe('READ_PORTFOLIO');
  expect(permissionForMarketingRoute('POST','/marketing/workspace/layout')).toBe('MANAGE_TENANT');
  for(const route of ['/marketing/calendar/observances','/marketing/calendar/observances/ics','/marketing/calendar/industry-packs']){
   expect(endpoints).toContainEqual({method:'GET',pattern:route,route});
   expect(permissionForMarketingRoute('GET',route)).toBe('READ_PORTFOLIO');
  }
  for(const action of ['rehearse','execute-rehearsal','execute-batch','allocation-preview','allocation-request'])expect(permissionForMarketingRoute('POST','/marketing/agents/specialists/'+action)).toBe('MANAGE_TENANT');
  expect(permissionForMarketingRoute('GET','/marketing/agents/specialists')).toBe('READ_TENANCY');
  expect(permissionForMarketingRoute('POST','/marketing/agents/specialists')).toBe('MANAGE_TENANT');
  expect(permissionForMarketingRoute('POST','/marketing/agents/team-preview')).toBe('MANAGE_TENANT');
  expect(permissionForMarketingRoute('GET','/marketing/tenancy/offline-subscription')).toBe('READ_TENANCY');
  expect(permissionForMarketingRoute('POST','/marketing/tenancy/offline-subscription')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:"GET",pattern:"/marketing/integrations/trials/history",route:"/marketing/integrations/trials/history"});
  expect(permissionForMarketingRoute('GET','/marketing/integrations/trials/history')).toBe('READ_TENANCY');
  expect(hasMarketingPermission(actor('VIEWER'),'READ_TENANCY')).toBe(false);
  expect(permissionForMarketingRoute('POST','/marketing/brain/runs/id-acceptance/cancel')).toBe('DECIDE_APPROVAL');
  expect(hasMarketingPermission(actor('VIEWER'),'DECIDE_APPROVAL')).toBe(false);
  expect(permissionForMarketingRoute('GET','/marketing/audience/loyalty/id-acceptance')).toBe('READ_TENANCY');
  expect(permissionForMarketingRoute('POST','/marketing/audience/loyalty')).toBe('MANAGE_TENANT');
  expect(permissionForMarketingRoute('GET','/marketing/tenancy/activation-reviews')).toBe('READ_TENANCY');
  expect(permissionForMarketingRoute('POST','/marketing/tenancy/activation-reviews')).toBe('MANAGE_TENANT');
  expect(permissionForMarketingRoute('GET','/marketing/audience/message-rehearsals')).toBe('READ_TENANCY');
  expect(permissionForMarketingRoute('POST','/marketing/audience/message-rehearsals')).toBe('MANAGE_TENANT');
  expect(permissionForMarketingRoute('POST','/marketing/campaigns/id-acceptance/channel-plans/id-acceptance/rehearse')).toBe('MANAGE_CAMPAIGN');
  expect(permissionForMarketingRoute('GET','/marketing/campaigns/id-acceptance/channel-plans')).toBe('READ_AUDIT');
  expect(permissionForMarketingRoute('POST','/marketing/campaigns/id-acceptance/channel-plans')).toBe('MANAGE_CAMPAIGN');
  expect(permissionForMarketingRoute('POST','/marketing/products/synthetic-price-proposals')).toBe('MANAGE_CAMPAIGN');
  expect(permissionForMarketingRoute('GET','/marketing/products/synthetic-price-proposals')).toBe('READ_AUDIT');
  for(const method of ['GET','POST'])expect(endpoints).toContainEqual({method,pattern:'/marketing/products/synthetic-price-proposals',route:'/marketing/products/synthetic-price-proposals'});
  expect(hasMarketingPermission(actor('MARKETING_SPECIALIST'),'MANAGE_CAMPAIGN')).toBe(false);
  expect(permissionForMarketingRoute('POST','/marketing/performance/experiments')).toBe('MANAGE_CAMPAIGN');
  expect(permissionForMarketingRoute('GET','/marketing/performance/experiments/fixture-acceptance')).toBe('READ_AUDIT');
  expect(permissionForMarketingRoute('POST','/marketing/performance/submissions/id-acceptance/qualification')).toBe('SUBMIT_EVIDENCE');
  expect(endpoints).toContainEqual({method:"POST",
   pattern:"/marketing/social/discussions/triage-preview",
   route:"/marketing/social/discussions/triage-preview"});
  expect(endpoints).toContainEqual({method:"GET",
   pattern:"/marketing/journeys/:id/dossier",
   route:"/marketing/journeys/id-acceptance/dossier"});
  expect(endpoints).toContainEqual({method:"POST",
   pattern:"/marketing/learning/knowledge/agent-context-preview",
   route:"/marketing/learning/knowledge/agent-context-preview"});
   expect(endpoints.some(e=>e.method==='POST'&&
    e.pattern==='/marketing/assets/:id/offline-revisions')).toBe(true);
  expect(new Set(endpoints.map(r=>r.method+" "+r.pattern)).size).toBe(endpoints.length);
  for(const e of endpoints){
   if(e.route==="/health"||e.route==="/readyz")continue;
   const permission=permissionForMarketingRoute(e.method,e.route);
   if(["/marketing/me","/marketing/sessions","/marketing/sessions/revoke"].includes(e.route)){
    expect(permission,e.pattern).toBeNull();
   }else expect(permission,e.method+" "+e.pattern).not.toBeNull();
  }
 });
 it("T03-026 prevents non-managers from executing every registered approval and governance mutation",()=>{
  for(const e of endpoints.filter(e=>e.method==="POST"&&
   /approv|revoke|activate|rights-review|dispatch-reservation|tenancy\/roles|incident/.test(e.pattern))){
   const permission=permissionForMarketingRoute(e.method,e.route);
   if(permission===null)continue;
   expect(hasMarketingPermission(actor("VIEWER"),permission),e.pattern).toBe(false);
   expect(hasMarketingPermission(actor("MARKETING_SPECIALIST"),permission),e.pattern).toBe(false);
  }
 });
 it("T03-027 fails closed for unregistered and genuinely external publishing routes",()=>{
  for(const path of ["/marketing/email/send","/marketing/publications/publish",
   "/marketing/audience/export","/marketing/integrations/oauth/token","/marketing/integrations/trials/history",
   "/marketing/approvals/override","/marketing/users/impersonate","/marketing/products/synthetic-price-proposals/apply","/marketing/campaigns/id-acceptance/channel-plans/dispatch","/marketing/audience/message-rehearsals/send","/marketing/tenancy/activation-reviews/activate"]){
   for(const method of ["POST","DELETE"])
    expect(()=>permissionForMarketingRoute(method,path),method+" "+path).toThrow("permission registry");
  }
 });
 it("T03-028 prohibits destructive methods across every real controller action",()=>{
  for(const e of endpoints.filter(e=>e.route!=="/health")){
   expect(()=>permissionForMarketingRoute("DELETE",e.route),e.route).toThrow("permission registry");
   expect(()=>permissionForMarketingRoute("PUT",e.route),e.route).toThrow("permission registry");
   expect(()=>permissionForMarketingRoute("PATCH",e.route),e.route).toThrow("permission registry");
  }
 });
});
