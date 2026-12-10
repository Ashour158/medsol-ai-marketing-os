import {integrationRuntime} from './integration-runtime.test-helper.js';
import {randomUUID} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {describe,expect,it,vi} from 'vitest';
import {ApprovalService} from './approval.service.js';
import {isBrandAwareRoute} from './brand-access.js';
import {CampaignService} from './campaign.service.js';
import {resolveEffectivePermissions,requestBrandScope} from './effective-permissions.js';
import {MarketingReadService} from './marketing-read.service.js';
import type {MarketingWorkflowService} from './marketing-workflow.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {OutboxService} from './outbox.service.js';
import {withMarketingTenant,type PrismaService} from './prisma.service.js';

describe('R5e brand route inventory',()=>{
 it('opens only the routes that apply a daily brand policy',()=>{
  expect(isBrandAwareRoute('GET','/marketing/campaigns/example/phase')).toBe(true);
  expect(isBrandAwareRoute('POST','/marketing/copy-variants/example/action')).toBe(true);
  expect(isBrandAwareRoute('GET','/marketing/campaigns/example/strategy')).toBe(false);
  expect(isBrandAwareRoute('POST','/marketing/admin/users/invite')).toBe(false);
  expect(isBrandAwareRoute('POST','/marketing/publications/example/simulate')).toBe(false);
 });
});
describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('PostgreSQL R5e brand boundary',()=>{
 it('allows Brand A and rejects Brand B in portfolio, detail, transitions and approvals',async()=>{
  const db=new PrismaClient(),prisma=db as unknown as PrismaService;
  const organizationId='r5e-'+randomUUID();
  try{
   await db.organization.create({data:{id:organizationId,name:'Isolated test tenant'}});
   const fixture=await withMarketingTenant(db,organizationId,async tx=>{
    const creator=await tx.user.create({data:{organizationId,name:'Maker',email:'maker@example.invalid',role:'ADMIN',oidcSubject:'maker'}});
    const a=await tx.brand.create({data:{organizationId,name:'Brand A',slug:'a',createdBy:creator.id}});
    const b=await tx.brand.create({data:{organizationId,name:'Brand B',slug:'b',createdBy:creator.id}});
    const member=await tx.user.create({data:{organizationId,name:'Brand reviewer',email:'reviewer@example.invalid',role:'CMO',oidcSubject:'reviewer',brandIds:[a.id]}});
    const goal=await tx.marketingObjective.create({data:{organizationId,name:'Objective',description:'Rehearse scope'}});
    async function campaign(brandId:string,code:string){
     const row=await tx.campaign.create({data:{organizationId,objectiveId:goal.id,name:code,code,brandId,status:'APPROVAL_PENDING',riskLevel:'R1'}});
     await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',actorId:creator.id,action:'CAMPAIGN_CREATED',objectType:'Campaign',objectId:row.id,correlationId:row.id}});
     const approval=await tx.approval.create({data:{organizationId,objectType:'Campaign',objectId:row.id,requestedBy:creator.id,riskLevel:'R1',requiredAuthority:'HUMAN_MARKETING_AUTHORITY'}});
     return {id:row.id,approvalId:approval.id};
    }
    const unlinked=await tx.marketingObjective.create({data:{organizationId,name:"Unlinked company objective",description:"First brand campaign"}});
    const newBrand=await tx.brand.create({data:{organizationId,name:"New brand",slug:"new",createdBy:creator.id}});
    return {unlinked,newBrand,a:await campaign(a.id,'A'),b:await campaign(b.id,'B'),member};
   });
   const identity:VerifiedIdentity={organizationId,userId:fixture.member.id,email:fixture.member.email,role:fixture.member.role,subject:'reviewer'};
   await withMarketingTenant(db,organizationId,tx=>resolveEffectivePermissions(tx,identity));
   const scope=requestBrandScope(identity),reads=new MarketingReadService(integrationRuntime),campaigns=new CampaignService(integrationRuntime,new OutboxService(integrationRuntime));
   expect((await reads.campaigns(organizationId,scope)).map(c=>c.id)).toEqual([fixture.a.id]);
   expect((await campaigns.portfolio(organizationId,scope)).campaigns.map(c=>c.campaignId)).toEqual([fixture.a.id]);
   await expect(reads.campaign(organizationId,fixture.b.id,scope)).rejects.toThrow('Campaign not found');
   await expect(campaigns.phase(organizationId,fixture.b.id,scope)).rejects.toThrow('Campaign not found');
   await expect(campaigns.transition({organizationId,campaignId:fixture.b.id,to:'PROPOSED',commandId:randomUUID(),correlationId:randomUUID()},identity.userId,scope)).rejects.toThrow('Campaign not found');
   const newBrandScope=[fixture.newBrand.id];
   const newPortfolio=await campaigns.portfolio(organizationId,newBrandScope);
   expect(newPortfolio).toMatchObject({campaigns:[],objectiveOptions:expect.arrayContaining([expect.objectContaining({id:fixture.unlinked.id})])});
   await expect(campaigns.create({organizationId,code:'FIRST',name:'First scoped campaign',brandId:fixture.newBrand.id,objectiveId:fixture.unlinked.id,riskLevel:'R1',commandId:randomUUID(),correlationId:randomUUID()},identity.userId,newBrandScope)).resolves.toMatchObject({status:'IDEA'});
   const workflows={completeAfterApproval:vi.fn(),blockAfterApprovalRejection:vi.fn()} as unknown as MarketingWorkflowService;
   const approvals=new ApprovalService(integrationRuntime,workflows);
   expect((await approvals.listPending(organizationId,identity)).map(a=>a.id)).toEqual([fixture.a.approvalId]);
   expect((await approvals.inbox(identity,{view:'all'})).items.map(a=>a.id)).toEqual([fixture.a.approvalId]);
   const command={organizationId,approverUserId:identity.userId,commandId:randomUUID(),correlationId:randomUUID(),decision:'APPROVED' as const,rationale:'Independent fixture review'};
   await expect(approvals.approve({...command,approvalId:fixture.b.approvalId},identity)).rejects.toThrow('Approval not found');
   await expect(approvals.approve({...command,approvalId:fixture.a.approvalId},identity)).resolves.toMatchObject({decision:'APPROVED'});
   await expect(approvals.approve({...command,approvalId:fixture.b.approvalId},identity)).rejects.toThrow('Approval not found');
  }finally{await db.$disconnect();}
 });
});
