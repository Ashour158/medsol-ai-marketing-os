import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,expect,it} from 'vitest';
import {randomUUID} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {TenantRolePolicyService} from './tenant-role-policy.service.js';
import {TenantBrandService} from './tenant-brand.service.js';
import {SettingsService} from './settings.service.js';
import {WorkspaceUsageService} from './workspace-usage.service.js';
import {withMarketingTenant,type PrismaService} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';

describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('R3f tenant provisioning and usage',()=>{
 it('provisions one administrator, resolves preferences and records only opted-in tenant counts',async()=>{
  const db=new PrismaClient(),prisma=db as PrismaService;
  const tenants=new TenantBrandService(integrationRuntime,new TenantRolePolicyService(integrationRuntime)),settings=new SettingsService(integrationRuntime),usage=new WorkspaceUsageService(integrationRuntime);
  const authority=(prefix:string)=>({organizationId:prefix+'-'+randomUUID(),subject:prefix+'-subject',email:prefix+'@example.invalid'});
  try{
   const owner=authority('first');
   const [one,two]=await Promise.allSettled([
    tenants.provisionFirstAdministrator(owner,'First company'),tenants.provisionFirstAdministrator(owner,'Competing request'),
   ]);
   const successes=[one,two].flatMap(result=>result.status==='fulfilled'?[result.value]:[]);
   expect(successes).toHaveLength(1);
   const first={...owner,userId:successes[0]!.firstAdministratorId,role:'ADMIN'};
   const foreign=authority('other');
   const provisioned=await tenants.provisionFirstAdministrator(foreign,'Other company');
   const other={...foreign,userId:provisioned.firstAdministratorId,role:'ADMIN'};
   await hydrateIdentityForTest(db,first);
   await hydrateIdentityForTest(db,other);
   expect(await settings.workspacePreferences(first)).toMatchObject({locale:'en',helpEnabled:true,usageEnabled:false});
   expect(await usage.record(first,{tabId:'company'})).toMatchObject({recorded:false});
   await settings.update(first,{scope:'USER',ref:first.userId,patch:{'user.locale':'ar','user.pinnedWorkspaceSections':['company']},expectedVersion:0});
   await settings.update(first,{scope:'ORGANIZATION',ref:'',patch:{'features.usageAnalyticsEnabled':true,'org.workspaceHubOrder':['settings','plan']},expectedVersion:0});
   expect(await settings.workspacePreferences(first)).toMatchObject({locale:'ar',usageEnabled:true,pinnedSections:['company'],hubOrder:['settings','plan']});
   expect(await settings.workspacePreferences(other)).toMatchObject({pinnedSections:[],hubOrder:[]});
   await usage.record(first,{tabId:'company'});
   await usage.record(first,{tabId:'company'});
   expect(await usage.list(first,{})).toMatchObject({enabled:true,usage:[{tabId:'company',opens:2}]});
   expect(await usage.list(other,{})).toMatchObject({enabled:false,usage:[]});
   await expect(usage.record(first,{tabId:'company',organizationId:other.organizationId})).rejects.toMatchObject({status:400});
   const actions=await withMarketingTenant(db,first.organizationId,tx=>tx.auditEvent.findMany({select:{action:true,after:true}}));
   expect(actions.filter(item=>item.action==='SETTINGS_UPDATED').map(item=>item.after)).toEqual(expect.arrayContaining([
    expect.objectContaining({'user.pinnedWorkspaceSections':['company']}),
    expect.objectContaining({'org.workspaceHubOrder':['settings','plan']}),
   ]));
   expect(actions.map(item=>item.action)).toEqual(expect.arrayContaining(['TENANT_FIRST_ADMIN_PROVISIONED','WORKSPACE_OPEN_COUNTED']));
  }finally{await db.$disconnect();}
 },60_000);
});
