import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {CampaignService} from './campaign.service.js';
import {OutboxService} from './outbox.service.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
describe.skipIf(!enabled)('PostgreSQL E06/WF65 campaign phase gates and portfolio',()=>{
 it('blocks production until an approved budget line and KPI target exist, then reports budget against spend on the board',async()=>{
  const db=new PrismaClient(),org='integration-'+randomUUID(),other='integration-'+randomUUID();
  try{
   await db.$connect();
   await db.organization.createMany({data:[{id:org,name:'Portfolio org'},{id:other,name:'Other tenant'}]});
   const author=await db.user.create({data:{organizationId:org,email:'a-'+randomUUID()+'@example.com',name:'Author',role:'CMO'}});
   const objective=await db.marketingObjective.create({data:{organizationId:org,name:'Awareness',description:'Portfolio test'}});
   const campaigns=new CampaignService(integrationRuntime,new OutboxService(integrationRuntime));
   const created=await campaigns.create({commandId:randomUUID(),correlationId:randomUUID(),organizationId:org,objectiveId:objective.id,
    code:'PF_'+randomUUID().replace(/-/g,'').slice(0,10).toUpperCase(),name:'Portfolio campaign',riskLevel:'R1'},author.id) as {campaignId:string};
   await db.campaign.update({where:{id:created.campaignId},data:{status:'PLANNING'}});
   const move=async()=>{const c=await db.campaign.findUniqueOrThrow({where:{id:created.campaignId}});
    return campaigns.transition({commandId:randomUUID(),correlationId:randomUUID(),organizationId:org,campaignId:c.id,to:'IN_PRODUCTION',expectedVersion:c.version},author.id);};
   await expect(move()).rejects.toThrow(/approved budget line.*KPI target/);
   const line={organizationId:org,year:2026,quarter:4,program:'Brand',tactic:'Social',campaignId:created.campaignId,market:'EG',channel:'SOCIAL',currency:'EGP',plannedMinor:250_000,createdBy:author.id};
   await db.marketingPlanLine.create({data:{...line,status:'DRAFT'}});
   await db.marketingKpiTarget.create({data:{organizationId:org,objectiveId:objective.id,campaignId:created.campaignId,name:'Leads',unit:'count',direction:'UP',baseline:0,target:50,period:'2026-Q4'}});
   await expect(move()).rejects.toThrow(/approved budget line/);
   const approved=await db.marketingPlanLine.create({data:{...line,status:'APPROVED'}});
   await db.marketingPurchase.create({data:{organizationId:org,planLineId:approved.id,title:'Design agency',status:'PO_RECORDED',committedMinor:100_000,actualMinor:40_000,quotes:[],requestedBy:author.id}});
   await expect(move()).resolves.toMatchObject({status:'IN_PRODUCTION'});

   const board=await campaigns.portfolio(org);
   const row=board.campaigns.find(c=>c.campaignId===created.campaignId)!;
   expect(row.money).toEqual({currency:'EGP',plannedMinor:250_000,committedMinor:100_000,actualMinor:40_000});
   expect(row.results.status).toBe('NO_DATA');
   expect(row.moves.map(m=>m.to)).toEqual(['REVIEW']);
   expect(board.resultsAreAttributed).toBe(false);
   expect((await campaigns.portfolio(other)).campaigns).toEqual([]);
   // A tenant that requires an approved strategy cannot send a campaign without one for approval.
   const strict=await campaigns.create({commandId:randomUUID(),correlationId:randomUUID(),organizationId:org,objectiveId:objective.id,
    code:'PS_'+randomUUID().replace(/-/g,'').slice(0,10).toUpperCase(),name:'Strict campaign',riskLevel:'R2'},author.id) as {campaignId:string};
   await db.campaign.update({where:{id:strict.campaignId},data:{status:'PROPOSED'}});
   await db.settingsDocument.create({data:{organizationId:org,scope:'ORGANIZATION',scopeRef:'',values:{'approvals.requireApprovedStrategy':true},updatedBy:author.id}});
   const sendForApproval=async()=>{const c=await db.campaign.findUniqueOrThrow({where:{id:strict.campaignId}});
    return campaigns.transition({commandId:randomUUID(),correlationId:randomUUID(),organizationId:org,campaignId:c.id,to:'APPROVAL_PENDING',expectedVersion:c.version},author.id);};
   await expect(sendForApproval()).rejects.toThrow(/approved strategy plan/);
   expect(await db.approval.count({where:{organizationId:org,objectId:strict.campaignId}})).toBe(0);
   expect((await campaigns.portfolio(org)).campaigns.find(c=>c.campaignId===strict.campaignId)!.moves[0]).toMatchObject({to:'APPROVAL_PENDING',ready:false});
   await db.governedProfile.create({data:{organizationId:org,kind:'CAMPAIGN_STRATEGY',scopeKey:strict.campaignId,version:1,status:'APPROVED',content:{},digest:'sha256:'+'0'.repeat(64),submittedBy:author.id}});
   await expect(sendForApproval()).resolves.toMatchObject({status:'APPROVAL_PENDING'});
   // Rework: a pending decision cannot be bypassed; after a rejection the campaign returns to Proposed and can be resubmitted.
   const backToProposal=async()=>{const c=await db.campaign.findUniqueOrThrow({where:{id:strict.campaignId}});
    return campaigns.transition({commandId:randomUUID(),correlationId:randomUUID(),organizationId:org,campaignId:c.id,to:'PROPOSED',expectedVersion:c.version},author.id);};
   await expect(backToProposal()).rejects.toThrow(/sent it back/);
   await db.approval.updateMany({where:{organizationId:org,objectId:strict.campaignId,decision:'PENDING'},data:{decision:'REJECTED',decidedAt:new Date()}});
   await expect(backToProposal()).resolves.toMatchObject({status:'PROPOSED'});
   await expect(sendForApproval()).resolves.toMatchObject({status:'APPROVAL_PENDING'});
   expect(await db.approval.count({where:{organizationId:org,objectId:strict.campaignId,decision:'PENDING'}})).toBe(1);
   // A request that lapses (approvals.expiryHours) can be returned for rework; the system records it as rejected, audited.
   const pending=await db.approval.findFirstOrThrow({where:{organizationId:org,objectId:strict.campaignId,decision:'PENDING'}});
   expect(pending.scopeExpiresAt!.getTime()).toBeGreaterThan(Date.now()+71*3_600_000);
   await db.approval.update({where:{id:pending.id},data:{scopeExpiresAt:new Date(Date.now()-1000)}});
   await expect(backToProposal()).resolves.toMatchObject({status:'PROPOSED'});
   expect(await db.approval.findUniqueOrThrow({where:{id:pending.id}})).toMatchObject({decision:'REJECTED',decidedBy:'SYSTEM:approval-expiry'});
   expect(await db.auditEvent.count({where:{organizationId:org,action:'APPROVAL_EXPIRED',objectId:pending.id}})).toBe(1);
  }finally{
   await db.$executeRawUnsafe('DELETE FROM "MarketingPurchase" WHERE "organizationId"=$1',org).catch(()=>{});
   await db.$disconnect();
  }
 });
});
