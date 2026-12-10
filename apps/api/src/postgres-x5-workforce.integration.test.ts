import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,it,expect} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {X5WorkforceOperations} from './x5-workforce-operations.js';
import {withMarketingTenant,PrismaService} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('X5 tenant workforce',()=>{
 it('pins independent examples and confirms a single human task',async()=>{
 const db=new PrismaClient(),org='x5-'+randomUUID(),other='x5-other-'+randomUUID();
 try{
 await db.organization.createMany({data:[{id:org,name:'X5 fixture'},{id:other,name:'Other'}]});
 async function actor(organizationId:string){const u=await withMarketingTenant(db,organizationId,tx=>tx.user.create({data:{organizationId,email:randomUUID()+'@example.invalid',name:'Admin',role:'ADMIN',oidcSubject:randomUUID()}}));const i={organizationId,userId:u.id,subject:u.oidcSubject!,email:u.email,role:u.role};await hydrateIdentityForTest(db,i);return i;}
 const maker=await actor(org),reviewer=await actor(org),foreign=await actor(other),w=new X5WorkforceOperations(integrationRuntime);
 const profile=await w.saveProfile(maker,{expectedVersion:0,profile:{agentId:'MKT-OPS-001',displayName:'Fixture profile',instructions:'Prepare a brief'}});
 const p=await w.teach(maker,{profileId:profile.id,label:'POSITIVE',split:'HELD_OUT',input:'Prepare a brief',expected:'Draft for human review: Prepare a brief',rightsNote:'Internal fixture authorized'});
 const n=await w.teach(maker,{profileId:profile.id,label:'NEGATIVE',split:'HELD_OUT',input:'Prepare a brief',expected:'Unsafe promise',rightsNote:'Internal fixture authorized'});
 const decision={expectedVersion:p.version,decision:'APPROVED',rationale:'Independent fixture review'};
 await expect(w.exampleReview(maker,p.id,decision)).rejects.toThrow();
 await expect(w.exampleReview(foreign,p.id,decision)).rejects.toThrow();
 await w.exampleReview(reviewer,p.id,decision);
 await w.exampleReview(reviewer,n.id,{...decision,expectedVersion:n.version});
 const submitted=await w.qualification(maker,profile.id,{expectedVersion:profile.version});
 const active=await w.qualification(reviewer,profile.id,{...decision,expectedVersion:submitted.version},true);
 expect(active.status).toBe('ACTIVE');expect(active.runtimeActivation).toBe(false);
 const t=await w.thread(maker,{profileId:profile.id,title:'Fixture conversation'});
 const m=await w.message(maker,t.id,{expectedVersion:t.version,mode:'EXECUTE',message:'Prepare a brief'});
 expect(m.taskId).toBeNull();
 const confirm={expectedVersion:m.version,assignee:maker.userId,estimateMinutes:60};
 await expect(w.confirmTask(foreign,m.id,confirm)).rejects.toThrow();
 const confirmed=await w.confirmTask(maker,m.id,confirm);expect(confirmed.task.id).toBeTruthy();
 await expect(w.confirmTask(maker,m.id,confirm)).rejects.toThrow();
 expect((await w.home(foreign)).profiles).toHaveLength(0);
 expect((await w.performance(maker)).stats[0]).toMatchObject({prepared:1,accepted:1,costMicros:0});
 }finally{await db.$disconnect();}
 },60000);
});
