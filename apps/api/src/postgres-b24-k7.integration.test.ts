import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {GovernedProfileService} from './k6-profiles.service.js';
import {CompanyBrandService,QualityService,MarketIntelService} from './k6.service.js';
import {NotificationService} from './notification.service.js';
import {DailyBriefService} from './daily-brief.service.js';
import {cadenceSignals} from './agent-cadence.js';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
describe.skipIf(!enabled)('Build-24 K7 PostgreSQL cadence: one signal source for notifications and the daily brief',()=>{
 it('raises setup, safety and trend signals, routes governed approvals to the right reviewers, and stays tenant-scoped',async()=>{
  const db=new PrismaClient();
  const a='k7-a-'+randomUUID(),b='k7-b-'+randomUUID();
  const mk=(role:string,org=a)=>{const id=role.toLowerCase()+'-'+randomUUID();return{userId:id,organizationId:org,role,email:id+'@example.invalid',subject:'oidc-'+id};};
  const admin=mk('ADMIN'),admin2=mk('ADMIN'),viewer=mk('VIEWER'),director=mk('MARKETING_DIRECTOR'),foreign=mk('ADMIN',b);
  try{
   await db.organization.createMany({data:[{id:a,name:'K7 A'},{id:b,name:'K7 B'}]});
   await db.user.createMany({data:[admin,admin2,viewer,director,foreign].map(u=>({id:u.userId,organizationId:u.organizationId,email:u.email,name:u.userId,role:u.role,oidcSubject:u.subject}))});
   for(const u of [admin,admin2,viewer,director,foreign])await hydrateIdentityForTest(db,u);
   const profiles=new GovernedProfileService(integrationRuntime);
   const company=new CompanyBrandService(integrationRuntime,profiles),quality=new QualityService(integrationRuntime),intel=new MarketIntelService(integrationRuntime,{} as any);
   const signals=()=>withMarketingTenant(db,a,tx=>cadenceSignals(tx,a));
   expect((await signals()).map(s=>s.dedupeKey)).toContain('setup.missing');
   // A context submitted for approval notifies company:manage holders (not the submitter, not campaign approvers only).
   const d=await company.saveContext(admin,{expectedVersion:0,context:{companyName:'Nile Clinics',industries:['HEALTHCARE']}});
   await company.submitContext(admin,d.id);
   await quality.safetyIntake(viewer,{text:'My mother went to hospital after an allergic reaction'});
   for(const [day,n] of [[1,400],[9,100]] as const)await intel.record(director,{kind:'TREND',subject:'clinic wait times',sourceLabel:'Manual',
    observedAt:new Date(Date.now()-day*86400000).toISOString().slice(0,10),metrics:{mentions:n}});
   const sig=await signals();
   expect(sig.map(s=>s.type)).toEqual(expect.arrayContaining(['safety.signal','trend.window_open']));
   const notes=new NotificationService(integrationRuntime);
   expect((await notes.sweep(a,new Date(),true)).created).toBeGreaterThan(0);
   const byUser=async(u:{userId:string})=>(await db.notification.findMany({where:{organizationId:a,userId:u.userId}})).map(n=>n.type);
   expect(await byUser(admin2)).toEqual(expect.arrayContaining(['approval.requested','safety.signal','trend.window_open']));
   expect(await byUser(admin)).not.toContain('approval.requested');
   expect(await byUser(viewer)).not.toContain('safety.signal');
   expect(await byUser(director)).not.toContain('approval.requested');
   // Idempotent: a second sweep creates nothing new.
   expect((await notes.sweep(a,new Date(),true)).created).toBe(0);
   // The daily brief shows the same signals, permission-gated.
   const brief=new DailyBriefService(integrationRuntime);
   const adminBrief=await brief.daily(admin2,{});
   expect(adminBrief.sections.map(s=>s.id)).toEqual(expect.arrayContaining(['approvals-for-you','safety-quality','trends','setup']));
   expect((await brief.daily(viewer,{})).sections.map(s=>s.id)).not.toContain('safety-quality');
   expect(await withMarketingTenant(db,b,tx=>cadenceSignals(tx,b))).toEqual([expect.objectContaining({dedupeKey:'setup.missing'})]);
   expect(await db.notification.count({where:{organizationId:b}})).toBe(0);
  }finally{
   for(const t of ['notification','qualityCase','marketObservation','governedProfile','approval','auditEvent'] as const)
    await (db as any)[t].deleteMany({where:{organizationId:{in:[a,b]}}}).catch(()=>undefined);
   await db.user.deleteMany({where:{organizationId:{in:[a,b]}}});
   await db.organization.deleteMany({where:{id:{in:[a,b]}}}).catch(()=>undefined);
   await db.$disconnect();
  }
 },120000);
});
