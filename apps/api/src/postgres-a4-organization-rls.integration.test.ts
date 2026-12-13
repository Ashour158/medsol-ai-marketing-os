import {integrationRuntime} from './integration-runtime.test-helper.js';
import {describe,it,expect} from 'vitest';
import {PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {withMarketingTenant,listTenantIds} from './prisma.service.js';

const enabled=process.env.MARKETING_DB_INTEGRATION==='1';
describe.skipIf(!enabled)('A4 Organization is FORCE RLS (review C1/F-02)',()=>{
 it('shows a tenant only its own row, refuses cross-tenant update, and keeps the sweep working',async()=>{
  const owner=new PrismaClient(),a='a4-'+randomUUID(),b='a4-'+randomUUID();
  try{
   await owner.organization.createMany({data:[{id:a,name:'Tenant A'},{id:b,name:'Tenant B'}]});
   expect(await integrationRuntime.organization.findMany({where:{id:{in:[a,b]}}})).toEqual([]);
   const seen=await withMarketingTenant(integrationRuntime,a,tx=>tx.organization.findMany({where:{id:{in:[a,b]}}}));
   expect(seen.map(o=>o.id)).toEqual([a]);
   const renamed=await withMarketingTenant(integrationRuntime,a,tx=>tx.organization.updateMany({where:{id:b},data:{name:'hijacked'}}));
   expect(renamed.count).toBe(0);
   expect((await owner.organization.findUnique({where:{id:b}}))?.name).toBe('Tenant B');
   await expect(withMarketingTenant(integrationRuntime,a,tx=>tx.organization.create({data:{id:'a4-'+randomUUID(),name:'forged'}}))).rejects.toThrow();
   const swept=(await listTenantIds(integrationRuntime,null,1000)).map(r=>r.id);
   expect(swept).toEqual(expect.arrayContaining([a,b]));
   // Paging by cursor visits every tenant exactly once, in the database's own order.
   const paged:string[]=[];let after:string|null=null;
   for(;;){const page=await listTenantIds(integrationRuntime,after,7);paged.push(...page.map(r=>r.id));if(page.length<7)break;after=page[page.length-1]!.id;}
   expect(paged).toEqual(swept);
   expect(new Set(paged).size).toBe(paged.length);
   const exists=await integrationRuntime.$queryRaw<{x:boolean}[]>`SELECT marketing_organization_exists(${b}) AS x`;
   expect(exists[0]?.x).toBe(true);
   const names=await withMarketingTenant(integrationRuntime,a,tx=>tx.$queryRaw<{id:string}[]>`SELECT id FROM marketing_agency_client_names(${[b]}::text[])`);
   expect(names).toEqual([]); // no grant: no name leaks
  }finally{await owner.organization.deleteMany({where:{id:{in:[a,b]}}});await owner.$disconnect();}
 });
});
