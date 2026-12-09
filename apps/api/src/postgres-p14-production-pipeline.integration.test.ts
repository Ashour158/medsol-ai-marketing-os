import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {GovernedProfileService} from './k6-profiles.service.js';
import {CampaignStrategyService} from './campaign-strategy.service.js';
import {ProductionPipelineService} from './production-pipeline.service.js';
import {BrainHandoffConsumer} from './brain-handoff-consumer.service.js';
import {BrainRunExecutorService} from './brain-run-executor.service.js';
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

/** Blueprint v2.8 Part XIV brain pipeline: approved output becomes the next stage's declared input; humans decide every gate. */
describe.skipIf(!enabled)('Part XIV PostgreSQL: production pipeline and brain handoffs',()=>{
 it('refuses unapproved upstream, hands off approved output once, audits, and stays tenant-isolated',async()=>{
  const db=new PrismaClient();
  const org='p14p-'+randomUUID(),other='p14p-other-'+randomUUID();
  const mk=(role:string,o=org)=>{const id='p14p-'+role.toLowerCase()+'-'+randomUUID();return{userId:id,organizationId:o,role,email:id+'@example.invalid',subject:'oidc-'+id};};
  const planner=mk('ADMIN'),approver=mk('ADMIN'),viewer=mk('VIEWER'),foreign=mk('ADMIN',other);
  const probe='p14p_rls_'+randomUUID().replace(/-/g,'').slice(0,12);
  try{
   await db.organization.createMany({data:[{id:org,name:'P14'},{id:other,name:'P14 other'}]});
   await db.user.createMany({data:[planner,approver,viewer,foreign].map(u=>({id:u.userId,organizationId:u.organizationId,email:u.email,name:u.userId,role:u.role,oidcSubject:u.subject}))});
   for(const u of [planner,approver,viewer,foreign])await hydrateIdentityForTest(db,u);
   const campaignId=await withMarketingTenant(db,org,async tx=>{
    const o=await tx.marketingObjective.create({data:{id:randomUUID(),organizationId:org,name:'Grow bookings',description:'Quarterly growth'}});
    return (await tx.campaign.create({data:{id:randomUUID(),organizationId:org,code:'SPRING',name:'Spring launch',objectiveId:o.id}})).id;});
   const pipeline=new ProductionPipelineService(integrationRuntime),consumer=new BrainHandoffConsumer(integrationRuntime);
   const newRun=(stage:string)=>withMarketingTenant(db,org,tx=>tx.brainRun.create({data:{organizationId:org,commandKey:'k-'+randomUUID(),correlationId:randomUUID(),
    input:{campaignId,pipelineStage:stage,requestedOutcome:'Draft copy'}}}));
   const ledger:any={get:async(o:string,id:string)=>({...(await withMarketingTenant(db,o,tx=>tx.brainRun.findFirstOrThrow({where:{organizationId:o,id}}))),steps:[]})};
   const executor=new BrainRunExecutorService(integrationRuntime,{} as any,ledger);

   // No approved strategy: AI production is refused before the run is claimed, and the refusal is audited.
   const r0=await newRun('copy');
   await expect(executor.execute(org,r0.id)).rejects.toThrow('blocked until');
   expect((await ledger.get(org,r0.id)).status).toBe('PENDING');
   await expect(pipeline.view(foreign,campaignId)).rejects.toThrow('Campaign not found');
   await expect(pipeline.handoff(viewer,campaignId,{stage:'strategy'})).rejects.toThrow('campaign:edit');
   await expect(pipeline.handoff(planner,campaignId,{stage:'strategy'})).rejects.toThrow('not approved yet');

   // Strategy approved by an independent approver through the existing governed-profile owner.
   const strategy=new CampaignStrategyService(integrationRuntime,new GovernedProfileService(integrationRuntime));
   const saved=await strategy.save(planner,campaignId,{expectedVersion:0,strategy:plan});
   await strategy.submit(planner,campaignId,saved.id);
   await expect(strategy.decide(planner,campaignId,saved.id,{decision:'APPROVED',rationale:'Looks right to me'})).rejects.toThrow();
   await strategy.decide(approver,campaignId,saved.id,{decision:'APPROVED',rationale:'Independent review complete'});
   const v1=await pipeline.view(viewer,campaignId);
   expect(v1.stages.map(s=>s.state)).toEqual(['APPROVED','NOT_STARTED','BLOCKED','BLOCKED','BLOCKED','BLOCKED']);
   expect(v1).toMatchObject({journey:{scheduleStatus:null,reportStatus:null},strategyApproved:true,autoApproval:false,externalEffectsAuthorized:false,canHandoff:false});

   // Copy run still refused: its declared input (the brief) is not approved.
   const r1=await newRun('copy');
   await expect(executor.execute(org,r1.id)).rejects.toThrow('brief output is not approved');

   // Handoff: one outbox event; the consumer records it and opens the brief work item with the approved strategy attached.
   const h=await pipeline.handoff(planner,campaignId,{stage:'strategy'});
   expect(h).toMatchObject({queued:true,externalEffectsAuthorized:false});
   expect(await pipeline.handoff(planner,campaignId,{stage:'strategy'})).toMatchObject({queued:false,alreadyHandedOff:true});
   const ev=await withMarketingTenant(db,org,tx=>tx.outboxEvent.findFirstOrThrow({where:{organizationId:org,eventId:h.eventId}}));
   const published={eventId:ev.eventId,organizationId:org,eventType:ev.eventType,aggregateType:ev.aggregateType,aggregateId:ev.aggregateId,version:ev.version,payload:ev.payload,correlationId:ev.correlationId};
   await consumer.publish(published);await consumer.publish(published);
   const items=await withMarketingTenant(db,org,tx=>tx.marketingWorkRequest.findMany({where:{organizationId:org,serviceId:'PRODUCTION_PIPELINE'}}));
   expect(items).toHaveLength(1);
   expect(items[0]!.details).toMatchObject({campaignId,stage:'brief',fromStage:'strategy',humanApprovalRequired:true,externalEffectsAuthorized:false,
    declaredInput:{stage:'strategy',status:'APPROVED',approvedRef:saved.id,output:{profileId:saved.id}}});
   expect(items[0]!.status).toBe('NEW');
   await withMarketingTenant(db,org,tx=>tx.marketingCampaignCloseout.create({data:{
    organizationId:org,campaignId,createdBy:planner.userId,snapshot:{},lessons:[],obligations:'',status:'IN_REVIEW',
   }}));
   const v2=await pipeline.view(viewer,campaignId);
   expect(v2.journey).toEqual({scheduleStatus:null,reportStatus:'IN_REVIEW'});
   expect(v2.stages[0]!.handoffRecorded).toBe(true);expect(v2.stages[1]!.state).toBe('DRAFT');expect(v2.workItems).toHaveLength(1);

   // The brief's owner accepts delivery (simulated here); the copy run now starts with the approved brief as declared input.
   await withMarketingTenant(db,org,tx=>tx.marketingWorkRequest.update({where:{id:items[0]!.id},data:{status:'DELIVERY_ACCEPTED'}}));
   const r2=await newRun('copy');
   await executor.execute(org,r2.id);
   expect((await ledger.get(org,r2.id)).status).toBe('RUNNING');

   const audits=await withMarketingTenant(db,org,tx=>tx.auditEvent.findMany({where:{organizationId:org},select:{action:true,objectId:true}}));
   const actions=audits.map(a=>a.action);
   expect(actions.filter(a=>a==='BRAIN_RUN_PIPELINE_REFUSED')).toHaveLength(2);
   expect(actions).toEqual(expect.arrayContaining(['PRODUCTION_HANDOFF_REQUESTED','PRODUCTION_HANDOFF_RECORDED']));
   expect(actions.filter(a=>a==='PRODUCTION_HANDOFF_RECORDED')).toHaveLength(1);
   const notes=await withMarketingTenant(db,org,tx=>tx.outboxEvent.count({where:{organizationId:org,eventType:'production.handoff.ready'}}));
   expect(notes).toBe(1);

   // FORCE RLS: a non-bypass role sees nothing without a tenant and nothing of this tenant from another.
   await db.$executeRawUnsafe(`CREATE ROLE ${probe} NOLOGIN NOSUPERUSER NOBYPASSRLS`);
   await db.$executeRawUnsafe(`GRANT SELECT ON "MarketingWorkRequest","OutboxEvent" TO ${probe}`);
   const counts=await db.$transaction(async tx=>{
    await tx.$executeRawUnsafe(`SET LOCAL ROLE ${probe}`);
    const none=await tx.$queryRawUnsafe<{n:bigint}[]>(`SELECT count(*)::bigint AS n FROM "MarketingWorkRequest" WHERE "serviceId"='PRODUCTION_PIPELINE'`);
    await tx.$executeRawUnsafe(`SELECT set_config('app.marketing_tenant_id','${other}',true)`);
    const foreignSees=await tx.$queryRawUnsafe<{n:bigint}[]>(`SELECT count(*)::bigint AS n FROM "OutboxEvent" WHERE "eventType"='PRODUCTION_STAGE_APPROVED'`);
    await tx.$executeRawUnsafe(`SELECT set_config('app.marketing_tenant_id','${org}',true)`);
    const mine=await tx.$queryRawUnsafe<{n:bigint}[]>(`SELECT count(*)::bigint AS n FROM "MarketingWorkRequest" WHERE "serviceId"='PRODUCTION_PIPELINE'`);
    return[Number(none[0]!.n),Number(foreignSees[0]!.n),Number(mine[0]!.n)];
   });
   expect(counts).toEqual([0,0,1]);
  }finally{
   await db.$executeRawUnsafe(`DROP OWNED BY ${probe}`).catch(()=>undefined);
   await db.$executeRawUnsafe(`DROP ROLE IF EXISTS ${probe}`).catch(()=>undefined);
   await db.$disconnect();
  }
 },60_000);
});
