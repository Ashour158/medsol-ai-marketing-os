import {describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import type {CampaignStatus} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {CampaignService} from '../campaign.service.js';
import {OutboxService} from '../outbox.service.js';
import {LaunchSpineOperations} from './launch-spine.js';
import {resolveEffectivePermissions} from '../effective-permissions.js';
import {withMarketingTenant} from '../prisma.service.js';
import {integrationRuntime} from '../integration-runtime.test-helper.js';

/**
 * The seam between the launch spine and the campaign service, against a real PostgreSQL and the restricted
 * application role (MARKETING_DB_INTEGRATION=1, MARKETING_INTEGRATION_RUNTIME_DATABASE_URL pointing at a
 * NOSUPERUSER NOBYPASSRLS NOCREATEROLE login).
 *
 * Why this file exists: every other launch-spine test exercises a pure function. The boundaries themselves -
 * the spine calling CampaignService.transition inside its own tenant transaction - had only ever been
 * typechecked. That is the defect class this repository keeps producing, a check that passes on the input it
 * never actually exercised, so the seam gets its own test against the database that decides the answer.
 *
 * What it pins, in both directions: a move the service accepts lands with one audit row and one outbox event,
 * and a move the service refuses leaves the campaign exactly where it was with no audit row and no event.
 */
const enabled=process.env.MARKETING_DB_INTEGRATION==='1';

async function identityFor(userId:string,organizationId:string){
 const actor={
  userId, organizationId, email:userId+'@example.invalid', role:'ADMIN', subject:'subject-'+userId,
};
 await withMarketingTenant(integrationRuntime,organizationId,tx=>resolveEffectivePermissions(tx,actor));
 return actor;
}

/** A tenant with one brand, one active objective and one campaign at the given status. */
async function seedCampaign(db:PrismaClient,status:CampaignStatus){
  const suffix=randomUUID();
  const organizationId='spine-'+suffix, brandId='spine-brand-'+suffix, userId='spine-user-'+suffix;
  const objectiveId='spine-objective-'+suffix, campaignId='spine-campaign-'+suffix;
  await db.organization.create({data:{id:organizationId,name:'Launch spine seam tenant'}});
  await db.brand.create({data:{id:brandId,organizationId,slug:'spine-'+suffix,name:'Spine Brand',createdBy:userId}});
  await db.user.create({data:{id:userId,organizationId,email:userId+'@example.invalid',name:'Spine Operator',role:'ADMIN',oidcSubject:'subject-'+userId}});
  await db.marketingObjective.create({data:{id:objectiveId,organizationId,name:'Referral awareness',
    description:'Seam test objective',status:'ACTIVE',createdBy:userId}});
  await db.campaign.create({data:{id:campaignId,organizationId,code:'SPINE-'+suffix.slice(0,8),
    name:'Seam campaign',brandId,objectiveId,status,riskLevel:'R2'}});
  return {organizationId,brandId,userId,objectiveId,campaignId};
}

/** The spine, wired the way the module wires it: the real campaign service, not a stub. */
function spine(){
  const campaigns=new CampaignService(integrationRuntime,new OutboxService(integrationRuntime));
  return new LaunchSpineOperations(integrationRuntime,campaigns);
}

const auditRows=(db:PrismaClient,organizationId:string,campaignId:string)=>
  db.auditEvent.count({where:{organizationId,objectType:'Campaign',objectId:campaignId,action:'CAMPAIGN_STATUS_CHANGED'}});
const outboxRows=(db:PrismaClient,organizationId:string,campaignId:string)=>
  db.outboxEvent.count({where:{organizationId,aggregateType:'Campaign',aggregateId:campaignId,eventType:'CampaignStatusChanged'}});

describe('the launch spine against real PostgreSQL and the restricted role',()=>{
  it.skipIf(!enabled)('reads a campaign through the tenant transaction and reports where the loop is',async()=>{
    const db=new PrismaClient(),{organizationId,userId,campaignId}=await seedCampaign(db,'IDEA');
    try{
      const state=await spine().next(await identityFor(userId,organizationId),campaignId);
      // A read that ran outside the tenant transaction would find no row at all under this role, so the
      // fact that these fields came back is the assertion that the tenant scope was set.
      expect(state.campaignId).toBe(campaignId);
      expect(state.stage).toBe('brief');
      expect(state.statusLabel).toBe('Idea');
      expect(state.simulated).toBe(true);
      expect(state.degraded).toBeNull();
      expect(await auditRows(db,organizationId,campaignId)).toBe(0);
    }finally{await db.$disconnect();}
  },60_000);

  it.skipIf(!enabled)('moves a campaign through the service and leaves exactly one audit row and one outbox event',async()=>{
    const db=new PrismaClient(),{organizationId,userId,campaignId}=await seedCampaign(db,'IDEA');
    try{
      const commandId=randomUUID();
      const state=await spine().advance(await identityFor(userId,organizationId),campaignId,{commandId,to:'ASSESSMENT'});
      expect(state.status).toBe('ASSESSMENT');
      expect(state.stage).toBe('brief');
      expect(await auditRows(db,organizationId,campaignId)).toBe(1);
      expect(await outboxRows(db,organizationId,campaignId)).toBe(1);
      const audit=await db.auditEvent.findFirstOrThrow({where:{organizationId,objectType:'Campaign',objectId:campaignId,
        action:'CAMPAIGN_STATUS_CHANGED'},select:{actorType:true,actorId:true,after:true}});
      expect(audit.actorType).toBe('HUMAN');
      expect(audit.actorId).toBe(userId);
    }finally{await db.$disconnect();}
  },60_000);

  it.skipIf(!enabled)('a replayed move does not move the campaign twice or write a second audit row',async()=>{
    const db=new PrismaClient(),{organizationId,userId,campaignId}=await seedCampaign(db,'IDEA');
    try{
      const commandId=randomUUID();
      const actor=await identityFor(userId,organizationId);
      await spine().advance(actor,campaignId,{commandId,to:'ASSESSMENT'});
      const replay=await spine().advance(actor,campaignId,{commandId,to:'ASSESSMENT'});
      expect(replay.status).toBe('ASSESSMENT');
      expect(await auditRows(db,organizationId,campaignId)).toBe(1);
      expect(await outboxRows(db,organizationId,campaignId)).toBe(1);
    }finally{await db.$disconnect();}
  },60_000);

  it.skipIf(!enabled)('a boundary stopped by a gate says where it stopped, as fields and not only a sentence',async()=>{
    const db=new PrismaClient(),{organizationId,userId,campaignId}=await seedCampaign(db,'APPROVED');
    try{
      // Production has blocking gates in campaign-phase.ts (strategy, plan lines, KPI targets, copy), but only
      // from PLANNING onwards: the first hop, APPROVED -> PLANNING, is allowed and commits. This is the case that
      // proves the walk is not atomic, so the assertion is what actually happens rather than what would be tidy.
      const commandId=randomUUID(),actor=await identityFor(userId,organizationId);
      const failure=await spine().startProduction(actor,campaignId,{commandId})
        .then(()=>null,error=>error as {getResponse?:()=>unknown; message?:string});
      expect(failure).not.toBeNull();
      const row=await db.campaign.findFirstOrThrow({where:{organizationId,id:campaignId},select:{status:true}});
      expect(row.status).toBe('PLANNING');
      // The hop that landed published its own audit row and outbox event; a downstream consumer will see the
      // intermediate state, which is the part a caller has to be able to reason about.
      expect(await auditRows(db,organizationId,campaignId)).toBe(1);
      expect(await outboxRows(db,organizationId,campaignId)).toBe(1);
      // Machine-readable, so a screen or a retry can act on it without parsing prose.
      const body=failure?.getResponse?.() as Record<string,unknown>|undefined;
      expect(body).toBeDefined();
      expect(body?.campaignId).toBe(campaignId);
      expect(body?.movedSteps).toBe(1);
      expect(body?.totalSteps).toBe(2);
      expect(body?.currentStatus).toBe('PLANNING');
      expect(body?.refusedStep).toBe('IN_PRODUCTION');
      expect(typeof body?.reason).toBe('string');
      // Replaying must still encounter the production gate, not reuse the planning receipt.
      await expect(spine().startProduction(actor,campaignId,{commandId})).rejects.toMatchObject({
        response:{movedSteps:0,currentStatus:'PLANNING',refusedStep:'IN_PRODUCTION'}
      });
      expect(await auditRows(db,organizationId,campaignId)).toBe(1);
      expect(await outboxRows(db,organizationId,campaignId)).toBe(1);
    }finally{await db.$disconnect();}
  },60_000);

  it.skipIf(!enabled)('a boundary with nothing to do reports the state back and writes nothing',async()=>{
    const db=new PrismaClient(),{organizationId,userId,campaignId}=await seedCampaign(db,'IDEA');
    try{
      // IDEA cannot reach production without an approval, so stagePath returns nothing: not an error, and
      // not a write.
      const state=await spine().startProduction(await identityFor(userId,organizationId),campaignId,{commandId:randomUUID()});
      expect(state.status).toBe('IDEA');
      expect(await auditRows(db,organizationId,campaignId)).toBe(0);
      expect(await outboxRows(db,organizationId,campaignId)).toBe(0);
    }finally{await db.$disconnect();}
  },60_000);

  it.skipIf(!enabled)('another tenant cannot read or move this campaign',async()=>{
    const db=new PrismaClient(),{organizationId,userId,campaignId}=await seedCampaign(db,'IDEA');
    const other=await seedCampaign(db,'IDEA');
    try{
      await expect(spine().next(await identityFor(other.userId,other.organizationId),campaignId)).rejects.toThrow();
      await expect(spine().advance(await identityFor(other.userId,other.organizationId),campaignId,
        {commandId:randomUUID(),to:'ASSESSMENT'})).rejects.toThrow();
      expect(await auditRows(db,organizationId,campaignId)).toBe(0);
    }finally{await db.$disconnect();}
  },60_000);
});

it.skipIf(!enabled)('enforces same-tenant brand grants on reads and transitions',async()=>{
 const db=new PrismaClient(),{organizationId,userId,campaignId,brandId}=await seedCampaign(db,'IDEA');
 try{
  await db.user.update({where:{id:userId},data:{brandIds:[]}});
  const denied=await identityFor(userId,organizationId);
  await expect(spine().next(denied,campaignId)).rejects.toThrow();
  await expect(spine().advance(denied,campaignId,{commandId:randomUUID(),to:'ASSESSMENT'})).rejects.toThrow();
  await expect(spine().startProduction(denied,campaignId,{commandId:randomUUID()})).rejects.toThrow();
  expect(await auditRows(db,organizationId,campaignId)).toBe(0);
  expect(await outboxRows(db,organizationId,campaignId)).toBe(0);
  await db.user.update({where:{id:userId},data:{brandIds:[brandId]}});
  const allowed=await identityFor(userId,organizationId);
  expect((await spine().next(allowed,campaignId)).status).toBe('IDEA');
  expect((await spine().advance(allowed,campaignId,{commandId:randomUUID(),to:'ASSESSMENT'})).status).toBe('ASSESSMENT');
  expect(await auditRows(db,organizationId,campaignId)).toBe(1);
  expect(await outboxRows(db,organizationId,campaignId)).toBe(1);
 }finally{await db.$disconnect();}
},60_000);
