// Blueprint: E24 (Part XV) — campaign coordinator and shared memory on PostgreSQL.
import {describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {GovernedProfileService} from './k6-profiles.service.js';
import {CampaignStrategyService} from './campaign-strategy.service.js';
import {ProductionPipelineService} from './production-pipeline.service.js';
import {NotificationService} from './notification.service.js';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
const plan={program:'Spring launch program',positioning:'The fastest physio booking for busy adults in Cairo',currency:'EGP',budgetCapMinor:5_000_000,
 audiences:[{name:'Busy adults with back pain',insight:'Need same-week appointments near work'}],
 keyMessages:[{message:'Book a physio this week',proofPoint:'Median wait 3 days (internal ops data)'}],
 tactics:[{id:'social-launch',name:'Social launch',channel:'SOCIAL',objective:'Reach working adults in Cairo',startDate:'2027-03-01',endDate:'2027-03-31',budgetMinor:2_000_000,kpi:{name:'Bookings',target:400,unit:'bookings'}}],
 scenarios:[{kind:'BASE',assumptions:['Search volume stays at 2026 levels'],expectedOutcome:'650 bookings in the quarter',probability:0.6},
  {kind:'DOWNSIDE',assumptions:['A competitor discounts by 30%'],expectedOutcome:'400 bookings in the quarter',probability:0.25}],
 decisions:[{id:'lead-channel',question:'Which channel leads the launch?',options:['Social','Search'],chosen:'Social',rationale:'Awareness is low; social reaches people before they search',decidedOn:'2026-12-01'}],
 risks:['Clinic capacity may cap bookings']};

describe.skipIf(!enabled)('R8 E24 PostgreSQL: campaign coordinator and memory',()=>{
 it('flags an approved strategy left un-handed-off, notifies campaign editors only, clears after hand-off, and shares memory',async()=>{
  const db=new PrismaClient(),org='r8c-'+randomUUID(),other='r8c-other-'+randomUUID();
  const mk=(role:string,o=org)=>{const id='r8c-'+role.toLowerCase()+'-'+randomUUID();return{userId:id,organizationId:o,role,email:id+'@example.invalid',subject:'oidc-'+id};};
  const planner=mk('ADMIN'),approver=mk('ADMIN'),viewer=mk('VIEWER'),foreign=mk('ADMIN',other);
  try{
   await db.organization.createMany({data:[{id:org,name:'R8C'},{id:other,name:'R8C other'}]});
   await db.user.createMany({data:[planner,approver,viewer,foreign].map(u=>({id:u.userId,organizationId:u.organizationId,email:u.email,name:u.userId,role:u.role,oidcSubject:u.subject}))});
   for(const u of [planner,approver,viewer,foreign])await hydrateIdentityForTest(db,u);
   const campaignId=await withMarketingTenant(db,org,async tx=>{
    const o=await tx.marketingObjective.create({data:{id:randomUUID(),organizationId:org,name:'Grow bookings',description:'Quarterly growth'}});
    return (await tx.campaign.create({data:{id:randomUUID(),organizationId:org,code:'SPRING',name:'Spring launch',objectiveId:o.id,status:'PLANNING'}})).id;});
   const pipeline=new ProductionPipelineService(db as any);
   expect(await pipeline.coordination(viewer)).toMatchObject({campaigns:[],checked:1,autoAction:false});
   const strategy=new CampaignStrategyService(db as any,new GovernedProfileService(db as any));
   const saved=await strategy.save(planner,campaignId,{expectedVersion:0,strategy:plan});
   await strategy.submit(planner,campaignId,saved.id);
   await strategy.decide(approver,campaignId,saved.id,{decision:'APPROVED',rationale:'Independent review complete'});
   const fresh=await pipeline.view(viewer,campaignId);
   expect(fresh.coordination[0]).toMatchObject({stage:'strategy',health:'OK'});
   expect(fresh.memory).toEqual([expect.objectContaining({stage:'strategy',approvedRef:saved.id})]);
   // Approved 60 hours ago and never handed off: stuck.
   await withMarketingTenant(db,org,tx=>tx.governedProfile.update({where:{id:saved.id},data:{decidedAt:new Date(Date.now()-60*3_600_000)}}));
   const c=await pipeline.coordination(viewer);
   expect(c.campaigns).toEqual([expect.objectContaining({campaignId,issues:[expect.objectContaining({stage:'strategy',health:'STUCK',reason:'Approved 60 h ago but not handed off'})]})]);
   expect((await pipeline.coordination(foreign)).checked).toBe(0);
   const notes=new NotificationService(db as any);
   await notes.sweep(org,new Date(),true);
   const stuckFor=async(u:{userId:string})=>db.notification.count({where:{organizationId:org,userId:u.userId,type:'production.stage_stuck'}});
   expect(await stuckFor(planner)).toBe(1);
   expect(await stuckFor(viewer)).toBe(0);
   await notes.sweep(org,new Date(),true);
   expect(await stuckFor(planner)).toBe(1);
   // A person hands it off: the queued hand-off is no longer stuck.
   await pipeline.handoff(planner,campaignId,{stage:'strategy'});
   expect((await pipeline.coordination(viewer)).campaigns).toEqual([]);
  }finally{
   await db.notification.deleteMany({where:{organizationId:{in:[org,other]}}});
   await db.$disconnect();
  }
 },90000);
});
