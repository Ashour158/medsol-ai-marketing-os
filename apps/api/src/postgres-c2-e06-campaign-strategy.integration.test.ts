import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {GovernedProfileService} from './k6-profiles.service.js';
import {CampaignStrategyService} from './campaign-strategy.service.js';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
const plan=(over:Record<string,unknown>={})=>({program:'Spring launch program',positioning:'The fastest physio booking for busy adults in Cairo',currency:'EGP',budgetCapMinor:5_000_000,
 audiences:[{name:'Busy adults with back pain',insight:'Need same-week appointments near work'}],
 keyMessages:[{message:'Book a physio this week',proofPoint:'Median wait 3 days (internal ops data)'}],
 tactics:[{id:'social-launch',name:'Social launch',channel:'SOCIAL',objective:'Reach working adults in Cairo',startDate:'2027-03-01',endDate:'2027-03-31',budgetMinor:2_000_000,kpi:{name:'Bookings',target:400,unit:'bookings'}},
  {id:'search-intent',name:'Search intent',channel:'SEARCH',objective:'Capture people searching for physio',startDate:'2027-03-01',endDate:'2027-04-15',budgetMinor:1_500_000,kpi:{name:'Cost per booking',target:120,unit:'EGP'}}],
 scenarios:[{kind:'BASE',assumptions:['Search volume stays at 2026 levels'],expectedOutcome:'650 bookings in the quarter',probability:0.6},
  {kind:'DOWNSIDE',assumptions:['A competitor discounts by 30%'],expectedOutcome:'400 bookings in the quarter',probability:0.25}],
 decisions:[{id:'lead-channel',question:'Which channel leads the launch?',options:['Social','Search'],chosen:'Social',rationale:'Awareness is low; social reaches people before they search',decidedOn:'2026-12-01'}],
 risks:['Clinic capacity may cap bookings'],...over});

/** Close-out round 2 (E06): a full campaign strategy plan, versioned and independently approved through the governed-profile owner. */
describe.skipIf(!enabled)('Close-out round 2 E06 PostgreSQL: campaign strategy plans',()=>{
 it('validates, derives the media plan, refuses incomplete plans for review, and needs an independent approver',async()=>{
  const db=new PrismaClient();
  const org='e06-'+randomUUID(),other='e06-other-'+randomUUID();
  const mk=(role:string,o=org)=>{const id='e06-'+role.toLowerCase()+'-'+randomUUID();return{userId:id,organizationId:o,role,email:id+'@example.invalid',subject:'oidc-'+id};};
  const planner=mk('ADMIN'),approver=mk('ADMIN'),viewer=mk('VIEWER'),foreign=mk('ADMIN',other);
  try{
   await db.organization.createMany({data:[{id:org,name:'E06'},{id:other,name:'E06 other'}]});
   await db.user.createMany({data:[planner,approver,viewer,foreign].map(u=>({id:u.userId,organizationId:u.organizationId,email:u.email,name:u.userId,role:u.role,oidcSubject:u.subject}))});
   for(const u of [planner,approver,viewer,foreign])await hydrateIdentityForTest(db,u);
   const campaignId=await withMarketingTenant(db,org,async tx=>{
    const o=await tx.marketingObjective.create({data:{id:randomUUID(),organizationId:org,name:'Grow bookings',description:'Quarterly growth'}});
    return (await tx.campaign.create({data:{id:randomUUID(),organizationId:org,code:'SPRING',name:'Spring launch',objectiveId:o.id}})).id;});
   const svc=new CampaignStrategyService(integrationRuntime,new GovernedProfileService(integrationRuntime));
   expect(await svc.state(viewer,campaignId)).toMatchObject({approved:null,working:null,canEdit:false});
   await expect(svc.state(foreign,campaignId)).rejects.toThrow('Campaign not found');
   await expect(svc.save(viewer,campaignId,{expectedVersion:0,strategy:plan()})).rejects.toThrow('campaign:edit');
   await expect(svc.save(planner,campaignId,{expectedVersion:0,strategy:plan({scenarios:[{kind:'UPSIDE',assumptions:['x x x'],expectedOutcome:'More bookings',probability:0.2}]})})).rejects.toThrow('BASE scenario');
   await expect(svc.save(planner,campaignId,{expectedVersion:0,strategy:plan({decisions:[{id:'d',question:'Pick one?',options:['A','B'],chosen:'C',rationale:'Because of reasons',decidedOn:'2026-12-01'}]})})).rejects.toThrow();
   await expect(svc.save(planner,campaignId,{expectedVersion:0,organizationId:other,strategy:plan()})).rejects.toThrow('organizationId');

   // Over the cap: saved as a draft, but refused for review with the failing check named.
   const over=await svc.save(planner,campaignId,{expectedVersion:0,strategy:plan({budgetCapMinor:3_000_000})});
   expect(over.summary).toMatchObject({totalBudgetMinor:3_500_000,mediaPlan:{SOCIAL:2_000_000,SEARCH:1_500_000},readyForReview:false,plannedOnly:true});
   await expect(svc.submit(planner,campaignId,over.id)).rejects.toThrow('BUDGET_WITHIN_CAP');
   const base=plan();
   const tactic=base.tactics[0]!;
   const flight={label:'Early awareness',startDate:tactic.startDate,endDate:tactic.endDate,budgetMinor:900_000,
    placements:[{label:'Social feed',budgetMinor:750_000,kpiTarget:150,simulatedCostMinor:450_000,simulatedKpi:75}]};
   const strategy={...base,tactics:[{...tactic,mediaFlights:[flight]},...base.tactics.slice(1)]};
   const good=await svc.save(planner,campaignId,{expectedVersion:1,strategy});
   expect(good.summary.mediaBreakdown).toMatchObject({simulated:true,externalEffectsAuthorized:false,plans:[{
    flights:[{label:flight.label,placements:[{label:'Social feed',plannedCostPerKpiMinor:5000,simulatedCostPerKpiMinor:6000}]}],
   },{flights:[]}]});
   expect(good).toMatchObject({version:2,status:'DRAFT'});
   expect(good.summary.window).toEqual({start:'2027-03-01',end:'2027-04-15'});
   const submitted=await svc.submit(planner,campaignId,good.id);
   expect(submitted.status).toBe('IN_REVIEW');
   await expect(svc.decide(planner,campaignId,good.id,{decision:'APPROVED'})).rejects.toThrow('Independent reviewer');
   await expect(svc.decide(viewer,campaignId,good.id,{decision:'APPROVED'})).rejects.toThrow('campaign:approve');
   expect((await svc.decide(approver,campaignId,good.id,{decision:'APPROVED',rationale:'Plan is complete'})).status).toBe('APPROVED');
   const st=await svc.state(viewer,campaignId);
   expect(st.approved).toMatchObject({version:2});
   expect(st.approvedSummary).toMatchObject({readyForReview:true,kpis:[{tactic:'social-launch',name:'Bookings',target:400},{tactic:'search-intent',name:'Cost per booking'}]});
   expect(st.approvedSummary?.mediaBreakdown.plans[0]?.flights[0]?.label).toBe(flight.label);
   // A later draft does not disturb the approved plan until it is itself approved.
   await svc.save(planner,campaignId,{expectedVersion:2,strategy:plan({positioning:'The friendliest physio booking for busy adults'})});
   const st2=await svc.state(viewer,campaignId);
   expect(st2.approved).toMatchObject({version:2});expect(st2.working).toMatchObject({version:3,status:'DRAFT'});
   const audits=await withMarketingTenant(db,org,tx=>tx.auditEvent.findMany({where:{organizationId:org,objectType:'GovernedProfile'},select:{action:true}}));
   expect(audits.map(a=>a.action)).toEqual(expect.arrayContaining(['CAMPAIGN_STRATEGY_DRAFT_SAVED','CAMPAIGN_STRATEGY_SUBMITTED','CAMPAIGN_STRATEGY_APPROVED']));
  }finally{await db.$disconnect();}
 },60_000);

 it('refuses a plan with a zero KPI target for review, naming KPI_TARGETS_SET (Part XVII XVII.3)',async()=>{
  const db=new PrismaClient();
  const org='e06-zero-'+randomUUID();
  const mk=(role:string)=>{const id='e06-'+role.toLowerCase()+'-'+randomUUID();return{userId:id,organizationId:org,role,email:id+'@example.invalid',subject:'oidc-'+id};};
  const planner=mk('ADMIN');
  try{
   await db.organization.create({data:{id:org,name:'E06 zero target'}});
   await db.user.create({data:{id:planner.userId,organizationId:org,email:planner.email,name:planner.userId,role:planner.role,oidcSubject:planner.subject}});
   await hydrateIdentityForTest(db,planner);
   const campaignId=await withMarketingTenant(db,org,async tx=>{
    const o=await tx.marketingObjective.create({data:{id:randomUUID(),organizationId:org,name:'Grow bookings',description:'Quarterly growth'}});
    return (await tx.campaign.create({data:{id:randomUUID(),organizationId:org,code:'ZERO',name:'Zero target',objectiveId:o.id}})).id;});
   const svc=new CampaignStrategyService(integrationRuntime,new GovernedProfileService(integrationRuntime));
   const zero=plan({tactics:[{id:'social-launch',name:'Social launch',channel:'SOCIAL',objective:'Reach working adults in Cairo',startDate:'2027-03-01',endDate:'2027-03-31',
    budgetMinor:2_000_000,kpi:{name:'Bookings',target:0,unit:'bookings'}}]});
   const saved=await svc.save(planner,campaignId,{expectedVersion:0,strategy:zero});
   expect(saved.summary.checks).toEqual(expect.arrayContaining([expect.objectContaining({id:'KPI_TARGETS_SET',ok:false})]));
   expect(saved.summary.readyForReview).toBe(false);
   await expect(svc.submit(planner,campaignId,saved.id)).rejects.toThrow('Fix before review: KPI_TARGETS_SET');
  }finally{await db.$disconnect();}
 },60_000);
});
