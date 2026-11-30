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
   const campaigns=new CampaignService(db as any,new OutboxService(db as any));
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
  }finally{
   await db.$executeRawUnsafe('DELETE FROM "MarketingPurchase" WHERE "organizationId"=$1',org).catch(()=>{});
   await db.$disconnect();
  }
 });
});
