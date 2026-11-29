import {describe,it,expect} from "vitest";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {permissionForMarketingRoute,hasMarketingPermission} from "./marketing-permissions.js";
import type {VerifiedIdentity} from "./oidc-identity.js";
import {existsSync,readdirSync} from "node:fs";
// Routes live in main.ts plus build-24 tranche controllers (apps/api/src/controllers/*.controller.ts).
// Tranche controllers must use @Controller() without a prefix and only @Get/@Post, so this inventory stays exhaustive.
const controllerDir=resolve(process.cwd(),"src/controllers");
const trancheControllers=existsSync(controllerDir)?readdirSync(controllerDir).filter(f=>f.endsWith(".controller.ts")).sort():[];
const trancheSources=trancheControllers.map(f=>readFileSync(resolve(controllerDir,f),"utf8"));
for(const [i,src] of trancheSources.entries()){
 if(/@Controller\(\s*['"`]/.test(src)||/@(Put|Patch|Delete|All|Options|Head)\(/.test(src))
  throw new Error("Tranche controller "+trancheControllers[i]+" must use @Controller() without a prefix and only @Get/@Post");
}
const source=[readFileSync(resolve(process.cwd(),"src/main.ts"),"utf8"),...trancheSources].join("\n");
const endpoints=[...source.matchAll(/@(Get|Post)\('([^']+)'\)/g)]
 .map(m=>({method:m[1]==="Get"?"GET":"POST",pattern:"/"+m[2]!,
  route:"/"+m[2]!.replace(/:([A-Za-z]+)/g,(_,key:string)=>
   key==="kind"?"BRAIN_STALE":"id-acceptance")}));
const actor=(role:string):VerifiedIdentity=>({
 userId:"offline-user",organizationId:"tenant-a",
 email:"offline@example.invalid",subject:"oidc-offline",role
});
describe("R3-U exhaustive controller permission and danger-route matrix",()=>{
 it("T03-025 covers all 425 real API method/path decorators in the single permission registry",()=>{
  // +3 read-only marketing-moments calendar routes (observances, .ics export, industry packs).
  // +2 K1 workspace layout routes, +11 K2 notification and report routes.
  // +8 K3 drafting, daily brief and moment plan routes.
  // +8 C2 dashboard routes, +7 C3 settings and app management routes.
  // +2 WF54 recurring offline DAG series read and cancel routes.
  // +35 Build-24 K6 routes (apps/api/src/controllers/k6.controller.ts).
  // +1 Build-24 K7 brain wiring view.
  expect(endpoints).toHaveLength(425);
  // Close-out Y2
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/admin/kits/installations',route:'/marketing/admin/kits/installations'});
  expect(permissionForMarketingRoute('GET','/marketing/admin/kits/installations')).toBe('READ_TENANCY');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/admin/kits/installations',route:'/marketing/admin/kits/installations'});
  expect(permissionForMarketingRoute('POST','/marketing/admin/kits/installations')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/admin/kits/installations/:id/decide',route:'/marketing/admin/kits/installations/id-acceptance/decide'});
  expect(permissionForMarketingRoute('POST','/marketing/admin/kits/installations/id-acceptance/decide')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/admin/imports',route:'/marketing/admin/imports'});
  expect(permissionForMarketingRoute('GET','/marketing/admin/imports')).toBe('READ_TENANCY');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/admin/imports',route:'/marketing/admin/imports'});
  expect(permissionForMarketingRoute('POST','/marketing/admin/imports')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/admin/imports/:id/action',route:'/marketing/admin/imports/id-acceptance/action'});
  expect(permissionForMarketingRoute('POST','/marketing/admin/imports/id-acceptance/action')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/admin/subscription',route:'/marketing/admin/subscription'});
  expect(permissionForMarketingRoute('GET','/marketing/admin/subscription')).toBe('READ_TENANCY');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/admin/subscription',route:'/marketing/admin/subscription'});
  expect(permissionForMarketingRoute('POST','/marketing/admin/subscription')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/admin/subscription/deletion',route:'/marketing/admin/subscription/deletion'});
  expect(permissionForMarketingRoute('GET','/marketing/admin/subscription/deletion')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/admin/subscription/deletion',route:'/marketing/admin/subscription/deletion'});
  expect(permissionForMarketingRoute('POST','/marketing/admin/subscription/deletion')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/admin/subscription/deletion/:id/decide',route:'/marketing/admin/subscription/deletion/id-acceptance/decide'});
  expect(permissionForMarketingRoute('POST','/marketing/admin/subscription/deletion/id-acceptance/decide')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/admin/subscription/export',route:'/marketing/admin/subscription/export'});
  expect(permissionForMarketingRoute('POST','/marketing/admin/subscription/export')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/admin/sla/calendar',route:'/marketing/admin/sla/calendar'});
  expect(permissionForMarketingRoute('GET','/marketing/admin/sla/calendar')).toBe('READ_TENANCY');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/admin/sla/calendar',route:'/marketing/admin/sla/calendar'});
  expect(permissionForMarketingRoute('POST','/marketing/admin/sla/calendar')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/support/:id/sla-exception',route:'/marketing/support/id-acceptance/sla-exception'});
  expect(permissionForMarketingRoute('POST','/marketing/support/id-acceptance/sla-exception')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/support/:id/diagnostics',route:'/marketing/support/id-acceptance/diagnostics'});
  expect(permissionForMarketingRoute('GET','/marketing/support/id-acceptance/diagnostics')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/knowledge/documents/vault',route:'/marketing/knowledge/documents/vault'});
  expect(permissionForMarketingRoute('GET','/marketing/knowledge/documents/vault')).toBe('READ_PORTFOLIO');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/knowledge/documents/vault',route:'/marketing/knowledge/documents/vault'});
  expect(permissionForMarketingRoute('POST','/marketing/knowledge/documents/vault')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/knowledge/documents/vault/:id/download',route:'/marketing/knowledge/documents/vault/id-acceptance/download'});
  expect(permissionForMarketingRoute('GET','/marketing/knowledge/documents/vault/id-acceptance/download')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/knowledge/documents/vault/:id/ingest',route:'/marketing/knowledge/documents/vault/id-acceptance/ingest'});
  expect(permissionForMarketingRoute('POST','/marketing/knowledge/documents/vault/id-acceptance/ingest')).toBe('MANAGE_TENANT'); // +12 Build-24 X3; +11 Build-24 X4; +16 Build-24 X5; +16 Build-24 X6; +1 Close-out K8
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/collateral/:id/compliance',route:'/marketing/collateral/id-acceptance/compliance'});
  expect(permissionForMarketingRoute('GET','/marketing/collateral/id-acceptance/compliance')).toBe('READ_PORTFOLIO');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/collateral',route:'/marketing/collateral'});
  expect(permissionForMarketingRoute('GET','/marketing/collateral')).toBe('READ_PORTFOLIO');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/collateral',route:'/marketing/collateral'});
  expect(permissionForMarketingRoute('POST','/marketing/collateral')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/collateral/:id/preview',route:'/marketing/collateral/id-acceptance/preview'});
  expect(permissionForMarketingRoute('GET','/marketing/collateral/id-acceptance/preview')).toBe('READ_PORTFOLIO');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/collateral/:id/submit',route:'/marketing/collateral/id-acceptance/submit'});
  expect(permissionForMarketingRoute('POST','/marketing/collateral/id-acceptance/submit')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/collateral/:id/decide',route:'/marketing/collateral/id-acceptance/decide'});
  expect(permissionForMarketingRoute('POST','/marketing/collateral/id-acceptance/decide')).toBe('DECIDE_APPROVAL');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/ugc',route:'/marketing/ugc'});
  expect(permissionForMarketingRoute('GET','/marketing/ugc')).toBe('READ_PORTFOLIO');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/ugc',route:'/marketing/ugc'});
  expect(permissionForMarketingRoute('POST','/marketing/ugc')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/ugc/:id/grant',route:'/marketing/ugc/id-acceptance/grant'});
  expect(permissionForMarketingRoute('POST','/marketing/ugc/id-acceptance/grant')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/ugc/:id/decide',route:'/marketing/ugc/id-acceptance/decide'});
  expect(permissionForMarketingRoute('POST','/marketing/ugc/id-acceptance/decide')).toBe('DECIDE_APPROVAL');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/ugc/:id/withdraw',route:'/marketing/ugc/id-acceptance/withdraw'});
  expect(permissionForMarketingRoute('POST','/marketing/ugc/id-acceptance/withdraw')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/media/edit-proposals',route:'/marketing/media/edit-proposals'});
  expect(permissionForMarketingRoute('GET','/marketing/media/edit-proposals')).toBe('READ_PORTFOLIO');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/media/edit-proposals',route:'/marketing/media/edit-proposals'});
  expect(permissionForMarketingRoute('POST','/marketing/media/edit-proposals')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/admin/kits',route:'/marketing/admin/kits'});
  expect(permissionForMarketingRoute('GET','/marketing/admin/kits')).toBe('READ_TENANCY');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/admin/kits/preview',route:'/marketing/admin/kits/preview'});
  expect(permissionForMarketingRoute('POST','/marketing/admin/kits/preview')).toBe('READ_TENANCY');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/admin/fields',route:'/marketing/admin/fields'});
  expect(permissionForMarketingRoute('POST','/marketing/admin/fields')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/admin/forms/preview',route:'/marketing/admin/forms/preview'});
  expect(permissionForMarketingRoute('POST','/marketing/admin/forms/preview')).toBe('READ_TENANCY');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/admin/releases',route:'/marketing/admin/releases'});
  expect(permissionForMarketingRoute('POST','/marketing/admin/releases')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/admin/releases/:id/submit',route:'/marketing/admin/releases/id-acceptance/submit'});
  expect(permissionForMarketingRoute('POST','/marketing/admin/releases/id-acceptance/submit')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/admin/releases/:id/decide',route:'/marketing/admin/releases/id-acceptance/decide'});
  expect(permissionForMarketingRoute('POST','/marketing/admin/releases/id-acceptance/decide')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/admin/imports/preview',route:'/marketing/admin/imports/preview'});
  expect(permissionForMarketingRoute('POST','/marketing/admin/imports/preview')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/support',route:'/marketing/support'});
  expect(permissionForMarketingRoute('GET','/marketing/support')).toBe('READ_PORTFOLIO');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/support',route:'/marketing/support'});
  expect(permissionForMarketingRoute('POST','/marketing/support')).toBe('READ_PORTFOLIO');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/support/:id/action',route:'/marketing/support/id-acceptance/action'});
  expect(permissionForMarketingRoute('POST','/marketing/support/id-acceptance/action')).toBe('READ_PORTFOLIO');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/workforce',route:'/marketing/workforce'});
  expect(permissionForMarketingRoute('GET','/marketing/workforce')).toBe('READ_PORTFOLIO');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/workforce/profiles',route:'/marketing/workforce/profiles'});
  expect(permissionForMarketingRoute('POST','/marketing/workforce/profiles')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/workforce/profiles/:id/submit',route:'/marketing/workforce/profiles/id-acceptance/submit'});
  expect(permissionForMarketingRoute('POST','/marketing/workforce/profiles/id-acceptance/submit')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/workforce/profiles/:id/decide',route:'/marketing/workforce/profiles/id-acceptance/decide'});
  expect(permissionForMarketingRoute('POST','/marketing/workforce/profiles/id-acceptance/decide')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/workforce/profiles/:id/pause',route:'/marketing/workforce/profiles/id-acceptance/pause'});
  expect(permissionForMarketingRoute('POST','/marketing/workforce/profiles/id-acceptance/pause')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/workforce/examples',route:'/marketing/workforce/examples'});
  expect(permissionForMarketingRoute('POST','/marketing/workforce/examples')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/workforce/examples/:id/decide',route:'/marketing/workforce/examples/id-acceptance/decide'});
  expect(permissionForMarketingRoute('POST','/marketing/workforce/examples/id-acceptance/decide')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/workforce/threads',route:'/marketing/workforce/threads'});
  expect(permissionForMarketingRoute('POST','/marketing/workforce/threads')).toBe('READ_PORTFOLIO');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/workforce/threads/:id/messages',route:'/marketing/workforce/threads/id-acceptance/messages'});
  expect(permissionForMarketingRoute('POST','/marketing/workforce/threads/id-acceptance/messages')).toBe('READ_PORTFOLIO');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/workforce/messages/:id/confirm',route:'/marketing/workforce/messages/id-acceptance/confirm'});
  expect(permissionForMarketingRoute('POST','/marketing/workforce/messages/id-acceptance/confirm')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/workforce/performance',route:'/marketing/workforce/performance'});
  expect(permissionForMarketingRoute('GET','/marketing/workforce/performance')).toBe('READ_PORTFOLIO');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/workforce/runs/:id/cancel',route:'/marketing/workforce/runs/id-acceptance/cancel'});
  expect(permissionForMarketingRoute('POST','/marketing/workforce/runs/id-acceptance/cancel')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/knowledge/documents',route:'/marketing/knowledge/documents'});
  expect(permissionForMarketingRoute('GET','/marketing/knowledge/documents')).toBe('READ_AUDIT');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/knowledge/documents',route:'/marketing/knowledge/documents'});
  expect(permissionForMarketingRoute('POST','/marketing/knowledge/documents')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/knowledge/documents/:id/review',route:'/marketing/knowledge/documents/id-acceptance/review'});
  expect(permissionForMarketingRoute('POST','/marketing/knowledge/documents/id-acceptance/review')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/knowledge/documents/:id/revoke',route:'/marketing/knowledge/documents/id-acceptance/revoke'});
  expect(permissionForMarketingRoute('POST','/marketing/knowledge/documents/id-acceptance/revoke')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/connections',route:'/marketing/connections'});
  expect(permissionForMarketingRoute('GET','/marketing/connections')).toBe('READ_TENANCY');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/connections/:id/submit',route:'/marketing/connections/id-acceptance/submit'});
  expect(permissionForMarketingRoute('POST','/marketing/connections/id-acceptance/submit')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/connections/:id/decide',route:'/marketing/connections/id-acceptance/decide'});
  expect(permissionForMarketingRoute('POST','/marketing/connections/id-acceptance/decide')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/connections/:id/revoke',route:'/marketing/connections/id-acceptance/revoke'});
  expect(permissionForMarketingRoute('POST','/marketing/connections/id-acceptance/revoke')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/ai-providers',route:'/marketing/ai-providers'});
  expect(permissionForMarketingRoute('GET','/marketing/ai-providers')).toBe('READ_TENANCY');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/ai-providers/benchmark',route:'/marketing/ai-providers/benchmark'});
  expect(permissionForMarketingRoute('POST','/marketing/ai-providers/benchmark')).toBe('MANAGE_TENANT');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/leads',route:'/marketing/leads'});
  expect(permissionForMarketingRoute('GET','/marketing/leads')).toBe('READ_PORTFOLIO');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/leads',route:'/marketing/leads'});
  expect(permissionForMarketingRoute('POST','/marketing/leads')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/leads/:id/action',route:'/marketing/leads/id-acceptance/action'});
  expect(permissionForMarketingRoute('POST','/marketing/leads/id-acceptance/action')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/web',route:'/marketing/web'});
  expect(permissionForMarketingRoute('GET','/marketing/web')).toBe('READ_PORTFOLIO');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/web/snapshots',route:'/marketing/web/snapshots'});
  expect(permissionForMarketingRoute('POST','/marketing/web/snapshots')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/web/snapshots/:id/task',route:'/marketing/web/snapshots/id-acceptance/task'});
  expect(permissionForMarketingRoute('POST','/marketing/web/snapshots/id-acceptance/task')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/ads',route:'/marketing/ads'});
  expect(permissionForMarketingRoute('GET','/marketing/ads')).toBe('READ_PORTFOLIO');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/ads/proposals',route:'/marketing/ads/proposals'});
  expect(permissionForMarketingRoute('POST','/marketing/ads/proposals')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/ads/proposals/:id/decide',route:'/marketing/ads/proposals/id-acceptance/decide'});
  expect(permissionForMarketingRoute('POST','/marketing/ads/proposals/id-acceptance/decide')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/education/preview',route:'/marketing/education/preview'});
  expect(permissionForMarketingRoute('POST','/marketing/education/preview')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/work',route:'/marketing/work'});
  expect(permissionForMarketingRoute('GET','/marketing/work')).toBe('READ_PORTFOLIO');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/work/catalog',route:'/marketing/work/catalog'});
  expect(permissionForMarketingRoute('POST','/marketing/work/catalog')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/work/requests',route:'/marketing/work/requests'});
  expect(permissionForMarketingRoute('POST','/marketing/work/requests')).toBe('READ_PORTFOLIO');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/work/requests/:id/triage',route:'/marketing/work/requests/id-acceptance/triage'});
  expect(permissionForMarketingRoute('POST','/marketing/work/requests/id-acceptance/triage')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/work/tasks',route:'/marketing/work/tasks'});
  expect(permissionForMarketingRoute('POST','/marketing/work/tasks')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/work/tasks/:id/edit',route:'/marketing/work/tasks/id-acceptance/edit'});
  expect(permissionForMarketingRoute('POST','/marketing/work/tasks/id-acceptance/edit')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/work/tasks/:id/transition',route:'/marketing/work/tasks/id-acceptance/transition'});
  expect(permissionForMarketingRoute('POST','/marketing/work/tasks/id-acceptance/transition')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/work/tasks/:id/decide',route:'/marketing/work/tasks/id-acceptance/decide'});
  expect(permissionForMarketingRoute('POST','/marketing/work/tasks/id-acceptance/decide')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/work/capacity',route:'/marketing/work/capacity'});
  expect(permissionForMarketingRoute('POST','/marketing/work/capacity')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/work/weekly-plan',route:'/marketing/work/weekly-plan'});
  expect(permissionForMarketingRoute('GET','/marketing/work/weekly-plan')).toBe('READ_PORTFOLIO');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/plans',route:'/marketing/plans'});
  expect(permissionForMarketingRoute('GET','/marketing/plans')).toBe('READ_AUDIT');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/plans/lines',route:'/marketing/plans/lines'});
  expect(permissionForMarketingRoute('POST','/marketing/plans/lines')).toBe('MANAGE_OBJECTIVE');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/plans/lines/:id/submit',route:'/marketing/plans/lines/id-acceptance/submit'});
  expect(permissionForMarketingRoute('POST','/marketing/plans/lines/id-acceptance/submit')).toBe('MANAGE_OBJECTIVE');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/plans/lines/:id/decide',route:'/marketing/plans/lines/id-acceptance/decide'});
  expect(permissionForMarketingRoute('POST','/marketing/plans/lines/id-acceptance/decide')).toBe('MANAGE_OBJECTIVE');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/plans/purchases',route:'/marketing/plans/purchases'});
  expect(permissionForMarketingRoute('POST','/marketing/plans/purchases')).toBe('MANAGE_OBJECTIVE');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/plans/purchases/:id/quotes',route:'/marketing/plans/purchases/id-acceptance/quotes'});
  expect(permissionForMarketingRoute('POST','/marketing/plans/purchases/id-acceptance/quotes')).toBe('MANAGE_OBJECTIVE');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/plans/purchases/:id/submit',route:'/marketing/plans/purchases/id-acceptance/submit'});
  expect(permissionForMarketingRoute('POST','/marketing/plans/purchases/id-acceptance/submit')).toBe('MANAGE_OBJECTIVE');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/plans/purchases/:id/decide',route:'/marketing/plans/purchases/id-acceptance/decide'});
  expect(permissionForMarketingRoute('POST','/marketing/plans/purchases/id-acceptance/decide')).toBe('MANAGE_OBJECTIVE');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/plans/purchases/:id/po',route:'/marketing/plans/purchases/id-acceptance/po'});
  expect(permissionForMarketingRoute('POST','/marketing/plans/purchases/id-acceptance/po')).toBe('MANAGE_OBJECTIVE');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/plans/purchases/:id/delivery',route:'/marketing/plans/purchases/id-acceptance/delivery'});
  expect(permissionForMarketingRoute('POST','/marketing/plans/purchases/id-acceptance/delivery')).toBe('MANAGE_OBJECTIVE');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/plans/purchases/:id/invoice',route:'/marketing/plans/purchases/id-acceptance/invoice'});
  expect(permissionForMarketingRoute('POST','/marketing/plans/purchases/id-acceptance/invoice')).toBe('MANAGE_OBJECTIVE');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/goals',route:'/marketing/goals'});
  expect(permissionForMarketingRoute('GET','/marketing/goals')).toBe('READ_AUDIT');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/goals/kpis',route:'/marketing/goals/kpis'});
  expect(permissionForMarketingRoute('POST','/marketing/goals/kpis')).toBe('MANAGE_OBJECTIVE');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/goals/kpis/:id/observe',route:'/marketing/goals/kpis/id-acceptance/observe'});
  expect(permissionForMarketingRoute('POST','/marketing/goals/kpis/id-acceptance/observe')).toBe('MANAGE_OBJECTIVE');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/goals/kpis/:id/corrective',route:'/marketing/goals/kpis/id-acceptance/corrective'});
  expect(permissionForMarketingRoute('POST','/marketing/goals/kpis/id-acceptance/corrective')).toBe('MANAGE_OBJECTIVE');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/launches',route:'/marketing/launches'});
  expect(permissionForMarketingRoute('POST','/marketing/launches')).toBe('MANAGE_OBJECTIVE');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/launches/:id/submit',route:'/marketing/launches/id-acceptance/submit'});
  expect(permissionForMarketingRoute('POST','/marketing/launches/id-acceptance/submit')).toBe('MANAGE_OBJECTIVE');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/launches/:id/decide',route:'/marketing/launches/id-acceptance/decide'});
  expect(permissionForMarketingRoute('POST','/marketing/launches/id-acceptance/decide')).toBe('MANAGE_OBJECTIVE');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/plans/closeouts',route:'/marketing/plans/closeouts'});
  expect(permissionForMarketingRoute('POST','/marketing/plans/closeouts')).toBe('MANAGE_OBJECTIVE');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/plans/closeouts/:id/submit',route:'/marketing/plans/closeouts/id-acceptance/submit'});
  expect(permissionForMarketingRoute('POST','/marketing/plans/closeouts/id-acceptance/submit')).toBe('MANAGE_OBJECTIVE');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/plans/closeouts/:id/decide',route:'/marketing/plans/closeouts/id-acceptance/decide'});
  expect(permissionForMarketingRoute('POST','/marketing/plans/closeouts/id-acceptance/decide')).toBe('MANAGE_OBJECTIVE');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/events',route:'/marketing/events'});
  expect(permissionForMarketingRoute('GET','/marketing/events')).toBe('READ_PORTFOLIO');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/events',route:'/marketing/events'});
  expect(permissionForMarketingRoute('POST','/marketing/events')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/events/:id/schedule',route:'/marketing/events/id-acceptance/schedule'});
  expect(permissionForMarketingRoute('POST','/marketing/events/id-acceptance/schedule')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/events/:id/transition',route:'/marketing/events/id-acceptance/transition'});
  expect(permissionForMarketingRoute('POST','/marketing/events/id-acceptance/transition')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/events/:id/vendors',route:'/marketing/events/id-acceptance/vendors'});
  expect(permissionForMarketingRoute('POST','/marketing/events/id-acceptance/vendors')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/events/:id/registrations',route:'/marketing/events/id-acceptance/registrations'});
  expect(permissionForMarketingRoute('POST','/marketing/events/id-acceptance/registrations')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/events/:id/outcomes',route:'/marketing/events/id-acceptance/outcomes'});
  expect(permissionForMarketingRoute('POST','/marketing/events/id-acceptance/outcomes')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/events/vendors/:id/submit',route:'/marketing/events/vendors/id-acceptance/submit'});
  expect(permissionForMarketingRoute('POST','/marketing/events/vendors/id-acceptance/submit')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/events/vendors/:id/decide',route:'/marketing/events/vendors/id-acceptance/decide'});
  expect(permissionForMarketingRoute('POST','/marketing/events/vendors/id-acceptance/decide')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/events/registrations/:id/action',route:'/marketing/events/registrations/id-acceptance/action'});
  expect(permissionForMarketingRoute('POST','/marketing/events/registrations/id-acceptance/action')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/field',route:'/marketing/field'});
  expect(permissionForMarketingRoute('GET','/marketing/field')).toBe('READ_PORTFOLIO');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/field/placements',route:'/marketing/field/placements'});
  expect(permissionForMarketingRoute('POST','/marketing/field/placements')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/field/stock',route:'/marketing/field/stock'});
  expect(permissionForMarketingRoute('POST','/marketing/field/stock')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/field/trade',route:'/marketing/field/trade'});
  expect(permissionForMarketingRoute('POST','/marketing/field/trade')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/field/placements/:id/evidence',route:'/marketing/field/placements/id-acceptance/evidence'});
  expect(permissionForMarketingRoute('POST','/marketing/field/placements/id-acceptance/evidence')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/field/stock/:id/move',route:'/marketing/field/stock/id-acceptance/move'});
  expect(permissionForMarketingRoute('POST','/marketing/field/stock/id-acceptance/move')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/field/stock/:id/recall',route:'/marketing/field/stock/id-acceptance/recall'});
  expect(permissionForMarketingRoute('POST','/marketing/field/stock/id-acceptance/recall')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/field/recalls/:id/acknowledge',route:'/marketing/field/recalls/id-acceptance/acknowledge'});
  expect(permissionForMarketingRoute('POST','/marketing/field/recalls/id-acceptance/acknowledge')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/engagements',route:'/marketing/engagements'});
  expect(permissionForMarketingRoute('GET','/marketing/engagements')).toBe('READ_PORTFOLIO');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/engagements',route:'/marketing/engagements'});
  expect(permissionForMarketingRoute('POST','/marketing/engagements')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/engagements/:id/submit',route:'/marketing/engagements/id-acceptance/submit'});
  expect(permissionForMarketingRoute('POST','/marketing/engagements/id-acceptance/submit')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/engagements/:id/decide',route:'/marketing/engagements/id-acceptance/decide'});
  expect(permissionForMarketingRoute('POST','/marketing/engagements/id-acceptance/decide')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/engagements/:id/contract',route:'/marketing/engagements/id-acceptance/contract'});
  expect(permissionForMarketingRoute('POST','/marketing/engagements/id-acceptance/contract')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/engagements/:id/delivery',route:'/marketing/engagements/id-acceptance/delivery'});
  expect(permissionForMarketingRoute('POST','/marketing/engagements/id-acceptance/delivery')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/engagements/disclosure',route:'/marketing/engagements/disclosure'});
  expect(permissionForMarketingRoute('POST','/marketing/engagements/disclosure')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/creators',route:'/marketing/creators'});
  expect(permissionForMarketingRoute('POST','/marketing/creators')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/creators/:id/submit',route:'/marketing/creators/id-acceptance/submit'});
  expect(permissionForMarketingRoute('POST','/marketing/creators/id-acceptance/submit')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/creators/:id/decide',route:'/marketing/creators/id-acceptance/decide'});
  expect(permissionForMarketingRoute('POST','/marketing/creators/id-acceptance/decide')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/creators/:id/content',route:'/marketing/creators/id-acceptance/content'});
  expect(permissionForMarketingRoute('POST','/marketing/creators/id-acceptance/content')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/internal-comms',route:'/marketing/internal-comms'});
  expect(permissionForMarketingRoute('POST','/marketing/internal-comms')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/internal-comms/:id/submit',route:'/marketing/internal-comms/id-acceptance/submit'});
  expect(permissionForMarketingRoute('POST','/marketing/internal-comms/id-acceptance/submit')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/internal-comms/:id/decide',route:'/marketing/internal-comms/id-acceptance/decide'});
  expect(permissionForMarketingRoute('POST','/marketing/internal-comms/id-acceptance/decide')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/internal-comms/:id/feedback',route:'/marketing/internal-comms/id-acceptance/feedback'});
  expect(permissionForMarketingRoute('POST','/marketing/internal-comms/id-acceptance/feedback')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/field/cofund',route:'/marketing/field/cofund'});
  expect(permissionForMarketingRoute('POST','/marketing/field/cofund')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/field/cofund/:id/submit',route:'/marketing/field/cofund/id-acceptance/submit'});
  expect(permissionForMarketingRoute('POST','/marketing/field/cofund/id-acceptance/submit')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/field/cofund/:id/decide',route:'/marketing/field/cofund/id-acceptance/decide'});
  expect(permissionForMarketingRoute('POST','/marketing/field/cofund/id-acceptance/decide')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/field/cofund/:id/settlement',route:'/marketing/field/cofund/id-acceptance/settlement'});
  expect(permissionForMarketingRoute('POST','/marketing/field/cofund/id-acceptance/settlement')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/field/cofund/:id/dispute',route:'/marketing/field/cofund/id-acceptance/dispute'});
  expect(permissionForMarketingRoute('POST','/marketing/field/cofund/id-acceptance/dispute')).toBe('MANAGE_CAMPAIGN');
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/brain/wiring',route:'/marketing/brain/wiring'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/company/context',route:'/marketing/company/context'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/company/context',route:'/marketing/company/context'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/company/context/:id/submit',route:'/marketing/company/context/id-acceptance/submit'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/company/context/:id/decide',route:'/marketing/company/context/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/brand-voice',route:'/marketing/brand-voice'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/brand-voice',route:'/marketing/brand-voice'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/brand-voice/:id/submit',route:'/marketing/brand-voice/id-acceptance/submit'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/brand-voice/:id/decide',route:'/marketing/brand-voice/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/brand-voice/score',route:'/marketing/brand-voice/score'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/brand-voice/foundation',route:'/marketing/brand-voice/foundation'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/compliance/rulebooks',route:'/marketing/compliance/rulebooks'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/compliance/rulebooks/starters',route:'/marketing/compliance/rulebooks/starters'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/compliance/rulebook',route:'/marketing/compliance/rulebook'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/compliance/rulebooks',route:'/marketing/compliance/rulebooks'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/compliance/rulebooks/:id/submit',route:'/marketing/compliance/rulebooks/id-acceptance/submit'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/compliance/rulebooks/:id/decide',route:'/marketing/compliance/rulebooks/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/compliance/claims',route:'/marketing/compliance/claims'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/compliance/claims',route:'/marketing/compliance/claims'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/compliance/claims/:id/retire',route:'/marketing/compliance/claims/id-acceptance/retire'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/compliance/check',route:'/marketing/compliance/check'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/compliance/materials',route:'/marketing/compliance/materials'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/compliance/materials',route:'/marketing/compliance/materials'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/compliance/materials/:id/submit',route:'/marketing/compliance/materials/id-acceptance/submit'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/compliance/materials/:id/decide',route:'/marketing/compliance/materials/id-acceptance/decide'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/compliance/materials/:id/withdraw',route:'/marketing/compliance/materials/id-acceptance/withdraw'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/compliance/sweep',route:'/marketing/compliance/sweep'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/trends',route:'/marketing/trends'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/trends/observations',route:'/marketing/trends/observations'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/trends/fast-lane',route:'/marketing/trends/fast-lane'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/competitors',route:'/marketing/competitors'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/quality/cases',route:'/marketing/quality/cases'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/quality/cases',route:'/marketing/quality/cases'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/quality/cases/:id/transition',route:'/marketing/quality/cases/id-acceptance/transition'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/quality/safety-intake',route:'/marketing/quality/safety-intake'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/quality/data-checks',route:'/marketing/quality/data-checks'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/architecture/series/:id',route:'/marketing/architecture/series/id-acceptance'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/architecture/series/:id/cancel',route:'/marketing/architecture/series/id-acceptance/cancel'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/dashboards/executive',route:'/marketing/dashboards/executive'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/dashboards/campaigns',route:'/marketing/dashboards/campaigns'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/dashboards/approvals',route:'/marketing/dashboards/approvals'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/dashboards/workload',route:'/marketing/dashboards/workload'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/dashboards/ai-usage',route:'/marketing/dashboards/ai-usage'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/dashboards/layouts',route:'/marketing/dashboards/layouts'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/dashboards/layouts',route:'/marketing/dashboards/layouts'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/dashboards/layouts/shared',route:'/marketing/dashboards/layouts/shared'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/admin/settings',route:'/marketing/admin/settings'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/admin/settings/update',route:'/marketing/admin/settings/update'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/admin/settings/schema',route:'/marketing/admin/settings/schema'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/admin/settings/claims-review',route:'/marketing/admin/settings/claims-review'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/admin/integrations-overview',route:'/marketing/admin/integrations-overview'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/admin/audit',route:'/marketing/admin/audit'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/admin/audit/export',route:'/marketing/admin/audit/export'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/me/permissions',route:'/marketing/me/permissions'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/admin/users',route:'/marketing/admin/users'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/admin/users/invite',route:'/marketing/admin/users/invite'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/admin/users/:id/role',route:'/marketing/admin/users/id-acceptance/role'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/admin/users/:id/disable',route:'/marketing/admin/users/id-acceptance/disable'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/admin/users/:id/enable',route:'/marketing/admin/users/id-acceptance/enable'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/admin/roles',route:'/marketing/admin/roles'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/admin/roles',route:'/marketing/admin/roles'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/admin/roles/:id/update',route:'/marketing/admin/roles/id-acceptance/update'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/admin/roles/:id/disable',route:'/marketing/admin/roles/id-acceptance/disable'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/admin/rules',route:'/marketing/admin/rules'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/admin/rules',route:'/marketing/admin/rules'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/admin/rules/:id/update',route:'/marketing/admin/rules/id-acceptance/update'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/ai/status',route:'/marketing/ai/status'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/brief/daily',route:'/marketing/brief/daily'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/drafts',route:'/marketing/drafts'});
  expect(endpoints).toContainEqual({method:'GET',pattern:'/marketing/drafts/:id',route:'/marketing/drafts/id-acceptance'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/drafts/generate',route:'/marketing/drafts/generate'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/drafts/:id/revise',route:'/marketing/drafts/id-acceptance/revise'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/drafts/:id/archive',route:'/marketing/drafts/id-acceptance/archive'});
  expect(endpoints).toContainEqual({method:'POST',pattern:'/marketing/calendar/plan-proposals',route:'/marketing/calendar/plan-proposals'});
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
   if(["/marketing/me","/marketing/me/permissions","/marketing/sessions","/marketing/sessions/revoke"].includes(e.route)){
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
