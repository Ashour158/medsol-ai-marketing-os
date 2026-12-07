import {randomUUID} from 'node:crypto';
import {PrismaClient} from '@prisma/client';
import {describe,expect,it} from 'vitest';
import {integrationRuntime} from './integration-runtime.test-helper.js';
import {withMarketingTenant} from './prisma.service.js';

describe.skipIf(process.env.MARKETING_DB_INTEGRATION!=='1')('PostgreSQL integration runtime identity',()=>{
 it('can only see tenant fixtures inside the matching tenant transaction',async()=>{
  const fixtures=new PrismaClient();
  const organizationId=randomUUID();
  try{
   await fixtures.organization.create({data:{id:organizationId,name:'Integration runtime role fixture'}});
   const user=await fixtures.user.create({data:{
    organizationId,email:'runtime@example.test',name:'Runtime fixture',role:'USER',
   }});
   const where={id:user.id};
   expect(await integrationRuntime.user.findFirst({where})).toBeNull();
   expect(await withMarketingTenant(integrationRuntime,organizationId,tx=>tx.user.findFirst({where}))).toMatchObject(where);
   expect(await withMarketingTenant(integrationRuntime,randomUUID(),tx=>tx.user.findFirst({where}))).toBeNull();
   expect(await integrationRuntime.user.findFirst({where})).toBeNull();
  }finally{
   try{
    await fixtures.user.deleteMany({where:{organizationId}});
    await fixtures.organization.deleteMany({where:{id:organizationId}});
   }finally{await fixtures.$disconnect();}
  }
 });
});
