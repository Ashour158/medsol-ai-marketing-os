import {Prisma,PrismaClient} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';

/**
 * K4 pilot provisioning: creates pilot organizations, their first users bound
 * to Microsoft Entra identities, and optional AI budgets. Idempotent and
 * conservative: it never changes an existing user's role or identity binding,
 * never deletes anything, and audits every creation. Run with the database
 * OWNER connection (migrations role), never from the web or API process.
 */
export const PILOT_ROLES=['ADMIN','MARKETING_DIRECTOR','MARKETING_MANAGER','MARKETING_SPECIALIST','ANALYST','VIEWER'] as const;
export type PilotRole=typeof PILOT_ROLES[number];
export interface PilotUser{email:string;name:string;role:PilotRole;entraObjectId:string}
export interface PilotOrganization{id:string;name:string;aiMonthlyBudgetUsd?:number;users:PilotUser[]}
export interface PilotConfig{entraTenantId:string;organizations:PilotOrganization[]}
const GUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL=/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;

export function validatePilotConfig(raw:unknown):PilotConfig{
 const errors:string[]=[];
 const c=raw as PilotConfig;
 if(!c||typeof c!=='object')throw Error('Config must be a JSON object');
 if(typeof c.entraTenantId!=='string'||!GUID.test(c.entraTenantId))errors.push('entraTenantId must be the Entra directory (tenant) GUID');
 if(!Array.isArray(c.organizations)||c.organizations.length<1||c.organizations.length>20)errors.push('organizations: 1–20 required');
 const orgIds=new Set<string>();
 for(const [i,o] of (Array.isArray(c.organizations)?c.organizations:[]).entries()){
  const at='organizations['+i+']';
  if(typeof o?.id!=='string'||!/^[a-z0-9][a-z0-9-]{2,63}$/.test(o.id))errors.push(at+'.id must be 3–64 lowercase letters, digits or hyphens');
  else if(orgIds.has(o.id))errors.push(at+'.id duplicated');else orgIds.add(o.id);
  if(typeof o?.name!=='string'||o.name.trim().length<2||o.name.length>120)errors.push(at+'.name required (2–120 chars)');
  if(o?.aiMonthlyBudgetUsd!==undefined&&(typeof o.aiMonthlyBudgetUsd!=='number'||!Number.isFinite(o.aiMonthlyBudgetUsd)||o.aiMonthlyBudgetUsd<0||o.aiMonthlyBudgetUsd>10000))
   errors.push(at+'.aiMonthlyBudgetUsd must be 0–10000');
  if(!Array.isArray(o?.users)||o.users.length<1||o.users.length>200){errors.push(at+'.users: 1–200 required');continue;}
  if(!o.users.some(u=>u?.role==='ADMIN'))errors.push(at+' needs at least one ADMIN user');
  const emails=new Set<string>(),oids=new Set<string>();
  for(const [j,u] of o.users.entries()){
   const ut=at+'.users['+j+']';
   if(typeof u?.email!=='string'||!EMAIL.test(u.email))errors.push(ut+'.email invalid');
   else if(emails.has(u.email.toLowerCase()))errors.push(ut+'.email duplicated');else emails.add(u.email.toLowerCase());
   if(typeof u?.name!=='string'||u.name.trim().length<1||u.name.length>120)errors.push(ut+'.name required');
   if(!PILOT_ROLES.includes(u?.role))errors.push(ut+'.role must be one of '+PILOT_ROLES.join(', '));
   if(typeof u?.entraObjectId!=='string'||!GUID.test(u.entraObjectId))errors.push(ut+'.entraObjectId must be the user Object ID (GUID) from Entra');
   else if(oids.has(u.entraObjectId.toLowerCase()))errors.push(ut+'.entraObjectId duplicated');else oids.add(u.entraObjectId.toLowerCase());
  }
 }
 if(errors.length)throw Error('Invalid pilot config:\n- '+errors.join('\n- '));
 return c;
}
/** Same subject format the API derives from a verified Entra token (entra-identity.ts). */
export const entraSubjectFor=(tenant:string,oid:string)=>'entra:'+tenant.toLowerCase()+':'+oid.toLowerCase();

export interface ProvisionReport{organizationsCreated:number;organizationsExisting:number;usersCreated:number;usersUnchanged:number;
 driftWarnings:string[];budgetsSet:number;externalProviderAccountsConnected:0}
export async function provisionPilot(db:PrismaClient,config:PilotConfig):Promise<ProvisionReport>{
 const r:ProvisionReport={organizationsCreated:0,organizationsExisting:0,usersCreated:0,usersUnchanged:0,driftWarnings:[],budgetsSet:0,externalProviderAccountsConnected:0};
 for(const o of config.organizations){
  await db.$transaction(async tx=>{
   await tx.$queryRaw`SELECT set_config('app.marketing_tenant_id', ${o.id}, true)`;
   const existing=await tx.organization.findUnique({where:{id:o.id}});
   if(existing){r.organizationsExisting++;if(existing.name!==o.name.trim())r.driftWarnings.push(o.id+': name differs ("'+existing.name+'"); not changed');}
   else{
    await tx.organization.create({data:{id:o.id,name:o.name.trim()}});
    r.organizationsCreated++;
    await tx.auditEvent.create({data:{organizationId:o.id,actorType:'SYSTEM',actorId:'pilot-provision',action:'PILOT_ORGANIZATION_PROVISIONED',
     objectType:'Organization',objectId:o.id,correlationId:randomUUID(),after:{name:o.name.trim()}}});
   }
   for(const u of o.users){
    const subject=entraSubjectFor(config.entraTenantId,u.entraObjectId);
    const email=u.email.toLowerCase();
    const byEmail=await tx.user.findFirst({where:{organizationId:o.id,email}});
    const bySubject=await tx.user.findFirst({where:{organizationId:o.id,oidcSubject:subject}});
    if(byEmail||bySubject){
     const row=(byEmail??bySubject)!;
     r.usersUnchanged++;
     if(row.oidcSubject!==subject)r.driftWarnings.push(o.id+'/'+email+': bound to a different Entra identity; not rebound');
     if(row.email!==email)r.driftWarnings.push(o.id+'/'+email+': that Entra identity belongs to '+row.email+'; not changed');
     if(row.role!==u.role)r.driftWarnings.push(o.id+'/'+email+': role is '+row.role+', config says '+u.role+'; change roles in the app (audited)');
     continue;
    }
    const created=await tx.user.create({data:{organizationId:o.id,email,name:u.name.trim(),role:u.role,oidcSubject:subject}});
    r.usersCreated++;
    await tx.auditEvent.create({data:{organizationId:o.id,actorType:'SYSTEM',actorId:'pilot-provision',action:'PILOT_USER_PROVISIONED',
     objectType:'User',objectId:created.id,correlationId:randomUUID(),after:{email,role:u.role}}});
   }
   if(o.aiMonthlyBudgetUsd!==undefined){
    const limitMicros=BigInt(Math.round(o.aiMonthlyBudgetUsd*1_000_000));
    const before=await tx.modelBudget.findUnique({where:{organizationId:o.id}});
    if(!before||before.limitMicros!==limitMicros){
     await tx.modelBudget.upsert({where:{organizationId:o.id},create:{organizationId:o.id,limitMicros},update:{limitMicros}});
     await tx.auditEvent.create({data:{organizationId:o.id,actorType:'SYSTEM',actorId:'pilot-provision',action:'PILOT_AI_BUDGET_SET',
      objectType:'ModelBudget',objectId:o.id,correlationId:randomUUID(),before:before?{limitMicros:before.limitMicros.toString()}:Prisma.JsonNull,after:{limitMicros:limitMicros.toString()}}});
     r.budgetsSet++;
    }
   }
  });
 }
 return r;
}

if(require.main===module){
 const file=process.argv[2];
 if(!file){process.stderr.write('Usage: node dist/pilot-provision.js /config/pilot-tenants.json\n');process.exit(2);}
 const config=validatePilotConfig(JSON.parse(readFileSync(file,'utf8')));
 const db=new PrismaClient();
 provisionPilot(db,config).then(r=>{process.stdout.write(JSON.stringify(r,null,1)+'\n');},e=>{process.stderr.write(String(e instanceof Error?e.message:e)+'\n');process.exitCode=1;})
  .finally(()=>void db.$disconnect());
}
