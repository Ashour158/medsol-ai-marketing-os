import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {randomUUID} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import type {PrismaService} from './prisma.service.js';
import {withMarketingTenant} from './prisma.service.js';
import {SettingsService} from './settings.service.js';
import {X4AdminOperations} from './x4-admin-operations.js';
import {ConfigReportingService} from './config-reporting.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';

describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('Z5 PostgreSQL conditional field rules',()=>{
 const db=new PrismaClient() as PrismaService;
 const org='z5-'+randomUUID();
 const other='z5-'+randomUUID();
 const identity=(role:string,organizationId=org)=>{
  const userId=randomUUID();
  return {userId,organizationId,role,email:userId+'@example.invalid',subject:userId};
 };
 const admin=identity('ADMIN');
 const viewer=identity('VIEWER');
 const foreign=identity('ADMIN',other);
 const fields=new X4AdminOperations(db);
 const config=new ConfigReportingService(db,new SettingsService(db));
 const market={objectType:'EVENT',key:'market',label:'Market',fieldType:'TEXT',required:true,options:[]};
 const permit={objectType:'EVENT',key:'permit',label:'Permit',fieldType:'TEXT',required:false,options:[],
  requiredWhen:{op:'eq',left:{field:'market'},right:{literal:'EG'}}};
 let eventId:string;
 let ruleId:string;
 beforeAll(async()=>{
  await db.organization.createMany({data:[{id:org,name:'Z5'},{id:other,name:'Z5 peer'}]});
  for(const a of [admin,viewer,foreign]){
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
});
