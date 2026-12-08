// Blueprint: E36 (Part XV earned media)
import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,it,expect} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {EarnedMediaOperations} from './e36-earned-media.js';
import type {VerifiedIdentity} from './oidc-identity.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
import {withMarketingTenant} from './prisma.service.js';

describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('E36 earned media',()=>{
 it('records coverage, needs a second reviewer, audits, reports share of voice and isolates tenants',async()=>{
  const db=new PrismaClient(),a='e36-a-'+randomUUID(),b='e36-b-'+randomUUID();
  try{
   await db.organization.createMany({data:[{id:a,name:'A'},{id:b,name:'B'}]});
   const person=async(org:string,name:string)=>{const u=await withMarketingTenant(db,org,tx=>tx.user.create({data:{organizationId:org,name,email:name+'-'+org+'@example.invalid',role:'ADMIN',oidcSubject:name+org}}));
    const i:VerifiedIdentity={organizationId:org,userId:u.id,email:u.email,role:'ADMIN',subject:name+org};await hydrateIdentityForTest(db,i);return i;};
   const maker=await person(a,'maker'),checker=await person(a,'checker'),other=await person(b,'other');
   const svc=new EarnedMediaOperations(integrationRuntime),day=new Date(Date.now()-86400000).toISOString().replace(/\.\d{3}Z$/,'.000Z');
   const own=await svc.record(maker,{subject:'OWN',outlet:'Daily News',headline:'Clinic opens new wing',publishedAt:day,tone:'POSITIVE',sourceReference:'Clipping export'});
   const rival=await svc.record(maker,{subject:'COMPETITOR',competitorName:'Rival Co',outlet:'City Paper',headline:'Rival expands',publishedAt:day,tone:'NEUTRAL',sourceReference:'Clipping export'});
   expect(own).toMatchObject({status:'SUBMITTED',externalEffectsAuthorized:false});
   // Unreviewed coverage is not counted.
   expect((await svc.list(maker)).shareOfVoice).toMatchObject({total:0,unreviewed:2});
   await expect(svc.review(maker,own.id,{expectedVersion:1,decision:'REVIEWED'})).rejects.toThrow(/second person/);
   await svc.review(checker,own.id,{expectedVersion:1,decision:'REVIEWED'});
   await svc.review(checker,rival.id,{expectedVersion:1,decision:'REVIEWED',note:'Checked'});
   await expect(svc.review(checker,rival.id,{expectedVersion:2,decision:'REJECTED'})).rejects.toThrow(/already reviewed/);
   const sov=(await svc.list(maker)).shareOfVoice;
   expect(sov.total).toBe(2);expect(sov.voices.map(v=>[v.name,v.share])).toEqual([['OWN',0.5],['Rival Co',0.5]]);
   const audits=await withMarketingTenant(db,a,tx=>tx.auditEvent.count({where:{organizationId:a,objectType:'MarketingEarnedCoverage'}}));
   expect(audits).toBe(4);
   // The database itself refuses a self-review written around the service.
   await expect(withMarketingTenant(db,a,tx=>tx.marketingEarnedCoverage.create({data:{organizationId:a,subject:'OWN',outlet:'X',headline:'Self',publishedAt:new Date(day),tone:'NEUTRAL',sourceReference:'x',status:'REVIEWED',submittedBy:maker.userId,reviewedBy:maker.userId}}))).rejects.toThrow();
   // Another tenant sees nothing and cannot review.
   expect((await svc.list(other)).coverage).toEqual([]);
   await expect(svc.review(other,rival.id,{expectedVersion:2,decision:'REJECTED'})).rejects.toThrow(/not found/);
   expect(await integrationRuntime.marketingEarnedCoverage.count({where:{organizationId:a}})).toBe(0);
  }finally{await db.$disconnect();}
 },60000);
});
