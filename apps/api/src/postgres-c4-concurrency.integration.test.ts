import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,it,expect} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {ConflictException,ForbiddenException} from '@nestjs/common';
import {SettingsService,externalEffectsDenied} from './settings.service.js';
import {DashboardService} from './dashboard.service.js';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
describe.skipIf(!enabled)('C4 PostgreSQL contention and settings boundaries',()=>{
 it('runs ten simultaneous saves on each canonical owner; only success or explicit 409',async()=>{
  const db=new PrismaClient(),org='c4-'+randomUUID();
  try{
   await db.organization.create({data:{id:org,name:'C4 concurrency fixture'}});
   const create=async(role:string)=>{
    const user=await withMarketingTenant(db,org,tx=>tx.user.create({data:{organizationId:org,email:randomUUID()+'@example.invalid',name:role,role,oidcSubject:randomUUID()}}));
    const identity={organizationId:org,userId:user.id,email:user.email,role:user.role,subject:user.oidcSubject!};
    await hydrateIdentityForTest(db,identity);return identity;
   };
   const admin=await create('ADMIN'),viewer=await create('VIEWER');
   const settings=new SettingsService(integrationRuntime),dashboards=new DashboardService(integrationRuntime,{} as any,{} as any);
   const before=await settings.effectiveSettings(org);
   expect(externalEffectsDenied(before,false)).toBe(true);
   expect(externalEffectsDenied({'features.killSwitchExternalEffects':'false'},false)).toBe(true);
   expect(externalEffectsDenied({'features.killSwitchExternalEffects':false},true)).toBe(true);
   const base={scope:'ORGANIZATION',ref:'',expectedVersion:0};
   const results=await Promise.allSettled(Array.from({length:10},(_,i)=>settings.update(admin,{...base,patch:{'org.displayName':'Concurrent name '+i}})));
   const dashboardResults=await Promise.allSettled(Array.from({length:10},()=>dashboards.save(admin,{dashboardId:'executive',expectedVersion:0,widgets:[]})));
   for(const group of [results,dashboardResults]){
    expect(group.filter(x=>x.status==='fulfilled')).toHaveLength(1);
    for(const item of group)if(item.status==='rejected')expect(item.reason).toBeInstanceOf(ConflictException);
   }
   expect((await settings.get(admin,'ORGANIZATION','')).version).toBe(1);
   await expect(settings.update(viewer,{...base,patch:{'org.displayName':'Unauthorized'}})).rejects.toBeInstanceOf(ForbiddenException);
   await expect(settings.update(viewer,{scope:'BRAND',ref:'unknown-brand',expectedVersion:0,patch:{'brand.toneOfVoice':'Unauthorized'}})).rejects.toBeInstanceOf(ForbiddenException);
   await expect(settings.update(viewer,{scope:'USER',ref:admin.userId,expectedVersion:0,patch:{'user.locale':'ar'}})).rejects.toBeInstanceOf(ForbiddenException);
   expect((await settings.update(viewer,{scope:'USER',ref:viewer.userId,expectedVersion:0,patch:{'user.locale':'ar'}})).version).toBe(1);
   expect((await settings.get(viewer,'USER','')).values['user.locale']).toBe('ar');
   expect(await withMarketingTenant(db,org,tx=>tx.auditEvent.count({where:{organizationId:org,action:'DASHBOARD_LAYOUT_SAVED'}}))).toBe(1);
  }finally{await db.$disconnect();}
 },90000);
});
