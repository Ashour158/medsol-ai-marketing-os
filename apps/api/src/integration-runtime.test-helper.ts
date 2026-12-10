import {PrismaClient} from '@prisma/client';
import {afterAll,beforeAll} from 'vitest';
import type {PrismaService} from './prisma.service.js';

const url=process.env.MARKETING_INTEGRATION_RUNTIME_DATABASE_URL;
export function createIntegrationRuntime(){
 return (url?new PrismaClient({datasourceUrl:url}):new PrismaClient()) as PrismaService;
}
export const integrationRuntime=createIntegrationRuntime();

if(process.env.MARKETING_DB_INTEGRATION==='1'){
 beforeAll(async()=>{
  if(!url)throw new Error('MARKETING_INTEGRATION_RUNTIME_DATABASE_URL is required for PostgreSQL service integration tests');
  const [role]=await integrationRuntime.$queryRaw<Array<{rolsuper:boolean;rolbypassrls:boolean;rolcreaterole:boolean}>>`
   SELECT rolsuper,rolbypassrls,rolcreaterole FROM pg_roles WHERE rolname=session_user`;
  if(!role||role.rolsuper||role.rolbypassrls||role.rolcreaterole)
   throw new Error('PostgreSQL integration runtime role must be NOSUPERUSER, NOBYPASSRLS and NOCREATEROLE');
 });
 afterAll(()=>integrationRuntime.$disconnect());
}
