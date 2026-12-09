import {workspaceDestinations} from "./fixtures/workspace-destinations";
import {test,expect,type Page} from '@playwright/test';
import {api,issuer,org,signIn} from './fixtures/k5-signed-session';

/**
 * K5 Day-4 launch acceptance on the integrated build (K1–K4 + C1–C3):
 * Chromium -> TLS Next (production build) -> encrypted-cookie BFF -> compiled Nest
 * -> NON-BYPASSRLS PostgreSQL. Identities are signed by the disposable loopback JWKS
 * from R3-Y; no real Entra, AI provider or external effect is contacted.
 */
test.beforeEach(async({request})=>{
 const response=await request.get('https://127.0.0.1:3443/api/health');
 expect(response.headers()['content-security-policy']).toContain("default-src 'self'");
});

/** Records every server error and page crash so a journey fails with the evidence. */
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
async function openTab(page:Page,id:string,heading:RegExp){
 await page.goto('/app/'+id);
 await expect(page.getByRole('heading',{name:heading}).first()).toBeVisible();
 // Optional review screenshots for the acceptance report (off in CI).
 if(process.env.K5_SCREENSHOT_DIR){await page.waitForLoadState('networkidle');await page.screenshot({path:process.env.K5_SCREENSHOT_DIR+'/'+test.info().title.slice(0,4)+'-'+id+'.png',fullPage:true});}
}

test.describe.configure({mode:'serial'});

test('K5-1 admin: navigation, dashboards, settings with version conflict, audit trail and export',async({page,request})=>{
 const problems=watch(page);
 await signIn(page,request,'admin');
 await openTab(page,'home',/Home/);
 const nav=page.getByRole('navigation',{name:'Workspaces'});
 await expect(nav.getByRole('link',{name:'Settings',exact:true})).toBeVisible();
 await expect(nav.getByRole('link')).toHaveText(['Home','Settings','Plan','Create','Review','Publish','Insights','Knowledge']);
 await nav.getByRole('link',{name:'Settings',exact:true}).click();
 const settings=page.getByRole('navigation',{name:'Settings sections'});
 for(const label of ['Company setup','Audit trail','Users & roles','Approval rules','Integrations','Rules and schedules'])
  await expect(settings.getByRole('tab',{name:label,exact:true})).toBeVisible();
 await settings.getByRole('tab',{name:'Rules and schedules',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Rules and schedules',exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'Approval routing',exact:true})).toHaveAttribute('href','/app/settings?section=rules');
 await settings.getByRole('tab',{name:'Company setup',exact:true}).click();
 await page.getByRole('button',{name:'Pin section',exact:true}).click();
 await expect(page.getByRole('button',{name:'Unpin section',exact:true})).toHaveAttribute('aria-pressed','true');
 await openTab(page,'home',/Home/);
 const pins=page.getByRole('navigation',{name:'Pinned sections'});
 await expect(pins.getByRole('link',{name:'Company setup'})).toHaveAttribute('href','/app/settings?section=company');
 await expect(page.getByRole('list',{name:'Work queues'}).getByRole('link')).toHaveCount(3);
 const campaignJourney=page.getByRole('region',{name:'Campaign journey'});
 await expect(campaignJourney.getByRole('progressbar',{name:'Stages complete'})).toBeVisible();
 await expect(campaignJourney.getByRole('listitem')).toHaveCount(6);
 await expect(campaignJourney.getByRole('link',{name:'Review',exact:true})).toHaveAttribute('href','/app/review?section=approvals');
 await pins.getByRole('link',{name:'Company setup'}).click();
 await page.getByRole('button',{name:'Unpin section',exact:true}).click();
 await expect(page.getByRole('button',{name:'Pin section',exact:true})).toHaveAttribute('aria-pressed','false');
 await openTab(page,'dashboards',/^Dashboards$/);
 const exec=await bff(page,'dashboards/executive');
 expect(exec.status,JSON.stringify(exec.result)).toBe(200);
 expect(exec.result.organizationId).toBe(org);
 const layouts=await bff(page,'dashboards/layouts');
 expect(layouts.status).toBe(200);
 await openTab(page,'settings',/Settings center/);
 const workspaceOrder=page.getByRole('group',{name:'Company workspace order'});
 await workspaceOrder.getByRole('button',{name:'Move up Plan'}).click();
 const saveSettings=page.getByRole('button',{name:'Save changes',exact:true});
 await saveSettings.click();
 await expect(nav.getByRole('link').first()).toHaveText('Plan');
 await workspaceOrder.getByRole('button',{name:'Use role defaults'}).click();
 await saveSettings.click();
 await expect(nav.getByRole('link').first()).toHaveText('Home');
 await expect(page.getByRole('heading',{name:'Required claims review'})).toBeVisible();
 await expect(page.getByText('standard',{exact:true})).toBeVisible();
 await test.info().attach('Claims review settings',{body:await page.locator('.alpha-content').screenshot(),contentType:'image/png'});
 const before=await bff(page,'admin/settings?scope=ORGANIZATION');
 expect(before.status).toBe(200);
 const v=before.result.version as number;
 const saved=await bff(page,'admin/settings/update',{scope:'ORGANIZATION',ref:'',patch:{'org.displayName':'K5 acceptance '+Date.now()},expectedVersion:v});
 ok(saved);
 expect(saved.result.version).toBe(v+1);
 const stale=await bff(page,'admin/settings/update',{scope:'ORGANIZATION',ref:'',patch:{'org.displayName':'stale write'},expectedVersion:v});
 expect(stale.status).toBe(409);
 const secret=await bff(page,'admin/settings/update',{scope:'ORGANIZATION',ref:'',patch:{'org.displayName':'sk-proj-abcdefghijklmnop'},expectedVersion:v+1});
 expect(secret.status).toBe(400);
 await openTab(page,'audit',/Audit activity/);
 const audit=await bff(page,'admin/audit');
 expect(audit.status).toBe(200);
 expect(audit.result.records.some((r:any)=>r.action==='SETTINGS_UPDATED')).toBe(true);
 const csv=await bff(page,'admin/audit/export');
 expect(csv.status).toBe(200);
 expect(csv.result.contentType).toBe('text/csv');
 await openTab(page,'users',/Users|users/);
 const users=await bff(page,'admin/users');
 expect(users.status).toBe(200);
 await openTab(page,'integrations',/Integrations|integration/i);
 const integrations=await bff(page,'admin/integrations-overview');
 expect(integrations.status).toBe(200);
 expect(integrations.result.externalEffectsAuthorized).toBe(false);
 expect(problems,'server errors or page crashes').toEqual([]);
});

test('K5-2 manager journey: calendar ICS, governed template draft, brief, inbox and report',async({page,request})=>{
 const problems=watch(page);
 await signIn(page,request,'admin');
 await openTab(page,'calendar',/Marketing moments|Calendar|calendar/i);
 const ics=await bff(page,'calendar/observances/ics?from=2027-01-01&to=2027-03-31&countries=EG');
 expect(ics.status).toBe(200);
 expect(String(ics.result.ics)).toContain('BEGIN:VCALENDAR');
 const draft=await bff(page,'drafts/generate',{kind:'SOCIAL_POST',channel:'LINKEDIN',brief:'Announce our new online appointment booking for clinics.'});
 ok(draft);
 expect(draft.result.source).toBe('TEMPLATE');
 expect(draft.result.published).toBe(false);
 const brief=await bff(page,'brief/daily');
 expect(brief.status).toBe(200);
 expect(brief.result.aiGenerated).toBe(false);
 await openTab(page,'content',/Content/);
 await openTab(page,'inbox',/Inbox|Notifications/);
 const unread=await bff(page,'notifications/unread-count');
 expect(unread.status).toBe(200);
 expect(Number.isInteger(unread.result.unreadCount)).toBe(true);
 await openTab(page,'reports',/Reports/);
 const catalog=await bff(page,'reports');
 expect(catalog.status).toBe(200);
 expect(problems,'server errors or page crashes').toEqual([]);
});

test('K5-3 viewer: admin workspaces hidden and refused server-side; own profile settings allowed',async({page,request})=>{
 const problems=watch(page);
 await signIn(page,request,'viewer');
 await openTab(page,'home',/Home/);
 await expect(page.getByRole('heading',{name:'Marketing overview',exact:true})).toBeVisible();
 const nav=page.getByRole('navigation',{name:'Workspaces'});
 for(const label of ['Users & roles','Audit trail','Approval rules'])
  await expect(nav.getByRole('link',{name:new RegExp('^'+label)})).toHaveCount(0);
 await page.goto('/app/settings?panel=company');
 await expect(page.getByText('You can view the setup.',{exact:false})).toBeVisible();
 await expect(page.getByRole('button',{name:'Save draft',exact:true})).toHaveCount(0);
 await page.goto('/app/settings?panel=rules');
 await expect(page.locator('section[role=alert]')).toContainText("You don't have access");
 const org=await bff(page,'admin/settings/update',{scope:'ORGANIZATION',ref:'',patch:{'org.displayName':'viewer takeover'},expectedVersion:1});
 expect(org.status).toBe(403);
 expect((await bff(page,'admin/audit')).status).toBe(403);
 expect((await bff(page,'admin/users')).status).toBe(403);
 expect((await bff(page,'drafts/generate',{kind:'SOCIAL_POST',channel:'X',brief:'Viewer must not be able to draft this.'})).status).toBe(403);
 const mine=await bff(page,'admin/settings?scope=USER');
 expect(mine.status,JSON.stringify(mine.result)).toBe(200);
 const own=await bff(page,'admin/settings/update',{scope:'USER',ref:'',patch:{'user.locale':'ar'},expectedVersion:mine.result.version});
 ok(own);
 const other=await bff(page,'admin/settings/update',{scope:'USER',ref:'r3y-stage-admin',patch:{'user.locale':'ar'},expectedVersion:0});
 expect(other.status).toBe(403);
 expect(problems,'server errors or page crashes').toEqual([]);
});

test('K5-4 a user from another company is refused, and tenant spoofing is ignored',async({page,request})=>{
 // One company per deployment (FIXED tenant mode): a validly signed user of tenant B gets no session here.
 const issued=await request.post(issuer+'/__issue?persona=foreign');
 const jwt=String((await issued.json()).token);
 for(const header of ['r3y-tenant-b',org]){
  const r=await request.post(api+'/marketing/sessions',{headers:{authorization:'Bearer '+jwt,'x-organization-id':header},data:{expiresAt:Date.now()+60_000}});
  expect(r.status()).toBe(403);
 }
 // A signed-in tenant-A admin cannot redirect reads or writes to tenant B through the query or body.
 const problems=watch(page);
 await signIn(page,request,'admin');
 await openTab(page,'home',/Home/);
 const audit=await bff(page,'admin/audit?organizationId=r3y-tenant-b');
 expect(audit.status).toBe(400);
 const drafts=await bff(page,'drafts?organizationId=r3y-tenant-b');
 expect([200,400]).toContain(drafts.status);
 if(drafts.status===200)expect(drafts.result.organizationId).toBe(org);
 const spoof=await bff(page,'drafts/generate',{organizationId:'r3y-tenant-b',kind:'SOCIAL_POST',channel:'X',brief:'Body tenant ids must never be honoured.'});
 expect([400,403]).toContain(spoof.status);
 expect(problems,'server errors or page crashes').toEqual([]);
});

test('K5-5 Build-24 K6 screens: company setup, brand voice, regulated review, trends and quality load and work',async({page,request})=>{
 const problems=watch(page);
 await signIn(page,request,'admin');
 await openTab(page,'company',/Company setup/);
 const ctx=await bff(page,'company/context');
 expect(ctx.status).toBe(200);
 await openTab(page,'brand',/Brand & voice/);
 await openTab(page,'compliance',/Regulated review/);
 const check=await bff(page,'compliance/check',{jurisdiction:'EU',productType:'RX_DRUG',audience:'PATIENT_CONSUMER',content:{headline:'Ask your doctor'}});
 expect(check.status).toBe(201);
 expect(check.result.certifiesCompliance).toBe(false);
 await page.getByLabel('Headline').fill('Offline draft about booking');
 await page.getByLabel('Body',{exact:true}).fill('Contact your local office for appointments.');
 await page.getByRole('button',{name:'Check draft without saving'}).click();
 await expect(page.getByRole('heading',{name:'Draft check results'})).toBeVisible();
 await test.info().attach('Regulated draft check',{body:await page.locator('.alpha-content').screenshot(),contentType:'image/png'});
 if(process.env.K5_SCREENSHOT_DIR)await page.screenshot({path:process.env.K5_SCREENSHOT_DIR+'/r7b-regulated-draft-check.png',fullPage:true});
 await openTab(page,'trends',/Trends & competitors/);
 await openTab(page,'quality',/Quality & safety/);
 await openTab(page,'agents',/AI agents and brains/);
 const wiring=await bff(page,'brain/wiring');
 expect(wiring.status).toBe(200);
 expect(wiring.result.brains).toHaveLength(10);
 expect(wiring.result.createsAgents).toBe(false);
 const brief=await bff(page,'brief/daily');
 expect(brief.status).toBe(200);
 expect(brief.result.sections.map((x:{id:string})=>x.id)).toContain('setup');
 const intake=await bff(page,'quality/safety-intake',{text:'Great service, thank you'});
 expect([200,201]).toContain(intake.status);
 expect(intake.result.escalated).toBe(false);
 expect(problems,'server errors or page crashes').toEqual([]);
});

test('K5-6 every workspace tab an admin can see opens without a server error or page crash',async({page,request})=>{
 test.setTimeout(300000);
 const problems=watch(page);
 await signIn(page,request,'admin');
 await page.goto('/app/home');
 const nav=page.getByRole('navigation',{name:'Workspaces'});
 await expect(nav).toBeVisible();
 const paths=await workspaceDestinations(page);
 expect(paths.length).toBeGreaterThan(30);
 const blank:string[]=[];
 for(const path of paths){
  await page.goto(path);
  await expect(page.locator('.alpha-content')).toBeVisible();
  // Each tab renders its own heading or the shared "being prepared" card; never a blank panel.
  try{await expect(page.locator('.alpha-content :is(h2,h3)').first()).toBeVisible({timeout:8000});}catch{blank.push(path);}
  if(['/app/collateral','/app/social','/app/workforce'].includes(path))
   await test.info().attach(path,{body:await page.locator('.alpha-content').screenshot(),contentType:'image/png'});
 }
 expect(blank,'tabs without any visible heading').toEqual([]);
 expect(problems,'server errors or page crashes across '+paths.length+' tabs').toEqual([]);
});

test('K5 education journey: a second user approves a simulated schedule',async({page,request})=>{
 const problems=watch(page);
 const name='K5 education '+Date.now();
 await signIn(page,request,'admin');
 await page.goto('/app/email?section=journeys');
 await page.getByLabel('Journey name').fill(name);
 await page.getByLabel('Audience segment',{exact:true}).last().fill('New customers');
 await page.getByLabel('Start date',{exact:true}).fill('2026-01-01');
 await page.getByLabel('Content reference',{exact:true}).fill('welcome-guide');
 await page.getByRole('button',{name:'Create journey',exact:true}).click();
 const journey=page.getByRole('article',{name,exact:true});
 await journey.getByRole('button',{name:'SUBMIT',exact:true}).click();
 await expect(journey.getByText('IN_REVIEW',{exact:true})).toBeVisible();
 await expect(journey.getByRole('button',{name:'APPROVE',exact:true})).toHaveCount(0);
 await signIn(page,request,'reviewer');
 await page.goto('/app/email?section=journeys');
 await journey.getByRole('button',{name:'APPROVE',exact:true}).click();
 await expect(journey.getByText('ACTIVE',{exact:true})).toBeVisible();
 await expect(journey.getByText('Step due',{exact:true})).toBeVisible();
 await expect(journey.getByText(/Simulated: nothing is sent/)).toBeVisible();
 await expect(journey.getByText(/Journey reviewer r3y-stage-reviewer/)).toBeVisible();
 expect(problems).toEqual([]);
});

test('K5 workspace redesign: mobile settings stay inside the admin console',async({page,request},info)=>{
 await page.setViewportSize({width:390,height:844});
 await signIn(page,request,'admin');
 await page.goto('/app/home');
 await expect(page.getByRole('heading',{name:'Administration desk'})).toBeVisible();
 await page.getByRole('link',{name:'Skip to content',exact:true}).focus();
 await page.keyboard.press('Enter');
 await expect(page.locator('#workspace-content')).toBeFocused();
 await page.locator('.ws-menu-button').click();
 const nav=page.getByRole('navigation',{name:'Workspaces'});
 await nav.getByRole('link',{name:'Settings',exact:true}).click();
 const settings=page.getByRole('navigation',{name:'Settings sections'});
 const sectionsButton=page.getByRole('button',{name:'Settings sections',exact:true});
 await sectionsButton.click();
 await settings.getByRole('tab',{name:'Company setup',exact:true}).click();
 await expect(page).toHaveURL(/\/app\/settings\?section=company$/);
 await expect(settings.getByRole('tab',{name:'Company setup',exact:true})).toHaveAttribute('aria-selected','true');
 await settings.getByRole('tab',{name:'Rules and schedules',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Rules and schedules',exact:true})).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 await info.attach('Mobile automation settings',{body:await page.screenshot(),contentType:'image/png'});
});
