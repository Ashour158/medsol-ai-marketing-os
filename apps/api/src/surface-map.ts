// Part XVII (XVII.1): every HTTP route belongs to exactly one Workbench surface, or to Core administration.
//
// The table below is read from the real route inventory: apps/api/src/main.ts plus apps/api/src/controllers/*.controller.ts,
// the same extraction apps/api/src/r3u-route-authorization-matrix.test.ts uses. A route that matches no rule returns
// null and the test fails naming it, so a new route cannot land without someone deciding which surface owns it.
//
// The customer prefix is assigned ahead of its routes: Part XVII XVII.2 (E51) is required by the R7 release gate and
// lands as its own tranche, and assigning it here keeps this table honest whichever of the two merges first.
//
// This is an assignment, not a governance decision: the test enforces that every route has exactly one surface, not
// that the choice is right. A later review can move a prefix without breaking anything.
export type RouteSurface='PLAN'|'PRODUCE'|'APPROVE'|'SHIP'|'PROVE'|'CORE_ADMIN';

/** Longest prefix wins. Order in this list does not matter; the lookup sorts by length. */
const PREFIX_RULES:readonly (readonly [string,RouteSurface])[]=[
 // Plan: decide what to do and what it costs.
 ['/marketing/plans','PLAN'],['/marketing/annual-plan','PLAN'],['/marketing/campaigns','PLAN'],
 // Lane C: the launch loop hand-off read sits with the campaign it describes.
 ['/marketing/launch-spine','PLAN'],['/marketing/objectives','PLAN'],['/marketing/goals','PLAN'],
 ['/marketing/kpis','PLAN'],['/marketing/audience','PLAN'],['/marketing/calendar','PLAN'],['/marketing/media','PLAN'],
 ['/marketing/trends','PLAN'],['/marketing/competitors','PLAN'],['/marketing/products','PLAN'],['/marketing/company','PLAN'],
 ['/marketing/brand','PLAN'],['/marketing/brand-voice','PLAN'],['/marketing/brief','PLAN'],['/marketing/copilot','PLAN'],
 ['/marketing/market-intelligence','PLAN'],['/marketing/readiness','PLAN'],['/marketing/journeys','PLAN'],['/marketing/blueprints','PLAN'],
 // Produce: turn a brief into approved-shape assets.
 ['/marketing/drafts','PRODUCE'],['/marketing/copy-variants','PRODUCE'],['/marketing/assets','PRODUCE'],['/marketing/studio','PRODUCE'],
 ['/marketing/motion','PRODUCE'],['/marketing/repurposing','PRODUCE'],['/marketing/collateral','PRODUCE'],['/marketing/templates','PRODUCE'],
 ['/marketing/renders','PRODUCE'],['/marketing/localization','PRODUCE'],['/marketing/ugc','PRODUCE'],['/marketing/creators','PRODUCE'],
 ['/marketing/content','PRODUCE'],['/marketing/creative','PRODUCE'],['/marketing/dam','PRODUCE'],
 // Approve: get the right human to say yes.
 ['/marketing/approvals','APPROVE'],['/marketing/compliance','APPROVE'],['/marketing/quality','APPROVE'],
 // E09/E20: a source becomes authoritative only through an independent verifier's yes.
 ['/marketing/source-authority','APPROVE'],
 // Ship: get it out and know it went.
 ['/marketing/publications','SHIP'],['/marketing/social','SHIP'],['/marketing/email','SHIP'],['/marketing/integrations','SHIP'],
 ['/marketing/connections','SHIP'],['/marketing/workflows','SHIP'],['/marketing/automation','SHIP'],['/marketing/ads','SHIP'],
 ['/marketing/leads','SHIP'],['/marketing/web','SHIP'],['/marketing/loyalty','SHIP'],['/marketing/events','SHIP'],
 ['/marketing/field','SHIP'],['/marketing/engagements','SHIP'],['/marketing/earned-media','SHIP'],['/marketing/internal-comms','SHIP'],
 ['/marketing/education','SHIP'],['/marketing/support','SHIP'],['/marketing/work','SHIP'],['/marketing/launches','SHIP'],
 ['/marketing/notifications','SHIP'],['/public/links','SHIP'],['/webhooks/email','SHIP'],
 // Prove: show what it earned and what to change.
 ['/marketing/performance','PROVE'],['/marketing/reports','PROVE'],['/marketing/dashboards','PROVE'],['/marketing/learning','PROVE'],
 ['/marketing/growth','PROVE'],['/marketing/overview','PROVE'],['/marketing/cmo','PROVE'],
 // Core administration: platform machinery, tenancy, governance and the register auditors read.
 ['/marketing/admin','CORE_ADMIN'],['/marketing/architecture','CORE_ADMIN'],['/marketing/tenancy','CORE_ADMIN'],['/marketing/agents','CORE_ADMIN'],
 ['/marketing/workforce','CORE_ADMIN'],['/marketing/brain','CORE_ADMIN'],['/marketing/tools','CORE_ADMIN'],['/marketing/ai-providers','CORE_ADMIN'],
 ['/marketing/workspace','CORE_ADMIN'],['/marketing/me','CORE_ADMIN'],['/marketing/sessions','CORE_ADMIN'],['/marketing/custom-fields','CORE_ADMIN'],
 ['/marketing/operations','CORE_ADMIN'],['/marketing/command-center','CORE_ADMIN'],['/marketing/production','CORE_ADMIN'],['/marketing/ai','CORE_ADMIN'],['/marketing/requests','SHIP'],['/marketing/knowledge','CORE_ADMIN'],['/marketing/quality-gates','CORE_ADMIN'],['/marketing/customer','PLAN'],['/marketing/rule-packs','APPROVE'],
 ['/health','CORE_ADMIN'],['/readyz','CORE_ADMIN'],
];

/** Exact method-and-pattern exceptions, for a route whose prefix would put it on the wrong surface. */
export const ROUTE_SURFACE_OVERRIDES:Readonly<Record<string,RouteSurface>>={
 // The approval inbox reads its own workflow requests: the prefix is already APPROVE, kept explicit because it is the
 // one route the Part XVI hub contract moved out of the workspace hub.
 'GET /marketing/approvals/my-workflow-requests':'APPROVE',
 // Knowledge conflicts are a governance decision, not a knowledge read.
 'GET /marketing/knowledge/conflicts':'APPROVE',
};

const SORTED=[...PREFIX_RULES].sort((a,b)=>b[0].length-a[0].length);

/** The surface a route belongs to, or null when no rule matches. The test fails on null. */
export function surfaceForRoute(method:'GET'|'POST',pattern:string):RouteSurface|null{
 const override=ROUTE_SURFACE_OVERRIDES[method+' '+pattern];
 if(override)return override;
 const path=pattern.split('?')[0]!;
 const rule=SORTED.find(([prefix])=>path===prefix||path.startsWith(prefix+'/'));
 return rule?rule[1]:null;
}
