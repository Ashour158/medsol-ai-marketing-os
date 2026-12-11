import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {withMarketingTenant} from './prisma.service.js';
import {CampaignService} from './campaign.service.js';
import {OutboxService} from './outbox.service.js';
import {ApprovalService} from './approval.service.js';
import {OrgStructureService} from './org-structure.service.js';
import {TenantRolePolicyService} from './tenant-role-policy.service.js';
import {AuthSessionService} from './auth-session.service.js';
import {ModelBudgetService} from './model-budget.service.js';
import {AgentSlaService} from './agent-sla.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
describe.skipIf(!enabled)('PostgreSQL R5b organization structure, approval levels, cover, invitations and sessions',()=>{
 it('routes level 1 to the maker\'s manager (or their cover), opens level 2 after it, and keeps every tenant separate',async()=>{
  const db=new PrismaClient(),org='r5b-'+randomUUID(),other='r5b-other-'+randomUUID();
  const person=async(organizationId:string,label:string,role:string,extra:Record<string,unknown>={}):Promise<VerifiedIdentity>=>{
   const userId=label+'-'+randomUUID().slice(0,8),email=userId+'@example.invalid',subject='oidc-'+userId;
   await withMarketingTenant(db,organizationId,tx=>tx.user.create({data:{id:userId,organizationId,email,name:label,role,oidcSubject:subject,...extra}}));
   return{organizationId,userId,email,role,subject};
  };
  try{
   await db.organization.createMany({data:[{id:org,name:'Hierarchy company'},{id:other,name:'Other company'}]});
   const admin=await person(org,'admin','ADMIN'),maker=await person(org,'maker','MARKETING_MANAGER'),mgr=await person(org,'mgr','CMO'),
    deputy=await person(org,'deputy','CMO'),director=await person(org,'director','CMO'),stranger=await person(other,'stranger','ADMIN');
   const structure=new OrgStructureService(integrationRuntime);
   const marketing=await structure.saveUnit(admin,{name:'Marketing',kind:'DEPARTMENT',managerUserId:director.userId});
   const social=await structure.saveUnit(admin,{name:'Social',kind:'TEAM',parentId:marketing.id,managerUserId:mgr.userId});
   await structure.setReporting(admin,maker.userId,{orgUnitId:social.id,managerUserId:null});
   await structure.setReporting(admin,mgr.userId,{orgUnitId:marketing.id,managerUserId:null});
   // No cycles, no foreign people, no cross-tenant reads.
   await expect(structure.saveUnit(admin,{id:marketing.id,name:'Marketing',kind:'DEPARTMENT',parentId:social.id,expectedVersion:marketing.version})).rejects.toThrow(/inside itself/);
   await structure.setReporting(admin,director.userId,{orgUnitId:null,managerUserId:maker.userId});
   await expect(structure.setReporting(admin,maker.userId,{orgUnitId:social.id,managerUserId:director.userId})).rejects.toThrow(/report to themselves/);
   await structure.setReporting(admin,director.userId,{orgUnitId:null,managerUserId:null});
   await expect(structure.setReporting(admin,maker.userId,{orgUnitId:social.id,managerUserId:stranger.userId})).rejects.toThrow(/not an active user/);
   await expect(structure.view(stranger)).resolves.toMatchObject({units:[]});
   const view=await structure.view(admin);
   expect(view.people.find(p=>p.id===maker.userId)?.lineManagerUserId).toBe(mgr.userId);
   expect(view.people.find(p=>p.id===mgr.userId)?.lineManagerUserId).toBe(director.userId);
   expect(await db.auditEvent.count({where:{organizationId:org,action:{in:['ORG_UNIT_CREATED','USER_REPORTING_CHANGED']}}})).toBeGreaterThanOrEqual(4);

   // Two approval levels: the line manager first, then anyone holding campaign approval.
   await withMarketingTenant(db,org,tx=>tx.approvalRuleDefinition.createMany({data:[
    {organizationId:org,ruleId:'line-manager',name:'Line manager',objectType:'CAMPAIGN',when:{},require:{permission:'campaign:approve',approvals:1,level:1,approver:'LINE_MANAGER'},createdBy:admin.userId},
    {organizationId:org,ruleId:'director',name:'Director sign-off',objectType:'CAMPAIGN',when:{},require:{permission:'campaign:approve',approvals:1,level:2},createdBy:admin.userId}]}));
   const objective=await withMarketingTenant(db,org,tx=>tx.marketingObjective.create({data:{organizationId:org,name:'Awareness',description:'R5b'}}));
   const campaigns=new CampaignService(integrationRuntime,new OutboxService(integrationRuntime));
   const created=await campaigns.create({commandId:randomUUID(),correlationId:randomUUID(),organizationId:org,objectiveId:objective.id,
    code:'R5B_'+randomUUID().replace(/-/g,'').slice(0,10).toUpperCase(),name:'Hierarchy campaign',riskLevel:'R2'},maker.userId) as {campaignId:string};
   await withMarketingTenant(db,org,tx=>tx.campaign.update({where:{id:created.campaignId},data:{status:'PROPOSED'}}));
   const c=await withMarketingTenant(db,org,tx=>tx.campaign.findUniqueOrThrow({where:{id:created.campaignId}}));
   await campaigns.transition({commandId:randomUUID(),correlationId:randomUUID(),organizationId:org,campaignId:c.id,to:'APPROVAL_PENDING',expectedVersion:c.version},maker.userId);
   const approval=await withMarketingTenant(db,org,tx=>tx.approval.findFirstOrThrow({where:{organizationId:org,objectId:c.id,decision:'PENDING'}}));
   expect(approval.requiredSteps).toEqual([
    expect.objectContaining({ruleId:'director',level:2,approver:'PERMISSION'}),
    expect.objectContaining({ruleId:'line-manager',level:1,approver:'LINE_MANAGER',managerUserId:mgr.userId}),
    expect.objectContaining({ruleId:'platform-floor',requirement:'PERMISSION',permission:'campaign:approve'})]);

   // The manager is away: they arrange cover; it is audited and visible to both.
   const now=Date.now();
   const cover=await structure.delegate(mgr,{delegateUserId:deputy.userId,startsAt:new Date(now-60_000).toISOString(),endsAt:new Date(now+2*86_400_000).toISOString(),reason:'Annual leave'});
   await expect(structure.delegate(mgr,{delegateUserId:director.userId,startsAt:new Date(now).toISOString(),endsAt:new Date(now+86_400_000).toISOString(),reason:'Overlap'})).rejects.toThrow(/already exists/);
   expect((await structure.myDelegations(deputy)).map(d=>d.id)).toContain(cover.id);
   const approvals=new ApprovalService(integrationRuntime,{completeAfterApproval:async()=>undefined,blockAfterApprovalRejection:async()=>undefined} as never);
   const decide=(who:VerifiedIdentity)=>approvals.approve({commandId:randomUUID(),organizationId:org,correlationId:randomUUID(),approvalId:approval.id,approverUserId:who.userId,decision:'APPROVED',rationale:'Reviewed in R5b test'});
   await expect(decide(director)).rejects.toThrow(/earlier approval level/);
   await expect(decide(maker)).rejects.toThrow();
   await expect(decide(deputy)).resolves.toMatchObject({decision:'PENDING'});
   const voted=await withMarketingTenant(db,org,tx=>tx.approval.findUniqueOrThrow({where:{id:approval.id}}));
   expect(voted.stepVotes).toEqual([{approverId:deputy.userId,ruleId:'line-manager',onBehalfOf:mgr.userId}]);
   await expect(decide(mgr)).rejects.toThrow(/delegate already approved/);
   await expect(decide(director)).resolves.toMatchObject({decision:'APPROVED'});
   expect((await withMarketingTenant(db,org,tx=>tx.campaign.findUniqueOrThrow({where:{id:c.id}}))).status).toBe('APPROVED');
   await structure.revokeDelegation(mgr,cover.id,{reason:'Back from leave'});
   expect(await db.auditEvent.count({where:{organizationId:org,action:{in:['APPROVAL_DELEGATION_CREATED','APPROVAL_DELEGATION_REVOKED']}}})).toBe(2);

   // R5c: a second request waits on the manager; disabling the manager re-routes it to the next line manager (director).
   const second=await campaigns.create({commandId:randomUUID(),correlationId:randomUUID(),organizationId:org,objectiveId:objective.id,
    code:'R5C_'+randomUUID().replace(/-/g,'').slice(0,10).toUpperCase(),name:'Reroute campaign',riskLevel:'R2'},maker.userId) as {campaignId:string};
   await withMarketingTenant(db,org,tx=>tx.campaign.update({where:{id:second.campaignId},data:{status:'PROPOSED'}}));
   const c2=await withMarketingTenant(db,org,tx=>tx.campaign.findUniqueOrThrow({where:{id:second.campaignId}}));
   await campaigns.transition({commandId:randomUUID(),correlationId:randomUUID(),organizationId:org,campaignId:c2.id,to:'APPROVAL_PENDING',expectedVersion:c2.version},maker.userId);
   await structure.setReporting(admin,maker.userId,{orgUnitId:social.id,managerUserId:null});
   await new TenantRolePolicyService(integrationRuntime).adminUserStatus(admin,mgr.userId,true);
   const rerouted=await withMarketingTenant(db,org,tx=>tx.approval.findFirstOrThrow({where:{organizationId:org,objectId:c2.id,decision:'PENDING'}}));
   const reroute=await db.auditEvent.findFirstOrThrow({where:{organizationId:org,action:'APPROVAL_REROUTED',objectId:rerouted.id}});
   expect(reroute.after).toMatchObject({from:mgr.userId,to:director.userId,steps:['line-manager']});
   // The director now fills the line-manager step (level 1); the pinned steps themselves stay immutable.
   await expect(approvals.approve({commandId:randomUUID(),organizationId:org,correlationId:randomUUID(),approvalId:rerouted.id,approverUserId:director.userId,decision:'APPROVED',rationale:'Covering the disabled manager'})).resolves.toMatchObject({decision:'PENDING'});
   // Archive refuses while members remain.
   await expect(structure.archiveUnit(admin,social.id,{reason:'Team merged'})).rejects.toThrow(/member/);
  }finally{await db.$disconnect();}
 },90_000);

 it('expires, resends and revokes invitations, enforces multi-factor sign-in, signs out sessions and releases stale AI reservations',async()=>{
  const db=new PrismaClient(),org='r5b-sec-'+randomUUID();
  try{
   await db.organization.create({data:{id:org,name:'Security company'}});
   const userId='admin-'+randomUUID().slice(0,8),subject='oidc-'+userId;
   await withMarketingTenant(db,org,tx=>tx.user.create({data:{id:userId,organizationId:org,email:userId+'@example.invalid',name:'Admin',role:'ADMIN',oidcSubject:subject}}));
   const admin:VerifiedIdentity={organizationId:org,userId,email:userId+'@example.invalid',role:'ADMIN',subject};
   const roles=new TenantRolePolicyService(integrationRuntime);
   const invited=await roles.inviteUser(admin,{email:'new.person@example.invalid',roleKey:'content-creator'});
   await withMarketingTenant(db,org,tx=>tx.user.update({where:{id:invited.id},data:{invitedAt:new Date(Date.now()-30*86_400_000)}}));
   expect((await roles.adminUsers(admin)).find(u=>u.id===invited.id)).toMatchObject({pending:true,invitationExpired:true});
   const resent=await roles.resendInvitation(admin,invited.id);
   expect(resent).toMatchObject({emailSent:false,externalEffectsAuthorized:false});
   expect((await roles.adminUsers(admin)).find(u=>u.id===invited.id)).toMatchObject({invitationExpired:false});
   await expect(roles.revokeInvitation(admin,invited.id)).resolves.toMatchObject({revoked:true,replay:false});
   await expect(roles.resendInvitation(admin,invited.id)).rejects.toThrow(/revoked/);
   await expect(roles.revokeInvitation(admin,userId)).rejects.toThrow(/Only a pending invitation/);

   const sessions=new AuthSessionService(integrationRuntime);
   const first=await sessions.register(org,userId,Date.now()+1_800_000);
   await withMarketingTenant(db,org,tx=>tx.settingsDocument.create({data:{organizationId:org,scope:'ORGANIZATION',scopeRef:'',values:{'security.requireMfa':true},updatedBy:userId}}));
   await expect(sessions.register(org,userId,Date.now()+1_800_000,false)).rejects.toThrow(/multi-factor/);
   const second=await sessions.register(org,userId,Date.now()+1_800_000,true);
   expect((await sessions.mine(admin,second.sessionId)).map(s=>[s.id,s.current])).toEqual(expect.arrayContaining([[first.sessionId,false],[second.sessionId,true]]));
   await sessions.revokeMine(admin,first.sessionId);
   expect((await sessions.mine(admin,second.sessionId)).map(s=>s.id)).toEqual([second.sessionId]);
   await expect(sessions.adminRevokeAll(admin,userId)).resolves.toMatchObject({revokedSessions:1});

   // A crashed call's reservation stops holding budget after an hour; it is released, never charged.
   const budget=new ModelBudgetService(integrationRuntime);
   await withMarketingTenant(db,org,tx=>tx.modelBudget.create({data:{organizationId:org,limitMicros:1_000_000n}}));
   await budget.reserve({organizationId:org,requestId:'stale-'+randomUUID(),agentId:'MKT-CMO-001',costMicros:400_000});
   await withMarketingTenant(db,org,tx=>tx.modelUsage.updateMany({where:{organizationId:org},data:{createdAt:new Date(Date.now()-2*3_600_000)}}));
   await expect(withMarketingTenant(db,org,tx=>budget.releaseStaleInTransaction(tx,org))).resolves.toBe(1);
   expect(await withMarketingTenant(db,org,tx=>tx.modelBudget.findUniqueOrThrow({where:{organizationId:org}}))).toMatchObject({reservedMicros:0n,spentMicros:0n});
   // R5c: the monthly period rolls over (audited) and the plan's agent-call allowance is enforced.
   await withMarketingTenant(db,org,tx=>tx.modelBudget.update({where:{organizationId:org},data:{spentMicros:300_000n,periodStart:new Date(Date.UTC(2026,9,1))}}));
   await expect(withMarketingTenant(db,org,tx=>budget.rollPeriodInTransaction(tx,org))).resolves.toBe(true);
   expect(await withMarketingTenant(db,org,tx=>tx.modelBudget.findUniqueOrThrow({where:{organizationId:org}}))).toMatchObject({spentMicros:0n});
   expect(await db.auditEvent.count({where:{organizationId:org,action:'MODEL_BUDGET_PERIOD_CLOSED'}})).toBe(1);
   await withMarketingTenant(db,org,tx=>tx.tenantEntitlement.create({data:{organizationId:org,plan:'Pilot',seatLimit:10,features:{},agentRunMonthlyLimit:1}}));
   await budget.reserve({organizationId:org,requestId:'quota-1-'+randomUUID(),agentId:'MKT-CMO-001',costMicros:1000});
   await expect(budget.reserve({organizationId:org,requestId:'quota-2-'+randomUUID(),agentId:'MKT-CMO-001',costMicros:1000})).rejects.toThrow(/allowance/);
   const sla=await new AgentSlaService(integrationRuntime).view(admin,{days:'7'});
   expect(sla).toMatchObject({days:7,targetMinutes:15,costIsEstimate:true,externalEffectsAuthorized:false});
  }finally{await db.$disconnect();}
 },60_000);
});
