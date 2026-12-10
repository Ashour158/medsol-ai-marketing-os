import {integrationRuntime} from './integration-runtime.test-helper.js';
import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {randomUUID} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {CANONICAL_AGENT_IDS} from '@medsol/contracts';
import {withMarketingTenant,type PrismaService} from './prisma.service.js';
import {X5WorkforceOperations} from './x5-workforce-operations.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';

const day=86_400_000;
describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('Z7 runtime telemetry on PostgreSQL',()=>{
 const db=new PrismaClient() as PrismaService;
 const org='z7-'+randomUUID();
 const other='z7-'+randomUUID();
 const now=new Date();
 const agentId=CANONICAL_AGENT_IDS[0];
 const user=(role:string,organizationId=org)=>{
  const userId=randomUUID();
  return {userId,organizationId,role,subject:userId,email:userId+'@example.invalid'};
 };
 const admin=user('ADMIN');
 const viewer=user('VIEWER');
 const restricted=user('VIEWER');
 const foreign=user('ADMIN',other);
 const workforce=new X5WorkforceOperations(integrationRuntime);
 beforeAll(async()=>{
  await db.organization.createMany({data:[{id:org,name:'Z7'},{id:other,name:'Z7 peer'}]});
  for(const a of [admin,viewer,restricted,foreign]){
   await withMarketingTenant(db,a.organizationId,tx=>tx.user.create({data:{
    id:a.userId,organizationId:a.organizationId,name:a.role,role:a.role,email:a.email,oidcSubject:a.subject,
   }}));
   await hydrateIdentityForTest(db,a);
  }
  await withMarketingTenant(db,org,async tx=>{
   const role=await tx.tenantRoleDefinition.create({data:{
    organizationId:org,key:'report-reader',name:'Restricted reader',permissions:['campaign:view'],createdBy:admin.userId,
   }});
   await tx.user.update({where:{id:restricted.userId},data:{tenantRoleDefinitionId:role.id}});
   await tx.agent.create({data:{id:agentId,organizationId:org,name:'Canonical agent',capabilities:[]}});
   await tx.agentExecution.createMany({data:[
    {organizationId:org,agentId,correlationId:'z7-recent',input:{},status:'COMPLETED',startedAt:new Date(now.getTime()-day)},
    {organizationId:org,agentId,correlationId:'z7-earlier',input:{},status:'FAILED',startedAt:new Date(now.getTime()-10*day)},
   ]});
   await tx.modelUsage.createMany({data:[
    {organizationId:org,agentId,requestId:'z7-billed',reservedMicros:600n,actualMicros:500n,status:'SETTLED',
     billingStatus:'VERIFIED',verifiedBilledMicros:450n,billedEvidenceReference:'internal:billing/fixture',
     billedVerifiedAt:now,createdAt:new Date(now.getTime()-day)},
    {organizationId:org,agentId,requestId:'z7-reserved',reservedMicros:999n,status:'RESERVED',
     createdAt:new Date(now.getTime()-day)},
   ]});
  });
 });
 afterAll(()=>db.$disconnect());

 it('reports recorded outcomes and separate cost figures from the existing ledgers',async()=>{
  const result=await workforce.runtimeTelemetry(admin,{days:'7'},now);
  expect(result.agents).toHaveLength(1);
  expect(result.agents[0]).toMatchObject({
   agentId,recorded:1,completed:1,failed:0,cost:{settledRequests:1,estimatedMicros:'500',verifiedMicros:'450'},
  });
  expect((await workforce.runtimeTelemetry(admin,{days:'30'},now)).agents[0]?.failed).toBe(1);
 });

 it('denies readers lacking workforce:view',async()=>{
  await expect(workforce.runtimeTelemetry(restricted,{},now)).rejects.toMatchObject({
   status:403,message:expect.stringContaining('workforce:view'),
  });
 });

 it('leaves the cost ledger hidden from a workforce-only reader',async()=>{
  const result=await workforce.runtimeTelemetry(viewer,{},now);
  expect(result).toMatchObject({canReadCost:false,agents:[{agentId,cost:null}]});
 });

 it('returns only the caller tenant and rejects a tenant selector',async()=>{
  expect((await workforce.runtimeTelemetry(foreign,{},now)).agents).toEqual([]);
  await expect(workforce.runtimeTelemetry(foreign,{organizationId:org},now)).rejects.toMatchObject({status:400});
 });
});
