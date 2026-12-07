// Blueprint: E23/WF11 (Part XV) — results → strategy proposal on PostgreSQL.
import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {createHash,randomUUID} from 'node:crypto';
const sha=()=>'sha256:'+createHash('sha256').update(randomUUID()).digest('hex');
import {GovernedProfileService} from './k6-profiles.service.js';
import {CampaignStrategyService} from './campaign-strategy.service.js';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
const tactic=(id:string,channel:string)=>({id,name:id+' tactic',channel,objective:'Grow qualified bookings',startDate:'2027-03-01',endDate:'2027-03-31',budgetMinor:1_000_000,kpi:{name:'Bookings',target:100,unit:'bookings'}});
const plan={program:'Spring launch program',positioning:'The fastest physio booking for busy adults',currency:'EGP',budgetCapMinor:3_000_000,
 audiences:[{name:'Busy adults',insight:'Need same-week appointments'}],keyMessages:[{message:'Book a physio this week',proofPoint:'Median wait 3 days'}],
 tactics:[tactic('social-launch','SOCIAL'),tactic('email-drip','EMAIL'),tactic('search-ads','SEARCH')],
 scenarios:[{kind:'BASE',assumptions:['Demand stays flat'],expectedOutcome:'300 bookings',probability:0.6},{kind:'DOWNSIDE',assumptions:['Competitor discounts'],expectedOutcome:'200 bookings',probability:0.25}],
 decisions:[{id:'lead-channel',question:'Which channel leads the launch?',options:['Social','Search'],chosen:'Social',rationale:'Awareness is low; social reaches people first',decidedOn:'2026-12-01'}],risks:[]};

describe.skipIf(!enabled)('R8 E23/WF11 PostgreSQL: results → strategy proposal',()=>{
 it('proposes from real leads only, saves an audited DRAFT that still needs an independent approver, and refuses over an open draft',async()=>{
  const db=new PrismaClient(),org='r8f-'+randomUUID(),other='r8f-other-'+randomUUID();
  const mk=(role:string,o=org)=>{const id='r8f-'+role.toLowerCase()+'-'+randomUUID();return{userId:id,organizationId:o,role,email:id+'@example.invalid',subject:'oidc-'+id};};
  const planner=mk('ADMIN'),approver=mk('ADMIN'),foreign=mk('ADMIN',other);
  try{
   await db.organization.createMany({data:[{id:org,name:'R8F'},{id:other,name:'R8F other'}]});
   await db.user.createMany({data:[planner,approver,foreign].map(u=>({id:u.userId,organizationId:u.organizationId,email:u.email,name:u.userId,role:u.role,oidcSubject:u.subject}))});
   for(const u of [planner,approver,foreign])await hydrateIdentityForTest(db,u);
   const campaignId=await withMarketingTenant(db,org,async tx=>{
    const o=await tx.marketingObjective.create({data:{id:randomUUID(),organizationId:org,name:'Grow bookings',description:'Quarterly growth'}});
    return (await tx.campaign.create({data:{id:randomUUID(),organizationId:org,code:'SPRING',name:'Spring launch',objectiveId:o.id,status:'PLANNING'}})).id;});
   const strategy=new CampaignStrategyService(integrationRuntime,new GovernedProfileService(integrationRuntime));
   expect(await strategy.resultsProposal(planner,campaignId)).toMatchObject({status:'NO_APPROVED_STRATEGY',proposed:null});
   const saved=await strategy.save(planner,campaignId,{expectedVersion:0,strategy:plan});
   await strategy.submit(planner,campaignId,saved.id);
   await strategy.decide(approver,campaignId,saved.id,{decision:'APPROVED',rationale:'Independent review complete'});
   // Results: linkedin 12 real leads, email 4 real, search 1 real + 30 simulated (simulated never count).
   await withMarketingTenant(db,org,async tx=>{
    const leads:[string,number,string][]=[['linkedin',12,'REAL'],['email',4,'REAL'],['search',1,'REAL'],['search',30,'SIMULATED']];
    for(const [channel,n,origin] of leads){
     const link=await tx.marketingTrackingLink.create({data:{organizationId:org,code:'r8f'+randomUUID().replace(/-/g,'').slice(0,20),campaignId,channel,destinationUrl:'https://example.invalid/',utm:{},createdBy:planner.userId}});
     for(let i=0;i<n;i++){
      const lead=await tx.marketingLeadRecord.create({data:{organizationId:org,name:'Lead '+i,email:randomUUID()+'@example.invalid',company:'Co',source:'LINK',ownerId:planner.userId,dueAt:new Date(),createdBy:planner.userId}});
      await tx.marketingLeadCapture.create({data:{organizationId:org,linkId:link.id,leadRecordId:lead.id,dedupeKey:sha(),consentPurpose:'MARKETING',consentTextDigest:sha(),name:'Lead '+i,consentAt:new Date(),campaignId,channel,origin}});
     }
    }
   });
   const p=await strategy.resultsProposal(planner,campaignId);
   expect(p).toMatchObject({status:'PROPOSED',basedOnVersion:1,autoApplied:false,requiresHumanApproval:true});
   expect(p.changes).toEqual([expect.objectContaining({tacticId:'search-ads',fromMinor:1_000_000,toMinor:800_000}),expect.objectContaining({tacticId:'social-launch',toMinor:1_200_000})]);
   await expect(strategy.resultsProposal(foreign,campaignId)).rejects.toThrow(/not found/i);
   const draft=await strategy.draftFromResults(planner,campaignId);
   expect(draft).toMatchObject({status:'DRAFT',version:2,requiresHumanApproval:true});
   // The approved plan is unchanged until someone else approves the draft.
   const st=await strategy.state(planner,campaignId);
   expect(st.approved?.version).toBe(1);
   const audit=await withMarketingTenant(db,org,tx=>tx.auditEvent.findFirst({where:{organizationId:org,objectId:draft.id,action:'CAMPAIGN_STRATEGY_DRAFT_SAVED'}}));
   expect(audit?.after).toMatchObject({provenance:{source:'RESULTS_FEEDBACK',basedOnVersion:1,aiGenerated:false}});
   await expect(strategy.draftFromResults(planner,campaignId)).rejects.toThrow(/already open/);
   await strategy.submit(planner,campaignId,draft.id);
   await expect(strategy.decide(planner,campaignId,draft.id,{decision:'APPROVED',rationale:'Approving my own proposal'})).rejects.toThrow();
   await strategy.decide(approver,campaignId,draft.id,{decision:'APPROVED',rationale:'Results justify the move'});
   expect((await strategy.state(planner,campaignId)).approvedSummary?.mediaPlan).toMatchObject({SOCIAL:1_200_000,SEARCH:800_000,EMAIL:1_000_000});
  }finally{await db.$disconnect();}
 },90000);
});
