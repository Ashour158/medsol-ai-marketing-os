// Blueprint: WF97, WF96 (Part XV R8 release gate: load test of the CMO dashboard and the co-pilot)
import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,it,expect} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {CmoDashboardOperations} from './cmo-dashboard.service.js';
import {DashboardService} from './dashboard.service.js';
import {ReportingService} from './reporting.service.js';
import {ModelBudgetService} from './model-budget.service.js';
import {CopilotService} from './copilot.service.js';
import {CampaignStrategyService} from './campaign-strategy.service.js';
import {GovernedProfileService} from './k6-profiles.service.js';
import {MotionStudioService} from './motion-studio.service.js';
import {ComplianceService} from './k6.service.js';
import type {GovernedModelService} from './governed-model.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
import {withMarketingTenant} from './prisma.service.js';

/**
 * R8 load test. Seeds one tenant at pilot scale (40 campaigns, 5,000 leads, 3,000 spend figures, 300 pending approvals,
 * 1,000 drafts) beside a second tenant, then runs concurrent CMO dashboard reads and co-pilot review/conversation turns
 * through the non-bypass runtime role. Budgets are generous so shared CI runners stay green; the measured percentiles are
 * printed for the evidence file. Tunable with MARKETING_LOAD_ROUNDS and MARKETING_LOAD_CONCURRENCY.
 */
const ROUNDS=Number(process.env.MARKETING_LOAD_ROUNDS??4),CONCURRENCY=Number(process.env.MARKETING_LOAD_CONCURRENCY??10);
const P95_BUDGET_MS={dashboard:8000,review:4000,turn:4000};
const pct=(xs:number[],p:number)=>{const s=[...xs].sort((a,b)=>a-b);return s[Math.min(s.length-1,Math.ceil(p/100*s.length)-1)]!;};
async function timed<T>(fn:()=>Promise<T>,into:number[]){const t=performance.now();const r=await fn();into.push(performance.now()-t);return r;}

describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('R8 load: CMO dashboard and co-pilot',()=>{
 it('serves concurrent dashboard reads and co-pilot turns within budget, without errors or tenant leaks',async()=>{
  const prior=process.env.MARKETING_MODEL_PROVIDER;process.env.MARKETING_MODEL_PROVIDER='disabled';
  const db=new PrismaClient(),org='r8-load-'+randomUUID(),other='r8-load-other-'+randomUUID();
  try{
   await db.organization.createMany({data:[{id:org,name:'Load tenant'},{id:other,name:'Other tenant'}]});
   const people=await withMarketingTenant(db,org,async tx=>{
    const out=[];
    for(let i=0;i<CONCURRENCY;i++)out.push(await tx.user.create({data:{organizationId:org,name:'CMO '+i,email:'cmo'+i+'-'+org+'@example.invalid',role:'CMO',oidcSubject:'s'+i+org}}));
    return out;
   });
   const ids:VerifiedIdentity[]=people.map(u=>({organizationId:org,userId:u.id,email:u.email,role:u.role,subject:u.oidcSubject!}));
   for(const i of ids)await hydrateIdentityForTest(db,i);
   const owner=people[0]!.id,now=new Date(),day=86400000;
   const seed=await withMarketingTenant(db,org,async tx=>{
    const objective=await tx.marketingObjective.create({data:{organizationId:org,name:'Growth',description:'Load objective'}});
    const campaigns:{id:string}[]=[];
    for(let i=0;i<40;i++)campaigns.push(await tx.campaign.create({data:{organizationId:org,code:'L'+i,name:'Campaign '+i,objectiveId:objective.id}}));
    await tx.marketingPlanLine.createMany({data:campaigns.map((c,i)=>({organizationId:org,year:2026,quarter:4,program:'P',tactic:'T'+i,campaignId:c.id,market:'EG',
     channel:'social',currency:i%2?'USD':'EGP',plannedMinor:100000+i,status:'APPROVED',createdBy:owner}))});
    await tx.marketingMetricObservation.createMany({data:Array.from({length:3000},(_,i)=>({organizationId:org,campaignId:campaigns[i%40]!.id,sourceSystem:'meta_export',
     sourceRecordId:'r'+i,metricKey:'spend_micros',value:BigInt(1_000_000+i),currency:i%2?'USD':'EGP',observedAt:new Date(now.getTime()-(i%28)*day),
     sourceReference:'load',status:i%5?'REVIEWED':'QUARANTINED',submittedBy:owner,...(i%5?{reviewedBy:people[1]!.id,reviewedAt:now}:{})}))});
    await tx.marketingLeadRecord.createMany({data:Array.from({length:5000},(_,i)=>({organizationId:org,name:'Lead '+i,email:'lead'+i+'@example.invalid',company:'Co',
     source:'load',ownerId:owner,dueAt:now,createdBy:owner,createdAt:new Date(now.getTime()-(i%28)*day)}))});
    await tx.approval.createMany({data:campaigns.flatMap(c=>Array.from({length:7},(_,k)=>({organizationId:org,objectType:'Campaign',objectId:c.id+'-'+k,
     requiredAuthority:'HUMAN_MARKETING_AUTHORITY',riskLevel:'R2' as const,requestedBy:owner,createdAt:new Date(now.getTime()-k*day)}))).slice(0,300)});
    await tx.contentDraft.createMany({data:Array.from({length:1000},(_,i)=>({organizationId:org,kind:'SOCIAL_POST',title:'Draft '+i,source:i%3?'AI_MODEL':'TEMPLATE',
     status:i%4?'DRAFT':'ARCHIVED',content:{text:'Visit us'},qualityFlags:[],brief:'b',createdBy:owner,updatedBy:owner}))});
    const copy=await tx.copyVariant.create({data:{organizationId:org,campaignId:campaigns[0]!.id,channel:'EMAIL',createdBy:owner,content:{headline:'The best clinic in town',body:'Visit us today',cta:''}}});
    return{copy};
   });
   const command={snapshot:async()=>({incidentCoverage:{total:0,shown:0}})} as any;
   const p=integrationRuntime;
   const dashboard=new CmoDashboardOperations(p,new DashboardService(p,new ReportingService(p),command),new ModelBudgetService(p),command);
   const profiles=new GovernedProfileService(p);
   const models={complete:async()=>{throw new Error('model must not be called in guided mode');}} as unknown as GovernedModelService;
   const copilot=new CopilotService(p,models,new CampaignStrategyService(p,profiles),new MotionStudioService(p),new ComplianceService(p,profiles));

   const dash:number[]=[],review:number[]=[],turn:number[]=[];
   const first=await dashboard.read(ids[0]!) as any;
   const conversations=await Promise.all(ids.map(i=>copilot.start(i,{title:'Load',skill:'STRATEGY'})));
   for(let r=0;r<ROUNDS;r++){
    const results=await Promise.allSettled([
     ...ids.map(i=>timed(()=>dashboard.read(i),dash)),
     ...ids.map(i=>timed(()=>copilot.review(i,{objectType:'COPY',objectId:seed.copy.id}),review)),
     ...ids.map((i,k)=>timed(()=>copilot.post(i,conversations[k]!.conversation.id,{text:'Round '+r+': grow awareness'}),turn)),
    ]);
    const failed=results.filter(x=>x.status==='rejected') as PromiseRejectedResult[];
    expect(failed.map(f=>String(f.reason))).toEqual([]);
   }
   const report={rounds:ROUNDS,concurrency:CONCURRENCY,
    dashboard:{n:dash.length,p50:Math.round(pct(dash,50)),p95:Math.round(pct(dash,95)),max:Math.round(Math.max(...dash))},
    review:{n:review.length,p50:Math.round(pct(review,50)),p95:Math.round(pct(review,95)),max:Math.round(Math.max(...review))},
    turn:{n:turn.length,p50:Math.round(pct(turn,50)),p95:Math.round(pct(turn,95)),max:Math.round(Math.max(...turn))}};
   process.stdout.write('R8 load result (ms): '+JSON.stringify(report)+'\n');
   // Figures are real, per currency and stable under load.
   expect(first.budget.rows.map((r:any)=>r.currency).sort()).toEqual(['EGP','USD']);
   const again=await dashboard.read(ids[0]!) as any;
   expect(again.budget.rows).toEqual(first.budget.rows);
   expect(again.approvals.value.reduce((t:number,r:any)=>t+r.total,0)).toBeGreaterThan(0);
   expect(report.dashboard.p95).toBeLessThan(P95_BUDGET_MS.dashboard);
   expect(report.review.p95).toBeLessThan(P95_BUDGET_MS.review);
   expect(report.turn.p95).toBeLessThan(P95_BUDGET_MS.turn);
   // No figures leak to the other tenant.
   const otherUser=await withMarketingTenant(db,other,tx=>tx.user.create({data:{organizationId:other,name:'Other',email:'o-'+other+'@example.invalid',role:'CMO',oidcSubject:'o'+other}}));
   const otherId:VerifiedIdentity={organizationId:other,userId:otherUser.id,email:otherUser.email,role:'CMO',subject:'o'+other};
   await hydrateIdentityForTest(db,otherId);
   const theirs=await dashboard.read(otherId) as any;
   expect(theirs.budget.rows).toEqual([]);expect(theirs.approvals.value).toEqual([]);
  }finally{
   if(prior===undefined)delete process.env.MARKETING_MODEL_PROVIDER;else process.env.MARKETING_MODEL_PROVIDER=prior;
   await db.$disconnect();
  }
 },300000);
});
