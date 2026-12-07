import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,it,expect} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {CmoDashboardOperations} from './cmo-dashboard.service.js';
import {DashboardService} from './dashboard.service.js';
import {ReportingService} from './reporting.service.js';
import {ModelBudgetService} from './model-budget.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
import {withMarketingTenant} from './prisma.service.js';
/** v2.8 Part XIV WF97: CMO dashboard aggregates per currency, labels figures and isolates tenants. */
describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('WF97 CMO dashboard',()=>{
 it('aggregates budget per currency with review labels and isolates tenants',async()=>{
  const db=new PrismaClient(),a='cmo-a-'+randomUUID(),b='cmo-b-'+randomUUID();
  try{
   await db.organization.createMany({data:[{id:a,name:'A'},{id:b,name:'B'}]});
   const ids=await Promise.all([a,b].map(async org=>{const u=await withMarketingTenant(db,org,tx=>tx.user.create({data:{organizationId:org,email:org+'@example.invalid',name:org,role:'ADMIN',oidcSubject:'s-'+org}}));
    return{userId:u.id,organizationId:org,email:u.email,role:'ADMIN',subject:'s-'+org} as any;}));
   for(const i of ids)await hydrateIdentityForTest(db,i);
   const command={snapshot:async()=>({incidentCoverage:{total:2,shown:2}})} as any;
   const reports=new ReportingService(integrationRuntime);
   const svc=new CmoDashboardOperations(integrationRuntime,new DashboardService(integrationRuntime,reports,command),new ModelBudgetService(integrationRuntime),command);
   const now=new Date();
   await withMarketingTenant(db,a,async tx=>{
    const obj=await tx.marketingObjective.create({data:{organizationId:a,name:'Objective',description:'Objective for WF97'}});
    const c=await tx.campaign.create({data:{organizationId:a,code:'C1',name:'Camp',objectiveId:obj.id}});
    await tx.marketingPlanLine.create({data:{organizationId:a,year:2026,quarter:4,program:'P',tactic:'T',campaignId:c.id,market:'EG',channel:'social',currency:'USD',plannedMinor:100000,status:'APPROVED',createdBy:ids[0].userId}});
    await tx.marketingPlanLine.create({data:{organizationId:a,year:2026,quarter:4,program:'P',tactic:'T',market:'EG',channel:'social',currency:'EGP',plannedMinor:500000,status:'APPROVED',createdBy:ids[0].userId}});
    await tx.marketingMetricObservation.createMany({data:[
     {organizationId:a,campaignId:c.id,sourceSystem:'meta_export',sourceRecordId:'r1',metricKey:'spend_micros',value:300_000_000n,currency:'USD',observedAt:now,sourceReference:'x',status:'REVIEWED',submittedBy:ids[1].userId,reviewedBy:ids[0].userId,reviewedAt:now},
     {organizationId:a,campaignId:c.id,sourceSystem:'meta_export',sourceRecordId:'r2',metricKey:'spend_micros',value:100_000_000n,currency:'USD',observedAt:now,sourceReference:'x',status:'QUARANTINED',submittedBy:ids[0].userId}]});
    await tx.approval.create({data:{organizationId:a,objectType:'Campaign',objectId:c.id,requiredAuthority:'HUMAN_MARKETING_AUTHORITY',riskLevel:'R2',requestedBy:ids[0].userId}});
   });
   const out=await svc.read(ids[0]) as any;
   const usd=out.budget.rows.find((r:any)=>r.currency==='USD'),egp=out.budget.rows.find((r:any)=>r.currency==='EGP');
   expect(usd.approvedPlanMinor.value).toBe(100000);expect(egp.approvedPlanMinor.value).toBe(500000);
   expect(usd.actualReviewedMicros).toMatchObject({value:'300000000',reviewState:'REVIEWED'});
   expect(usd.actualUnreviewedMicros).toMatchObject({value:'100000000',reviewState:'UNREVIEWED'});
   expect(out.approvals.value.find((r:any)=>r.objectType==='Campaign').total).toBe(1);
   expect(out.incidents.value.open).toBe(2);expect(out.externalEffectsAuthorized).toBe(false);
   const other=await svc.read(ids[1]) as any;
   expect(other.budget.rows).toEqual([]);expect(other.approvals.value).toEqual([]);
   await expect(svc.read(ids[0],{organizationId:b})).rejects.toThrow('Unknown dashboard filter');
  }finally{await db.$disconnect();}
 },120000);
});
