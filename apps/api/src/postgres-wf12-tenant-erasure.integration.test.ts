import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,expect,it} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {CampaignService} from './campaign.service.js';
import {OutboxService} from './outbox.service.js';
import {eraseTenant} from './tenant-erasure.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
describe.skipIf(!enabled)('PostgreSQL WF12 tenant erasure',()=>{
 it('erases only the offboarded tenant after the governed flow, with a certificate, and refuses before it',async()=>{
  const db=new PrismaClient(),a='erase-a-'+randomUUID(),b='erase-b-'+randomUUID();
  try{
   await db.$connect();
   const seed=async(org:string)=>{
    await db.organization.create({data:{id:org,name:org}});
    const admin=await db.user.create({data:{organizationId:org,email:'admin-'+randomUUID()+'@example.com',name:'Admin',role:'CMO'}});
    const reviewer=await db.user.create({data:{organizationId:org,email:'rev-'+randomUUID()+'@example.com',name:'Reviewer',role:'CMO'}});
    const objective=await db.marketingObjective.create({data:{organizationId:org,name:'Awareness',description:'Erasure test'}});
    await new CampaignService(integrationRuntime,new OutboxService(integrationRuntime)).create({commandId:randomUUID(),correlationId:randomUUID(),organizationId:org,
     objectiveId:objective.id,code:'ER_'+randomUUID().replace(/-/g,'').slice(0,10).toUpperCase(),name:'Campaign',riskLevel:'R1'},admin.id);
    await db.auditEvent.create({data:{organizationId:org,actorType:'HUMAN',actorId:admin.id,action:'TEST',objectType:'Organization',objectId:org,correlationId:randomUUID()}});
    const request=await db.tenantDeletionRequest.create({data:{organizationId:org,status:'IN_REVIEW',reason:'Customer is leaving',requestedBy:admin.id,notBefore:new Date(Date.now()-86400000)}});
    const approval=await db.approval.create({data:{organizationId:org,objectType:'Governed:TenantDeletionRequest',objectId:request.id,requiredAuthority:'HUMAN_MARKETING_AUTHORITY',riskLevel:'R3',requestedBy:admin.id,decision:'APPROVED',decidedBy:reviewer.id} as any});
    await db.tenantDeletionRequest.update({where:{id:request.id},data:{approvalId:approval.id}});
    return request.id;
   };
   const requestA=await seed(a);await seed(b);
   // Agency grants in both directions (A is client of B, and B is client of A) block the Organization delete unless erased.
   const grant=async(client:string,agency:string)=>db.$transaction(async tx=>{
    await tx.$queryRaw`SELECT set_config('app.marketing_tenant_id', ${client}, true)`;
    const brand=await tx.brand.create({data:{organizationId:client,slug:'b-'+randomUUID().slice(0,8),name:'Brand',createdBy:'seed'}});
    return tx.agencyGrant.create({data:{clientOrganizationId:client,agencyOrganizationId:agency,brandId:brand.id,actions:['campaign:read'],expiresAt:new Date(Date.now()+86400000),createdBy:'seed'}});
   });
   const g1=await grant(a,b),g2=await grant(b,a);
   // Outside the erasure transaction, grant history still cannot be deleted.
   await expect(db.$transaction(async tx=>{await tx.$queryRaw`SELECT set_config('app.marketing_tenant_id', ${a}, true)`;
    return tx.$executeRawUnsafe('DELETE FROM "AgencyGrant" WHERE "id"=$1',g1.id);})).rejects.toThrow();
   const countRows=async(org:string)=>{const tables=await db.$queryRawUnsafe<{table_name:string}[]>(`SELECT c.table_name FROM information_schema.columns c JOIN information_schema.tables t ON t.table_schema=c.table_schema AND t.table_name=c.table_name WHERE c.table_schema='public' AND c.column_name='organizationId' AND t.table_type='BASE TABLE'`);
    let n=0;for(const {table_name} of tables){const [r]=await db.$queryRawUnsafe<{n:bigint}[]>(`SELECT count(*)::bigint n FROM "${table_name}" WHERE "organizationId"=$1`,org);n+=Number(r!.n);}return n;};
   const before=await countRows(b);
   const run=(execute:boolean,extra:{exportAcknowledged?:boolean}={})=>eraseTenant(db,{organizationId:a,requestId:requestA,operator:'platform-operator',execute,...extra});
   // Not yet READY_FOR_HANDOFF.
   await expect(run(true,{exportAcknowledged:true})).rejects.toThrow(/READY_FOR_HANDOFF/);
   await db.tenantDeletionRequest.update({where:{id:requestA},data:{status:'READY_FOR_HANDOFF'}});
   await expect(run(true)).rejects.toThrow(/portable export/);
   const dry=await run(false,{exportAcknowledged:true});
   expect(dry.dryRun).toBe(true);
   if(!dry.dryRun)throw Error('expected dry run');
   expect(dry.plan.tables.map(t=>t.table)).toEqual(expect.arrayContaining(['User','Campaign','AuditEvent','Approval','TenantDeletionRequest']));
   expect(dry.plan.agencyGrants).toBe(2);
   expect(await countRows(a)).toBeGreaterThan(0);
   const done=await run(true,{exportAcknowledged:true});
   if(done.dryRun)throw Error('expected execution');
   expect(done.certificate).toMatchObject({organizationId:a,requestId:requestA,operator:'platform-operator',remaining:0});
   expect(done.certificate.digest).toMatch(/^sha256:[a-f0-9]{64}$/);
   expect(await countRows(a)).toBe(0);
   expect(await db.organization.count({where:{id:a}})).toBe(0);
   expect(await countRows(b)).toBe(before);
   expect(await db.organization.count({where:{id:b}})).toBe(1);
   const grantsLeft=await db.$transaction(async tx=>{await tx.$queryRaw`SELECT set_config('app.marketing_tenant_id', ${b}, true)`;
    return tx.agencyGrant.findMany({where:{id:{in:[g1.id,g2.id]}},select:{id:true}});});
   expect(grantsLeft).toEqual([]);
  }finally{await db.$disconnect();}
 },60_000);
});
