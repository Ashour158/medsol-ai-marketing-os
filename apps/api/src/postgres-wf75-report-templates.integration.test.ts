// Blueprint: WF75 (Part XV C9c report templates)
import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,it,expect} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {ReportingService} from './reporting.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
import {withMarketingTenant} from './prisma.service.js';

describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('WF75 report templates',()=>{
 it('validates columns, needs a second approver, runs read-only, schedules and isolates tenants',async()=>{
  const db=new PrismaClient(),a='wf75t-a-'+randomUUID(),b='wf75t-b-'+randomUUID();
  try{
   await db.organization.createMany({data:[{id:a,name:'A'},{id:b,name:'B'}]});
   const person=async(org:string,name:string)=>{const u=await withMarketingTenant(db,org,tx=>tx.user.create({data:{organizationId:org,name,email:name+'-'+org+'@example.invalid',role:'ADMIN',oidcSubject:name+org}}));
    const i:VerifiedIdentity={organizationId:org,userId:u.id,email:u.email,role:'ADMIN',subject:name+org};await hydrateIdentityForTest(db,i);return i;};
   const maker=await person(a,'maker'),checker=await person(a,'checker'),other=await person(b,'other');
   const svc=new ReportingService(integrationRuntime);
   await expect(svc.createTemplate(maker,{name:'Decisions',sourceReportId:'approvals-sla',columns:['hours','nope']})).rejects.toThrow(/columns not in approvals-sla: nope/);
   await expect(svc.createTemplate(maker,{name:'Decisions',sourceReportId:'approvals-sla',columns:['hours'],kpiIds:['missing-kpi']})).rejects.toThrow(/approved custom KPIs/);
   const t=await svc.createTemplate(maker,{name:'Decisions',sourceReportId:'approvals-sla',columns:['decision','hours']});
   expect(t).toMatchObject({status:'DRAFT',externalEffectsAuthorized:false});
   await expect(svc.runTemplate(maker,t.id,{})).rejects.toThrow(/not found/);
   await expect(svc.createSchedule(maker,{reportId:'approvals-sla',cadence:'WEEKLY',templateId:t.id})).rejects.toThrow(/approved template/);
   await svc.templateAction(maker,t.id,{expectedVersion:1,action:'SUBMIT'});
   await expect(svc.templateAction(maker,t.id,{expectedVersion:2,action:'APPROVE'})).rejects.toThrow(/second person/);
   await svc.templateAction(checker,t.id,{expectedVersion:2,action:'APPROVE',note:'ok'});
   const r=await svc.runTemplate(checker,t.id,{from:'2026-12-01',to:'2026-12-07'});
   expect(r.columns.map(c=>c.key)).toEqual(['decision','hours']);
   expect(r).toMatchObject({templateId:t.id,mutatesState:false,title:'Decisions (Approvals and decision times)'});
   const s=await svc.createSchedule(maker,{reportId:'approvals-sla',cadence:'WEEKLY',templateId:t.id});
   expect((await svc.listSchedules(maker)).schedules.find(x=>x.id===s.id)?.params).toMatchObject({templateId:t.id});
   await expect(svc.createSchedule(maker,{reportId:'audit-activity',cadence:'WEEKLY',templateId:t.id})).rejects.toThrow(/approved template over audit-activity/);
   expect(await withMarketingTenant(db,a,tx=>tx.auditEvent.count({where:{organizationId:a,objectType:'MarketingReportTemplate'}}))).toBe(3);
   // The database refuses a template approved by its own submitter.
   await expect(withMarketingTenant(db,a,tx=>tx.marketingReportTemplate.create({data:{organizationId:a,name:'Self',sourceReportId:'approvals-sla',columns:['hours'],kpiIds:[],status:'APPROVED',createdBy:maker.userId,submittedBy:maker.userId,reviewedBy:maker.userId}}))).rejects.toThrow();
   expect((await svc.listTemplates(other)).templates).toEqual([]);
   await expect(svc.runTemplate(other,t.id,{})).rejects.toThrow(/not found/);
   await expect(svc.templateAction(other,t.id,{expectedVersion:3,action:'RETIRE'})).rejects.toThrow(/not found/);
   expect(await integrationRuntime.marketingReportTemplate.count({where:{organizationId:a}})).toBe(0);
  }finally{await db.$disconnect();}
 },60000);
});
