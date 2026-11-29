import {describe,it,expect,beforeAll,afterAll} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {Y3FinanceOperations} from './y3-finance-operations.js';
import {Y3WorkOperations} from './y3-work-operations.js';
import {withMarketingTenant} from './prisma.service.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';
describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('Y3 PostgreSQL',()=>{
 const db=new PrismaClient(),org='y3-'+randomUUID(),other='y3-'+randomUUID();
 const mk=(role:string,organizationId=org)=>{const id=randomUUID();return {userId:id,organizationId,role,email:id+'@example.invalid',subject:id};};
 const maker=mk('ADMIN'),checker=mk('ADMIN'),viewer=mk('VIEWER'),foreign=mk('ADMIN',other);
 const finance=new Y3FinanceOperations(db as any),work=new Y3WorkOperations(db as any);
 beforeAll(async()=>{
  await db.organization.createMany({data:[{id:org,name:'Y3 A'},{id:other,name:'Y3 B'}]});
  for(const a of [maker,checker,viewer,foreign]){
   await withMarketingTenant(db,a.organizationId,tx=>tx.user.create({data:{id:a.userId,organizationId:a.organizationId,
    email:a.email,name:a.userId,role:a.role,oidcSubject:a.subject}}));
   await hydrateIdentityForTest(db,a);
  }
 });
 afterAll(()=>db.$disconnect());
 const rule=()=>({title:'Review',frequency:'DAILY',firstAt:'2026-11-28T00:00:00.000Z',endAt:'2026-11-28T00:00:00.000Z',
  expectedVersion:0,task:{title:'Review',description:'Review work',assignee:maker.userId,estimateMinutes:60,priority:'NORMAL'}});
 it('creates native recurring rules',async()=>expect(await work.saveRule(maker,{rule:rule()})).toMatchObject({enabled:true,version:1}));
 it('denies viewer mutation',async()=>await expect(work.saveRule(viewer,{rule:rule()})).rejects.toThrow());
 it('denies foreign access',async()=>{
  const row=await work.saveRule(maker,{rule:rule()});
  await expect(work.generate(foreign,row.id,{action:'GENERATE_DUE',expectedVersion:1})).rejects.toThrow('not found');
 });
 it('rejects stale rule changes',async()=>{
  const row=await work.saveRule(maker,{rule:rule()});
  await expect(work.generate(maker,row.id,{action:'DISABLE',expectedVersion:0})).rejects.toThrow();
 });
 it('writes a same-tenant audit event',async()=>{
  const row=await work.saveRule(maker,{rule:rule()});
  const count=await withMarketingTenant(db,org,tx=>tx.auditEvent.count({where:{organizationId:org,entityId:row.id}}));
  expect(count).toBeGreaterThan(0);
 });
 it('requires independent finance decision',async()=>{
  const line=await withMarketingTenant(db,org,tx=>tx.marketingPlanLine.create({data:{organizationId:org,
   year:2026,quarter:4,program:'Review',tactic:'Review',market:'EG',channel:'email',currency:'EGP',
   plannedMinor:100,status:'APPROVED',createdBy:maker.userId}}));
  const proposal=await finance.amendment(maker,{planLineId:line.id,expectedVersion:1,amountMinor:120,reason:'Updated allocation'});
  const decision={expectedVersion:proposal.version,decision:'APPROVED',rationale:'Independent review'};
  await expect(finance.amendmentDecision(maker,proposal.id,decision)).rejects.toThrow();
  expect(await finance.amendmentDecision(checker,proposal.id,decision)).toMatchObject({status:'APPROVED'});
 });
 it('generates a due occurrence exactly once',async()=>{
  const row=await work.saveRule(maker,{rule:rule()});
  const body={action:'GENERATE_DUE',expectedVersion:row.version};
  expect((await work.generate(maker,row.id,body) as any).created).toBe(1);
  expect((await work.generate(maker,row.id,body) as any).created).toBe(0);
 });
});
