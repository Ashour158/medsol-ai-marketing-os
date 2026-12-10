import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,it,expect,beforeAll,afterAll} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {Y4HandoffOperations} from './y4-handoff-operations.js';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
import {X2EventOperations} from './x2-event-operations.js';
describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('Y4 PostgreSQL',()=>{
 const db=new PrismaClient(),org='y4-'+randomUUID(),other='y4-'+randomUUID();
 const mk=(role:string,organizationId=org)=>{const id=randomUUID();return {userId:id,organizationId,role,email:id+'@example.invalid',subject:id};};
 const maker=mk('ADMIN'),checker=mk('ADMIN'),viewer=mk('VIEWER'),foreign=mk('ADMIN',other);
 const ops=new Y4HandoffOperations(integrationRuntime);
 const events=new X2EventOperations(integrationRuntime);
 beforeAll(async()=>{
  await db.organization.createMany({data:[{id:org,name:'Y4 A'},{id:other,name:'Y4 B'}]});
  for(const a of [maker,checker,viewer,foreign]){
   await withMarketingTenant(db,a.organizationId,tx=>tx.user.create({data:{id:a.userId,organizationId:a.organizationId,email:a.email,name:a.userId,role:a.role,oidcSubject:a.subject}}));
   await hydrateIdentityForTest(db,a);
  }
 });
 afterAll(()=>db.$disconnect());
 async function event(){
  return withMarketingTenant(db,org,tx=>tx.marketingEvent.create({data:{organizationId:org,title:'Booth fixture',eventType:'CONFERENCE',
   purpose:'Internal simulation',audience:'Fixture',venue:'Fixture',virtual:false,startsAt:new Date('2026-12-15T12:00:00Z'),
   endsAt:new Date('2026-12-15T16:00:00Z'),timeZone:'Africa/Cairo',capacity:20,goals:{},budget:[],checklist:[],runOfShow:[],currency:'EGP',
   status:'CONFIRMED',createdBy:maker.userId}}));
 }
 function input(e:{id:string;version:number}){return {kind:'EVENT',sourceId:e.id,sourceVersion:e.version,templateId:'BOOTH',ownerId:maker.userId};}
 const acceptance={expectedVersion:1,status:'DEVIATION',evidence:'Internal deviation review',
  deviations:[{description:'Open task',ownerId:maker.userId}]};
 it('creates native tasks and replays without duplication',async()=>{
  const body=input(await event());
  const first=await ops.create(maker,'events',body);
  const second=await ops.create(maker,'events',body);
  expect(first.id).toBe(second.id);expect(second.replayed).toBe(true);
  expect((first.taskIds as string[]).length).toBeGreaterThan(0);
 });
 it('rejects viewer mutation',async()=>await expect(ops.create(viewer,'events',input(await event()))).rejects.toThrow());
 it('rejects foreign tenant source',async()=>await expect(ops.create(foreign,'events',{...input(await event()),ownerId:foreign.userId})).rejects.toThrow('not found'));
 it('rejects stale source version',async()=>await expect(ops.create(maker,'events',{...input(await event()),sourceVersion:2})).rejects.toThrow());
 it('records audit against native handoff',async()=>{
  const first=await ops.create(maker,'events',input(await event()));
  expect(await withMarketingTenant(db,org,tx=>tx.auditEvent.count({where:{organizationId:org,objectId:first.id}}))).toBeGreaterThan(0);
 });
 it('requires independent acceptance',async()=>{
  const first=await ops.create(maker,'events',input(await event()));
  await expect(ops.accept(maker,'events',first.id,acceptance)).rejects.toThrow('Independent');
  expect(await ops.accept(checker,'events',first.id,acceptance)).toMatchObject({status:'DEVIATION'});
 });
 it('rejects unconsented registration without partial task or lead writes',async()=>{
  const e=await event(),reg=await withMarketingTenant(db,org,tx=>tx.marketingEventRegistration.create({data:{organizationId:org,eventId:e.id,
   name:'Fixture',email:randomUUID()+'@example.invalid',company:'Fixture',consent:false,status:'CHECKED_IN',createdBy:maker.userId}}));
  await expect(ops.create(maker,'events',{...input(e),registrationIds:[reg.id]})).rejects.toThrow('consent');
  expect(await withMarketingTenant(db,org,tx=>tx.operationalHandoff.count({where:{organizationId:org,sourceId:e.id}}))).toBe(0);
 });
 it('flags an amended event handoff and rejects its acceptance',async()=>{
  const e=await event();
  const handoff=await ops.create(maker,'events',input(e));
  await events.schedule(maker,e.id,{expectedVersion:e.version,
   checklist:[{key:'venue',label:'Confirm amended venue',dueAt:e.startsAt.toISOString(),done:true,owner:maker.userId}],
   runOfShow:[{label:'Welcome',at:e.startsAt.toISOString()}]});
  const {handoffs}=await ops.list(checker,'events');
  expect(handoffs.find(row=>row.id===handoff.id)).toMatchObject({status:'OPEN',currentSource:false});
  await expect(ops.accept(checker,'events',handoff.id,acceptance)).rejects.toThrow('Source version changed');
 });
 it('flags a cancelled source on an existing handoff and rejects its acceptance',async()=>{
  const e=await event();
  const handoff=await ops.create(maker,'events',input(e));
  await events.transition(maker,e.id,{expectedVersion:e.version,to:'CANCELLED',reason:'Fixture event cancelled'});
  const {handoffs}=await ops.list(checker,'events');
  expect(handoffs.find(row=>row.id===handoff.id)).toMatchObject({status:'OPEN',currentSource:false});
  await expect(ops.accept(checker,'events',handoff.id,acceptance)).rejects.toThrow('Confirmed event required');
 });
 it('blocks replay and acceptance after linked attendee consent is withdrawn',async()=>{
  const e=await event();
  const reg=await withMarketingTenant(db,org,tx=>tx.marketingEventRegistration.create({data:{organizationId:org,eventId:e.id,
   name:'Fixture',email:randomUUID()+'@example.invalid',company:'Fixture',consent:true,consentAt:new Date(),
   status:'CHECKED_IN',createdBy:maker.userId}}));
  const body={...input(e),registrationIds:[reg.id]};
  const handoff=await ops.create(maker,'events',body);
  expect(handoff.leadIds).toHaveLength(1);
  expect((await ops.list(checker,'events')).handoffs.find(row=>row.id===handoff.id)).toMatchObject({currentSource:true});
  await events.registrationAction(maker,reg.id,{expectedVersion:reg.version,action:'REVOKE_CONSENT'});
  expect((await ops.list(checker,'events')).handoffs.find(row=>row.id===handoff.id)).toMatchObject({status:'OPEN',currentSource:false});
  await expect(ops.create(maker,'events',body)).rejects.toThrow('Linked lead registration consent is no longer current');
  await expect(ops.accept(checker,'events',handoff.id,acceptance)).rejects.toThrow('Linked lead registration consent is no longer current');
 });
});
