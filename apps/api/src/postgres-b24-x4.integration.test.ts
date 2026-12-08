import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,it,expect} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
import {X4AdminOperations} from './x4-admin-operations.js';
describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('X4 real tenant configuration and support',()=>{
 it('reviews exact config without applying and preserves requester support scope',async()=>{const db=new PrismaClient(),org='x4-'+randomUUID(),other='x4-other-'+randomUUID();try{
 await db.organization.createMany({data:[{id:org,name:'X4 fixture'},{id:other,name:'Other'}]});
 async function actor(organizationId:string,role='ADMIN'){const u=await withMarketingTenant(db,organizationId,tx=>tx.user.create({data:{organizationId,email:randomUUID()+'@example.invalid',name:role,role,oidcSubject:randomUUID()}}));const i={organizationId,userId:u.id,subject:u.oidcSubject!,email:u.email,role:u.role};await hydrateIdentityForTest(db,i);return i;}
 const maker=await actor(org),reviewer=await actor(org),foreign=await actor(other),viewer=await actor(org,'VIEWER'),s=new X4AdminOperations(integrationRuntime);
 const def={definition:{objectType:'TASK',key:'region',label:'Region',fieldType:'ENUM',required:true,options:['EG']},expectedVersion:0};
 await expect(s.saveField(viewer,def)).rejects.toThrow();const f=await s.saveField(maker,def);await expect(s.saveField(foreign,{...def,id:f.id,expectedVersion:f.version})).rejects.toThrow('not found');
 expect((await s.formPreview(maker,{objectType:'TASK',values:{region:'EG'}})).values).toEqual({region:'EG'});
 const p=await s.package(maker,{title:'Locale',patch:{'org.locale':'ar'}}),submitted=await s.packageReview(maker,p.id,{expectedVersion:p.version});
 await expect(s.packageReview(maker,p.id,{expectedVersion:submitted.version,decision:'APPROVED',rationale:'Self'},true)).rejects.toThrow('Independent');
 const reviewed=await s.packageReview(reviewer,p.id,{expectedVersion:submitted.version,decision:'APPROVED',rationale:'Independent configuration review'},true);expect(reviewed.status).toBe('REVIEW_ACCEPTED_NOT_APPLIED');expect(await withMarketingTenant(db,org,tx=>tx.settingsDocument.count({where:{organizationId:org}}))).toBe(0);
 const t=await s.raise(maker,{title:'App issue',category:'BUG',priority:'HIGH',description:'Fixture issue',diagnostics:{appVersion:'1',tab:'support',errorCode:'ERR'}});
 await expect(s.ticketAction(foreign,t.id,{expectedVersion:t.version,action:'ASSIGN',assignedTo:foreign.userId})).rejects.toThrow('not found');
 const assigned=await s.ticketAction(reviewer,t.id,{expectedVersion:t.version,action:'ASSIGN',assignedTo:reviewer.userId});
 await expect(s.ticketAction(reviewer,t.id,{expectedVersion:t.version,action:'RESOLVE',resolution:'Resolved'})).rejects.toThrow('Version');
 const resolved=await s.ticketAction(reviewer,t.id,{expectedVersion:assigned.version,action:'RESOLVE',resolution:'Resolved fixture issue'});expect((await s.ticketAction(maker,t.id,{expectedVersion:resolved.version,action:'ACKNOWLEDGE'})).status).toBe('CLOSED');
 expect((await s.support(foreign)).tickets).toEqual([]);expect(await withMarketingTenant(db,org,tx=>tx.auditEvent.count({where:{organizationId:org,action:{startsWith:'X4_'}}}))).toBeGreaterThanOrEqual(7);
 }finally{await db.$disconnect();}},90000);
});
