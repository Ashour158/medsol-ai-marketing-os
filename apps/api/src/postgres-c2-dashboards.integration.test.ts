import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,it,expect} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {DashboardService} from './dashboard.service.js';
import {ReportingService} from './reporting.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
import {withMarketingTenant} from './prisma.service.js';
describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('C2 dashboard isolation',()=>{
 it('isolates aggregates and layouts and fences concurrent version changes',async()=>{
 const db=new PrismaClient(),a='c2-a-'+randomUUID(),b='c2-b-'+randomUUID();
 try{await db.organization.createMany({data:[{id:a,name:'A'},{id:b,name:'B'}]});
 const identities=await Promise.all([a,b].map(async org=>{const u=await withMarketingTenant(db,org,tx=>tx.user.create({data:{organizationId:org,email:org+'@example.invalid',name:org,role:org===a?'ADMIN':'VIEWER',oidcSubject:'subject-'+org}}));return{organizationId:org,userId:u.id,email:u.email,role:u.role,subject:u.oidcSubject!};}));
 const [admin,viewer]=identities as [typeof identities[number],typeof identities[number]];
 await hydrateIdentityForTest(db,admin);await hydrateIdentityForTest(db,viewer);
 const svc=new DashboardService(integrationRuntime,new ReportingService(integrationRuntime),{snapshot:async()=>({incidentCoverage:{total:0}})} as any);
 await withMarketingTenant(db,a,tx=>tx.approval.create({data:{organizationId:a,objectType:'Campaign',objectId:'fixture',requiredAuthority:'HUMAN_MARKETING_AUTHORITY',riskLevel:'R2',requestedBy:admin.userId}}));
 expect((await svc.read(admin,'approvals')).widgets.byType?.value).toEqual([{objectType:'Campaign',count:1}]);expect((await svc.read(viewer,'approvals')).widgets.byType?.value).toEqual([]);
 const body={dashboardId:'executive',expectedVersion:0,widgets:[{id:'w',source:'executive',field:'runs',type:'bar',title:'Runs'}]};
 const saved=await svc.save(admin,body);expect(saved.version).toBe(1);await expect(svc.save(admin,body)).rejects.toThrow('version changed');expect((await svc.layouts(viewer)).layouts).toEqual([]);await expect(svc.save(viewer,body,true)).rejects.toThrow('dashboard:manage');
 }finally{await db.$disconnect();}
 },90000);
});
