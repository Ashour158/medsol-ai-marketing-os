import {integrationRuntime} from './integration-runtime.test-helper.js';
import {randomUUID} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {describe,expect,it} from 'vitest';
import {MarketingCatalogService} from './marketing-catalog.service.js';
import {quarterBounds} from './quarterly-planning.js';
import {withMarketingTenant,type PrismaService} from './prisma.service.js';
import type {VerifiedIdentity} from './oidc-identity.js';

describe('R5f quarterly boundaries',()=>{
 it('rolls Q4 into the next UTC calendar year',()=>{
  expect(quarterBounds('2026-Q4')).toMatchObject({next:'2027-Q1',start:new Date('2026-10-01T00:00:00.000Z'),end:new Date('2027-01-01T00:00:00.000Z')});
  expect(()=>quarterBounds('2026-Q5')).toThrow('A quarter');
 });
});
describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('PostgreSQL R5f quarterly loop',()=>{
 it('independently approves an objective and carries plans separately by currency exactly once',async()=>{
  const db=new PrismaClient(),org='r5f-'+randomUUID();
  const service=new MarketingCatalogService(integrationRuntime);
  try{
   await db.organization.create({data:{id:org,name:'Quarterly test'}});
   async function actor(subject:string):Promise<VerifiedIdentity>{
    const u=await withMarketingTenant(db,org,tx=>tx.user.create({data:{organizationId:org,name:subject,email:subject+'@example.invalid',role:'CMO',oidcSubject:subject}}));
    return {organizationId:org,userId:u.id,subject,email:u.email,role:u.role};
   }
   const maker=await actor('maker'),reviewer=await actor('reviewer');
   const goal=await service.createObjective(org,maker,{name:'Campaign education',description:'Synthetic fixture only',period:'2026-Q4',ownerUserId:maker.userId,target:'Ten reviewed leads'});
   expect(goal.status).toBe('DRAFT');
   await service.reviewQuarter(maker,goal.id,{action:'SUBMIT'});
   await expect(service.reviewQuarter(maker,goal.id,{action:'APPROVED',rationale:'Independent review'})).rejects.toThrow('Independent reviewer');
   await service.reviewQuarter(reviewer,goal.id,{action:'APPROVED',rationale:'Independent review'});
   await withMarketingTenant(db,org,async tx=>{
    for(const [currency,plannedMinor] of [['EGP',200],['KWD',300]] as const){
     const plan=await tx.marketingPlanLine.create({data:{organizationId:org,year:2026,quarter:4,objectiveId:goal.id,program:'Education',tactic:'Guide',market:'Internal',channel:'email',currency,plannedMinor,status:'APPROVED',createdBy:maker.userId}});
     await tx.marketingPurchase.create({data:{organizationId:org,planLineId:plan.id,title:'Fixture purchase',quotes:[],status:'INVOICED',committedMinor:100,actualMinor:90,requestedBy:maker.userId}});
    }
   });
   const original=await service.quarter(maker,'2026-Q4');
   expect(original.objectives[0]?.budget).toEqual([
    {currency:'EGP',plannedMinor:200,committedMinor:100,actualMinor:90},
    {currency:'KWD',plannedMinor:300,committedMinor:100,actualMinor:90},
   ]);
   expect(await service.rollQuarter(maker,{period:'2026-Q4'})).toMatchObject({period:'2027-Q1',objectivesCreated:1,linesCreated:2});
   expect(await service.rollQuarter(maker,{period:'2026-Q4'})).toMatchObject({objectivesCreated:0,linesCreated:0});
   const rolled=await service.quarter(maker,'2027-Q1');
   expect(rolled.objectives).toHaveLength(1);
   expect(rolled.objectives[0]).toMatchObject({status:'DRAFT',budget:[],lines:[{status:'DRAFT',actualMinor:0},{status:'DRAFT',actualMinor:0}]});
  }finally{await db.$disconnect();}
 });
});
