import {integrationRuntime} from './integration-runtime.test-helper.js';
import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {randomUUID} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import type {PrismaService} from './prisma.service.js';
import {withMarketingTenant} from './prisma.service.js';
import {SettingsService} from './settings.service.js';
import {X4AdminOperations} from './x4-admin-operations.js';
import {ConfigReportingService} from './config-reporting.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
import {Y5IntelligenceOperations} from './y5-intelligence-operations.js';
import {GovernedProfileService} from './k6-profiles.service.js';
import {MarketingLearningService} from './marketing-learning.service.js';

describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('Z5 PostgreSQL conditional field rules',()=>{
 const db=new PrismaClient() as PrismaService;
 const org='z5-'+randomUUID();
 const other='z5-'+randomUUID();
 const identity=(role:string,organizationId=org)=>{
  const userId=randomUUID();
  return {userId,organizationId,role,email:userId+'@example.invalid',subject:userId};
 };
 const admin=identity('ADMIN');
 const checker=identity('ADMIN');
 const viewer=identity('VIEWER');
 const foreign=identity('ADMIN',other);
 const fields=new X4AdminOperations(integrationRuntime);
 const config=new ConfigReportingService(integrationRuntime,new SettingsService(integrationRuntime));
 const profiles=new GovernedProfileService(integrationRuntime);
 const company=new Y5IntelligenceOperations(integrationRuntime,profiles,new MarketingLearningService(integrationRuntime));
 const market={objectType:'EVENT',key:'market',label:'Market',fieldType:'TEXT',required:true,options:[]};
 const permit={objectType:'EVENT',key:'permit',label:'Permit',fieldType:'TEXT',required:false,options:[],
  requiredWhen:{op:'eq',left:{field:'market'},right:{literal:'EG'}}};
 let eventId:string;
 let ruleId:string;
 beforeAll(async()=>{
  await db.organization.createMany({data:[{id:org,name:'Z5'},{id:other,name:'Z5 peer'}]});
  for(const a of [admin,checker,viewer,foreign]){
   await withMarketingTenant(db,a.organizationId,tx=>tx.user.create({data:{
    id:a.userId,organizationId:a.organizationId,email:a.email,name:a.role,role:a.role,oidcSubject:a.subject,
   }}));
   await hydrateIdentityForTest(db,a);
  }
  await fields.saveField(admin,{definition:market,expectedVersion:0});
  ruleId=(await fields.saveField(admin,{definition:permit,expectedVersion:0})).id;
  const event=await withMarketingTenant(db,org,tx=>tx.marketingEvent.create({data:{
   organizationId:org,title:'Local event',eventType:'WORKSHOP',purpose:'practice',audience:'internal',venue:'Office',virtual:false,
   startsAt:new Date(Date.now()-172_800_000),endsAt:new Date(Date.now()-86_400_000),timeZone:'UTC',capacity:10,
   goals:{},budget:{},checklist:[],runOfShow:[],currency:'USD',createdBy:admin.userId,
  }}));
  eventId=event.id;
 });
 afterAll(()=>db.$disconnect());

 it('enforces the same conditional requirement in preview and save',async()=>{
  await expect(fields.formPreview(admin,{objectType:'EVENT',values:{market:'EG'}}))
   .rejects.toThrow('Permit: required by the configured form rule');
  await expect(config.saveCustomFields(admin,'EVENT',eventId,{expectedVersion:0,values:{market:'EG'}}))
   .rejects.toMatchObject({status:400});
  const values={market:'EG',permit:'Internal example'};
  await expect(config.saveCustomFields(admin,'EVENT',eventId,{expectedVersion:0,values}))
   .resolves.toMatchObject({values,version:1});
  await expect(fields.formPreview(admin,{objectType:'EVENT',values:{market:'FR'}}))
   .resolves.toMatchObject({values:{market:'FR',permit:null}});
 });

 it('denies definition writes without config:manage',async()=>{
  await expect(fields.saveField(viewer,{definition:permit,expectedVersion:0}))
   .rejects.toMatchObject({status:403,message:expect.stringContaining('config:manage')});
 });

 it('keeps rule definitions and writes in the selected tenant',async()=>{
  expect((await fields.configuration(foreign)).fields).toEqual([]);
  await expect(fields.saveField(foreign,{id:ruleId,definition:permit,expectedVersion:1}))
   .rejects.toMatchObject({status:404});
 });

 it('returns 409 for stale definition edits',async()=>{
  await expect(fields.saveField(admin,{id:ruleId,definition:permit,expectedVersion:0}))
   .rejects.toMatchObject({status:409});
 });

 it('records the existing field-definition audit',async()=>{
  const audit=await withMarketingTenant(db,org,tx=>tx.auditEvent.findFirstOrThrow({
   where:{organizationId:org,objectId:ruleId,action:'X4_FIELD_SAVED'},
  }));
  expect(audit.actorId).toBe(admin.userId);
 });

 it('rejects references outside the same object schema',async()=>{
  const invalid={...permit,key:'refusal',requiredWhen:{op:'eq',left:{field:'absent'},right:{literal:'EG'}}};
  await expect(fields.saveField(admin,{definition:invalid,expectedVersion:0})).rejects.toMatchObject({status:400});
 });

 it('keeps CSV imports in the native review and records section-specific revision dates',async()=>{
  const ingest=async (text:string,expectedVersion:number,selectedLines:number[])=>{
   const payload={text,format:'CSV'};
   const preview=await company.importContext(admin,payload);
   if(!('sourceDigest' in preview))throw Error('Expected context preview');
   const input={...payload,expectedVersion,selectedLines,sourceDigest:preview.sourceDigest};
   await expect(company.importContext(admin,{...input,format:'TEXT'},true)).rejects.toMatchObject({status:409});
   const saved=await company.importContext(admin,input,true);
   if(!('draft' in saved)||!saved.draft)throw Error('Expected context draft');
   const profileId=saved.draft.id;
   await profiles.submit(admin,'MARKETING_CONTEXT',profileId);
   await expect(profiles.decide(admin,'MARKETING_CONTEXT',profileId,{decision:'APPROVED'})).rejects.toMatchObject({status:403});
   return profiles.decide(checker,'MARKETING_CONTEXT',profileId,{decision:'APPROVED'});
  };
  const first=await ingest('field,value\nCompany,Example\nDescription,Review materials\nCountries,EG\nLanguages,en',0,[2,3,4,5]);
  const second=await ingest('field,value\nCountries,AE',first.version,[2]);
  const local=await company.contextReview(admin);
  expect(local.sections.find(section=>section.id==='company')).toMatchObject({
   reviewHistory:[{version:first.version,reviewedAt:first.decidedAt}],
  });
  expect(local.sections.find(section=>section.id==='markets')).toMatchObject({
   reviewHistory:[{version:second.version,reviewedAt:second.decidedAt},{version:first.version,reviewedAt:first.decidedAt}],
  });
  expect((await company.contextReview(foreign)).sections.every(section=>section.reviewHistory.length===0)).toBe(true);
 });
});
