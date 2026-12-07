// Blueprint: WF69 (Part XV) — approval reminder and escalation through the existing notification sweep.
import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {NotificationService} from './notification.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
describe.skipIf(!enabled)('R8 WF69 PostgreSQL approval deadlines',()=>{
 it('reminds approvers once, escalates once to managers, never notifies the requester, and stays tenant-scoped',async()=>{
  const db=new PrismaClient(),a='r8-a-'+randomUUID(),b='r8-b-'+randomUUID();
  const mk=(role:string,org=a)=>{const id=role.toLowerCase()+'-'+randomUUID();return{userId:id,organizationId:org,role,email:id+'@example.invalid',subject:'oidc-'+id};};
  const maker=mk('MARKETING_DIRECTOR'),checker=mk('MARKETING_DIRECTOR'),admin=mk('ADMIN'),foreign=mk('ADMIN',b);
  try{
   await db.organization.createMany({data:[{id:a,name:'R8 A'},{id:b,name:'R8 B'}]});
   await db.user.createMany({data:[maker,checker,admin,foreign].map(u=>({id:u.userId,organizationId:u.organizationId,email:u.email,name:u.userId,role:u.role,oidcSubject:u.subject}))});
   for(const u of [maker,checker,admin,foreign])await hydrateIdentityForTest(db,u);
   const now=new Date();
   const recent=await db.approval.create({data:{organizationId:a,objectType:'CAMPAIGN',objectId:'c-recent',requiredAuthority:'campaign:approve',riskLevel:'R2',requestedBy:maker.userId,createdAt:new Date(now.getTime()-2*3_600_000)}});
   const late=await db.approval.create({data:{organizationId:a,objectType:'CAMPAIGN',objectId:'c-late',requiredAuthority:'campaign:approve',riskLevel:'R2',requestedBy:maker.userId,createdAt:new Date(now.getTime()-30*3_600_000)}});
   const stuck=await db.approval.create({data:{organizationId:a,objectType:'CAMPAIGN',objectId:'c-stuck',requiredAuthority:'campaign:approve',riskLevel:'R2',requestedBy:maker.userId,createdAt:new Date(now.getTime()-80*3_600_000)}});
   const notes=new NotificationService(integrationRuntime);
   await notes.sweep(a,now,true);
   const of=async(u:{userId:string},type:string)=>(await db.notification.findMany({where:{organizationId:u===foreign?b:a,userId:u.userId,type}})).map(n=>n.sourceId).sort();
   expect(await of(checker,'approval.overdue')).toEqual([late.id,stuck.id].sort());
   expect(await of(maker,'approval.overdue')).toEqual([]);
   expect(await of(admin,'sla.escalated')).toEqual([stuck.id]);
   expect(await of(maker,'sla.escalated')).toEqual([]);
   expect(await of(foreign,'approval.overdue')).toEqual([]);
   expect((await of(checker,'approval.overdue'))).not.toContain(recent.id);
   expect((await notes.sweep(a,now,true)).created).toBe(0);
  }finally{
   await db.notification.deleteMany({where:{organizationId:{in:[a,b]}}});
   await db.$disconnect();
  }
 },60000);
});
