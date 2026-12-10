import {integrationRuntime} from './integration-runtime.test-helper.js';
import {randomUUID} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {describe,expect,it,vi} from 'vitest';
import {AdsLaunchService} from './ads-launch.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {withMarketingTenant} from './prisma.service.js';

describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('PostgreSQL WF92 paid ads launch and budget rules',()=>{
 it('launches only approved ads, simulates when gated, applies budget moves with maker≠checker, audit and RLS',async()=>{
  const db=new PrismaClient(),org='wf92-'+randomUUID(),other='wf92-other-'+randomUUID();
  const svc=new AdsLaunchService(integrationRuntime);
  const transport=vi.fn(async()=>new Response('{}',{status:500}));
  svc.env={};svc.transport=transport;
  try{
   await db.organization.createMany({data:[{id:org,name:'WF92 tenant'},{id:other,name:'Other tenant'}]});
   const f=await withMarketingTenant(db,org,async tx=>{
    const person=(name:string)=>tx.user.create({data:{organizationId:org,name,email:name.toLowerCase()+'-'+org+'@example.invalid',role:'CMO',oidcSubject:name+org}});
    const maker=await person('Maker'),checker=await person('Checker');
    const brand=await tx.brand.create({data:{organizationId:org,name:'Brand',slug:'brand',createdBy:maker.id}});
    const objective=await tx.marketingObjective.create({data:{organizationId:org,name:'Leads',description:'Q',period:'2026-Q4',createdBy:maker.id,ownerUserId:maker.id,target:'+20%',status:'ACTIVE'}});
    const camp=(code:string)=>tx.campaign.create({data:{organizationId:org,objectiveId:objective.id,name:code,code,brandId:brand.id,status:'APPROVED',riskLevel:'R1'}});
    return{maker,checker,c1:await camp('ADS-A'),c2:await camp('ADS-B'),c3:await camp('ADS-C')};
   });
   // Part XIV: launches and rules must fit the APPROVED campaign strategy budget (cap and SOCIAL tactic).
   const approveStrategy=(campaignId:string,budgetCapMinor:number,tacticMinor:number)=>withMarketingTenant(db,org,tx=>tx.governedProfile.create({data:{organizationId:org,
    kind:'CAMPAIGN_STRATEGY',scopeKey:campaignId,version:1,status:'APPROVED',digest:'d-'+campaignId,submittedBy:f.maker.id,decidedBy:f.checker.id,decidedAt:new Date(),
    content:{program:'P',positioning:'Positioning text',currency:'EGP',budgetCapMinor,audiences:[{name:'Adults',insight:'Busy'}],keyMessages:[{message:'Book today',proofPoint:null}],
     tactics:[{id:'social',name:'Social ads',channel:'SOCIAL',objective:'Leads now',startDate:'2026-12-08',endDate:'2027-01-30',budgetMinor:tacticMinor,kpi:{name:'Leads',target:1,unit:'n'}}],
     scenarios:[{kind:'BASE',assumptions:['a'],expectedOutcome:'ok ok',probability:0.5}],decisions:[],risks:[]}}}));
   const id=(u:{id:string;email:string;role:string;oidcSubject:string|null}):VerifiedIdentity=>({organizationId:org,userId:u.id,email:u.email,role:u.role,subject:u.oidcSubject!});
   const maker=id(f.maker),checker=id(f.checker);
   const spec=(campaignId:string)=>({provider:'META',accountRef:'act_123456',identityRef:'1234567',campaignId,headline:'Book a consult',body:'Extended hours',cta:'BOOK_NOW',
    creativeRef:'hash1',audience:{countries:['EG'],ageMin:25,ageMax:55},dailyBudgetMinor:10000,currency:'EGP',startsAt:'2026-12-08T00:00:00.000Z',
    endsAt:'2027-01-30T00:00:00.000Z',destinationUrl:'https://clinic.example/book'});

   await expect(svc.createLaunch(maker,spec(f.c1.id))).rejects.toThrow(/no approved strategy/);
   await approveStrategy(f.c1.id,60_000_000,60_000_000);await approveStrategy(f.c2.id,60_000_000,60_000_000);await approveStrategy(f.c3.id,1_000_000,400_000);
   await expect(svc.createLaunch(maker,{...spec(f.c1.id),currency:'USD'})).rejects.toThrow(/budget is approved in EGP/);
   await expect(svc.createLaunch(maker,spec(f.c3.id))).rejects.toThrow(/approved tactic budget of 400000/);
   await expect(svc.createLaunch(maker,{...spec(f.c3.id),dailyBudgetMinor:30_000})).rejects.toThrow(/approved campaign budget of 1000000/);
   // Launch: maker ≠ checker, exact approval, single use, SIMULATION when gated (no transport call).
   const a1=await svc.createLaunch(maker,spec(f.c1.id));
   await expect(svc.launch(maker,a1.id,{expectedVersion:a1.version,requestKey:'req-a1-0001'})).rejects.toThrow(/approved/);
   await expect(svc.decideLaunch(maker,a1.id,{expectedVersion:a1.version,decision:'APPROVED'})).rejects.toThrow(/Independent/);
   const d1=await svc.decideLaunch(checker,a1.id,{expectedVersion:a1.version,decision:'APPROVED'});
   const l1=await svc.launch(maker,a1.id,{expectedVersion:d1.version,requestKey:'req-a1-0001'});
   expect(l1).toMatchObject({status:'SIMULATED',mode:'SIMULATION',simulated:true,externalEffectsAuthorized:false,replayed:false});
   expect(await svc.launch(maker,a1.id,{expectedVersion:d1.version,requestKey:'req-a1-0001'})).toMatchObject({status:'SIMULATED',replayed:true});
   await expect(svc.launch(maker,a1.id,{expectedVersion:l1.version,requestKey:'req-a1-0002'})).rejects.toThrow(/single-use/);
   const a2=await svc.createLaunch(maker,spec(f.c2.id));
   const d2=await svc.decideLaunch(checker,a2.id,{expectedVersion:a2.version,decision:'APPROVED'});
   await svc.launch(checker,a2.id,{expectedVersion:d2.version,requestKey:'req-a2-0001'});
   expect(transport).not.toHaveBeenCalled();

   // Budget rule: independent approval, then evaluation on reviewed observations.
   await expect(svc.createRule(maker,{name:'CPL rule',provider:'META',accountRef:'123456',currency:'EGP',metric:'COST_PER_LEAD',spendCapMinor:120_000_001,launchIds:[a1.id,a2.id]}))
    .rejects.toThrow(/exceeds the approved campaign budget of 120000000/);
   const rule=await svc.createRule(maker,{name:'CPL rule',provider:'META',accountRef:'123456',currency:'EGP',metric:'COST_PER_LEAD',spendCapMinor:100_000_000,launchIds:[a1.id,a2.id]});
   await expect(svc.evaluate(maker,rule.id,{})).rejects.toThrow(/approved budget rule/);
   await expect(svc.decideRule(maker,rule.id,{expectedVersion:1,decision:'APPROVED'})).rejects.toThrow(/Independent/);
   await svc.decideRule(checker,rule.id,{expectedVersion:1,decision:'APPROVED'});
   await withMarketingTenant(db,org,async tx=>{
    const obs=(campaignId:string,metricKey:string,value:bigint,currency:string|null)=>tx.marketingMetricObservation.create({data:{organizationId:org,campaignId,
     sourceSystem:'MANUAL',sourceRecordId:randomUUID(),metricKey,value,currency,observedAt:new Date(Date.now()-3600000),sourceReference:'test',submittedBy:maker.userId,status:'REVIEWED',reviewedBy:checker.userId,reviewedAt:new Date()}});
    for(const [c,leads] of [[f.c1.id,20n],[f.c2.id,4n]] as const){
     await obs(c,'spend_micros',200_000_000n,'EGP');await obs(c,'impressions',5000n,null);await obs(c,'leads',leads,null);
    }
   });
   const ev=await svc.evaluate(maker,rule.id,{periodSpendMinor:0});
   expect(ev.evaluation.status).toBe('MOVE_PROPOSED');
   const move=ev.move!;
   expect(move).toMatchObject({status:'PROPOSED',amountMinor:3000,currency:'EGP'});
   await expect(svc.decideMove(maker,move.id,{expectedVersion:move.version,decision:'APPROVED'})).rejects.toThrow(/Independent/);
   const applied=await svc.decideMove(checker,move.id,{expectedVersion:move.version,decision:'APPROVED'});
   expect(applied).toMatchObject({status:'APPLIED',mode:'SIMULATION'});
   const budgets=async()=>withMarketingTenant(db,org,tx=>tx.adLaunch.findMany({where:{organizationId:org},orderBy:{campaignId:'asc'}}));
   const after=Object.fromEntries((await budgets()).map(l=>[l.id,l.currentDailyBudgetMinor]));
   expect(after).toEqual({[a1.id]:13000,[a2.id]:7000});
   const reversal=await svc.reverseMove(checker,applied.id,{expectedVersion:applied.version});
   expect(reversal).toMatchObject({kind:'REVERSAL',status:'APPLIED'});
   expect((await budgets()).map(l=>l.currentDailyBudgetMinor)).toEqual([10000,10000]);
   expect(transport).not.toHaveBeenCalled();

   // Audit in the same transactions.
   const actions=await withMarketingTenant(db,org,tx=>tx.auditEvent.findMany({where:{organizationId:org,action:{startsWith:'WF92_'}},select:{action:true}}));
   expect(actions.map(a=>a.action)).toEqual(expect.arrayContaining(['WF92_AD_SUBMITTED','WF92_AD_DECIDED','WF92_AD_LAUNCH_INTENT','WF92_AD_LAUNCH_SIMULATED',
    'WF92_RULE_SUBMITTED','WF92_RULE_DECIDED','WF92_RULE_EVALUATED','WF92_MOVE_PROPOSED','WF92_MOVE_DECIDED','WF92_MOVE_APPLIED_SIMULATION','WF92_MOVE_REVERSAL_INTENT']));

   // Tenant isolation: another tenant and an unset tenant see nothing under FORCE RLS for a non-bypass role.
   const probe='g1_rls_'+randomUUID().replace(/-/g,'').slice(0,12);
   await db.$executeRawUnsafe(`CREATE ROLE ${probe} NOLOGIN NOSUPERUSER NOBYPASSRLS`);
   try{
    await db.$executeRawUnsafe(`GRANT SELECT ON "AdLaunch","AdBudgetRule","AdBudgetEvaluation","AdBudgetMove" TO ${probe}`);
    const counts=await db.$transaction(async tx=>{
     await tx.$executeRawUnsafe(`SET LOCAL ROLE ${probe}`);
     const none=await tx.$queryRawUnsafe<{n:bigint}[]>(`SELECT count(*)::bigint AS n FROM "AdLaunch"`);
     await tx.$executeRawUnsafe(`SELECT set_config('app.marketing_tenant_id','${org}',true)`);
     const mine=await tx.$queryRawUnsafe<{n:bigint}[]>(`SELECT count(*)::bigint AS n FROM "AdBudgetMove"`);
     return[Number(none[0]!.n),Number(mine[0]!.n)];
    });
    expect(counts).toEqual([0,2]);
   }finally{await db.$executeRawUnsafe(`REVOKE ALL ON "AdLaunch","AdBudgetRule","AdBudgetEvaluation","AdBudgetMove" FROM ${probe}`);await db.$executeRawUnsafe(`DROP ROLE ${probe}`);}

   // Live path (fake transport only): gate open → intent first, provider ids and readback recorded, replay never re-dispatches.
   await withMarketingTenant(db,org,tx=>tx.settingsDocument.create({data:{organizationId:org,scope:'ORGANIZATION',scopeRef:'',updatedBy:maker.userId,
    values:{'features.killSwitchExternalEffects':false,'integrations.liveConnectors':['ads.meta.manage'],'integrations.measurementAccounts':['ads.meta:123456']}}}));
   svc.env={MARKETING_EXTERNAL_EFFECTS_ENABLED:'true',MARKETING_LIVE_CONNECTORS:'ads.meta.manage',MARKETING_CONNECTOR_META_ADS_MANAGE_TOKEN:'fake-token-for-tests-only'};
   let n=5000;
   const live=vi.fn(async(_u:URL,i:RequestInit)=>new Response(JSON.stringify(i.method==='GET'?{daily_budget:'10000',effective_status:'ACTIVE'}:{id:String(++n)}),{status:200}));
   svc.transport=live;
   const a3=await svc.createLaunch(maker,spec(f.c1.id));
   const d3=await svc.decideLaunch(checker,a3.id,{expectedVersion:a3.version,decision:'APPROVED'});
   const l3=await svc.launch(maker,a3.id,{expectedVersion:d3.version,requestKey:'req-a3-0001'});
   expect(l3).toMatchObject({status:'LAUNCHED',mode:'LIVE',providerCampaignRef:'5001',providerBudgetRef:'5002',providerAdRef:'5004',readback:{matches:true}});
   const calls=live.mock.calls.length;
   expect(await svc.launch(maker,a3.id,{expectedVersion:d3.version,requestKey:'req-a3-0001'})).toMatchObject({replayed:true});
   expect(live.mock.calls.length).toBe(calls);
  }finally{
   await db.$disconnect();
  }
 },60000);
});
