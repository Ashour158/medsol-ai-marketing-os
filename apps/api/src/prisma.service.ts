import {Prisma,PrismaClient} from '@prisma/client';
import {BadRequestException,ConflictException,Injectable,OnModuleDestroy,OnModuleInit} from '@nestjs/common';

/** Only failures known to roll back the complete database transaction may retry. */
export function isSerializationConflict(error:unknown):boolean{
 if(!error||typeof error!=='object')return false;
 const e=error as {code?:unknown;meta?:{code?:unknown}};
 return e.code==='P2034'||e.code==='40001'||(e.code==='P2010'&&e.meta?.code==='40001');
}
/** Run the entire transaction, including tenant SET LOCAL, again on a fresh
 * transaction. Three retries after the initial attempt; no external effects,
 * provider calls or nontransactional writes may occur inside the callback. */
export async function withSerializableRetry<T>(operation:()=>Promise<T>):Promise<T>{
 for(let retries=0;;retries++){
  try{return await operation();}
  catch(error){
   if(!isSerializationConflict(error))throw error;
   if(retries>=3)throw new ConflictException('Concurrent database transaction; refresh and retry',{cause:error});
   const base=25*2**retries;
   await new Promise<void>(resolve=>setTimeout(resolve,base+Math.floor(Math.random()*base)));
  }
 }
}

/**
 * Reusable infrastructure primitive: one transaction-local tenant context.
 * Never accepts a tenant from request bodies; callers pass the trusted OIDC
 * organization's ID. A transaction is mandatory because pooled session-level
 * SET would leak context between unrelated requests.
 */
export function withMarketingTenant<T>(
 db:PrismaClient,organizationId:string,
 work:(tx:Prisma.TransactionClient)=>Promise<T>,
 options?:{isolationLevel?:Prisma.TransactionIsolationLevel;retrySerialization?:boolean}
):Promise<T>{
 if(typeof organizationId!=='string'||
    !/^[a-zA-Z0-9_-]{1,128}$/.test(organizationId))
  throw new BadRequestException('Trusted tenant context required');
 const {retrySerialization=false,...transactionOptions}=options??{};
 const run=()=>db.$transaction(async tx=>{
  await tx.$queryRaw`SELECT set_config('app.marketing_tenant_id', ${organizationId}, true)`;
  return work(tx);
 },options===undefined?undefined:transactionOptions);
 // Serializable callers already own database-only transaction callbacks.
 // Read-committed mutation owners opt in explicitly; never retry external I/O.
 return retrySerialization||transactionOptions.isolationLevel===Prisma.TransactionIsolationLevel.Serializable?withSerializableRetry(run):run();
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
