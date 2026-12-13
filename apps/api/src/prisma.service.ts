import {Prisma,PrismaClient} from '@prisma/client';
import {BadRequestException,Injectable,OnModuleDestroy,OnModuleInit} from '@nestjs/common';

/**
 * Reusable infrastructure primitive: one transaction-local tenant context.
 * Never accepts a tenant from request bodies; callers pass the trusted OIDC
 * organization's ID. A transaction is mandatory because pooled session-level
 * SET would leak context between unrelated requests.
 */
/**
 * Retries a whole transaction on PostgreSQL serialization failures or deadlocks
 * (Prisma P2034, SQLSTATE 40001 / 40P01) with jittered backoff. Never retries any
 * other error. Safe only because transaction callbacks touch the database alone:
 * external effects are prohibited inside transactions (AGENTS rule 7).
 */
export function isSerializationFailure(error:unknown):boolean{
 const e=error as {code?:unknown;meta?:{code?:unknown};message?:unknown}|null;
 if(!e)return false;
 if(e.code==='P2034')return true;
 const pg=e.meta?.code??e.code;
 if(pg==='40001'||pg==='40P01')return true;
 return typeof e.message==='string'&&/could not serialize access|deadlock detected|write conflict or a deadlock/i.test(e.message);
}
/** Six attempts with exponential backoff and jitter (about 0.8s at most): long SERIALIZABLE
 * transactions under concurrent load can lose several SSI pivots in a row. */
export async function withSerializableRetry<T>(run:()=>Promise<T>,attempts=6,baseDelayMs=25):Promise<T>{
 for(let attempt=1;;attempt++){
  try{return await run();}
  catch(error){
   if(attempt>=attempts||!isSerializationFailure(error))throw error;
   await new Promise(r=>setTimeout(r,baseDelayMs*2**(attempt-1)+Math.floor(Math.random()*baseDelayMs*attempt)));
  }
 }
}
export function withMarketingTenant<T>(
 db:PrismaClient,organizationId:string,
 work:(tx:Prisma.TransactionClient)=>Promise<T>,
 options?:{isolationLevel?:Prisma.TransactionIsolationLevel;timeout?:number}
):Promise<T>{
 if(typeof organizationId!=='string'||
    !/^[a-zA-Z0-9_-]{1,128}$/.test(organizationId))
  throw new BadRequestException('Trusted tenant context required');
 return withSerializableRetry(()=>db.$transaction(async tx=>{
  await tx.$queryRaw`SELECT set_config('app.marketing_tenant_id', ${organizationId}, true)`;
  return work(tx);
 },options));
}

/**
 * Prevent deployment of a runtime database role that silently bypasses
 * PostgreSQL FORCE RLS. Migrations use a separate privileged principal.
 * This does not certify all tenant tables or operator network entitlements.
 */
export function assertRuntimeDatabaseRole(rows:readonly {
 rolsuper:boolean;rolbypassrls:boolean;rolcreaterole:boolean;rolcreatedb:boolean
}[]):void{
 const role=rows[0];
 if(rows.length!==1||!role||
    role.rolsuper!==false||role.rolbypassrls!==false||
    role.rolcreaterole!==false||role.rolcreatedb!==false)
  throw new Error('Production marketing database role must be unprivileged and NON-BYPASSRLS');
}
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit,OnModuleDestroy{
 constructor(){
  super();
  // Every interactive transaction opened through the app's client retries serialization failures.
  const original=this.$transaction.bind(this) as (...args:unknown[])=>Promise<unknown>;
  (this as unknown as {$transaction:(...args:unknown[])=>Promise<unknown>}).$transaction=(...args:unknown[])=>
   typeof args[0]==='function'?withSerializableRetry(()=>original(...args)):original(...args);
 }
 async onModuleInit(){
  await this.$connect();
  if(process.env.NODE_ENV==='production'){
   const rows=await this.$queryRaw<Array<{
    rolsuper:boolean;rolbypassrls:boolean;rolcreaterole:boolean;rolcreatedb:boolean
   }>>`SELECT r.rolsuper,r.rolbypassrls,r.rolcreaterole,r.rolcreatedb
       FROM pg_roles r WHERE r.rolname=current_user`;
   assertRuntimeDatabaseRole(rows);
  }
 }
 async onModuleDestroy(){await this.$disconnect()}
}

/** Cross-tenant sweep: tenant ids after a cursor, via the narrow definer function (Organization is FORCE RLS). */
export async function listTenantIds(db:PrismaClient|Prisma.TransactionClient,after:string|null,take:number):Promise<{id:string}[]>{
 const rows=await db.$queryRaw<{marketing_list_tenant_ids:string}[]>`SELECT marketing_list_tenant_ids(${after},${take}::integer)`;
 return rows.map(r=>({id:r.marketing_list_tenant_ids}));
}
