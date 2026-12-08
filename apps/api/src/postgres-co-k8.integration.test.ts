import {integrationRuntime} from './integration-runtime.test-helper.js';
import type {PrismaService} from './prisma.service.js';
import {describe,expect,it} from 'vitest';
import {PrismaClient,type Prisma} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {cadenceSignals} from './agent-cadence.js';
import {NotificationService} from './notification.service.js';
import {DailyBriefService} from './daily-brief.service.js';
import {GovernedProfileService} from './k6-profiles.service.js';
import {ComplianceService} from './k6.service.js';
import {STARTER_RULEBOOKS} from './k6-compliance.js';
import {SettingsService} from './settings.service.js';
import {X3CreativeOperations} from './x3-creative-operations.js';
import {WORK_TYPE} from './x1-work-planning-domain.js';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
const DAY=86400000;

describe.skipIf(!enabled)('Close-out K8 PostgreSQL: operations cadence and the regulated collateral gate',()=>{
 const db=new PrismaClient();
 const a='k8-a-'+randomUUID(),b='k8-b-'+randomUUID();
 const mk=(role:string,org=a)=>{const id=role.toLowerCase()+'-'+randomUUID();return{userId:id,organizationId:org,role,email:id+'@example.invalid',subject:'oidc-'+id};};
 const admin=mk('ADMIN'),admin2=mk('ADMIN'),director=mk('MARKETING_DIRECTOR'),viewer=mk('VIEWER'),foreign=mk('ADMIN',b);
 const users=[admin,admin2,director,viewer,foreign];
 const setup=async()=>{
  await db.organization.createMany({data:[{id:a,name:'K8 A'},{id:b,name:'K8 B'}]});
  await db.user.createMany({data:users.map(u=>({id:u.userId,organizationId:u.organizationId,email:u.email,name:u.userId,role:u.role,oidcSubject:u.subject}))});
  for(const u of users)await hydrateIdentityForTest(db,u);
 };
 const cleanup=async()=>{
  for(const t of ['notification','workflowStepExecution','workflowExecution','marketingPurchase','marketingPlanLine','marketingEvent','marketingMaterialRecall',
   'marketingMaterialStock','creativeRightsRecord','marketingSupportTicket','marketingLeadRecord','collateralDocument','governedProfile','approval','tenantSettings',
   'auditEvent'] as const)
   await (db as any)[t]?.deleteMany({where:{organizationId:{in:[a,b]}}}).catch(()=>undefined);
  await db.user.deleteMany({where:{organizationId:{in:[a,b]}}});
  await db.organization.deleteMany({where:{id:{in:[a,b]}}}).catch(()=>undefined);
  await db.$disconnect();
 };

 it('raises X1–X6 operations signals to the right people, once, inside one tenant',async()=>{
  try{
   await setup();
   const now=new Date();
   const task=(id:string,assignee:string,dueAt:Date,startedAt:Date)=>({id,organizationId:a,workflowType:WORK_TYPE,currentStep:'TODO',status:'RUNNING' as const,correlationId:id,startedAt,
    input:{title:'Task '+id.slice(0,6),description:'d',type:'GENERAL',priority:'HIGH',assignee,estimateMinutes:30,dependencies:[],watchers:[],checklist:[],campaignId:null,brandId:null,
     dueAt:dueAt.toISOString(),warningAt:new Date(dueAt.getTime()-DAY).toISOString()}});
   const overdueId=randomUUID(),freshId=randomUUID();
   await withMarketingTenant(db,a,async tx=>{
    await tx.workflowExecution.createMany({data:[task(overdueId,director.userId,new Date(now.getTime()-DAY),new Date(now.getTime()-10*DAY)),
     task(freshId,admin2.userId,new Date(now.getTime()+5*DAY),now)]});
    const line=await tx.marketingPlanLine.create({data:{organizationId:a,year:2026,quarter:4,program:'Winter launch',tactic:'Print',market:'EG',channel:'PRINT',currency:'USD',
     plannedMinor:100_000,status:'APPROVED',createdBy:admin.userId}});
    await tx.marketingPurchase.create({data:{organizationId:a,planLineId:line.id,title:'Leaflets',status:'PO_RECORDED',quotes:[],committedMinor:95_000,actualMinor:0,requestedBy:admin.userId}});
    await tx.marketingEvent.create({data:{organizationId:a,title:'Cardiology symposium',eventType:'SYMPOSIUM',purpose:'p',audience:'HCP',venue:'Cairo',virtual:false,
     startsAt:new Date(now.getTime()-3*DAY),endsAt:new Date(now.getTime()-2*DAY),timeZone:'Africa/Cairo',capacity:50,goals:{},budget:{},checklist:[],runOfShow:[],currency:'USD',
     status:'APPROVED',createdBy:admin.userId}});
    const stock=await tx.marketingMaterialStock.create({data:{organizationId:a,name:'Detail aid v2',materialKind:'LEAFLET',regulatedMaterialId:'rm-1',approvalCode:'EG-001',
     expiresAt:new Date(now.getTime()+60*DAY),status:'RECALLED',createdBy:admin.userId}});
    await tx.marketingMaterialRecall.create({data:{organizationId:a,stockId:stock.id,holder:'Rep North',quantity:40,reason:'Safety update',status:'RECALLED'}});
    await tx.creativeRightsRecord.create({data:{organizationId:a,kind:'UGC',title:'Customer photo',sourceRef:'ref',creator:'@fan',status:'GRANTED',
     expiresAt:new Date(now.getTime()+10*DAY),createdBy:admin.userId}});
    await tx.marketingSupportTicket.create({data:{organizationId:a,title:'Cannot export report',category:'REPORTING',priority:'HIGH',description:'d',diagnostics:{},
     status:'OPEN',requestedBy:viewer.userId,assignedTo:admin2.userId,dueAt:new Date(now.getTime()-DAY)}});
    await tx.marketingLeadRecord.create({data:{organizationId:a,name:'Dr Lead',email:'lead@example.invalid',company:'Clinic',source:'EVENT',consentEvidence:'form',
     stage:'SQL',ownerId:director.userId,dueAt:new Date(now.getTime()-DAY),createdBy:admin.userId}});
   });
   const sig=await withMarketingTenant(db,a,tx=>cadenceSignals(tx,a,now));
   expect(sig.map(s=>s.type)).toEqual(expect.arrayContaining(['task.overdue','task.assigned','budget.threshold','event.follow_up','material.recalled',
    'rights.expiring','support.ticket_updated','lead.sla_breached']));
   expect(sig.find(s=>s.type==='task.overdue')?.userIds).toEqual([director.userId]);
   expect(sig.find(s=>s.type==='budget.threshold')).toMatchObject({severity:'WARNING',sourceType:'MarketingPlanLine'});
   // Tenant B sees none of tenant A's operations.
   const other=await withMarketingTenant(db,b,tx=>cadenceSignals(tx,b,now));
   expect(other.filter(s=>['work','budget','events-field','rights','service'].includes(s.section))).toEqual([]);
   // Sweep: assignee- and owner-scoped signals reach only that person; repeat sweep is idempotent.
   const notes=new NotificationService(integrationRuntime);
   expect((await notes.sweep(a,now,true)).created).toBeGreaterThan(0);
   const types=async(u:{userId:string})=>(await db.notification.findMany({where:{organizationId:a,userId:u.userId}})).map(n=>n.type);
   expect(await types(director)).toEqual(expect.arrayContaining(['task.overdue','lead.sla_breached']));
   expect(await types(admin2)).toEqual(expect.arrayContaining(['task.assigned','support.ticket_updated']));
   expect(await types(admin)).not.toContain('task.overdue');
   expect(await types(admin)).not.toContain('lead.sla_breached');
   expect(await types(admin)).toEqual(expect.arrayContaining(['budget.threshold','event.follow_up','material.recalled','rights.expiring']));
   expect(await types(viewer)).not.toContain('budget.threshold');
   expect((await notes.sweep(a,now,true)).created).toBe(0);
   expect(await db.notification.count({where:{organizationId:b}})).toBe(0);
   // Daily brief: the director sees their task; another admin does not see it.
   const brief=new DailyBriefService(integrationRuntime);
   const directorBrief=await brief.daily(director,{},now);
   expect(directorBrief.sections.find(s=>s.id==='work')?.items.map(i=>i.label)).toEqual(expect.arrayContaining([expect.stringContaining('Overdue:')]));
   const adminBrief=await brief.daily(admin,{},now);
   // Close-out Z4b: a manager (tasks:manage) sees the SLA escalation for someone else's breached task, never the task itself.
   expect((adminBrief.sections.find(s=>s.id==='work')?.items??[]).map(i=>i.label)).toEqual(['Work task SLA breached']);
   expect(adminBrief.sections.map(s=>s.id)).toEqual(expect.arrayContaining(['budget','events-field','rights']));
  }finally{await cleanup();}
 },120000);
});

describe.skipIf(!enabled)('Close-out K8 PostgreSQL: regulated collateral needs a passing E40 rulebook check',()=>{
 it('blocks without an approved rulebook, blocks on missing required sections, passes with them, and stays tenant-scoped',async()=>{
  const db=new PrismaClient();
  const a='k8g-a-'+randomUUID(),b='k8g-b-'+randomUUID();
  const mk=(role:string,org=a)=>{const id=role.toLowerCase()+'-'+randomUUID();return{userId:id,organizationId:org,role,email:id+'@example.invalid',subject:'oidc-'+id};};
  const maker=mk('ADMIN'),checker=mk('ADMIN'),viewer=mk('VIEWER'),foreign=mk('ADMIN',b);
  try{
   await db.organization.createMany({data:[{id:a,name:'K8G A'},{id:b,name:'K8G B'}]});
   await db.user.createMany({data:[maker,checker,viewer,foreign].map(u=>({id:u.userId,organizationId:u.organizationId,email:u.email,name:u.userId,role:u.role,oidcSubject:u.subject}))});
   for(const u of [maker,checker,viewer,foreign])await hydrateIdentityForTest(db,u);
   await new SettingsService(integrationRuntime).update(maker,{scope:'ORGANIZATION',ref:'',expectedVersion:0,patch:{'org.industryPacks':['LIFE_SCIENCES']}});
   const ops=new X3CreativeOperations(integrationRuntime);
   const doc=async(content:Prisma.InputJsonObject)=>withMarketingTenant(db,a,tx=>tx.collateralDocument.create({data:{organizationId:a,brandId:'brand-1',title:'Detail aid',
    format:'A4',locale:'en',market:'US',audience:'Physicians',content,brandRevisionId:'rev-1',createdBy:maker.userId}}));
   const rx={jurisdiction:'US',productType:'RX_DRUG',audience:'PROFESSIONAL'};
   const bare=await doc({headline:'New indication',body:'Now approved for adults.',bullets:[],footer:'',references:[]});
   const before=await ops.collateralCompliance(maker,bare.id,rx);
   expect(before).toMatchObject({regulatedTenant:true,verdict:'NO_APPROVED_RULEBOOK',releasable:false,certifiesCompliance:false});
   // A qualified rulebook, approved by a second administrator (maker ≠ checker).
   const profiles=new GovernedProfileService(integrationRuntime),compliance=new ComplianceService(integrationRuntime,profiles);
   const draft=await compliance.saveRulebook(maker,{expectedVersion:0,rulebook:{...STARTER_RULEBOOKS[0],validatedBy:'Dr Reviewer, regulatory affairs'}});
   await compliance.submitRulebook(maker,draft.id);
   await expect(compliance.decideRulebook(maker,draft.id,{decision:'APPROVED'})).rejects.toThrow();
   await compliance.decideRulebook(checker,draft.id,{decision:'APPROVED'});
   const blocked=await ops.collateralCompliance(maker,bare.id,rx);
   expect(blocked).toMatchObject({verdict:'BLOCKED',releasable:false});
   expect(blocked.blockers).toBeGreaterThan(0);
   const full=await doc({headline:'New indication',body:'Now approved for adults with condition X.',bullets:[],footer:'',references:['Label 2026'],sections:{
    indication:'Indicated for adults with condition X.',safetyInformation:'Important safety information: may cause dizziness.',
    prescribingInformationRef:'Full prescribing information at example.invalid/pi',adverseEventReporting:'Report side effects to the manufacturer.',
    references:'1. Product label, 2026.',disclaimer:'For healthcare professionals only.',audienceStatement:'For US healthcare professionals.'}});
   const passed=await ops.collateralCompliance(maker,full.id,rx);
   expect(passed.results.filter(r=>r.severity==='BLOCKER'&&r.outcome==='FAIL')).toEqual([]);
   expect(passed).toMatchObject({verdict:'CHECKS_PASSED_HUMAN_SIGNOFF_REQUIRED',releasable:true,certifiesCompliance:false});
   // Permission and tenant boundaries.
   await expect(ops.collateralCompliance(viewer,full.id,rx)).rejects.toThrow('Marketing permission denied');
   await expect(ops.collateralCompliance(foreign,full.id,rx)).rejects.toThrow('Collateral not found');
   await expect(ops.collateralCompliance(maker,full.id,{...rx,jurisdiction:'MARS'})).rejects.toThrow('regulatory.jurisdiction');
  }finally{
   for(const t of ['collateralDocument','governedProfile','approval','tenantSettings','auditEvent'] as const)
    await (db as any)[t]?.deleteMany({where:{organizationId:{in:[a,b]}}}).catch(()=>undefined);
   await db.user.deleteMany({where:{organizationId:{in:[a,b]}}});
   await db.organization.deleteMany({where:{id:{in:[a,b]}}}).catch(()=>undefined);
   await db.$disconnect();
  }
 },120000);
});
