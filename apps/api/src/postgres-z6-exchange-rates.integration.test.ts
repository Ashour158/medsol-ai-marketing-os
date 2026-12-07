import {integrationRuntime} from './integration-runtime.test-helper.js';
import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {randomUUID} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {PrismaService,withMarketingTenant} from './prisma.service.js';
import {Y3FinanceOperations} from './y3-finance-operations.js';
import {hydrateIdentityForTest} from './test-helpers/hydrate-identity.js';

describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('Z6 approved rates on PostgreSQL',()=>{
 const db=new PrismaClient() as PrismaService;
 const finance=new Y3FinanceOperations(integrationRuntime);
 const org='z6-fx-'+randomUUID();
 const peer='z6-fx-'+randomUUID();
 const identity=(role:string,organizationId=org)=>{
  const userId=randomUUID();
  return {userId,organizationId,role,email:userId+'@example.invalid',subject:userId};
 };
 const maker=identity('ADMIN'),checker=identity('ADMIN'),viewer=identity('VIEWER'),foreign=identity('ADMIN',peer);
 const rateDate=new Date(Date.now()-86_400_000).toISOString().slice(0,10);
 const input={fromCurrency:'USD',toCurrency:'EGP',effectiveOn:rateDate,rate:'50.125',sourceReference:'Treasury entry A'};
 const preview={target:'EGP',asOf:rateDate,rows:[{currency:'USD',minor:100}]};
 const decision={decision:'APPROVED',rationale:'Validated against the internal record'};

 beforeAll(async()=>{
  await db.organization.createMany({data:[{id:org,name:'FX fixture'},{id:peer,name:'FX peer'}]});
  for(const actor of [maker,checker,viewer,foreign]){
   await withMarketingTenant(db,actor.organizationId,tx=>tx.user.create({data:{
    id:actor.userId,organizationId:actor.organizationId,email:actor.email,oidcSubject:actor.subject,name:actor.role,role:actor.role,
   }}));
   await hydrateIdentityForTest(db,actor);
  }
 });
 afterAll(()=>db.$disconnect());

 it('uses an approved dated rate with exact rounding and retains the superseded revision',async()=>{
  const pending=await finance.proposeExchangeRate(maker,input);
  expect(await finance.fx(maker,preview)).toMatchObject({complete:false,totalMinor:null});
  const approved=await finance.decideExchangeRate(checker,pending.id,{...decision,expectedVersion:pending.version});
  expect(await finance.fx(maker,preview)).toMatchObject({
   authority:'APPROVED_MANUAL',totalMinor:5013,rows:[{rateId:approved.id,rateDate}],externalEffectsAuthorized:false,
  });
  const replacement=await finance.proposeExchangeRate(maker,{...input,rate:'51',sourceReference:'Treasury entry B'});
  await finance.decideExchangeRate(checker,replacement.id,{...decision,expectedVersion:replacement.version});
  expect(await finance.fx(maker,preview)).toMatchObject({totalMinor:5100,rows:[{rateId:replacement.id}]});
  expect((await finance.exchangeRates(maker)).rates.find(rate=>rate.id===pending.id)?.status).toBe('SUPERSEDED');
 });

 it('denies rate submission without budget management permission',async()=>{
  await expect(finance.proposeExchangeRate(viewer,input)).rejects.toMatchObject({
   status:403,message:expect.stringContaining('budget:manage'),
  });
 });

 it('isolates rate visibility and decisions between tenants',async()=>{
  const row=await finance.proposeExchangeRate(maker,{...input,fromCurrency:'EUR'});
  expect((await finance.exchangeRates(foreign)).rates).toEqual([]);
  await expect(finance.decideExchangeRate(foreign,row.id,{...decision,expectedVersion:row.version})).rejects.toMatchObject({status:404});
 });

 it('rejects stale decisions',async()=>{
  const row=await finance.proposeExchangeRate(maker,{...input,fromCurrency:'JPY'});
  await expect(finance.decideExchangeRate(checker,row.id,{...decision,expectedVersion:row.version+1})).rejects.toMatchObject({status:409});
 });

 it('audits submission and review with independent actors',async()=>{
  const row=await finance.proposeExchangeRate(maker,{...input,fromCurrency:'SAR'});
  await finance.decideExchangeRate(checker,row.id,{...decision,expectedVersion:row.version});
  const events=await withMarketingTenant(db,org,tx=>tx.auditEvent.findMany({where:{organizationId:org,objectId:row.id}}));
  expect(events).toEqual(expect.arrayContaining([
   expect.objectContaining({action:'X1_Z6_FX_RATE_SUBMITTED',actorId:maker.userId}),
   expect.objectContaining({action:'X1_Z6_FX_RATE_DECIDED',actorId:checker.userId}),
  ]));
 });

 it('prevents the maker from approving a rate',async()=>{
  const row=await finance.proposeExchangeRate(maker,{...input,fromCurrency:'CHF'});
  await expect(finance.decideExchangeRate(maker,row.id,{...decision,expectedVersion:row.version})).rejects.toMatchObject({status:403});
 });
});
