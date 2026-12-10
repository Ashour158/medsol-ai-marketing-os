import {randomUUID} from "node:crypto";
import {expect,test,type APIRequestContext,type Page} from "@playwright/test";

test.beforeEach(async({request})=>{
 const response=await request.get('https://127.0.0.1:3443/api/health');
 expect(response.headers()['content-security-policy']).toContain("default-src 'self'");
});

const issuer="http://127.0.0.1:3216";
async function select(request:APIRequestContext,persona:"pilotOwner"|"pilotReviewer"){
 expect((await request.post(issuer+"/__select-persona?persona="+persona)).ok()).toBe(true);
}

async function api<T=unknown>(page:Page,path:string,body?:unknown):Promise<T>{
 const response=await page.evaluate(async ({path,body})=>{
  const result=await fetch("/api/marketing/"+path,body===undefined?{}:{
   method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body),
  });
  return {status:result.status,text:await result.text()};
 },{path,body});
 expect(response.status,response.text).toBeGreaterThanOrEqual(200);
 expect(response.status,response.text).toBeLessThan(300);
 return JSON.parse(response.text) as T;
}

type Identity={organizationId:string;userId:string;role:string};
async function approve(page:Page,actor:Identity,objectId:string){
 const rows=await api<{id:string;objectId:string}[]>(page,"approvals/pending");
 const approval=rows.find(row=>row.objectId===objectId);
 expect(approval).toBeDefined();
 await api(page,"approvals/decide",{commandId:randomUUID(),correlationId:randomUUID(),organizationId:actor.organizationId,
  approvalId:approval!.id,approverUserId:actor.userId,decision:"APPROVED",rationale:"Independent pilot rehearsal review of the exact record."});
 return approval!.id;
}

test("K5 pilot provisions its first administrator and independently schedules an internal post",async({page,request,browser})=>{
 test.setTimeout(180_000);
 const reviewer=await browser.newPage({baseURL:"https://127.0.0.1:3443",ignoreHTTPSErrors:true});
 try{
  await select(request,"pilotOwner");
  await page.goto("/api/auth/login");
  await expect(page).toHaveURL(/\/onboarding/);
  await page.getByLabel("Company name").fill("Pilot company");
  await page.getByRole("button",{name:"Create workspace"}).click();
  await expect(page).toHaveURL(/\/app\/settings\?section=company$/);
  await expect(page.getByRole("heading",{name:"Company setup",exact:true,level:2})).toBeVisible();
  await page.getByLabel("Company name", {exact:true}).fill("Pilot company");
  await page.getByLabel("What you do", {exact:true}).fill("Provide education about the company's services.");
  await page.getByRole("button",{name:"Save draft",exact:true}).click();
  await expect(page.getByRole("status").filter({hasText:"Draft saved."})).toBeVisible();
  await page.getByRole("button",{name:"Submit for approval",exact:true}).click();
  await expect(page.getByRole("status").filter({hasText:"Sent for approval."})).toBeVisible();
  const owner=await api<Identity>(page,"me");
  expect(owner).toMatchObject({organizationId:"k5-pilot-company",role:"ADMIN"});
  await api(page,"admin/users/invite",{email:"pilot-reviewer@example.invalid",roleKey:"org-admin"});

  await select(request,"pilotReviewer");
  await reviewer.goto("/api/auth/login");
  await reviewer.goto("/app/company");
  await expect(reviewer.getByRole("heading",{name:"Company setup",exact:true,level:2})).toBeVisible();
  const checker=await api<Identity>(reviewer,"me");
  expect(checker.organizationId).toBe(owner.organizationId);
  expect(checker.userId).not.toBe(owner.userId);

  await reviewer.getByRole("button",{name:/^Approve version \d+$/}).click();
  await expect(reviewer.getByRole("status").filter({hasText:"Approved. Agents now use this version."})).toBeVisible();

  const settings=await api<{version:number}>(page,"admin/settings?scope=ORGANIZATION");
  await api(page,"admin/settings/update",{scope:"ORGANIZATION",ref:"",patch:{"features.usageAnalyticsEnabled":true},expectedVersion:settings.version??0});
  const brand=await api<{id:string}>(page,"tenancy/brands",{slug:"pilot-brand",name:"Pilot brand"});
  const policy=await api<{revisionId:string;version:number}>(page,"brand/propose",{sourceReference:"internal:pilot-brand",
   rules:{voice:"Clear and factual",primaryColor:"#124d83",prohibitedClaims:[],requiredDisclaimers:[]}});
  await api(reviewer,"brand/decide",{revisionId:policy.revisionId,decision:"APPROVE",reason:"Independent review of pilot brand rules."});
  const objective=await api<{id:string}>(page,"objectives",{name:"Pilot awareness",description:"Rehearse a factual campaign with synthetic publishing only."});
  const work=await api<{output:{campaign:{campaignId:string}}}>(page,"workflows",{
   organizationId:owner.organizationId,brandId:brand.id,objectiveId:objective.id,
   requestedOutcome:"Plan a factual awareness campaign and simulate an approved post for this pilot.",
  });
  const campaignId=work.output.campaign.campaignId;
  await approve(reviewer,checker,campaignId);

  const pngBase64=await page.evaluate(()=>{
   const canvas=document.createElement("canvas");canvas.width=640;canvas.height=360;
   const drawing=canvas.getContext("2d")!;
   drawing.fillStyle="#124d83";drawing.fillRect(0,0,640,360);
   drawing.fillStyle="#fff";drawing.font="30px sans-serif";drawing.fillText("Pilot rehearsal",32,68);
   return canvas.toDataURL("image/png").split(",")[1];
  });
  const date=(days:number)=>new Date(Date.now()+days*86400000).toISOString();
  const creative=await api<{revisionId:string}>(page,"assets/offline-raster",{brandId:brand.id,title:"Pilot artwork",
   editableCopy:"A factual introduction to the pilot campaign.",rightsExpiresAt:date(30),pngBase64,requestKey:randomUUID()});
  await api(page,"media/evidence/"+creative.revisionId+"/verify-offline",{});
  await api(reviewer,"assets/revisions/"+creative.revisionId+"/rights-review",{reason:"Independently reviewed synthetic artwork and usage."});
  const destination=await api<{destinationRef:string}>(page,"integrations",{brandId:brand.id,providerKey:"META_GRAPH",destinationLabel:"Offline pilot fixture"});
  await api(page,"assets/revisions/"+creative.revisionId+"/submit-approval",{channel:"SOCIAL",destinationRef:destination.destinationRef,
   audienceRef:"internal:audience-snapshot/offline-pilot",policyVersion:"v"+policy.version,scheduledAt:date(2),expiresAt:date(4)});
  const approvalId=await approve(reviewer,checker,creative.revisionId);
  const copy=await api<{id:string;version:number}>(page,"copy-variants",{campaignId,channel:"SOCIAL",expectedVersion:0,
   content:{headline:"Pilot rehearsal",body:"A factual introduction to the pilot campaign.",cta:"Read about the pilot"}});
  const submittedCopy=await api<{version:number}>(page,"copy-variants/"+copy.id+"/action",{expectedVersion:copy.version,action:"SUBMIT",reason:"Review copy before publication"});
  await api(reviewer,"copy-variants/"+copy.id+"/action",{expectedVersion:submittedCopy.version,action:"DECIDE",decision:"APPROVED",reason:"Independent review of social copy"});
  const publication=await api(page,"publications",{campaignId,approvalId,copyVariantId:copy.id,requestKey:randomUUID()});
  expect(publication).toMatchObject({status:"PREPARED",externalEffectsAuthorized:false});

  const usage=await api<{funnel:{id:string;reached:boolean}[]}>(page,"workspace/usage");
  expect(usage.funnel.map(stage=>[stage.id,stage.reached])).toEqual([
   ["onboarding",true],["campaign",true],["approval",true],["scheduled",true],
  ]);
 }finally{await reviewer.close();}
});
