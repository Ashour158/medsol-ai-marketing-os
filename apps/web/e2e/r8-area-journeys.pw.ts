import {workspaceDestinations} from "./fixtures/workspace-destinations";
import {test,expect,type Page,type APIRequestContext} from '@playwright/test';
import {seal,SESSION_COOKIE} from '../src/lib/marketing-auth';
import {JOURNEY_STAGES,type JourneyId} from '../src/lib/workspace-journey';

/**
 * Part XV R8 release gate: one browser journey per workspace area (Home & company, Brand, Marketing management,
 * Offline, Online, Studios) on the K5 real stack: Chromium -> TLS Next (production build) -> encrypted-cookie BFF ->
 * compiled Nest -> NON-BYPASSRLS PostgreSQL, signed by the disposable loopback JWKS. Each journey opens every tab of its
 * area that the menu shows, then runs the area's key reads and writes. No real provider or external effect is reached.
 */
const frontend='https://127.0.0.1:3443',api='http://127.0.0.1:3210',issuer='http://127.0.0.1:3216',org='r3y-tenant-a';

async function signIn(page:Page,request:APIRequestContext){
 const issued=await request.post(issuer+'/__issue?persona=admin');
 expect(issued.status()).toBe(200);
 const jwt=String((await issued.json()).token),expiresAt=Date.now()+9*60_000;
 const created=await request.post(api+'/marketing/sessions',{headers:{authorization:'Bearer '+jwt,'x-organization-id':org},data:{expiresAt}});
 expect(created.status(),await created.text()).toBe(201);
 const {sessionId}=await created.json();
 const cookie=await seal({accessToken:jwt,organizationId:org,sessionId,expiresAt},540);
 await page.context().clearCookies();
 await page.context().addCookies([{name:SESSION_COOKIE,value:cookie,url:frontend,httpOnly:true,secure:true,sameSite:'Lax'}]);
}
function watch(page:Page){
 const problems:string[]=[];
 page.on('response',r=>{if(r.url().includes('/api/')&&r.status()>=500)problems.push(r.status()+' '+r.request().method()+' '+new URL(r.url()).pathname);});
 page.on('pageerror',e=>problems.push('pageerror '+e.message));
 return problems;
}
async function bff(page:Page,path:string,body?:unknown):Promise<{status:number;result:any}>{
 return page.evaluate(async ({path,body,hasBody})=>{
  const r=await fetch('/api/marketing/'+path,{method:hasBody?'POST':'GET',credentials:'same-origin',
   ...(hasBody?{headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
  const raw=await r.text();let result:unknown;try{result=JSON.parse(raw)}catch{result={text:raw}}
  return{status:r.status,result};
 },{path,body,hasBody:body!==undefined});
}
const ok=(r:{status:number;result:unknown})=>{expect(r.status,JSON.stringify(r.result)).toBeGreaterThanOrEqual(200);expect(r.status,JSON.stringify(r.result)).toBeLessThan(300);};

/** Opens every tab of one area through the menu; returns the tab ids visited. */
async function walkArea(page:Page,area:JourneyId){
 const stage=JOURNEY_STAGES.find(s=>s.id===area)!;
 await page.goto('/app/home');
 const nav=page.getByRole('navigation',{name:'Workspaces'});
 await expect(nav.getByText(area==='setup'?'My work':stage.label,{exact:true}).first()).toBeVisible();
 const paths=await workspaceDestinations(page);
 const visited:string[]=[];
 for(const id of stage.tabIds){
  if(!paths.includes('/app/'+id))continue;
  await page.goto('/app/'+id);
  await expect(page.locator('h1').first()).toBeVisible();
  await expect(page.locator('section[role=alert]').filter({hasText:"You don't have access"})).toHaveCount(0);
  visited.push(id);
 }
 expect(visited.length,'tabs shown for '+stage.label).toBeGreaterThan(0);
 await test.info().attach(stage.label+' tabs',{body:visited.join(', '),contentType:'text/plain'});
 return visited;
}

test.describe.configure({mode:'serial'});

test('R8-1 Home & company: daily brief, inbox and the attribution rule in settings',async({page,request})=>{
 const problems=watch(page);await signIn(page,request);
 await walkArea(page,'setup');
 const brief=await bff(page,'brief/daily');expect(brief.status).toBe(200);expect(brief.result.aiGenerated).toBe(false);
 const unread=await bff(page,'notifications/unread-count');expect(unread.status).toBe(200);
 const before=await bff(page,'admin/settings?scope=ORGANIZATION');expect(before.status).toBe(200);
 const saved=await bff(page,'admin/settings/update',{scope:'ORGANIZATION',ref:'',patch:{'growth.attributionModel':'LINEAR','growth.attributionWindowDays':60},expectedVersion:before.result.version});
 ok(saved);
 const bad=await bff(page,'admin/settings/update',{scope:'ORGANIZATION',ref:'',patch:{'growth.attributionModel':'MAGIC'},expectedVersion:saved.result.version});
 expect(bad.status).toBe(400);
 expect(problems,'server errors or page crashes').toEqual([]);
});

test('R8-2 Brand management: voice, claims, rulebooks and knowledge',async({page,request})=>{
 const problems=watch(page);await signIn(page,request);
 await walkArea(page,'brand');
 for(const path of ['brand-voice','compliance/claims','compliance/rulebooks','knowledge/documents','templates'])
  expect((await bff(page,path)).status,path).toBe(200);
 expect(problems,'server errors or page crashes').toEqual([]);
});

test('R8-3 Marketing management: CMO dashboard, revenue under the chosen attribution rule and the CMO summary report',async({page,request})=>{
 const problems=watch(page);await signIn(page,request);
 await walkArea(page,'marketing');
 const cmo=await bff(page,'dashboards/cmo');expect(cmo.status).toBe(200);
 expect(cmo.result.externalEffectsAuthorized).toBe(false);expect(cmo.result.aiQuality).toBeTruthy();
 const revenue=await bff(page,'growth/revenue-brief');expect(revenue.status).toBe(200);
 expect(revenue.result.attribution).toMatchObject({model:'LINEAR',windowDays:60});
 const catalog=await bff(page,'reports');expect(catalog.status).toBe(200);
 expect(catalog.result.reports.map((r:any)=>r.id)).toContain('cmo-summary');
 const today=new Date().toISOString().slice(0,10),from=new Date(Date.now()-29*86400000).toISOString().slice(0,10);
 const report=await bff(page,'reports/cmo-summary?from='+from+'&to='+today);expect(report.status).toBe(200);
 expect(report.result.rows.some((r:any)=>r.area==='Approvals')).toBe(true);
 const schedule=await bff(page,'reports/schedules',{reportId:'cmo-summary',cadence:'WEEKLY',params:{}});ok(schedule);
 const off=await bff(page,'reports/schedules/'+schedule.result.id+'/disable',{});ok(off);
 expect(problems,'server errors or page crashes').toEqual([]);
});

test('R8-4 Offline management: events, field, vendors and printed materials',async({page,request})=>{
 const problems=watch(page);await signIn(page,request);
 await walkArea(page,'offline');
 for(const path of ['events','field','collateral'])expect((await bff(page,path)).status,path).toBe(200);
 // Professional engagements exist only for regulated industry packs; the test tenant has none, so the server refuses.
 const engagements=await bff(page,'engagements');
 if(engagements.status!==200){expect(engagements.status).toBe(403);expect(JSON.stringify(engagements.result)).toContain('regulated industry pack');}
 expect(problems,'server errors or page crashes').toEqual([]);
});

test('R8-5 Online management: leads, ads and growth, all simulated or read-only',async({page,request})=>{
 const problems=watch(page);await signIn(page,request);
 await walkArea(page,'online');
 for(const path of ['leads','ads','growth/links','growth/leads'])expect((await bff(page,path)).status,path).toBe(200);
 expect(problems,'server errors or page crashes').toEqual([]);
});

test('R8-6 Studios: a governed template draft, co-pilot status and the motion studio',async({page,request})=>{
 const problems=watch(page);await signIn(page,request);
 await walkArea(page,'studios');
 const draft=await bff(page,'drafts/generate',{kind:'SOCIAL_POST',channel:'LINKEDIN',brief:'Invite clinics to book a product demo.'});
 ok(draft);expect(draft.result.published).toBe(false);
 const copilot=await bff(page,'copilot/status');expect(copilot.status).toBe(200);expect(copilot.result.externalEffectsAuthorized).toBe(false);
 expect((await bff(page,'motion')).status).toBe(200);
 expect(problems,'server errors or page crashes').toEqual([]);
});
