import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,it,expect} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {SettingsService} from './settings.service.js';
import {AppManagementService} from './app-management.service.js';
import {withMarketingTenant} from './prisma.service.js';
describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('C3 PostgreSQL settings isolation',()=>{
 it('isolates scopes and tenants, rejects stale writes and unauthorized keys, audits only changes',async()=>{
 const db=new PrismaClient(),a='c3-a-'+randomUUID(),b='c3-b-'+randomUUID();
 try{
 await db.organization.createMany({data:[{id:a,name:'A'},{id:b,name:'B'}]});
 const create=async(org:string,role:string)=>{const u=await withMarketingTenant(db,org,tx=>tx.user.create({data:{organizationId:org,email:randomUUID()+'@example.invalid',name:role,role,oidcSubject:randomUUID()}}));return{organizationId:org,userId:u.id,email:u.email,role:u.role,subject:u.oidcSubject!};};
 const admin=await create(a,'ADMIN'),other=await create(b,'ADMIN'),analyst=await create(a,'ANALYST');
 const svc=new SettingsService(integrationRuntime),body={scope:'ORGANIZATION',ref:'',expectedVersion:0,patch:{'org.displayName':'Tenant A','org.industryPacks':['LIFE_SCIENCES']}};
 const saved=await svc.update(admin,body);expect(saved.version).toBe(1);
 await expect(svc.update(admin,body)).rejects.toThrow('version changed');
 expect((await svc.get(other,'ORGANIZATION','')).values['org.displayName']).toBe('');
 await expect(svc.update(analyst,{...body,patch:{'ai.provider':'openai'}})).rejects.toThrow('Marketing permission denied');
 await expect(svc.get(analyst,'USER',admin.userId)).rejects.toThrow();
 await svc.update(analyst,{scope:'USER',ref:analyst.userId,expectedVersion:0,patch:{'user.locale':'ar'}});
 expect((await svc.get(analyst,'USER','')).values['user.locale']).toBe('ar');expect((await svc.get(admin,'USER','')).values['user.locale']).toBe('en');
 expect((await svc.claimsReview(admin)).level).toBe('REGULATED');
 const event=await withMarketingTenant(db,a,tx=>tx.auditEvent.findFirst({where:{organizationId:a,action:'SETTINGS_UPDATED',actorId:admin.userId}}));
 expect(event?.after).toEqual(body.patch);
 const mgmt=new AppManagementService(integrationRuntime,{} as any,{} as any);
 expect((await mgmt.audit(other,{})).records).toEqual([]);
 expect((await mgmt.audit(admin,{limit:'1'})).records).toHaveLength(1);
 expect((await mgmt.exportAudit(admin,{})).csv).toContain('SETTINGS_UPDATED');
 }finally{await db.$disconnect();}
 },90000);
});
