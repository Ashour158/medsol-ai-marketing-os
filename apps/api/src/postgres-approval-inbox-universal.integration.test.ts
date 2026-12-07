import {integrationRuntime} from './integration-runtime.test-helper.js';
import {randomUUID} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {describe,expect,it,vi} from 'vitest';
import {ApprovalService,createGovernedApproval} from './approval.service.js';
import type {MarketingWorkflowService} from './marketing-workflow.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {withMarketingTenant} from './prisma.service.js';
import {reviewQuarterObjective} from './quarterly-planning.js';
import {APPROVAL_INBOX_RULES,inboxSubjects} from './approval-inbox-types.js';

type Item={id:string;objectType:string;title:string|null;canVote:boolean;canDecideInWorkspace:boolean;decideIn:string;workspacePath:string};

describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('PostgreSQL universal approvals inbox',()=>{
 it('lists every pending approval the viewer may decide, decides only shared-path types and links governed ones to their owner',async()=>{
  const db=new PrismaClient();
  const organizationId='inbox-'+randomUUID();
  try{
   await db.organization.create({data:{id:organizationId,name:'Inbox test tenant'}});
   const f=await withMarketingTenant(db,organizationId,async tx=>{
    const person=(name:string,role:string)=>tx.user.create({data:{organizationId,name,email:name.toLowerCase()+'@example.invalid',role,oidcSubject:name.toLowerCase()}});
    const maker=await person('Maker','CMO'),reviewer=await person('Reviewer','CMO'),manager=await person('Manager','MARKETING_MANAGER');
    const brand=await tx.brand.create({data:{organizationId,name:'Brand',slug:'brand',createdBy:maker.id}});
    const objective=await tx.marketingObjective.create({data:{organizationId,name:'Grow clinic referrals',description:'Quarter goal',period:'2026-Q4',
     createdBy:maker.id,ownerUserId:maker.id,target:'+20% referrals',status:'DRAFT'}});
    const campaign=await tx.campaign.create({data:{organizationId,objectiveId:objective.id,name:'Spring launch',code:'SPRING',brandId:brand.id,status:'APPROVAL_PENDING',riskLevel:'R1'}});
    await tx.auditEvent.create({data:{organizationId,actorType:'HUMAN',actorId:maker.id,action:'CAMPAIGN_CREATED',objectType:'Campaign',objectId:campaign.id,correlationId:campaign.id}});
    const campaignApproval=await tx.approval.create({data:{organizationId,objectType:'Campaign',objectId:campaign.id,requestedBy:maker.id,riskLevel:'R1',requiredAuthority:'HUMAN_MARKETING_AUTHORITY'}});
    const unknown=await createGovernedApproval(tx,{organizationId,objectType:'FutureGovernedThing',objectId:'future-1',scopeDigest:'d',requestedBy:maker.id,
     requiredAuthority:'HUMAN_MARKETING_AUTHORITY',riskLevel:'R1',scope:{}});
    return {maker,reviewer,manager,objective,campaign,campaignApproval,unknown};
   });
   const id=(u:{id:string;email:string;role:string;oidcSubject:string|null}):VerifiedIdentity=>({organizationId,userId:u.id,email:u.email,role:u.role,subject:u.oidcSubject!});
   const maker=id(f.maker),reviewer=id(f.reviewer),manager=id(f.manager);
   await withMarketingTenant(integrationRuntime,organizationId,tx=>reviewQuarterObjective(tx,maker,f.objective.id,{action:'SUBMIT'}));
   const approvals=new ApprovalService(integrationRuntime,{completeAfterApproval:vi.fn(),blockAfterApprovalRejection:vi.fn()} as unknown as MarketingWorkflowService);
   const page=async(who:VerifiedIdentity,view:'mine'|'all')=>(await approvals.inbox(who,{view})).items as unknown as Item[];

   const mine=await page(reviewer,'mine');
   expect(mine.map(i=>i.objectType).sort()).toEqual(['Campaign','Governed:QuarterObjective']);
   expect(mine.find(i=>i.objectType==='Governed:QuarterObjective')).toMatchObject({title:'Grow clinic referrals',canVote:false,canDecideInWorkspace:true,
    decideIn:'WORKSPACE',workspacePath:'/app/goals#quarterly-objectives'});
   expect(mine.find(i=>i.objectType==='Campaign')).toMatchObject({title:'Spring launch',canVote:true,canDecideInWorkspace:false,decideIn:'INBOX'});
   // Maker ≠ checker, the owner's permission and unknown types: never "waiting for" these viewers.
   expect(await page(maker,'mine')).toEqual([]);
   expect((await page(manager,'mine')).map(i=>i.objectType)).toEqual([]);
   const everything=await page(reviewer,'all');
   expect(everything.find(i=>i.id===f.unknown.id)).toMatchObject({canVote:false,canDecideInWorkspace:false});

   // The shared decide path refuses governed approvals, so the inbox can never skip the owner's state change.
   const objectiveApproval=mine.find(i=>i.objectType==='Governed:QuarterObjective')!;
   await expect(approvals.approve({organizationId,approverUserId:reviewer.userId,commandId:randomUUID(),correlationId:randomUUID(),approvalId:objectiveApproval.id,
    decision:'APPROVED',rationale:'Looks right'},reviewer)).rejects.toThrow('Decide this approval in its own workspace');
   await withMarketingTenant(integrationRuntime,organizationId,tx=>reviewQuarterObjective(tx,reviewer,f.objective.id,{action:'APPROVED',rationale:'Target agreed'}));
   expect(await withMarketingTenant(db,organizationId,tx=>tx.marketingObjective.findFirstOrThrow({where:{id:f.objective.id}}))).toMatchObject({status:'ACTIVE'});
   await expect(approvals.approve({organizationId,approverUserId:reviewer.userId,commandId:randomUUID(),correlationId:randomUUID(),approvalId:f.campaignApproval.id,
    decision:'APPROVED',rationale:'Independent review'},reviewer)).resolves.toMatchObject({decision:'APPROVED'});
   expect(await page(reviewer,'mine')).toEqual([]);
   // Every registered title/maker source is a valid tenant query (RLS on, no Prisma field errors).
   const rows=Object.keys(APPROVAL_INBOX_RULES).map(objectType=>({objectType,objectId:randomUUID(),scope:{}}));
   const subjects=await withMarketingTenant(integrationRuntime,organizationId,tx=>inboxSubjects(tx,organizationId,[...rows,{objectType:'Governed:QuarterObjective',objectId:f.objective.id,scope:{}}]));
   expect(subjects.title('Governed:QuarterObjective',f.objective.id)).toBe('Grow clinic referrals');
   expect(subjects.makers('Governed:QuarterObjective',f.objective.id)).toEqual([f.maker.id]);
  }finally{await db.$disconnect();}
 });
});
