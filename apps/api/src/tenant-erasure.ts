import {createHash} from 'node:crypto';
import {unlink} from 'node:fs/promises';
import {resolve} from 'node:path';
import type {PrismaClient} from '@prisma/client';

/**
 * WF12 offboarding, final step: erase every row a tenant owns, and its stored files, after the governed flow
 * (request → independent approval → 30-day wait → READY_FOR_HANDOFF) is complete. Platform-operator only:
 * there is no HTTP route. Runs as one transaction under the tenant's RLS context, so it cannot touch another
 * tenant; tables are emptied in dependency order (savepoint retry on foreign-key conflicts). Dry run by default.
 */
export type ErasureTable={table:string;rows:number};
export type ErasurePlan={organizationId:string;requestId:string;tables:ErasureTable[];fileKeys:string[];archives:number;agencyGrants:number};
export type ErasureCertificate=ErasurePlan&{operator:string;erasedAt:string;remaining:0;digest:string};

const ID=/^[A-Za-z0-9_-]{1,128}$/;
const quote=(name:string)=>{if(!/^[A-Za-z][A-Za-z0-9_]*$/.test(name))throw new Error('Unexpected table name '+name);return '"'+name+'"';};
type Tx=Omit<PrismaClient,'$connect'|'$disconnect'|'$on'|'$transaction'|'$use'|'$extends'>;

async function tenantTables(tx:Tx){
 const rows=await tx.$queryRawUnsafe<{table_name:string}[]>(
  `SELECT c.table_name FROM information_schema.columns c JOIN information_schema.tables t
    ON t.table_schema=c.table_schema AND t.table_name=c.table_name
   WHERE c.table_schema='public' AND c.column_name='organizationId' AND t.table_type='BASE TABLE' ORDER BY 1`);
 return rows.map(r=>r.table_name);
}
async function fileKeyTables(tx:Tx,tables:string[]){
 const rows=await tx.$queryRawUnsafe<{table_name:string}[]>(
  `SELECT table_name FROM information_schema.columns WHERE table_schema='public' AND column_name='storageKey'`);
 const withKeys=new Set(rows.map(r=>r.table_name));
 return tables.filter(t=>withKeys.has(t));
}
async function count(tx:Tx,table:string,org:string){
 const [r]=await tx.$queryRawUnsafe<{n:bigint}[]>(`SELECT count(*)::bigint AS n FROM ${quote(table)} WHERE "organizationId"=$1`,org);
 return Number(r?.n??0n);
}

/** Refuses unless the offboarding request finished the governed flow and its waiting period has passed. */
async function assertErasable(tx:Tx,org:string,requestId:string,now:Date){
 const [req]=await tx.$queryRawUnsafe<{status:string;notBefore:Date;approvalId:string|null}[]>(
  `SELECT "status","notBefore","approvalId" FROM "TenantDeletionRequest" WHERE "organizationId"=$1 AND "id"=$2`,org,requestId);
 if(!req)throw new Error('No offboarding request '+requestId+' for this tenant');
 if(req.status!=='READY_FOR_HANDOFF')throw new Error('Offboarding request must be READY_FOR_HANDOFF (is '+req.status+')');
 if(!req.approvalId)throw new Error('Offboarding request has no independent approval');
 if(new Date(req.notBefore)>now)throw new Error('Offboarding waiting period has not elapsed');
}

async function plan(tx:Tx,org:string,requestId:string):Promise<ErasurePlan>{
 const tables=await tenantTables(tx);
 const counted:ErasureTable[]=[];
 for(const table of tables){const rows=await count(tx,table,org);if(rows)counted.push({table,rows});}
 const fileKeys:string[]=[];
 for(const table of await fileKeyTables(tx,tables)){
  const rows=await tx.$queryRawUnsafe<{storageKey:string|null}[]>(`SELECT "storageKey" FROM ${quote(table)} WHERE "organizationId"=$1`,org);
  for(const r of rows)if(r.storageKey&&/^[a-f0-9-]{36}$/.test(r.storageKey))fileKeys.push(r.storageKey);
 }
 const archives=counted.find(t=>t.table==='TenantPortableArchive')?.rows??0;
 // Agency grants are keyed by client and agency, not organizationId; both directions belong to this tenant's erasure.
 const [g]=await tx.$queryRawUnsafe<{n:bigint}[]>('SELECT count(*)::bigint AS n FROM "AgencyGrant" WHERE "clientOrganizationId"=$1 OR "agencyOrganizationId"=$1',org);
 return{organizationId:org,requestId,tables:counted,fileKeys:[...new Set(fileKeys)].sort(),archives,agencyGrants:Number(g?.n??0n)};
}

export async function eraseTenant(db:PrismaClient,o:{organizationId:string;requestId:string;operator:string;execute:boolean;
 exportAcknowledged?:boolean;now?:Date;storageDir?:string|undefined}):Promise<{dryRun:true;plan:ErasurePlan}|{dryRun:false;certificate:ErasureCertificate}>{
 if(!ID.test(o.organizationId)||!ID.test(o.requestId)||o.operator.trim().length<3)throw new Error('organizationId, requestId and operator are required');
 const now=o.now??new Date();
 const result=await db.$transaction(async tx=>{
  await tx.$queryRaw`SELECT set_config('app.marketing_tenant_id', ${o.organizationId}, true)`;
  await assertErasable(tx,o.organizationId,o.requestId,now);
  const p=await plan(tx,o.organizationId,o.requestId);
  if(!p.archives&&!o.exportAcknowledged)throw new Error('No portable export exists; create one or acknowledge that the customer declined it');
  if(!o.execute)return{dryRun:true as const,plan:p};
  // Only this transaction may delete agency grants, and only this tenant's (policy + trigger, migration r5a).
  await tx.$queryRaw`SELECT set_config('app.marketing_tenant_erasure', ${o.organizationId}, true)`;
  await tx.$executeRawUnsafe('DELETE FROM "AgencyGrant" WHERE "clientOrganizationId"=$1 OR "agencyOrganizationId"=$1',o.organizationId);
  // Children first: retry each table under a savepoint until every row is gone or no progress is possible.
  let pending=p.tables.map(t=>t.table).filter(t=>t!=='Organization');
  for(let pass=0;pending.length&&pass<pending.length+2;pass++){
   const next:string[]=[];
   for(const table of pending){
    await tx.$executeRawUnsafe('SAVEPOINT erase_step');
    try{await tx.$executeRawUnsafe(`DELETE FROM ${quote(table)} WHERE "organizationId"=$1`,o.organizationId);await tx.$executeRawUnsafe('RELEASE SAVEPOINT erase_step');}
    catch(e){
     await tx.$executeRawUnsafe('ROLLBACK TO SAVEPOINT erase_step');
     if(!/foreign key|violates/i.test((e as Error).message))throw e;
     next.push(table);
    }
   }
   if(next.length===pending.length)throw new Error('Erasure blocked by references in: '+next.join(', '));
   pending=next;
  }
  await tx.$executeRawUnsafe('DELETE FROM "Organization" WHERE "id"=$1',o.organizationId);
  const left:string[]=[];
  for(const table of await tenantTables(tx))if(await count(tx,table,o.organizationId))left.push(table);
  const [orgLeft]=await tx.$queryRawUnsafe<{n:bigint}[]>('SELECT count(*)::bigint AS n FROM "Organization" WHERE "id"=$1',o.organizationId);
  if(left.length||Number(orgLeft?.n??0n))throw new Error('Erasure incomplete: '+[...left,...(Number(orgLeft?.n??0n)?['Organization']:[])].join(', '));
  return{dryRun:false as const,plan:p};
 },{timeout:600_000,maxWait:30_000});
 if(result.dryRun)return result;
 // Files are removed only after the rows are gone; a missing file is not an error (already purged).
 const dir=o.storageDir;
 if(dir&&dir.startsWith('/'))for(const key of result.plan.fileKeys)
  for(const path of [resolve(dir,key),resolve(dir,'rendered',key)])await unlink(path).catch(()=>undefined);
 const body={...result.plan,operator:o.operator.trim(),erasedAt:now.toISOString(),remaining:0 as const};
 return{dryRun:false,certificate:{...body,digest:'sha256:'+createHash('sha256').update(JSON.stringify(body)).digest('hex')}};
}
