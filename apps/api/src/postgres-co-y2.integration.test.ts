import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,expect,it,afterAll,beforeAll} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {Y2AdminOperations} from './y2-admin-operations.js';
import {Y2KitOperations} from './y2-kit-operations.js';
import {Y2ImportOperations} from './y2-import-operations.js';
import {MarketingLearningService} from './marketing-learning.service.js';
import {SyntheticAudienceEmailService} from './synthetic-audience-email.service.js';
import {assertSeatAvailableIn} from './y2-seat-entitlement.js';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('Y2 PostgreSQL',()=>{
 const db=new PrismaClient(),org='y2-'+randomUUID(),other='y2-'+randomUUID();
 const mk=(role:string,organizationId=org)=>{const id=randomUUID();return {userId:id,organizationId,role,email:id+'@example.invalid',subject:id};};
 const maker=mk('ADMIN'),checker=mk('ADMIN'),viewer=mk('VIEWER'),foreign=mk('ADMIN',other);
 const svc=new Y2AdminOperations(integrationRuntime,new MarketingLearningService(integrationRuntime));
 const kits=new Y2KitOperations(integrationRuntime),imports=new Y2ImportOperations(integrationRuntime,new SyntheticAudienceEmailService(integrationRuntime));
 beforeAll(async()=>{
  await db.organization.createMany({data:[{id:org,name:'Y2 A'},{id:other,name:'Y2 B'}]});
  for(const a of [maker,checker,viewer,foreign]){
   await withMarketingTenant(db,a.organizationId,tx=>tx.user.create({data:{id:a.userId,organizationId:a.organizationId,
    email:a.email,name:a.userId,role:a.role,oidcSubject:a.subject}}));
   await hydrateIdentityForTest(db,a);
  }
 });
 afterAll(()=>db.$disconnect());
 it('saves internal entitlement and reads occupied seats',async()=>{
  const saved=await svc.entitlement(maker,{plan:'Internal',seatLimit:3,features:{},expectedVersion:0});
  expect(saved.occupied).toBe(3);expect(saved.entitlement?.seatLimit).toBe(3);
 });
 it('denies configuration changes to a viewer',async()=>{
  await expect(svc.entitlement(viewer,{plan:'x',seatLimit:9,features:{},expectedVersion:1})).rejects.toThrow('settings:manage');
 });
 it('cannot read foreign installation or entitlement',async()=>{
  expect((await svc.entitlement(foreign)).entitlement).toBeNull();
  await expect(kits.decide(foreign,randomUUID(),{expectedVersion:1,decision:'APPROVED',rationale:'Foreign'})).rejects.toThrow('not found');
 });
 it('rejects stale version',async()=>{
  await expect(svc.entitlement(maker,{plan:'Stale',seatLimit:4,features:{},expectedVersion:0})).rejects.toThrow('version changed');
 });
 it('writes same-tenant entitlement audit',async()=>{
  const event=await withMarketingTenant(db,org,tx=>tx.auditEvent.findFirst({where:{organizationId:org,action:'Y2_ENTITLEMENT_SAVED'}}));
  expect(event?.actorId).toBe(maker.userId);
 });
 it('blocks own deletion approval and schedules independently without deletion',async()=>{
  const row=await svc.deletion(maker,{reason:'Controlled offboarding fixture'}) as any;
  const body={expectedVersion:row.version,decision:'APPROVED',rationale:'Reviewed'};
  await expect(svc.decideDeletion(maker,row.id,body)).rejects.toThrow('Independent reviewer');
  expect((await svc.decideDeletion(checker,row.id,body)).deletionExecuted).toBe(false);
 });
 it('blocks new seat when occupancy equals limit',async()=>{
  await expect(withMarketingTenant(db,org,tx=>assertSeatAvailableIn(tx,org))).rejects.toThrow('seat limit');
 });
 it('commits reviewed native product batch exactly once',async()=>{
  const staged=await imports.stage(maker,{kind:'PRODUCT',csv:'code,name,vendor\nFIXTURE,Fixture,Test',
   mapping:{code:'code',name:'name',vendor:'vendor'}});
  const submitted=await imports.action(maker,staged.id,{expectedVersion:staged.version,action:'SUBMIT'}) as any;
  const approved=await imports.action(checker,staged.id,{expectedVersion:submitted.version,action:'DECIDE',
   decision:'APPROVED',rationale:'Reviewed fixture'}) as any;
  const body={expectedVersion:approved.version,action:'COMMIT',batch:0};
  expect(await imports.action(checker,staged.id,body)).toMatchObject({created:1,replayed:false});
  expect(await imports.action(checker,staged.id,body)).toMatchObject({created:1,replayed:true});
 });
 it('isolates a native row rejection and commits the next approved row',async()=>{
  const columns=['title','eventType','startsAt','endsAt','timeZone','capacity','purpose','audience','venue'];
  const staged=await imports.stage(maker,{kind:'EVENT',
   csv:[
    columns.join(','),
    'Rejected interval,WORKSHOP,2025-01-01T10:00:00.000Z,2026-02-01T12:00:00.000Z,UTC,20,Practice,Operators,Lab',
    'Accepted interval,WORKSHOP,2025-01-02T10:00:00.000Z,2025-01-02T12:00:00.000Z,UTC,20,Practice,Operators,Lab'
   ].join('\n'),
   mapping:Object.fromEntries(columns.map(column=>[column,column]))});
  expect(staged.rows.map(row=>row.error)).toEqual([null,null]);
  const submitted=await imports.action(maker,staged.id,{expectedVersion:staged.version,action:'SUBMIT'});
  expect(submitted).toHaveProperty('version',staged.version+1);
  const approved=await imports.action(checker,staged.id,{expectedVersion:staged.version+1,action:'DECIDE',
   decision:'APPROVED',rationale:'Reviewed fixture'});
  expect(approved).toHaveProperty('version',staged.version+2);
  const body={expectedVersion:staged.version+2,action:'COMMIT',batch:0};
  const result=await imports.action(checker,staged.id,body);
  expect(result).toMatchObject({created:1,failed:1,skipped:0,replayed:false,rows:[
   {line:2,status:'FAILED',reason:'Invalid date interval'},
   {line:3,status:'CREATED'}
  ]});
  expect(await imports.action(checker,staged.id,body)).toEqual({...result,replayed:true});
  const events=await withMarketingTenant(db,org,tx=>tx.marketingEvent.findMany({
   where:{organizationId:org,title:{in:['Accepted interval','Rejected interval']}},select:{title:true}
  }));
  expect(events).toEqual([{title:'Accepted interval'}]);
 });

});
