import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {defaultTabLayout} from '@medsol/contracts';
import {WorkspaceLayoutService} from './workspace-layout.service.js';
const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
describe.skipIf(!enabled)('K1 PostgreSQL managed workspace layout',()=>{
 it('stores one audited, versioned layout per tenant and denies non-admins',async()=>{
  const db=new PrismaClient();
  const a='k1-a-'+randomUUID(),b='k1-b-'+randomUUID();
  const adminId='admin-'+randomUUID(),managerId='mgr-'+randomUUID();
  const admin={userId:adminId,organizationId:a,role:'ADMIN',email:'k1-admin@example.invalid',subject:'oidc-'+adminId};
  const manager={userId:managerId,organizationId:a,role:'MARKETING_MANAGER',email:'k1-mgr@example.invalid',subject:'oidc-'+managerId};
  try{
   await db.organization.createMany({data:[{id:a,name:'K1 tenant A'},{id:b,name:'K1 tenant B'}]});
   await db.user.createMany({data:[
    {id:adminId,organizationId:a,email:admin.email,name:'Admin',role:'ADMIN',oidcSubject:admin.subject},
    {id:managerId,organizationId:a,email:manager.email,name:'Manager',role:'MARKETING_MANAGER',oidcSubject:manager.subject}]});
   const svc=new WorkspaceLayoutService(integrationRuntime);
   const initial=await svc.get(a);
   expect([initial.isDefault,initial.version,initial.grantsPermissions]).toEqual([true,0,false]);
   const layout={...defaultTabLayout(),entries:defaultTabLayout().entries.map(e=>e.tabId==='journey'?{...e,enabled:false}:e),rolePins:{'marketing-manager':['calendar']}};
   const saved=await svc.save(a,admin,{layout,expectedVersion:0});
   expect(saved.version).toBe(1);
   expect((await svc.get(a)).layout.entries.find(e=>e.tabId==='journey')?.enabled).toBe(false);
   // stale version, locked tab, non-admin and other tenant are all rejected
   await expect(svc.save(a,admin,{layout,expectedVersion:0})).rejects.toThrow('changed');
   await expect(svc.save(a,admin,{layout:{version:1,entries:[{tabId:'settings',enabled:false,order:1}]},expectedVersion:1})).rejects.toThrow('locked');
   await expect(svc.save(a,manager,{layout,expectedVersion:1})).rejects.toThrow('tabs:manage');
   expect((await svc.get(b)).isDefault).toBe(true);
   await expect(svc.save(b,admin,{layout,expectedVersion:0})).rejects.toThrow('Cross-tenant');
   expect(await db.auditEvent.count({where:{organizationId:a,action:'WORKSPACE_LAYOUT_SAVED'}})).toBe(1);
   expect(await db.workspaceLayout.count({where:{organizationId:b}})).toBe(0);
  }finally{
   await db.auditEvent.deleteMany({where:{organizationId:{in:[a,b]}}});
   await db.workspaceLayout.deleteMany({where:{organizationId:{in:[a,b]}}});
   await db.user.deleteMany({where:{organizationId:{in:[a,b]}}});
   await db.organization.deleteMany({where:{id:{in:[a,b]}}});
   await db.$disconnect();
  }
 },60000);
});
