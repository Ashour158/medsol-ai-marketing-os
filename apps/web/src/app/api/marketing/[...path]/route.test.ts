import {afterAll,afterEach,beforeAll,describe,expect,it,vi} from "vitest";
import {existsSync,readdirSync,readFileSync} from "node:fs";
import {randomBytes} from "node:crypto";
import {fileURLToPath} from "node:url";
import {NextRequest} from "next/server";
import {GET,POST} from "./route";
import {SESSION_COOKIE,seal} from "../../../../lib/marketing-auth";

/** Test the actual Next BFF handler, encrypted cookie and internal fetch
 * boundary. No browser/remote platform/real marketing API is contacted.
 * Controller inventory is read from the one existing source of API routes.
 */
const controllerFile=fileURLToPath(new URL(
  "../../../../../../api/src/main.ts",import.meta.url));
const controllerDir=fileURLToPath(new URL("../../../../../../api/src/controllers/",import.meta.url));
const controllerSources=[readFileSync(controllerFile,"utf8"),...(existsSync(controllerDir)?readdirSync(controllerDir)
 .filter(f=>f.endsWith(".controller.ts")).sort().map(f=>readFileSync(controllerDir+f,"utf8")):[])].join("\n");
const operatorOnlyRoutes=["marketing/operations/metrics","marketing/operations/delivery","marketing/operations/workers"];
const endpoints=[...controllerSources
 .matchAll(/@(Get|Post)\('([^']+)'\)/g)]
 .filter(x=>!["health","readyz","health/ready","health/metrics"].includes(x[2]??"")&&!x[2]?.startsWith("marketing/sessions")&&x[2]!=="marketing/tenancy/onboarding"&&!x[2]?.startsWith("webhooks/")&&!x[2]?.startsWith("public/")&&!operatorOnlyRoutes.includes(x[2]??""))
 .map(x=>({method:x[1]==="Get"?"GET":"POST",
  template:"/"+x[2]!,path:"/"+x[2]!.replace(/:([A-Za-z]+)/g,(_,key:string)=>
   key==="kind"?"BRAIN_STALE":key==="file"?"en.vtt":"id-acceptance")}));
const initial={...process.env};
const origin="https://marketing.medsol.example";
const sessionId="11111111-1111-4111-8111-111111111111";
let cookie="";
const response=()=>new Response(JSON.stringify({ok:true}),{
 status:200,headers:{"content-type":"application/json"}});
function request(path:string,method:"GET"|"POST"="GET",options?:{
  cookie?:string;origin?:string;body?:string;query?:string;
  headers?:Record<string,string>
}):NextRequest{
 const headers:Record<string,string>={
  ...(options?.cookie===null?{}:{cookie:options?.cookie??cookie}),
  ...(method==="POST"?{
   origin:options?.origin??origin,
   "content-type":"application/json"
  }:{}),
  ...options?.headers
 };
 return new NextRequest(origin+"/api"+path+(options?.query??""),{
  method,headers,...(method==="POST"?{body:options?.body??'{"offline":true}'}:{})
 });
}
const ctx=(path:string[])=>({params:Promise.resolve({path})});
async function call(path:string,method:"GET"|"POST"="GET",options?:Parameters<typeof request>[2]){
 const segments=path.split("/").filter(Boolean).slice(1);
 return (method==="GET"?GET:POST)(request(path,method,options),ctx(segments));
}
function mockUpstream(){
 const transport=vi.fn().mockImplementation(async()=>response());
 vi.stubGlobal("fetch",transport);
 return transport;
}
beforeAll(async()=>{
 process.env.MARKETING_BFF_RATE_LIMIT_IP_PER_MINUTE="4000";
 process.env.MARKETING_SESSION_SECRET=randomBytes(32).toString("base64url");
 process.env.MARKETING_PUBLIC_ORIGIN=origin;
 process.env.MARKETING_ENTRA_TENANT_ID="11111111-1111-4111-8111-111111111111";
 process.env.MARKETING_OIDC_ISSUER="https://login.microsoftonline.com/11111111-1111-4111-8111-111111111111/v2.0";
 process.env.MARKETING_OIDC_CLIENT_ID="medsol-offline-web";
 process.env.MARKETING_BOOTSTRAP_ORGANIZATION_ID="tenant-a";
 cookie=SESSION_COOKIE+"="+await seal({accessToken:"offline-oidc-no-provider",
  organizationId:"tenant-a",sessionId,
  expiresAt:Date.now()+3600000},3600);
});
afterEach(()=>vi.unstubAllGlobals());
afterAll(()=>{process.env={...initial};});
describe("R3-U authenticated web boundary contract across actual API inventory",()=>{
 it("keeps raw operations diagnostics behind the private API",async()=>{
  const upstream=mockUpstream();
  for(const route of operatorOnlyRoutes)expect((await call("/"+route)).status).toBe(404);
  expect(upstream).not.toHaveBeenCalled();
 });
 it("T16-001 forwards every approved API campaign/agent/creative/consent route through one authenticated BFF",async()=>{
  // The single added T5B audited context-preview route extends the original
  // 145-route authenticated inventory. All routes must stay BFF-allowlisted.
  // Phase 5 adds exactly one read-only authenticated trial history route.
  // The marketing-moments calendar adds exactly three read-only GET routes.
  // +2 K1 workspace layout routes, +11 K2 notification and report routes.
  // +8 K3 drafting, daily brief and moment plan routes.
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/me/email-access',path:'/marketing/me/email-access'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/me/email-access',path:'/marketing/me/email-access'});
  expect(endpoints).toHaveLength(722); // +1 WF114 my-targets // +1 WF115 produce from target // +3 Part XVIII E54 annual plan (read, draft, review) // +6 Lane C launch-spine: loop hand-off read, move, production, review, schedule and report // +1 Phase 6B specialist disclosure; +10 Part XVII XVII.7 E53 rule packs and break-glass; +9 Part XVII XVII.2 E51 customer and event plane; +3 T1 persistent offline motion video; +5 Part XVI C11b WF99 automation rules; +4 Part XV C9c WF75 report templates; +3 Part XV WF68 education journeys; +3 Part XV E36 earned media; R7b excludes 3 operator diagnostics; +2 Part XV results proposal; +1 Part XV production coordination; +1 Part XV dead-letter replay; +10 Part XIV (CMO dashboard, production pipeline, co-pilot); +23 Part XIII growth loop (public link routes never pass the BFF); +4 E16 live connectors (status, measurement sync, live dispatch/readback); signed provider webhooks never pass the BFF; +1 R6e user brands and +1 R6i workflow requests combined; +3 R5f quarterly objectives; +1 R5c agency acceptance; +14 R5b organization structure, approval cover, invitations, sessions, agent SLA, agency clients; +2 R4d manual invoice routes; +1 R4b creative approval picker; -1 onboarding moved to /api/auth only; +4 R3f SaaS; +2 R3e operations; +1 campaign portfolio; +1 campaign phase; +10 Close-out Z7b; +31 Close-out Z6b; +3 Close-out Z5b; +5 Close-out Z4b; +1 Close-out round 2 E32; +4 Close-out round 2 E06; +3 Close-out round 2 E07/E08; +1 Close-out round 2 WF28; +1 Close-out round 2 WF83; +1 Close-out round 2 WF80; +6 Close-out round 2 E40; +1 Close-out Z7 runtime; +3 Close-out Z6 exchange rates; +2 Close-out Z3 conflicts; +1 Close-out Z3; +1 Close-out Z2 threads; +2 Close-out Z2; +1 Close-out Z1 captions; +8 Close-out M1 motion; +12 Build-24 X3; +11 Build-24 X4; +16 Build-24 X5; +16 Build-24 X6; +1 Close-out K8; +6 Close-out K9; +11 Close-out K10; Close-out Y4; +12 Build-24 X3; +11 Build-24 X4; +16 Build-24 X5; +16 Build-24 X6; +1 Close-out K8; +6 Close-out K9; +12 Build-24 X3; +11 Build-24 X4; +16 Build-24 X5; +16 Build-24 X6; +1 Close-out K8; +6 Close-out K9; +20 Close-out Y2; Close-out Y5 +23; +12 Build-24 X3; +11 Build-24 X4; +16 Build-24 X5; +16 Build-24 X6; +1 Close-out K8; +6 Close-out K9; +1 Close-out Y6; +7 Close-out Y6 render
  expect(endpoints).toContainEqual({method:"POST",template:"/marketing/customer/import",path:"/marketing/customer/import"});
  expect(endpoints).toContainEqual({method:"POST",template:"/marketing/customer/events",path:"/marketing/customer/events"});
  expect(endpoints).toContainEqual({method:"POST",template:"/marketing/customer/merges",path:"/marketing/customer/merges"});
  expect(endpoints).toContainEqual({method:"POST",template:"/marketing/customer/merges/:id/unmerge",path:"/marketing/customer/merges/id-acceptance/unmerge"});
  expect(endpoints).toContainEqual({method:"POST",template:"/marketing/customer/erasures",path:"/marketing/customer/erasures"});
  expect(endpoints).toContainEqual({method:"POST",template:"/marketing/customer/segments",path:"/marketing/customer/segments"});
  expect(endpoints).toContainEqual({method:"GET",template:"/marketing/customer/segments/:id/preview",path:"/marketing/customer/segments/id-acceptance/preview"});
  expect(endpoints).toContainEqual({method:"POST",template:"/marketing/customer/segments/:id/snapshots",path:"/marketing/customer/segments/id-acceptance/snapshots"});
  expect(endpoints).toContainEqual({method:"GET",template:"/marketing/customer/segments/:id/audience-hash",path:"/marketing/customer/segments/id-acceptance/audience-hash"});
  expect(endpoints).toContainEqual({method:"POST",template:"/marketing/assets/:id/offline-motion-video",path:"/marketing/assets/id-acceptance/offline-motion-video"});
  expect(endpoints).toContainEqual({method:"GET",template:"/marketing/assets/revisions/:id/motion-video-preview",path:"/marketing/assets/revisions/id-acceptance/motion-video-preview"});
  expect(endpoints).toContainEqual({method:"POST",template:"/marketing/media/evidence/:id/verify-motion-video",path:"/marketing/media/evidence/id-acceptance/verify-motion-video"});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/rule-packs',path:'/marketing/rule-packs'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/rule-packs/activate',path:'/marketing/rule-packs/activate'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/rule-packs/approvals',path:'/marketing/rule-packs/approvals'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/rule-packs/approvals/:id/reviewer',path:'/marketing/rule-packs/approvals/id-acceptance/reviewer'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/rule-packs/approvals/:id/reaffirm',path:'/marketing/rule-packs/approvals/id-acceptance/reaffirm'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/rule-packs/approvals/expired',path:'/marketing/rule-packs/approvals/expired'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/rule-packs/break-glass',path:'/marketing/rule-packs/break-glass'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/rule-packs/break-glass/pending',path:'/marketing/rule-packs/break-glass/pending'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/rule-packs/break-glass/:id/review',path:'/marketing/rule-packs/break-glass/id-acceptance/review'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/rule-packs/stale/:id',path:'/marketing/rule-packs/stale/id-acceptance'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/command-center/incidents/OUTBOX_DEAD_LETTER/:id/replay',path:'/marketing/command-center/incidents/OUTBOX_DEAD_LETTER/id-acceptance/replay'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/production/coordination',path:'/marketing/production/coordination'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/dashboards/cmo',path:'/marketing/dashboards/cmo'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/campaigns/:id/production-pipeline',path:'/marketing/campaigns/id-acceptance/production-pipeline'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/campaigns/:id/production-pipeline/handoffs',path:'/marketing/campaigns/id-acceptance/production-pipeline/handoffs'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/copilot/status',path:'/marketing/copilot/status'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/copilot/conversations',path:'/marketing/copilot/conversations'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/copilot/conversations',path:'/marketing/copilot/conversations'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/copilot/conversations/:id',path:'/marketing/copilot/conversations/id-acceptance'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/copilot/conversations/:id/messages',path:'/marketing/copilot/conversations/id-acceptance/messages'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/copilot/conversations/:id/save-draft',path:'/marketing/copilot/conversations/id-acceptance/save-draft'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/copilot/review',path:'/marketing/copilot/review'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/integrations/live-connectors',path:'/marketing/integrations/live-connectors'});
  // E09/E20 source authority (list, request, withdraw)
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/source-authority',path:'/marketing/source-authority'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/source-authority/:sourceId/request',path:'/marketing/source-authority/id-acceptance/request'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/source-authority/:sourceId/withdraw',path:'/marketing/source-authority/id-acceptance/withdraw'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/performance/connector-sync',path:'/marketing/performance/connector-sync'});
  expect(endpoints.filter(e=>/\/marketing\/publications\/[^/]+\/live-(dispatch|readback)$/.test(e.path))).toHaveLength(2);
  expect(endpoints.some(e=>e.path.startsWith('/webhooks/'))).toBe(false);
  expect(endpoints.some(e=>e.path.startsWith('/public/'))).toBe(false);
  expect(endpoints).toContainEqual(expect.objectContaining({method:'GET',path:'/marketing/growth/revenue-brief'}));
  expect(endpoints).toContainEqual(expect.objectContaining({method:'POST',template:'/marketing/growth/ads/moves/:id/reverse'}));
  expect(endpoints).toContainEqual(expect.objectContaining({method:'POST',template:'/marketing/growth/inbox/templates/:id/decide'}));
  expect(endpoints).toContainEqual(expect.objectContaining({method:'POST',template:'/marketing/growth/leads/:id/erase'}));
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/approvals/my-workflow-requests',path:'/marketing/approvals/my-workflow-requests'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/annual-plan/targets/:targetId/produce',path:'/marketing/annual-plan/targets/id-acceptance/produce'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/annual-plan',path:'/marketing/annual-plan'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/annual-plan/my-targets',path:'/marketing/annual-plan/my-targets'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/annual-plan/draft',path:'/marketing/annual-plan/draft'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/annual-plan/:id/review',path:'/marketing/annual-plan/id-acceptance/review'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/objectives/quarterly',path:'/marketing/objectives/quarterly'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/objectives/quarterly/rollover',path:'/marketing/objectives/quarterly/rollover'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/objectives/:id/review',path:'/marketing/objectives/id-acceptance/review'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/tenancy/agency-clients/:id/accept',path:'/marketing/tenancy/agency-clients/id-acceptance/accept'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/admin/org-structure',path:'/marketing/admin/org-structure'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/org-units',path:'/marketing/admin/org-units'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/org-units/:id/archive',path:'/marketing/admin/org-units/id-acceptance/archive'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/users/:id/reporting',path:'/marketing/admin/users/id-acceptance/reporting'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/users/:id/invitation/resend',path:'/marketing/admin/users/id-acceptance/invitation/resend'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/users/:id/invitation/revoke',path:'/marketing/admin/users/id-acceptance/invitation/revoke'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/users/:id/sessions/revoke',path:'/marketing/admin/users/id-acceptance/sessions/revoke'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/approvals/delegations',path:'/marketing/approvals/delegations'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/approvals/delegations',path:'/marketing/approvals/delegations'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/approvals/delegations/:id/revoke',path:'/marketing/approvals/delegations/id-acceptance/revoke'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/me/sessions',path:'/marketing/me/sessions'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/me/sessions/:id/revoke',path:'/marketing/me/sessions/id-acceptance/revoke'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/agents/sla',path:'/marketing/agents/sla'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/tenancy/agency-clients',path:'/marketing/tenancy/agency-clients'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/publications/creative-choices',path:'/marketing/publications/creative-choices'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/admin/subscription/invoices',path:'/marketing/admin/subscription/invoices'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/subscription/invoices',path:'/marketing/admin/subscription/invoices'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/publications/editorial-calendar/brands',path:'/marketing/publications/editorial-calendar/brands'});
  expect(endpoints.find(endpoint=>endpoint.path==='/health/metrics')).toBeUndefined();
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/operations/readiness',path:'/marketing/operations/readiness'});
  expect(endpoints.find(endpoint=>endpoint.path==='/health/ready')).toBeUndefined();
  // Onboarding is reached only through /api/auth/onboarding, never through the generic BFF proxy.
  expect(endpoints.find(e=>e.path==='/marketing/tenancy/onboarding')).toBeUndefined();
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/workspace/preferences',path:'/marketing/workspace/preferences'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/workspace/usage',path:'/marketing/workspace/usage'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/workspace/usage',path:'/marketing/workspace/usage'});

  // Close-out Z4b
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/work/reconciliation-schedules',
   path:'/marketing/work/reconciliation-schedules'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/work/reconciliation-schedules',
   path:'/marketing/work/reconciliation-schedules'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/work/trend-reviews',
   path:'/marketing/work/trend-reviews'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/work/trend-reviews',
   path:'/marketing/work/trend-reviews'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/work/trend-reviews/decide',
   path:'/marketing/work/trend-reviews/decide'});

  // Close-out Z7b
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/agents/runtime-studio',path:'/marketing/agents/runtime-studio'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/agents/runtime-studio/:id/policy',path:'/marketing/agents/runtime-studio/id-acceptance/policy'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/agents/runtime-studio/rollouts',path:'/marketing/agents/runtime-studio/rollouts'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/agents/runtime-studio/rollouts/:id',path:'/marketing/agents/runtime-studio/rollouts/id-acceptance'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/agents/runtime-studio/teaching/:id',path:'/marketing/agents/runtime-studio/teaching/id-acceptance'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/studio/kit-packages',path:'/marketing/studio/kit-packages'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/studio/kit-packages',path:'/marketing/studio/kit-packages'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/studio/kit-packages/compile/:id',path:'/marketing/studio/kit-packages/compile/id-acceptance'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/studio/kit-packages/:id/sandbox',path:'/marketing/studio/kit-packages/id-acceptance/sandbox'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/studio/kit-packages/:id/draft',path:'/marketing/studio/kit-packages/id-acceptance/draft'});

  // Close-out Z6
  expect(endpoints).toContainEqual({
   method:'GET',template:'/marketing/plans/exchange-rates',
   path:'/marketing/plans/exchange-rates',
  });
  expect(endpoints).toContainEqual({
   method:'POST',template:'/marketing/plans/exchange-rates',
   path:'/marketing/plans/exchange-rates',
  });
  expect(endpoints).toContainEqual({
   method:'POST',template:'/marketing/plans/exchange-rates/:id/decide',
   path:'/marketing/plans/exchange-rates/id-acceptance/decide',
  });
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/collateral/:id/render',path:'/marketing/collateral/id-acceptance/render'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/motion/projects/:id/captions/:file',path:'/marketing/motion/projects/id-acceptance/captions/en.vtt'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/studio/runs/:id/steps',path:'/marketing/studio/runs/id-acceptance/steps'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/studio/runs/:id/migrate',path:'/marketing/studio/runs/id-acceptance/migrate'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/workforce/threads/:id/participants',path:'/marketing/workforce/threads/id-acceptance/participants'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/assets/:id/where-used',path:'/marketing/assets/id-acceptance/where-used'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/knowledge/conflicts/:id/resolve',path:'/marketing/knowledge/conflicts/id-acceptance/resolve'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/knowledge/conflicts/:id/decide',path:'/marketing/knowledge/conflicts/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/motion',path:'/marketing/motion'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/motion/projects',path:'/marketing/motion/projects'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/motion/projects/:id/compile',path:'/marketing/motion/projects/id-acceptance/compile'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/motion/projects/:id/submit',path:'/marketing/motion/projects/id-acceptance/submit'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/motion/projects/:id/decide',path:'/marketing/motion/projects/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/motion/projects/:id/render',path:'/marketing/motion/projects/id-acceptance/render'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/motion/jobs/:id',path:'/marketing/motion/jobs/id-acceptance'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/motion/tracks',path:'/marketing/motion/tracks'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/renders',path:'/marketing/renders'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/renders/:id',path:'/marketing/renders/id-acceptance'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/media/edit-proposals/:id/render',path:'/marketing/media/edit-proposals/id-acceptance/render'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/ugc/expiry-sweep',path:'/marketing/ugc/expiry-sweep'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/ugc/:id/attach',path:'/marketing/ugc/id-acceptance/attach'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/ugc/:id/where-used',path:'/marketing/ugc/id-acceptance/where-used'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/admin/releases/:id',path:'/marketing/admin/releases/id-acceptance'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/releases/:id/apply',path:'/marketing/admin/releases/id-acceptance/apply'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/releases/:id/rollback',path:'/marketing/admin/releases/id-acceptance/rollback'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/custom-fields/:objectType',path:'/marketing/custom-fields/id-acceptance'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/custom-fields/:objectType/:objectId',path:'/marketing/custom-fields/id-acceptance/id-acceptance'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/kpis/custom',path:'/marketing/kpis/custom'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/kpis/custom',path:'/marketing/kpis/custom'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/kpis/custom/:id/submit',path:'/marketing/kpis/custom/id-acceptance/submit'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/kpis/custom/:id/decide',path:'/marketing/kpis/custom/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/kpis/custom/:id/retire',path:'/marketing/kpis/custom/id-acceptance/retire'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/dashboards/custom-kpis',path:'/marketing/dashboards/custom-kpis'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/plans/closeouts/:id/lessons',path:'/marketing/plans/closeouts/id-acceptance/lessons'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/work/gates/:id/reassign',path:'/marketing/work/gates/id-acceptance/reassign'});
  // Close-out Y3
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/work/recurrence',path:'/marketing/work/recurrence'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/work/recurrence',path:'/marketing/work/recurrence'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/work/recurrence/:id/action',path:'/marketing/work/recurrence/id-acceptance/action'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/work/requests/:id/delivery',path:'/marketing/work/requests/id-acceptance/delivery'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/plans/finance-depth',path:'/marketing/plans/finance-depth'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/plans/amendments',path:'/marketing/plans/amendments'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/plans/amendments/:id/decide',path:'/marketing/plans/amendments/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/plans/scenarios',path:'/marketing/plans/scenarios'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/plans/scenarios/:id/decide',path:'/marketing/plans/scenarios/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/plans/fx-preview',path:'/marketing/plans/fx-preview'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/plans/purchases/:id/reconcile',path:'/marketing/plans/purchases/id-acceptance/reconcile'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/goals/history',path:'/marketing/goals/history'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/goals/rollup',path:'/marketing/goals/rollup'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/goals/monthly-review',path:'/marketing/goals/monthly-review'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/launches/readiness',path:'/marketing/launches/readiness'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/launches/:id/territory-action',path:'/marketing/launches/id-acceptance/territory-action'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/plans/closeouts/:id/archive',path:'/marketing/plans/closeouts/id-acceptance/archive'}); // +12 Build-24 X3; +11 Build-24 X4; +16 Build-24 X5; +16 Build-24 X6; +1 Close-out K8; +6 Close-out K9
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/events/handoffs',path:'/marketing/events/handoffs'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/events/handoffs',path:'/marketing/events/handoffs'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/events/handoffs/:id/accept',path:'/marketing/events/handoffs/id-acceptance/accept'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/events/handoffs/:id/budget',path:'/marketing/events/handoffs/id-acceptance/budget'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/field/handoffs',path:'/marketing/field/handoffs'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/field/handoffs',path:'/marketing/field/handoffs'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/field/handoffs/:id/accept',path:'/marketing/field/handoffs/id-acceptance/accept'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/field/handoffs/:id/budget',path:'/marketing/field/handoffs/id-acceptance/budget'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/engagements/handoffs',path:'/marketing/engagements/handoffs'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/engagements/handoffs',path:'/marketing/engagements/handoffs'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/engagements/handoffs/:id/accept',path:'/marketing/engagements/handoffs/id-acceptance/accept'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/engagements/handoffs/:id/budget',path:'/marketing/engagements/handoffs/id-acceptance/budget'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/engagements/transparency-summary',path:'/marketing/engagements/transparency-summary'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/company/context/import/preview',path:'/marketing/company/context/import/preview'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/company/context/import/save',path:'/marketing/company/context/import/save'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/company/context/review-dates',path:'/marketing/company/context/review-dates'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/brand-voice/guidelines',path:'/marketing/brand-voice/guidelines'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/brand-voice/guidelines/:id',path:'/marketing/brand-voice/guidelines/id-acceptance'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/brand-voice/examples',path:'/marketing/brand-voice/examples'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/brand-voice/examples/:id/submit',path:'/marketing/brand-voice/examples/id-acceptance/submit'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/brand-voice/examples/:id/decide',path:'/marketing/brand-voice/examples/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/brand-voice/term-proposal',path:'/marketing/brand-voice/term-proposal'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/trends/baselines',path:'/marketing/trends/baselines'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/quality/reconciliation',path:'/marketing/quality/reconciliation'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/knowledge/conflicts',path:'/marketing/knowledge/conflicts'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/knowledge/conflicts',path:'/marketing/knowledge/conflicts'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/knowledge/conflicts/:id/review',path:'/marketing/knowledge/conflicts/id-acceptance/review'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/quality/operations',path:'/marketing/quality/operations'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/quality/cases/:id/root-cause',path:'/marketing/quality/cases/id-acceptance/root-cause'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/quality/cases/:id/effectiveness',path:'/marketing/quality/cases/id-acceptance/effectiveness'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/quality/safety-procedure',path:'/marketing/quality/safety-procedure'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/quality/safety-procedure/:id/decide',path:'/marketing/quality/safety-procedure/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/quality/community/:id/safety',path:'/marketing/quality/community/id-acceptance/safety'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/loyalty/ledger',path:'/marketing/loyalty/ledger'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/loyalty/rewards',path:'/marketing/loyalty/rewards'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/loyalty/rewards/:id/decide',path:'/marketing/loyalty/rewards/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/studio',path:'/marketing/studio'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/studio/compile',path:'/marketing/studio/compile'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/studio/drafts',path:'/marketing/studio/drafts'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/studio/drafts/:id/compile',path:'/marketing/studio/drafts/id-acceptance/compile'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/studio/runs',path:'/marketing/studio/runs'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/studio/runs/:id/control',path:'/marketing/studio/runs/id-acceptance/control'});
  // Close-out Y2
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/admin/kits/installations',path:'/marketing/admin/kits/installations'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/kits/installations',path:'/marketing/admin/kits/installations'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/kits/installations/:id/decide',path:'/marketing/admin/kits/installations/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/admin/imports',path:'/marketing/admin/imports'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/imports',path:'/marketing/admin/imports'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/imports/:id/action',path:'/marketing/admin/imports/id-acceptance/action'});
  // Close-out Z5b
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/kpis/custom/:id/history',path:'/marketing/kpis/custom/id-acceptance/history'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/knowledge/studio',path:'/marketing/knowledge/studio'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/admin/imports/:id/preview',path:'/marketing/admin/imports/id-acceptance/preview'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/admin/subscription',path:'/marketing/admin/subscription'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/subscription',path:'/marketing/admin/subscription'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/admin/subscription/deletion',path:'/marketing/admin/subscription/deletion'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/subscription/deletion',path:'/marketing/admin/subscription/deletion'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/subscription/deletion/:id/decide',path:'/marketing/admin/subscription/deletion/id-acceptance/decide'});
  // Close-out Z6b
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/localization/memory',
   path:'/marketing/localization/memory'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/localization/memory/:id',
   path:'/marketing/localization/memory/id-acceptance'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/repurposing/series',
   path:'/marketing/repurposing/series'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/repurposing/series',
   path:'/marketing/repurposing/series'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/repurposing/series/:id',
   path:'/marketing/repurposing/series/id-acceptance'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/ugc/advocacy',
   path:'/marketing/ugc/advocacy'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/ugc/advocacy',
   path:'/marketing/ugc/advocacy'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/ugc/advocacy/:id/share',
   path:'/marketing/ugc/advocacy/id-acceptance/share'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/ugc/acquisitions',
   path:'/marketing/ugc/acquisitions'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/ugc/acquisitions',
   path:'/marketing/ugc/acquisitions'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/ugc/acquisitions/:id/decide',
   path:'/marketing/ugc/acquisitions/id-acceptance/decide'});
  // Close-out Z6b
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/brand/policies',
   path:'/marketing/brand/policies'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/brand/policies/:id',
   path:'/marketing/brand/policies/id-acceptance'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/brand/policies/:id/review',
   path:'/marketing/brand/policies/id-acceptance/review'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/compliance/branded-claims/:id',
   path:'/marketing/compliance/branded-claims/id-acceptance'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/compliance/branded-claims/:id/review',
   path:'/marketing/compliance/branded-claims/id-acceptance/review'});
  // Close-out Z6b
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/plans/portfolio',
   path:'/marketing/plans/portfolio'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/plans/portfolio/:id/revision',
   path:'/marketing/plans/portfolio/id-acceptance/revision'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/plans/portfolio/:id/review',
   path:'/marketing/plans/portfolio/id-acceptance/review'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/plans/portfolio/:id/entitlements',
   path:'/marketing/plans/portfolio/id-acceptance/entitlements'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/plans/portfolio/:id/entitlement-review',
   path:'/marketing/plans/portfolio/id-acceptance/entitlement-review'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/launches/:id/source-sync',
   path:'/marketing/launches/id-acceptance/source-sync'});
  // Close-out Z6b
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/plans/purchases/:id/order-amendments',
   path:'/marketing/plans/purchases/id-acceptance/order-amendments'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/plans/purchases/:id/order-amendments',
   path:'/marketing/plans/purchases/id-acceptance/order-amendments'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/plans/closeouts/:id/settlement-evidence',
   path:'/marketing/plans/closeouts/id-acceptance/settlement-evidence'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/plans/closeouts/:id/settlement-evidence',
   path:'/marketing/plans/closeouts/id-acceptance/settlement-evidence'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/field/cofund/:id/invoices',
   path:'/marketing/field/cofund/id-acceptance/invoices'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/field/cofund/:id/invoices',
   path:'/marketing/field/cofund/id-acceptance/invoices'});
  // Close-out Z6b
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/admin/subscription/portable-export',
   path:'/marketing/admin/subscription/portable-export'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/subscription/portable-export',
   path:'/marketing/admin/subscription/portable-export'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/admin/subscription/portable-export/:id',
   path:'/marketing/admin/subscription/portable-export/id-acceptance'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/subscription/export',path:'/marketing/admin/subscription/export'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/admin/sla/calendar',path:'/marketing/admin/sla/calendar'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/sla/calendar',path:'/marketing/admin/sla/calendar'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/support/:id/sla-exception',path:'/marketing/support/id-acceptance/sla-exception'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/support/:id/diagnostics',path:'/marketing/support/id-acceptance/diagnostics'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/knowledge/documents/vault',path:'/marketing/knowledge/documents/vault'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/knowledge/documents/vault',path:'/marketing/knowledge/documents/vault'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/knowledge/documents/vault/:id/download',path:'/marketing/knowledge/documents/vault/id-acceptance/download'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/knowledge/documents/vault/:id/ingest',path:'/marketing/knowledge/documents/vault/id-acceptance/ingest'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/collateral/:id/compliance',path:'/marketing/collateral/id-acceptance/compliance'});
  // Close-out Y1
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/repurposing',path:'/marketing/repurposing'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/repurposing',path:'/marketing/repurposing'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/repurposing/:id/action',path:'/marketing/repurposing/id-acceptance/action'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/repurposing/source/:id/withdraw',path:'/marketing/repurposing/source/id-acceptance/withdraw'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/localization',path:'/marketing/localization'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/localization',path:'/marketing/localization'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/localization/:id/action',path:'/marketing/localization/id-acceptance/action'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/templates',path:'/marketing/templates'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/templates',path:'/marketing/templates'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/templates/:id/action',path:'/marketing/templates/id-acceptance/action'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/copy-variants',path:'/marketing/copy-variants'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/copy-variants',path:'/marketing/copy-variants'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/copy-variants/:id/action',path:'/marketing/copy-variants/id-acceptance/action'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/collateral',path:'/marketing/collateral'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/collateral',path:'/marketing/collateral'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/collateral/:id/preview',path:'/marketing/collateral/id-acceptance/preview'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/collateral/:id/submit',path:'/marketing/collateral/id-acceptance/submit'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/collateral/:id/decide',path:'/marketing/collateral/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/ugc',path:'/marketing/ugc'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/ugc',path:'/marketing/ugc'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/ugc/:id/grant',path:'/marketing/ugc/id-acceptance/grant'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/ugc/:id/decide',path:'/marketing/ugc/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/ugc/:id/withdraw',path:'/marketing/ugc/id-acceptance/withdraw'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/media/edit-proposals',path:'/marketing/media/edit-proposals'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/media/edit-proposals',path:'/marketing/media/edit-proposals'});
  // Close-out Y6
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/media/edit-proposals/:id/cancel',
   path:'/marketing/media/edit-proposals/id-acceptance/cancel'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/admin/kits',path:'/marketing/admin/kits'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/kits/preview',path:'/marketing/admin/kits/preview'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/fields',path:'/marketing/admin/fields'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/forms/preview',path:'/marketing/admin/forms/preview'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/releases',path:'/marketing/admin/releases'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/releases/:id/submit',path:'/marketing/admin/releases/id-acceptance/submit'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/releases/:id/decide',path:'/marketing/admin/releases/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/imports/preview',path:'/marketing/admin/imports/preview'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/support',path:'/marketing/support'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/support',path:'/marketing/support'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/support/:id/action',path:'/marketing/support/id-acceptance/action'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/workforce',path:'/marketing/workforce'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/workforce/profiles',path:'/marketing/workforce/profiles'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/workforce/profiles/:id/submit',path:'/marketing/workforce/profiles/id-acceptance/submit'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/workforce/profiles/:id/decide',path:'/marketing/workforce/profiles/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/workforce/profiles/:id/pause',path:'/marketing/workforce/profiles/id-acceptance/pause'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/workforce/examples',path:'/marketing/workforce/examples'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/workforce/examples/:id/decide',path:'/marketing/workforce/examples/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/workforce/threads',path:'/marketing/workforce/threads'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/workforce/threads/:id/messages',path:'/marketing/workforce/threads/id-acceptance/messages'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/workforce/messages/:id/confirm',path:'/marketing/workforce/messages/id-acceptance/confirm'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/workforce/performance',path:'/marketing/workforce/performance'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/workforce/runs/:id/cancel',path:'/marketing/workforce/runs/id-acceptance/cancel'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/workforce/runs/:id/control',path:'/marketing/workforce/runs/id-acceptance/control'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/studio/teams/from-conversation',path:'/marketing/studio/teams/from-conversation'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/publications/reschedules',path:'/marketing/publications/reschedules'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/publications/reschedules',path:'/marketing/publications/reschedules'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/publications/reschedules/propose',path:'/marketing/publications/reschedules/propose'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/campaigns/:id/strategy',path:'/marketing/campaigns/id-acceptance/strategy'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/campaigns/:id/strategy/results-proposal',path:'/marketing/campaigns/id-acceptance/strategy/results-proposal'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/campaigns/:id/strategy/results-proposal',path:'/marketing/campaigns/id-acceptance/strategy/results-proposal'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/campaigns/:id/strategy',path:'/marketing/campaigns/id-acceptance/strategy'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/campaigns/:id/strategy/:pid/submit',path:'/marketing/campaigns/id-acceptance/strategy/id-acceptance/submit'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/campaigns/:id/strategy/:pid/decide',path:'/marketing/campaigns/id-acceptance/strategy/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/work/requests/intake',path:'/marketing/work/requests/intake'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/knowledge/documents',path:'/marketing/knowledge/documents'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/knowledge/documents',path:'/marketing/knowledge/documents'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/knowledge/documents/:id/review',path:'/marketing/knowledge/documents/id-acceptance/review'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/knowledge/documents/:id/revoke',path:'/marketing/knowledge/documents/id-acceptance/revoke'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/connections',path:'/marketing/connections'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/connections/:id/submit',path:'/marketing/connections/id-acceptance/submit'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/connections/:id/decide',path:'/marketing/connections/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/connections/:id/revoke',path:'/marketing/connections/id-acceptance/revoke'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/ai-providers',path:'/marketing/ai-providers'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/ai-providers/benchmark',path:'/marketing/ai-providers/benchmark'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/leads',path:'/marketing/leads'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/leads',path:'/marketing/leads'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/leads/:id/action',path:'/marketing/leads/id-acceptance/action'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/web',path:'/marketing/web'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/web/snapshots',path:'/marketing/web/snapshots'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/web/snapshots/:id/task',path:'/marketing/web/snapshots/id-acceptance/task'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/ads',path:'/marketing/ads'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/ads/proposals',path:'/marketing/ads/proposals'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/ads/proposals/:id/decide',path:'/marketing/ads/proposals/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/education/preview',path:'/marketing/education/preview'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/work',path:'/marketing/work'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/work/catalog',path:'/marketing/work/catalog'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/work/requests',path:'/marketing/work/requests'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/work/requests/:id/triage',path:'/marketing/work/requests/id-acceptance/triage'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/work/tasks',path:'/marketing/work/tasks'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/work/tasks/:id/edit',path:'/marketing/work/tasks/id-acceptance/edit'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/work/tasks/:id/transition',path:'/marketing/work/tasks/id-acceptance/transition'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/work/tasks/:id/decide',path:'/marketing/work/tasks/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/work/capacity',path:'/marketing/work/capacity'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/work/weekly-plan',path:'/marketing/work/weekly-plan'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/plans',path:'/marketing/plans'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/plans/lines',path:'/marketing/plans/lines'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/plans/lines/:id/submit',path:'/marketing/plans/lines/id-acceptance/submit'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/plans/lines/:id/decide',path:'/marketing/plans/lines/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/plans/purchases',path:'/marketing/plans/purchases'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/plans/purchases/:id/quotes',path:'/marketing/plans/purchases/id-acceptance/quotes'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/plans/purchases/:id/submit',path:'/marketing/plans/purchases/id-acceptance/submit'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/plans/purchases/:id/decide',path:'/marketing/plans/purchases/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/plans/purchases/:id/po',path:'/marketing/plans/purchases/id-acceptance/po'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/plans/purchases/:id/delivery',path:'/marketing/plans/purchases/id-acceptance/delivery'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/plans/purchases/:id/invoice',path:'/marketing/plans/purchases/id-acceptance/invoice'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/goals',path:'/marketing/goals'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/goals/kpis',path:'/marketing/goals/kpis'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/goals/kpis/:id/observe',path:'/marketing/goals/kpis/id-acceptance/observe'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/goals/kpis/:id/corrective',path:'/marketing/goals/kpis/id-acceptance/corrective'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/launches',path:'/marketing/launches'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/launches/:id/submit',path:'/marketing/launches/id-acceptance/submit'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/launches/:id/decide',path:'/marketing/launches/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/plans/closeouts',path:'/marketing/plans/closeouts'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/plans/closeouts/:id/submit',path:'/marketing/plans/closeouts/id-acceptance/submit'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/plans/closeouts/:id/decide',path:'/marketing/plans/closeouts/id-acceptance/decide'});  // +8 C2 dashboards, +7 C3 settings, +2 WF54 recurring series, +35 Build-24 K6, +1 K7;
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/events',path:'/marketing/events'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/events',path:'/marketing/events'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/events/:id/schedule',path:'/marketing/events/id-acceptance/schedule'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/events/:id/transition',path:'/marketing/events/id-acceptance/transition'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/events/:id/vendors',path:'/marketing/events/id-acceptance/vendors'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/events/:id/registrations',path:'/marketing/events/id-acceptance/registrations'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/events/:id/outcomes',path:'/marketing/events/id-acceptance/outcomes'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/events/vendors/:id/submit',path:'/marketing/events/vendors/id-acceptance/submit'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/events/vendors/:id/decide',path:'/marketing/events/vendors/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/events/registrations/:id/action',path:'/marketing/events/registrations/id-acceptance/action'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/field',path:'/marketing/field'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/field/placements',path:'/marketing/field/placements'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/field/stock',path:'/marketing/field/stock'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/field/trade',path:'/marketing/field/trade'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/field/placements/:id/evidence',path:'/marketing/field/placements/id-acceptance/evidence'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/field/stock/:id/move',path:'/marketing/field/stock/id-acceptance/move'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/field/stock/:id/recall',path:'/marketing/field/stock/id-acceptance/recall'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/field/recalls/:id/acknowledge',path:'/marketing/field/recalls/id-acceptance/acknowledge'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/engagements',path:'/marketing/engagements'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/engagements',path:'/marketing/engagements'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/engagements/:id/submit',path:'/marketing/engagements/id-acceptance/submit'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/engagements/:id/decide',path:'/marketing/engagements/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/engagements/:id/contract',path:'/marketing/engagements/id-acceptance/contract'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/engagements/:id/delivery',path:'/marketing/engagements/id-acceptance/delivery'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/engagements/disclosure',path:'/marketing/engagements/disclosure'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/creators',path:'/marketing/creators'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/creators/:id/submit',path:'/marketing/creators/id-acceptance/submit'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/creators/:id/decide',path:'/marketing/creators/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/creators/:id/content',path:'/marketing/creators/id-acceptance/content'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/earned-media',path:'/marketing/earned-media'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/earned-media',path:'/marketing/earned-media'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/earned-media/:id/review',path:'/marketing/earned-media/id-acceptance/review'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/automation/rules',path:'/marketing/automation/rules'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/automation/rules',path:'/marketing/automation/rules'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/automation/rules/:id/update',path:'/marketing/automation/rules/id-acceptance/update'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/automation/rules/:id/action',path:'/marketing/automation/rules/id-acceptance/action'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/automation/rules/:id/dry-run',path:'/marketing/automation/rules/id-acceptance/dry-run'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/reports/templates',path:'/marketing/reports/templates'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/reports/templates',path:'/marketing/reports/templates'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/reports/templates/:id/action',path:'/marketing/reports/templates/id-acceptance/action'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/reports/templates/:id/run',path:'/marketing/reports/templates/id-acceptance/run'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/education/journeys',path:'/marketing/education/journeys'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/education/journeys',path:'/marketing/education/journeys'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/education/journeys/:id/action',path:'/marketing/education/journeys/id-acceptance/action'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/internal-comms',path:'/marketing/internal-comms'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/internal-comms/:id/submit',path:'/marketing/internal-comms/id-acceptance/submit'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/internal-comms/:id/decide',path:'/marketing/internal-comms/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/internal-comms/:id/feedback',path:'/marketing/internal-comms/id-acceptance/feedback'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/field/cofund',path:'/marketing/field/cofund'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/field/cofund/:id/submit',path:'/marketing/field/cofund/id-acceptance/submit'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/field/cofund/:id/decide',path:'/marketing/field/cofund/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/field/cofund/:id/settlement',path:'/marketing/field/cofund/id-acceptance/settlement'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/field/cofund/:id/dispute',path:'/marketing/field/cofund/id-acceptance/dispute'});  // +8 C2 dashboards, +7 C3 settings, +2 WF54 recurring series, +35 Build-24 K6, +1 K7;
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/brain/wiring',path:'/marketing/brain/wiring'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/company/context',path:'/marketing/company/context'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/company/context',path:'/marketing/company/context'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/company/context/:id/submit',path:'/marketing/company/context/id-acceptance/submit'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/company/context/:id/decide',path:'/marketing/company/context/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/brand-voice',path:'/marketing/brand-voice'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/brand-voice',path:'/marketing/brand-voice'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/brand-voice/:id/submit',path:'/marketing/brand-voice/id-acceptance/submit'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/brand-voice/:id/decide',path:'/marketing/brand-voice/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/brand-voice/score',path:'/marketing/brand-voice/score'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/brand-voice/foundation',path:'/marketing/brand-voice/foundation'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/compliance/rulebooks',path:'/marketing/compliance/rulebooks'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/compliance/rulebooks/starters',path:'/marketing/compliance/rulebooks/starters'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/compliance/rulebook',path:'/marketing/compliance/rulebook'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/compliance/rulebooks',path:'/marketing/compliance/rulebooks'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/compliance/rulebooks/:id/submit',path:'/marketing/compliance/rulebooks/id-acceptance/submit'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/compliance/rulebooks/:id/decide',path:'/marketing/compliance/rulebooks/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/compliance/claims',path:'/marketing/compliance/claims'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/compliance/claims',path:'/marketing/compliance/claims'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/compliance/claims/:id/retire',path:'/marketing/compliance/claims/id-acceptance/retire'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/compliance/check',path:'/marketing/compliance/check'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/compliance/materials',path:'/marketing/compliance/materials'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/compliance/materials',path:'/marketing/compliance/materials'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/compliance/materials/:id/submit',path:'/marketing/compliance/materials/id-acceptance/submit'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/compliance/materials/:id/decide',path:'/marketing/compliance/materials/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/compliance/materials/:id/withdraw',path:'/marketing/compliance/materials/id-acceptance/withdraw'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/compliance/materials/:id/annotations',path:'/marketing/compliance/materials/id-acceptance/annotations'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/compliance/materials/:id/annotations',path:'/marketing/compliance/materials/id-acceptance/annotations'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/compliance/annotations/:id/action',path:'/marketing/compliance/annotations/id-acceptance/action'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/compliance/submissions',path:'/marketing/compliance/submissions'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/compliance/submissions',path:'/marketing/compliance/submissions'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/compliance/submissions/:id/status',path:'/marketing/compliance/submissions/id-acceptance/status'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/approvals/:id/uncertain',path:'/marketing/approvals/id-acceptance/uncertain'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/compliance/sweep',path:'/marketing/compliance/sweep'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/trends',path:'/marketing/trends'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/trends/observations',path:'/marketing/trends/observations'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/trends/fast-lane',path:'/marketing/trends/fast-lane'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/competitors',path:'/marketing/competitors'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/quality/cases',path:'/marketing/quality/cases'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/quality/cases',path:'/marketing/quality/cases'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/quality/cases/:id/transition',path:'/marketing/quality/cases/id-acceptance/transition'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/quality/safety-intake',path:'/marketing/quality/safety-intake'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/quality/data-checks',path:'/marketing/quality/data-checks'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/dashboards/executive',path:'/marketing/dashboards/executive'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/dashboards/campaigns',path:'/marketing/dashboards/campaigns'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/dashboards/approvals',path:'/marketing/dashboards/approvals'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/dashboards/workload',path:'/marketing/dashboards/workload'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/dashboards/ai-usage',path:'/marketing/dashboards/ai-usage'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/dashboards/layouts',path:'/marketing/dashboards/layouts'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/dashboards/layouts',path:'/marketing/dashboards/layouts'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/dashboards/layouts/shared',path:'/marketing/dashboards/layouts/shared'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/admin/settings',path:'/marketing/admin/settings'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/settings/update',path:'/marketing/admin/settings/update'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/admin/settings/schema',path:'/marketing/admin/settings/schema'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/admin/settings/claims-review',path:'/marketing/admin/settings/claims-review'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/admin/integrations-overview',path:'/marketing/admin/integrations-overview'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/admin/audit',path:'/marketing/admin/audit'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/admin/audit/export',path:'/marketing/admin/audit/export'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/architecture/series/:id',path:'/marketing/architecture/series/id-acceptance'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/architecture/series/:id/cancel',path:'/marketing/architecture/series/id-acceptance/cancel'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/me/permissions',path:'/marketing/me/permissions'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/admin/users',path:'/marketing/admin/users'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/users/invite',path:'/marketing/admin/users/invite'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/users/:id/role',path:'/marketing/admin/users/id-acceptance/role'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/users/:id/brands',path:'/marketing/admin/users/id-acceptance/brands'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/users/:id/disable',path:'/marketing/admin/users/id-acceptance/disable'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/users/:id/enable',path:'/marketing/admin/users/id-acceptance/enable'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/admin/roles',path:'/marketing/admin/roles'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/roles',path:'/marketing/admin/roles'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/roles/:id/update',path:'/marketing/admin/roles/id-acceptance/update'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/roles/:id/disable',path:'/marketing/admin/roles/id-acceptance/disable'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/admin/rules',path:'/marketing/admin/rules'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/rules',path:'/marketing/admin/rules'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/admin/rules/:id/update',path:'/marketing/admin/rules/id-acceptance/update'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/ai/status',path:'/marketing/ai/status'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/brief/daily',path:'/marketing/brief/daily'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/drafts',path:'/marketing/drafts'});
  expect(endpoints).toContainEqual({method:'GET',template:'/marketing/drafts/:id',path:'/marketing/drafts/id-acceptance'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/drafts/generate',path:'/marketing/drafts/generate'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/drafts/:id/revise',path:'/marketing/drafts/id-acceptance/revise'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/drafts/:id/archive',path:'/marketing/drafts/id-acceptance/archive'});
  expect(endpoints).toContainEqual({method:'POST',template:'/marketing/calendar/plan-proposals',path:'/marketing/calendar/plan-proposals'});
  for(const path of ["/marketing/drafts/generate","/marketing/calendar/plan-proposals"])expect(endpoints).toContainEqual({method:"POST",template:path,path});
  for(const path of ["/marketing/notifications","/marketing/notifications/unread-count","/marketing/notifications/preferences","/marketing/reports","/marketing/reports/schedules"])
   expect(endpoints).toContainEqual({method:"GET",template:path,path});
  for(const method of ["GET","POST"])expect(endpoints).toContainEqual({method,template:"/marketing/workspace/layout",path:"/marketing/workspace/layout"});
  for(const path of ["/marketing/calendar/observances","/marketing/calendar/observances/ics","/marketing/calendar/industry-packs"])
   expect(endpoints).toContainEqual({method:"GET",template:path,path});
  for(const action of ["rehearse","execute-rehearsal","execute-batch","allocation-preview","allocation-request","disclosure"]){const path="/marketing/agents/specialists/"+action;expect(endpoints).toContainEqual({method:"POST",template:path,path});}
  for(const method of ["GET","POST"])expect(endpoints).toContainEqual({method,template:"/marketing/agents/specialists",path:"/marketing/agents/specialists"});
  expect(endpoints).toContainEqual({method:"POST",template:"/marketing/agents/team-preview",path:"/marketing/agents/team-preview"});
  for(const method of ["GET","POST"])expect(endpoints).toContainEqual({method,template:"/marketing/tenancy/offline-subscription",path:"/marketing/tenancy/offline-subscription"});
  expect(endpoints).toContainEqual({method:"GET",template:"/marketing/integrations/trials/history",path:"/marketing/integrations/trials/history"});
  expect(endpoints).toContainEqual({method:"POST",template:"/marketing/brain/runs/:id/cancel",path:"/marketing/brain/runs/id-acceptance/cancel"});
  expect(endpoints).toContainEqual({method:"GET",template:"/marketing/audience/loyalty/:id",path:"/marketing/audience/loyalty/id-acceptance"});
  expect(endpoints).toContainEqual({method:"POST",template:"/marketing/audience/loyalty",path:"/marketing/audience/loyalty"});
  expect(endpoints).toContainEqual({method:"POST",template:"/marketing/assets/:id/offline-motion-video",path:"/marketing/assets/id-acceptance/offline-motion-video"});
  expect(endpoints).toContainEqual({method:"GET",template:"/marketing/assets/revisions/:id/motion-video-preview",path:"/marketing/assets/revisions/id-acceptance/motion-video-preview"});
  expect(endpoints).toContainEqual({method:"POST",template:"/marketing/media/evidence/:id/verify-motion-video",path:"/marketing/media/evidence/id-acceptance/verify-motion-video"});
  for(const method of ["GET","POST"])expect(endpoints).toContainEqual({method,template:"/marketing/tenancy/activation-reviews",path:"/marketing/tenancy/activation-reviews"});
  for(const method of ["GET","POST"])expect(endpoints).toContainEqual({method,template:"/marketing/audience/message-rehearsals",path:"/marketing/audience/message-rehearsals"});
  expect(endpoints).toContainEqual({method:"POST",template:"/marketing/campaigns/:id/channel-plans/:approvalId/rehearse",path:"/marketing/campaigns/id-acceptance/channel-plans/id-acceptance/rehearse"});
  for(const method of ["GET","POST"])expect(endpoints).toContainEqual({method,template:"/marketing/campaigns/:id/channel-plans",path:"/marketing/campaigns/id-acceptance/channel-plans"});
  expect(endpoints).toContainEqual({method:"GET",template:"/marketing/campaigns/:id/phase",path:"/marketing/campaigns/id-acceptance/phase"});
  expect(endpoints).toContainEqual({method:"GET",template:"/marketing/campaigns/portfolio",path:"/marketing/campaigns/portfolio"});
  for(const method of ["GET","POST"])expect(endpoints).toContainEqual({method,template:"/marketing/products/synthetic-price-proposals",path:"/marketing/products/synthetic-price-proposals"});
  expect(endpoints).toContainEqual({method:"POST",template:"/marketing/performance/experiments",path:"/marketing/performance/experiments"});
  expect(endpoints).toContainEqual({method:"GET",template:"/marketing/performance/experiments/:id",path:"/marketing/performance/experiments/id-acceptance"});
  expect(endpoints).toContainEqual({method:"POST",
   template:"/marketing/performance/submissions/:id/qualification",
   path:"/marketing/performance/submissions/id-acceptance/qualification"});
  expect(endpoints).toContainEqual({method:"GET",
   template:"/marketing/journeys/:id/dossier",
   path:"/marketing/journeys/id-acceptance/dossier"});
  expect(endpoints).toContainEqual({method:"POST",
   template:"/marketing/learning/knowledge/agent-context-preview",
   path:"/marketing/learning/knowledge/agent-context-preview"});
  expect(endpoints).toContainEqual({method:"POST",
   template:"/marketing/social/discussions/triage-preview",
   path:"/marketing/social/discussions/triage-preview"});
  expect(endpoints).toContainEqual({method:"POST",
   template:"/marketing/assets/:id/offline-revisions",
   path:"/marketing/assets/id-acceptance/offline-revisions"});
  const transport=mockUpstream();
  for(const {path,method,template} of endpoints){
   const res=await call(path,method as "GET"|"POST");
   expect(res.status,method+" "+template+" unexpectedly blocked by BFF").toBe(200);
   const args=transport.mock.lastCall!;
   expect(String(args[0])).toBe("http://localhost:3001"+path);
   expect(args[1]).toMatchObject({method,cache:"no-store"});
   expect(args[1].headers).toMatchObject({
    authorization:"Bearer offline-oidc-no-provider",
    "x-organization-id":"tenant-a",
    "x-marketing-session-id":sessionId
   });
  }
  expect(transport).toHaveBeenCalledTimes(endpoints.length);
 },45000);
 it("T16-002 fails closed without an authenticated cookie or with a stale signed session",async()=>{
  const transport=mockUpstream();
  expect((await call("/marketing/overview","GET",{cookie:""})).status).toBe(401);
  const expired=await seal({accessToken:"offline-only",organizationId:"tenant-a",
   sessionId,expiresAt:Date.now()-1000},3600);
  expect((await call("/marketing/overview","GET",{
   cookie:SESSION_COOKIE+"="+expired
  })).status).toBe(401);
  expect(transport).not.toHaveBeenCalled();
 });
 it("T16-003 rejects same-site cookie CSRF from an untrusted origin without hitting the API",async()=>{
  const transport=mockUpstream();
  expect((await call("/marketing/approvals/decide","POST",{
   origin:"https://attacker.example"
  })).status).toBe(403);
  expect(transport).not.toHaveBeenCalled();
 });
 it("T16-004 ignores forged tenant/session headers and forwards only authenticated cookie authority",async()=>{
  const transport=mockUpstream();
  const res=await call("/marketing/campaigns/transition","POST",{
   headers:{"x-organization-id":"foreign-client",
    "x-marketing-session-id":"forged",
    authorization:"Bearer attacker"}
  });
  expect(res.status).toBe(200);
  expect(transport.mock.calls[0]![1].headers).toMatchObject({
   authorization:"Bearer offline-oidc-no-provider",
   "x-organization-id":"tenant-a","x-marketing-session-id":sessionId
  });
 });
 it("T16-005 rejects dot segments, slashes, injected punctuation and overlong identifiers",async()=>{
  const transport=mockUpstream();
  for(const segment of ["..","a/b","bad%2Fpath","<script>","a".repeat(129),""]){
   const req=request("/marketing/campaigns","GET");
   const res=await GET(req,{params:Promise.resolve({path:["campaigns",segment]})});
   expect(res.status,segment).toBe(404);
  }
  expect(transport).not.toHaveBeenCalled();
 });
 it("Z1 caption download allows only <locale>.<srt|vtt> as the last motion captions segment",async()=>{
  const transport=mockUpstream();
  for(const file of ["en.vtt","ar.srt","en-US.srt","zh-Hant.vtt"]){
   expect((await call("/marketing/motion/projects/p1/captions/"+file)).status,file).toBe(200);
  }
  expect(transport).toHaveBeenCalledTimes(4);
  transport.mockClear();
  for(const file of ["en.mp4","en.vtt.vtt","..","a.srt",".vtt","en.VTT","en1.vtt","en_US.srt","e".repeat(17)+".vtt","en.vtt.","en..vtt"]){
   const res=await GET(request("/marketing/motion","GET"),ctx(["motion","projects","p1","captions",file]));
   expect(res.status,file).toBe(404);
  }
  // Dots stay rejected everywhere else, including other motion routes and POST.
  for(const [method,path] of [["GET","/marketing/motion/jobs/en.vtt"],["GET","/marketing/campaigns/en.vtt"],
   ["POST","/marketing/motion/projects/p1/captions/en.vtt"],["GET","/marketing/motion/projects/p.1/captions/en.vtt"],
   ["GET","/marketing/motion/projects/p1/en.vtt/en.vtt"]] as const){
   expect((await call(path,method)).status,method+" "+path).toBe(404);
  }
  expect(transport).not.toHaveBeenCalled();
 });
 it("T16-006 limits actual request bytes and query length before forwarding",async()=>{
  const transport=mockUpstream();
  const large='{"data":"'+ "A".repeat(1_500_001)+'"}';
  expect((await call("/marketing/assets/offline-raster","POST",{body:large})).status).toBe(413);
  expect((await call("/marketing/overview","GET",{query:"?q="+"x".repeat(2100)})).status).toBe(414);
  expect(transport).not.toHaveBeenCalled();
 });
 it("T16-007 blocks real social/email send and arbitrary reverse-proxy paths",async()=>{
  const transport=mockUpstream();
  for(const [method,path] of [["POST","/marketing/email/send"],
   ["POST","/marketing/publications/id-1/publish"],
   ["POST","/marketing/social/discussions/reply"],
   ["GET","/marketing/audience/export"],
   ["POST","/marketing/products/synthetic-price-proposals/apply"],
   ["POST","/marketing/campaigns/id-1/channel-plans/dispatch"],
   ["POST","/marketing/audience/message-rehearsals/send"],
   ["POST","/marketing/audience/loyalty/redeem-live"],
   ["POST","/marketing/tenancy/activation-reviews/activate"],
   ["POST","/marketing/tenancy/onboarding"],
   ["POST","/marketing/products"],
   ["POST","/marketing/integrations/trials/history"],
   ["POST","/marketing/tools/registrations/id-1/dispatch"]] as const){
   expect((await call(path,method)).status).toBe(404);
  }
  expect(transport).not.toHaveBeenCalled();
 });
 it("R4a passes the API's Retry-After through on busy answers",async()=>{
  vi.stubGlobal("fetch",vi.fn().mockImplementation(async()=>new Response('{"message":"Too many requests"}',{status:429,headers:{"content-type":"application/json","retry-after":"7"}})));
  const res=await call("/marketing/journeys/id-1");
  expect(res.status).toBe(429);
  expect(res.headers.get("retry-after")).toBe("7");
 });
 it("T16-008 upstream responses preserve no-store and do not leak cookie credentials",async()=>{
  const transport=mockUpstream();
  const res=await call("/marketing/journeys/id-1");
  expect(res.status).toBe(200);
  expect(res.headers.get("cache-control")).toBe("no-store");
  const opts=transport.mock.calls[0]![1];
  expect(opts.headers.authorization).toMatch(/^Bearer offline-oidc/);
  expect(opts.headers.cookie).toBeUndefined();
  expect(opts.credentials).toBeUndefined();
 });
});
