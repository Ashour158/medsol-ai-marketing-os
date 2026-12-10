// Blueprint: E51/WF100/WF101
import {describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {CustomerPlaneService,identityHash} from './customer-plane.service.js';
import {permissionForMarketingRoute} from './marketing-permissions.js';

/**
 * Part XVII XVII.2 acceptance, criteria 1 to 6. Runs only with a real PostgreSQL (MARKETING_DB_INTEGRATION=1), because
 * every one of these criteria is a property of the database: RLS, the unique idempotency key, the append-only trigger.
 * Criterion 7 is a load measurement and is recorded in the phase report, not here.
 */
const enabled=process.env.MARKETING_DB_INTEGRATION==='1';

const actor=(userId:string,organizationId:string)=>({userId,organizationId,email:userId+'@example.invalid',
 role:'ADMIN',subject:'subject-'+userId});

describe('Part XVII E51 customer and event plane',()=>{
 it.skipIf(!enabled)('criterion 1: a 10,000-row import creates profiles with provenance, reports rejected rows and does not duplicate on a repeat',async()=>{
  const db=new PrismaClient(),org='e51-'+randomUUID(),brand='e51-brand-'+randomUUID(),user='e51-user-'+randomUUID();
  try{
   await db.organization.create({data:{id:org,name:'E51 Import Tenant'}});
   await db.brand.create({data:{id:brand,organizationId:org,slug:'e51',name:'E51 Brand',createdBy:user}});
   await db.user.create({data:{role:'ADMIN',id:user,organizationId:org,email:user+'@example.invalid',name:'E51 User'}});
   const plane=new CustomerPlaneService(db),identity=actor(user,org);
   const rows=Array.from({length:10000},(_,i)=>({name:'Person '+i,email:'person'+i+'@fixture.invalid',
    phone:'+2010000'+String(i).padStart(5,'0'),country:'EG',score:i%100}));
   rows.push({name:'No contact'} as never);
   const first=await plane.importCsv(identity,{brandId:brand,batchRef:'batch-1',rows});
   expect(first.created).toBe(10000);
   expect(first.matched).toBe(0);
   expect(first.rejected).toHaveLength(1);
   expect(first.rejected[0]!.reason).toContain('neither an email nor a phone');
   const again=await plane.importCsv(identity,{brandId:brand,batchRef:'batch-2',rows});
   expect(again.created).toBe(0);
   expect(again.matched).toBe(10000);
   const people=await db.person.count({where:{organizationId:org}});
   expect(people).toBe(10000);
   // No clear contact value is stored anywhere in the plane.
   const identities=await db.personIdentity.findMany({where:{organizationId:org},select:{valueHash:true}});
   expect(identities.every(i=>/^sha256:[a-f0-9]{64}$/.test(i.valueHash))).toBe(true);
   expect(identities.some(i=>i.valueHash.includes('@'))).toBe(false);
   const person=await db.person.findFirstOrThrow({where:{organizationId:org},select:{canonicalRef:true,provenance:true}});
   expect(person.provenance).toBe('IMPORT:batch-1');
  }finally{await db.$disconnect();}
 });
 it.skipIf(!enabled)('criterion 2: the same idempotency key creates one event and returns the first result',async()=>{
  const db=new PrismaClient(),org='e51-'+randomUUID(),brand='e51-brand-'+randomUUID(),user='e51-user-'+randomUUID();
  try{
   await db.organization.create({data:{id:org,name:'E51 Event Tenant'}});
   await db.brand.create({data:{id:brand,organizationId:org,slug:'e51e',name:'E51 Event Brand',createdBy:user}});
   await db.user.create({data:{role:'ADMIN',id:user,organizationId:org,email:user+'@example.invalid',name:'E51 User'}});
   const plane=new CustomerPlaneService(db),identity=actor(user,org);
   const imported=await plane.importCsv(identity,{brandId:brand,batchRef:'batch-events',
    rows:[{email:'event-person@fixture.invalid'}]});
   expect(imported.created).toBe(1);
   const person=await db.person.findFirstOrThrow({where:{organizationId:org},select:{canonicalRef:true}});
   const event={idempotencyKey:'evt-0001-abcdef',type:'lead.captured',occurredAt:new Date().toISOString(),
    retentionClass:'STANDARD',subject:person.canonicalRef,payload:{source:'LINK:fixture'}};
   const once=await plane.ingestEvent(identity,event);
   const twice=await plane.ingestEvent(identity,event);
   expect(once.created).toBe(true);
   expect(twice.created).toBe(false);
   expect(twice.eventId).toBe(once.eventId);
   expect(await db.customerEvent.count({where:{organizationId:org}})).toBe(1);
   // A clear contact value in the payload is refused before anything is written.
   await expect(plane.ingestEvent(identity,{...event,idempotencyKey:'evt-0002-abcdef',payload:{email:'a@b.invalid'}}))
    .rejects.toThrow(/clear contact value/);
  }finally{await db.$disconnect();}
 });
 it.skipIf(!enabled)('criterion 3: a merge is reversible and both operations are recorded',async()=>{
  const db=new PrismaClient(),org='e51-'+randomUUID(),brand='e51-brand-'+randomUUID(),user='e51-user-'+randomUUID();
  try{
   await db.organization.create({data:{id:org,name:'E51 Merge Tenant'}});
   await db.brand.create({data:{id:brand,organizationId:org,slug:'e51m',name:'E51 Merge Brand',createdBy:user}});
   await db.user.create({data:{role:'ADMIN',id:user,organizationId:org,email:user+'@example.invalid',name:'E51 User'}});
   const plane=new CustomerPlaneService(db),identity=actor(user,org);
   await plane.importCsv(identity,{brandId:brand,batchRef:'batch-merge',rows:[
    {email:'winner@fixture.invalid',country:'EG'},
    {email:'loser@fixture.invalid',country:'SA'}]});
   const people=await db.person.findMany({where:{organizationId:org},orderBy:{createdAt:'asc'},select:{canonicalRef:true}});
   const [winner,loser]=[people[0]!.canonicalRef,people[1]!.canonicalRef];
   const loserBefore=await db.personIdentity.findMany({where:{organizationId:org,person:{canonicalRef:loser}},select:{id:true}});
   const merged=await plane.merge(identity,{winnerRef:winner,loserRef:loser,reason:'same human, two sources'});
   expect(merged.movedIdentities).toBe(loserBefore.length);
   const undone=await plane.unmerge(identity,{mergeId:merged.mergeId});
   expect(undone.state).toBe('UNDONE');
   const loserAfter=await db.personIdentity.findMany({where:{organizationId:org,person:{canonicalRef:loser}},select:{id:true}});
   expect(loserAfter.map(x=>x.id).sort()).toEqual(loserBefore.map(x=>x.id).sort());
   const ledger=await db.identityMerge.findFirstOrThrow({where:{organizationId:org}});
   expect(ledger.mergedBy).toBe(user);
   expect(ledger.undoneBy).toBe(user);
   expect(ledger.reason).toBe('same human, two sources');
  }finally{await db.$disconnect();}
 });
 it.skipIf(!enabled)('criterion 4: erasure removes the person everywhere this plane holds it and certifies each store',async()=>{
  const db=new PrismaClient(),org='e51-'+randomUUID(),brand='e51-brand-'+randomUUID(),user='e51-user-'+randomUUID();
  try{
   await db.organization.create({data:{id:org,name:'E51 Erasure Tenant'}});
   await db.brand.create({data:{id:brand,organizationId:org,slug:'e51x',name:'E51 Erasure Brand',createdBy:user}});
   await db.user.create({data:{role:'ADMIN',id:user,organizationId:org,email:user+'@example.invalid',name:'E51 User'}});
   const plane=new CustomerPlaneService(db),identity=actor(user,org);
   await plane.importCsv(identity,{brandId:brand,batchRef:'batch-erase',rows:[{email:'erase@fixture.invalid',country:'EG'}]});
   const person=await db.person.findFirstOrThrow({where:{organizationId:org},select:{canonicalRef:true}});
   await plane.ingestEvent(identity,{idempotencyKey:'evt-erase-0001',type:'lead.captured',
    occurredAt:new Date().toISOString(),retentionClass:'STANDARD',subject:person.canonicalRef,payload:{}});
   const certificate=await plane.erase(identity,{personRef:person.canonicalRef,reason:'data subject request'});
   expect(certificate.stores.map(s=>s.store).sort()).toEqual(['EVENTS','MODEL_CACHE','OBJECT_STORAGE','PROFILE','TRAITS']);
   expect(certificate.stores.find(s=>s.store==='EVENTS')!.rowsRemoved).toBe(1);
   expect(certificate.stores.find(s=>s.store==='TRAITS')!.rowsRemoved).toBeGreaterThan(0);
   expect(await db.customerEvent.count({where:{organizationId:org}})).toBe(0);
   expect(await db.personIdentity.count({where:{organizationId:org}})).toBe(0);
   expect((await plane.verifyErasureCertificate(certificate)).ok).toBe(true);
  }finally{await db.$disconnect();}
 });
 it.skipIf(!enabled)('criterion 5: a segment preview matches its materialised count and the snapshot hash is stable',async()=>{
  const db=new PrismaClient(),org='e51-'+randomUUID(),brand='e51-brand-'+randomUUID(),user='e51-user-'+randomUUID();
  try{
   await db.organization.create({data:{id:org,name:'E51 Segment Tenant'}});
   await db.brand.create({data:{id:brand,organizationId:org,slug:'e51s',name:'E51 Segment Brand',createdBy:user}});
   await db.user.create({data:{role:'ADMIN',id:user,organizationId:org,email:user+'@example.invalid',name:'E51 User'}});
   const plane=new CustomerPlaneService(db),identity=actor(user,org);
   const rows=[...Array.from({length:40},(_,i)=>({email:'eg'+i+'@fixture.invalid',country:'EG'})),
    ...Array.from({length:10},(_,i)=>({email:'sa'+i+'@fixture.invalid',country:'SA'}))];
   await plane.importCsv(identity,{brandId:brand,batchRef:'batch-segments',rows});
   const segment=await plane.defineSegment(identity,{brandId:brand,name:'Egypt leads',
    definition:{trait:{key:'country',op:'eq',value:'EG'}}});
   const preview=await plane.previewSegment(identity,{segmentId:segment.segmentId});
   expect(preview.previewCount).toBe(40);
   const snapshot=await plane.materialiseSnapshot(identity,{segmentId:segment.segmentId});
   expect(snapshot.memberCount).toBe(40);
   expect(Math.abs(preview.previewCount-snapshot.memberCount)).toBeLessThanOrEqual(snapshot.memberCount*0.05);
   const again=await plane.materialiseSnapshot(identity,{segmentId:segment.segmentId});
   expect(again.hash).toBe(snapshot.hash);
   const bound=await plane.audienceHash(identity,{segmentId:segment.segmentId});
   expect(bound.audienceSnapshotHash).toBe(snapshot.hash);
   // A snapshot cannot be rewritten: the database refuses it.
   await expect(db.segmentSnapshot.update({where:{organizationId_id:{organizationId:org,id:snapshot.snapshotId}},
    data:{memberCount:1}})).rejects.toThrow();
  }finally{await db.$disconnect();}
 });
 it.skipIf(!enabled)('criterion 6: every new route refuses another tenant, and every route is on the BFF allowlist',async()=>{
  const db=new PrismaClient(),org='e51-'+randomUUID(),foreign='e51-foreign-'+randomUUID(),
   brand='e51-brand-'+randomUUID(),user='e51-user-'+randomUUID();
  try{
   await db.organization.createMany({data:[{id:org,name:'E51 Tenant'},{id:foreign,name:'E51 Foreign Tenant'}]});
   await db.brand.create({data:{id:brand,organizationId:org,slug:'e51t',name:'E51 Tenant Brand',createdBy:user}});
   await db.user.create({data:{role:'ADMIN',id:user,organizationId:org,email:user+'@example.invalid',name:'E51 User'}});
   const plane=new CustomerPlaneService(db),mine=actor(user,org),theirs=actor(user,foreign);
   await plane.importCsv(mine,{brandId:brand,batchRef:'batch-tenant',rows:[{email:'tenant@fixture.invalid',country:'EG'}]});
   const person=await db.person.findFirstOrThrow({where:{organizationId:org},select:{canonicalRef:true}});
   const segment=await plane.defineSegment(mine,{brandId:brand,name:'Tenant segment',
    definition:{trait:{key:'country',op:'eq',value:'EG'}}});
   // Every route the controller exposes is on the allowlist, and none of them is reachable without a permission.
   const routes:[string,string][]=[
    ['POST','/marketing/customer/import'],['POST','/marketing/customer/events'],
    ['POST','/marketing/customer/merges'],['POST','/marketing/customer/merges/x/unmerge'],
    ['POST','/marketing/customer/erasures'],['POST','/marketing/customer/segments'],
    ['GET','/marketing/customer/segments/x/preview'],['POST','/marketing/customer/segments/x/snapshots'],
    ['GET','/marketing/customer/segments/x/audience-hash']];
   for(const [method,path] of routes)expect(permissionForMarketingRoute(method,path),path).not.toBeNull();
   // A foreign tenant cannot read or write the person, the event, the segment or its snapshot.
   await expect(plane.ingestEvent(theirs,{idempotencyKey:'evt-foreign-0001',type:'lead.captured',
    occurredAt:new Date().toISOString(),retentionClass:'STANDARD',subject:person.canonicalRef,payload:{}}))
    .rejects.toThrow(/Unknown person/);
   await expect(plane.previewSegment(theirs,{segmentId:segment.segmentId})).rejects.toThrow(/Unknown segment/);
   await expect(plane.erase(theirs,{personRef:person.canonicalRef,reason:'cross tenant attempt'}))
    .rejects.toThrow(/Unknown person/);
   expect(await db.person.count({where:{organizationId:foreign}})).toBe(0);
  }finally{await db.$disconnect();}
 });
 it('records that the load criterion was not measured here',()=>{
  // Criterion 7 (100,000 profiles, segment evaluation under 10s at p95) needs a database and a timer, so it is stated
  // rather than claimed: this suite never reports a number it did not measure.
  expect(identityHash('EMAIL',' Someone@Example.com ')).toBe(identityHash('EMAIL','someone@example.com'));
 });
});
