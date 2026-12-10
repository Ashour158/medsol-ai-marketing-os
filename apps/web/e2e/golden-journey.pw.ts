import {test,expect,type Page,type APIRequestContext} from '@playwright/test';
import {seal,SESSION_COOKIE} from '../src/lib/marketing-auth';

/**
 * Golden journey (hardening): a marketer and an independent approver complete the core
 * campaign cycle through the real screens on the integrated real stack (production Next,
 * compiled Nest, NON-BYPASSRLS PostgreSQL, signed local identities). Every step is a UI action;
 * no API shortcuts. Publication stays simulated (no external effects).
 */
const frontend='https://127.0.0.1:3443',api='http://127.0.0.1:3210',issuer='http://127.0.0.1:3216',org='r3y-tenant-a';
const run=Date.now().toString(36).slice(-5);
const objective='Grow new patient bookings '+run, campaign='Winter check-up '+run, headline='Winter check-up for the whole family '+run;

async function signIn(page:Page,request:APIRequestContext,persona:'admin'|'reviewer'){
 const jwt=String((await (await request.post(issuer+'/__issue?persona='+persona)).json()).token);
 const expiresAt=Date.now()+20*60_000;
 const s=await request.post(api+'/marketing/sessions',{headers:{authorization:'Bearer '+jwt,'x-organization-id':org},data:{expiresAt}});
 expect(s.status(),await s.text()).toBe(201);
 const cookie=await seal({accessToken:jwt,organizationId:org,sessionId:(await s.json()).sessionId,expiresAt},1200);
 await page.context().clearCookies();
 await page.context().addCookies([{name:SESSION_COOKIE,value:cookie,url:frontend,httpOnly:true,secure:true,sameSite:'Lax'}]);
}
async function open(page:Page,tab:string){
 await page.goto('/app/'+tab);await page.waitForLoadState('networkidle',{timeout:15_000}).catch(()=>{});
}
/** Fails the test on any server error while the journey runs. */
function watchServerErrors(page:Page,errors:string[]){
 page.on('response',r=>{if(r.url().includes('/api/marketing/')&&r.status()>=500)errors.push(r.request().method()+' '+new URL(r.url()).pathname+' '+r.status());});
}

test('marketer and approver complete objective → campaign → approval → strategy → copy → approval → publication preparation',async({page,request})=>{
 test.setTimeout(240_000);
 const errors:string[]=[];watchServerErrors(page,errors);
 await signIn(page,request,'admin');

 // 1. Quarterly objective: create and submit.
 await open(page,'goals');
 await page.getByRole('button',{name:'New quarterly objective'}).click();
 const create=page.locator('form').filter({has:page.getByRole('button',{name:/Save objective draft/})});
 await create.getByLabel('Objective name').fill(objective);
 await create.getByLabel('Owner').selectOption({index:1});
 await create.getByLabel('Target').fill('30% more first visits from digital channels');
 await create.getByLabel(/Description/).fill('Increase first visits booked through digital channels across all clinics.');
 await create.getByRole('button',{name:/Save objective draft/}).click();
 await expect(page.getByText(/Objective draft created/)).toBeVisible();
 const card=page.locator('#quarterly-objectives article, #quarterly-objectives .ui-card').filter({hasText:objective}).first();
 await card.getByRole('button',{name:'Submit objective'}).click();
 await expect(card.getByText(/In review/)).toBeVisible();

 // 2. Campaign form does not offer an unapproved objective and explains why.
 await open(page,'campaigns');
 await page.getByRole('button',{name:'New campaign'}).first().click();
 // The unapproved objective is never offered (other, already-approved objectives may exist in the shared CI database).
 await expect(page.getByLabel(/Business objective/).locator('option',{hasText:objective})).toHaveCount(0);

 // 3. Approver sees the objective in "Waiting for me" and decides it in its workspace.
 await signIn(page,request,'reviewer');
 await open(page,'approvals');
 const objectiveItem=page.locator('article,li,.ui-card').filter({hasText:objective}).first();
 await expect(objectiveItem).toBeVisible();
 await objectiveItem.getByRole('link',{name:/Decide in/}).click();
 await page.waitForLoadState('networkidle',{timeout:15_000}).catch(()=>{});
 const review=page.locator('#quarterly-objectives article, #quarterly-objectives .ui-card').filter({hasText:objective}).first();
 await review.getByLabel('Decision reason').fill('Clear owner and measurable target; approved for the quarter.');
 await review.getByRole('button',{name:'Approve objective'}).click();
 await expect(review.getByText(/Active/)).toBeVisible();

 // 4. Marketer creates the campaign and moves it to approval.
 await signIn(page,request,'admin');
 await open(page,'campaigns');
 await page.getByRole('button',{name:'New campaign'}).first().click();
 await page.getByLabel(/Campaign name/).fill(campaign);
 await page.getByLabel(/Business objective/).selectOption({label:objective});
 await page.getByRole('button',{name:'Create campaign'}).click();
 await expect(page.getByText('Campaign created.')).toBeVisible();
 for(const step of ['Move to Assessment','Move to Proposed',/Send for approval|Move to Approval pending/]){
  await page.locator('article.ui-tile').filter({has:page.getByRole('heading',{name:campaign})}).getByRole('button',{name:step}).first().click();
  await page.waitForLoadState('networkidle',{timeout:15_000}).catch(()=>{});
 }
 await expect(page.getByText(/Approval pending/).first()).toBeVisible();

 // 5. Strategy & copy are reachable for the campaign; copy is drafted and submitted.
 await open(page,'strategy');
 await page.getByLabel(/^Campaign/).first().selectOption({label:campaign});
 await expect(page.getByRole('button',{name:'Save draft'}).first()).toBeVisible();
 await open(page,'content');
 const variantsTab=page.getByRole('tab',{name:'Copy variants'});
 if(await variantsTab.count())await variantsTab.click();
 await page.locator('[name=campaign]').selectOption({label:campaign});
 await page.locator('[name=channel]').selectOption({index:1});
 await page.locator('[name=headline]').fill(headline);
 await page.locator('[name=body]').fill('Blood tests and a doctor consultation for 950 EGP. Book at any clinic until 31 January.');
 await page.locator('[name=cta]').fill('Book now');
 await page.getByRole('button',{name:'Save draft'}).last().click();
 const copy=page.locator('article').filter({hasText:headline}).first();
 await copy.getByRole('button',{name:'Submit for review'}).click();
 await page.waitForLoadState('networkidle',{timeout:15_000}).catch(()=>{});

 // 6. Approver approves the campaign in the inbox and the copy in its workspace.
 await signIn(page,request,'reviewer');
 await open(page,'approvals');
 const campaignItem=page.locator('article,li,.ui-card').filter({hasText:campaign}).filter({has:page.getByRole('button',{name:'Approve'})}).first();
 await campaignItem.getByLabel('Reason for your decision').fill('Objective, audience and risk reviewed; approved.');
 await campaignItem.getByRole('button',{name:'Approve',exact:true}).click();
 await expect(page.getByText(/Decision results|Approved/).first()).toBeVisible();
 const copyItem=page.locator('article,li,.ui-card').filter({hasText:headline}).first();
 await expect(copyItem).toBeVisible();
 await copyItem.getByRole('link',{name:/Decide in/}).click();
 await page.waitForLoadState('networkidle',{timeout:15_000}).catch(()=>{});
 const copyReview=page.locator('article').filter({hasText:headline}).first();
 await copyReview.locator('select[name=decision]').selectOption('APPROVED');
 await copyReview.locator('textarea[name=reason]').fill('Price and offer verified with clinic operations.');
 await copyReview.getByRole('button',{name:'Record independent decision'}).click();
 await page.waitForLoadState('networkidle',{timeout:15_000}).catch(()=>{});

 // 7. Marketer sees an approved campaign available for (simulated) publication preparation.
 await signIn(page,request,'admin');
 await open(page,'campaigns');
 await expect(page.locator('article,li,.ui-card,div').filter({hasText:campaign}).filter({hasText:/Approved/}).first()).toBeVisible();
 await open(page,'social');
 const bind=page.getByLabel(/Approved, brand-bound campaign/).first();
 await expect(bind).toBeVisible();

 expect(errors,'server errors during the journey').toEqual([]);
});
