import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,it,expect} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
import {X3CreativeOperations} from './x3-creative-operations.js';
describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('X3 real tenant rights and collateral',()=>{
 it('requires independent exact review and prevents cross-tenant rights use',async()=>{const db=new PrismaClient(),org='x3-'+randomUUID(),other='x3-other-'+randomUUID();try{
 await db.organization.createMany({data:[{id:org,name:'X3 fixture'},{id:other,name:'Other'}]});
 async function actor(organizationId:string,role='ADMIN'){const u=await withMarketingTenant(db,organizationId,tx=>tx.user.create({data:{organizationId,email:randomUUID()+'@example.invalid',name:role,role,oidcSubject:randomUUID()}}));const i={organizationId,userId:u.id,subject:u.oidcSubject!,email:u.email,role:u.role};await hydrateIdentityForTest(db,i);return i;}
 const maker=await actor(org),checker=await actor(org),foreign=await actor(other),viewer=await actor(org,'VIEWER'),s=new X3CreativeOperations(integrationRuntime);
 const payload={kind:'LICENSED_RESOURCE',title:'Fixture',sourceRef:'internal:resource/fixture',creator:'Fixture creator'};
 await expect(s.discover(viewer,payload)).rejects.toThrow();
 const r=await s.discover(maker,payload),rights={channels:['EMAIL'],territories:['EG'],expiresAt:new Date(Date.now()+86400000).toISOString(),evidence:'Fixture licence evidence',minor:false,guardianEvidence:''};
 await expect(s.grant(foreign,r.id,{expectedVersion:r.version,rights})).rejects.toThrow('not found');
 const p=await s.grant(maker,r.id,{expectedVersion:r.version,rights});
 await expect(s.rightsDecision(maker,r.id,{expectedVersion:p.version,decision:'APPROVED',rationale:'Self'})).rejects.toThrow('Independent');
 await expect(s.rightsDecision(checker,r.id,{expectedVersion:r.version,decision:'APPROVED',rationale:'Stale'})).rejects.toThrow('Version');
 const approved=await s.rightsDecision(checker,r.id,{expectedVersion:p.version,decision:'APPROVED',rationale:'Independent licence evidence review'});
 expect(approved.status).toBe('GRANTED');expect((await s.withdraw(maker,r.id,{expectedVersion:approved.version,reason:'Withdraw fixture'})).status).toBe('WITHDRAWN');
 expect((await s.rights(foreign)).items).toEqual([]);
 const brand=await withMarketingTenant(db,org,async tx=>{await tx.brandMasterRevision.create({data:{organizationId:org,version:1,status:'APPROVED',sourceReference:'fixture',rules:{},proposedBy:maker.userId,approvedBy:checker.userId,approvedAt:new Date()}});return tx.brand.create({data:{organizationId:org,name:'Fixture brand',slug:'fixture',createdBy:maker.userId}});});
 const doc=await s.save(maker,{brandId:brand.id,title:'Draft',format:'A4',locale:'ar',market:'EG',audience:'INTERNAL',content:{headline:'Title',body:'Body',bullets:[],footer:'',references:[]},expectedVersion:0});expect((await s.preview(maker,doc.id)).dir).toBe('rtl');await expect(s.preview(foreign,doc.id)).rejects.toThrow('not found');
 expect(await withMarketingTenant(db,org,tx=>tx.auditEvent.count({where:{organizationId:org,action:{startsWith:'X3_'}}}))).toBeGreaterThanOrEqual(5);
 }finally{await db.$disconnect();}},90000);
});
