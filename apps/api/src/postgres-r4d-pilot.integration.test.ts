import {integrationRuntime} from './integration-runtime.test-helper.js';
import {randomUUID} from "node:crypto";
import {PrismaClient} from "@prisma/client";
import {describe,expect,it} from "vitest";
import {Y2AdminOperations} from "./y2-admin-operations.js";
import {SettingsService} from "./settings.service.js";
import {WorkspaceUsageService} from "./workspace-usage.service.js";
import {withMarketingTenant,type PrismaService} from "./prisma.service.js";
import type {MarketingLearningService} from "./marketing-learning.service.js";
import {TenantBrandService} from "./tenant-brand.service.js";
import {TenantRolePolicyService} from "./tenant-role-policy.service.js";
import {hydrateIdentityForTest} from "./test-helpers/hydrate-identity.js";

describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=="1")("R4d pilot operations on PostgreSQL",()=>{
 it("keeps activation opt-in and makes manual invoice references idempotent within a tenant",async()=>{
  const client=new PrismaClient(),db=client as PrismaService;
  const tenants=new TenantBrandService(integrationRuntime,new TenantRolePolicyService(integrationRuntime));
  const organizationId="pilot-"+randomUUID(),email=organizationId+"@example.invalid";
  try{
   const owner=await tenants.provisionFirstAdministrator({organizationId,email,subject:"pilot-local-"+organizationId},"Pilot rehearsal");
   const actor={organizationId,email,subject:"pilot-local-"+organizationId,userId:owner.firstAdministratorId,role:"ADMIN"};
   await hydrateIdentityForTest(client,actor);
   const usage=new WorkspaceUsageService(integrationRuntime);
   expect(await usage.list(actor,{})).toMatchObject({enabled:false,funnel:[]});
   await new SettingsService(integrationRuntime).update(actor,{scope:"ORGANIZATION",ref:"",patch:{"features.usageAnalyticsEnabled":true},expectedVersion:0});
   expect(await usage.list(actor,{})).toMatchObject({enabled:true,funnel:[
    {id:"onboarding",reached:true},{id:"campaign",reached:false},{id:"approval",reached:false},{id:"scheduled",reached:false},
   ]});
   const subscriptions=new Y2AdminOperations(integrationRuntime,{} as MarketingLearningService);
   const form={reference:"Pilot invoice 01",amountMinor:12345,currency:"KWD",issuedOn:"2026-11-30"};
   await expect(subscriptions.manualInvoices(actor,form)).rejects.toMatchObject({status:409});
   await subscriptions.entitlement(actor,{plan:"Pilot",seatLimit:3,campaignLimit:2,features:{},expectedVersion:0});
   const result=await subscriptions.manualInvoices(actor,form);
   expect(result).toMatchObject({invoice:{...form,plan:"Pilot"},externalEffectsAuthorized:false});
   expect(await subscriptions.manualInvoices(actor,form)).toMatchObject({replayed:true});
   await expect(subscriptions.manualInvoices(actor,{...form,amountMinor:100})).rejects.toMatchObject({status:409});
   await expect(withMarketingTenant(db,organizationId,tx=>tx.tenantManualInvoice.count({where:{organizationId}}))).resolves.toBe(1);
  }finally{await client.$disconnect();}
 },30_000);
});
