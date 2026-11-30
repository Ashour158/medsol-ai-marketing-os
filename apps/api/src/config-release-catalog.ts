import {BadRequestException,ConflictException,NotFoundException} from '@nestjs/common';
import type {Prisma} from '@prisma/client';
import type {VerifiedIdentity} from './oidc-identity.js';
import {authorize,exact,identifier,integer,list,lock} from './x1-work-planning-domain.js';
import {saveServiceCatalogIn} from './x1-work-operations.js';

export type ServiceChange={id:string;version:number;name:string;before:boolean;enabled:boolean};
export type ServiceApplication={id:string;version:number;before:boolean;enabled:boolean};

export async function planServiceChanges(tx:Prisma.TransactionClient,actor:VerifiedIdentity,raw:unknown){
 if(raw===undefined)return [];
 await authorize(tx,actor,'tasks:manage');
 const inputs=list(raw,entry=>{
  const fields=exact(entry,['id','expectedVersion','enabled']);
  if(typeof fields.enabled!=='boolean')throw new BadRequestException('Enabled must be true or false');
  return {id:identifier(fields.id),version:integer(fields.expectedVersion,1),enabled:fields.enabled};
 },10,1);
 if(new Set(inputs.map(input=>input.id)).size!==inputs.length)throw new BadRequestException('Repeated service catalog entry');
 const changes:ServiceChange[]=[];
 for(const input of inputs){
  const row=await readService(tx,actor.organizationId,input.id,input.version);
  if(row.enabled===input.enabled)throw new ConflictException('The catalog service is already in the proposed state');
  changes.push({...input,name:row.name,before:row.enabled});
 }
 return changes;
}

async function readService(tx:Prisma.TransactionClient,org:string,id:string,version:number){
 const row=await tx.workServiceCatalog.findFirst({where:{organizationId:org,id}});
 if(!row)throw new NotFoundException('Tenant catalog service not found');
 if(row.version!==version)throw new ConflictException('Catalog service changed; refresh the package');
 return row;
}

export async function assertServicePlans(
 tx:Prisma.TransactionClient,actor:VerifiedIdentity,plans:readonly ServiceChange[],applied:readonly ServiceApplication[]=[],
){
 if(!plans.length&&!applied.length)return;
 await authorize(tx,actor,'tasks:manage');
 await lock(tx,actor.organizationId,'catalog');
 for(const plan of plans){
  const row=await readService(tx,actor.organizationId,plan.id,plan.version);
  if(row.enabled!==plan.before)throw new ConflictException('Catalog service changed before release');
 }
 for(const application of applied){
  const row=await readService(tx,actor.organizationId,application.id,application.version);
  if(row.enabled!==application.enabled)throw new ConflictException('Applied catalog service drifted');
 }
}

export async function applyCatalogState(
 tx:Prisma.TransactionClient,actor:VerifiedIdentity,change:{id:string;version:number;enabled:boolean},enabled:boolean,
):Promise<ServiceApplication>{
 const row=await readService(tx,actor.organizationId,change.id,change.version);
 const result=await saveServiceCatalogIn(tx,actor,{
  id:row.id,name:row.name,policy:row.policy,requiredFields:row.requiredFields,
  defaultAssigneeRole:row.defaultAssigneeRole,enabled,expectedVersion:row.version,
 });
 const current=await readService(tx,actor.organizationId,row.id,result.version);
 if(current.enabled!==enabled)throw new ConflictException('Catalog verification failed');
 return {id:row.id,version:result.version,enabled,before:row.enabled};
}
