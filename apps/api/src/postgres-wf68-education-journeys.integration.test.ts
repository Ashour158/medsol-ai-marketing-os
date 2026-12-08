// Blueprint: WF68 (Part XV persisted education journeys)
import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,it,expect} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {EducationJourneyOperations} from './wf68-education-journeys.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
import {withMarketingTenant} from './prisma.service.js';

describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('WF68 education journeys',()=>{
 it('persists, needs a second approver, simulates delivery only, audits and isolates tenants',async()=>{
  const db=new PrismaClient(),a='wf68-a-'+randomUUID(),b='wf68-b-'+randomUUID();
  try{
   await db.organization.createMany({data:[{id:a,name:'A'},{id:b,name:'B'}]});
   const person=async(org:string,name:string)=>{const u=await withMarketingTenant(db,org,tx=>tx.user.create({data:{organizationId:org,name,email:name+'-'+org+'@example.invalid',role:'ADMIN',oidcSubject:name+org}}));
    const i:VerifiedIdentity={organizationId:org,userId:u.id,email:u.email,role:'ADMIN',subject:name+org};await hydrateIdentityForTest(db,i);return i;};
   const maker=await person(a,'maker'),checker=await person(a,'checker'),other=await person(b,'other');
   const svc=new EducationJourneyOperations(integrationRuntime);
   const j=await svc.create(maker,{name:'Clinic onboarding',segment:'new-clinics',startsOn:'2026-01-01',steps:[{contentRef:'welcome',delayDays:0},{contentRef:'guide',delayDays:3}]});
   expect(j).toMatchObject({status:'DRAFT',externalEffectsAuthorized:false});
   await svc.act(maker,j.id,{expectedVersion:1,action:'SUBMIT'});
   await expect(svc.act(maker,j.id,{expectedVersion:2,action:'APPROVE'})).rejects.toThrow(/second person/);
   await svc.act(checker,j.id,{expectedVersion:2,action:'APPROVE',note:'ok'});
   const list=await svc.list(maker);
   expect(list.journeys[0]).toMatchObject({status:'ACTIVE',simulatedDelivery:{dueSteps:2,wouldSend:false,sendAuthorized:false}});
   expect(list).toMatchObject({simulated:true,sendAuthorized:false});
   await svc.act(maker,j.id,{expectedVersion:3,action:'PAUSE'});
   expect(await withMarketingTenant(db,a,tx=>tx.auditEvent.count({where:{organizationId:a,objectType:'MarketingEducationJourney'}}))).toBe(4);
   // The database refuses an active journey approved by its own submitter.
   await expect(withMarketingTenant(db,a,tx=>tx.marketingEducationJourney.create({data:{organizationId:a,name:'Self',segment:'s',steps:[],startsOn:new Date(),status:'ACTIVE',createdBy:maker.userId,submittedBy:maker.userId,reviewedBy:maker.userId}}))).rejects.toThrow();
   expect((await svc.list(other)).journeys).toEqual([]);
   await expect(svc.act(other,j.id,{expectedVersion:4,action:'RETIRE'})).rejects.toThrow(/not found/);
   expect(await integrationRuntime.marketingEducationJourney.count({where:{organizationId:a}})).toBe(0);
  }finally{await db.$disconnect();}
 },60000);
});
